/* Mustatar — a real PDF file made on the phone, from words (31 December 2026).
   JundPdf.make({ title, html, lang, date, size, photos }) → { blob, pages: [picture of each page], n, photos }
   The browser lays the words out on a hidden column (so Arabic, English and tables stand exactly as they should), every piece
   of a line is read with its place, and drawn on the pages; no line, row or card is ever cut between two pages. Behind the
   picture of each page stand the same words, unseen, so that they can be searched, selected and copied; links can be tapped.
   The pages have the size of a phone screen (size 'a4' for printing). A long document gets a cover, a page of contents and
   bookmarks; a table of places or hotels becomes one card for each, with a map link. Photos of places come only from Wikimedia
   Commons (free licences, the name written under each), and only when the name of the file is the name of the place.
   No library, no AI, nothing passes through our server. */
(() => {
'use strict';
const SIZE = { phone: { W: 360, H: 640, M: 24, TOP: 40, BOTTOM: 48, K: 3, phone: true }, a4: { W: 595, H: 842, M: 54, TOP: 58, BOTTOM: 62, K: 2.5 } };
const FONT = "'Doc Text', 'Inter', 'Vazirmatn', 'Amiri', sans-serif";
const AR = '\\u0600-\\u06FF\\u0750-\\u077F\\u08A0-\\u08FF\\uFB50-\\uFDFF\\uFE70-\\uFEFF';
// a word, a number or one sign: pieces that the browser never lays out in two directions
const PIECE = new RegExp(`[${AR}\\u200c\\u200d]+|[^\\s${AR}()\\[\\]{}«»<>.,;:!?،؛؟"'“”‘’/\\\\-]+|[^\\s]`, 'gu');
const SIGN = /^[()[\]{}«»<>]$/;
const SOFT = '#667085', LINK = '#1f5fae', LINE = '#d9dde5', DEEP = '#1f2a4d', GOLD = '#b8893a', PALE = '#f4f6fa';
const isRtl = lang => /^(ar|ur|fa)$/.test(lang || '');
const el = (tag, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };

/* ---------- places and hotels: a card for each, instead of a table that is too wide for a phone ---------- */
const HOTEL = /\b(?:hotels?|stay|apartments?|resorts?|hostels?)\b|فندق|فنادق|الإقامة|شقق/i, PLACE = /\b(?:places?|attractions?|sites?|sights?|destinations?|landmarks?|spots?)\b|المكان|الأماكن|الموقع|المعلم|المعالم|الوجهة/i;
const GENERAL = /\b(?:hotels?|stay|places?|attractions?|opening|hours|prices?|costs?|total|plan|day|driving|sources?|introduction|before|notes?|season|know|map)\b|المكان|الفندق|الوجهات|المعالم|فنادق|الإقامة|أماكن|الأماكن|الأسعار|المواعيد|التكلفة|الخطة|المصادر|مقدمة|قبل|ملاحظات|المواسم|القيادة/i;
// the AI sometimes leaves the heads of an Arabic table in English
const HEADS = { place: 'المكان', hotel: 'الفندق', name: 'الاسم', price: 'السعر', prices: 'الأسعار', 'price per night': 'السعر لليلة', hours: 'المواعيد', 'opening hours': 'المواعيد', entry: 'الدخول', 'entry fee': 'رسوم الدخول', rating: 'التقييم', cancelling: 'الإلغاء', cancellation: 'الإلغاء', 'why go': 'لماذا تزوره', 'why to go': 'لماذا تزوره', note: 'ملاحظة', notes: 'ملاحظات', source: 'المصدر', season: 'الموسم', location: 'الموقع', distance: 'المسافة', road: 'الطريق', city: 'المدينة' };
function cards(box, p, lang) {
  const count = { place: 0, hotel: 0 }; let no = 0;
  for (const tw of [...box.querySelectorAll('.md-tw')]) {
    const t = tw.querySelector('table'), ths = [...t.querySelectorAll('thead th')], rows = [...t.querySelectorAll('tbody tr')]; if (!ths.length || !rows.length) continue;
    const txt = ths.map(x => { const s = x.textContent.trim(), a = isRtl(lang) && lang !== 'ur' && HEADS[s.toLowerCase()]; if (a) x.textContent = a; return a || s; }), col = /^(?:#|no\.?|م|الرقم)?$/i.test(txt[0]) && txt.length > 2 ? 1 : 0, up = tw.previousElementSibling?.matches('.md-h') ? tw.previousElementSibling.textContent : '', what = /^(?:name|الاسم|اسم)|^$/i.test(txt[col]) ? up : txt[col], kind = HOTEL.test(what) ? 'hotel' : PLACE.test(what) ? 'place' : '';   // what the rows are about stands first; «place» further on is only where a meeting is
    if (kind) count[kind] += rows.length;
    // a heading that is only the word «Place» or «Hotel» says what stands under it
    if (kind && /^(?:places?|hotels?|المكان|الأماكن|الفندق|الفنادق)$/i.test(up.trim())) tw.previousElementSibling.textContent = isRtl(lang) ? (kind === 'hotel' ? 'الفنادق' : 'أماكن تزورها') : kind === 'hotel' ? 'Hotels' : 'Places to see';
    const wide = ths.length >= 4 || ths.length === 3 && rows.some(r => [...r.cells].some(c => c.textContent.length > 24));
    if (!p.phone || !(kind && ths.length > 1 || wide)) continue;
    // the town it stands under: the nearest heading that is a name
    let near = '', h = tw; while ((h = h.previousElementSibling)) if (h.matches('.md-h') && !GENERAL.test(h.textContent)) { near = h.textContent.trim(); break; }
    const list = el('div', 'pd-its');
    for (const r of rows) {
      const c = [...r.cells], name = c[col]?.textContent.trim(); if (!name) continue;
      const it = el('section', 'pd-it'), top = el('div', 'pd-it-h'); it.dataset.kind = kind; it.dataset.name = name; it.dataset.near = near;
      if (kind) top.append(el('span', 'pd-no', (++no, isRtl(lang) ? no.toLocaleString('ar-EG', { minimumIntegerDigits: 2 }) : String(no).padStart(2, '0'))));
      const b = el('b', 'pd-name'); b.innerHTML = c[col].innerHTML; top.append(b); it.append(top);
      c.forEach((x, i) => { const v = x.textContent.trim(); if (i === col || !v || /^[-–—]+$/.test(v)) return; const row = el('div', 'pd-row'); row.append(el('span', 'pd-k'), el('span', 'pd-val', x.innerHTML)); row.firstChild.textContent = txt[i]; it.append(row); });
      if (kind && name.length < 70) { const a = el('a', 'pd-map'); a.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(near && !name.includes(near) ? `${name}, ${near}` : name); a.textContent = isRtl(lang) ? 'افتح على الخريطة' : 'Open on the map'; it.append(a); }
      list.append(it);
    }
    tw.replaceWith(list);
  }
  return count;
}

/* ---------- photos of places: Wikimedia Commons only ---------- */
const COMMON = new Set('the of in at and al el park national museum mountain mount jabal jebel wadi valley lake island islands beach corniche waterfall waterfalls village palace castle fort mosque forest road center centre old city town heritage dam crater mountains rock farm farms garden gardens zoo market souq'.split(' '));
// «AlUla», «Al-'Ula» and «Al Ula» are one name; so are أ and ا, ة and ه
const words = s => String(s).replace(/['’‘`ʿʾ]/g, '').replace(/\bA[lL][-\s]?(?=[A-Z])/g, ' ').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u064B-\u0655\u0670]/g, '').replace(/ة/g, 'ه').replace(/(^|[^\p{L}])(?:وال|ال)(?=\p{L}{3})/gu, '$1').replace(/\bal[-\s]/g, ' ').split(/[^\p{L}\p{N}]+/u).filter(x => x.length > 2);
// Almaa and Alma, Wahbah and Wahba, Disah1 and Disah are written both ways
const same = x => x.replace(/\d+$/, '').replace(/(\p{L})\1/gu, '$1').replace(/([a-z]{3})h$/, '$1');
const SMALL = new Set('the of in at and for national old new city town heritage'.split(' '));
// every word of the place's name stands in the photo's name («Abha Dam» is not just any picture of Abha)
const fits = (name, file) => { const f = new Set(words(file).map(same)), own = words(name).filter(x => !SMALL.has(x)).map(same); return own.length > 0 && own.every(x => f.has(x)); };
const NOT = /\b(map|logo|flag|diagram|plan|sign|portrait|selfie|people|woman|women|man|men|girl|boy|children|stamp|coin|poster|location|space|satellite|iss\d+|banner|graph|panoramio|interiors?|inside|roof|details?|profiles?|hotel|road|street|airport)\b|خريطة|شعار|فندق|مطار/i;
// the same name stands in many countries (there is a «جبل الفيل» in Chad): the photo's own words must agree with the town or the country of the guide
let LANDS = null;
const landsIn = s => {
  if (!LANDS) { LANDS = []; try { const n = ['en', 'ar'].map(l => new Intl.DisplayNames([l], { type: 'region' })); for (let a = 65; a < 91; a++) for (let b = 65; b < 91; b++) { const c = String.fromCharCode(a, b); for (const d of n) { const x = d.of(c); if (x && x !== c && x.length > 3 && !/unknown|غير معروف/i.test(x)) LANDS.push([c, ' ' + words(x).join(' ') + ' ']); } } } catch {} LANDS.push(['SA', ' saudi '], ['SA', ' سعوديه ']); }
  const t = ' ' + words(s).join(' ') + ' ', out = new Set(LANDS.filter(([, w]) => w.trim() && t.includes(w)).map(x => x[0])); if (/SAR\b/.test(s)) out.add('SA'); if (!out.size && /ريال(?!ا?ً?ا?\s*(?:عماني|قطري|يمني|إيراني))/.test(s)) out.add('SA'); for (const [c, w] of [['TD', 'تشاد'], ['YE', 'اليمن'], ['LB', 'لبنان'], ['MA', 'المغرب']]) if (new RegExp(`(^|[^\\p{L}])[بفل]?${w}`, 'u').test(s)) out.add(c); return out;
};
const agrees = (about, near, lands) => { const t = new Set(words(about)), town = words(near).filter(x => !COMMON.has(x)), of = landsIn(about); return [...of].some(x => lands.has(x)) || town.some(x => t.has(x)); };
const plain = h => { const d = new DOMParser().parseFromString(String(h || ''), 'text/html'); return d.body.textContent.replace(/\s+/g, ' ').trim(); };
// «جبل السودة (Jabal Sawda)»: the name in brackets is looked for too, first the one in Latin letters
const namesOf = n => { const in_ = /\(([^)]{3,50})\)/.exec(n)?.[1], out_ = n.replace(/\(.*?\)/g, ' ').replace(/\s+/g, ' ').trim(); return [in_, out_].filter(Boolean).sort((a, b) => /[a-z]/i.test(b) - /[a-z]/i.test(a)); };
async function find(full, near, lands, used) { for (const n of namesOf(full)) for (const q of near && !n.includes(near) ? [`${n} ${near}`, n] : [n]) { const f = await findOne(n, q, near, lands, used); if (f) return f; } return null; }
async function findOne(name, q0, near, lands, used) {
  if (!words(name).some(x => !COMMON.has(x))) return null;
  const q = new URLSearchParams({ action: 'query', format: 'json', origin: '*', generator: 'search', gsrnamespace: 6, gsrlimit: 10, gsrsearch: q0, prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: 960, iiextmetadatafilter: 'Artist|LicenseShortName|ImageDescription|Categories' });
  let r; for (let i = 0; i < 3; i++) { r = await fetch('https://commons.wikimedia.org/w/api.php?' + q, { signal: AbortSignal.timeout(6000) }); if (r.status !== 429 && r.status !== 503) break; await new Promise(y => setTimeout(y, 1500 * (i + 1))); }   // it asks to go slower
  if (!r.ok) throw new Error('commons ' + r.status);
  const all = Object.values((await r.json()).query?.pages || {}).sort((a, b) => a.index - b.index);
  // first a photo whose own name says the place, then one that is filed under it
  for (const byTitle of [true, false]) for (const x of all) {
    const i = x.imageinfo?.[0], title = x.title.replace(/^File:/, '').replace(/\.\w+$/, ''); if (!i || i.mime !== 'image/jpeg' || i.width < 900 || i.width < i.height || NOT.test(title) && !NOT.test(name) || used.has(x.title)) continue;
    const cats = plain(i.extmetadata?.Categories?.value); if (byTitle ? !fits(name, title) : !cats.split('|').some(c => fits(name, c) && words(c).length <= words(name).length + 2)) continue;
    if (!agrees(`${title} | ${plain(i.extmetadata?.ImageDescription?.value).slice(0, 600)} | ${cats}`, near, lands)) continue;
    const lic = plain(i.extmetadata?.LicenseShortName?.value); if (!/^(cc|public domain|pd)/i.test(lic)) continue;
    used.add(x.title); return { u: i.thumburl || i.url, by: `${plain(i.extmetadata?.Artist?.value).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').slice(0, 40) || 'Wikimedia Commons'} · ${lic} · Wikimedia Commons` };
  }
  return null;
}
async function picture(u) {
  let r = await fetch(u, { signal: AbortSignal.timeout(9000) }); if (r.status === 429) { await new Promise(y => setTimeout(y, 2000)); r = await fetch(u, { signal: AbortSignal.timeout(9000) }); } if (!r.ok) throw new Error('photo');
  const im = new Image(); im.src = URL.createObjectURL(await r.blob()); await im.decode(); return im;
}
// have: the photos that were chosen the first time, so that the file stays the same when it is made again
async function photos(list, have, about) {
  const out = new Map(), chosen = {}; if (navigator.onLine === false) return { out, chosen: have || {} };
  const want = have ? list.filter(x => have[x.name]) : list.slice(0, 24), lands = have ? null : landsIn(about), used = new Set(), stop = Date.now() + 25000; let got = 0;
  await Promise.all([0, 1].map(async () => { for (let x; (x = want.shift());) { if (got >= 12 || Date.now() > stop) return; try { const f = have?.[x.name] || await find(x.name, x.near, lands, used); if (!f || !/^https:\/\/(?:upload|thumb)\.wikimedia\.org\//.test(f.u)) continue; out.set(x.name, { im: await picture(f.u), by: f.by }); chosen[x.name] = f; got++; } catch (e) { console.warn('photo', x.name, String(e?.message || e)); } } }));
  return { out, chosen: have || chosen };
}

/* ---------- laying out ---------- */
function shell(p, lang, cls = '') {
  const box = el('div', `pd-col ${p.phone ? 'pd-phone' : ''} ${cls}`); box.dir = isRtl(lang) ? 'rtl' : 'ltr'; box.lang = lang || 'en';
  box.setAttribute('aria-hidden', 'true'); box.setAttribute('data-noi18n', ''); box.style.width = p.W - 2 * p.M + 'px'; document.body.append(box); return box;
}
// links standing alone one under the other are the sources: a list with its heading
function neat(box, lang) {
  for (const q of box.querySelectorAll('.md > p')) {
    const a = [...q.querySelectorAll('a')]; if (a.length < 2 || q.textContent.replace(/\s+/g, '').length > a.reduce((n, x) => n + x.textContent.replace(/\s+/g, '').length, 0) + a.length) continue;
    const ul = el('ul'); a.forEach(x => { const li = el('li'); x.dir = 'auto'; li.append(x); ul.append(li); }); if (!q.previousElementSibling?.matches('.md-h')) q.before(Object.assign(document.createElement('h4'), { className: 'md-h', textContent: isRtl(lang) ? 'المصادر' : 'Sources' })); q.replaceWith(ul);
  }
  box.querySelectorAll('li > a').forEach(x => { x.dir = 'auto'; });
  for (const q of box.querySelectorAll('blockquote')) { const w = document.createTreeWalker(q, NodeFilter.SHOW_TEXT); for (let n; (n = w.nextNode());) n.data = n.data.replace(/^(\s*)- /, '$1• '); }
}
function column({ title, html, lang, date }, p) {
  const box = shell(p, lang); box.innerHTML = '<h1></h1><p class="pd-date"></p><div class="pd-body"></div>';
  box.children[0].textContent = title; box.children[1].textContent = date; box.children[2].innerHTML = html; neat(box, lang);
  // the dots and numbers of lists as real words, so that they are drawn like the rest
  for (const l of box.querySelectorAll('ul, ol')) [...l.children].forEach((li, i) => { const s = el('span', 'pd-dot'); s.textContent = l.tagName === 'UL' ? '•' : `${((+l.getAttribute('start') || 1) + i).toLocaleString((l.dir || box.dir) === 'rtl' ? 'ar-EG' : 'en-GB')}.`; li.prepend(s); });
  return box;
}
/* every piece of text with its place, and the boxes behind them */
function read(box) {
  const o = box.getBoundingClientRect(), items = [], walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), ctx = document.createElement('canvas').getContext('2d'), r = document.createRange();
  // some phones enlarge the words of web pages: the drawing follows what was really laid out
  const probe = document.createElement('span'); probe.textContent = 'Hamburgefonstiv'; probe.style.cssText = `position:absolute;white-space:nowrap;font:400 20px ${FONT}`; box.append(probe);
  ctx.font = `400 20px ${FONT}`; const zoom = probe.getBoundingClientRect().width / ctx.measureText('Hamburgefonstiv').width || 1; probe.remove();
  const at = (n, a, b) => { r.setStart(n, a); r.setEnd(n, b); return [...r.getClientRects()].filter(x => x.width > .01); };
  for (let n; (n = walk.nextNode());) {
    const el = n.parentElement, cs = getComputedStyle(el), font = `${cs.fontStyle} ${cs.fontWeight} ${parseFloat(cs.fontSize) * zoom}px ${cs.fontFamily}`, link = el.closest('a'), go = link?.dataset.go, href = go ? '' : link?.href || '', text = n.data;
    const put = (a, b) => {
      const c = at(n, a, b); if (!c.length) return;
      if (c.length > 1 && b - a > 1) { for (let i = a, e; i < b; i = e) { e = i + (text.codePointAt(i) > 0xffff ? 2 : 1); put(i, e); } return; }   // a long address broken over two lines
      const q = c[0], s = text.slice(a, b); let rtl = new RegExp(`[${AR}]`).test(s);
      // a bracket is drawn the way its line runs just there
      if (SIGN.test(s)) { const next = b < text.length && at(n, b, b + 1)[0], prev = a > 0 && at(n, a - 1, a)[0]; rtl = next && Math.abs(next.top - q.top) < 4 ? next.left < q.left : prev && Math.abs(prev.top - q.top) < 4 ? prev.left > q.left : cs.direction === 'rtl'; }
      items.push({ s, sp: /\s/.test(text[b] || ' '), go, plain: !!link?.classList.contains('pd-map'), x: q.left - o.left, y: q.top - o.top, w: q.width, h: q.height, font, color: cs.color, rtl, href });
    };
    for (const m of text.matchAll(PIECE)) put(m.index, m.index + m[0].length);
  }
  const place = (e, more) => { const q = e.getBoundingClientRect(); return { x: q.left - o.left, y: q.top - o.top, w: q.width, h: q.height, ...more }; }, all = (sel, more) => [...box.querySelectorAll(sel)].map(e => place(e, typeof more === 'function' ? more(e) : more));
  const boxes = [...all('.pd-it', { fill: PALE, round: 12 }), ...all('thead tr', { fill: '#eef1f7' }), ...all('tr, hr, .pd-toc a', { under: LINE }), ...all('.pd-row + .pd-row', { over: LINE }), ...all('.pd-no', { fill: DEEP, round: 5 }),
    ...all('blockquote', e => ({ fill: '#f8f4ea', bar: getComputedStyle(e).direction === 'rtl' ? 'r' : 'l' })), ...all('pre', { fill: '#f3f4f7' }), ...all('.pd-line', { fill: GOLD })];
  const pics = all('.pd-ph', e => ({ im: e.pic, round: 10 })), span = e => { const q = place(e); return [q.y, q.y + q.h]; };
  // what may not be cut: a line of words, a picture, a row; and, where there is room, a whole card; a heading stays with what follows
  const fine = [...items.map(i => [i.y, i.y + i.h]), ...pics.map(x => [x.y, x.y + x.h]), ...[...box.querySelectorAll('tr, .pd-row')].map(span)];
  const whole = [...box.querySelectorAll('p, li, blockquote')].map(span).filter(([a, b]) => b - a < 170);   // no last line alone on the next page
  const keep = [...fine, ...whole, ...[...box.querySelectorAll('.pd-it')].map(span), ...[...box.querySelectorAll('.md-h, thead')].map(e => { const q = place(e), nx = e.tagName === 'THEAD' ? e.nextElementSibling?.firstElementChild : e.nextElementSibling, n1 = nx?.classList.contains('pd-its') ? nx.firstElementChild : nx; return [q.y, n1 ? Math.min(place(n1).y + (n1.classList.contains('pd-it') ? place(n1).h : 34), q.y + 420) : q.y + q.h]; })];
  return { items, boxes, pics, fine, keep, height: box.offsetHeight };
}
const join = l => { const out = []; for (const [a, b] of [...l].sort((x, y) => x[0] - y[0])) { const e = out.at(-1); if (e && a < e[1] - .5) e[1] = Math.max(e[1], b); else out.push([a, b]); } return out; };
function cuts({ fine, keep, height }, p, starts = []) {
  const room = p.H - p.TOP - p.BOTTOM, big = join(keep), small = join(fine), out = [0]; let from = 0;
  const before = (l, end) => { const x = l.find(([a, b]) => a < end && b > end); return !x ? end : x[0] > from + 1 ? x[0] : 0; };
  while (from + room < height - 1) {
    const end = from + room, s = starts.find((y, i) => y > from + room * .45 && y <= end && (starts[i + 1] ?? height) > end + 12);   // a part that does not fit on the rest of this page begins on a new one
    const c = s ?? (before(big, end) || before(small, end) || end);
    if (!c || !small.some(x => x[0] >= c - 1)) break;
    out.push(c); from = c;
  }
  return out;
}
function rounded(g, x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }
function draw(d, p, from, to, { no = 0, total = 0, title = '', rtl = false, first = false, back = null }) {
  const { W, H, M, K } = p, TOP = back ? 0 : p.TOP, left = back ? 0 : M;
  const c = document.createElement('canvas'); c.width = Math.round(W * K); c.height = Math.round(H * K);
  const g = c.getContext('2d'); g.scale(K, K); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); back?.(g, p); g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  const links = [], text = [], dy = TOP - from;
  for (const b of d.boxes) {
    const y1 = Math.max(b.y, from), y2 = Math.min(b.y + b.h, to); if (y2 <= y1 && !(b.h < 2 && b.y >= from && b.y < to)) continue;
    if (b.fill) { g.fillStyle = b.fill; rounded(g, left + b.x, y1 + dy, b.w, y2 - y1, b.round || 0); g.fill(); }
    if (b.bar) { g.fillStyle = GOLD; g.fillRect(left + (b.bar === 'r' ? b.x + b.w - 2.5 : b.x), y1 + dy, 2.5, y2 - y1); }
    if (b.under && b.y + b.h <= to + 1) { g.fillStyle = b.under; g.fillRect(left + b.x, b.y + b.h + dy - .7, b.w, .7); }
    if (b.over && b.y >= from) { g.fillStyle = b.over; g.fillRect(left + b.x, b.y + dy, b.w, .7); }
  }
  for (const i of d.pics) {
    if (!i.im || i.y < from - 1 || i.y >= to) continue;
    const { naturalWidth: w, naturalHeight: h } = i.im, k = Math.max(i.w / w, i.h / h), sw = i.w / k, sh = i.h / k;
    g.save(); rounded(g, left + i.x, i.y + dy, i.w, i.h, i.round); g.clip(); g.drawImage(i.im, (w - sw) / 2, (h - sh) / 2, sw, sh, left + i.x, i.y + dy, i.w, i.h); g.restore();
  }
  for (const i of d.items) {
    if (i.y + i.h / 2 < from || i.y + i.h / 2 >= to) continue;
    g.font = i.font; g.direction = i.rtl ? 'rtl' : 'ltr'; g.fillStyle = i.href && !back ? LINK : i.color;
    const m = g.measureText(i.s), up = m.fontBoundingBoxAscent ?? i.h * .8, down = m.fontBoundingBoxDescent ?? i.h * .2, x = left + i.x, y = dy + i.y, base = y + (i.h - up - down) / 2 + up;
    g.fillText(i.s, x, base); text.push({ s: i.s, sp: i.sp, x, y: base, w: i.w, h: parseFloat(i.font.match(/([\d.]+)px/)?.[1]) || 12, rtl: i.rtl && /\p{L}/u.test(i.s) });
    const key = i.href || (i.go ? '#' + i.go : ''); if (!key) continue;
    const l = links.at(-1); if (l && l.key === key && Math.abs(l.y - y) < 4) { const e = Math.max(l.x + l.w, x + i.w); l.x = Math.min(l.x, x); l.w = e - l.x; } else links.push({ key, href: i.href, go: i.go, plain: i.plain, x, y, w: i.w, h: i.h });
  }
  for (const l of links) { if (l.href && !l.plain) { g.fillStyle = LINK; g.fillRect(l.x, l.y + l.h - 1.5, l.w, .5); } if (l.go || l.plain) { l.y -= 8; l.h += 16; if (l.go) { l.x = M; l.w = W - 2 * M; } } }   // a finger needs room
  if (back) return { c, links, text };
  if (first) { g.fillStyle = GOLD; g.fillRect(rtl ? W - M - 46 : M, TOP - 16, 46, 3); }
  // the foot: the title and the number of the page
  const F = p.phone ? 26 : 27; g.fillStyle = LINE; g.fillRect(M, H - F - 15, W - 2 * M, .6); g.font = `400 ${p.phone ? 10 : 8.5}px ${FONT}`; g.fillStyle = SOFT;
  const num = rtl ? `${no.toLocaleString('ar-EG')} / ${total.toLocaleString('ar-EG')}` : `${no} / ${total}`; g.direction = rtl ? 'rtl' : 'ltr';
  let t = title; while (t.length > 8 && g.measureText(t).width > W - 2 * M - 70) t = t.slice(0, -2); if (t !== title) t = t.trim() + '…';
  g.textAlign = rtl ? 'right' : 'left'; g.fillText(t, rtl ? W - M : M, H - F); g.textAlign = rtl ? 'left' : 'right'; g.fillText(num, rtl ? M : W - M, H - F);
  return { c, links, text };
}
// the cover: the deep blue of the hour before dawn, and hills over water when there is no photo
function dawn(photo) {
  return (g, { W, H }) => {
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#141d3b'); sky.addColorStop(.62, '#24365f'); sky.addColorStop(1, photo ? '#1b2747' : '#c79a5b'); g.fillStyle = sky; g.fillRect(0, 0, W, H); if (photo) return;
    [[.74, '#66749a', 17, 1.1], [.80, '#445379', 20, 1.7], [.87, '#26335a', 17, 2.6]].forEach(([at, c, up, k], n) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 4) g.lineTo(x, H * at - up * (Math.sin(x / W * k * 3.1 + n * 1.7) + .45 * Math.sin(x / W * k * 7.3 + n))); g.lineTo(W, H); g.fill(); });
    const w = g.createLinearGradient(0, H * .92, 0, H); w.addColorStop(0, '#46577f'); w.addColorStop(1, '#141d3b'); g.fillStyle = w; g.fillRect(0, H * .92, W, H * .08);
  };
}

/* ---------- the file itself: a small PDF writer ---------- */
const bytes = s => Uint8Array.from(s, c => c.charCodeAt(0) & 255);
const hex = s => Array.from({ length: s.length }, (_, i) => s.charCodeAt(i).toString(16).padStart(4, '0')).join(''), hex16 = s => `<FEFF${hex(s)}>`;
const uri = u => '(' + new URL(u).href.replace(/[^\x21-\x7e]/g, encodeURIComponent).replace(/[\\()]/g, '\\$&') + ')';
// a font without shapes: it carries the unseen words behind the picture (every letter is itself, as in scanned books made searchable)
const UNSEEN = 'AAEAAAAKAIAAAwAgT1MvMkEXQVgAAAEoAAAAYGNtYXAADABzAAABkAAAADRnbHlmAAAAAAAAAcwAAAABaGVhZC3OVV4AAACsAAAANmhoZWED6gEuAAAA5AAAACRobXR4AfQAAAAAAYgAAAAGbG9jYQAAAAAAAAHEAAAABm1heHAAAwACAAABCAAAACBuYW1l9pkYlgAAAdAAAABdcG9zdAADAAAAAAIwAAAAIAABAAAAAQAAzrs7TV8PPPUAAwPoAAAAAOdcCj8AAAAA51wKPwAAAAAAAAAAAAAAAwACAAAAAAAAAAEAAAPo/zgAAAH0AAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAEAAAACAAAAAAAAAAAAAgAAAAAAAAAAAAAAAAAAAAAAAwH0AZAABQAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAPz8/PwAAACAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAB9AAAAAAAAAAAAAIAAAADAAAAFAADAAEAAAAUAAQAIAAAAAQABAABAAAAIP//AAAAIP///+EAAQAAAAAAAAAAAAAAAAAAAAAAAAAEADYAAQAAAAAAAQAGAAAAAQAAAAAAAgAHAAYAAwABBAkAAQAMAA0AAwABBAkAAgAOABlVbnNlZW5SZWd1bGFyAFUAbgBzAGUAZQBuAFIAZQBnAHUAbABhAHIAAAAAAwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==', TO_ONE = 'eNrtwgEJAAAAAqD6fzpoh2gaAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgBsA/wAQ';
const CMAP = '/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def /CMapName /Adobe-Identity-UCS def /CMapType 2 def 1 begincodespacerange <0000> <FFFF> endcodespacerange 1 beginbfrange <0000> <FFFF> <0000> endbfrange endcmap CMapName currentdict /CMap defineresource pop end end';
function file(pages, title, lang, marks, { W, H }) {
  const parts = [], at = []; let size = 0; const add = x => { const b = typeof x === 'string' ? bytes(x) : x; parts.push(b); size += b.length; };
  const obj = (n, head, stream) => { at[n] = size; add(`${n} 0 obj\n${head}\n`); if (stream) { add('stream\n'); add(stream); add('\nendstream\n'); } add('endobj\n'); };
  const f = x => x.toFixed(2), id = i => 11 + marks.length + i * 3, dest = i => `[${id(i)} 0 R /Fit]`, ttf = bytes(atob(UNSEEN)), one = bytes(atob(TO_ONE)), cmap = bytes(CMAP);
  add('%PDF-1.5\n%\xE2\xE3\xCF\xD3\n');
  obj(1, `<< /Type /Catalog /Pages 2 0 R /Lang (${lang}) /ViewerPreferences << /DisplayDocTitle true${isRtl(lang) ? ' /Direction /R2L' : ''} >>${marks.length ? ' /Outlines 10 0 R' : ''} >>`);
  obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => id(i) + ' 0 R').join(' ')}] >>`);
  obj(3, `<< /Title ${hex16(title)} /Producer (Mustatar) >>`);
  obj(4, '<< /Type /Font /Subtype /Type0 /BaseFont /Unseen /Encoding /Identity-H /DescendantFonts [5 0 R] /ToUnicode 9 0 R >>');
  obj(5, '<< /Type /Font /Subtype /CIDFontType2 /BaseFont /Unseen /CIDToGIDMap 8 0 R /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor 6 0 R /DW 500 >>');
  obj(6, '<< /Type /FontDescriptor /FontName /Unseen /FontFile2 7 0 R /Flags 5 /FontBBox [0 -200 500 1000] /Ascent 1000 /Descent -200 /CapHeight 1000 /ItalicAngle 0 /StemV 80 >>');
  obj(7, `<< /Length ${ttf.length} /Length1 ${ttf.length} >>`, ttf);
  obj(8, `<< /Length ${one.length} /Filter /FlateDecode >>`, one);
  obj(9, `<< /Length ${cmap.length} >>`, cmap);
  obj(10, marks.length ? `<< /Type /Outlines /First 11 0 R /Last ${10 + marks.length} 0 R /Count ${marks.length} >>` : '<< >>');
  marks.forEach((m, i) => obj(11 + i, `<< /Title ${hex16(m.t)} /Parent 10 0 R${i ? ` /Prev ${10 + i} 0 R` : ''}${i < marks.length - 1 ? ` /Next ${12 + i} 0 R` : ''} /Dest ${dest(m.page)} >>`));
  pages.forEach((p, i) => {
    // each word in its place and as wide as it is seen; Arabic runs from its right end, so that it is copied in the right order
    const said = p.text.map(t => { const n = t.s.length, z = t.w / (n * .5 * t.h) * 100; return `${t.rtl ? `-1 0 0 1 ${f(t.x + t.w)}` : `1 0 0 1 ${f(t.x)}`} ${f(H - t.y)} Tm /U ${f(t.h)} Tf ${f(z)} Tz <${hex(t.s + (t.sp ? ' ' : ''))}> Tj`; }).join('\n');
    const n = id(i), body = bytes(`q ${W} 0 0 ${H} 0 0 cm /P Do Q\nBT 3 Tr\n${said}\nET`);
    obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /P ${n + 2} 0 R >> /Font << /U 4 0 R >> >> /Contents ${n + 1} 0 R /Annots [${p.links.map(l => `<< /Type /Annot /Subtype /Link /Border [0 0 0] /Rect [${f(l.x)} ${f(H - l.y - l.h)} ${f(l.x + l.w)} ${f(H - l.y)}] ${l.go ? `/Dest ${dest(marks[+l.go].page)}` : `/A << /S /URI /URI ${uri(l.href)} >>`} >>`).join(' ')}] >>`);
    obj(n + 1, `<< /Length ${body.length} >>`, body);
    obj(n + 2, `<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpg.length} >>`, p.jpg);
  });
  const start = size, count = id(pages.length);
  add(`xref\n0 ${count}\n0000000000 65535 f \n${Array.from({ length: count - 1 }, (_, i) => String(at[i + 1]).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${count} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${start}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}
async function make(doc) {
  const { title, html, lang = 'en', date = '' } = doc, p = SIZE[doc.size] || SIZE.phone, rtl = isRtl(lang), num = x => rtl ? x.toLocaleString('ar-EG') : String(x);
  // the PDF's own letters; with no internet the first time, the app's letters stand in for them
  try { await Promise.race([Promise.all([['Inter', 'Vazirmatn'], ['Doc Text', 'Doc Text'], ['Doc Head', 'Doc Head']].flatMap(([a, b]) => ['400', '600'].flatMap(w => [document.fonts.load(`${w} 12px '${a}'`, 'Aé'), document.fonts.load(`${w} 12px '${b}'`, 'ا')])).map(x => x.catch(() => {}))), new Promise(y => setTimeout(y, 8000))]); if (/﴿/.test(html)) await document.fonts.load("20px 'Mustatar Quran'", 'ا'); } catch {}
  const box = column({ title, html, lang, date }, p), made = [box]; let pics = new Map();
  try {
    const count = cards(box, p, lang), its = [...box.querySelectorAll('.pd-it[data-kind="place"]')];
    // only a guide made from the web (it has its sources) looks for photos: the names in his own notes and minutes go nowhere
    const web = /<a [^>]*href="https?:/i.test(html), ph = its.length && web ? await photos(its.map(x => ({ name: x.dataset.name, near: x.dataset.near })), doc.photos, `${title} ${html.replace(/<[^>]+>/g, ' ')}`) : { out: pics, chosen: {} }; pics = ph.out;
    for (const it of its) { const f = pics.get(it.dataset.name); if (!f) continue; const im = el('div', 'pd-ph'); im.pic = f.im; const by = el('small', 'pd-by'); by.dir = 'ltr'; by.textContent = f.by; it.firstChild.after(im, by); }
    // a long document: a cover and a page of contents in front, and each part a bookmark
    let heads = [...box.querySelectorAll('h4.md-h')]; if (heads.length < 2) heads = [...box.querySelectorAll('h3.md-h')];
    const front = p.phone && (heads.length >= 4 || heads.length === 3 && box.offsetHeight > 4 * p.H); if (front) { box.children[1].remove(); box.children[0].remove(); }
    const top = box.getBoundingClientRect().top, d = read(box), y = heads.map(h => h.getBoundingClientRect().top - top), c = cuts(d, p, front ? y : []), out = [];
    const pageOf = v => { let i = 0; while (i + 1 < c.length && c[i + 1] <= v + 1) i++; return i; };
    const put = async (q, more) => {
      const pic = await new Promise((yes, n) => q.c.toBlob(b => b ? yes(b) : n(new Error('page')), 'image/jpeg', .9));
      out.push({ jpg: new Uint8Array(await pic.arrayBuffer()), pic, w: q.c.width, h: q.c.height, links: q.links, text: q.text }); q.c.width = 0;   // the memory of an iPhone is small
    };
    let ahead = 0, marks = heads.map((h, i) => ({ t: h.textContent.trim(), page: pageOf(y[i]) }));
    if (front) {
      const toc = shell(p, lang, 'pd-toc'), fill = k => { toc.innerHTML = `<h1>${rtl ? 'المحتويات' : 'Contents'}</h1>`; marks.forEach((m, i) => { const a = el('a'); a.dataset.go = String(i); a.append(el('span'), el('b')); a.firstChild.textContent = m.t; a.firstChild.dir = 'auto'; a.lastChild.textContent = num(m.page + 1 + k); toc.append(a); }); return read(toc); };
      made.push(toc); let t = fill(2), tc = cuts(t, p); ahead = 1 + tc.length; t = fill(ahead); const total = ahead + c.length;
      const cover = shell({ ...p, M: 0 }, lang, 'pd-cover'), photo = [...pics.values()][0]; made.push(cover); cover.style.height = p.H + 'px';
      const facts = [count.place && (rtl ? `الأماكن: ${num(count.place)}` : `${count.place} place${count.place > 1 ? 's' : ''}`), count.hotel && (rtl ? `الفنادق: ${num(count.hotel)}` : `${count.hotel} hotel${count.hotel > 1 ? 's' : ''}`)].filter(Boolean).join(' · ');
      const lead = box.querySelector('.md > p')?.textContent.split(/(?<=[.!?؟])\s/)[0] || '';
      cover.innerHTML = '<i class="pd-line"></i><p class="pd-c-d"></p><h1></h1><p class="pd-c-s"></p><p class="pd-c-f"></p>'; cover.children[1].textContent = date; cover.children[2].textContent = title; cover.children[3].textContent = lead.length < 170 ? lead : ''; cover.children[4].textContent = facts;
      if (photo) { const im = el('div', 'pd-ph'), by = el('small', 'pd-by'); im.pic = photo.im; by.dir = 'ltr'; by.textContent = photo.by; cover.append(im, by); }
      marks = marks.map(m => ({ ...m, page: m.page + ahead }));
      await put(draw(read(cover), p, 0, p.H, { back: dawn(photo) }));
      for (let i = 0; i < tc.length; i++) await put(draw(t, p, tc[i], tc[i + 1] ?? t.height + 1, { no: 2 + i, total, title, rtl, first: !i }));
    }
    for (let i = 0; i < c.length; i++) await put(draw(d, p, c[i], c[i + 1] ?? d.height + 1, { no: ahead + i + 1, total: ahead + c.length, title, rtl, first: !i && !front }));
    return { blob: file(out, title, lang, marks, p), pages: out.map(x => x.pic), n: out.length, photos: ph.chosen };
  } finally { made.forEach(x => x.remove()); pics.forEach(x => URL.revokeObjectURL(x.im.src)); }
}

/* ---------- looking at it: the pages, Share and Save ---------- */
const L = (en, ar) => window.ZadLang === 'ar' ? ar : en, made = new Map();
const nameOf = t => (window.JN.safeName(t).replace(/[#%&'’]+/g, '') || 'Mustatar') + '.pdf';
async function get(doc) {
  const k = [doc.size, doc.title, doc.html].join('\n'); if (!made.has(k)) { if (made.size > 2) made.delete(made.keys().next().value); const p = make(doc); made.set(k, p); p.catch(() => made.delete(k)); }
  return made.get(k);
}
async function open(doc) {
  $$one('#pd-dlg')?.remove();
  const d = document.createElement('dialog'); d.id = 'pd-dlg'; d.className = 'pd-dlg'; d.dir = L('ltr', 'rtl'); d.setAttribute('data-noi18n', '');
  d.innerHTML = `<div class="pd-top"><b dir="auto"></b><button type="button" class="icon-btn" data-x aria-label="${L('Close', 'إغلاق')}">✕</button></div><div class="pd-pages"><p class="pd-wait">${L('Opening…', 'يُفتح…')}</p></div>
    <div class="pd-foot"><button type="button" class="ghost" data-save disabled>${L('Save', 'حفظ')}</button><button type="button" class="primary" data-share disabled>${L('Share', 'مشاركة')}</button></div>`;
  d.querySelector('b').textContent = doc.title; document.body.append(d); d.showModal();
  const urls = []; d.querySelector('[data-x]').onclick = () => d.close(); d.addEventListener('close', () => { urls.forEach(u => URL.revokeObjectURL(u)); d.remove(); });
  try {
    const f = await get(doc), name = nameOf(doc.title), box = d.querySelector('.pd-pages'); box.innerHTML = '';
    f.pages.forEach((p, i) => { const im = new Image(); im.src = URL.createObjectURL(p); im.alt = L(`Page ${i + 1} of ${f.n}`, `صفحة ${(i + 1).toLocaleString('ar-EG')} من ${f.n.toLocaleString('ar-EG')}`); urls.push(im.src); box.append(im); });
    const save = d.querySelector('[data-save]'), share = d.querySelector('[data-share]'), one = new File([f.blob], name, { type: 'application/pdf' });
    save.disabled = share.disabled = false; save.onclick = () => window.JN.download(f.blob, name).then(r => { if (r?.ok && !window.JundNative) window.JundCal?.toast?.(L('✓ Saved in your downloads', '✓ حُفظ في التنزيلات')); });
    share.onclick = async () => { try { if (!navigator.canShare?.({ files: [one] })) return save.click(); await navigator.share({ files: [one], title: doc.title }); } catch (e) { if (e.name !== 'AbortError') save.click(); } };
  } catch (e) { console.warn('pdf', e); const w = d.querySelector('.pd-pages'); w.innerHTML = `<p class="pd-wait">${L('The file could not be made. Close this and try again.', 'تعذّر إنشاء الملف. أغلق وأعد المحاولة.')}</p>`; }
}
const $$one = s => document.querySelector(s);
window.JundPdf = { make, get, open, nameOf };
})();
