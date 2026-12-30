/* Mustatar — the Quran: read the Mushaf, search it, mark and highlight verses, write a note on a verse,
   read a translation (19 languages) or al-Muyassar, listen verse by verse, share a verse or send it to Studio.
   Text: Uthmani script, The Noble Qur'an Encyclopedia (quranenc.com), CC BY-SA 4.0.
   Translations: Tanzil.net and quranenc.com (via quran-json and fawazahmed0/quran-api). Tafsir al-Muyassar: King Fahd Complex (Tanzil).
   Recitation: streamed verse by verse from everyayah.com. Everything except the sound works without internet once opened. */
(() => {
'use strict';
const J = window.JN; if (!J) return;
const { esc, store } = J;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const A = () => window.ZadLang === 'ar', L = (en, ar) => A() ? ar : en;
const AD = '٠١٢٣٤٥٦٧٨٩';
const arN = n => String(n).replace(/\d/g, d => AD[d]);
const N = n => A() ? arN(n) : String(n);
const toast = (m, ms, act) => window.JundCal?.toast?.(m, ms, act);

/* ---------- data ---------- */
const TR = [
  ['en', 'English', 'Saheeh International'], ['ur', 'اردو', 'محمد جوناگڑھی'], ['ur-la', 'Roman Urdu', 'Muhammad Junagarhi'], ['hi', 'हिन्दी', 'अज़ीज़ुल हक़ उमरी'],
  ['ml', 'മലയാളം', 'Abdul Hameed Madani, Kunhi Mohammed'], ['ta', 'தமிழ்', 'Abdulhameed Baqavi'], ['bn', 'বাংলা', 'Abu Bakr Zakaria'],
  ['id', 'Indonesia', 'Kementerian Agama'], ['ms', 'Melayu', 'Abdullah Basmeih'], ['tr', 'Türkçe', 'Diyanet İşleri'],
  ['fa', 'فارسی', 'IslamHouse'], ['fr', 'Français', 'Muhammad Hamidullah'], ['es', 'Español', 'Isa García'],
  ['pt', 'Português', 'Helmi Nasr'], ['de', 'Deutsch', 'Bubenheim & Elyas'], ['ru', 'Русский', 'Elmir Kuliev'], ['zh', '中文', 'Muhammad Makin'],
  ['sw', 'Kiswahili', 'Ali Muhsin Al-Barwani'], ['ha', 'Hausa', 'Abubakar Gumi'], ['bs', 'Bosanski', 'Muhamed Mehanović'],
  ['sv', 'Svenska', 'Knut Bernström'],
];
const RECITERS = [
  ['Alafasy_128kbps', 'مشاري العفاسي', 'Mishary Alafasy'], ['Husary_64kbps', 'محمود خليل الحصري', 'Mahmoud Khalil Al-Husary'],
  ['Minshawy_Murattal_128kbps', 'محمد صديق المنشاوي', 'Muhammad Siddiq Al-Minshawi'], ['Abdul_Basit_Murattal_64kbps', 'عبد الباسط عبد الصمد', 'Abdul Basit Abdus-Samad'],
  ['Saood_ash-Shuraym_128kbps', 'سعود الشريم', 'Saud Ash-Shuraim'], ['Abu_Bakr_Ash-Shaatree_128kbps', 'أبو بكر الشاطري', 'Abu Bakr Ash-Shatri'],
];
const COLORS = { gold: '#E9A23B', green: '#4FB286', blue: '#5B8DEF', rose: '#E26D8A' };
const files = {};
const get = path => files[path] || (files[path] = fetch(path).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { delete files[path]; throw e; }));
const text = () => get('data/quran.json');           // [[name, [verses]], …]
const meta = () => get('data/q/meta.json');          // { s: [[ar, latin, meaning, m|d, count]], page[], juz[], q[], sajda[] }
const trans = code => get(`data/q/tr-${code}.json`);
const tafsir = () => get('data/q/tafsir-ar.json');
const translit = () => get('data/q/tl.json');
let T = null, M = null, START = null;                 // START[s] = index of the surah's first verse among all 6236
async function ready() {
  if (T && M) return;
  const [t, m] = await Promise.all([text(), meta()]);
  T = t.map(([n, vs]) => [n, vs.map(J.mushafMarks)]); M = m;
  START = [0]; for (let i = 0; i < 114; i++) START.push(START[i] + T[i][1].length);
}
const gi = (s, a) => START[s - 1] + a - 1;              // 0-based index of a verse in the whole Quran
const ref = (s, a) => `${s}:${a}`;
const sName = s => A() ? M.s[s - 1][0] : M.s[s - 1][1];

const set = () => {
  const s = { size: 1, tl: false, rec: RECITERS[0][0], rep: 1, rrep: 1, ...(store.get('quranSet', {}) || {}) };
  if (!s.mode) s.mode = s.tr === '' || (s.tr == null && A()) ? 'mushaf' : 'tr';     // the three ways to read
  if (!s.tr) s.tr = 'en';
  return s;
};
// the colour of the page: warm paper like a printed Mushaf (the default), plain, or night
const tone = () => document.documentElement.dataset.ink === 'night' ? 'night' : 'day';   // the share picture follows the app's look
const STAR = '<svg class="q-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.6 4.2L19 4.9l-1.3 4.5L22 12l-4.3 2.6L19 19.1l-4.4-1.3L12 22l-2.6-4.2L5 19.1l1.3-4.5L2 12l4.3-2.6L5 4.9l4.4 1.3z"/><circle cx="12" cy="12" r="3.2"/></svg>';
const MODES = () => [['mushaf', L('Mushaf', 'المصحف')], ['tr', L('Translation', 'الترجمة')], ['tafsir', L('Tafsir', 'التفسير')]];
const modeBar = st => `<div class="q-modes" role="group">${MODES().map(([k, t]) => `<button type="button" data-mode="${k}" aria-pressed="${st.mode === k}" class="${st.mode === k ? 'on' : ''}">${t}</button>`).join('')}
  ${st.mode === 'tr' ? `<button type="button" class="q-lang" id="q-lang">${esc((TR.find(t => t[0] === st.tr) || TR[0])[1])} ▾</button>` : ''}</div>`;
const saveSet = p => store.set('quranSet', { ...set(), ...p });
const marks = () => store.get('quranMarks', {}) || {};
const last = () => store.get('quranLast', null);
/* sync, one item per bookmark and one for the reading place (never one big blob): two phones never undo each other.
   Each item carries its time; the newest wins for that bookmark only. A removed bookmark is kept as a small "gone" note. */
const gone = () => store.get('quranGone', {}) || {};
const putItem = (name, v) => J.cloud?.putData?.(name, v)?.catch?.(() => {});
function setMark(k, p) {
  const all = marks(), m = { ...(all[k] || {}), ...p, t: Date.now() };
  for (const x of ['b', 'h', 'n']) if (!m[x]) delete m[x];
  const g = gone();
  if (m.b || m.h || m.n) { all[k] = m; delete g[k]; putItem('qmark:' + k, { k, ...m }); }
  else { delete all[k]; g[k] = m.t; putItem('qmark:' + k, { k, del: true, t: m.t }); }
  store.set('quranMarks', all); store.set('quranGone', g);
}
function setLast(v) {
  store.set('quranLast', v); putItem('qlast', v);
  // the reading history: when and where you read (newest first; the same sitting in the same surah is one line)
  const h = store.get('quranHist', []) || [], top = h[0];
  if (top && top.s === v.s && v.t - top.t < 20 * 60e3) h[0] = { s: v.s, a: v.a, t: v.t, from: top.from || top.a };
  else h.unshift({ s: v.s, a: v.a, t: v.t, from: v.a });
  store.set('quranHist', h.slice(0, 100));
}
/* bookmarks = where you stopped: a few colour ribbons you move as you read (like the ribbons of a printed Mushaf).
   Each has a name you can change, its place, and when it was moved. They sync one by one (newest wins). */
const RIB = { red: ['#C0392B', 'Red', 'الأحمر'], yellow: ['#E9A23B', 'Yellow', 'الأصفر'], green: ['#3E8E41', 'Green', 'الأخضر'], blue: ['#2F6FBF', 'Blue', 'الأزرق'],
  purple: ['#7B4FA0', 'Purple', 'البنفسجي'], teal: ['#1F8A8A', 'Teal', 'الفيروزي'], grey: ['#6B7280', 'Grey', 'الرمادي'] };
function ribbons() {
  let r = store.get('quranRibbons', null);
  if (!Array.isArray(r)) { r = ['red', 'yellow', 'green', 'blue'].map(c => ({ id: c, c, name: '', s: null, a: null, t: 0 })); store.set('quranRibbons', r); }
  return r.filter(x => !x.del);
}
const ribName = x => x.name || (RIB[x.c] || RIB.grey)[A() ? 2 : 1];
const ribCol = x => (RIB[x.c] || RIB.grey)[0];
function setRibbon(id, p) {
  const all = store.get('quranRibbons', null) || ribbons();
  let x = all.find(r => r.id === id);
  if (!x) { x = { id, c: p.c || 'grey', name: '', s: null, a: null }; all.push(x); }
  Object.assign(x, p, { t: Date.now() });
  store.set('quranRibbons', all); putItem('qrib:' + id, x);
  return x;
}
const ribAt = (s, a) => ribbons().filter(x => x.s === s && x.a === a);
// a bookmark or a reading place that came from another phone
function fromCloud(name, v) {
  if (!v) return;
  if (name === 'qlast') { if (v.s && (!last() || (v.t || 0) > (last().t || 0))) store.set('quranLast', v); return; }
  if (name.startsWith('qrib:')) {
    const all = store.get('quranRibbons', null) || ribbons(), x = all.find(r => r.id === v.id);
    if (x && (x.t || 0) >= (v.t || 0)) return;
    if (x) Object.assign(x, v); else all.push(v);
    store.set('quranRibbons', all); if (isOpen()) view === 'list' ? paint() : markRibbons(); return;
  }
  if (!name.startsWith('qmark:')) return;
  const k = v.k || name.slice(6), all = marks(), g = gone(), mine = Math.max(all[k]?.t || 0, g[k] || 0);
  if ((v.t || 0) <= mine) return;
  if (v.del) { delete all[k]; g[k] = v.t; }
  else { const { k: _, del: __, ...m } = v; all[k] = m; delete g[k]; }
  store.set('quranMarks', all); store.set('quranGone', g);
  if (isOpen?.()) { if (view === 'list') paint(); else if (document.body.classList.contains('q-pages')) paintBands(); }
}

/* ---------- search: Uthmani spelling compared with ordinary spelling ---------- */
function norm(s) {
  return String(s).replace(/وٰ/g, 'ا').replace(/ىٰ/g, 'ى').replace(/ٰ/g, 'ا').replace(/ۧ/g, 'ي')
    .replace(/[ؐ-ًؚ-ٟۖ-ۭـ]/g, '').replace(/[ٱأإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/[^ء-ي\s]/g, '').replace(/\s+/g, ' ').trim();
}
const loose = s => s.replace(/[ا ]/g, '');             // without alif and spaces: "الرحمن" = "الرحمان", "هذا" = "هاذا"
let IDX = null;
function index() {
  if (IDX) return IDX;
  IDX = []; T.forEach(([, vs], si) => vs.forEach((v, ai) => { const n = norm(v); IDX.push({ s: si + 1, a: ai + 1, n, l: loose(n) }); }));
  return IDX;
}
const latin = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
const digits = s => String(s).replace(/[٠-٩]/g, d => AD.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
function findSurah(q) {
  const n = norm(q).replace(/^سوره /, ''), l = latin(q).replace(/^(surah|sura|surat)/, '');
  if (!n && !l) return [];
  return M.s.map((x, i) => ({ i: i + 1, x })).filter(({ x }) => (n && loose(norm(x[0])).includes(loose(n))) || (l.length > 1 && (latin(x[1]).replace(/^al/, '').includes(l.replace(/^al/, '')) || latin(x[2]).includes(l))));
}
async function search(q) {
  await ready();
  const raw = digits(q.trim()); if (!raw) return { refs: [], surahs: [], verses: [] };
  const out = { refs: [], surahs: [], verses: [], more: 0 };
  let m = raw.match(/^(\d{1,3})\s*[:：.\-\/ ]\s*(\d{1,3})$/);
  if (m && +m[1] >= 1 && +m[1] <= 114 && +m[2] >= 1 && +m[2] <= M.s[m[1] - 1][4]) out.refs.push({ s: +m[1], a: +m[2] });
  m = raw.match(/^(?:الجزء|جزء|juz|para|part)\s*(\d{1,2})$/i); if (m && +m[1] >= 1 && +m[1] <= 30) out.refs.push({ juz: +m[1] });
  m = raw.match(/^(?:الصفحة|صفحة|ص|page|p)\s*(\d{1,3})$/i); if (m && +m[1] >= 1 && +m[1] <= 604) out.refs.push({ page: +m[1] });
  m = raw.match(/^(.+?)\s+(\d{1,3})$/);
  if (m && !/^\d+$/.test(m[1])) { const su = findSurah(m[1])[0]; if (su && +m[2] >= 1 && +m[2] <= su.x[4]) out.refs.push({ s: su.i, a: +m[2] }); }
  if (/^\d{1,3}$/.test(raw) && +raw >= 1 && +raw <= 114) out.surahs.push(+raw);
  for (const su of findSurah(raw)) if (!out.surahs.includes(su.i)) out.surahs.push(su.i);
  out.surahs = out.surahs.slice(0, 8);
  if (/[؀-ۿ]/.test(raw)) {
    const n = norm(raw); if (n.length < 2) return out;
    const strict = [], lo = loose(n), seen = new Set();
    for (const v of index()) if (v.n.includes(n)) { strict.push(v); seen.add(gi(v.s, v.a)); }
    const near = lo.length >= 3 ? index().filter(v => !seen.has(gi(v.s, v.a)) && v.l.includes(lo)) : [];
    out.verses = [...strict, ...near].map(v => ({ s: v.s, a: v.a })); out.count = out.verses.length;
  } else if (raw.length >= 3 && !/^\d+$/.test(raw)) {
    const code = set().tr || 'en', tr = await trans(code).catch(() => null);
    if (tr) {
      const words = raw.toLowerCase().split(/\s+/).filter(Boolean);
      tr.forEach((vs, si) => vs.forEach((v, ai) => { const t = v.toLowerCase(); if (words.every(w => t.includes(w))) out.verses.push({ s: si + 1, a: ai + 1, tr: code }); }));
      out.count = out.verses.length;
    }
  }
  return out;
}

/* ---------- the screen ---------- */
let view = 'list', tab = store.get('quranTab', 'surahs'), cur = null, lastQ = '';
function screen() {
  let s = $('#screen-quran');
  if (!s) { s = document.createElement('section'); s.className = 'screen'; s.id = 'screen-quran'; s.hidden = true; s.setAttribute('data-noi18n', ''); ($('#screen-adhkar') || $('#screen-me')).after(s); }
  return s;
}
const isOpen = () => { const s = $('#screen-quran'); return !!s && !s.hidden; };
const IC = {
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>', gear: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>', pause: '<path d="M8 5v14M16 5v14" stroke-width="3"/>', stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="currentColor"/>',
  mark: '<path d="M7 3.5h10v17l-5-4-5 4z"/>', ribbon: '<path d="M7 3h10v18l-5-4.5L7 21z" fill="currentColor" stroke="none"/>', addnote: '<path d="M5 4h14v9M5 4v16h8"/><path d="M17 15v6M14 18h6"/>', dots: '<circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/>', pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', note: '<path d="M5 4h14v12l-4 4H5z"/><path d="M15 20v-4h4M9 9h6M9 13h4"/>',
  book: '<path d="M4 5.5C7 4.5 10 4.5 12 6c2-1.5 5-1.5 8-.5v13c-3-1-6-1-8 .5-2-1.5-5-1.5-8-.5z"/><path d="M12 6v13"/>', globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c3 3 3 14 0 17M12 3.5c-3 3-3 14 0 17"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>', share: '<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5"/><path d="M5 12v7h14v-7"/>',
  moon: '<path d="M19.5 14.2A8 8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7z"/>',
  studio: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M8 16l3-8 3 8M9 13.5h4"/>', back: '<path d="M15 6l-6 6 6 6"/>', next: '<path d="M9 6l6 6-6 6"/>',
  repeat: '<path d="M17 3l3 3-3 3"/><path d="M4 12V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3"/><path d="M20 12v3a3 3 0 0 1-3 3H4"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
};
const svg = (p, s = 20) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const short = (t, n = 70) => { const a = Array.from(t); return a.length > n ? a.slice(0, n).join('') + '…' : t; };

async function paint() {
  const s = screen(); s.dir = A() ? 'rtl' : 'ltr';
  document.body.classList.toggle('q-reading', view === 'read' && isOpen());
  if (view === 'read' && cur) return paintRead();
  s.innerHTML = `<h1 class="screen-title">${L('The Quran', 'القرآن الكريم')}</h1>
    <label class="q-search">${svg(IC.search)}<input type="search" id="q-q" dir="auto" autocomplete="off" placeholder="${L('Surah, word, 2:255, juz 30…', 'سورة، كلمة، ٢:٢٥٥، الجزء ٣٠…')}" value="${esc(lastQ)}"></label>
    ${modeBar(set())}
    <div id="q-found"></div>
    <div id="q-home"><p class="muted">${L('Opening the Mushaf…', 'جارٍ فتح المصحف…')}</p></div>`;
  wireModes(s);
  const inp = $('#q-q', s); let t = 0;
  inp.oninput = () => { clearTimeout(t); t = setTimeout(() => found(inp.value), 220); };
  try { await ready(); } catch { $('#q-home', s).innerHTML = `<p class="muted">${L('The Quran could not be opened. Check the internet once, then it works offline.', 'تعذّر فتح المصحف. افتح الإنترنت مرة واحدة، ثم يعمل دونه.')}</p>`; return; }
  home(); if (lastQ) found(lastQ);
}
function home() {
  const box = $('#q-home'); if (!box) return;
  const l = last();
  box.innerHTML = `${l ? `<button type="button" class="q-cont" id="q-cont"><span class="q-cont-k">${L('Continue reading', 'أكمل القراءة')}</span>
      <b>${esc(sName(l.s))} · ${L('verse', 'آية')} ${N(l.a)}</b><small>${L('Juz', 'الجزء')} ${N(M.juz[gi(l.s, l.a)])} · ${L('page', 'صفحة')} ${N(M.page[gi(l.s, l.a)])}</small><span class="q-cont-go">${svg(A() ? IC.back : IC.next)}</span></button>` : ''}
    <div class="q-tabs" role="tablist">${[['surahs', L('Surahs', 'السور')], ['juz', L('Juz', 'الأجزاء')], ['saved', L('Bookmarks', 'العلامات')]].map(([k, t]) => `<button type="button" role="tab" data-tab="${k}" class="${tab === k ? 'on' : ''}">${t}</button>`).join('')}</div>
    <div class="q-list" id="q-list">${tab === 'juz' ? juzList() : tab === 'saved' ? savedList() : surahList()}</div>
    <p class="muted fine q-src">${L('Text: Uthmani script, Quran Encyclopedia (quranenc.com). Translations: Tanzil and quranenc. Tafsir: al-Muyassar, King Fahd Complex. Recitation: everyayah.com.', 'النص: الرسم العثماني من موسوعة القرآن الكريم (quranenc.com). الترجمات: تنزيل وموسوعة القرآن الكريم. التفسير: الميسّر، مجمع الملك فهد. التلاوة: everyayah.com.')}</p>`;
  $('#q-cont', box)?.addEventListener('click', () => read(l.s, l.a));
  $$('[data-tab]', box).forEach(b => b.onclick = () => { tab = b.dataset.tab; store.set('quranTab', tab); home(); });
  wireList(box);
  $$('[data-rib]', box).forEach(b => b.onclick = () => ribbonEdit(b.dataset.rib));
  $$('[data-empty]', box).forEach(b => b.onclick = () => toast(L('Open the Quran and tap the bookmark button on top to put it where you are.', 'افتح المصحف واضغط زر العلامة في الأعلى لتضعها حيث وصلت.')));
  $('#q-rib-new', box)?.addEventListener('click', async () => { if (await newRibbon()) home(); });
}
function wireList(box) {
  $$('[data-s]', box).forEach(b => b.onclick = () => read(+b.dataset.s, +(b.dataset.a || 0) || null));
  $$('[data-juz]', box).forEach(b => b.onclick = () => openJuz(+b.dataset.juz));
  $$('[data-page]', box).forEach(b => b.onclick = () => openPage(+b.dataset.page));
}
function surahList() {
  return M.s.map(([ar, lat, mean, type, n], i) => `<button type="button" class="q-row" data-s="${i + 1}"><span class="q-num">${N(i + 1)}</span>
    <span class="q-tx"><b>${A() ? esc(ar) : esc(lat)}</b><small>${A() ? '' : esc(mean) + ' · '}${type === 'm' ? L('Makki', 'مكية') : L('Madani', 'مدنية')} · ${N(n)} ${L('verses', 'آية')}</small></span>
    <span class="q-ar" lang="ar">${esc(ar)}</span></button>`).join('');
}
function juzStarts() {
  const out = []; let k = 0;
  for (let s = 1; s <= 114; s++) for (let a = 1; a <= M.s[s - 1][4]; a++, k++) if (M.juz[k] !== (k ? M.juz[k - 1] : 0)) out.push({ juz: M.juz[k], s, a });
  return out;
}
function juzList() {
  return juzStarts().map(j => `<button type="button" class="q-row" data-juz="${j.juz}"><span class="q-num">${N(j.juz)}</span>
    <span class="q-tx"><b>${L('Juz', 'الجزء')} ${N(j.juz)}</b><small>${esc(sName(j.s))} · ${L('verse', 'آية')} ${N(j.a)} · ${L('page', 'صفحة')} ${N(M.page[gi(j.s, j.a)])}</small></span>
    <span class="q-ar q-ar-s" lang="ar">${esc(short(T[j.s - 1][1][j.a - 1], 28))}</span></button>`).join('');
}
const when = t => {
  const d = new Date(t), loc = A() ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB';
  return d.toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric' }) + ' · ' + d.toLocaleTimeString(loc, { hour: 'numeric', minute: '2-digit' });
};
const placeLine = (s, a) => `${esc(sName(s))}: ${N(a)} – ${L('page', 'الصفحة')} ${N(M.page[gi(s, a)])}`;
function savedList() {
  const rib = ribbons().map(x => `<div class="q-rib-row"><button type="button" class="q-row q-rib-go" ${x.s ? `data-s="${x.s}" data-a="${x.a}"` : 'data-empty="1"'}>
      <span class="q-rib-ic" style="color:${ribCol(x)}">${svg(x.s ? IC.ribbon : IC.mark, 26)}</span>
      <span class="q-tx"><b dir="auto">${esc(ribName(x))}</b><small>${x.s ? `${when(x.t)} <span class="q-rib-at">${placeLine(x.s, x.a)}</span>` : L('Not placed yet — while reading, tap the bookmark button on top', 'لم توضع بعد — أثناء القراءة اضغط زر العلامة في الأعلى')}</small></span></button>
      <button type="button" class="q-ib q-rib-more" data-rib="${esc(x.id)}" aria-label="${L('Change', 'تعديل')}">${svg(IC.dots, 18)}</button></div>`).join('');
  const hist = (store.get('quranHist', []) || []).slice(0, 12).map(h => `<button type="button" class="q-row q-hist" data-s="${h.s}" data-a="${h.a}"><span class="q-num">${svg(IC.book, 16)}</span>
      <span class="q-tx"><b>${esc(sName(h.s))} · ${h.from && h.from !== h.a ? `${N(h.from)}–${N(h.a)}` : N(h.a)}</b><small>${when(h.t)}</small></span></button>`).join('');
  const all = Object.entries(marks()).map(([k, m]) => { const [s, a] = k.split(':').map(Number); return { s, a, ...m }; }).sort((x, y) => (y.t || 0) - (x.t || 0));
  const row = x => `<button type="button" class="q-row q-sv" data-s="${x.s}" data-a="${x.a}"><span class="q-dot" style="background:${x.h ? COLORS[x.h] : 'transparent'}">${x.b && !x.h ? svg(IC.mark, 14) : ''}</span>
    <span class="q-tx"><b>${esc(sName(x.s))} · ${N(x.a)}</b><span class="q-sv-ar" lang="ar" dir="rtl">${esc(short(T[x.s - 1][1][x.a - 1], 90))}</span>${x.n ? `<small dir="auto">📝 ${esc(short(x.n, 120))}</small>` : ''}</span></button>`;
  return `<div class="q-grp">${L('Where you stopped', 'أين توقّفت')}</div>${rib}
    <button type="button" class="link q-rib-new" id="q-rib-new">+ ${L('New bookmark', 'علامة جديدة')}</button>
    ${hist ? `<div class="q-grp">${L('Reading history', 'سجلّ القراءة')}</div>${hist}` : ''}
    ${all.length ? `<div class="q-grp">${L('Your notes and colours on verses', 'ملاحظاتك وتلوينك للآيات')}</div>${all.map(row).join('')}` : ''}`;
}
// the bookmark menu: rename, take away from its place, remove
async function ribbonEdit(id) {
  const x = ribbons().find(r => r.id === id); if (!x) return;
  const d = sheetEl();
  d.innerHTML = `<div class="q-sh-top"><b dir="auto" style="color:${ribCol(x)}">${esc(ribName(x))}</b><button type="button" class="q-ib" data-x aria-label="${L('Close', 'إغلاق')}">${svg(IC.x)}</button></div>
    <div class="q-opts">
      <button type="button" class="q-opt" data-e="name"><span><b>${L('Rename', 'إعادة التسمية')}</b></span></button>
      <div class="q-opt q-rib-cols"><span><b>${L('Colour', 'اللون')}</b></span><span>${Object.entries(RIB).map(([c, v]) => `<button type="button" data-c="${c}" class="${x.c === c ? 'on' : ''}" style="--c:${v[0]}" aria-label="${v[A() ? 2 : 1]}"></button>`).join('')}</span></div>
      ${x.s ? `<button type="button" class="q-opt" data-e="clear"><span><b>${L('Take it off the page', 'أزلها من مكانها')}</b></span></button>` : ''}
      <button type="button" class="q-opt" data-e="del"><span><b class="danger">${L('Remove this bookmark', 'احذف هذه العلامة')}</b></span></button>
    </div>`;
  const done = () => { d.close(); if (isOpen() && view === 'list') home(); };
  $('[data-x]', d).onclick = () => d.close();
  $$('[data-c]', d).forEach(b => b.onclick = () => { setRibbon(id, { c: b.dataset.c }); done(); });
  $$('[data-e]', d).forEach(b => b.onclick = async () => {
    const e = b.dataset.e;
    if (e === 'name') { d.close(); const v = await window.JundAsk?.(L('Name of this bookmark', 'اسم هذه العلامة'), { value: x.name || ribName(x), ok: L('Save', 'حفظ') }); if (v != null && v.trim()) { setRibbon(id, { name: v.trim().slice(0, 40) }); if (isOpen() && view === 'list') home(); } return; }
    if (e === 'clear') setRibbon(id, { s: null, a: null });
    if (e === 'del') setRibbon(id, { del: true });
    done();
  });
}
// put a bookmark where you are: choose which one (or a new one)
function ribbonSheet(s, a) {
  const d = sheetEl();
  const draw = () => {
    d.innerHTML = `<div class="q-sh-top"><b>${L('Bookmark this place', 'ضع علامة هنا')} · ${esc(sName(s))} ${N(a)}</b><button type="button" class="q-ib" data-x aria-label="${L('Close', 'إغلاق')}">${svg(IC.x)}</button></div>
      <div class="q-opts">${ribbons().map(x => `<button type="button" class="q-opt q-rib-pick" data-r="${esc(x.id)}"><span class="q-rib-ic" style="color:${ribCol(x)}">${svg(IC.ribbon, 22)}</span><span><b dir="auto">${esc(ribName(x))}</b><small class="muted">${x.s ? placeLine(x.s, x.a) : L('Not placed yet', 'لم توضع بعد')}</small></span></button>`).join('')}
      <button type="button" class="q-opt" data-new="1"><span><b>+ ${L('New bookmark', 'علامة جديدة')}</b></span></button></div>`;
    $('[data-x]', d).onclick = () => d.close();
    $$('[data-r]', d).forEach(b => b.onclick = () => { const x = setRibbon(b.dataset.r, { s, a }); d.close(); toast(L('✓ ', '✓ ') + ribName(x) + ' · ' + placeLine(s, a).replace(/<[^>]+>/g, '')); if (view === 'read') markRibbons(); });
    $('[data-new]', d).onclick = async () => { const x = await newRibbon(); if (x) { setRibbon(x.id, { s, a }); d.close(); toast('✓ ' + ribName(x)); if (view === 'read') markRibbons(); } };
  };
  draw();
}
async function newRibbon() {
  const used = new Set(ribbons().map(r => r.c)), c = Object.keys(RIB).find(k => !used.has(k)) || 'grey';
  const v = await window.JundAsk?.(L('Name of the new bookmark', 'اسم العلامة الجديدة'), { value: RIB[c][A() ? 2 : 1], ok: L('Add', 'إضافة') });
  if (v == null) return null;
  return setRibbon('r' + Date.now().toString(36), { c, name: v.trim().slice(0, 40) });
}
// the ribbons on the open page: a small coloured ribbon next to the verse it marks
function markRibbons() {
  if (document.body.classList.contains('q-pages')) return paintBands();
  $$('#q-body .q-rib-on').forEach(x => x.remove()); $$('#q-body .qa-rb').forEach(x => { x.classList.remove('qa-rb'); x.style.removeProperty('--rb'); });
  if (!cur) return;
  for (const x of ribbons()) if (x.s === cur.s && x.a) {
    const box = $(`#q-body [data-a="${x.a}"]`), el = box && $('.qa-num', box); if (box) { box.classList.add('qa-rb'); box.style.setProperty('--rb', ribCol(x)); }
    if (el) el.insertAdjacentHTML('beforebegin', `<span class="q-rib-on" style="color:${ribCol(x)}" title="${esc(ribName(x))}">${svg(IC.ribbon, 16)}</span>`);
  }
}
// a verse (or verses) into My notes, with its meaning and where it is from
async function toNotes(s, from, to = from) {
  if (!window.JundKeep?.addMany) { toast(L('My notes is not ready yet', 'ملاحظاتي غير جاهزة بعد')); return; }
  const st = set(), code = st.mode === 'tafsir' ? 'tafsir' : st.tr;
  let mean = null; try { mean = code === 'tafsir' ? await tafsir() : code ? await trans(code) : null; } catch {}
  const lines = [];
  for (let a = from; a <= to; a++) lines.push(`﴿${T[s - 1][1][a - 1]}﴾ (${N(a)})`);
  let text = lines.join(' ') + `\n[${M.s[s - 1][0]}: ${from === to ? arN(from) : arN(from) + '–' + arN(to)}]`;
  if (mean) { text += '\n\n' + Array.from({ length: to - from + 1 }, (_, i) => mean[s - 1][from - 1 + i]).join(' '); }
  const title = `${sName(s)} ${from === to ? N(from) : N(from) + '–' + N(to)}`;
  await window.JundKeep.addMany([{ id: 'Q' + Date.now().toString(36), title, text, labels: [L('Quran', 'القرآن')], created: Date.now() }]);
  toast(L('✓ Added to My notes', '✓ أُضيفت إلى ملاحظاتي'));
}
async function found(q) {
  lastQ = q; const box = $('#q-found'), homeBox = $('#q-home'); if (!box) return;
  if (!q.trim()) { box.innerHTML = ''; if (homeBox) homeBox.hidden = false; return; }
  const r = await search(q); if (lastQ !== q) return;
  if (homeBox) homeBox.hidden = true;
  const refs = r.refs.map(x => x.juz ? `<button type="button" class="q-row q-hit" data-juz="${x.juz}"><span class="q-num">↵</span><span class="q-tx"><b>${L('Juz', 'الجزء')} ${N(x.juz)}</b></span></button>`
    : x.page ? `<button type="button" class="q-row q-hit" data-page="${x.page}"><span class="q-num">↵</span><span class="q-tx"><b>${L('Page', 'صفحة')} ${N(x.page)}</b></span></button>`
    : `<button type="button" class="q-row q-hit" data-s="${x.s}" data-a="${x.a}"><span class="q-num">↵</span><span class="q-tx"><b>${esc(sName(x.s))} · ${N(x.a)}</b><span class="q-sv-ar" lang="ar" dir="rtl">${esc(short(T[x.s - 1][1][x.a - 1], 90))}</span></span></button>`).join('');
  const su = r.surahs.map(i => { const [ar, lat, mean, , n] = M.s[i - 1]; return `<button type="button" class="q-row" data-s="${i}"><span class="q-num">${N(i)}</span><span class="q-tx"><b>${A() ? esc(ar) : esc(lat)}</b><small>${A() ? '' : esc(mean) + ' · '}${N(n)} ${L('verses', 'آية')}</small></span><span class="q-ar" lang="ar">${esc(ar)}</span></button>`; }).join('');
  const show = r.verses.slice(0, 60);
  const tr = show.some(v => v.tr) ? await trans(show[0].tr).catch(() => null) : null;
  const vs = show.map(v => `<button type="button" class="q-row q-hit" data-s="${v.s}" data-a="${v.a}"><span class="q-tx"><b>${esc(sName(v.s))} · ${N(v.a)}</b>
    <span class="q-sv-ar" lang="ar" dir="rtl">${esc(short(T[v.s - 1][1][v.a - 1], 140))}</span>${tr ? `<small dir="auto">${esc(short(tr[v.s - 1][v.a - 1], 160))}</small>` : ''}</span></button>`).join('');
  box.innerHTML = refs + (su ? `<div class="q-grp">${L('Surahs', 'السور')}</div>${su}` : '') + (r.count ? `<div class="q-grp">${L('Verses', 'الآيات')} <small>${N(r.count)}</small></div>${vs}${r.count > 60 ? `<p class="muted fine">${L(`Showing the first 60 of ${r.count}. Add a word to narrow it.`, `أول ٦٠ من ${arN(r.count)}. أضف كلمة لتضييق البحث.`)}</p>` : ''}` : '')
    || `<p class="muted q-empty">${L('Nothing found. Try fewer letters, or a surah name, or 2:255.', 'لا نتائج. جرّب أحرفًا أقل، أو اسم سورة، أو ٢:٢٥٥.')}</p>`;
  wireList(box);
}
function openJuz(j) { const x = juzStarts().find(z => z.juz === j); if (x) read(x.s, x.a); }
function openPage(p) { const k = M.page.indexOf(p); if (k < 0) return; let s = 1; while (s < 114 && START[s] <= k) s++; read(s, k - START[s - 1] + 1); }

/* ---------- reading ---------- */
async function read(s, a) {
  screen(); await ready();
  cur = { s, a: a || null }; view = 'read';
  // opening a place on purpose (a surah, a search result, Continue reading) is where the reader now is
  const l = last();
  if (!l || l.s !== s || l.a !== (a || 1)) setLast({ s, a: a || 1, t: Date.now(), ar: M.s[s - 1][0], en: M.s[s - 1][1] });
  if (!isOpen()) J.show('quran');
  paint();
}
async function paintRead() {
  const st0 = set();
  if (st0.mode === 'mushaf' && st0.pages !== false && !pagesFailed) return paintPages();
  document.body.classList.remove('q-pages');
  settle();
  const sc = screen(), st = set(), { s } = cur, [ar, lat, mean, type, n] = M.s[s - 1], vs = T[s - 1][1], mk = marks();
  document.body.classList.add('q-reading');
  sc.style.setProperty('--q-size', (st.size || 1).toFixed(2));
  const tr = st.mode === 'tr' ? await trans(st.tr).catch(() => null) : null, tf = st.mode === 'tafsir' ? await tafsir().catch(() => null) : null;
  const tl = st.tl && st.mode !== 'mushaf' ? await translit().catch(() => null) : null, block = !!(tr || tf || tl);
  if (!cur || cur.s !== s) return;
  const verse = (a, inline) => {
    const m = mk[ref(s, a)] || {};
    const cls = `qa${m.h ? ' h-' + m.h : ''}${m.b ? ' qa-b' : ''}${m.n ? ' qa-n' : ''}`;
    // ۞ (a quarter of a hizb begins) and ۩ (a place of prostration) are already in the text: they get the saffron colour
    const body = `${esc(vs[a - 1]).replace(/۞/g, '<span class="qa-q" title="ربع الحزب">۞</span>').replace(/۩/g, '<span class="qa-sj" title="سجدة">۩</span>')} <span class="qa-num">${arN(a)}</span>`;
    return inline ? `<span class="${cls}" data-a="${a}" role="button" tabindex="0">${body}</span> `
      : `<div class="qv ${cls}" data-a="${a}" role="button" tabindex="0"><p class="qv-ar" lang="ar" dir="rtl">${body}</p>${tl ? `<p class="qv-tl" dir="ltr">${esc(tl[s - 1][a - 1])}</p>` : ''}${tr ? `<p class="qv-tr" dir="auto">${esc(tr[s - 1][a - 1])}</p>` : ''}${tf ? `<p class="qv-tf" lang="ar" dir="rtl">${esc(tf[s - 1][a - 1])}</p>` : ''}</div>`;
  };
  // the verses, page by page as in the printed Mushaf
  let html = '', pg = null, buf = [];
  const flush = () => { if (!buf.length) return; html += block ? buf.join('') : `<p class="qp-text" lang="ar" dir="rtl">${buf.join('')}</p>`; html += `<div class="qp-foot"><span>${arN(pg)}</span></div>`; buf = []; };
  for (let a = 1; a <= n; a++) { const p = M.page[gi(s, a)]; if (pg !== null && p !== pg) flush(); pg = p; buf.push(verse(a, !block)); }
  flush();
  const R = RECITERS.find(r => r[0] === st.rec) || RECITERS[0];
  sc.innerHTML = `<div class="q-bar"><button type="button" class="q-ib" id="q-back" aria-label="${L('All surahs', 'كل السور')}">${svg(A() ? IC.next : IC.back)}</button>
      <span class="q-bar-t"><b>${esc(ar)}</b><small id="q-where"></small></span>
      <button type="button" class="q-ib" id="q-ribbtn" aria-label="${L('Bookmark where you are', 'ضع علامة حيث وصلت')}">${svg(IC.mark)}</button>
      <button type="button" class="q-ib" id="q-find" aria-label="${L('Search', 'بحث')}">${svg(IC.search)}</button>
      <button type="button" class="q-ib" id="q-set" aria-label="${L('Reading settings', 'إعدادات القراءة')}">${svg(IC.gear)}</button>${modeBar(st)}</div>
    <header class="q-head"><div class="q-plaque">${STAR}<h2 lang="ar">سُورَةُ ${esc(ar)}</h2>${STAR}</div>
      <small>${A() ? '' : esc(lat) + ' · ' + esc(mean) + ' · '}${type === 'm' ? L('Makki', 'مكية') : L('Madani', 'مدنية')} · ${N(n)} ${L('verses', 'آية')}</small>
      <button type="button" class="q-listen" id="q-listen">${svg(IC.play, 16)} ${L('Listen', 'استمع')} · ${esc(A() ? R[1] : R[2])}</button>
      ${s !== 1 && s !== 9 ? '<p class="q-bas" lang="ar">بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ</p>' : ''}</header>
    <div class="q-body${block ? ' with-tr' : ''}" id="q-body">${html}</div>
    <nav class="q-nextprev">${s > 1 ? `<button type="button" class="ghost" data-go-s="${s - 1}">‹ ${esc(sName(s - 1))}</button>` : '<span></span>'}${s < 114 ? `<button type="button" class="primary" data-go-s="${s + 1}">${esc(sName(s + 1))} ›</button>` : ''}</nav>
    ${tr ? `<p class="muted fine q-src">${L('Translation of the meanings', 'ترجمة المعاني')}: ${esc((TR.find(t => t[0] === st.tr) || [])[2] || '')}</p>` : ''}${tf ? `<p class="muted fine q-src">${L('Tafsir al-Muyassar — King Fahd Complex for the Printing of the Holy Quran', 'التفسير الميسّر — مجمع الملك فهد لطباعة المصحف الشريف')}</p>` : ''}`;
  $('#q-back', sc).onclick = () => back();
  $('#q-find', sc).onclick = () => { view = 'list'; paint().then(() => $('#q-q')?.focus()); };
  $('#q-ribbtn', sc).onclick = () => ribbonSheet(s, topVerse());
  $('#q-set', sc).onclick = settings;
  $('#q-listen', sc).onclick = () => listenSheet(s, cur.a && cur.a > 1 ? cur.a : 1);
  wireModes(sc);
  $$('[data-go-s]', sc).forEach(b => b.onclick = () => { cur = { s: +b.dataset.goS, a: null }; paintRead(); scrollTo(0, 0); });
  $$('#q-body [data-a]', sc).forEach(el => { el.onclick = e => { if (getSelection()?.toString()) return; verseSheet(s, +el.dataset.a); }; el.onkeydown = e => { if (e.key === 'Enter') verseSheet(s, +el.dataset.a); }; });
  markRibbons();
  if (player.on && player.s === s) player.mark();
  const go = cur.a && cur.a > 1 ? $(`#q-body [data-a="${cur.a}"]`, sc) : null;
  if (go) { requestAnimationFrame(() => { go.scrollIntoView({ block: cur.keep ? 'start' : 'center' }); if (cur.keep) scrollBy(0, -(($('.q-bar')?.offsetHeight || 0) + 8)); else { go.classList.add('qa-flash'); setTimeout(() => go.classList.remove('qa-flash'), 1600); } cur.keep = false; }); }
  else scrollTo(0, 0);
  where();
}
/* ---------- the printed Mushaf: page by page in the King Fahd Complex script (Madinah Mushaf 1441H, QCF4),
   turned right to left like a real copy. Each page's font is read only when that page is reached, then kept. ---------- */
const MP = () => get('data/mushaf.json');
let pagesFailed = false;                // the pages could not be read (offline, first time): text for this visit only
addEventListener('online', () => { pagesFailed = false; });
const fontsOn = new Map();
const fontName = n => n ? 'QCF4_Hafs_' + String(n).padStart(2, '0') : 'QCF4_QBSML';
function pageFont(n) {
  const name = fontName(n);
  if (!fontsOn.has(name)) {
    const f = new FontFace(name, `url(mushaf/fonts/${name}.woff2)`, { display: 'block' });
    document.fonts.add(f);
    fontsOn.set(name, f.load().catch(() => { fontsOn.delete(name); }));
  }
  return fontsOn.get(name);
}
let pageOf = null;                      // "s:a" → the page where the verse begins
async function versePage(s, a) {
  if (!pageOf) {
    const mp = await MP(); pageOf = new Map();
    mp.pages.forEach(([, lines], i) => lines.forEach(l => { if (l[0] === 'h' || l[0] === 'b') return; for (let j = 0; j < l[1].length; j += 3) { const k = l[1][j] + ':' + l[1][j + 1]; if (!pageOf.has(k)) pageOf.set(k, i + 1); } }));
  }
  return pageOf.get(s + ':' + a) || 1;
}
const firstVerse = pg => { for (const l of pg[1]) if (l[0] !== 'h' && l[0] !== 'b') return { s: l[1][0], a: l[1][1] }; return { s: 1, a: 1 }; };
let pageObs = null, pageNow = 0, pageT = 0;
async function paintPages() {
  settle(2500);
  const sc = screen(), mp = await MP().catch(() => null);
  if (!mp) { toast(L('The Mushaf pages need the internet the first time — showing the text for now.', 'صفحات المصحف تحتاج الإنترنت أول مرة — يُعرض النص الآن.')); pagesFailed = true; return paintRead(); }
  const start = cur.page || await versePage(cur.s, cur.a || 1);
  document.body.classList.add('q-reading', 'q-pages');
  const st = set(), tips = store.get('mushafTips2', 0) || 0;
  sc.innerHTML = `<div class="mp-view bars" id="mp-view" data-paper="${esc(st.paper || 'auto')}">
    <div class="q-bar mp-bar mp-up"><button type="button" class="q-ib" id="q-back" aria-label="${L('All surahs', 'كل السور')}">${svg(A() ? IC.next : IC.back)}</button>
      <span class="q-bar-t"><b id="mp-name"></b><small id="q-where"></small></span>
      <button type="button" class="q-ib" id="q-ribbtn" aria-label="${L('Bookmark where you are', 'ضع علامة حيث وصلت')}">${svg(IC.mark)}</button>
      <button type="button" class="q-ib" id="q-find" aria-label="${L('Search', 'بحث')}">${svg(IC.search)}</button>
      <button type="button" class="q-ib" id="q-set" aria-label="${L('Reading settings', 'إعدادات القراءة')}">${svg(IC.gear)}</button></div>
    <div class="mp-wrap" id="mp" dir="rtl" tabindex="0" aria-label="${L('Mushaf pages. Press Enter to show or hide the tools.', 'صفحات المصحف. اضغط Enter لإظهار الأدوات أو إخفائها.')}">${Array.from({ length: 604 }, (_, i) => `<section class="mp-pg" data-p="${i + 1}"></section>`).join('')}</div>
    <div class="mp-bar mp-down">
      <div class="mp-slide"><output id="mp-at" for="mp-range"></output><input type="range" id="mp-range" dir="rtl" min="1" max="604" step="1" value="${start}" aria-label="${L('Go to a page', 'انتقل إلى صفحة')}"></div>
      <div class="mp-row">${modeBar(st)}<button type="button" class="q-ib" id="mp-moon" aria-label="${L('Light or dark page', 'صفحة فاتحة أو داكنة')}">${svg(IC.moon)}</button></div></div></div>`;
  if (!tips) { store.set('mushafTips2', 1); window.JundCal?.toast?.(L('Tap a verse for its menu. Tap the top or bottom of the page for the tools.', 'المس آية لتظهر قائمتها، والمس أعلى الصفحة أو أسفلها لتظهر الأدوات.'), 6000); }
  $('#q-back', sc).onclick = () => back();
  $('#q-find', sc).onclick = () => { document.body.classList.remove('q-pages'); view = 'list'; paint().then(() => $('#q-q')?.focus()); };
  $('#q-ribbtn', sc).onclick = () => ribbonSheet(cur.s, cur.a || 1);
  $('#q-set', sc).onclick = settings;
  $('#mp-moon', sc).onclick = () => setPaper(paperDark() ? 'cream' : 'dark');
  wireModes(sc);
  const wrap = $('#mp', sc), rng = $('#mp-range', sc);
  // sliding: a small label over the finger tells the place; the page opens when the finger is lifted
  const at = $('#mp-at', sc);
  rng.oninput = () => { at.classList.add('on'); pageAt(+rng.value); };
  rng.onchange = () => { at.classList.remove('on'); goPage(+rng.value, true); };
  rng.onblur = rng.onpointerup = rng.onpointercancel = () => setTimeout(() => at.classList.remove('on'), 300);
  // a touch on a verse opens its small menu at once; a touch beside the words (above, below, between) shows or hides the tools
  wrap.onclick = e => {
    if (getSelection()?.toString()) return;
    const v = e.target.closest('span[data-v]')?.dataset.v;
    if (v) { clearTimeout(barsT); const [vs, va] = v.split(':').map(Number); return verseSheet(vs, va); }
    bars(!barsOn());
  };
  wrap.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); bars(!barsOn()); } if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); goPage(pageNow + (e.key === 'ArrowLeft' ? 1 : -1)); } };
  pageObs?.disconnect();
  pageNow = 0;
  fitWrap(); bars(true);
  await fillPage(start);
  goPage(start, true);
  // the tools show for a moment on opening, so everyone knows they are there; touching them keeps them
  clearTimeout(barsT); barsT = setTimeout(() => { if (wrap.isConnected) bars(false); }, tips ? 2500 : 5000);
  $$('.mp-bar', sc).forEach(x => ['pointerdown', 'focusin'].forEach(k => x.addEventListener(k, () => clearTimeout(barsT))));
  // watching which page is in view starts only now, so the pages before the one opened are not read for nothing
  pageObs = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting && en.intersectionRatio > 0.6) pageShown(+en.target.dataset.p); }), { root: wrap, threshold: [0.6] });
  requestAnimationFrame(() => $$('.mp-pg', wrap).forEach(x => pageObs.observe(x)));
  if (cur.a && cur.a > 1 && cur.flash !== false) flashVerse(cur.s, cur.a);
  wrap.focus({ preventScroll: true });
}
/* the page fills the whole screen; the tools float above and below it. When they show, the page steps back a little
   between them, so nothing on it is covered and every verse can be reached. */
let barsT = 0;
const barsOn = () => !!$('#mp-view.bars');
function bars(on) {
  const v = $('#mp-view'), w = $('#mp'); if (!v || !w) return;
  clearTimeout(barsT);
  v.classList.toggle('bars', on);
  $$('.mp-bar', v).forEach(x => { x.inert = !on; });
  if (!on && document.activeElement !== w) w.focus({ preventScroll: true });
  const up = $('.mp-up', v).offsetHeight + 8, H = w.offsetHeight || innerHeight, room = H - up - $('.mp-down', v).offsetHeight - 8;
  w.style.transform = on ? `translateY(${up}px) scale(${Math.max(.4, room / H).toFixed(4)})` : '';
}
const paperDark = () => { const p = set().paper || 'auto'; return p === 'dark' || (p === 'auto' && document.documentElement.dataset.theme !== 'light'); };
function setPaper(p) { saveSet({ paper: p }); const v = $('#mp-view'); if (v) v.dataset.paper = p; }
async function pageAt(p) {
  const o = $('#mp-at'); if (!o) return;
  const f = firstVerse((await MP()).pages[p - 1]);
  o.textContent = `${sName(f.s)} · ${L('Juz', 'الجزء')} ${N(M.juz[gi(f.s, f.a)])} · ${L('page', 'صفحة')} ${N(p)}`;
}
function goPage(p, now) {
  p = Math.max(1, Math.min(604, p));
  const el = $(`#mp .mp-pg[data-p="${p}"]`); if (!el) return;
  el.scrollIntoView({ inline: 'center', block: 'nearest', behavior: now ? 'instant' : 'smooth' });
  if (now) pageShown(p, true);
}
async function pageShown(p, jumped) {
  if (p === pageNow) return;
  if (pageNow && !jumped) bars(false);   // turning the page: back to reading
  pageNow = p;
  const rg = $('#mp-range'); if (rg) rg.value = p;
  for (const q of [p, p + 1, p - 1, p + 2]) if (q >= 1 && q <= 604) fillPage(q);
  const mp = await MP(), f = firstVerse(mp.pages[p - 1]), k = gi(f.s, f.a);
  $('#mp-name') && ($('#mp-name').textContent = sName(f.s));
  const w = $('#q-where'); if (w) w.textContent = `${L('Juz', 'الجزء')} ${N(M.juz[k])} · ${L('page', 'صفحة')} ${N(p)}`;
  cur = { s: f.s, a: f.a, page: p, flash: false };
  // where he reached: the first verse of the page he is looking at (kept after a short pause, not while jumping)
  clearTimeout(pageT);
  pageT = setTimeout(() => {
    if (pageNow !== p || !document.body.classList.contains('q-pages') || Date.now() < settleUntil) return;
    const l = last(); if (l && l.s === f.s && l.a === f.a) return;
    setLast({ s: f.s, a: f.a, t: Date.now(), ar: M.s[f.s - 1][0], en: M.s[f.s - 1][1] });
  }, 1200);
  // pages far away are emptied again, so a long reading stays light
  $$('#mp .mp-pg.full').forEach(x => { if (Math.abs(+x.dataset.p - p) > 4) { x.innerHTML = ''; x.classList.remove('full'); } });
}
async function fillPage(p) {
  const el = $(`#mp .mp-pg[data-p="${p}"]`); if (!el || el.classList.contains('full') || el.dataset.busy) return;
  el.dataset.busy = '1';
  const mp = await MP(), [font, lines] = mp.pages[p - 1], mk = marks();
  await Promise.all([pageFont(font), lines.some(l => l[0] === 'h' || (l[0] === 'b' && !l[2])) ? pageFont(0) : null]);
  const f = firstVerse(mp.pages[p - 1]), k = gi(f.s, f.a);
  const rows = lines.map(l => {
    if (l[0] === 'h') return `<div class="mp-ln mp-h" style="font-family:${fontName(0)}" lang="ar" aria-label="سورة ${esc(sName(l[1]))}">${String.fromCharCode(l[2])}</div>`;
    if (l[0] === 'b') return `<div class="mp-ln mp-b" style="font-family:${fontName(l[2])}" aria-label="بسم الله الرحمن الرحيم">${String.fromCharCode(l[1])}</div>`;
    const chars = Array.from(l[0]), runs = l[1], q = new Set(l[2] || []);
    let i = 0, out = '';
    for (let j = 0; j < runs.length; j += 3) {
      const vs = runs[j], va = runs[j + 1], m = mk[ref(vs, va)] || {};
      const cls = `qa${m.h ? ' h-' + m.h : ''}`;
      for (let c = 0; c < runs[j + 2]; c++, i++) out += `<span class="${cls}${q.has(i) ? ' mp-q' : ''}" data-v="${vs}:${va}">${chars[i]}</span>`;
    }
    return `<div class="mp-ln" style="font-family:${fontName(font)}">${out}</div>`;
  }).join('');
  el.innerHTML = `<div class="mp-in"><div class="mp-top"><span>${esc(sName(f.s))}</span><span>${L('Juz', 'الجزء')} ${N(M.juz[k])}</span></div>
    <div class="mp-lines${lines.length < 15 ? ' mp-open' : ''}">${rows}</div><div class="mp-foot">${N(p)}</div></div>`;
  el.classList.add('full'); delete el.dataset.busy;
  fitPage(el);
  markPageRibbons(el);
  if (player.on) player.mark();
}
// the size: every line fills the width exactly, as printed; a line much shorter than the rest (pages 1–2) is centred
function fitPage(el) {
  const box = $('.mp-lines', el); if (!box) return;
  const cs = getComputedStyle(box), W = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), H = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom), n = 15;
  let fs = Math.min(H / n / 1.55, W / 15);
  box.style.fontSize = fs + 'px';
  const z = box.offsetWidth ? box.getBoundingClientRect().width / box.offsetWidth || 1 : 1;   // smaller while the tools show
  const natural = ln => [...ln.children].filter(c => c.tagName === 'SPAN').reduce((w, c) => w + c.getBoundingClientRect().width, 0) / z;
  const lns = $$('.mp-ln:not(.mp-h):not(.mp-b)', box);
  const widest = Math.max(1, ...lns.map(natural));
  if (widest > W * 0.995 || widest < W * 0.9) { fs = Math.min(fs * (W * 0.985) / widest, H / n / 1.35); box.style.fontSize = fs + 'px'; }
  const w2 = Math.max(1, ...lns.map(natural));
  lns.forEach(ln => ln.classList.toggle('mp-c', natural(ln) < w2 * 0.8));
}
/* the colour of a verse on the printed page is one calm band behind its words, line by line to the edge of the page, never a
   box round each word: a bookmark's colour, his own colour for the verse, the verse being recited, or the one just touched */
let touched = '';
function bandsFor() {
  const m = new Map();
  for (const x of ribbons()) if (x.a) m.set(ref(x.s, x.a), ribCol(x));
  for (const [k, v] of Object.entries(marks())) if (v.h) m.set(k, COLORS[v.h]);
  if (player.on) m.set(ref(player.s, player.a), 'var(--q-s)');
  if (touched && !m.has(touched)) m.set(touched, 'var(--q-s)');
  return m;
}
function markPageRibbons(el) {
  $$('.q-rib-on, .mp-band', el).forEach(x => x.remove()); $$('.mp-end', el).forEach(x => { x.classList.remove('mp-end'); x.style.removeProperty('--rb'); });
  const want = bandsFor(), box = $('.mp-lines', el); if (!box) return;
  const all = [...box.children].filter(x => x.classList.contains('mp-ln')), layers = new Map();
  all.forEach((ln, i) => {
    if (ln.matches('.mp-h, .mp-b')) return;
    const kids = [...ln.children], mid = (p, q) => (p.offsetTop + p.offsetHeight + q.offsetTop) / 2;
    const top = all[i - 1] ? Math.floor(mid(all[i - 1], ln)) : ln.offsetTop, bottom = all[i + 1] ? Math.ceil(mid(ln, all[i + 1])) : ln.offsetTop + ln.offsetHeight;
    for (let k = 0, e; k < kids.length; k = e + 1) {
      const v = kids[k].dataset.v; e = k; while (e + 1 < kids.length && kids[e + 1].dataset.v === v) e++;
      const col = want.get(v); if (!col) continue;
      // a line begins at the right; where the verse fills an end of the line, the band goes on to the edge of the page
      const full = !ln.classList.contains('mp-c'), left = e === kids.length - 1 && full ? ln.offsetLeft - 12 : kids[e].offsetLeft - 2, right = k === 0 && full ? ln.offsetLeft + ln.offsetWidth + 12 : kids[k].offsetLeft + kids[k].offsetWidth + 2;
      if (!layers.has(v)) { const d = document.createElement('div'); d.className = 'mp-band' + (v === touched ? ' on' : ''); d.dataset.band = v; d.style.setProperty('--rb', col); d.setAttribute('aria-hidden', 'true'); box.prepend(d); layers.set(v, d); }
      const p = document.createElement('i'); p.style.cssText = `left:${left}px;width:${right - left}px;top:${top}px;height:${bottom - top}px`; layers.get(v).append(p);
    }
  });
  // the bookmark itself sits on the number at the end of its verse
  for (const x of ribbons()) if (x.a) {
    const w = $$(`span[data-v="${x.s}:${x.a}"]`, el).pop(), next = x.a < T[x.s - 1][1].length ? `${x.s}:${x.a + 1}` : `${x.s + 1}:1`;
    if (!w || (pageNow && M.page[gi(x.s, x.a)] !== +el.dataset.p) || w.classList.contains('mp-end') || next === w.dataset.v) continue;
    w.classList.add('mp-end'); w.style.setProperty('--rb', ribCol(x));
    w.insertAdjacentHTML('beforeend', `<b class="q-rib-on mp-rib" title="${esc(ribName(x))}">${svg(IC.ribbon, 16)}</b>`);
  }
}
const paintBands = () => $$('#mp .mp-pg.full').forEach(markPageRibbons);
function flashVerse(s, a) {
  setTimeout(() => { const ws = $$(`#mp [data-v="${s}:${a}"]`); ws.forEach(x => x.classList.add('qa-flash')); setTimeout(() => ws.forEach(x => x.classList.remove('qa-flash')), 1600); }, 350);
}
// the pages take the whole screen, down to the player when something is playing
function fitWrap() { const v = $('#mp-view'); if (v) v.style.height = Math.max(240, innerHeight - (document.body.classList.contains('q-playing') ? 84 : 0)) + 'px'; }
function refitPages() { if (!document.body.classList.contains('q-pages') || !$('#mp-view')) return; fitWrap(); bars(barsOn()); $$('#mp .mp-pg.full').forEach(x => { fitPage(x); markPageRibbons(x); }); if (pageNow) goPage(pageNow, true); }
addEventListener('resize', refitPages);
function topVerse() {
  if (document.body.classList.contains('q-pages')) return cur?.a || 1;
  const top = ($('.q-bar')?.getBoundingClientRect().bottom || 60) + 8;
  const el = $$('#q-body [data-a]').find(x => x.getBoundingClientRect().bottom > top);
  return el ? +el.dataset.a : 1;
}
function setMode(m) {
  if (view === 'read' && cur) { const a = topVerse(); saveSet({ mode: m }); cur = { s: cur.s, a, keep: a > 1 }; paintRead(); }
  else { saveSet({ mode: m }); paint(); }
  setTimeout(() => window.JundHub?.strip?.(), 0);
}
function wireModes(box) {
  $$('[data-mode]', box).forEach(b => b.onclick = () => setMode(b.dataset.mode));
  const lg = $('#q-lang', box); if (lg) lg.onclick = langSheet;
}
function langSheet() {
  const st = set(), d = sheetEl();
  d.innerHTML = `<div class="q-sh-top"><b>${L('Translation of the meanings', 'ترجمة المعاني')}</b><button type="button" class="q-ib" data-x aria-label="${L('Close', 'إغلاق')}">${svg(IC.x)}</button></div>
    <div class="q-opts">${TR.map(([c, n, by]) => `<button type="button" class="q-opt${c === st.tr ? ' on' : ''}" data-c="${c}"><span><b dir="auto">${esc(n)}</b></span>${c === st.tr ? '<i>✓</i>' : ''}</button>`).join('')}</div>`;
  $$('[data-c]', d).forEach(b => b.onclick = () => { d.close(); saveSet({ tr: b.dataset.c, mode: 'tr' }); if (view === 'read' && cur) { const a = topVerse(); cur = { s: cur.s, a, keep: a > 1 }; paintRead(); } else paint(); });
}
function sheetEl() {
  const d = document.createElement('dialog'); d.className = 'q-sheet'; d.dir = A() ? 'rtl' : 'ltr'; d.setAttribute('data-noi18n', '');
  if (document.body.classList.contains('q-pages')) d.dataset.paper = set().paper || 'auto';   // the colours of the page it came from
  document.body.appendChild(d); d.showModal();
  d.addEventListener('close', () => d.remove()); d.addEventListener('click', e => { if (e.target === d) d.close(); });
  setTimeout(() => { const x = $('[data-x]', d); if (x) x.onclick = () => d.close(); }, 0);
  return d;
}

/* ---------- listening: which verses, which reciter, how many times ---------- */
function listenSheet(s, a) {
  const st = set(), n = M.s[s - 1][4], d = sheetEl();
  let from = a || 1, to = n, rep = st.rep || 1, rrep = st.rrep || 1, rec = st.rec;
  const INF = 0, nn = v => v === INF ? '∞' : N(v);
  const draw = () => {
    d.innerHTML = `<div class="q-sh-top"><b>${L('Listen', 'استمع')} · ${esc(M.s[s - 1][0])}</b><button type="button" class="q-ib" data-x aria-label="${L('Close', 'إغلاق')}">${svg(IC.x)}</button></div>
      <div class="q-ls-row"><span>${L('From verse', 'من الآية')}</span><span class="q-step"><button type="button" class="az-tb" data-f="-1">−</button><b>${N(from)}</b><button type="button" class="az-tb" data-f="1">+</button></span></div>
      <div class="q-ls-row"><span>${L('To verse', 'إلى الآية')}</span><span class="q-step"><button type="button" class="az-tb" data-t="-1">−</button><b>${N(to)}</b><button type="button" class="az-tb" data-t="1">+</button></span></div>
      <div class="q-ls-row q-ls-col"><span>${L('Repeat each verse', 'كرّر كل آية')}</span><span class="q-chips">${[1, 2, 3, 5, 10, INF].map(v => `<button type="button" data-rep="${v}" class="${v === rep ? 'on' : ''}">${nn(v)}</button>`).join('')}</span></div>
      <div class="q-ls-row q-ls-col"><span>${L('Repeat the whole passage', 'كرّر المقطع كله')}</span><span class="q-chips">${[1, 2, 3, 5, 10, INF].map(v => `<button type="button" data-rr="${v}" class="${v === rrep ? 'on' : ''}">${nn(v)}</button>`).join('')}</span></div>
      <div class="q-ls-row q-ls-col"><span>${L('Reciter', 'القارئ')}</span><span class="q-chips q-recs">${RECITERS.map(([k, ar, en]) => `<button type="button" data-rec="${k}" class="${k === rec ? 'on' : ''}">${A() ? ar : en}</button>`).join('')}</span></div>
      <button type="button" class="primary q-ls-go" id="q-ls-go">${svg(IC.play, 16)} ${L(`Play verses ${from}–${to}`, `شغّل الآيات ${N(from)}–${N(to)}`)}</button>`;
    $('[data-x]', d).onclick = () => d.close();
    $$('[data-f]', d).forEach(b => b.onclick = () => { from = Math.max(1, Math.min(to, from + +b.dataset.f)); draw(); });
    $$('[data-t]', d).forEach(b => b.onclick = () => { to = Math.max(from, Math.min(n, to + +b.dataset.t)); draw(); });
    $$('[data-rep]', d).forEach(b => b.onclick = () => { rep = +b.dataset.rep; draw(); });
    $$('[data-rr]', d).forEach(b => b.onclick = () => { rrep = +b.dataset.rr; draw(); });
    $$('[data-rec]', d).forEach(b => b.onclick = () => { rec = b.dataset.rec; draw(); });
    $('#q-ls-go', d).onclick = () => { saveSet({ rep, rrep, rec }); d.close(); player.start(s, from, { to, rep, rrep, on: to === n && rrep === 1 }); };
    // holding + or − moves faster
    $$('[data-f], [data-t]', d).forEach(b => { let t = 0; b.onpointerdown = () => { t = setTimeout(function go() { b.click(); t = setTimeout(go, 70); }, 450); }; b.onpointerup = b.onpointerleave = () => clearTimeout(t); });
  };
  draw();
}

// where the reader is: shown on top, and kept so "Continue reading" opens here next time
let whereT = 0, settleUntil = 0;
// while the page is being drawn again or moved by the app itself, the top verse is not where the reader is: never save it
function settle(ms = 1500) { settleUntil = Date.now() + ms; clearTimeout(whereT); }
function where() {
  if (view !== 'read' || !cur || !isOpen() || document.body.classList.contains('q-pages')) return;
  const top = ($('.q-bar')?.getBoundingClientRect().bottom || 60) + 8;
  const el = $$('#q-body [data-a]').find(x => x.getBoundingClientRect().bottom > top);
  const a = el ? +el.dataset.a : 1, k = gi(cur.s, a);
  const w = $('#q-where'); if (w) w.textContent = `${L('Juz', 'الجزء')} ${N(M.juz[k])} · ${L('page', 'صفحة')} ${N(M.page[k])}`;
  if (Date.now() < settleUntil) return;
  const s0 = cur.s;
  clearTimeout(whereT); whereT = setTimeout(() => {
    if (view !== 'read' || !cur || cur.s !== s0 || Date.now() < settleUntil) return;
    const l = last();
    if (l && l.s === s0 && l.a === a) return;   // nothing moved
    setLast({ s: s0, a, t: Date.now(), ar: M.s[s0 - 1][0], en: M.s[s0 - 1][1] });
  }, 900);
}
addEventListener('scroll', () => { if (view === 'read' && isOpen()) requestAnimationFrame(where); }, { passive: true });
function back() {
  if (!isOpen() || view !== 'read') return false;
  document.body.classList.remove('q-pages');
  view = 'list'; cur = null; paint(); scrollTo(0, 0); return true;
}

/* ---------- one verse: mark, colour, note, meaning, listen, copy, share, Studio ---------- */
/* icons of the menu: a soft body with a clear line, one family */
const F = 'fill="currentColor" fill-opacity=".2"';
const VI = {
  play: `<path ${F} d="M8 6.3c0-1.2 1.3-1.9 2.3-1.3l8.2 5.7c.9.6.9 2 0 2.6l-8.2 5.7c-1 .6-2.3-.1-2.3-1.3z"/>`,
  to: `<path ${F} d="M5 7.2c0-1 1.1-1.6 2-1.1l7.4 4.9c.8.5.8 1.5 0 2L7 17.9c-.9.5-2-.1-2-1.1z"/><path d="M19 6v12"/>`,
  ribs: `<path ${F} d="M5.5 6a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v13l-4.5-3.3L5.5 19z"/><path d="M18.5 7.5v6M15.5 10.5h6" transform="translate(0 -1.5)"/>`,
  tafsir: `<path ${F} d="M12 6.8C9.8 5.2 6.8 4.9 4 5.5v12.7c2.8-.6 5.8-.3 8 1.3 2.2-1.6 5.2-1.9 8-1.3V5.5c-2.8-.6-5.8-.3-8 1.3z"/><path d="M12 6.8v12.7"/>`,
  tr: `<rect ${F} x="3.5" y="4" width="17" height="13" rx="3.5"/><path d="M8.5 17v3.5l4-3.5M8 8.2h8M12 7v1.2M14.5 8.2c-.6 2.6-2.6 4.4-5.5 5.3M10 9.8c1 1.9 2.7 3.1 5 3.7"/>`,
  pen: `<path ${F} d="M14.5 5.5l4 4L9 19l-5 1 1-5z"/><path d="M12.5 7.5l4 4M14 20h6"/>`,
  hl: `<path ${F} d="M9 13.5L15.5 5l4 3.2-6.5 8.3H9.5z"/><path d="M9 13.5l-2.5 3.5h4M4 20.5h16"/>`,
  copy: `<rect ${F} x="8.5" y="8.5" width="11.5" height="11.5" rx="3"/><path d="M15.5 8.5V7a3 3 0 0 0-3-3H7a3 3 0 0 0-3 3v5.5a3 3 0 0 0 3 3h1.5"/>`,
  keep: `<path ${F} d="M6.5 4h11a1.5 1.5 0 0 1 1.5 1.5V13l-6 7H6.5A1.5 1.5 0 0 1 5 18.5v-13A1.5 1.5 0 0 1 6.5 4z"/><path d="M19 13h-4.5a1.5 1.5 0 0 0-1.5 1.5V20M9 8.5h6M9 12h3"/>`,
  studio: `<rect ${F} x="3.5" y="5" width="17" height="14" rx="3.5"/><path d="M4 16l4.2-4.2a1.5 1.5 0 0 1 2.1 0L15 16.5M13.5 15l1.7-1.7a1.5 1.5 0 0 1 2.1 0l3 3"/><circle cx="15.5" cy="9.3" r="1.2"/>`,
  share: `<path d="M12 14.5V4M8 7.5L12 3.7l4 3.8"/><path ${F} d="M7.5 11H7a2 2 0 0 0-2 2v5.5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V13a2 2 0 0 0-2-2h-.5"/>`,
};
for (const k in VI) VI[k] = svg(VI[k], 25);
/* a small menu under the page (his words of 30 December, with a picture of the app he finds comfortable): the verse stays in
   sight, coloured on the page itself; the menu is a few calm groups, and a bookmark is one touch */
async function verseSheet(s, a) {
  const k = ref(s, a), m = marks()[k] || {}, v = T[s - 1][1][a - 1], st = set(), pages = document.body.classList.contains('q-pages');
  const d = document.createElement('dialog'); d.className = 'q-sheet q-vm'; d.dir = A() ? 'rtl' : 'ltr'; d.setAttribute('data-noi18n', ''); if (pages) d.dataset.paper = st.paper || 'auto';
  const all = ribbons(), here = ribAt(s, a)[0], rib = here || all.filter(x => x.s).sort((x, y) => (y.t || 0) - (x.t || 0))[0] || all[0];
  const row = (id, ic, t, sub = '', cls = '') => `<button type="button" class="q-vr ${cls}" data-do="${id}">${ic}<span><b dir="auto">${t}</b>${sub ? `<small>${sub}</small>` : ''}</span></button>`;
  const flag = (x, on) => `<span class="q-vm-rib" style="color:${ribCol(x)}">${on ? svg(IC.ribbon, 25) : svg(IC.mark, 25)}</span>`;
  d.innerHTML = `<div class="q-vm-top"><b>${esc(sName(s))}: ${N(a)}</b><button type="button" class="q-ib" data-do="share" aria-label="${L('Share', 'مشاركة')}">${VI.share}</button><button type="button" class="q-ib" data-x aria-label="${L('Close', 'إغلاق')}">${svg(IC.x, 22)}</button></div>
    <div class="q-vm-list">
    <div class="q-vg">${!rib ? '' : here ? row('off', flag(here, true), esc(ribName(here)), `${L('On this verse', 'على هذه الآية')} · ${L('tap to take it off', 'المس لإزالتها')}`)
      : row('put', flag(rib, !!rib.s), rib.s ? L(`Move “${esc(ribName(rib))}” here`, `انقل «${esc(ribName(rib))}» إلى هنا`) : L('Bookmark here', 'ضع علامة هنا'), rib.s ? `${L('Now at', 'الآن عند')} ${placeLine(rib.s, rib.a)}` : esc(ribName(rib)))}
      ${row('rib', VI.ribs, L('Another bookmark…', 'علامة أخرى…'))}</div>
    <div class="q-vg">${row('from', VI.play, L('Listen from here', 'استمع من هنا'))}${row('play', VI.to, L('Listen to…', 'استمع إلى…'), L('Up to a verse, repeat, reciter', 'إلى آية، وتكرار، وقارئ'))}</div>
    <div class="q-vg">${row('tafsir', VI.tafsir, L('Tafsir', 'التفسير'))}${row('tr', VI.tr, L('Meaning', 'الترجمة'))}</div>
    <div class="q-vg"><div class="q-vr q-hl">${VI.hl}<span class="q-hl-c">${Object.entries(COLORS).map(([c, h]) => `<button type="button" data-h="${c}" class="${m.h === c ? 'on' : ''}" style="--c:${h}" aria-label="${L('Colour', 'لوّن')}: ${{ gold: L('gold', 'ذهبي'), green: L('green', 'أخضر'), blue: L('blue', 'أزرق'), rose: L('rose', 'وردي') }[c]}"></button>`).join('')}${m.h ? `<button type="button" data-h="" class="q-hl-x">${L('Remove', 'إزالة')}</button>` : ''}</span></div>
      ${row('note', VI.pen, m.n ? L('My note', 'ملاحظتي') : L('Write a note', 'اكتب ملاحظة'), m.n ? esc(short(m.n, 60)) : '')}</div>
    <div class="q-vg">${row('copy', VI.copy, L('Copy', 'نسخ'))}${row('notes', VI.keep, L('To my notes', 'إلى ملاحظاتي'))}${row('studio', VI.studio, L('To Studio', 'إلى الاستوديو'))}</div>
    <div class="q-more" id="q-more"></div></div>`;
  document.body.appendChild(d); d.showModal();
  // the verse is coloured on the page while its menu is open, and the page moves up if the menu would cover it
  touched = k; markRibbons(); if (!pages) $(`#q-body [data-a="${a}"]`)?.classList.add('qa-touch');
  const wrap = $('#mp'), seen = (pages ? $$(`#mp .mp-pg[data-p="${pageNow}"] span[data-v="${k}"]`) : $$(`#q-body [data-a="${a}"]`)).map(x => x.getBoundingClientRect()).filter(r => r.width);
  if (seen.length) {
    const up = Math.min(Math.max(...seen.map(r => r.bottom)) + 14 - (innerHeight - d.offsetHeight), Math.min(...seen.map(r => r.top)) - (pages && !barsOn() ? 24 : 90));
    if (up > 0) { if (pages) wrap.style.translate = `0 ${-Math.round(up)}px`; else { settle(); scrollBy({ top: up, behavior: 'smooth' }); } }
  }
  d.addEventListener('close', () => { if (touched === k) touched = ''; if (wrap) wrap.style.translate = ''; $$('.qa-touch').forEach(x => x.classList.remove('qa-touch')); markRibbons(); });
  const more = $('#q-more', d), refresh = () => { if (document.body.classList.contains('q-pages')) return paintBands(); if (view === 'read' && cur?.s === s) { const y = scrollY; paintRead().then(() => { settle(); scrollTo(0, y); }); } };
  const label = `${A() ? 'سورة ' + M.s[s - 1][0] : M.s[s - 1][1]} ${s}:${a}`;
  const shareText = async () => { const code = set().tr; let t = `﴿${v}﴾\n[${M.s[s - 1][0]}: ${arN(a)}]`; if (code) { const tr = await trans(code).catch(() => null); if (tr) t += `\n\n${tr[s - 1][a - 1]}\n(${M.s[s - 1][1]} ${s}:${a})`; } return t; };
  $('[data-x]', d).onclick = () => d.close();
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
  $$('[data-h]', d).forEach(b => b.onclick = () => { setMark(k, { h: b.dataset.h || null }); d.close(); refresh(); });
  $$('[data-do]', d).forEach(b => b.onclick = async () => {
    const what = b.dataset.do;
    if (what === 'put' || what === 'off') {
      const was = { s: rib.s ?? null, a: rib.a ?? null }; d.close(); setRibbon((here || rib).id, what === 'off' ? { s: null, a: null } : { s, a }); if (view === 'read') markRibbons();
      toast(what === 'off' ? L('Bookmark taken off', 'أُزيلت العلامة') : `✓ ${ribName(rib)} · ${placeLine(s, a).replace(/<[^>]+>/g, '')}`, 3500, { label: L('Undo', 'تراجع'), fn: () => { setRibbon((here || rib).id, was); if (view === 'read') markRibbons(); } }); return;
    }
    if (what === 'from') { d.close(); player.start(s, a); return; }
    // what a line opens is shown right under its own group
    if (['note', 'tafsir', 'tr'].includes(what)) { b.closest('.q-vg').after(more); $$('.q-vr.on', d).forEach(x => x.classList.remove('on')); b.classList.add('on'); setTimeout(() => b.scrollIntoView({ block: 'start', behavior: 'smooth' }), 80); }
    if (what === 'play') { d.close(); listenSheet(s, a); }
    if (what === 'rib') { d.close(); ribbonSheet(s, a); }
    if (what === 'notes') { d.close(); toNotes(s, a); }
    if (what === 'note') {
      more.innerHTML = `<textarea id="q-note" dir="auto" rows="4" placeholder="${L('Your note on this verse…', 'ملاحظتك على هذه الآية…')}">${esc(m.n || '')}</textarea><div class="cf-b"><button type="button" class="primary" id="q-note-ok">${L('Save note', 'احفظ الملاحظة')}</button></div>`;
      $('#q-note', d).focus();
      $('#q-note-ok', d).onclick = () => { setMark(k, { n: $('#q-note', d).value.trim() || null }); d.close(); toast(L('✓ Note saved', '✓ حُفظت الملاحظة')); refresh(); };
    }
    if (what === 'tafsir') {
      more.innerHTML = `<p class="muted">${L('Opening…', 'جارٍ الفتح…')}</p>`;
      try { const t = await tafsir(); more.innerHTML = `<div class="q-mean" lang="ar" dir="rtl"><b>${L('Tafsir al-Muyassar', 'التفسير الميسّر')}</b><p>${esc(t[s - 1][a - 1])}</p><small class="muted">${L('King Fahd Complex for the Printing of the Holy Quran', 'مجمع الملك فهد لطباعة المصحف الشريف')}</small></div>`; }
      catch { more.innerHTML = `<p class="muted">${L('Could not open the tafsir. Check the internet once.', 'تعذّر فتح التفسير. افتح الإنترنت مرة واحدة.')}</p>`; }
    }
    if (what === 'tr') {
      const code = st.tr || (A() ? 'en' : 'en');
      more.innerHTML = `<div class="q-mean"><label class="q-pick">${L('Language', 'اللغة')} <select id="q-tr-l">${TR.map(([c, n, by]) => `<option value="${c}" ${c === code ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label><p id="q-tr-t" dir="auto"></p></div>`;
      const showT = async c => { const p = $('#q-tr-t', d); p.textContent = '…'; try { p.textContent = (await trans(c))[s - 1][a - 1]; } catch { p.textContent = L('Could not open this translation. Check the internet once.', 'تعذّر فتح هذه الترجمة. افتح الإنترنت مرة واحدة.'); } };
      $('#q-tr-l', d).onchange = e => showT(e.target.value); showT(code);
    }
    if (what === 'copy') { const t = await shareText(); try { await navigator.clipboard.writeText(t); toast(L('✓ Copied', '✓ نُسخت')); } catch { toast(L('Could not copy', 'تعذّر النسخ')); } d.close(); }
    if (what === 'share') { d.close(); shareSheet(s, a); }
    if (what === 'studio') {
      const code = set().tr || (A() ? '' : 'en'); let sub = '';
      if (code) sub = (await trans(code).catch(() => null))?.[s - 1]?.[a - 1] || '';
      d.close();
      if (!window.JundStudio?.verse) { toast(L('Studio is not ready yet', 'الاستوديو غير جاهز بعد')); return; }
      J.show('studio');
      setTimeout(() => window.JundStudio.verse({ text: v, sub, ref: `سورة ${M.s[s - 1][0]} · ${arN(a)}`, refLatin: label }), 60);
    }
  });
}

/* ---------- sharing: a picture in Mustatar's own look, or the words ---------- */
const CARDS = {
  paper: { bg: '#F5F4EF', frame: '#FFFFFF', line: '#E9A23B', ink: '#141B33', box: '#ECEAE2', boxInk: '#2A3150', muted: '#7A8099' },
  night: { bg: '#0D1222', frame: '#161D33', line: '#F0B357', ink: '#ECEEF5', box: '#161D33', boxInk: '#D9DCE8', muted: '#8A90A8' },
  pattern: { bg: '#141B33', frame: '#1B2340', line: '#F0B357', ink: '#F5F4EF', box: 'rgba(13,18,34,.72)', boxInk: '#E4E6EF', muted: '#A2A8BF', pattern: true },
};
const CARD_NAMES = () => [['paper', L('Day', 'نهاري')], ['night', L('Night', 'ليلي')], ['pattern', L('Pattern', 'نقش')]];
const plain = t => (window.noHarakat ? window.noHarakat(t) : t.replace(/[ؐ-ًؚ-ٰٟۖ-ۭ࣓-ࣿـ]/g, '').replace(/ٱ/g, 'ا')).replace(/\s+/g, ' ').trim();
const MARK_P = new Path2D('M340 282 A50 50 0 1 1 340 182 A50 50 0 1 1 340 282 H158'), MARK_L = new Path2D('M372 368 H204');
function starPath(ctx, cx, cy, r) {               // an eight-pointed star, two squares turned on each other
  ctx.beginPath();
  for (let i = 0; i < 16; i++) { const a = Math.PI / 8 * i - Math.PI / 2, rr = i % 2 ? r * 0.62 : r; ctx[i ? 'lineTo' : 'moveTo'](cx + rr * Math.cos(a), cy + rr * Math.sin(a)); }
  ctx.closePath();
}
function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
function wrapWords(ctx, words, maxW, space) {
  const lines = []; let line = [], w = 0;
  for (const t of words) { const tw = t.w; if (line.length && w + space + tw > maxW) { lines.push(line); line = []; w = 0; } w += (line.length ? space : 0) + tw; line.push(t); }
  if (line.length) lines.push(line); return lines;
}
async function card({ s, from, to, style = 'paper', trCode = '', via = true }) {
  await ready();
  await Promise.all(['60px "Mustatar Quran"', '600 30px "Vazirmatn"', '400 34px "Vazirmatn"', '400 34px "Inter"'].map(f => document.fonts?.load?.(f, 'بسم الله').catch(() => {})));
  const C = CARDS[style] || CARDS.paper, W = 1080, pad = 70, inner = W - pad * 2;
  const vs = T[s - 1][1].slice(from - 1, to), chars = vs.join(' ').length;
  const size = chars < 120 ? 66 : chars < 300 ? 58 : chars < 600 ? 50 : chars < 1000 ? 44 : 38, lh = Math.round(size * 1.95);
  const cv = document.createElement('canvas'), ctx = cv.getContext('2d');
  // measure the verses, word by word, with a numbered stop after each verse
  ctx.font = `${size}px "Mustatar Quran", "Amiri Quran", serif`; ctx.direction = 'rtl';
  const space = ctx.measureText(' ').width * 1.5, mw = size * 1.3, toks = [];
  vs.forEach((v, i) => { for (const w of v.split(/\s+/).filter(Boolean)) toks.push({ t: w, w: ctx.measureText(w).width }); toks.push({ n: from + i, w: mw }); });
  const lines = wrapWords(ctx, toks, inner - 20, space);
  // the meaning, if asked
  let tlines = [], tdir = 'ltr', tfont = '400 34px "Inter", "Vazirmatn", system-ui, sans-serif', tname = '';
  if (trCode) {
    const tr = await trans(trCode).catch(() => null);
    if (tr) {
      const e = TR.find(t => t[0] === trCode) || TR[0]; tname = e[1]; tdir = /^(ur|fa)$/.test(trCode) ? 'rtl' : 'ltr';
      const txt = vs.map((_, i) => `(${tdir === 'rtl' ? arN(from + i) : from + i}) ${tr[s - 1][from - 1 + i]}`).join(' ');
      ctx.font = tfont; ctx.direction = tdir; const sp = ctx.measureText(' ').width;
      tlines = wrapWords(ctx, txt.split(/\s+/).map(t => ({ t, w: ctx.measureText(t).width })), inner - 80, sp);
    }
  }
  const head = 150, tH = tlines.length ? 70 + tlines.length * 54 + 50 : 0, foot = via ? 190 : 50;
  const H = pad + head + 60 + lines.length * lh + 30 + (tH ? tH + 30 : 0) + foot + pad - 40;
  cv.width = W; cv.height = H;
  // the page
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
  if (C.pattern) {
    ctx.save(); ctx.globalAlpha = 0.07; ctx.strokeStyle = C.line; ctx.lineWidth = 2;
    for (let y = 0; y < H + 90; y += 90) for (let x = (y / 90) % 2 ? 45 : 0; x < W + 90; x += 90) { starPath(ctx, x, y, 30); ctx.stroke(); }
    ctx.restore();
  }
  ctx.save(); ctx.globalAlpha = 0.35; ctx.strokeStyle = C.line; ctx.lineWidth = 2; rrect(ctx, 26, 26, W - 52, H - 52, 34); ctx.stroke(); ctx.restore();
  // the surah's plaque
  ctx.fillStyle = C.frame; ctx.strokeStyle = C.line; ctx.lineWidth = 3; rrect(ctx, pad, pad, inner, head, 28); ctx.fill(); ctx.stroke();
  ctx.save(); ctx.globalAlpha = 0.55; ctx.lineWidth = 1.5; rrect(ctx, pad + 12, pad + 12, inner - 24, head - 24, 20); ctx.stroke(); ctx.restore();
  for (const x of [pad + 74, W - pad - 74]) { ctx.fillStyle = C.line; starPath(ctx, x, pad + head / 2, 30); ctx.fill(); ctx.fillStyle = C.frame; ctx.beginPath(); ctx.arc(x, pad + head / 2, 9, 0, 7); ctx.fill(); }
  ctx.fillStyle = C.ink; ctx.textAlign = 'center'; ctx.direction = 'rtl'; ctx.font = `56px "Mustatar Quran", "Amiri Quran", serif`;
  ctx.fillText(`سُورَةُ ${M.s[s - 1][0]}`, W / 2, pad + head / 2 + 22);
  // the verses, each line centred, right to left
  let y = pad + head + 60 + size;
  for (const line of lines) {
    const total = line.reduce((a, t) => a + t.w, 0) + space * (line.length - 1);
    let x = (W + total) / 2;
    for (const t of line) {
      if (t.n) {
        const cx = x - t.w / 2, cy = y - size * 0.33, r = t.w * 0.44;
        ctx.strokeStyle = C.line; ctx.lineWidth = 2.5; ctx.fillStyle = C.frame; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = C.line; ctx.textAlign = 'center'; ctx.font = `600 ${Math.round(size * (String(t.n).length > 2 ? 0.36 : 0.42))}px "Inter", "Vazirmatn", sans-serif`;
        ctx.fillText(arN(t.n), cx, cy + size * 0.15);
      } else {
        ctx.fillStyle = C.ink; ctx.textAlign = 'right'; ctx.direction = 'rtl'; ctx.font = `${size}px "Mustatar Quran", "Amiri Quran", serif`;
        ctx.fillText(t.t, x, y);
      }
      x -= t.w + space;
    }
    y += lh;
  }
  y += 30 - size;
  // the meaning in a soft box
  if (tlines.length) {
    ctx.fillStyle = C.box; rrect(ctx, pad, y, inner, tH, 26); ctx.fill();
    ctx.fillStyle = C.line; ctx.font = '600 26px "Inter", "Vazirmatn", sans-serif'; ctx.direction = tdir; ctx.textAlign = tdir === 'rtl' ? 'right' : 'left';
    ctx.fillText(tname, tdir === 'rtl' ? W - pad - 40 : pad + 40, y + 50);
    ctx.fillStyle = C.boxInk; ctx.font = tfont; let ty = y + 110;
    for (const l of tlines) { ctx.fillText(l.map(t => t.t).join(' '), tdir === 'rtl' ? W - pad - 40 : pad + 40, ty); ty += 54; }
    y += tH + 30;
  }
  // "via the Mustatar app", with the mark
  if (via) {
    const tile = 86, tx = (W - tile) / 2, ty = y + 10;
    ctx.fillStyle = '#141B33'; rrect(ctx, tx, ty, tile, tile, 22); ctx.fill();
    ctx.save(); ctx.translate(tx, ty); ctx.scale(tile / 512, tile / 512); ctx.translate(14, 8); ctx.lineCap = 'round';
    ctx.strokeStyle = '#F4F2EC'; ctx.lineWidth = 40; ctx.stroke(MARK_P); ctx.globalAlpha = 0.3; ctx.lineWidth = 26; ctx.stroke(MARK_L); ctx.globalAlpha = 1;
    ctx.fillStyle = '#E9A23B'; ctx.beginPath(); ctx.arc(112, 282, 25, 0, 7); ctx.fill(); ctx.restore();
    ctx.fillStyle = C.muted; ctx.textAlign = 'center'; ctx.direction = A() ? 'rtl' : 'ltr'; ctx.font = '500 28px "Inter", "Vazirmatn", sans-serif';
    ctx.fillText(L('via the Mustatar app', 'بواسطة تطبيق مستطر'), W / 2, ty + tile + 48);
  }
  return cv;
}
async function shareWords({ s, from, to, bare, trCode, via }) {
  const vs = T[s - 1][1].slice(from - 1, to).map((v, i) => `${bare ? plain(v) : v} ﴿${arN(from + i)}﴾`).join(' ');
  let t = `${vs}\n[${M.s[s - 1][0]}: ${from === to ? arN(from) : arN(from) + '–' + arN(to)}]`;
  if (trCode) { const tr = await trans(trCode).catch(() => null); if (tr) t += '\n\n' + tr[s - 1].slice(from - 1, to).map((x, i) => `(${from + i}) ${x}`).join(' ') + `\n(${M.s[s - 1][1]} ${s}:${from}${to > from ? '–' + to : ''})`; }
  if (via) t += '\n\n' + L('— via the Mustatar app', '— بواسطة تطبيق مستطر');
  return t;
}
function shareSheet(s, a) {
  const st = set(), n = M.s[s - 1][4], d = sheetEl(), o = store.get('quranShare', {}) || {};
  let from = a, to = a, kind = o.kind || 'image', style = o.style || (tone() === 'night' ? 'night' : 'paper'), withTr = st.mode === 'tr', via = o.via !== false, tm = 0, busy = false;
  const keep = () => store.set('quranShare', { kind, style, via });
  const draw = () => {
    const trName = (TR.find(t => t[0] === st.tr) || TR[0])[1];
    d.innerHTML = `<div class="q-sh-top"><b>${L('Share', 'مشاركة')} · ${esc(M.s[s - 1][0])}</b><button type="button" class="q-ib" data-x aria-label="${L('Close', 'إغلاق')}">${svg(IC.x)}</button></div>
      <div class="q-ls-row"><span>${L('From verse', 'من الآية')}</span><span class="q-step"><button type="button" class="az-tb" data-f="-1">−</button><b>${N(from)}</b><button type="button" class="az-tb" data-f="1">+</button></span></div>
      <div class="q-ls-row"><span>${L('To verse', 'إلى الآية')}</span><span class="q-step"><button type="button" class="az-tb" data-t="-1">−</button><b>${N(to)}</b><button type="button" class="az-tb" data-t="1">+</button></span></div>
      <div class="q-ls-row q-ls-col"><span class="q-chips">${[['image', L('Picture', 'صورة')], ['text', L('Text', 'نص')], ['bare', L('Text without marks', 'نص بدون تشكيل')]].map(([k, t]) => `<button type="button" data-kind="${k}" class="${kind === k ? 'on' : ''}">${t}</button>`).join('')}</span></div>
      ${kind === 'image' ? `<div class="q-ls-row q-ls-col"><span>${L('Look', 'الشكل')}</span><span class="q-chips">${CARD_NAMES().map(([k, t]) => `<button type="button" data-style="${k}" class="${style === k ? 'on' : ''}">${t}</button>`).join('')}</span></div>` : ''}
      <label class="q-set-row"><span>${L('With the meaning', 'مع الترجمة')} <small class="muted">(${esc(trName)})</small></span><input type="checkbox" id="q-sh-tr" ${withTr ? 'checked' : ''}></label>
      <label class="q-set-row"><span>${L('Add “via the Mustatar app”', 'إضافة «بواسطة تطبيق مستطر»')}</span><input type="checkbox" id="q-sh-via" ${via ? 'checked' : ''}></label>
      ${kind === 'image' ? '<div class="q-prev" id="q-prev"><span class="muted">…</span></div>' : ''}
      <div class="q-sh-btns"><button type="button" class="ghost q-ls-go" id="q-sh-notes">${svg(IC.addnote, 16)} ${L('To my notes', 'إلى ملاحظاتي')}</button>
      <button type="button" class="primary q-ls-go" id="q-sh-go">${svg(IC.share, 16)} ${L('Share', 'مشاركة')}</button></div>`;
    $('[data-x]', d).onclick = () => d.close();
    $$('[data-f]', d).forEach(b => b.onclick = () => { from = Math.max(1, Math.min(n, from + +b.dataset.f)); if (to < from) to = from; if (to - from > 14) to = from + 14; draw(); });
    $$('[data-t]', d).forEach(b => b.onclick = () => { to = Math.max(from, Math.min(n, Math.min(from + 14, to + +b.dataset.t))); draw(); });
    $$('[data-kind]', d).forEach(b => b.onclick = () => { kind = b.dataset.kind; keep(); draw(); });
    $$('[data-style]', d).forEach(b => b.onclick = () => { style = b.dataset.style; keep(); draw(); });
    $('#q-sh-tr', d).onchange = e => { withTr = e.target.checked; preview(); };
    $('#q-sh-via', d).onchange = e => { via = e.target.checked; keep(); preview(); };
    $('#q-sh-go', d).onclick = go;
    $('#q-sh-notes', d).onclick = () => { d.close(); toNotes(s, from, to); };
    preview();
  };
  function preview() {
    const box = $('#q-prev', d); if (!box) return;
    clearTimeout(tm); tm = setTimeout(async () => {
      try { const cv = await card({ s, from, to, style, trCode: withTr ? st.tr : '', via }); box.innerHTML = ''; cv.className = 'q-prev-img'; box.appendChild(cv); } catch { box.innerHTML = `<span class="muted">${L('Could not draw the picture', 'تعذّر رسم الصورة')}</span>`; }
    }, 120);
  }
  async function go() {
    if (busy) return; busy = true;
    const btn = $('#q-sh-go', d); btn.disabled = true;
    try {
      if (kind === 'image') {
        const cv = await card({ s, from, to, style, trCode: withTr ? st.tr : '', via });
        const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
        const file = new File([blob], `mustatar-${s}-${from}${to > from ? '-' + to : ''}.png`, { type: 'image/png' });
        if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); d.close(); return; } catch (e) { if (e.name === 'AbortError') return; } }
        if (window.JundNative?.saveAll) { const r = await window.JundNative.saveAll([file]); if (r?.ok) { toast(L('✓ Saved in your gallery', '✓ حُفظت في معرض الصور')); d.close(); return; } }
        J.download(file, file.name); toast(L('✓ Saved to your downloads', '✓ حُفظت في التنزيلات')); d.close();
      } else {
        const t = await shareWords({ s, from, to, bare: kind === 'bare', trCode: withTr ? st.tr : '', via });
        if (navigator.share) { try { await navigator.share({ text: t }); d.close(); return; } catch (e) { if (e.name === 'AbortError') return; } }
        await navigator.clipboard.writeText(t); toast(L('✓ Copied — paste it where you like', '✓ نُسخت — الصقها حيث تشاء')); d.close();
      }
    } catch { toast(L('Could not share. Try again.', 'تعذّرت المشاركة. حاول مرة أخرى.')); }
    finally { busy = false; if (btn.isConnected) btn.disabled = false; }
  }
  draw();
}

/* ---------- reading settings ---------- */
function settings() {
  const st = set();
  const d = document.createElement('dialog'); d.className = 'q-sheet'; d.dir = A() ? 'rtl' : 'ltr'; d.setAttribute('data-noi18n', '');
  d.innerHTML = `<div class="q-sh-top"><b>${L('Reading', 'القراءة')}</b><button type="button" class="q-ib" data-x aria-label="${L('Close', 'إغلاق')}">${svg(IC.x)}</button></div>
    <div class="q-set-row"><span>${L('Text size', 'حجم الخط')}</span><span class="q-size"><button type="button" class="az-tb" data-sz="-1">A−</button><b id="q-sz">${N(Math.round(st.size * 100))}%</b><button type="button" class="az-tb" data-sz="1">A+</button></span></div>
    <div class="q-set-row q-ls-col"><span>${L('How to read', 'طريقة القراءة')}</span><span class="q-chips">${MODES().map(([k, t]) => `<button type="button" data-sm="${k}" class="${st.mode === k ? 'on' : ''}">${t}</button>`).join('')}</span></div>
    <label class="q-set-row"><span>${L('Mushaf as printed pages (turn right to left)', 'المصحف صفحات كالمطبوع (تقليب من اليمين)')}</span><input type="checkbox" id="q-set-pages" ${st.pages !== false ? 'checked' : ''}></label>
    ${st.pages !== false ? `<div class="q-set-row q-ls-col"><span>${L('Colour of the page', 'لون الصفحة')}</span><span class="q-chips">${[['auto', L('Same as the app', 'كالتطبيق')], ['cream', L('Cream', 'كريمي')], ['white', L('White', 'أبيض')], ['dark', L('Dark', 'داكن')]].map(([k, t]) => `<button type="button" data-paper-set="${k}" class="${(st.paper || 'auto') === k ? 'on' : ''}">${t}</button>`).join('')}</span></div>` : ''}
    <label class="q-set-row"><span>${L('Translation language', 'لغة الترجمة')}</span><select id="q-set-tr">${TR.map(([c, n, by]) => `<option value="${c}" ${c === st.tr ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
    <label class="q-set-row"><span>${L('Transliteration (Latin letters)', 'النطق بالحروف اللاتينية')}</span><input type="checkbox" id="q-set-tl" ${st.tl ? 'checked' : ''}></label>
    <label class="q-set-row"><span>${L('Reciter', 'القارئ')}</span><select id="q-set-rec">${RECITERS.map(([k, ar, en]) => `<option value="${k}" ${k === st.rec ? 'selected' : ''}>${A() ? ar : en}</option>`).join('')}</select></label>
    <label class="q-set-row"><span>${L('Repeat each verse', 'كرّر كل آية')}</span><select id="q-set-rep">${[1, 2, 3, 5, 10, 0].map(n => `<option value="${n}" ${n === (st.rep ?? 1) ? 'selected' : ''}>${n === 1 ? L('Once', 'مرة واحدة') : n === 0 ? L('Until I stop it', 'حتى أوقفه') : N(n) + ' ' + L('times', 'مرات')}</option>`).join('')}</select></label>
    <p class="muted fine">${L('Tap the page to show or hide the tools; while they show, tap a verse for its meaning. Mushaf: the Arabic alone, page by page like the printed Mushaf. Translation: each verse with its meaning under it. Tafsir: each verse with al-Muyassar under it.', 'المس الصفحة لإظهار الأدوات أو إخفائها، وهي ظاهرة المس الآية لمعناها. المصحف: العربية وحدها صفحة صفحة كالمصحف المطبوع. الترجمة: كل آية ومعناها تحتها. التفسير: كل آية والتفسير الميسّر تحتها.')}</p>`;
  d.insertAdjacentHTML('beforeend', `<p class="muted fine">${L('Mushaf pages: the Madinah Mushaf (1441H), King Fahd Glorious Quran Printing Complex, in its own script.', 'صفحات المصحف: مصحف المدينة النبوية (١٤٤١هـ) بخطّه، من مجمع الملك فهد لطباعة المصحف الشريف.')}</p>`);
  document.body.appendChild(d); d.showModal();
  const done = () => { if (view === 'read') paintRead(); };
  $('[data-x]', d).onclick = () => d.close();
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
  $$('[data-sz]', d).forEach(b => b.onclick = () => { const v = Math.max(0.7, Math.min(2.2, Math.round((set().size + 0.1 * +b.dataset.sz) * 10) / 10)); saveSet({ size: v }); $('#q-sz', d).textContent = N(Math.round(v * 100)) + '%'; screen().style.setProperty('--q-size', v.toFixed(2)); });
  $('#q-set-tr', d).onchange = e => { saveSet({ tr: e.target.value, mode: 'tr' }); d.close(); done(); };
  $$('[data-sm]', d).forEach(b => b.onclick = () => { d.close(); setMode(b.dataset.sm); });
  $$('[data-paper-set]', d).forEach(b => b.onclick = () => { setPaper(b.dataset.paperSet); $$('[data-paper-set]', d).forEach(x => x.classList.toggle('on', x === b)); });
  $('#q-set-tl', d).onchange = e => { saveSet({ tl: e.target.checked }); done(); };
  $('#q-set-pages', d).onchange = e => { saveSet({ pages: e.target.checked }); if (view === 'read' && cur) { cur = { s: cur.s, a: cur.a, flash: false }; paintRead(); } };
  $('#q-set-rec', d).onchange = e => { saveSet({ rec: e.target.value }); if (player.on) player.play(); };
  $('#q-set-rep', d).onchange = e => saveSet({ rep: +e.target.value });
}

/* ---------- listening, verse by verse ---------- */
const pad = n => String(n).padStart(3, '0');
const player = {
  on: false, s: 1, a: 1, left: 1, basmala: false, el: null, bar: null,
  // r: the passage being played — from, to, each verse repeated rep times (0 = until stopped), the passage rrep times; on: go on to the next surah at the end
  r: null, rleft: 1,
  reps(v) { return v === 0 ? Infinity : (v || 1); },
  url(s, a) { return `https://everyayah.com/data/${set().rec}/${pad(s)}${pad(a)}.mp3`; },
  start(s, a, o = {}) {
    const st = set(), n = M.s[s - 1][4];
    this.r = { from: a, to: o.to || n, rep: o.rep ?? st.rep ?? 1, rrep: o.rrep ?? 1, on: o.on ?? true };
    this.s = s; this.a = a; this.on = true; this.basmala = a === 1 && s !== 1 && s !== 9;
    this.left = this.reps(this.r.rep); this.rleft = this.reps(this.r.rrep); this.play();
  },
  play() {
    if (!this.el) { this.el = new Audio(); this.el.preload = 'auto'; this.el.onended = () => this.ended(); this.el.onerror = () => { if (!this.on) return; toast(L('Could not play. The recitation needs the internet.', 'تعذّر التشغيل. التلاوة تحتاج إلى الإنترنت.'), 5000); this.stop(); }; }
    this.el.src = this.basmala ? this.url(1, 1) : this.url(this.s, this.a);
    this.el.play().catch(() => {});
    this.paintBar(); this.mark(true);
    const n = this.next(); if (n) { const pre = new Audio(); pre.preload = 'auto'; pre.src = this.url(n.s, n.a); }
    if ('mediaSession' in navigator) {
      try {
        const R = RECITERS.find(r => r[0] === set().rec) || RECITERS[0];
        navigator.mediaSession.metadata = new MediaMetadata({ title: `${M.s[this.s - 1][0]} · ${arN(this.a)}`, artist: A() ? R[1] : R[2], album: L('The Quran', 'القرآن الكريم'), artwork: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }] });
        navigator.mediaSession.setActionHandler('pause', () => this.toggle()); navigator.mediaSession.setActionHandler('play', () => this.toggle());
        navigator.mediaSession.setActionHandler('nexttrack', () => this.skip(1)); navigator.mediaSession.setActionHandler('previoustrack', () => this.skip(-1));
      } catch {}
    }
  },
  next() { if (this.a < M.s[this.s - 1][4]) return { s: this.s, a: this.a + 1 }; if (this.s < 114) return { s: this.s + 1, a: 1 }; return null; },
  ended() {
    if (!this.on) return;
    if (this.basmala) { this.basmala = false; return this.play(); }
    if (--this.left > 0) return this.play();
    const r = this.r;
    if (this.a >= r.to) {                                            // the end of the passage
      if (--this.rleft > 0) { this.a = r.from; this.left = this.reps(r.rep); this.basmala = r.from === 1 && this.s !== 1 && this.s !== 9; return this.play(); }
      if (!r.on || this.s === 114) return this.stop();
      const ns = this.s + 1; this.r = { ...r, from: 1, to: M.s[ns - 1][4] }; this.rleft = 1;
    }
    const n = this.a < M.s[this.s - 1][4] ? { s: this.s, a: this.a + 1 } : { s: this.s + 1, a: 1 };
    const newSurah = n.s !== this.s;
    this.s = n.s; this.a = n.a; this.left = this.reps(r.rep); this.basmala = newSurah && n.s !== 9;
    if (newSurah && view === 'read' && isOpen()) { cur = { s: n.s, a: null }; paintRead(); }
    this.play();
  },
  skip(d) { if (!this.on) return; let { s, a } = this; a += d; if (a < 1) { if (s === 1) a = 1; else { s--; a = M.s[s - 1][4]; } } else if (a > M.s[s - 1][4]) { if (s === 114) return; s++; a = 1; } this.basmala = false; this.left = this.reps(this.r?.rep); if (s !== this.s) this.r = { ...this.r, from: 1, to: M.s[s - 1][4] }; const ns = s !== this.s; this.s = s; this.a = a; if (ns && view === 'read' && isOpen()) { cur = { s, a }; paintRead(); } this.play(); },
  toggle() { if (!this.el) return; if (this.el.paused) this.el.play().catch(() => {}); else this.el.pause(); this.paintBar(); },
  stop() { this.on = false; if (this.el) { this.el.pause(); this.el.removeAttribute('src'); } this.bar?.remove(); this.bar = null; $$('.qa-play').forEach(x => x.classList.remove('qa-play')); paintBands(); document.body.classList.remove('q-playing'); refitPages(); },
  mark(scroll) {
    $$('.qa-play').forEach(x => x.classList.remove('qa-play'));
    if (view === 'read' && isOpen() && document.body.classList.contains('q-pages')) {
      $$(`#mp span[data-v="${this.s}:${this.a}"]`).forEach(x => x.classList.add('qa-play')); paintBands();
      if (scroll) versePage(this.s, this.a).then(p => { if (p !== pageNow) goPage(p); });
      return;
    }
    if (!(view === 'read' && cur?.s === this.s && isOpen())) return;
    const el = $(`#q-body [data-a="${this.a}"]`); if (!el) return;
    el.classList.add('qa-play'); if (scroll) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  },
  paintBar() {
    if (!this.bar) { this.bar = document.createElement('div'); this.bar.className = 'q-player'; this.bar.setAttribute('data-noi18n', ''); document.body.appendChild(this.bar); document.body.classList.add('q-playing'); refitPages(); }
    const R = RECITERS.find(r => r[0] === set().rec) || RECITERS[0], paused = this.el?.paused && this.el?.currentTime > 0;
    this.bar.dir = A() ? 'rtl' : 'ltr';
    this.bar.innerHTML = `<button type="button" class="q-ib" data-p="stop" aria-label="${L('Stop', 'إيقاف')}">${svg(IC.stop, 16)}</button>
      <button type="button" class="q-pl-t" data-p="go"><b>${esc(M.s[this.s - 1][0])} · ${arN(this.a)}</b><small>${esc(A() ? R[1] : R[2])}${this.r && (this.r.rep !== 1 || this.r.rrep !== 1) ? ` · ↻ ${this.r.rep === 0 ? '∞' : N(this.r.rep)}${this.r.rrep !== 1 ? ` · ${L('passage', 'المقطع')} ${this.r.rrep === 0 ? '∞' : N(this.r.rrep)}` : ''}` : ''}</small></button>
      <button type="button" class="q-ib" data-p="rep" aria-label="${L('Repeat and range', 'التكرار والمقطع')}">${svg(IC.repeat, 18)}</button>
      <button type="button" class="q-ib" data-p="prev" aria-label="${L('Previous verse', 'الآية السابقة')}">${svg(A() ? IC.next : IC.back, 18)}</button>
      <button type="button" class="q-ib q-pl-main" data-p="toggle" aria-label="${paused ? L('Play', 'تشغيل') : L('Pause', 'إيقاف مؤقت')}">${svg(paused ? IC.play : IC.pause, 18)}</button>
      <button type="button" class="q-ib" data-p="next" aria-label="${L('Next verse', 'الآية التالية')}">${svg(A() ? IC.back : IC.next, 18)}</button>`;
    $$('[data-p]', this.bar).forEach(b => b.onclick = () => { const p = b.dataset.p; if (p === 'stop') this.stop(); if (p === 'toggle') this.toggle(); if (p === 'prev') this.skip(-1); if (p === 'next') this.skip(1); if (p === 'go') read(this.s, this.a); if (p === 'rep') listenSheet(this.s, this.a); });
  },
};

/* ---------- open, back, sync ---------- */
function open(s, a, mode) { screen(); if (mode) saveSet({ mode }); if (s) return read(s, a); view = 'list'; cur = null; J.show('quran'); paint(); scrollTo(0, 0); }
addEventListener('mustatar-screen', () => {
  const reading = isOpen() && view === 'read';
  document.body.classList.toggle('q-reading', reading);
  // the page view locks the screen's scrolling; leaving the Quran by a tab, a notification or the menu must unlock it
  if (!reading || !$('#mp')) document.body.classList.remove('q-pages');
});
// bookmarks and the reading place saved by other phones (already brought down by the app's sync)
function loadCloud() {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!/^jn_mstData:q(mark:|rib:|last$)/.test(key)) continue;
      fromCloud(key.slice(11), JSON.parse(localStorage.getItem(key)));
    }
  } catch {}
}
addEventListener('mustatar-data', e => { const n = e.detail?.name || ''; if (n === 'qlast' || n.startsWith('qmark:') || n.startsWith('qrib:')) fromCloud(n, e.detail.value); });
// once: bookmarks from the old single "quran" item are merged in (never replacing what this phone has), then every
// bookmark and the place are saved as their own items
async function migrate() {
  if (store.get('quranMigrated')) return;
  try {
    const old = store.get('mstData:quran', null) || (J.cloud?.on?.() ? await J.cloud.getData('quran').catch(() => null) : null);
    const all = marks();
    for (const [k, m] of Object.entries(old?.marks || {})) if (!all[k]) all[k] = m;
    store.set('quranMarks', all);
    if (old?.last && (!last() || (old.last.t || 0) > (last().t || 0))) store.set('quranLast', old.last);
    if (J.cloud?.on?.()) {
      for (const [k, m] of Object.entries(all)) putItem('qmark:' + k, { k, ...m, t: m.t || Date.now() });
      if (last()) putItem('qlast', last());
      for (const x of store.get('quranRibbons', null) || []) if (x.t) putItem('qrib:' + x.id, x);
      store.set('quranMigrated', true);
    } else if (!store.get('mstToken', '')) store.set('quranMigrated', true);
  } catch {}
}
loadCloud(); migrate().then(loadCloud);
addEventListener('mustatar-account', () => { store.set('quranMigrated', false); migrate(); });
window.JundQuran = {
  open, read, back, search, norm, player, mode: () => set().mode, card, shareSheet, fromCloud,
  lastText: () => { const l = last(); if (!l) return ''; const n = M ? sName(l.s) : (A() ? l.ar : l.en); return n ? `${n} ${N(l.a)}` : ''; },
  ready,
};
})();
