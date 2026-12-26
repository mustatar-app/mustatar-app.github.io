/* Mustatar — one place for all work. The ＋ (the same on every tab) takes a recording, files, photos of pages, a link or
   pasted words, asks at most two small things, and the work goes on by itself while you use the app: one after another,
   kept on the phone from the first moment, carried on when the app is opened again. Running, stopped and finished work is
   one list: Notes → Recordings and files (recordings.js); Today shows one line while something runs or has stopped. */
(() => {
'use strict';
const J = window.JN, R = window.JundRecs; if (!J || !R) return;
const { store, esc } = J;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const A = () => window.ZadLang === 'ar', L = (en, ar) => A() ? ar : en;
const toast = (t, ms, act) => window.JundCal?.toast(t, ms, act);
const MAX_TRIES = 3;                       // carried on by itself at most this often; after that only when asked

/* ---------- the line: one piece of work at a time ---------- */
const line = [];                           // ids waiting their turn
let now = null, ctl = null;                // the one being worked on, and how to stop it
const open = () => store.get('workOpen', {}) || {};      // unfinished work, so nothing else takes the same recording
function mark(id, on) { const m = open(); if (on) m[id] = 1; else delete m[id]; store.set('workOpen', m); }
const owns = id => !!(id && open()[id]);

// job: { kind: 'audio'|'photos'|'youtube'|'file'|'text', name, file, files, yt, text, minutes, how, from, to }
async function add(jobs) {
  const ids = [];
  for (const j of jobs) {
    const id = await R.begin({ name: String(j.name || L('My text', 'نصّي')).slice(0, 160), kind: j.kind, yt: j.yt || '', sid: j.file?._sid || null,
      audio: j.kind === 'audio' && !j.file?._sid ? j.file : null, files: j.files || (j.kind === 'file' ? [j.file] : null), src: j.text || '',
      work: { minutes: !!j.minutes, how: String(j.how || '').slice(0, 600), from: j.from || 0, to: j.to || 0, tries: 0 } });
    mark(id, true); line.push(id); ids.push(id);
  }
  // on Today the line itself shows it; anywhere else a short message does
  if (document.body.dataset.screen !== 'assistant' || $('#screen-assistant.talking')) toast(jobs.length > 1 ? L(`✓ ${jobs.length} added. You can go on; they are made one after another.`, `✓ أُضيفت ${J.ar(jobs.length)}. أكمل ما كنت فيه؛ تُعمل واحدة بعد أخرى.`)
    : L('✓ Added. You can go on; the notes are made by themselves.', '✓ أُضيف. أكمل ما كنت فيه؛ تُكتب الملاحظات وحدها.'), 5000, { label: L('See', 'عرض'), fn: list });
  pump(); return ids;
}
async function pump() {
  if (now) return;
  while (line.length) {
    if (navigator.onLine === false) break;             // it waits here, and goes on when the internet is back
    now = line.shift(); ctl = new AbortController();
    try { await run(now); } catch {} finally { now = null; ctl = null; paintLine(); }
  }
  paintLine();
}
addEventListener('online', () => setTimeout(pump, 1200));
async function run(id) {
  const it = await R.get(id); if (!it) return mark(id, false);
  await R.patch(id, { status: 'working', begun: Date.now(), err: '' }); R.claim(id); paintLine();
  const step = s => { R.step({ txid: id }, s); paintLine(s); };
  try {
    const lesson = await J.makeWork({ ...it, ...it.work, id, file: it.kind === 'audio' ? await R.fileFor(id) : it.files?.[0] }, step, ctl.signal,
      heard => R.patch(id, heard));                    // the words are kept as soon as they are there: they are never heard twice
    mark(id, false);
    await R.patch(id, { status: 'done', at: Date.now(), noteId: lesson.id, noted: Date.now(), files: null, src: '', ...(it.kind === 'text' && lesson.notes?.title ? { name: lesson.notes.title } : {}) });
    toast(L(`✓ Ready: ${J.bidi(lesson.notes?.title || it.name)}`, `✓ جاهز: ${J.bidi(lesson.notes?.title || it.name)}`), 6000, { label: L('Open', 'افتح'), fn: () => J.openLesson(lesson) });
    dispatchEvent(new Event('mustatar-work-done'));
  } catch (e) {
    if (ctl?.signal.aborted) { await R.patch(id, { status: 'stopped', err: '' }); mark(id, false); }
    else if (e.code === 'later') { await R.patch(id, { status: 'waiting', err: J.errText(e) }); mark(id, false); toast(`⏳ ${J.bidi(it.name)}: ${J.errText(e)}`, 8000, { label: L('See', 'عرض'), fn: list }); }   // the server goes on by itself (app.js resumeServerJobs)
    else if (e.code === 'offline' || navigator.onLine === false) { await R.patch(id, { status: 'waiting' }); line.unshift(id); }
    else {
      await R.patch(id, { status: 'failed', err: J.errText(e) }); mark(id, false);
      toast(`✗ ${J.bidi(it.name)}: ${J.errText(e)}`, 6000, { label: L('See', 'عرض'), fn: list });
    }
  } finally { R.release(id); }
}
function stop(id) {
  if (now === id) return ctl?.abort();
  const i = line.indexOf(id); if (i >= 0) line.splice(i, 1);
  mark(id, false); R.patch(id, { status: 'stopped' }); paintLine();
}
// "Carry on" or "Try again": the same work, from where it stopped
async function again(id) {
  const it = await R.get(id); if (!it || now === id || line.includes(id)) return;
  await R.patch(id, { status: 'waiting', err: '', work: { minutes: false, how: '', ...(it.work || {}), tries: 0 } });
  mark(id, true); line.push(id); pump(); paintLine();
}
// the app was opened again: what was cut off goes on by itself
async function resume() {
  for (const it of (await R.all().catch(() => [])).reverse()) {
    if (!it.work || !owns(it.id) || line.includes(it.id) || now === it.id) continue;
    const tries = (it.work.tries || 0) + 1;
    if (tries > MAX_TRIES) { mark(it.id, false); await R.patch(it.id, { status: 'stopped' }); continue; }
    await R.patch(it.id, { status: 'waiting', work: { ...it.work, tries } }); line.push(it.id);
  }
  pump();
}
setTimeout(() => resume().catch(() => {}), 1500);

/* ---------- Today: one line while something runs, waits or has stopped ---------- */
const list = () => R.show();
let lastStep = '';
async function paintLine(step) {
  if (step) lastStep = step; else if (!now) lastStep = '';
  const el = $('#work-line'); if (!el) return;
  const items = (await R.all().catch(() => [])).filter(x => x.work && !(store.get('workSeen', {}) || {})[x.id]);
  const run = items.find(x => x.id === now), wait = items.filter(x => x.status === 'waiting').length, bad = items.find(x => ['stopped', 'failed'].includes(x.status) && Date.now() - x.created < 3 * 864e5);
  const it = run || (wait ? items.find(x => x.status === 'waiting') : bad);
  el.hidden = !it; if (!it) return;
  const label = run ? (lastStep || L('Working…', 'جارٍ العمل…')) : it.status === 'waiting' ? (it.err ? L('Goes on by itself later', 'يكمل وحده لاحقًا') : navigator.onLine === false ? L('Waiting for the internet', 'ينتظر الإنترنت') : L('In line', 'في الدور')) : it.status === 'failed' ? L('Not finished', 'لم يكتمل') : L('Stopped', 'توقّف');
  el.innerHTML = `<b class="${run ? 'spin' : ''}" aria-hidden="true">${run ? '' : it.status === 'waiting' ? '⏳' : '❚❚'}</b><span dir="auto"><strong>${esc(it.name)}</strong><small dir="auto">${esc(label)}</small></span>${run && wait ? `<em data-noi18n>+${J.ar(wait)}</em>` : ''}<i aria-hidden="true">›</i>`;
  el.onclick = list;
}
addEventListener('mustatar-screen', () => paintLine());

/* ---------- the small page inside the ＋: what was chosen, two small questions, and go ---------- */
let d = null;
function panel(opts = {}) {
  d?.remove(); d = document.createElement('dialog'); d.className = 'mx-dlg wk'; d.id = 'work-panel'; d.dir = A() ? 'rtl' : 'ltr'; d.setAttribute('data-noi18n', '');
  const files = opts.files || [], imgs = files.filter(isImg), docs = files.filter(f => !isImg(f)), pdf = docs.length === 1 && !imgs.length && J.isPdfFile(docs[0]) ? docs[0] : null;
  const words = !files.length && !opts.item;
  d.innerHTML = `<b class="mx-dlg-h">${words ? L('A link or some text', 'رابط أو نص') : L('Turn into notes', 'حوّلها إلى ملاحظات')}</b>
    ${words ? `<textarea id="wk-in" rows="4" dir="auto" placeholder="${L('Paste a link (YouTube, Drive, a podcast, a page) or any text', 'الصق رابطًا (يوتيوب، درايف، بودكاست، صفحة) أو أي نص')}">${esc(opts.text || '')}</textarea>`
      : `<ul class="wk-files">${opts.item ? `<li dir="auto">${esc(opts.item.name)}</li>` : ''}${imgs.length ? `<li dir="auto">${imgs.length > 1 ? L(`${imgs.length} photos, read together as one lesson`, `${J.ar(imgs.length)} صور، تُقرأ معًا كدرس واحد`) : esc(imgs[0].name)}</li>` : ''}${docs.map(f => `<li dir="auto">${esc(f._name || f.name)}</li>`).join('')}</ul>`}
    ${pdf ? `<div class="wk-pages" id="wk-pages" hidden><span>${L('Pages', 'الصفحات')}</span><input id="wk-from" type="number" inputmode="numeric" min="1" value="1" aria-label="${L('From page', 'من صفحة')}"><span>–</span><input id="wk-to" type="number" inputmode="numeric" min="1" aria-label="${L('To page', 'إلى صفحة')}"><small class="muted" id="wk-n"></small></div>` : ''}
    <div class="wk-kind" role="radiogroup" aria-label="${L('What to write', 'ماذا أكتب')}"><button type="button" role="radio" data-w="notes" class="on" aria-checked="true">${L('Notes', 'ملاحظات')}</button><button type="button" role="radio" data-w="minutes" aria-checked="false">${L('Meeting minutes', 'محضر اجتماع')}</button></div>
    <input id="wk-how" dir="auto" maxlength="600" placeholder="${L('Anything special? (optional)', 'شيء خاص تريده؟ (اختياري)')}" value="${esc(opts.how || '')}">
    <p class="wk-err" id="wk-err" role="alert" hidden></p>
    <div class="wk-b"><button type="button" class="primary" id="wk-go">${L('Make notes', 'اكتب الملاحظات')}</button>${words ? `<button type="button" class="ghost" id="wk-keep">${L('Keep as it is', 'احفظه كما هو')}</button>` : ''}<button type="button" class="ghost" id="wk-x">${L('Cancel', 'إلغاء')}</button></div>
    <button type="button" class="link wk-more" id="wk-more">${L('More options: subject, language, clean script', 'خيارات أكثر: المادة واللغة والنص المرتب')}</button>`;
  document.body.appendChild(d); d.showModal(); const mine = d; mine.addEventListener('close', () => { mine.remove(); if (d === mine) d = null; }); mine.addEventListener('click', e => { if (e.target === mine) mine.close(); });
  let minutes = (J.me().use === 'work' && files.some(f => window.JundMedia?.isMedia(f))) || !!opts.minutes;
  const pick = () => $$('.wk-kind button', mine).forEach(b => { const on = (b.dataset.w === 'minutes') === minutes; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); $('#wk-go', mine).textContent = minutes ? L('Write the minutes', 'اكتب المحضر') : L('Make notes', 'اكتب الملاحظات'); });
  $$('.wk-kind button', mine).forEach(b => b.onclick = () => { minutes = b.dataset.w === 'minutes'; pick(); }); pick();
  $('#wk-x', mine).onclick = () => mine.close();
  // everything the older page can do (subject, language, a clean script, exporting the sound) stays one tap away
  $('#wk-more', mine).onclick = () => { const t = $('#wk-in', mine)?.value.trim() || ''; mine.close(); J.fullPage({ files, text: t, item: opts.item }); };
  const say = t => { const e = $('#wk-err', mine); if (!e) return; e.textContent = t; e.hidden = !t; };
  let n = 0;
  if (pdf) J.pdfPages(pdf).then(x => { if (!mine.isConnected) return; n = x; $('#wk-pages', mine).hidden = n < 2; $('#wk-to', mine).value = n; $('#wk-to', mine).max = $('#wk-from', mine).max = n; $('#wk-n', mine).textContent = L(`of ${n}`, `من ${J.ar(n)}`); }).catch(() => say(L('This file could not be opened. It may be password-protected or damaged.', 'تعذّر فتح هذا الملف. قد يكون محميًّا بكلمة مرور أو تالفًا.')));
  const keep = $('#wk-keep', mine);
  if (keep) keep.onclick = async () => { const t = $('#wk-in', mine).value.trim(); if (!t) return say(L('Paste something first.', 'الصق شيئًا أولًا.')); mine.close(); const k = await window.JundKeep?.capture({ text: t, files: [] }); toast(L('✓ Saved in My notes', '✓ حُفظ في ملاحظاتي'), 5000, k ? { label: L('Open', 'افتح'), fn: () => { window.JundKeep.open(); setTimeout(() => window.JundKeep.edit(k.id), 300); } } : null); };
  $('#wk-go', mine).onclick = async e => {
    const btn = e.currentTarget, how = $('#wk-how', mine).value.trim(), extra = { minutes, how }; say('');
    try {
      if (opts.item) { const id = opts.item.id; await R.patch(id, { work: { ...(opts.item.work || {}), minutes, how, tries: 0 } }); mine.close(); again(id); toast(L('✓ Working on it. You can go on.', '✓ يُعمل عليه. أكمل ما كنت فيه.'), 5000, { label: L('See', 'عرض'), fn: list }); return; }
      let jobs;
      if (words) {
        const t = $('#wk-in', mine).value.trim(); if (!t) return say(L('Paste something first.', 'الصق شيئًا أولًا.'));
        btn.disabled = true; btn.textContent = L('Opening…', 'أفتح…');
        jobs = await fromWords(t, extra);
      } else {
        const a = Math.max(1, +$('#wk-from', mine)?.value || 1), b = Math.min(n || 1, +$('#wk-to', mine)?.value || n);
        if (pdf && n > 1 && a > b) return say(L(`Choose pages from 1 to ${n}.`, `اختر صفحات من ١ إلى ${J.ar(n)}.`));
        jobs = fromFiles(files, { ...extra, ...(pdf && n > 1 ? { from: a, to: b } : {}) });
      }
      room(jobs);
      mine.close(); await add(jobs);
    } catch (err) { say(J.errText(err)); pick(); } finally { if (btn.isConnected) { btn.disabled = false; pick(); } }
  };
  if (words) setTimeout(() => $('#wk-in', mine)?.focus(), 60);
}
const isImg = f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic)$/i.test(f.name || '');
const base = f => String(f._name || f.name || '').replace(/\.[^.]+$/, '');
// photos chosen together are one lesson; every other file is its own
function fromFiles(files, extra = {}) {
  const imgs = files.filter(isImg), out = [];
  if (imgs.length) out.push({ kind: 'photos', files: imgs, name: imgs.length > 1 ? L(`Photos of ${imgs.length} pages`, `صور ${J.ar(imgs.length)} صفحات`) : base(imgs[0]), ...extra });
  for (const f of files.filter(x => !isImg(x)).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))) out.push({ kind: window.JundMedia?.isMedia(f) ? 'audio' : 'file', file: f, name: base(f), ...extra });
  return out;
}
// only links → each one opened; anything else is text to make notes from
async function fromWords(t, extra = {}) {
  const urls = t.match(/https?:\/\/[^\s<>"]+/gi) || [], rest = t.replace(/https?:\/\/[^\s<>"]+/gi, '').trim();
  if (!urls.length || rest.split(/\s+/).filter(Boolean).length > 25) {
    if (t.length < 200) throw new Error(L('The text is too short for notes. Use “Keep as it is”.', 'النص قصير على الملاحظات. اختر «احفظه كما هو».'));
    return [{ kind: 'text', text: t, name: t.split('\n').find(x => x.trim())?.replace(/^#+\s*/, '').trim().slice(0, 70) || L('My text', 'نصّي'), ...extra }];
  }
  if (navigator.onLine === false) throw new Error(L('Links need the internet. Try again when it is back.', 'الروابط تحتاج الإنترنت. أعد المحاولة حين يعود.'));
  const out = [], yts = urls.filter(u => /youtu\.?be/.test(u));
  for (const u of urls.filter(u => !/youtu\.?be/.test(u)).slice(0, 10)) { const r = await J.fromLink(u); if (r.yt) yts.push(r.yt); if (r.file) out.push(...fromFiles([r.file], extra)); }
  if (yts.length) out.push(...(await J.ytList(yts)).filter(x => x.yt).map(x => ({ kind: 'youtube', yt: x.yt, name: x.unit, ...extra })));
  if (!out.length) throw new Error(L('I found nothing to open in these links.', 'لم أجد في هذه الروابط ما أفتحه.'));
  return out;
}
// the month's fair share is asked for before the work begins, so nothing starts that cannot end
function room(jobs) {
  const P = window.JundPlan; if (!P) return;
  for (const [k, n] of [['yt', jobs.filter(j => j.kind === 'youtube').length], ['text', jobs.filter(j => ['file', 'text'].includes(j.kind)).length]]) {
    if (!n) continue;
    const left = P.left(k); if (!left) P.check(k);
    if (left < n) throw new Error(L(`You have ${left} left this month; choose fewer.`, `بقي لك هذا الشهر ${J.ar(left)}؛ اختر أقل.`));
    P.add(k, n);
  }
}
// a link from the assistant, a file from another screen: straight into the line
async function link(url) { try { const jobs = await fromWords(url); room(jobs); return await add(jobs); } catch (e) { toast('✗ ' + J.errText(e), 6000); return []; } }
const files = (fs, opts = {}) => fs?.length && panel({ ...opts, files: [...fs] });
const quick = fs => { const jobs = fromFiles([...fs]); room(jobs); return add(jobs); };
window.JundWork = { add, again, stop, owns, panel, files, quick, link, list, paintLine, running: () => now, waiting: () => line.length };
})();
