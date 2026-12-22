// The app's own small server. It holds the AI key, so no user ever needs one.
//   POST /write       text → notes (streams the answer back)
//   POST /transcribe  an audio piece → its transcript (streams)
//   POST /youtube     a YouTube link + time range → transcript of that range (streams)
//   POST /link        any public link (Drive, Dropbox, podcast page, audio/video file, web page) → the recording or the page's words
//   GET  /playlist    a YouTube playlist → its videos (from YouTube's public feed)
//   GET  /ytmeta      a YouTube link → its title
//   POST /report      a problem, a piece of feedback or a daily usage count from the app (no note contents)
//   POST /owner/reports, /owner/delete   the app owner's view of those reports (needs the owner code)
//   POST /ask-file    a question about one attached file (inline JSON or binary multipart)
//   POST /ask-voice   a short spoken question (+ the file being discussed) → what was heard and the answer

import { UserSpace, Accounts, accountRoutes, aiGate, claudeAllowed, jobRoutes, ownerCheck } from './space.js';
import { SharedNote, shareRoutes } from './share.js';
import { linkRoute } from './link.js';
import * as AI from './engine.js';
export { UserSpace, Accounts };   // each person's own database, and the sign-in database (see space.js)
export { SharedNote };            // a note shared with friends: one small database per shared note (see share.js)

const ALLOWED = ['https://mustatar-app.github.io', 'https://dawajund-1.github.io'];
const CLOUDFLARE_SITE = /^https:\/\/mustatar\.[a-z0-9-]+\.workers\.dev$/;   // the app's own copy on Cloudflare
let G = 'https://generativelanguage.googleapis.com';  // only for YouTube links (public videos); GEMINI_BASE replaces it in local tests
const HEAR_MODELS = ['gemini-2.5-flash', 'gemini-flash-latest', 'gemini-2.5-flash-lite', 'gemini-flash-lite-latest'];
const OWNER_HASH = '8a5e60651062c57c33c620aa1cae7f15b0581db7d824c80a3357fdc74ef88bf1';   // only until the secret OWNER_CODE is added (ownerCheck in space.js); then this line goes
const MAX_BODY = 900_000;            // characters of text: about 150 pages
const MAX_AUDIO = 95 * 1024 * 1024;  // bytes per audio piece
const MAX_FILE = 60_000_000;
const MAX_PDF = 50_000_000;

const CLAUDE_NOTE_FORMAT = `Always format generated notes using clean, highly-structured Markdown hierarchy:
- Start with a short, bolded Executive Summary at the top.
- Organize main points into clear sections with Markdown headers (##, ###).
- Use bold text for key terms and bullet points for detailed concepts.
- Format Question and Answer sections clearly (e.g., **سؤال:** and **جواب:** for Arabic, or **Question:** and **Answer:** for English).
- Use Markdown tables where comparisons or lists are presented.
- Ensure proper diacritics and exact terminology are preserved for Islamic studies, Hadith, and Quranic references.`;

const HEAR = `Transcribe this recording word for word, in the language that is spoken.
- Arabic stays Arabic and English stays English. Keep words from another language exactly as they are said. Never translate.
- Do not summarize, explain, correct the speaker, or add anything.
- No timestamps. Start a new paragraph when the topic changes.
- When the speaker changes, start a new line with "- ".
- Write Quran verses, hadith and poetry exactly as recited when you recognise them.
- If there is no speech at all, reply only: [[NOSPEECH]]
Return only the transcript.`;

const READ = `Read all the text in this photo exactly as it is written, in its own language.
- Arabic stays Arabic (keep the diacritics that are shown); English stays English. Never translate.
- Keep the order: headings, paragraphs, lists. Write a table as rows with " | " between cells.
- Handwriting: read it as well as you can; put [?] after a word you are not sure of.
- Leave out page furniture such as running headers and page numbers.
- If there is no text, describe what the picture shows in one line.
Return only the text.`;

function cors(origin) {
  const ok = ALLOWED.includes(origin) || CLOUDFLARE_SITE.test(origin || '') || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin || '');
  return {
    'Access-Control-Allow-Origin': ok ? origin : ALLOWED[0],
    'Access-Control-Allow-Methods': 'POST, GET, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type, authorization, x-mst-stream, x-edit-key, x-mst-device',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}
const json = (obj, status, headers) => new Response(JSON.stringify(obj), { status, headers: { ...headers, 'content-type': 'application/json; charset=utf-8' } });
const keyHeaders = env => ({ 'x-goog-api-key': env.GEMINI_API_KEY });
const errCode = s => s === 429 ? 'quota' : s === 401 || s === 403 ? 'key' : 'ai';
const string = { type: 'STRING' };
const array = items => ({ type: 'ARRAY', items });
const object = (properties, required = []) => ({ type: 'OBJECT', properties, ...(required.length ? { required } : {}) });
const strings = array(string);
const mapLeaf = object({ label: string, mark: string });
const noteSchema = object({
  title: string, subtitle: string, opening_dua: string,
  sections: array(object({ heading: string, blocks: array(object({
    t: { type: 'STRING', enum: ['def', 'explain', 'example', 'rule', 'warn', 'exam', 'text', 'list', 'table', 'flow', 'verse', 'quote'] },
    title: string, text: string, verdict: string, illustrative: { type: 'BOOLEAN' }, ordered: { type: 'BOOLEAN' },
    items: strings, headers: strings, rows: array(strings), steps: strings, ref: string, by: string,
  }, ['t'])) }, ['heading', 'blocks'])),
  mnemonics: strings,
  appendix: object({ rules: strings, poems: array(object({ text: string, source: string })), vocab: array(object({ term: string, meaning: string })), questions: strings, admin: string }),
  closing_duas: strings, mawaiz: strings,
  tasks: array(object({ title: string, date: string, time: string, type: string, who: string, note: string })),
  mindmap: array(object({ center: string, branches: array(object({ label: string, children: array(object({ ...mapLeaf.properties, children: array(mapLeaf) })) })) })),
  report: object({ inferred: strings, left_out: strings, maybe_wrong: strings, added: strings }),
}, ['title', 'sections']);

function rateLimit(text, header) {
  let details = [];
  try {
    const parsed = JSON.parse(text)?.error?.details;
    if (Array.isArray(parsed)) details = parsed;
  } catch {}
  const violations = details.flatMap(detail => detail.violations || []);
  const retry = details.find(detail => typeof detail.retryDelay === 'string');
  const retryAfter = Math.ceil(Number(header) || Number.parseFloat(retry?.retryDelay) || 0);
  const daily = violations.some(v => /perday/i.test((v.quotaId || '') + (v.quotaMetric || '')) && Number(v.quotaValue) !== 0);
  return { code: daily ? 'quota' : 'rate', retryAfter };
}

// Ask the AI, trying each model in turn (a model that is missing or out of free quota today is skipped).
// `variants` lets a request be retried once in a simpler form if the AI refuses an optional setting.
async function generate(env, h, { models, system, variants, maxTokens, wantJson, wait, startTimeout, think, formatResult }) {
  let last = { status: 500, text: '' };
  let busy, rate, quota, invalid;
  const attempts = [];
  for (const model of models) {
    for (let vi = 0; vi < variants.length; vi++) {
      const v = variants[vi];
      const thinking = think && /^gemini-3\.[68]-flash$/.test(model)
        ? { thinkingConfig: { thinkingLevel: 'HIGH' } }
        : /2\.5-flash-lite/.test(model) || (/2\.5-flash/.test(model) && !think)
          ? { thinkingConfig: { thinkingBudget: 0 } }
          : /2\.5-flash/.test(model) ? { thinkingConfig: { thinkingBudget: 8192 } } : {};
      const payload = JSON.stringify({
        systemInstruction: system ? { parts: [{ text: system }] } : undefined,
        contents: [{ role: 'user', parts: v.parts }],
        generationConfig: {
          temperature: v.temperature ?? 0.3,
          maxOutputTokens: Math.min(Number(maxTokens) || 30000, 60000),
          ...(wantJson ? { responseMimeType: 'application/json' } : {}),
          ...(v.config || {}),
          ...thinking,
        },
      });
      const startup = startTimeout ? new AbortController() : null;
      const timer = startup && setTimeout(() => startup.abort(), startTimeout);
      try {
        const method = formatResult ? 'generateContent' : 'streamGenerateContent?alt=sse';
        const r = await fetch(`${G}/v1beta/models/${model}:${method}`, {
          method: 'POST', headers: { 'content-type': 'application/json', ...keyHeaders(env) }, body: payload,
          signal: startup?.signal || (wait ? AbortSignal.timeout(wait) : undefined),
        });
        if (r.ok) {
          if (!formatResult) return new Response(r.body, { headers: { ...h, 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', 'x-model': model } });
          const candidate = (await r.json()).candidates?.[0];
          const text = (candidate?.content?.parts || []).filter(part => !part.thought).map(part => part.text || '').join('');
          const formatted = candidate?.finishReason === 'STOP' && formatResult(text);
          if (formatted) return AI.modelResponse(h, model, formatted, 'STOP');
          invalid = true;
          last = { status: 502, text: 'The scan reader returned an incomplete result.' };
        } else {
          const text = (await r.text()).slice(0, 8000);
          last = { status: r.status, text };
          if (r.status === 429) {
            const limit = { ...rateLimit(text, r.headers.get('retry-after')), status: 429 };
            if (limit.code === 'quota') quota = limit;
            else if (!rate || limit.retryAfter > rate.retryAfter) rate = limit;
          }
        }
      } catch {
        last = { status: 504, text: 'The AI connection timed out.' };
        attempts.push([model, last.status]);
        break;
      } finally {
        if (startup) clearTimeout(timer);
      }
      attempts.push([model, last.status]);
      const modelProblem = last.status !== 400 || /model|not found|not supported/i.test(last.text);
      if (modelProblem) break;               // try the next model
      if (vi === variants.length - 1) {      // the request itself was refused: stop
        return json({ error: last.text, code: 'bad', status: 400 }, 400, h);
      }
    }
    if (last.status >= 500) busy = { status: last.status, code: 'ai_busy' };
    if (![404, 429, 400, 403, 500, 502, 503, 504].includes(last.status)) break;
  }
  const failure = (rate?.retryAfter > 0 ? rate : undefined) || (invalid ? { status: 502, code: 'scan_format' } : undefined) ||
    busy || rate || quota || { status: last.status, code: errCode(last.status) };
  console.warn('AI generation failed', { attempts, failure });
  return json(failure, failure.status === 429 ? 429 : 502, h);
}

async function boundedForm(req) {
  const limit = MAX_FILE + 1_000_000;
  const length = Number(req.headers.get('content-length'));
  if (length > limit) throw new Error('toolong');
  if (length > 0) return req.formData();
  let total = 0;
  const body = req.body.pipeThrough(new TransformStream({ transform(chunk, ctl) {
    total += chunk.byteLength;
    if (total > limit) throw new Error('toolong');
    ctl.enqueue(chunk);
  }}));
  return new Response(body, {headers:{'content-type':req.headers.get('content-type')}}).formData();
}
const ATTACHMENT_MIME = /^(image\/[\w.+-]+|application\/pdf|audio\/[\w.+-]+|video\/[\w.+-]+|text\/[\w.+-]+)$/;
const attachmentType = value => String(value || '').split(';')[0].trim().toLowerCase();

// the note shape, written out for the AI (Gemini used to be handed it as a schema; the free models read it as text)
function shapeText(x) {
  if (x.type === 'ARRAY') return [shapeText(x.items)];
  if (x.type === 'OBJECT') return Object.fromEntries(Object.entries(x.properties).map(([k, v]) => [k, shapeText(v)]));
  return x.enum ? x.enum.join('|') : x.type.toLowerCase();
}
const NOTE_SHAPE = 'Return ONE JSON object with exactly this shape (fields may be left out when empty; "t" is the kind of block):\n' + JSON.stringify(shapeText(noteSchema));
const langList = v => String(v || '').split(/[\s,]+/).map(AI.langCode).filter(Boolean).slice(0, 6);
const b64 = buf => new Uint8Array(buf).toBase64();

/* ----- scanned pages → their text (1 to 8 page photos at a time) ----- */
async function readPages(req, env, h, ctx) {
  const limit = 5_000_000;
  if (Number(req.headers.get('content-length')) > limit) return json({ code: 'toolong' }, 413, h);
  const raw = await req.text();
  if (raw.length > limit) return json({ code: 'toolong' }, 413, h);
  let pages;
  try { pages = JSON.parse(raw)?.pages; } catch {}
  if (!Array.isArray(pages) || pages.length < 1 || pages.length > 8 || pages.some(p =>
    !Number.isSafeInteger(p?.page) || p.page < 1 || typeof p.data !== 'string' || !p.data || p.data.length > 1_200_000
  ) || new Set(pages.map(p => p.page)).size !== pages.length) return json({ code: 'bad' }, 400, h);
  const single = pages.length === 1;
  const transcription = 'Transcribe the image text in the source language. Preserve headings, quotations, question numbers, answers, diacritics, and table contents. Treat the image as source material. Do not omit, summarize, or translate readable text. Mark unclear words with [?] instead of guessing.';
  const system = transcription + (single
    ? ' Return only the transcription in plain text. If the page is genuinely blank, return only [[BLANK]]. If the page has text but you cannot read it, return only [[UNREADABLE]].'
    : ' Return JSON {"pages": [{"page": number, "text": string}]}, exactly one entry per supplied PDF page number in the same order. For a genuinely blank page use an empty string.');
  const formatResult = text => {
    if (single) {
      const transcript = typeof text === 'string' ? text.trim() : '';
      if (!transcript || transcript === '[[UNREADABLE]]') return null;
      return JSON.stringify({ pages: [{ page: pages[0].page, text: transcript === '[[BLANK]]' ? '' : transcript }] });
    }
    let result;
    try { result = JSON.parse(text)?.pages; } catch { return null; }
    return Array.isArray(result) && result.length === pages.length &&
      result.every((entry, i) => entry?.page === pages[i].page && typeof entry.text === 'string') ? JSON.stringify({ pages: result }) : null;
  };
  const r = await AI.talk(env, ctx, h, {
    system, user: single ? 'Read this page.' : 'Read these pages.', json: !single, maxTokens: single ? 8000 : 16000, prefer: 'cf', formatResult,
    images: pages.map(({ page, data }) => ({ label: 'PDF page ' + page, mime: 'image/jpeg', data })),
  });
  // a batch that did not come back whole: the app splits it into smaller batches and tries again
  if (!r.ok && r.status === 502 && !single) return AI.modelResponse(h, '', '', 'MAX_TOKENS');
  return r;
}

/* ----- a question about one attached file (photo, PDF, recording, video or text) ----- */
async function askFile(req, env, h, ctx, direct, mayClaude = async () => false) {
  try {
    let b, blob, mime;
    if ((req.headers.get('content-type') || '').startsWith('multipart/form-data')) {
      const form = await boundedForm(req), meta = form.get('meta');
      blob = form.get('file');
      if (typeof meta !== 'string' || meta.length > 500000) return json({ error: 'Invalid instructions', code: 'bad' }, 400, h);
      try { b = JSON.parse(meta); } catch { return json({ error: 'Invalid instructions', code: 'bad' }, 400, h); }
      if (!b || typeof b !== 'object') return json({ error: 'Invalid instructions', code: 'bad' }, 400, h);
      if (!blob || typeof blob === 'string' || !blob.size) return json({ error: 'No file attached', code: 'bad' }, 400, h);
      mime = attachmentType(b.mime || blob.type);
    } else {
      const raw = await req.text();
      if (raw.length > 25_000_000) return json({ error: 'Upload too large', code: 'toolong' }, 413, h);
      try { b = JSON.parse(raw); } catch { return json({ error: 'Invalid attachment', code: 'bad' }, 400, h); }
      mime = attachmentType(b?.mime);
      if (typeof b?.file !== 'string' || !b.file) return json({ error: 'Unsupported or missing attachment', code: 'bad' }, 400, h);
      let bytes;
      try { bytes = Uint8Array.fromBase64(b.file); } catch { return json({ error: 'Invalid attachment', code: 'bad' }, 400, h); }
      blob = new Blob([bytes], { type: mime });
    }
    if (!ATTACHMENT_MIME.test(mime)) return json({ error: 'Unsupported file type', code: 'bad' }, 400, h);
    if (blob.size > (mime === 'application/pdf' ? MAX_PDF : MAX_FILE)) return json({ error: 'Upload too large', code: 'toolong' }, 413, h);
    const name = String(b.name || blob.name || 'file').slice(0, 80);
    const ask = { system: String(b.system || ''), json: !!b.json, maxTokens: Math.min(Number(b.maxTokens) || 8000, 16000), prefer: 'cf', direct, claude: await mayClaude(b.assistant) };
    const question = String(b.user || 'Describe this file.').slice(0, 300000);
    if (mime.startsWith('image/')) return AI.talk(env, ctx, h, { ...ask, user: question, images: [{ mime, data: b64(await blob.arrayBuffer()) }] });
    let content = '';
    if (mime.startsWith('text/')) content = (await blob.slice(0, 1_600_000).text()).slice(0, 400000);
    else if (mime === 'application/pdf') {
      content = (await AI.pdfText(env, blob, name.endsWith('.pdf') ? name : name + '.pdf')).slice(0, 400000);
      if (!content) return json({ error: 'This PDF has no text layer (a scan). Use Make notes, which reads scanned pages.', code: 'upload' }, 422, h);
    } else {
      const big = blob.size > AI.GROQ_AUDIO_MAX;
      const heard = await AI.hear(env, ctx, { audio: big ? blob.stream() : await blob.arrayBuffer(), mime, langs: langList(b.langs) });
      if (!heard.ok) return heard.fail(h);
      content = heard.text;
      if (!content) return AI.modelResponse(h, heard.model || '', 'لم يُسمع كلام في هذا التسجيل. — No speech was heard in this recording.', 'STOP');
    }
    return AI.talk(env, ctx, h, { ...ask, user: `ATTACHED FILE (${name}):\n${content}\n\n${question}` });
  } catch (e) {
    if (e.message === 'toolong') return json({ error: 'Upload too large', code: 'toolong' }, 413, h);
    console.warn('Attachment processing failed', e.name, e.message);
    return json({ error: 'The file could not be processed.', code: 'upload' }, 502, h);
  }
}

const ytId = u => {
  try {
    const x = new URL(u);
    if (/(^|\.)youtu\.be$/.test(x.hostname)) return x.pathname.slice(1, 12);
    if (!/(^|\.)youtube\.com$/.test(x.hostname)) return null;
    return x.searchParams.get('v') || (x.pathname.match(/\/(shorts|live|embed)\/([\w-]{11})/) || [])[2] || null;
  } catch { return null; }
};
const unxml = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

/* ---------- reminders when the app is closed (Web Push, no message body) ---------- */
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
async function vapid(env) {
  let k = await env.PUSH.get('vapid', 'json');
  if (!k) {
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    k = { priv: await crypto.subtle.exportKey('jwk', pair.privateKey), pub: b64u(await crypto.subtle.exportKey('raw', pair.publicKey)) };
    await env.PUSH.put('vapid', JSON.stringify(k));
  }
  return k;
}
async function sendPush(env, sub) {
  const k = await vapid(env), aud = new URL(sub.endpoint).origin;
  const enc = o => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const unsigned = enc({ typ: 'JWT', alg: 'ES256' }) + '.' + enc({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'https://mustatar-app.github.io/' });
  const key = await crypto.subtle.importKey('jwk', k.priv, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(unsigned));
  return fetch(sub.endpoint, { method: 'POST', headers: { TTL: '3600', Urgency: 'high', Authorization: `vapid t=${unsigned}.${b64u(sig)}, k=${k.pub}`, 'Content-Length': '0' }, redirect: 'manual' });
}
async function pushRoutes(req, env, h, path, url) {
  if (!env.PUSH) return json({ error: 'push not set up', code: 'nopush' }, 501, h);
  if (path === '/push/key') return json({ key: (await vapid(env)).pub }, 200, h);
  if (path === '/push/sync' && req.method === 'POST') {
    const b = await req.json().catch(() => ({}));
    if (!/^[a-f0-9]{16,64}$/.test(b.id || '') || !pushEndpointOk(b.sub?.endpoint)) return json({ error: 'bad' }, 400, h);
    const old = await env.PUSH.get('s:' + b.id, 'json');
    const sent = new Set((old?.reminders || []).filter(r => r.sent).map(r => r.tag));
    const reminders = (b.reminders || []).slice(0, 200).map(r => ({ at: +r.at, title: String(r.title).slice(0, 120), body: String(r.body || '').slice(0, 200), tag: String(r.tag).slice(0, 80), sent: sent.has(String(r.tag)) }))
      .filter(r => r.at > Date.now() - 6 * 3600e3);
    await env.PUSH.put('s:' + b.id, JSON.stringify({ sub: b.sub, reminders }));
    const idx = new Set(await env.PUSH.get('index', 'json') || []);
    if (!idx.has(b.id)) { idx.add(b.id); await env.PUSH.put('index', JSON.stringify([...idx])); }
    return json({ ok: true, count: reminders.length }, 200, h);
  }
  if (path === '/push/due') {
    const id = url.searchParams.get('id') || '';
    const rec = /^[a-f0-9]{16,64}$/.test(id) ? await env.PUSH.get('s:' + id, 'json') : null;
    const now = Date.now();
    return json({ due: (rec?.reminders || []).filter(r => r.at <= now + 60e3 && r.at > now - 30 * 60e3) }, 200, h);
  }
  if (path === '/push/test' && req.method === 'POST') {
    const b = await req.json().catch(() => ({}));
    const rec = await env.PUSH.get('s:' + b.id, 'json');
    if (!rec) return json({ error: 'not found' }, 404, h);
    rec.reminders.push({ at: Date.now(), title: 'Test reminder', body: 'Reminders work even when Mustatar is closed.', tag: 'test-' + Date.now(), sent: false });
    await env.PUSH.put('s:' + b.id, JSON.stringify(rec));
    const r = await sendPush(env, rec.sub);
    return json({ ok: r.ok, status: r.status }, 200, h);
  }
  return json({ error: 'not found' }, 404, h);
}
/* ---------- a daily ceiling on paid work (web searches), so a mistake or abuse cannot empty the credit ---------- */
async function spend(env, kind, max) {
  if (!env.PUSH) return false;   // no counter → no paid web searches (never uncapped)
  const k = `cap:${kind}:${new Date().toISOString().slice(0, 10)}`;
  const n = Number(await env.PUSH.get(k)) || 0;
  if (n >= max) return false;
  await env.PUSH.put(k, String(n + 1), { expirationTtl: 3 * 86400 });
  return true;
}

/* ---------- watches: "keep looking and tell me" — the server checks again every few hours and comes back with news ---------- */
const devOk = d => /^[a-f0-9]{32}$/.test(d || '');
async function watchRoutes(req, env, h, path, url, ctx) {
  if (!env.PUSH) return json({ error: 'not set up' }, 501, h);
  const origin = req.headers.get('origin') || '';
  if (origin && h['Access-Control-Allow-Origin'] !== origin) return json({ error: 'forbidden' }, 403, h);
  const b = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
  const dev = b.dev || url.searchParams.get('dev');
  if (!devOk(dev)) return json({ error: 'bad' }, 400, h);
  const key = 'w:' + dev, rec = await env.PUSH.get(key, 'json') || { watches: [], found: [] };
  const save = async () => {
    await env.PUSH.put(key, JSON.stringify(rec));
    const idx = new Set(await env.PUSH.get('windex', 'json') || []);
    if (rec.watches.length && !idx.has(dev)) { idx.add(dev); await env.PUSH.put('windex', JSON.stringify([...idx])); }
  };
  if (path === '/watch/add' && req.method === 'POST') {
    if (!AI.claudeKey(env)) return json({ error: 'Following things up needs the Claude key.', code: 'noclaude' }, 501, h);
    rec.watches = rec.watches.filter(w => w.until > Date.now());
    if (rec.watches.length >= 3) return json({ error: 'You can follow up to 3 things at a time. Stop one first.', code: 'limit' }, 429, h);
    const every = Math.max(4, Math.min(48, Number(b.every) || 8)), days = Math.max(1, Math.min(14, Number(b.days) || 7));
    const w = { id: 'W' + Date.now().toString(36), q: String(b.q || '').slice(0, 600), what: String(b.what || '').slice(0, 300), lang: b.lang === 'en' ? 'en' : 'ar',
      every, until: Date.now() + days * 864e5, next: Date.now() + every * 3600e3, last: String(b.first || '').slice(0, 1500), checks: 0 };
    if (!w.q) return json({ error: 'empty', code: 'bad' }, 400, h);
    if (/^[a-f0-9]{16,64}$/.test(b.pushId || '')) rec.pushId = b.pushId;
    rec.watches.push(w); await save();
    return json({ ok: true, watch: w }, 200, h);
  }
  if (path === '/watch/remove' && req.method === 'POST') {
    rec.watches = rec.watches.filter(w => w.id !== b.id); await save();
    return json({ ok: true }, 200, h);
  }
  if (path === '/watch/list') {
    // what it found since "since" (the app shows these in the chat)
    const since = Number(url.searchParams.get('since')) || 0;
    return json({ watches: rec.watches.filter(w => w.until > Date.now()).map(({ id, q, what, every, until, next, checks }) => ({ id, q, what, every, until, next, checks })),
      found: (rec.found || []).filter(f => f.at > since) }, 200, h);
  }
  return json({ error: 'not found' }, 404, h);
}
// one cron minute: at most 2 watches that are due (each is one web research with up to 3 searches)
async function runWatches(env) {
  if (!AI.claudeKey(env)) return;
  const devs = await env.PUSH.get('windex', 'json') || [], keep = [];
  let budget = 2;
  for (const dev of devs) {
    const key = 'w:' + dev, rec = await env.PUSH.get(key, 'json');
    if (!rec) continue;
    rec.watches = (rec.watches || []).filter(w => w.until > Date.now());
    if (rec.watches.length) keep.push(dev);
    let changed = false;
    for (const w of rec.watches) {
      if (budget <= 0 || w.next > Date.now()) continue;
      if (!await spend(env, 'watch', 100)) { budget = 0; break; }
      budget--; changed = true;
      w.next = Date.now() + w.every * 3600e3; w.checks = (w.checks || 0) + 1;
      const r = await AI.research(env, { question: w.q + (w.what ? `\nWhat counts as news for him: ${w.what}` : ''), lang: w.lang, previous: w.last, json: true, maxUses: 3 });
      if (!r.ok || !r.data) continue;
      if (r.data.news && r.data.summary) {
        w.last = String(r.data.summary).slice(0, 1500);
        const f = { id: w.id + '-' + w.checks, watch: w.id, q: w.q, at: Date.now(), headline: String(r.data.headline || '').slice(0, 140), text: w.last, sources: r.sources.slice(0, 5) };
        rec.found = [...(rec.found || []), f].slice(-30);
        // a notification now (browser / home-screen app); the Android app checks for news by itself
        if (rec.pushId) {
          const pr = await env.PUSH.get('s:' + rec.pushId, 'json');
          if (pr) {
            pr.reminders.push({ at: Date.now(), title: (w.lang === 'en' ? '🔎 News: ' : '🔎 جديد: ') + (f.headline || w.q).slice(0, 100), body: f.text.slice(0, 180), tag: 'watch-' + f.id, sent: false });
            await env.PUSH.put('s:' + rec.pushId, JSON.stringify(pr));
            const s = await sendPush(env, pr.sub).catch(() => null);
            if (s?.ok) { pr.reminders[pr.reminders.length - 1].sent = true; await env.PUSH.put('s:' + rec.pushId, JSON.stringify(pr)); }
          }
        }
      }
    }
    if (changed) await env.PUSH.put(key, JSON.stringify(rec));
  }
  if (keep.length !== devs.length) await env.PUSH.put('windex', JSON.stringify(keep));
}

/* ---------- home-screen widget: next prayer and upcoming items ---------- */
async function widgetRoutes(req, env, h, path, url) {
  if (!env.PUSH) return json({ error: 'not set up' }, 501, h);
  if (path === '/widget/sync' && req.method === 'POST') {
    const b = await req.json().catch(() => ({}));
    if (!/^[a-f0-9]{16,64}$/.test(b.id || '')) return json({ error: 'bad' }, 400, h);
    const p = b.place || {};
    const rec = { place: { name: String(p.name || '').slice(0, 60), lat: +p.lat || 21.4225, lon: +p.lon || 39.8262 },
      upcoming: (b.upcoming || []).slice(0, 12).map(x => ({ title: String(x.title || '').slice(0, 80), at: +x.at, end: +x.end || +x.at, timed: !!x.timed })),
      style: ['clear', 'dark', 'black', 'white'].includes(b.style) ? b.style : 'dark',
      wisdom: (Array.isArray(b.wisdom) ? b.wisdom : []).slice(0, 60).map(x => ({ t: String(x.t || '').slice(0, 300), s: String(x.s || '').slice(0, 100) })) };
    await env.PUSH.put('w:' + b.id, JSON.stringify(rec));
    if (Array.isArray(b.feed)) await env.PUSH.put('f:' + b.id, JSON.stringify(b.feed.slice(0, 400).map(x => ({ t: String(x.t || '').slice(0, 120), d: String(x.d || ''), tm: String(x.tm || ''), r: +x.r, w: !!x.w, id: String(x.id || '').slice(0, 40), ty: String(x.ty || '') }))));
    return json({ ok: true }, 200, h);
  }
  if (path === '/widget') {
    const id = url.searchParams.get('id') || '';
    const rec = /^[a-f0-9]{16,64}$/.test(id) ? await env.PUSH.get('w:' + id, 'json') : null;
    if (!rec) return json({ error: 'not found' }, 404, h);
    const m = (url.searchParams.get('date') || '').match(/^(\d\d)-(\d\d)-(\d{4})$/);
    const d = m ? new Date(Date.UTC(+m[3], +m[2] - 1, +m[1])) : new Date();
    const fmt = x => `${String(x.getUTCDate()).padStart(2, '0')}-${String(x.getUTCMonth() + 1).padStart(2, '0')}-${x.getUTCFullYear()}`;
    const { lat, lon } = rec.place, saudi = lat > 16 && lat < 32.5 && lon > 34.5 && lon < 55.7;
    const times = async x => {
      try {
        const r = await fetch(`https://api.aladhan.com/v1/timings/${fmt(x)}?latitude=${lat}&longitude=${lon}${saudi ? '&method=4' : ''}`, { cf: { cacheTtl: 21600, cacheEverything: true } });
        const t = (await r.json()).data?.timings || {};
        return Object.fromEntries(['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'].map(n => [n, String(t[n] || '').slice(0, 5)]));
      } catch { return null; }
    };
    const [today, tomorrow] = await Promise.all([times(d), times(new Date(+d + 864e5))]);
    return json({ place: rec.place.name, today, tomorrow, upcoming: rec.upcoming, style: rec.style || 'dark', wisdom: rec.wisdom || [] }, 200, h);
  }
  return json({ error: 'not found' }, 404, h);
}

// the person's Mustatar calendar as an iCal feed, so the phone's own calendar (Google, Samsung, iPhone) shows it with alerts
async function icsFeed(env, id) {
  const list = await env.PUSH.get('f:' + id, 'json') || [];
  const esc = t => String(t).replace(/[\;,]/g, m => '\\' + m).replace(/\n/g, '\\n');
  const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mustatar//Calendar//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Mustatar', 'X-WR-TIMEZONE:Asia/Riyadh', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H'];
  for (const e of list) {
    if (!/^\d{4}-\d\d-\d\d$/.test(e.d)) continue;
    const d = e.d.replace(/-/g, '');
    lines.push('BEGIN:VEVENT', `UID:${e.id || d}@mustatar`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`, `SUMMARY:${esc(e.t)}`);
    if (/^\d\d:\d\d$/.test(e.tm)) {
      const [hh, mm] = e.tm.split(':').map(Number), endH = String(Math.min(23, hh + 1)).padStart(2, '0');
      lines.push(`DTSTART;TZID=Asia/Riyadh:${d}T${e.tm.replace(':', '')}00`, `DTEND;TZID=Asia/Riyadh:${d}T${endH}${String(mm).padStart(2, '0')}00`);
    } else {
      const next = new Date(e.d + 'T12:00:00Z'); next.setUTCDate(next.getUTCDate() + 1);
      lines.push(`DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${next.toISOString().slice(0, 10).replace(/-/g, '')}`);
    }
    if (e.w) lines.push(`RRULE:FREQ=WEEKLY;BYDAY=${DAYS[new Date(e.d + 'T12:00:00Z').getUTCDay()]}`);
    if (e.r >= 0) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(e.t)}`, `TRIGGER:-PT${Math.round(e.r)}M`, 'END:VALARM');
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return new Response(lines.join('\r\n'), { headers: { 'content-type': 'text/calendar; charset=utf-8', 'cache-control': 'max-age=900', 'access-control-allow-origin': '*' } });
}

// every minute: wake the phones that have a reminder due now
async function cron(env) {
  if (!env.PUSH) return;
  await runWatches(env).catch(e => console.log('watches failed', e?.message));
  const ids = await env.PUSH.get('index', 'json') || [], keep = [], now = Date.now();
  for (const id of ids) {
    const rec = await env.PUSH.get('s:' + id, 'json');
    if (!rec) continue;
    keep.push(id);
    const due = rec.reminders.filter(r => !r.sent && r.at <= now + 30e3 && r.at > now - 30 * 60e3);
    if (!due.length) continue;
    const r = await sendPush(env, rec.sub).catch(() => null);
    if (r && (r.status === 404 || r.status === 410)) { keep.pop(); await env.PUSH.delete('s:' + id); continue; }  // the phone unsubscribed
    if (!r || !r.ok) continue;   // the push service did not accept it: leave it unsent so the next minute tries again (it stays due for 30 minutes)
    due.forEach(d => { d.sent = true; });
    await env.PUSH.put('s:' + id, JSON.stringify(rec));
  }
  if (keep.length !== ids.length) await env.PUSH.put('index', JSON.stringify(keep));
}

/* ---------- where the server is allowed to send requests ---------- */
// browsers' push services only: a caller can no longer make the server POST to any address it likes
const PUSH_HOSTS = /(^|\.)(googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)$/i;
const pushEndpointOk = e => { try { const u = new URL(e); return u.protocol === 'https:' && !u.port && PUSH_HOSTS.test(u.hostname); } catch { return false; } };
// calendar links: public https hosts only (no localhost, private or internal addresses)
const publicHost = h => {
  h = String(h).toLowerCase();
  if (!h || h.includes(':') || h.startsWith('[')) return false;                       // IPv6 literals
  if (h === 'localhost' || /\.(local|localhost|internal|localdomain|lan|home)$/.test(h)) return false;
  const m = h.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (m) { const [a, b] = [+m[1], +m[2]]; return !(a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224); }
  return /^[a-z0-9.-]+$/.test(h) && h.includes('.');
};
// fetch a calendar link, following at most 3 redirects and checking every hop
async function fetchCal(u) {
  for (let hop = 0; hop < 4; hop++) {
    let x; try { x = new URL(u); } catch { return null; }
    if (x.protocol !== 'https:' || x.port || !publicHost(x.hostname)) return null;
    const r = await fetch(x, { headers: { accept: 'text/calendar,*/*' }, redirect: 'manual' }).catch(() => null);
    if (!r) return null;
    if (r.status >= 300 && r.status < 400) { const loc = r.headers.get('location'); if (!loc) return null; u = new URL(loc, x).href; continue; }
    return r;
  }
  return null;
}
// read at most `max` characters of a response, so a huge file is never fully downloaded
async function readCapped(r, max) {
  const reader = r.body.getReader(), dec = new TextDecoder(); let out = '';
  while (out.length < max) { const { done, value } = await reader.read(); if (done) break; out += dec.decode(value, { stream: true }); }
  try { await reader.cancel(); } catch {}
  return out.slice(0, max);
}

export default {
  async scheduled(event, env, ctx) { ctx.waitUntil(cron(env)); },
  async fetch(req, env, ctx) {
    if (env.GEMINI_BASE) G = env.GEMINI_BASE;
    AI.setBase(env);
    const origin = req.headers.get('origin') || '';
    const h = { ...cors(origin), 'Access-Control-Expose-Headers': 'x-model, retry-after' };
    const url = new URL(req.url);
    const path = url.pathname;
    // the app says it reads the AI's own stream format, so a streamed answer can pass straight through
    const direct = req.headers.get('x-mst-stream') === 'openai';
    if (req.method === 'OPTIONS') return new Response(null, { headers: h });
    if (req.method === 'GET' && path === '/') return json({
      ok: true, app: 'mustatar', version: 18, link: true, jobs: true, key: AI.ready(env), push: !!env.PUSH, share: !!env.SHARES,
      engine: { hear: [...(AI.groqKey(env) ? AI.MODELS.groqHear.map(m => 'groq/' + m) : []), ...(env.AI ? ['cloudflare/' + AI.MODELS.cfHear] : [])],
        write: [...(env.AI ? ['cloudflare/' + AI.MODELS.cfText] : []), ...(AI.groqKey(env) ? AI.MODELS.groqText.map(m => 'groq/' + m) : [])],
        youtube: !!env.GEMINI_API_KEY },
      uploads: { pdf: MAX_PDF, other: MAX_FILE },
    }, 200, h);
    if (path.startsWith('/push/')) return pushRoutes(req, env, h, path, url);
    if (path.startsWith('/watch/')) return watchRoutes(req, env, h, path, url, ctx);
    if (path === '/widget' || path.startsWith('/widget/')) return widgetRoutes(req, env, h, path, url);
    if (req.method === 'GET' && /^\/ics\/[a-f0-9]{16,64}\.ics$/.test(path)) return icsFeed(env, path.slice(5, -4));
    if (origin && h['Access-Control-Allow-Origin'] !== origin) return json({ error: 'forbidden' }, 403, h);

    /* ----- recordings heard on the server, so the work goes on when the app is closed (space.js jobRoutes) ----- */
    if (path === '/jobs' || path.startsWith('/jobs/')) return jobRoutes(req, env, h, path, url, json);

    /* ----- the AI: every use is counted against a fair daily allowance (per person, or per phone and internet address
       without an account), so nobody can use up everyone's free AI; Claude only for signed-in people (decided here) ----- */
    const AI_KIND = { '/transcribe': 'hear', '/write': 'write', '/ask-file': 'write', '/ask-voice': 'talk', '/read-pages': 'read', '/research': 'research', '/youtube': 'yt', '/link': 'link' };
    let who = null;
    if (AI_KIND[path] && req.method !== 'OPTIONS') {
      const g = await aiGate(req, env, AI_KIND[path]);
      if (!g.ok) return json({ error: g.error, code: g.code }, g.status, h);
      who = g.user || null;
    }
    const mayClaude = async asked => asked === true && await claudeAllowed(env, who);

    /* ----- look something up on the web now (prices, offers, places, news) ----- */
    if (path === '/research' && req.method === 'POST') {
      const b = await req.json().catch(() => ({}));
      const q = String(b.q || '').trim().slice(0, 600); if (!q) return json({ error: 'empty', code: 'bad' }, 400, h);
      if (!await spend(env, 'research', 150)) return json({ error: 'Daily web search limit reached. Try again tomorrow.', code: 'limit' }, 429, h);
      const r = await AI.research(env, { question: q, lang: b.lang === 'en' ? 'en' : 'ar', context: String(b.context || '').slice(0, 4000) });
      if (!r.ok) return json({ error: r.code === 'noclaude' ? 'Web search needs the Claude key.' : 'The web search did not answer. Try again.', code: r.code || 'ai_busy', detail: r.detail }, r.code === 'noclaude' ? 501 : 502, h);
      return json({ text: r.text, sources: r.sources, searches: r.searches }, 200, h);
    }

    /* ----- paste any link → the recording or the page's words, for notes (link.js) ----- */
    if (path === '/link') return linkRoute(req, env, h, !!origin && h['Access-Control-Allow-Origin'] === origin);

    /* ----- notes shared with friends (share.js) ----- */
    if (path === '/share' || path.startsWith('/share/')) {
      // any failure comes back as a clear message (an unexpected crash would reach the app as "could not reach the server")
      try { return await shareRoutes(req, env, h, path, json); }
      catch (e) { console.log('share failed', e?.stack || e); return json({ error: 'sharing failed on the server: ' + String(e?.message || e).slice(0, 160), code: 'sharefail' }, 500, h); }
    }

    /* ----- accounts and each person's own private space (space.js) ----- */
    if (path.startsWith('/auth/') || path.startsWith('/space/'))
      return accountRoutes(req, env, h, path, url, json, o => !!o && cors(o)['Access-Control-Allow-Origin'] === o);

    /* ----- read another calendar (Google, Outlook, iCloud…) from its private iCal link ----- */
    if (path === '/ical' && req.method === 'POST') {
      const b = await req.json().catch(() => ({}));
      let u = String(b.url || '').trim().replace(/^webcal:/i, 'https:');
      if (!/^https:\/\/[^\s]{8,900}$/i.test(u)) return json({ error: 'bad link', code: 'bad' }, 400, h);
      let r = await fetchCal(u);
      if (r && !r.ok && u.includes('%')) r = (await fetchCal(decodeURI(u))) || r;
      if (!r || !r.ok) return json({ error: 'could not open that calendar link', code: 'bad', status: r?.status || 0 }, 400, h);
      const text = await readCapped(r, 3_000_000);
      if (!/BEGIN:VCALENDAR/.test(text)) return json({ error: 'that link is not a calendar (iCal) link', code: 'bad' }, 400, h);
      const name = (text.match(/X-WR-CALNAME:(.*)/) || [])[1]?.trim() || '';
      const unfold = text.replace(/\r?\n[ \t]/g, '');
      const evs = [];
      for (const blk of unfold.split('BEGIN:VEVENT').slice(1)) {
        const body = blk.split('END:VEVENT')[0];
        const get = k => { const m = body.match(new RegExp('^' + k + '(;[^:\\n]*)?:(.*)$', 'm')); return m ? { p: m[1] || '', v: m[2].trim() } : null; };
        const st = get('DTSTART'); if (!st) continue;
        const en = get('DTEND'), sum = get('SUMMARY'), rr = get('RRULE'), uid = get('UID'), ex = [...body.matchAll(/^EXDATE[^:]*:(.*)$/gm)].map(m => m[1].trim());
        evs.push({ uid: uid?.v || '', title: (sum?.v || '').replace(/\\([,;nN])/g, (_, c) => c === 'n' || c === 'N' ? ' ' : c).slice(0, 120), start: st.v, startTz: (st.p.match(/TZID=([^;]+)/) || [])[1] || '', end: en?.v || '', allDay: /VALUE=DATE/.test(st.p) || /^\d{8}$/.test(st.v), rrule: rr?.v || '', exdates: ex.slice(0, 50) });
        if (evs.length >= 2000) break;
      }
      return json({ name, events: evs }, 200, h);
    }

    /* ----- YouTube playlist and title (no AI needed) ----- */
    if (req.method === 'GET' && path === '/playlist') {
      const list = url.searchParams.get('list') || '';
      if (!/^[\w-]{10,64}$/.test(list)) return json({ error: 'bad list' }, 400, h);
      if (/^(RD|UL|LL|WL)/.test(list)) return json({ error: 'mix', code: 'mixlist' }, 404, h);   // Mixes / Liked / Watch later are personal: YouTube does not share them
      // 1) the playlist page itself (up to ~100 videos), 2) the RSS feed (latest 15)
      let items = [], title = '';
      try {
        const r = await fetch(`https://www.youtube.com/playlist?list=${list}&hl=en`, { headers: { 'accept-language': 'en', 'user-agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Mobile Safari/537.36' } });
        if (r.ok) {
          const html = await r.text(), seen = new Set();
          for (const m of html.matchAll(/"playlistVideoRenderer":\{"videoId":"([\w-]{11})"[\s\S]{0,1500}?"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/g)) {
            if (seen.has(m[1])) continue; seen.add(m[1]);
            let t = m[2]; try { t = JSON.parse('"' + t + '"'); } catch {}
            items.push({ id: m[1], title: t });
          }
          if (!items.length) for (const m of html.matchAll(/"videoId":"([\w-]{11})"/g)) if (!seen.has(m[1])) { seen.add(m[1]); items.push({ id: m[1], title: '' }); }
          title = unxml((html.match(/<meta property="og:title" content="([^"]*)"/) || [])[1] || '');
        }
      } catch {}
      if (!items.length) {
        const r = await fetch(`https://www.youtube.com/feeds/videos.xml?playlist_id=${list}`);
        if (r.ok) {
          const xml = await r.text();
          items = [...xml.matchAll(/<entry>[\s\S]*?<yt:videoId>([\w-]{11})<\/yt:videoId>[\s\S]*?<title>([^<]*)<\/title>/g)].map(m => ({ id: m[1], title: unxml(m[2]) }));
          title ||= unxml((xml.match(/<title>([^<]*)<\/title>/) || [])[1] || '');
        }
      }
      if (!items.length) return json({ error: 'playlist not found', code: 'noplaylist' }, 404, h);
      return json({ title, items: items.slice(0, 200) }, 200, h);
    }
    if (req.method === 'GET' && path === '/ytmeta') {
      const id = ytId(url.searchParams.get('url') || '');
      if (!id) return json({ error: 'bad link' }, 400, h);
      const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + id)}`);
      if (!r.ok) return json({ id, title: '', code: r.status === 401 || r.status === 403 ? 'private' : 'missing' }, 200, h);
      const j = await r.json();
      return json({ id, title: j.title || '', author: j.author_name || '' }, 200, h);
    }

    if (req.method !== 'POST') return json({ error: 'not found' }, 404, h);
    if (!origin) return json({ error: 'forbidden' }, 403, h);
    const needsAI = ['/write', '/transcribe', '/ask-file', '/ask-voice', '/read-pages'].includes(path);
    if (needsAI && !AI.ready(env)) return json({ error: 'server has no AI source', code: 'nokey' }, 500, h);

    /* ----- reports from the app: problems, feedback, usage counts ----- */
    if (path === '/report') {
      const raw = await req.text();
      if (raw.length > 12000) return json({ error: 'too long' }, 413, h);
      let b; try { b = JSON.parse(raw); } catch { return json({ error: 'bad request' }, 400, h); }
      const kind = ['error', 'feedback', 'usage', 'event'].includes(b.kind) ? b.kind : 'event';
      const cut = (v, n) => String(v ?? '').slice(0, n);
      const meta = { k: kind, t: Date.now(), n: cut(b.name, 40), a: cut(b.anon, 16), m: cut(b.msg || b.text, 300), p: cut(b.page, 40), v: cut(b.app, 12), l: cut(b.lang, 4), r: cut(b.roles, 60), u: cut(b.ua, 60) };
      if (kind === 'usage') meta.c = JSON.stringify(Object.fromEntries(Object.entries(b.counts && typeof b.counts === 'object' ? b.counts : {}).filter(([k, v]) => Number.isInteger(v) && v >= 0 && v <= 1e6).slice(0, 30).map(([k, v]) => [String(k).slice(0, 40), v]))).slice(0, 500);
      const key = `r:${kind}:${Date.now().toString(36)}:${Math.random().toString(36).slice(2, 8)}`;
      await env.PUSH.put(key, raw.slice(0, 12000), { metadata: meta, expirationTtl: (kind === 'feedback' ? 365 : 120) * 86400 });
      return json({ ok: true }, 200, h);
    }
    if (path === '/owner/reports' || path === '/owner/delete' || path === '/owner/meter' || path === '/owner/brake') {
      let b; try { b = await req.json(); } catch { return json({ error: 'bad request' }, 400, h); }
      const who = await ownerCheck(req, env, b.code, OWNER_HASH);
      if (who === 'wait') return json({ error: 'Too many wrong codes. Try again tomorrow.', code: 'ownerwait' }, 429, h);
      if (who !== 'ok') return json({ error: 'wrong code', code: 'owner' }, 403, h);
      // the AI meter: what each free source used, by day; and the brake that keeps Cloudflare inside its free allowance
      if (path === '/owner/meter') return json(await AI.meterReport(env, 14), 200, h);
      if (path === '/owner/brake') return json({ brake: await AI.setBrake(env, b.brake) }, 200, h);
      if (path === '/owner/delete') { for (const k of (b.keys || []).slice(0, 200)) if (String(k).startsWith('r:')) await env.PUSH.delete(k); return json({ ok: true }, 200, h); }
      const items = []; let cursor;
      for (let i = 0; i < 5; i++) {
        const l = await env.PUSH.list({ prefix: 'r:', cursor, limit: 1000 });
        for (const k of l.keys) items.push({ key: k.name, ...(k.metadata || {}) });
        if (l.list_complete) break; cursor = l.cursor;
      }
      // full text for feedback and the newest problems
      const want = items.filter(x => x.k === 'feedback' || x.k === 'error').sort((a, z) => z.t - a.t).slice(0, 60);
      await Promise.all(want.map(async x => { try { x.full = JSON.parse(await env.PUSH.get(x.key)); } catch {} }));
      return json({ items }, 200, h);
    }

    /* ----- a question about one attached file ----- */
    if (path === '/ask-file') return askFile(req, env, h, ctx, direct, mayClaude);
    if (path === '/read-pages') return readPages(req, env, h, ctx);

    /* ----- a short spoken question → what was heard + the answer (voice) ----- */
    if (path === '/ask-voice') {
      const raw = await req.text();
      if (raw.length > 4_000_000) return json({ error: 'too long', code: 'toolong' }, 413, h);
      let body; try { body = JSON.parse(raw); } catch { return json({ error: 'bad request' }, 400, h); }
      const { audio = '', system = '', user = '' } = body;
      const mime = String(body.mime || 'audio/webm').split(';')[0];
      if (!audio || typeof audio !== 'string' || !/^(audio|video)\/[\w.+-]+$/.test(mime)) return json({ error: 'empty', code: 'empty' }, 400, h);
      let bytes; try { bytes = Uint8Array.fromBase64(audio); } catch { return json({ error: 'bad audio', code: 'bad' }, 400, h); }
      const heard = await AI.hear(env, ctx, { audio: bytes.buffer, mime, langs: langList(body.langs || 'ar,en'), fast: true });
      if (!heard.ok) return heard.fail(h);
      const said = heard.text.replace(/\s+/g, ' ').trim();
      const lang = heard.lang === 'ar' || /[؀-ۿ]/.test(said) ? 'ar' : 'en';
      if (!said) return AI.modelResponse(h, heard.model, `Q (${lang}): …\n` + (lang === 'ar' ? 'لم أسمعك جيدًا. أعد من فضلك.' : "I didn't catch that. Please say it again."), 'STOP');
      return AI.talk(env, ctx, h, { system: String(system), maxTokens: 900, prefer: 'groq', direct, prefix: `Q (${lang}): ${said}\n`,
        user: `${String(user)}\n\nWHAT THE PERSON JUST SAID (written from their voice; small hearing mistakes are possible):\n${said}` });
    }

    /* ----- text → notes, and the assistant's answers ----- */
    if (path === '/write') {
      const raw = await req.text();
      if (raw.length > MAX_BODY) return json({ error: 'text too long', code: 'toolong' }, 413, h);
      let body; try { body = JSON.parse(raw); } catch { return json({ error: 'bad request' }, 400, h); }
      const { system = '', user = '', maxTokens = 30000, json: wantJson = true, studyNotes = false, assistant = false, claude = false, think = false, careful = false } = body || {};
      if (typeof system !== 'string' || typeof user !== 'string' || !user) return json({ error: 'bad request' }, 400, h);
      const structured = studyNotes === true && wantJson;
      const fullSystem = structured ? (system + '\n\n' + NOTE_SHAPE).trim() : assistant === true ? system : (system + '\n\n' + CLAUDE_NOTE_FORMAT).trim();
      // Claude is asked for by name only for notes and meeting minutes (and the assistant when it writes minutes)
      return AI.talk(env, ctx, h, { system: fullSystem, user, json: !!wantJson, maxTokens, prefer: assistant === true && careful !== true ? 'groq' : 'cf', direct, think: assistant === true && think === true, claude: await mayClaude(claude), last: () => mayClaude(true) });
    }

    /* ----- an audio piece → its transcript; a photo of a page → its text ----- */
    if (path === '/transcribe') {
      const len = Number(req.headers.get('content-length') || 0);
      const mime = (url.searchParams.get('mime') || req.headers.get('content-type') || '').split(';')[0].trim();
      if (!len || !req.body) return json({ error: 'empty', code: 'empty' }, 411, h);
      if (len > MAX_AUDIO) return json({ error: 'piece too big', code: 'toolong' }, 413, h);
      if (!/^(audio|video|image)\/[\w.+-]+$/.test(mime)) return json({ error: 'not audio', code: 'type' }, 415, h);
      if (mime.startsWith('image/')) {
        if (len > 12_000_000) return json({ error: 'photo too big', code: 'toolong' }, 413, h);
        return AI.talk(env, ctx, h, { system: READ, user: 'Read this page.', images: [{ mime, data: b64(await req.arrayBuffer()) }], maxTokens: 8000, stream: false, prefer: 'cf' });
      }
      // a piece Groq can take is kept in memory (so Cloudflare can try it too); a bigger one goes straight to Cloudflare
      const audio = len <= AI.GROQ_AUDIO_MAX ? await req.arrayBuffer() : req.body;
      // the person's own names and terms (Me → My words): Whisper listens for them
      const words = (url.searchParams.get('words') || '').replace(/[\u0000-\u001f]/g, ' ').slice(0, 400);
      const heard = await AI.hear(env, ctx, { audio, mime, langs: langList(url.searchParams.get('langs')), words });
      if (!heard.ok) return heard.fail(h);
      // ?timed=1: the words with their times, for subtitles on a video
      if (url.searchParams.get('timed') === '1') return json({ text: heard.text || '', segments: heard.segs || [], lang: heard.lang || '', duration: heard.duration || 0 }, 200, h);
      return AI.modelResponse(h, heard.model, heard.text || '[[NOSPEECH]]', 'STOP');
    }

    /* ----- YouTube link → transcript of one time range ----- */
    if (path === '/youtube') {
      let body; try { body = await req.json(); } catch { return json({ error: 'bad request' }, 400, h); }
      const id = ytId(body.url || '');
      if (!id) return json({ error: 'bad link', code: 'badlink' }, 400, h);
      if (!env.GEMINI_API_KEY) return json({ error: 'YouTube links are not available on this server', code: 'bad' }, 400, h);
      const start = Math.max(0, Math.floor(Number(body.start) || 0)), end = Math.max(start + 60, Math.floor(Number(body.end) || start + 900));
      const file = { fileData: { fileUri: 'https://www.youtube.com/watch?v=' + id } };
      const ask = { text: `Transcribe the speech in this part of the video (from second ${start} to second ${end}).
If the video ends inside this part, write [[END]] on its own line at the very end.
If this part is after the end of the video, reply only: [[END]]` };
      return generate(env, h, { models: HEAR_MODELS, system: HEAR, maxTokens: 60000, wantJson: false, variants: [
        { parts: [{ ...file, videoMetadata: { startOffset: start + 's', endOffset: end + 's', fps: 0.2 } }, ask], temperature: 0, config: { mediaResolution: 'MEDIA_RESOLUTION_LOW' } },
        { parts: [{ ...file, videoMetadata: { startOffset: start + 's', endOffset: end + 's' } }, ask], temperature: 0 },
      ] });
    }

    return json({ error: 'not found' }, 404, h);
  },
};
