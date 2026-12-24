/* YouTube links. Google's own service (Gemini) opens the public video itself and writes down what is said: nothing is
   downloaded, no captions are taken from YouTube's pages, and the video never passes through Mustatar. That is the only
   way YouTube's rules leave open; a downloader or a caption robot would break them and close the app on Google Play.
   Two of Google's conditions for its free service are kept here, on the server: it is not offered to people in the
   European Economic Area, Switzerland and the United Kingdom, and the app asks once whether the person is 18 or older. */
export const PART = 900;           // seconds of video in one request: a quarter of an hour
export const MAX_PARTS = 16;       // four hours in one video
// the best ear first (Google gives it about 20 times a day free), then the quick ones (about 500 a day each). Google's own
// "latest" name stands last, for the day the others are retired: https://ai.google.dev/gemini-api/docs/deprecations
export const HEAR_MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-flash-lite-latest'];
export const YT_A_DAY = { user: 16, anon: 8, all: 40 };   // quarters of an hour: one person's day, and the whole app's (Google stops at 8 hours)

export const HEAR = `Transcribe this recording word for word, in the language that is spoken.
- Arabic stays Arabic and English stays English. Keep words from another language exactly as they are said. Never translate.
- Do not summarize, explain, correct the speaker, or add anything.
- No timestamps. Start a new paragraph when the topic changes.
- When the speaker changes, start a new line with "- ".
- Write Quran verses, hadith and poetry exactly as recited when you recognise them.
- If there is no speech at all, reply only: [[NOSPEECH]]
Return only the transcript.`;

const CLOSED = new Set(('AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE ' +   // the European Union
  'IS LI NO CH GB GG JE IM GI ' +                                       // the rest of the EEA, Switzerland, the United Kingdom and its islands
  'GP GF MQ RE YT MF AX').split(' '));                                  // parts of France and Finland outside Europe
export const closedHere = req => CLOSED.has(String(req.cf?.country || req.headers.get('cf-ipcountry') || '').toUpperCase());

export const ytId = u => {
  try {
    const x = new URL(u);
    const id = /(^|\.)youtu\.be$/.test(x.hostname) ? x.pathname.slice(1, 12)
      : !/(^|\.)youtube\.com$/.test(x.hostname) ? null
        : x.searchParams.get('v') || (x.pathname.match(/\/(shorts|live|embed)\/([\w-]{11})/) || [])[2] || null;
    return /^[\w-]{11}$/.test(id || '') ? id : null;
  } catch { return null; }
};
export const parts = (id, start, end) => {
  const file = { fileData: { fileUri: 'https://www.youtube.com/watch?v=' + id } };
  const ask = { text: `Transcribe the speech in this part of the video (from second ${start} to second ${end}).
If the video ends inside this part, write [[END]] on its own line at the very end.
If this part is after the end of the video, reply only: [[END]]` };
  return [
    { parts: [{ ...file, videoMetadata: { startOffset: start + 's', endOffset: end + 's', fps: 0.2 } }, ask], temperature: 0, config: { mediaResolution: 'MEDIA_RESOLUTION_LOW' } },
    { parts: [{ ...file, videoMetadata: { startOffset: start + 's', endOffset: end + 's' } }, ask], temperature: 0 },
  ];
};

// Google's day ends at midnight in California; a model that is used up until then is left alone
const pacificMidnight = (now = Date.now()) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' }).formatToParts(new Date(now)).map(x => [x.type, +x.value]));
  return now + (86400 - (p.hour * 3600 + p.minute * 60 + p.second)) * 1000 + 60_000;
};
const rests = new Map();           // model → { until, daily }: when it may be asked again, and whether its day is used up
const rest = (model, ms, daily = false) => rests.set(model, { until: Date.now() + ms, daily });
const resting = m => { const r = rests.get(m); return r && r.until > Date.now() ? r : null; };

// what Google's refusal means: used up for today, or only busy for a moment
function limitOf(text, header) {
  let d = []; try { d = JSON.parse(text)?.error?.details || []; } catch {}
  if (!Array.isArray(d)) d = [];
  const daily = d.flatMap(x => x.violations || []).some(v => /perday/i.test((v.quotaId || '') + (v.quotaMetric || '')) && Number(v.quotaValue) !== 0);
  return { daily, retryAfter: Math.ceil(Number(header) || Number.parseFloat(d.find(x => typeof x.retryDelay === 'string')?.retryDelay) || 0) };
}

/* The first model that begins to answer → { ok, model, res } (a stream), or { ok: false, code, retryAfter }.
   code: quota (used up today) · rate (busy, try again) · bad (Google cannot open the video) · ai_busy (no answer)
   A model that does not begin within a minute is left for the next one: on 24 December 2026 one that hung for two minutes
   ended the whole video. "tried" says what each model answered, for the live check. */
export async function askPart(env, { id, start, end = start + PART, skip = [] }) {
  const tried = []; if (!env.GEMINI_API_KEY) return { ok: false, code: 'off', tried };
  const base = env.GEMINI_BASE || 'https://generativelanguage.googleapis.com', patience = Number(env.YT_START_MS) || 60_000;
  let daily = 0, rate = 0, busy = false;
  for (const model of HEAR_MODELS) {
    if (skip.includes(model)) { busy = true; continue; }
    const z = resting(model); if (z) { tried.push(model + ':rests'); if (z.daily) daily++; else busy = true; continue; }
    for (const v of parts(id, start, end)) {
      const t = Date.now(), late = new AbortController(), clock = setTimeout(() => late.abort(), patience); let r;
      try {
        r = await fetch(`${base}/v1beta/models/${model}:streamGenerateContent?alt=sse`, {
          method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY }, signal: late.signal,
          body: JSON.stringify({ systemInstruction: { parts: [{ text: HEAR }] }, contents: [{ role: 'user', parts: v.parts }],
            generationConfig: { temperature: 0, maxOutputTokens: 60000, ...(v.config || {}), ...(/-flash$/.test(model) ? { thinkingConfig: { thinkingLevel: 'LOW' } } : {}) } }),
        });
      } catch { tried.push(`${model}:late:${Date.now() - t}`); rest(model, 2 * patience); busy = true; break; } finally { clearTimeout(clock); }
      tried.push(`${model}:${r.status}:${Date.now() - t}`);
      if (r.ok) return { ok: true, model, res: r, tried };
      const why = (await r.text()).slice(0, 8000);
      if (r.status === 429) {
        const l = limitOf(why, r.headers.get('retry-after'));
        if (l.daily) { daily++; rest(model, pacificMidnight() - Date.now(), true); } else rate = Math.max(rate, l.retryAfter || 30);
        break;
      }
      if (r.status === 404) { rest(model, 6 * 3600_000); break; }   // retired, or not for our project
      if (r.status === 400 && !/model|not found|not supported/i.test(why)) { if (v.config) continue; return { ok: false, code: 'bad', tried }; }
      if (r.status === 403 && /permission|private|video/i.test(why) && !/api key/i.test(why)) return { ok: false, code: 'bad', tried };
      if (r.status >= 500) { busy = true; rest(model, patience); }
      break;
    }
  }
  if (rate) return { ok: false, code: 'rate', retryAfter: rate, tried };
  if (busy) return { ok: false, code: 'ai_busy', tried };
  if (daily) return { ok: false, code: 'quota', retryAfter: Math.ceil((pacificMidnight() - Date.now()) / 1000), tried };
  return { ok: false, code: 'ai_busy', tried };
}

/* One quarter of an hour of a video, heard to its end → { ok, text, end }, or as above. Read as it is written, so a long
   answer is never cut by a limit on waiting; one that is cut off is not kept: the next model is asked. */
export async function hearPart(env, { id, start }) {
  const skip = [];
  for (;;) {
    const a = await askPart(env, { id, start, skip }); if (!a.ok) return a;
    let text = '', stop = '', whole = true;
    try {
      const rd = a.res.body.getReader(), dec = new TextDecoder(), t0 = Date.now(); let buf = '';
      const line = l => { if (!l.startsWith('data:')) return; let c; try { c = JSON.parse(l.slice(5)).candidates?.[0]; } catch { return; } text += (c?.content?.parts || []).filter(x => !x.thought).map(x => x.text || '').join(''); stop = c?.finishReason || stop; };
      for (;;) {
        let clock; const next = await Promise.race([rd.read(), new Promise((_, no) => { clock = setTimeout(() => no(new Error('late')), Math.min(60_000, Math.max(1, 280_000 - (Date.now() - t0)))); })]).finally(() => clearTimeout(clock));
        if (next.done) break; buf += dec.decode(next.value, { stream: true }); const ls = buf.split('\n'); buf = ls.pop(); ls.forEach(line);
      }
      line(buf);
    } catch { whole = false; a.res.body.cancel?.().catch?.(() => {}); }
    if (whole && stop === 'STOP') { text = text.trim(); return { ok: true, model: a.model, end: /\[\[END\]\]/.test(text), text: text.replace(/\[\[END\]\]/g, '').trim() }; }
    skip.push(a.model);
  }
}
