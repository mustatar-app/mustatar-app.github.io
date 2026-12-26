/* Mustatar — the Notes page: one head (title, search, ✦ Ask, four tabs) and "All", where everything the person has written,
   recorded or added stands in one list by date. The other tabs keep their own files: My notes (keep.js), Lessons
   (app.js renderLibrary) and Recordings (recordings.js, its own screen, with the same head on top). */
(() => {
'use strict';
const J = window.JN; if (!J) return;
const { store, esc } = J;
const A = window.ZadLang === 'ar', L = (en, ar) => A ? ar : en;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const head = $('#nt-head'), lib = $('#screen-library'); if (!head || !lib) return;
const svg = d => `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const IC = { note: '<path d="M5 4h10l4 4v12H5z"/><path d="M15 4v4h4M8 12h8M8 16h5"/>', list: '<path d="M4 6.5l1.5 1.5L8 5.5M4 13l1.5 1.5L8 12M11.5 7H20M11.5 13.5H20M11.5 19H20M4.5 19H7"/>',
  lesson: '<path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5v13"/>', rec: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>' };

/* ---------- the head: the same on Notes and on Recordings ---------- */
const TABS = [['all', L('All', 'الكل')], ['keep', L('My notes', 'ملاحظاتي')], ['files', L('Lessons', 'الدروس')], ['recs', L('Recordings', 'التسجيلات')]];
head.insertAdjacentHTML('beforeend', `<div class="seg nt-seg" id="lib-seg" role="tablist" data-noi18n>${TABS.map(([k, n]) => `<button type="button" role="tab" data-seg="${k}">${n}</button>`).join('')}</div>`);
const box = document.createElement('div'); box.id = 'nt-all'; box.setAttribute('data-noi18n', ''); lib.appendChild(box);
const seg = () => store.get('notesTab', 'all');
const words = () => ($('#lib-search')?.value || '').trim();
function light(s) { $$('[data-seg]', head).forEach(b => b.setAttribute('aria-selected', String(b.dataset.seg === s))); }
function setSeg(s) {
  if (s === 'recs') { J.show('recordings'); return; }
  store.set('notesTab', s);
  if (lib.hidden && document.body.dataset.screen === 'recordings') { J.show('library'); return; }
  for (const [k] of TABS) lib.classList.toggle('seg-' + k, k === s);
  light(s); window.JundKeep?.tab?.(s); if (s === 'all') paint(); else if (s === 'files') J.renderLibrary?.(true);
}
$$('[data-seg]', head).forEach(b => b.onclick = () => setSeg(b.dataset.seg));
$('#lib-search').addEventListener('input', () => { window.JundKeep?.find?.(words()); window.JundRecs?.paint?.(); paint(); });
window.addEventListener('mustatar-screen', () => {
  const s = document.body.dataset.screen;
  if (s === 'recordings') { $('#screen-recordings').prepend(head); light('recs'); }
  else if (s === 'library') { lib.prepend(head); setSeg(seg()); }
  else if (words() && !['result', 'new'].includes(s)) { $('#lib-search').value = ''; $('#lib-search').dispatchEvent(new Event('input')); }   // a search ends when the person leaves Notes
});

/* ---------- All: one list, by date ---------- */
const clean = s => String(s || '').replace(/[*#_>`☐☑]/g, '').replace(/\s+/g, ' ').trim();
async function items() {
  const out = [];
  for (const n of await (window.JundKeep?.all?.() || [])) {
    if (n.trashed || n.archived) continue;
    const its = (n.items || []).filter(i => !i.done).map(i => i.t), tx = clean([n.text, ...its].filter(Boolean).join(' · ')), px = its.length > 1 ? its.slice(0, 8).map(x => J.bidi(clean(x))).join(' · ') : tx;
    out.push({ k: n.items ? 'list' : 'note', id: n.id, at: n.updated || n.created || 0, color: n.color, pin: !!n.pinned, title: clean(n.title) || tx.slice(0, 80) || L('Photo', 'صورة'), tag: (n.labels || [])[0] || '', pre: n.title ? px : '', all: window.JundKeep.plain(n) + ' ' + (n.labels || []).join(' ') });
  }
  const ls = await J.allLessons(), made = new Set(ls.map(l => l.id));
  for (const l of ls) {
    const n = l.notes || {}, b = ((n.sections || [])[0]?.blocks || []).map(x => x.text || (x.items || []).join(' · ')).join(' ');
    const sub = l.subject?.name || '';
    out.push({ k: 'lesson', id: l.id, at: +new Date(l.date) || 0, color: l.color, title: clean(n.title || l.unit), tag: A && sub === 'General' ? 'عام' : A && sub === 'Other subject' ? 'مادة أخرى' : sub, pre: clean(n.subtitle || n.summary || b).slice(0, 160), all: [n.title, n.subtitle, l.unit, sub].join(' ') });
  }
  // a recording whose notes are ready is already here as a lesson
  for (const r of await (window.JundRecs?.rows?.() || [])) { if (r.noteId && made.has(r.noteId)) continue;
    out.push({ k: 'rec', id: r.id, at: r.created || 0, title: r.name, tag: window.JundRecs.state(r), left: r.status !== 'done', pre: clean(r.text).slice(0, 160), all: r.name + ' ' + (r.text || '') }); }
  return out.sort((a, b) => b.at - a.at);
}
const fmt = (d, o) => J.dateText(d, A ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB', o);
let more = 80, turn = 0;
async function paint() {
  if (lib.hidden || seg() !== 'all') return;
  const me = ++turn, q = words().toLowerCase(), every = await items().catch(() => []); if (me !== turn) return;
  const l = q ? every.filter(x => x.all.toLowerCase().includes(q)) : every;
  const d0 = new Date(); d0.setHours(0, 0, 0, 0); const today = +d0, y = +new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() - 1), wk = +new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() - 6);
  const group = x => x.pin ? L('Pinned', 'مثبّتة') : x.at >= today ? L('Today', 'اليوم') : x.at >= y ? L('Yesterday', 'أمس') : x.at >= wk ? L('Last 7 days', 'آخر ٧ أيام')
    : fmt(x.at, { month: 'long', ...(new Date(x.at).getFullYear() === d0.getFullYear() ? {} : { year: 'numeric' }) });
  const when = x => x.at >= today ? J.dateText(x.at, A ? 'ar-SA-u-nu-arab' : 'en-US', { hour: 'numeric', minute: '2-digit' }) : fmt(x.at, { day: 'numeric', month: 'short' });
  const row = x => `<button type="button" class="nt-row" data-k="${x.k}" data-id="${esc(x.id)}"><span class="nt-ic" data-c="${esc(x.color || '')}">${svg(IC[x.k])}</span>
      <span class="nt-tx"><b dir="auto">${esc(x.title)}</b>${x.tag || x.pre ? `<span class="nt-sub">${x.tag ? `<i class="${x.left ? 'left' : ''}" dir="auto">${esc(x.tag)}</i>` : ''}${x.pre ? `<small dir="auto">${esc(x.pre)}</small>` : ''}</span>` : ''}</span><time>${when(x)}</time></button>`;
  const show = [...l.filter(x => x.pin), ...l.filter(x => !x.pin)]; let at = null, h = '';
  for (const x of show.slice(0, more)) { const g = group(x); if (g !== at) { h += `${at === null ? '' : '</div>'}<h2 class="nt-h">${esc(g)}</h2><div class="nt-list">`; at = g; } h += row(x); }
  box.innerHTML = show.length ? h + '</div>' + (show.length > more ? `<button type="button" class="ghost nt-more">${L('Show older', 'أظهر الأقدم')}</button>` : '')
    : `<div class="kp-empty"><b>${q ? L('Nothing has those words.', 'لا شيء فيه هذه الكلمات.') : L('Everything you write, record or add will be here', 'كل ما تكتبه أو تسجّله أو تضيفه سيظهر هنا')}</b>${q ? '' : `<span>${L('Tap ＋ to write a note, record a lesson or add a file.', 'اضغط ＋ لتكتب ملاحظة أو تسجّل درسًا أو تضيف ملفًا.')}</span><button type="button" class="ghost small" id="nt-bring">${L('Bring notes from Google Keep, Evernote or Notion', 'انقل ملاحظاتك من Google Keep أو Evernote أو Notion')}</button>`}</div>`;
  const br = $('#nt-bring', box); if (br) br.onclick = () => window.JundImport?.open();
  const mr = $('.nt-more', box); if (mr) mr.onclick = () => { more += 120; paint(); };
  $$('.nt-row', box).forEach(b => b.onclick = async () => {
    const { k, id } = b.dataset;
    if (k === 'rec') window.JundRecs?.show(id);
    else if (k === 'lesson') { const x = (await J.allLessons()).find(y => y.id === id); if (x) J.openLesson(x); }
    else window.JundKeep?.edit(id);
  });
}
let t = 0; const soon = () => { clearTimeout(t); t = setTimeout(paint, 80); };
window.JundNotes = { setSeg, seg, paint, soon, words };
setSeg(seg());
})();
