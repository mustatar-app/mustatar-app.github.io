// The free AI engine (server/engine.js) with pretend Groq and Cloudflare: does it pick the right source,
// fall back when one is full, wait in line when all are full, keep the meter, and tidy what Whisper hears?
// Run: node tests/engine_test.mjs
import * as AI from '../server/engine.js';

let failed = 0;
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) failed++; };
const enc = new TextEncoder();
const sse = events => new ReadableStream({ start(c) { for (const e of events) c.enqueue(enc.encode(`data: ${JSON.stringify(e)}\n\n`)); c.enqueue(enc.encode('data: [DONE]\n\n')); c.close(); } });
const delta = (content, finish_reason = null) => ({ choices: [{ index: 0, delta: { content }, finish_reason }] });

// ---- pretend services ----
let groq = {}, groqCalls = [];
globalThis.fetch = async (url, init = {}) => {
  url = String(url);
  if (url.startsWith('http://groq.test/audio/transcriptions')) {
    const form = init.body;
    const call = { kind: 'hear', model: form.get('model'), language: form.get('language'), name: form.get('file')?.name };
    groqCalls.push(call);
    return groq.hear(call);
  }
  if (url.startsWith('http://groq.test/chat/completions')) {
    const body = JSON.parse(init.body);
    groqCalls.push({ kind: 'chat', ...body });
    return groq.chat(body);
  }
  throw new Error('unexpected fetch ' + url);
};
const meterRows = {};
let brake = null, limits = {};
const accounts = {
  meterAdd: async (day, items) => { for (const [k, n] of Object.entries(items)) meterRows[k] = (meterRows[k] || 0) + n; },
  meterToday: async () => ({ used: { ...meterRows }, brake }),
  meterRead: async () => ({ rows: Object.entries(meterRows).map(([k, n]) => ({ day: 'today', k, n })), brake, limits }),
  setBrake: async v => { brake = v; },
  setLimits: async (model, v) => { limits[model] = v; },
};
let cf = {}, cfCalls = [];
const env = {
  GROQ_API_KEY: 'gsk_test', GROQ_BASE: 'http://groq.test',
  ACCOUNTS: { idFromName: () => 'id', get: () => accounts },
  AI: { run: async (model, input) => { cfCalls.push({ model, input }); return cf.run(model, input); } },
};
const waits = [];
const ctx = { waitUntil: p => waits.push(p) };
const settle = async () => { await Promise.all(waits.splice(0)); };
const h = { 'access-control-allow-origin': '*' };
const reset = () => { groqCalls = []; cfCalls = []; for (const k in meterRows) delete meterRows[k]; brake = null; limits = {}; AI.resetBrakeCache(); };
const readAll = async r => new TextDecoder().decode(await r.arrayBuffer());
const geminiText = body => body.split('\n').filter(l => l.startsWith('data:')).map(l => { try { return JSON.parse(l.slice(5)); } catch { return null; } })
  .filter(Boolean).map(e => (e.candidates?.[0]?.content?.parts || []).map(p => p.text).join('')).join('');
AI.setBase(env);
const okJson = obj => new Response(JSON.stringify(obj), { status: 200, headers: { 'content-type': 'application/json' } });
const fail = (status, message, headers = {}) => new Response(JSON.stringify({ error: { message } }), { status, headers });
const audio = new Uint8Array(2000).buffer;

// 1. Groq hears it; junk over silence is dropped; a long pause starts a new paragraph
reset();
groq.hear = () => okJson({ text: 'x', language: 'arabic', duration: 64, segments: [
  { start: 0, end: 5, text: ' السلام عليكم', no_speech_prob: 0.01, avg_logprob: -0.2 },
  { start: 5, end: 9, text: ' درس اليوم', no_speech_prob: 0.02, avg_logprob: -0.3 },
  { start: 14, end: 18, text: ' الباب الأول', no_speech_prob: 0.02, avg_logprob: -0.3 },
  { start: 40, end: 44, text: ' ترجمة نانسي قنقر', no_speech_prob: 0.9, avg_logprob: -1.4 },
] });
let r = await AI.hear(env, ctx, { audio, mime: 'audio/mpeg', langs: ['ar'] });
await settle();
check(r.ok && r.text === 'السلام عليكم درس اليوم\n\nالباب الأول', 'Groq hears; the made-up line over silence is dropped; a long pause starts a new paragraph');
check(groqCalls[0].model === 'whisper-large-v3' && groqCalls[0].language === 'ar' && groqCalls[0].name === 'audio.mp3', 'the best Whisper first, told the one language, with the right file name');
check(meterRows['groq.audio_sec'] === 64 && !cfCalls.length, 'the meter counts Groq seconds, and Cloudflare is not used');

// 2. Groq is full this hour (both Whisper models) → Cloudflare hears it
reset();
groq.hear = () => fail(429, 'Rate limit reached for model in organization on seconds of audio per hour (ASH): Limit 7200. Please try again in 2m10s.');
cf.run = () => ({ text: 'Good morning', transcription_info: { language: 'en', duration: 120 }, segments: [{ start: 0, end: 2, text: 'Good morning' }] });
r = await AI.hear(env, ctx, { audio, mime: 'audio/mpeg', langs: ['en', 'ar'] });
await settle();
check(r.ok && r.text === 'Good morning' && r.model === AI.MODELS.cfHear, 'Groq full → Cloudflare Whisper hears it');
check(groqCalls.length === 2 && cfCalls[0].input.audio.contentType === 'audio/mpeg', 'both Groq models were tried, then Cloudflare with the sound streamed');
groqCalls = []; cfCalls = [];
r = await AI.hear(env, ctx, { audio, mime: 'audio/aac', langs: ['en', 'ar'] });
check(r.ok && !groqCalls.length && cfCalls.length === 1, 'raw AAC (from phone videos and M4A) goes straight to Cloudflare, which reads it (Groq refuses it)');
check(AI.tidyTranscript([{ start: 0, end: 2, text: ' Thank you.' }], '', 20) === '' && AI.tidyTranscript([{ start: 0, end: 2, text: ' Thank you.' }], '', 3) === 'Thank you.', 'a long silent piece heard as only "Thank you." becomes empty; a short real one stays');
check(Math.abs(meterRows['cf.neurons'] - 4 * AI.NEURONS.audioMin) < 0.01, 'the meter counts Cloudflare units by minutes of sound');

// 3. A piece too big for Groq goes straight to Cloudflare
reset();
groq.hear = () => { throw new Error('should not be called'); };
r = await AI.hear(env, ctx, { audio: new Blob([new Uint8Array(10)]).stream(), mime: 'audio/webm', langs: [] });
check(r.ok && !groqCalls.length && cfCalls.length === 1, 'a piece over 25 MB skips Groq and goes to Cloudflare');

// 4. Everything is full right now → "wait in line", with how long
reset();
groq.hear = () => fail(429, 'Please try again in 45s', { 'retry-after': '45' });
cf.run = () => { throw new Error('3040: Capacity temporarily exceeded, please try again'); };
r = await AI.hear(env, ctx, { audio, mime: 'audio/mpeg', langs: ['ar'] });
let resp = r.fail(h), body = await resp.json();
check(!r.ok && resp.status === 429 && body.code === 'rate' && body.retryAfter === 45, 'all full now → 429 "rate" with the wait, so the app waits in line');

// 5. The day's free allowance is used up everywhere → "quota" (the app keeps the recording for tomorrow)
reset();
groq.hear = () => fail(429, 'Rate limit reached on seconds of audio per day (ASD): Limit 28800');
brake = { cfLimit: 100, paid: false }; meterRows['cf.neurons'] = 150;
r = await AI.hear(env, ctx, { audio, mime: 'audio/mpeg', langs: ['ar'] });
resp = r.fail(h); body = await resp.json();
check(body.code === 'quota' && !cfCalls.length, 'Groq used up for the day and the Cloudflare brake reached → "quota", and Cloudflare is not called');

// 6. Whisper guessed a language the person does not speak → heard again in their first language
reset();
let n = 0;
groq.hear = call => okJson(++n === 1 ? { text: 'Assalamualaikum', language: 'indonesian', duration: 10 } : { text: 'السلام عليكم', language: 'arabic', duration: 10 });
r = await AI.hear(env, ctx, { audio, mime: 'audio/mpeg', langs: ['ar', 'en'] });
check(r.text === 'السلام عليكم' && groqCalls[1].language === 'ar' && !groqCalls[0].language, 'a wrong language guess is heard again in Arabic');

// 7. Notes: Cloudflare Gemma streams straight through to a new app
reset();
cf.run = (model, input) => input.stream ? sse([delta('## Summary'), delta(' text'), { ...delta('', 'stop'), usage: { completion_tokens: 3 } }]) : null;
resp = await AI.talk(env, ctx, h, { system: 'S', user: 'a lecture', direct: true });
let text = await readAll(resp); await settle();
check(resp.headers.get('x-model') === AI.MODELS.cfText && text.includes('"content":"## Summary"') && text.includes('[DONE]'), 'notes stream straight through from Gemma on Cloudflare');
check(cfCalls[0].input.chat_template_kwargs.enable_thinking === false && cfCalls[0].input.max_tokens <= 16000, 'Gemma is asked not to think aloud, within its answer limit');
check(meterRows['cf.neurons'] > 0 && meterRows['write.cf'] === 1, 'the meter counts the note');

// 8. An older app copy gets the older format
reset();
resp = await AI.talk(env, ctx, h, { system: 'S', user: 'a lecture', direct: false });
text = await readAll(resp);
check(geminiText(text) === '## Summary text' && text.includes('"finishReason":"STOP"'), 'an older app copy gets the same answer in the older format, finished');

// 9. Cloudflare is busy → Groq writes it, quickly, without long thinking
reset();
cf.run = () => { throw new Error('3040: Capacity temporarily exceeded'); };
groq.chat = b => new Response(sse([delta('مرحبا'), { ...delta('', 'stop') }, { choices: [], usage: { total_tokens: 50 } }]), { headers: { 'content-type': 'text/event-stream' } });
resp = await AI.talk(env, ctx, h, { system: 'S', user: 'short question', direct: true });
text = await readAll(resp); await settle();
const chat = groqCalls.find(c => c.kind === 'chat');
check(chat?.model === 'openai/gpt-oss-120b' && chat.reasoning_effort === 'low' && text.includes('مرحبا'), 'Cloudflare busy → gpt-oss on Groq answers');
check(meterRows['groq.tokens'] === 50, 'the meter takes Groq’s own token count from the end of the stream');

// 10. The assistant asks Groq first
reset();
cf.run = () => { throw new Error('should not be called'); };
resp = await AI.talk(env, ctx, h, { system: 'S', user: 'hi', prefer: 'groq', direct: true });
check(resp.ok && !cfCalls.length && groqCalls.length === 1, 'the assistant goes to Groq first');

// 11. A long lecture is too big for Groq's free plan, and Cloudflare's brake is reached → "smaller" (the app cuts it to Groq's size)
reset();
brake = { cfLimit: 10, paid: false }; meterRows['cf.neurons'] = 20;
resp = await AI.talk(env, ctx, h, { system: 'S', user: 'x'.repeat(60000) });
body = await resp.json();
check(resp.status === 429 && body.code === 'smaller' && body.maxChars >= 1500 && body.maxChars < 12000 && !groqCalls.length, `a long lecture with Cloudflare used up and too big for Groq → "smaller" (${body.maxChars} characters a part), nothing sent`);
resp = await AI.talk(env, ctx, h, { system: 'S', user: 'x'.repeat(body.maxChars) });
check(resp.ok && groqCalls.length === 1, 'a part of that size is then written by Groq');

// 12. Owner allows paying past the free allowance → only a paid plan goes on; a free user still stops ($0 rule)
reset();
brake = { cfLimit: 10, paid: true }; meterRows['cf.neurons'] = 20;
cf.run = (m, input) => input.stream ? sse([delta('ok', 'stop')]) : null;
resp = await AI.talk(env, ctx, h, { system: 'S', user: 'x'.repeat(60000), direct: true });
check(cfCalls.length === 0, 'a free user never goes past the free allowance, even with paid use switched on');
reset();
brake = { cfLimit: 10, paid: true }; meterRows['cf.neurons'] = 20;
cf.run = (m, input) => input.stream ? sse([delta('ok', 'stop')]) : null;
resp = await AI.talk(env, ctx, h, { system: 'S', user: 'x'.repeat(60000), direct: true, paidPlan: true });
check(resp.ok && cfCalls.length === 1, 'with paid use switched on, a paid plan goes on past the brake');

// 13. Page reading: a bad answer from Gemma counts as a failure, Qwen on Groq reads two pages instead
reset();
cf.run = () => ({ choices: [{ message: { content: 'not json' }, finish_reason: 'stop' }], usage: { neurons: 3 } });
groq.chat = b => okJson({ choices: [{ message: { content: '{"pages":[{"page":1,"text":"a"},{"page":2,"text":"b"}]}' }, finish_reason: 'stop' }], usage: { total_tokens: 900 } });
const pages = [{ label: 'PDF page 1', mime: 'image/jpeg', data: 'AAA' }, { label: 'PDF page 2', mime: 'image/jpeg', data: 'BBB' }];
const formatResult = t => { try { return JSON.parse(t).pages.length === 2 ? t : null; } catch { return null; } };
resp = await AI.talk(env, ctx, h, { system: 'S', user: 'Read', images: pages, json: true, formatResult });
text = await readAll(resp);
const vision = groqCalls.find(c => c.kind === 'chat');
check(geminiText(text).includes('"page":2') && vision?.model === AI.MODELS.groqVision && vision.messages[1].content.some(p => p.type === 'image_url'), 'a bad page reading → Qwen on Groq reads the two page photos');

// 14. Whisper stuck in a loop: the repeated line is kept at most twice
const looped = AI.tidyTranscript([1, 2, 3, 4, 5].map(i => ({ start: i, end: i + 1, text: 'نعم' })), '');
check(looped === 'نعم نعم', 'a stuck loop of the same line is cut down');
// 14a. the full transcript: each mark points at the letter where its sentence begins, also after a dropped line and a pause
const mk = AI.tidyMarked([{ start: 0.42, end: 3, text: ' بسم الله' }, { start: 3, end: 4, text: ' Thanks for watching' }, { start: 9.06, end: 12, text: ' الدرس الأول' }], '');
check(mk.text === 'بسم الله\n\nالدرس الأول' && JSON.stringify(mk.marks) === JSON.stringify([0, 0.4, 10, 9.1]) && mk.text.slice(mk.marks[2]) === 'الدرس الأول', 'the place and second of each sentence are kept with the words');
const late = [{ start: 30, end: 40, text: ' الصيام ركن' }, { start: 42, end: 69, text: ' والنية شرط' }];
const at = w => AI.tidyMarked(late, '', 0, w).marks.filter((_, i) => i % 2).join();
check(at([{ word: 'الصيام', start: 30.1, end: 30.8 }, { word: 'ركن', start: 39, end: 40 }, { word: 'والنية', start: 65.1, end: 65.9 }, { word: 'شرط', start: 66, end: 69 }]) === '30.1,65.1', 'after a long silence a sentence begins with its first word, not in the silence');
check(at([{ word: 'الصيام', start: 30, end: 30.8 }, { word: 'والنية', start: 42, end: 65.9 }, { word: 'شرط', start: 66, end: 69 }]) === '30,64.4', 'also when that word itself was stretched over the silence');
check(at(undefined) === '30,42' && AI.tidyMarked([{ ...late[1], words: [{ word: 'والنية', start: 65.1, end: 65.9 }] }], '').marks[1] === 65.1, 'without word times nothing changes; Cloudflare gives the words inside each sentence');
check(AI.tidyMarked([{ start: 0, end: 2, text: ' Thank you.' }], '', 20).marks.length === 0, 'a silent piece has no marks');
check(AI.fileName('audio/aac') === 'audio.aac' && AI.fileName('video/webm') === 'audio.webm' && AI.langCode('Arabic') === 'ar', 'file names and language names');

// 14b. Gemma never uses its own long thinking, also when "think" is asked for (an answer took 20 to 80 seconds)
cfCalls.length = 0; await (await AI.talk(env, ctx, h, { system: 'S', user: 'hi', prefer: 'cf', think: true, direct: true })).text().catch(() => '');
check(cfCalls.length > 0 && cfCalls.every(c => c.input.chat_template_kwargs?.enable_thinking === false), 'Gemma answers without its long thinking');

// 16. Groq's cut of 14 December 2026: a model that is full rests until the time Groq named, and is not asked again and again
reset();
groq.hear = c => c.model === 'whisper-large-v3' ? fail(429, 'Rate limit reached for model `whisper-large-v3` on requests per day (RPD): Limit 100, Used 100, Requested 1. Please try again in 14m24s.') : okJson({ text: 'السلام عليكم', language: 'arabic', duration: 60 });
for (let i = 0; i < 4; i++) r = await AI.hear(env, ctx, { audio, mime: 'audio/mpeg', langs: ['ar'] });
await settle();
check(r.ok && groqCalls.filter(c => c.model === 'whisper-large-v3').length === 1 && groqCalls.filter(c => c.model === 'whisper-large-v3-turbo').length === 4, 'a full model is asked once, then left alone while the other one works');
check(limits['whisper-large-v3']?.requests === 100, 'the limit Groq wrote in its refusal is remembered');
check(meterRows['groq.hear_req'] === 4 && meterRows['groq.audio_sec'] === 240, 'the meter counts the pieces and the seconds');
// both full: the waiting time and the reason are the same as when they are really asked
groq.hear = () => fail(429, 'Rate limit reached on seconds of audio per hour (ASH): Limit 1800. Please try again in 10m0s.');
cf.run = () => { throw new Error('3040: Capacity temporarily exceeded'); };
await AI.hear(env, ctx, { audio, mime: 'audio/mpeg', langs: ['ar'] }); const asked = groqCalls.length;
r = await AI.hear(env, ctx, { audio, mime: 'audio/mpeg', langs: ['ar'] }); body = await r.fail(h).json();
check(groqCalls.length === asked && body.code === 'rate' && body.retryAfter > 300 && body.retryAfter <= 600, `both rest → "wait in line" with Groq's own time (${body.retryAfter} s), without asking`);
// a short pause (a busy minute) is no reason to rest
reset(); let calls = 0;
groq.hear = () => ++calls < 3 ? fail(429, 'Please try again in 4s', { 'retry-after': '4' }) : okJson({ text: 'نعم', language: 'arabic', duration: 60 });
cf.run = () => { throw new Error('3040: Capacity temporarily exceeded'); };
await AI.hear(env, ctx, { audio, mime: 'audio/mpeg', langs: ['ar'] }); r = await AI.hear(env, ctx, { audio, mime: 'audio/mpeg', langs: ['ar'] });
check(r.ok && r.model === 'whisper-large-v3', 'a pause of some seconds is not a rest: the best Whisper is asked again at once');

// 17. the same for writing; and a smaller allowance a minute makes a smaller request instead of a refusal
reset();
groq.chat = b => b.model === 'openai/gpt-oss-120b' ? fail(429, 'Rate limit reached on requests per day (RPD): Limit 100, Used 100. Please try again in 14m24s.')
  : new Response(JSON.stringify({ choices: [{ message: { content: '{"reply":"hi"}' }, finish_reason: 'stop' }], usage: { total_tokens: 50 } }), { status: 200, headers: { 'content-type': 'application/json', 'x-ratelimit-limit-requests': '100', 'x-ratelimit-limit-tokens': '6000' } });
for (let i = 0; i < 3; i++) resp = await AI.talk(env, ctx, h, { system: 'S', user: 'hi', prefer: 'groq', stream: false });
await settle(); const oss = groqCalls.filter(c => c.model === 'openai/gpt-oss-120b').length, last17 = groqCalls.at(-1);
check(resp.ok && oss === 1 && last17.model === 'openai/gpt-oss-20b', 'a full writing model is asked once in three messages');
check(limits['openai/gpt-oss-20b']?.tokensMin === 6000 && last17.max_completion_tokens < 6000, `Groq's own allowance a minute sets the size of the request (${last17.max_completion_tokens})`);
const report = await AI.meterReport(env);
check(report.free.groqHearReq === 200 && report.free.groqAudioSec === 14400 && report.free.groqWriteReq === 300, "the owner's page shows what Groq really gives now: 200 pieces, 4 hours, 300 answers");

// 18. a search on the web tells its steps while it works, carries on after a pause, and gives the same answer as before
{
  const real = globalThis.fetch, asked = [], sse = es => new Response(es.map(e => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(''), { status: 200 });
  const start = (index, content_block) => ({ type: 'content_block_start', index, content_block }), delta = (index, d) => ({ type: 'content_block_delta', index, delta: d }), end = index => ({ type: 'content_block_stop', index });
  const first = [{ type: 'message_start', message: { usage: { input_tokens: 9 } } }, start(0, { type: 'server_tool_use', id: 's1', name: 'web_search', input: {} }), delta(0, { type: 'input_json_delta', partial_json: '{"query":"hotels in' }), delta(0, { type: 'input_json_delta', partial_json: ' Abha price"}' }), end(0),
    start(1, { type: 'web_search_tool_result', tool_use_id: 's1', content: [{ type: 'web_search_result', url: 'https://a.example', title: 'A', encrypted_content: 'x' }, { type: 'web_search_result', url: 'https://b.example', title: 'B', encrypted_content: 'y' }] }), end(1), { type: 'message_delta', delta: { stop_reason: 'pause_turn' }, usage: { server_tool_use: { web_search_requests: 1 } } }, { type: 'message_stop' }];
  const second = [{ type: 'message_start', message: { usage: {} } }, start(0, { type: 'text', text: '' }), delta(0, { type: 'text_delta', text: '# Guide\n\n## Ab' }), delta(0, { type: 'text_delta', text: 'ha\nFrom SAR 164' }), delta(0, { type: 'citations_delta', citation: { url: 'https://a.example', title: 'A' } }), end(0), { type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { server_tool_use: { web_search_requests: 1 } } }, { type: 'message_stop' }];
  let cut = false;
  globalThis.fetch = async (u, i) => { asked.push(JSON.parse(i.body)); return cut ? sse(first.slice(0, 4)) : sse(asked.length === 1 ? first : second); };
  const steps = [], e2 = { ANTHROPIC_API_KEY: 'k' }, a = await AI.research(e2, { question: 'q', lang: 'en', full: true, maxUses: 8, onStep: x => steps.push(x) });
  check(a.ok && a.text === '# Guide\n\n## Abha\nFrom SAR 164' && a.sources.length === 1 && a.searches === 2, `the streamed answer is whole, with its sources (${a.text.length}, ${a.searches} searches)`);
  check(JSON.stringify(steps) === JSON.stringify([{ search: 'hotels in Abha price' }, { found: 2 }, { write: 'Guide' }, { write: 'Abha' }]), `the steps are the real ones (${JSON.stringify(steps)})`);
  check(asked[0].stream === true && asked[0].tools[0].max_uses === 8 && asked[1].messages[1].role === 'assistant' && asked[1].messages[1].content[0].input.query === 'hotels in Abha price' && asked[1].messages[1].content[1].content[0].encrypted_content === 'x', 'after a pause it carries on from what it had');
  check(/NEVER guess a distance or a driving time/.test(JSON.stringify(asked[0].system)) && !/driving times and seasons hardly change/.test(JSON.stringify(asked[0].system)), 'a guide never guesses how long a drive takes');
  cut = true; const b = await AI.research(e2, { question: 'q', onStep: () => {} }); check(!b.ok && b.status === 502, 'an answer that is cut off is never shown as a whole one');
  globalThis.fetch = async (u, i) => { asked.push(JSON.parse(i.body)); return new Response(JSON.stringify({ content: [{ type: 'text', text: 'Hi', citations: [] }], stop_reason: 'end_turn', usage: {} }), { status: 200 }); };
  const c = await AI.research(e2, { question: 'q' }); check(c.ok && c.text === 'Hi' && !asked.at(-1).stream && asked.at(-1).tools[0].max_uses === 4, 'without steps it works as before');
  globalThis.fetch = real;
}

// 15. Nothing set up at all → "nokey"
const bare = { ACCOUNTS: env.ACCOUNTS };
resp = await AI.talk(bare, ctx, h, { user: 'x' });
check((await resp.json()).code === 'nokey' && !AI.ready(bare), 'no AI source at all → "nokey"');

console.log(failed ? `\n${failed} check(s) failed` : '\nAll engine checks passed');
process.exit(failed ? 1 : 0);
