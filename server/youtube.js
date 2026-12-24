/* YouTube links. Google's own service (Gemini) opens the public video itself and writes down what is said: nothing is
   downloaded, no captions are taken from YouTube's pages, and the video never passes through Mustatar. That is the only
   way YouTube's rules leave open; a downloader or a caption robot would break them and close the app on Google Play.
   Two of Google's conditions for its free service are kept here, on the server: it is not offered to people in the
   European Economic Area, Switzerland and the United Kingdom, and the app asks once whether the person is 18 or older. */
export const PART = 900;           // seconds of video in one request: a quarter of an hour
export const MAX_PARTS = 16;       // four hours in one video
export const HEAR_MODELS = ['gemini-2.5-flash', 'gemini-flash-latest', 'gemini-2.5-flash-lite', 'gemini-flash-lite-latest'];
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
const rests = new Map();           // model → the time it may be asked again
export const resting = m => (rests.get(m) || 0) > Date.now();

// what Google's refusal means: used up for today, or only busy for a moment
function limitOf(text, header) {
  let d = []; try { d = JSON.parse(text)?.error?.details || []; } catch {}
  if (!Array.isArray(d)) d = [];
  const daily = d.flatMap(x => x.violations || []).some(v => /perday/i.test((v.quotaId || '') + (v.quotaMetric || '')) && Number(v.quotaValue) !== 0);
  return { daily, retryAfter: Math.ceil(Number(header) || Number.parseFloat(d.find(x => typeof x.retryDelay === 'string')?.retryDelay) || 0) };
}

/* One quarter of an hour of a video → { ok, text, end } or { ok: false, code, retryAfter }.
   code: quota (used up today) · rate (busy, try again) · bad (Google cannot open the video) · ai_busy (no answer) */
export async function hearPart(env, { id, start }) {
  if (!env.GEMINI_API_KEY) return { ok: false, code: 'off' };
  const base = env.GEMINI_BASE || 'https://generativelanguage.googleapis.com', end = start + PART;
  let daily = 0, rate = 0, busy = false;
  for (const model of HEAR_MODELS) {
    if (resting(model)) { daily++; continue; }
    for (const v of parts(id, start, end)) {
      let r;
      try {
        r = await fetch(`${base}/v1beta/models/${model}:generateContent`, {
          method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY }, signal: AbortSignal.timeout(280_000),
          body: JSON.stringify({ systemInstruction: { parts: [{ text: HEAR }] }, contents: [{ role: 'user', parts: v.parts }],
            generationConfig: { temperature: 0, maxOutputTokens: 60000, ...(v.config || {}), ...(/2\.5-flash/.test(model) ? { thinkingConfig: { thinkingBudget: 0 } } : {}) } }),
        });
      } catch { busy = true; break; }
      if (r.ok) {
        const c = (await r.json().catch(() => ({}))).candidates?.[0];
        const text = (c?.content?.parts || []).filter(x => !x.thought).map(x => x.text || '').join('').trim();
        if (c?.finishReason && c.finishReason !== 'STOP') { busy = true; break; }   // cut off: never kept half-heard; the next model is asked
        return { ok: true, model, end: /\[\[END\]\]/.test(text), text: text.replace(/\[\[END\]\]/g, '').trim() };
      }
      const why = (await r.text()).slice(0, 8000);
      if (r.status === 429) {
        const l = limitOf(why, r.headers.get('retry-after'));
        if (l.daily) { daily++; rests.set(model, pacificMidnight()); } else rate = Math.max(rate, l.retryAfter || 30);
        break;
      }
      if (r.status === 400 && !/model|not found|not supported/i.test(why)) { if (v.config) continue; return { ok: false, code: 'bad' }; }
      if (r.status === 403 && /permission|private|video/i.test(why) && !/api key/i.test(why)) return { ok: false, code: 'bad' };
      if (r.status >= 500) busy = true;
      break;
    }
  }
  if (rate) return { ok: false, code: 'rate', retryAfter: rate };
  if (busy) return { ok: false, code: 'ai_busy' };
  if (daily) return { ok: false, code: 'quota', retryAfter: Math.ceil((pacificMidnight() - Date.now()) / 1000) };
  return { ok: false, code: 'ai_busy' };
}
