/* Mustatar — a real PDF file made on the phone, from words (31 December 2026: the assistant used to say it cannot make one).
   JundPdf.make({ title, html, lang, date }) → { blob, pages: [picture of each page], n }
   The browser lays the words out on a hidden A4 column (so Arabic, English and tables stand exactly as they should), every piece
   of a line is read with its place, and drawn on the pages; no line and no table row is ever cut between two pages. Links can be
   tapped. No library, no server, no AI. The pages are pictures, sharp enough to print: the words in them cannot be selected. */
(() => {
'use strict';
const W = 595, H = 842, M = 54, TOP = 58, BOTTOM = 62, K = 2.5;   // points of an A4 page; K: how sharp
const FONT = "'Inter', 'Vazirmatn', 'Amiri', sans-serif";
const AR = '\\u0600-\\u06FF\\u0750-\\u077F\\u08A0-\\u08FF\\uFB50-\\uFDFF\\uFE70-\\uFEFF';
// a word, a number or one sign: pieces that the browser never lays out in two directions
const PIECE = new RegExp(`[${AR}\\u200c\\u200d]+|[^\\s${AR}()\\[\\]{}«»<>.,;:!?،؛؟"'“”‘’/\\\\-]+|[^\\s]`, 'gu');
const SIGN = /^[()[\]{}«»<>]$/;
const DARK = '#1d2433', SOFT = '#667085', LINK = '#1f5fae', LINE = '#d9dde5', DEEP = '#1f2a4d', GOLD = '#b8893a';

function column({ title, html, lang, date }) {
  const box = document.createElement('div'); box.className = 'pd-col'; box.dir = lang === 'ar' || lang === 'ur' || lang === 'fa' ? 'rtl' : 'ltr'; box.lang = lang || 'en';
  box.setAttribute('aria-hidden', 'true'); box.setAttribute('data-noi18n', ''); box.style.width = W - 2 * M + 'px';
  box.innerHTML = '<h1></h1><p class="pd-date"></p><div class="pd-body"></div>';
  box.children[0].textContent = title; box.children[1].textContent = date; box.children[2].innerHTML = html;
  // the dots and numbers of lists as real words, so that they are drawn like the rest
  for (const l of box.querySelectorAll('ul, ol')) [...l.children].forEach((li, i) => { const s = document.createElement('span'); s.className = 'pd-dot'; s.textContent = l.tagName === 'UL' ? '•' : `${((+l.getAttribute('start') || 1) + i).toLocaleString((l.dir || box.dir) === 'rtl' ? 'ar-EG' : 'en-GB')}.`; li.prepend(s); });
  document.body.append(box); return box;
}
/* every piece of text with its place, and the boxes behind them */
function read(box) {
  const o = box.getBoundingClientRect(), items = [], walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), ctx = document.createElement('canvas').getContext('2d'), r = document.createRange();
  // some phones enlarge the words of web pages: the drawing follows what was really laid out
  const probe = document.createElement('span'); probe.textContent = 'Hamburgefonstiv'; probe.style.cssText = `position:absolute;white-space:nowrap;font:400 20px ${FONT}`; box.append(probe);
  ctx.font = `400 20px ${FONT}`; const zoom = probe.getBoundingClientRect().width / ctx.measureText('Hamburgefonstiv').width || 1; probe.remove();
  const at = (n, a, b) => { r.setStart(n, a); r.setEnd(n, b); return [...r.getClientRects()].filter(x => x.width > .01); };
  for (let n; (n = walk.nextNode());) {
    const el = n.parentElement, cs = getComputedStyle(el), font = `${cs.fontStyle} ${cs.fontWeight} ${parseFloat(cs.fontSize) * zoom}px ${cs.fontFamily}`, href = el.closest('a')?.href || '', text = n.data;
    const put = (a, b) => {
      const c = at(n, a, b); if (!c.length) return;
      if (c.length > 1 && b - a > 1) { for (let i = a, e; i < b; i = e) { e = i + (text.codePointAt(i) > 0xffff ? 2 : 1); put(i, e); } return; }   // a long address broken over two lines
      const q = c[0], s = text.slice(a, b); let rtl = new RegExp(`[${AR}]`).test(s);
      // a bracket is drawn the way its line runs just there
      if (SIGN.test(s)) { const next = b < text.length && at(n, b, b + 1)[0], prev = a > 0 && at(n, a - 1, a)[0]; rtl = next && Math.abs(next.top - q.top) < 4 ? next.left < q.left : prev && Math.abs(prev.top - q.top) < 4 ? prev.left > q.left : cs.direction === 'rtl'; }
      items.push({ s, x: q.left - o.left, y: q.top - o.top, w: q.width, h: q.height, font, color: cs.color, rtl, href });
    };
    for (const m of text.matchAll(PIECE)) put(m.index, m.index + m[0].length);
  }
  const place = (el, more) => { const q = el.getBoundingClientRect(); return { x: q.left - o.left, y: q.top - o.top, w: q.width, h: q.height, ...more }; };
  const boxes = [...[...box.querySelectorAll('thead tr')].map(e => place(e, { fill: '#eef1f7' })), ...[...box.querySelectorAll('tr')].map(e => place(e, { under: LINE })), ...[...box.querySelectorAll('hr')].map(e => place(e, { under: LINE })),
    ...[...box.querySelectorAll('blockquote')].map(e => place(e, { fill: '#f6f3ea', bar: getComputedStyle(e).direction === 'rtl' ? 'r' : 'l' })), ...[...box.querySelectorAll('pre')].map(e => place(e, { fill: '#f3f4f7' }))];
  // what may not be cut: a line of words, a row of a table; a heading stays with what follows it
  const keep = [...items.map(i => [i.y, i.y + i.h]), ...[...box.querySelectorAll('tr')].map(e => { const p = place(e); return [p.y, p.y + p.h]; }),
    ...[...box.querySelectorAll('.md-h, thead')].map(e => { const p = place(e), nx = e.tagName === 'THEAD' ? e.nextElementSibling?.firstElementChild : e.nextElementSibling; return [p.y, nx ? Math.min(place(nx).y + 34, p.y + 140) : p.y + p.h]; })].sort((a, b) => a[0] - b[0]);
  return { items, boxes, keep, height: box.offsetHeight };
}
function cuts({ keep, height }) {
  const room = H - TOP - BOTTOM, whole = []; for (const [a, b] of keep) { const l = whole.at(-1); if (l && a < l[1] - .5) l[1] = Math.max(l[1], b); else whole.push([a, b]); }
  const out = [0]; let end = room;
  while (end < height - 1) {
    let c = end; for (const [a, b] of whole) if (a < end && b > end) { c = a > out.at(-1) + 1 ? a : end; break; }
    if (!whole.some(x => x[0] >= c - 1)) break;
    out.push(c); end = c + room;
  }
  return out;
}
function draw(d, from, to, no, total, title, rtl) {
  const c = document.createElement('canvas'); c.width = Math.round(W * K); c.height = Math.round(H * K);
  const g = c.getContext('2d'); g.scale(K, K); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  const links = [], dy = TOP - from;
  for (const b of d.boxes) {
    const y1 = Math.max(b.y, from), y2 = Math.min(b.y + b.h, to); if (y2 <= y1 && !(b.h < 2 && b.y >= from && b.y < to)) continue;
    if (b.fill) { g.fillStyle = b.fill; g.fillRect(M + b.x, y1 + dy, b.w, y2 - y1); }
    if (b.bar) { g.fillStyle = GOLD; g.fillRect(M + (b.bar === 'r' ? b.x + b.w - 2.5 : b.x), y1 + dy, 2.5, y2 - y1); }
    if (b.under && b.y + b.h <= to + 1) { g.fillStyle = b.under; g.fillRect(M + b.x, b.y + b.h + dy - .7, b.w, .7); }
  }
  for (const i of d.items) {
    if (i.y + i.h / 2 < from || i.y + i.h / 2 >= to) continue;
    g.font = i.font; g.direction = i.rtl ? 'rtl' : 'ltr'; g.fillStyle = i.href ? LINK : i.color;
    const m = g.measureText(i.s), up = m.fontBoundingBoxAscent ?? i.h * .8, down = m.fontBoundingBoxDescent ?? i.h * .2;
    g.fillText(i.s, M + i.x, dy + i.y + (i.h - up - down) / 2 + up);
    if (i.href) { const l = links.at(-1), x = M + i.x, y = dy + i.y; if (l && l.href === i.href && Math.abs(l.y - y) < 4) { const e = Math.max(l.x + l.w, x + i.w); l.x = Math.min(l.x, x); l.w = e - l.x; } else links.push({ href: i.href, x, y, w: i.w, h: i.h }); }
  }
  for (const l of links) { g.fillStyle = LINK; g.fillRect(l.x, l.y + l.h - 1.5, l.w, .5); }
  if (no === 1) { g.fillStyle = GOLD; g.fillRect(rtl ? W - M - 46 : M, TOP - 16, 46, 3); }
  // the foot: the title and the number of the page
  g.fillStyle = LINE; g.fillRect(M, H - 42, W - 2 * M, .6); g.font = `400 8.5px ${FONT}`; g.fillStyle = SOFT;
  const num = rtl ? `${no.toLocaleString('ar-EG')} / ${total.toLocaleString('ar-EG')}` : `${no} / ${total}`; g.direction = rtl ? 'rtl' : 'ltr';
  let t = title; while (t.length > 8 && g.measureText(t).width > W - 2 * M - 70) t = t.slice(0, -2); if (t !== title) t = t.trim() + '…';
  g.textAlign = rtl ? 'right' : 'left'; g.fillText(t, rtl ? W - M : M, H - 27); g.textAlign = rtl ? 'left' : 'right'; g.fillText(num, rtl ? M : W - M, H - 27);
  return { c, links };
}
const bytes = s => Uint8Array.from(s, c => c.charCodeAt(0) & 255);
const hex16 = s => '<FEFF' + Array.from({ length: s.length }, (_, i) => s.charCodeAt(i).toString(16).padStart(4, '0')).join('') + '>';
const uri = u => '(' + new URL(u).href.replace(/[^\x21-\x7e]/g, encodeURIComponent).replace(/[\\()]/g, '\\$&') + ')';
/* the file itself: a small PDF writer (one picture a page, and its links) */
function file(pages, title, lang) {
  const parts = [], at = []; let size = 0; const add = x => { const b = typeof x === 'string' ? bytes(x) : x; parts.push(b); size += b.length; };
  const obj = (n, head, stream) => { at[n] = size; add(`${n} 0 obj\n${head}\n`); if (stream) { add('stream\n'); add(stream); add('\nendstream\n'); } add('endobj\n'); };
  add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'); const id = i => 4 + i * 3;
  obj(1, `<< /Type /Catalog /Pages 2 0 R /Lang (${lang}) /ViewerPreferences << /DisplayDocTitle true >> >>`);
  obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => id(i) + ' 0 R').join(' ')}] >>`);
  obj(3, `<< /Title ${hex16(title)} /Producer (Mustatar) >>`);
  pages.forEach((p, i) => {
    const n = id(i), body = bytes(`q ${W} 0 0 ${H} 0 0 cm /P Do Q`), f = x => x.toFixed(2);
    obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /P ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R /Annots [${p.links.map(l => `<< /Type /Annot /Subtype /Link /Border [0 0 0] /Rect [${f(l.x)} ${f(H - l.y - l.h)} ${f(l.x + l.w)} ${f(H - l.y)}] /A << /S /URI /URI ${uri(l.href)} >> >>`).join(' ')}] >>`);
    obj(n + 1, `<< /Length ${body.length} >>`, body);
    obj(n + 2, `<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpg.length} >>`, p.jpg);
  });
  const start = size, count = 4 + pages.length * 3;
  add(`xref\n0 ${count}\n0000000000 65535 f \n${Array.from({ length: count - 1 }, (_, i) => String(at[i + 1]).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${count} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${start}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}
async function make({ title, html, lang = 'en', date = '' }) {
  try { await Promise.all(['400', '600', '700'].flatMap(w => [document.fonts.load(`${w} 12px Inter`, 'Aé'), document.fonts.load(`${w} 12px Vazirmatn`, 'ا')])); if (/﴿/.test(html)) await document.fonts.load("20px 'Mustatar Quran'", 'ا'); } catch {}
  const box = column({ title, html, lang, date }), rtl = box.dir === 'rtl';
  try {
    const d = read(box), c = cuts(d), out = [];
    for (let i = 0; i < c.length; i++) {
      const p = draw(d, c[i], c[i + 1] ?? d.height + 1, i + 1, c.length, title, rtl);
      const pic = await new Promise((y, n) => p.c.toBlob(b => b ? y(b) : n(new Error('page')), 'image/jpeg', .9));
      out.push({ jpg: new Uint8Array(await pic.arrayBuffer()), pic, w: p.c.width, h: p.c.height, links: p.links }); p.c.width = 0;   // the memory of an iPhone is small
    }
    return { blob: file(out, title, lang), pages: out.map(x => x.pic), n: out.length };
  } finally { box.remove(); }
}

/* ---------- looking at it: the pages, Share and Save ---------- */
const L = (en, ar) => window.ZadLang === 'ar' ? ar : en, made = new Map();
const nameOf = t => (window.JN.safeName(t).replace(/[#%&'’]+/g, '') || 'Mustatar') + '.pdf';
async function get(doc) {
  const k = doc.title + '\n' + doc.html; if (!made.has(k)) { if (made.size > 2) made.delete(made.keys().next().value); const p = make(doc); made.set(k, p); p.catch(() => made.delete(k)); }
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
