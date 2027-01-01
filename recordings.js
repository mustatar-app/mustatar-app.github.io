/* Mustatar — Recordings & meetings: every file you transcribe is kept here as a dated text copy.
   The sound is kept until its notes are saved, then 7 more days (so a cut-off transcript can always be heard again),
   unless you tick "Keep the audio"; sound never made into notes goes after 30 days; above 1 GB the oldest noted sound goes first.
   Recordings not transcribed yet, or still being transcribed, show what is left. */
(() => {
'use strict';
const J = window.JN; if (!J) return;
const { esc } = J;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const L = (en, ar) => window.ZadLang === 'ar' ? ar : en;
const DAYS = 7, DAY = 864e5;   // the sound is kept until its notes are saved, then 7 more days
const CAP = 1024 * 1024 * 1024;   // above 1 GB of kept sound, the oldest sound that already has its notes goes first
const toast = t => window.JundCal?.toast(t);

/* ---------- storage on the phone ---------- */
const DB = () => new Promise((res, rej) => {
  const r = indexedDB.open('mustatar-tx', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('items', { keyPath: 'id' });
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
async function tx(mode, fn) {
  const db = await DB();
  return new Promise((res, rej) => { const t = db.transaction('items', mode); const r = fn(t.objectStore('items')); t.oncomplete = () => res(r?.result); t.onerror = () => rej(t.error); });
}
const all = () => tx('readonly', o => o.getAll()).then(l => (l || []).sort((a, b) => b.created - a.created));
const get = id => tx('readonly', o => o.get(id));
const put = it => tx('readwrite', o => o.put(it));
// changes a few things of one item in a single step, so two writers never undo each other
const patch = (id, p) => tx('readwrite', o => { const g = o.get(id); g.onsuccess = () => { if (g.result) o.put({ ...g.result, ...p }); }; }).then(() => paint()).catch(() => {});
const del = id => tx('readwrite', o => o.delete(id));
const newId = () => 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

/* ---------- called by the transcriber (app.js) ---------- */
// the true state of every job: which ones are running in this opening of the app, and the last step of each
// (kept apart from the sound, so writing it down every few seconds costs nothing)
const mine = new Set();
const steps = () => J.store.get('jobSteps', {}) || {};
function setStep(id, s) { const m = steps(); if (s) m[id] = { s: String(s).slice(0, 160), at: Date.now() }; else delete m[id]; J.store.set('jobSteps', m); }
let stepT = 0; const newest = new Map();
function step(p, s) { if (!p.txid) return; newest.set(p.txid, s); stepT ||= setTimeout(() => { stepT = 0; for (const [id, x] of newest) if (mine.has(id)) setStep(id, x); newest.clear(); live(); }, 1000); }
// the step under each running item is written in place, without drawing the list again
function live() { const sc = screen(); if (!sc || sc.hidden) return; const m = steps(); $$('.rx-head', sc).forEach(h => { const e = $('.rx-step', h); if (e && m[h.dataset.id]?.s) e.textContent = m[h.dataset.id].s; }); }
const onServer = id => Object.values(J.store.get('srvJobs', {}) || {}).some(j => j.txid === id);   // heard by the server: it goes on with the app closed
// the app was opened again: what was running on the phone stopped with it. Say so, instead of "transcribing now" for ever
async function wake() {
  for (const it of await all().catch(() => [])) if ((it.status === 'working' || it.status === 'waiting') && !mine.has(it.id) && !onServer(it.id)) await patch(it.id, { status: 'stopped' });
  paint();
}
async function started(p) {
  try {
    // carried on: the same job goes on (same sound, or the same video), not a second one beside it
    p.txid ||= p.file?._txid || (p.yt && (await all()).find(i => i.yt === p.yt && i.status !== 'done' && !mine.has(i.id))?.id) || newId();
    mine.add(p.txid);
    const old = await get(p.txid);
    const sid = p.file?._sid || null;
    await put({ ...(old || {}), id: p.txid, name: p.unit || p.file?._name || p.file?.name || 'Recording', created: old?.created || Date.now(),
      kind: p.yt ? 'youtube' : p.images ? 'photos' : 'audio', yt: p.yt || '', status: 'working', begun: Date.now(), err: '', sid,
      audio: sid ? null : (old?.audio || (p.file && !p.images ? p.file : null)), keep: old?.keep || false });
    paint();
  } catch {}
}
async function finished(p, err) {
  try {
    if (!p.txid) await started(p);
    mine.delete(p.txid); setStep(p.txid, '');
    const it = await get(p.txid); if (!it) return;
    if (p.text) { it.status = 'done'; it.text = p.text; it.raw = p.raw || ''; it.at = Date.now(); it.err = ''; it.words = p.text.split(/\s+/).filter(Boolean).length;
      if (!it.sid && p.audio && p.audio.size < (it.audio?.size || Infinity)) it.audio = p.audio; }
    else { it.status = 'failed'; it.err = err || 'Not finished'; }
    await put(it);
    if (it.status === 'done') await cleanup();
    paint();
  } catch {}
}

// a clean script or meeting minutes made from a transcript, kept with it in the app
async function keepText(p, text, type) {
  try {
    if (!p.txid) { await started(p); await finished(p, ''); }
    const it = await get(p.txid); if (!it) return;
    it[type === 'minutes' ? 'minutes' : 'script'] = text; await put(it); paint();
  } catch {}
}

/* ---------- the clean-up: the sound is kept until its notes exist (then 7 days); never notes made → 30 days ---------- */
const soundAge = it => it.noteId && it.noted ? Date.now() - it.noted >= DAYS * DAY : Date.now() - (it.at || Date.now()) >= 30 * DAY;
async function dropSound(it) {
  if (it.sid) await window.JundRecorder?.remove?.(it.sid).catch(() => {});
  it.audio = null; it.sid = null; it.audioGone = Date.now(); await put(it);
}
async function cleanup() {
  const items = await all().catch(() => []);
  for (const it of items) {
    if (it.files && !mine.has(it.id) && (it.noteId || Date.now() - it.created > 30 * DAY)) await patch(it.id, { files: null });   // files kept only until their notes exist
    if (it.status !== 'done' || it.keep || (!it.audio && !it.sid)) continue;
    if (soundAge(it)) await dropSound(it);
  }
  // the phone's space: above the cap, the oldest sound that already has its notes goes first (never one still waiting)
  const kept = (await all().catch(() => [])).filter(it => it.audio && !it.keep);
  let total = kept.reduce((n, it) => n + (it.audio.size || 0), 0);
  if (total > CAP) {
    for (const it of kept.filter(x => x.noteId).sort((a, b) => (a.noted || 0) - (b.noted || 0))) {
      if (total <= CAP) break;
      total -= it.audio.size || 0; await dropSound(it);
      toast(window.ZadLang === 'ar' ? 'حُذف أقدم صوت له ملاحظات لتوفير المساحة على الهاتف.' : 'The oldest sound that already has its notes was removed to save space on the phone.');
    }
  }
}
// called when the notes from a recording are saved
const linkNote = (txid, noteId) => patch(txid, { noteId, noted: Date.now() });
// a new piece of work from the ＋ (work.js): written down, with what it needs, before anything starts
async function begin(p) { const id = newId(); await put({ id, created: Date.now(), status: 'waiting', err: '', ...p, name: p.name || 'Recording' }); paint(); return id; }

/* ---------- the screen ---------- */
const screen = () => $('#screen-recordings');
let filter = 'all', openId = null; const views = {};
const fmtD = t => new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const fmtT = t => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const isoD = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const fileName = it => `${isoD(it.created)} ${J.safeName(it.name)}.txt`;

async function rows() {
  const items = await all().catch(() => []);
  // recordings made in the app but never sent to be transcribed
  const linked = new Set(items.map(i => i.sid).filter(Boolean));
  const sess = (await window.JundRecorder?.sessions?.().catch(() => [])) || [];
  const loose = sess.filter(s => !linked.has(s.id) && !items.some(i => i.name === s.name)).map(s => ({
    id: 'rec:' + s.id, sid: s.id, name: s.name, created: +new Date(s.started || 0) || Date.now(), secs: s.secs,
    status: s.status === 'recording' ? 'cut' : 'new', file: s.file }));
  return [...loose, ...items].sort((a, b) => b.created - a.created);
}
const STL = (en, ar) => ({ toString: () => window.ZadLang === 'ar' ? ar : en });
const STATUS = {
  waiting: [STL('In line', 'في الدور'), 'run'], stopped: [STL('Stopped, carry on', 'توقّف، أكمله'), 'left'], done: [STL('✓ Transcribed', '✓ كُتب نصه'), 'ok'], working: [STL('Transcribing…', 'يُكتب الآن…'), 'run'], failed: [STL('Not finished', 'لم يكتمل'), 'bad'],
  new: [STL('Not transcribed yet', 'لم يُكتب بعد'), 'left'], cut: [STL('Cut off, finish it', 'انقطع، أكمله'), 'left'],
};
async function paint() {
  window.JundNotes?.soon();
  const sc = screen(); if (!sc || sc.hidden) return;
  const list = await rows(), q = (window.JundNotes?.words() || '').toLowerCase();
  const left = list.filter(r => r.status !== 'done').length, done = list.length - left;
  const shown = list.filter(r => filter === 'all' || (filter === 'done' ? r.status === 'done' : r.status !== 'done')).filter(r => !q || `${r.name} ${r.text || ''}`.toLowerCase().includes(q));
  let el = $('#rx-body', sc); if (!el) { el = document.createElement('div'); el.id = 'rx-body'; sc.appendChild(el); }   // under the head of the Notes page (notes.js)
  el.innerHTML = `<p class="muted fine" data-noi18n>${L('The sound stays on this phone for 7 days after its notes are made, unless you keep it.', 'يبقى الصوت على هذا الجوال ٧ أيام بعد كتابة ملاحظاته، إلا أن تحتفظ به.')}</p>
    <div class="seg rx-filter">${[['all', (window.ZadLang === 'ar' ? 'الكل ' : 'All ') + list.length], ['done', (window.ZadLang === 'ar' ? 'المكتوبة ' : 'Done ') + done], ['left', (window.ZadLang === 'ar' ? 'المتبقية ' : 'Left ') + left]].map(([k, t]) => `<button type="button" data-f="${k}" class="${filter === k ? 'on' : ''}">${t}</button>`).join('')}</div>
    <div class="rx-list">${shown.length ? shown.map(card).join('') : `<p class="muted" style="margin-top:14px">${filter === 'left' ? 'Nothing left — everything is transcribed. ✓' : 'No recordings yet. Record a class or a meeting, or add an audio file.'}</p>`}</div>`;
  $$('[data-f]', sc).forEach(b => b.onclick = () => { filter = b.dataset.f; paint(); });
  $$('.rx-head', sc).forEach(b => b.onclick = () => { openId = openId === b.dataset.id ? null : b.dataset.id; paint(); });
  wire(sc, list);
}
function card(r) {
  const [label, cls] = r.status === 'done' && r.noteId ? [STL('✓ Ready', '✓ جاهز'), 'ok'] : STATUS[r.status] || STATUS.new, open = openId === r.id;
  const A = window.ZadLang === 'ar';
  const until = r.noteId && r.noted ? r.noted + DAYS * DAY : (r.at || Date.now()) + 30 * DAY, days = Math.max(1, Math.ceil((until - Date.now()) / DAY));
  const audioNote = r.status !== 'done' ? '' : r.audioGone ? (A ? 'حُذف الصوت بعد حفظ الملاحظات — النص محفوظ.' : 'Audio removed after the notes were saved — the text is kept.')
    : r.keep ? (A ? 'الصوت محفوظ (لن يُحذف).' : 'Audio kept (will not be deleted).')
    : (r.audio || r.sid) ? (r.noteId ? (A ? `الصوت محفوظ ${days} يومًا أخرى، ثم يُحذف.` : `Audio kept for ${days} more days, then removed.`) : (A ? 'الصوت محفوظ حتى تُصنع ملاحظاته.' : 'Audio kept until its notes are made.')) : '';
  return `<div class="rx ${open ? 'open' : ''}">
    <button type="button" class="rx-head" data-id="${esc(r.id)}"><span class="rx-t" dir="auto">${esc(r.name)}</span>
      <small class="muted">${fmtD(r.created)} · ${fmtT(r.created)}${r.words ? ` · ${r.words} words` : ''}</small>
      <span class="rx-st ${cls}">${label}</span>${r.status === 'working' ? `<small class="rx-step" dir="auto">${esc(steps()[r.id]?.s || '')}</small>` : ''}</button>
    ${r.status === 'done' && r.noteId ? `<button type="button" class="rx-open" data-act="open" data-id="${esc(r.id)}" data-noi18n>${L('Open', 'افتح')}</button>` : ''}
    ${open ? `<div class="rx-body">
      ${r.status === 'done' ? `${r.raw || r.script || r.minutes ? `<div class="seg rx-view">${[['text', r.raw ? 'Corrected' : 'Transcript'], ...(r.raw ? [['raw', 'Original']] : []), ...(r.script ? [['script', 'Clean script']] : []), ...(r.minutes ? [['minutes', 'Minutes']] : [])].map(([k, t]) => `<button type="button" data-view="${k}" data-id="${esc(r.id)}" class="${(views[r.id] || 'text') === k ? 'on' : ''}">${t}</button>`).join('')}</div>` : ''}
        <div class="rx-text" dir="auto">${esc(r[views[r.id] || 'text'] || r.text)}</div>
        <div class="row-gap"><button type="button" class="ghost small" data-act="txt" data-id="${esc(r.id)}">⤓ Save text (.txt)</button><button type="button" class="ghost small" data-act="copy" data-id="${esc(r.id)}">Copy text</button>
        ${window.JundTranscript?.can(r.heardAs?.timeline) ? `<button type="button" class="ghost small" data-act="full" data-id="${esc(r.id)}" data-noi18n>${L('Full transcript', 'النص كاملًا')}</button>` : ''}
        <button type="button" class="${r.noteId ? 'ghost' : 'primary'} small" data-act="notes" data-id="${esc(r.id)}">Make notes / minutes</button>${r.audio || r.sid ? `<button type="button" class="ghost small" data-act="play" data-id="${esc(r.id)}">▶ Listen</button>` : ''}</div>
        ${r.audio || r.sid || r.keep ? `<label class="rx-keep"><input type="checkbox" data-keep="${esc(r.id)}" ${r.keep ? 'checked' : ''}> ${window.ZadLang === 'ar' ? 'احتفظ بالصوت دائمًا' : 'Keep the audio for good'}</label>` : ''}
        <p class="muted fine">${audioNote}</p>`
      : r.status === 'working' || r.status === 'waiting' ? `<p class="muted fine" data-noi18n>${r.status === 'waiting' && r.err ? esc(r.err) : r.status === 'waiting' ? L('It waits its turn, or for the internet, and then starts by itself.', 'ينتظر دوره أو الإنترنت، ثم يبدأ وحده.') : onServer(r.id) ? L('It is being worked on by the server. It goes on even with the app closed.', 'يعمل عليه الخادم، ويستمر حتى والتطبيق مغلق.') : L('It is being worked on. Use the app as you like; if you close it, it goes on when you open it again.', 'العمل جارٍ. استعمل التطبيق كما تشاء، وإن أغلقته أكمل حين تفتحه.')}</p>${r.work ? `<div class="row-gap"><button type="button" class="ghost small" data-act="stop" data-id="${esc(r.id)}" data-noi18n>${L('Stop', 'أوقفه')}</button></div>` : ''}`
      : r.status === 'cut' ? `<p class="muted fine">The app closed while recording. The sound is saved — finish it to transcribe.</p><div class="row-gap"><button type="button" class="primary small" data-act="finish" data-id="${esc(r.id)}">Finish and transcribe</button></div>`
      : `<p class="muted fine">${r.err ? esc(r.err) + ' — ' : ''}${r.status === 'stopped' ? (A ? 'توقّف. ما سُمع محفوظ، ويكمل من حيث وقف.' : 'It stopped. What was heard is kept, and it goes on from there.') : 'This one still needs to be transcribed.'}</p><div class="row-gap"><button type="button" class="primary small" data-act="again" data-id="${esc(r.id)}">${r.status === 'stopped' ? (A ? 'أكمِل' : 'Carry on') : 'Transcribe now'}</button>${r.audio || r.sid || r.file ? `<button type="button" class="ghost small" data-act="play" data-id="${esc(r.id)}">▶ Listen</button><button type="button" class="ghost small" data-act="sound" data-id="${esc(r.id)}" data-noi18n>${L('Save the sound', 'احفظ الصوت')}</button>` : ''}</div>`}
      <div class="row-gap" style="margin-top:6px"><button type="button" class="link small danger" data-act="del" data-id="${esc(r.id)}">Delete</button></div>
    </div>` : ''}
  </div>`;
}
function wire(sc, list) {
  const find = id => list.find(r => r.id === id);
  $$('[data-view]', sc).forEach(b => b.onclick = () => { views[b.dataset.id] = b.dataset.view; paint(); });
  $$('[data-keep]', sc).forEach(c => c.onchange = async () => { const it = await get(c.dataset.keep); if (!it) return; it.keep = c.checked; await put(it); if (!c.checked) await cleanup(); toast(c.checked ? (window.ZadLang === 'ar' ? '✓ سيُحفظ الصوت' : '✓ The audio will be kept') : (window.ZadLang === 'ar' ? `يُحذف الصوت بعد ${DAYS} أيام من حفظ الملاحظات` : `The audio will be removed ${DAYS} days after its notes are saved`)); paint(); });
  $$('[data-act]', sc).forEach(b => b.onclick = async () => {
    const r = find(b.dataset.id); if (!r) return;
    const a = b.dataset.act;
    if (a === 'txt') J.download(new Blob([`${r.name}\n${fmtD(r.created)} ${fmtT(r.created)}\n\n${r.text}`], { type: 'text/plain;charset=utf-8' }), fileName(r));
    if (a === 'copy') { try { await navigator.clipboard.writeText(r[views[r.id] || 'text'] || r.text); b.textContent = '✓ Copied'; } catch {} }
    if (a === 'full') window.JundTranscript.open({ title: r.name, date: r.created, timeline: r.heardAs.timeline, heard: r.heardAs.heard, txid: r.id });
    if (a === 'notes') window.JundWork?.panel({ item: r });
    if (a === 'open') { const l = (await J.allLessons()).find(x => x.id === r.noteId); if (l) J.openLesson(l); else toast(L('These notes were deleted. You can make them again.', 'حُذفت هذه الملاحظات. تستطيع كتابتها من جديد.')); }
    if (a === 'stop') window.JundWork?.stop(r.id);
    if (a === 'play') {
      let blob = r.audio || r.file;
      if (!blob && r.sid) blob = ((await window.JundRecorder?.sessions?.()) || []).find(s => s.id === r.sid)?.file;
      if (!blob) { toast('The audio is no longer on this phone.'); return; }
      const au = document.createElement(/^video\//.test(blob.type || '') ? 'video' : 'audio'); au.playsInline = true; au.controls = true; au.src = URL.createObjectURL(blob); au.style.width = '100%';
      b.replaceWith(au); au.play().catch(() => {});
    }
    if (a === 'sound') { const f = r.audio || r.file || ((await window.JundRecorder?.sessions?.()) || []).find(s => s.id === r.sid)?.file; if (f) J.download(f, f.name || `${J.safeName(r.name)}.mp3`); else toast('The audio is no longer on this phone.'); }
    if (a === 'finish') { b.disabled = true; b.textContent = 'Working…'; await window.JundRecorder?.finish?.(r.sid); }
    if (a === 'again') {
      if (!r.id.startsWith('rec:')) { b.disabled = true; window.JundWork?.again(r.id); return; }
      const f = r.file || ((await window.JundRecorder?.sessions?.()) || []).find(x => x.id === r.sid)?.file;
      if (!f) { toast('The sound is no longer on this phone — add the file again.'); return; }
      f._sid = r.sid; f._name = r.name; window.JundWork?.quick([f]);
    }
    if (a === 'del') {
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to delete (text and audio)'; return; }
      if (r.sid) await window.JundRecorder?.remove?.(r.sid).catch(() => {});
      if (['working', 'waiting'].includes(r.status)) window.JundWork?.stop(r.id);
      if (!r.id.startsWith('rec:')) await del(r.id);
      openId = null; paint();
    }
  });
}

async function summary() {
  const list = await rows().catch(() => []);
  return { left: list.filter(r => r.status !== 'done'), done: list.filter(r => r.status === 'done') };
}
// the kept sound of a job, named as before so the parts already heard are recognised
async function fileFor(id) {
  const r = id && await get(id); if (!r) return null;
  let f = r.audio;
  if (!f && r.sid) f = ((await window.JundRecorder?.sessions?.()) || []).find(s => s.id === r.sid)?.file;
  if (!f) return null;
  const file = f instanceof File ? f : new File([f], (r.name || 'Recording') + '.mp3', { type: f.type || 'audio/mpeg' });
  if (r.sid) file._sid = r.sid;
  file._txid = r.id; return file;
}
// the words of a job that was fully heard (only its notes were missing)
const wordsOf = async id => { const r = id ? await get(id).catch(() => null) : null; return r?.status === 'done' ? r.text || '' : ''; };
// for the assistant: what is really happening with recordings, files and YouTube links right now, in plain lines
async function activity() {
  const now = Date.now(), min = t => Math.max(0, Math.round((now - t) / 60000)), s = steps(), ago = t => min(t) < 60 ? `${min(t)} min ago` : `${Math.round(min(t) / 60)} h ago`;
  return (await all().catch(() => [])).filter(it => it.status !== 'done' || now - (it.at || it.created) < 864e5).slice(0, 8).map(it => {
    const what = it.kind === 'youtube' ? 'YouTube' : ({ photos: 'photos', file: 'file', text: 'text' })[it.kind] || 'recording';
    return `- ${what} "${String(it.name).slice(0, 80)}": ` + (it.status === 'done' ? `transcribed ${ago(it.at || it.created)}${it.noteId ? ', notes saved' : ', notes not made yet'}`
      : it.status === 'working' ? `working now, started ${ago(it.begun || it.created)}${onServer(it.id) ? ', on the server (goes on with the app closed)' : ', on the phone (stops if the app is closed)'}${s[it.id] ? `; last step ${ago(s[it.id].at)}: ${s[it.id].s}` : ''}`
      : it.status === 'waiting' ? 'waiting in line; it starts by itself'
      : it.status === 'stopped' ? 'STOPPED when the app was closed; he can carry on in Notes → Recordings and files, nothing heard is lost'
      : `FAILED: ${String(it.err || 'not finished').slice(0, 160)}; he can try again in Notes → Recordings and files`);
  }).join('\n');
}
const show = id => { if (id) { openId = id; filter = 'all'; } cleanup().finally(paint); J.show('recordings'); };
const state = r => String((r.status === 'done' && r.noteId ? [STL('Ready', 'جاهز')] : STATUS[r.status] || STATUS.new)[0]).replace(/^✓ /, '');
window.JundRecs = { rows, state, begin, patch, all, get, show, claim: id => mine.add(id), release: id => { mine.delete(id); setStep(id, ''); paint(); }, step, activity, fileFor, wordsOf, started, finished, keepText, linkNote, audioFor: async id => { if (!id) return null; const it = await get(id).catch(() => null); return it?.audio || null; }, open: () => { cleanup().finally(paint); }, summary, paint };
setTimeout(() => wake().catch(() => {}), 300);
setTimeout(() => cleanup().catch(() => {}), 5000);
})();
