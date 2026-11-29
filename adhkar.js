/* Mustatar — الأذكار: Hisn al-Muslim (حصن المسلم، سعيد بن علي بن وهف القحطاني), all 130+ sections, with a counter for each
   dhikr, the sources and virtues under each section, morning and evening reminders after Fajr and Asr, and a card on Today
   in the right part of the day. The text is the book's own (hisn.json, from the open rn0x/hisn_almuslim_json data). */
(() => {
'use strict';
const J = window.JN; if (!J) return;
const { store, esc } = J;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const AR = () => window.ZadLang === 'ar';
const L = (en, ar) => AR() ? ar : en;
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const num = n => AR() ? String(n).replace(/\d/g, x => '٠١٢٣٤٥٦٧٨٩'[x]) : String(n);

// the sets people open most, in this order; the rest of the book is under "All of Hisn al-Muslim"
const FEATURED = [
  { id: 'morning', ar: 'أذكار الصباح', en: 'Morning adhkar', ic: '☀️', sec: ['أذكار الصباح والمساء'] },
  { id: 'evening', ar: 'أذكار المساء', en: 'Evening adhkar', ic: '🌙', sec: ['أذكار الصباح والمساء'] },
  { id: 'prayer', ar: 'بعد الصلاة', en: 'After prayer', ic: '🕌', sec: ['الأذكار بعد السلام من الصلاة'] },
  { id: 'sleep', ar: 'أذكار النوم', en: 'Before sleep', ic: '🛏️', sec: ['أذكار النوم', 'الدعاء إذا تقلب ليلاً'] },
  { id: 'wake', ar: 'الاستيقاظ', en: 'On waking', ic: '🌅', sec: ['أذكار الاستيقاظ من النوم'] },
  { id: 'travel', ar: 'أذكار السفر', en: 'Travel', ic: '✈️', sec: ['دعاء ركوب الدابة', 'دعاء السفر', 'التكبير والتسبيح في سير السفر', 'الدعاء إذا نزل منزلا في سفر أو غيره', 'دعاء المسافر للمقيم', 'دعاء المقيم للمسافر', 'دعاء المسافر إذا أسحر', 'دعاء دخول القرية أو البلدة', 'ذكر الرجوع من السفر'] },
  { id: 'home', ar: 'المنزل', en: 'Home', ic: '🏠', sec: ['الذكر عند الخروج من المنزل', 'الذكر عند الدخول المنزل'] },
  { id: 'masjid', ar: 'المسجد', en: 'Masjid', ic: '🕋', sec: ['دعاء الذهاب إلى المسجد', 'دعاء دخول المسجد', 'دعاء الخروج من المسجد', 'أذكار الأذان'] },
  { id: 'food', ar: 'الطعام', en: 'Food', ic: '🍽️', sec: ['الدعاء قبل الطعام', 'الدعاء عند الفراغ من الطعام', 'دعاء الضيف لصاحب الطعام', 'الدعاء عند إفطار الصائم'] },
  { id: 'worry', ar: 'الهم والكرب', en: 'Worry and distress', ic: '🤲', sec: ['دعاء الهم والحزن', 'دعاء الكرب', 'دعاء من استصعب عليه أمر', 'الدعاء قضاء الدين'] },
  { id: 'istikhara', ar: 'الاستخارة', en: 'Istikhara', ic: '🧭', sec: ['دعاء صلاة الاستخارة'] },
  { id: 'istighfar', ar: 'الاستغفار والتسبيح', en: 'Forgiveness and tasbih', ic: '📿', sec: ['الاستغفار والتوبة', 'فضل التسبيح والتحميد ، والتهليل ، والتكبير', 'كيف كان النبي صلى الله عليه وسلم يسبح ؟'] },
];

let book = null;
async function load() {
  if (book) return book;
  const r = await fetch('hisn.json'); book = await r.json();
  return book;
}
// "( ثلاث مرات )" → 3 … the first count written in brackets
const WORDS = { 'مرة واحدة': 1, 'مرتين': 2, 'ثلاث': 3, 'أربع': 4, 'خمس': 5, 'سبع': 7, 'عشر': 10, 'مائة': 100, 'مئة': 100, '33': 33, '34': 34 };
function countOf(t) {
  const m = String(t).match(/\(([^()]{0,40}?(?:مرة|مرات|مرّة|مرّات)[^()]{0,25})\)/);
  if (!m) return 1;
  for (const [w, n] of Object.entries(WORDS)) if (m[1].includes(w)) return n;
  return 1;
}
// what the book says beside the dhikr ("if he says it in the evening…") stays, but the count in brackets is shown on the button
const clean = t => String(t).replace(/\s{2,}/g, ' ').trim();

/* ---------- progress, per day ---------- */
const today = () => iso(new Date());
function prog() { const p = store.get('adhkarProg', {}); return p.date === today() ? p : { date: today(), sets: {} }; }
function saveProg(p) { store.set('adhkarProg', p); }

/* ---------- the screen ---------- */
function screen() {
  let s = $('#screen-adhkar');
  if (!s) { s = document.createElement('section'); s.className = 'screen'; s.id = 'screen-adhkar'; s.hidden = true; s.setAttribute('data-noi18n', ''); ($('#screen-goals') || $('#screen-habits') || $('#screen-calendar')).after(s); }
  return s;
}
let cur = null, q = '';
async function paint() {
  const s = screen(); if (s.hidden) return;
  s.dir = 'rtl';
  const b = await load().catch(() => null);
  if (!b) { s.innerHTML = `<p class="muted">${L('Could not load the adhkar. Check the internet once, then they work offline.', 'تعذّر تحميل الأذكار. اتصل بالإنترنت مرة واحدة، ثم تعمل دون إنترنت.')}</p>`; return; }
  if (cur) return paintSet(s, b);
  const p = prog();
  const all = Object.keys(b).filter(k => !['المقدمة', 'فضل الذكر'].includes(k));
  const hits = q ? all.filter(k => k.includes(q) || (b[k].text || []).some(t => t.includes(q))) : [];
  s.innerHTML = `<div class="az-top"><h2 class="screen-title" style="margin:0">${L('Adhkar', 'الأذكار')}</h2>
      <button type="button" class="ghost small" id="az-set">${L('Reminders', 'التذكير')}</button></div>
    <div class="az-grid">${FEATURED.map(f => { const d = p.sets[f.id]; return `<button type="button" class="az-tile ${d?.done ? 'done' : ''}" data-set="${f.id}"><span class="az-ic">${f.ic}</span><b>${AR() ? f.ar : f.en}</b>${d?.done ? '<small>✓</small>' : d?.n ? `<small>${num(d.n)}/${num(d.of)}</small>` : ''}</button>`; }).join('')}</div>
    <input id="az-q" type="search" dir="rtl" placeholder="${L('Search all of Hisn al-Muslim…', 'ابحث في حصن المسلم كله…')}" value="${esc(q)}">
    <div class="az-all">${(q ? hits : all).map(k => `<button type="button" class="az-row" data-sec="${esc(k)}">${esc(k)}</button>`).join('') || `<p class="muted">${L('Nothing found.', 'لا نتائج.')}</p>`}</div>
    <p class="muted fine">${L('From “Hisn al-Muslim” by Sa‘id ibn ‘Ali ibn Wahf al-Qahtani.', 'من كتاب «حصن المسلم» لسعيد بن علي بن وهف القحطاني.')}</p>`;
  $$('[data-set]', s).forEach(x => x.onclick = () => { cur = { id: x.dataset.set }; paint(); });
  $$('[data-sec]', s).forEach(x => x.onclick = () => { cur = { id: 'sec', sec: [x.dataset.sec], title: x.dataset.sec }; paint(); });
  const qi = $('#az-q', s); qi.oninput = () => { q = qi.value.trim(); const pos = qi.selectionStart; paint().then(() => { const n = $('#az-q'); n?.focus(); n?.setSelectionRange(pos, pos); }); };
  $('#az-set', s).onclick = settings;
}
function paintSet(s, b) {
  const f = FEATURED.find(x => x.id === cur.id);
  const secs = (f ? f.sec : cur.sec).filter(k => b[k]);
  const items = secs.flatMap(k => (b[k].text || []).map((t, i) => ({ k, i, t: clean(t), n: countOf(t) })))
    .filter(x => !/^الحمد لله وحده ، والصلاة والسلام على من لا نبي بعده\s*$/.test(x.t));
  const p = prog(), key = cur.id === 'sec' ? 'sec:' + cur.title : cur.id;
  const st = p.sets[key] ||= { left: {}, of: items.length };
  const leftOf = (x, j) => st.left[j] ?? x.n;
  const doneN = items.filter((x, j) => leftOf(x, j) <= 0).length;
  const title = f ? (AR() ? f.ar : f.en) : cur.title;
  s.innerHTML = `<div class="az-top"><button type="button" class="ghost small" id="az-back">‹ ${L('Back', 'رجوع')}</button><b class="az-title">${f?.ic || '📖'} ${esc(title)}</b><button type="button" class="ghost small" id="az-reset">${L('Restart', 'من جديد')}</button></div>
    <div class="az-bar"><i style="width:${items.length ? Math.round(doneN / items.length * 100) : 0}%"></i></div>
    <p class="muted fine az-count">${num(doneN)} / ${num(items.length)}</p>
    <div class="az-list">${items.map((x, j) => { const left = leftOf(x, j); return `<div class="az-card ${left <= 0 ? 'done' : ''}" data-j="${j}">
      <p class="az-text" lang="ar">${esc(x.t)}</p>
      <button type="button" class="az-tap" data-tap="${j}" aria-label="${L('Count', 'عدّ')}">${left <= 0 ? '✓' : num(left)}</button></div>`; }).join('')}</div>
    <details class="az-notes"><summary>${L('Sources and virtues', 'المصادر والفضل')}</summary>${secs.map(k => (b[k].footnote || []).map(n => `<p>${esc(n)}</p>`).join('')).join('')}</details>`;
  $('#az-back', s).onclick = () => { cur = null; paint(); };
  $('#az-reset', s).onclick = () => { delete p.sets[key]; saveProg(p); paint(); };
  $$('[data-tap]', s).forEach(btn => btn.onclick = () => {
    const j = Number(btn.dataset.tap), x = items[j];
    const left = Math.max(0, leftOf(x, j) - 1); st.left[j] = left;
    st.n = items.filter((y, k) => (st.left[k] ?? y.n) <= 0).length; st.of = items.length; st.done = st.n === items.length;
    saveProg(p);
    navigator.vibrate?.(left === 0 ? [20, 40, 20] : 12);
    btn.textContent = left <= 0 ? '✓' : num(left);
    const card = btn.closest('.az-card');
    if (left <= 0) {
      card.classList.add('done');
      const next = $$('.az-card:not(.done)', s)[0];
      next?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      $('.az-bar i', s).style.width = Math.round(st.n / items.length * 100) + '%';
      $('.az-count', s).textContent = `${num(st.n)} / ${num(items.length)}`;
      if (st.done) { window.JundCal?.toast(L('✓ Done. May Allah accept it.', '✓ تمّت. تقبّل الله منك.'), 3000); window.JundAdhkar?.paintToday?.(); }
    }
  });
}

/* ---------- reminders: after Fajr and after Asr (in minutes), and before sleep ---------- */
const opts = () => ({ morning: 20, evening: 15, sleep: '', ...(store.get('adhkarRemind', {}) || {}) });
function settings() {
  const o = opts();
  const d = document.createElement('dialog'); d.className = 'cf-dlg'; d.dir = 'rtl'; d.setAttribute('data-noi18n', '');
  const sel = (id, v, list) => `<select id="${id}">${list.map(([k, t]) => `<option value="${k}" ${String(k) === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  const after = p => [[0, L('Off', 'إيقاف')], [5, L(`5 min after ${p}`, `بعد ${p} بـ ٥ دقائق`)], [15, L(`15 min after ${p}`, `بعد ${p} بـ ١٥ دقيقة`)], [20, L(`20 min after ${p}`, `بعد ${p} بـ ٢٠ دقيقة`)], [30, L(`30 min after ${p}`, `بعد ${p} بـ ٣٠ دقيقة`)], [60, L(`1 hour after ${p}`, `بعد ${p} بساعة`)]];
  d.innerHTML = `<b class="cf-t">${L('Adhkar reminders', 'تذكير الأذكار')}</b>
    <label class="field"><span>☀️ ${L('Morning adhkar', 'أذكار الصباح')}</span>${sel('az-m', o.morning, after(L('Fajr', 'الفجر')))}</label>
    <label class="field"><span>🌙 ${L('Evening adhkar', 'أذكار المساء')}</span>${sel('az-e', o.evening, after(L('Asr', 'العصر')))}</label>
    <label class="field"><span>🛏️ ${L('Before sleep (time)', 'أذكار النوم (الوقت)')}</span><input type="time" id="az-s" dir="ltr" value="${esc(o.sleep || '')}"></label>
    <div class="cf-b"><button type="button" class="primary" id="az-ok">${L('Save', 'احفظ')}</button></div>`;
  document.body.appendChild(d); d.showModal(); d.addEventListener('close', () => d.remove());
  $('#az-ok', d).onclick = () => { store.set('adhkarRemind', { morning: Number($('#az-m', d).value), evening: Number($('#az-e', d).value), sleep: $('#az-s', d).value }); window.JundCal?.pushSync?.(); d.close(); };
}
// the coming week of adhkar reminders (the phone app and browser notifications use the same list)
function alarms() {
  const o = opts(), out = [], now = Date.now();
  for (let i = 0; i < 7; i++) {
    const d = new Date(); d.setDate(d.getDate() + i); const k = iso(d), t = window.JundFeatures?.timesFor?.(k);
    const at = (hm, plus) => new Date(`${k}T${hm.slice(0, 5)}`).getTime() + plus * 60e3;
    if (t && o.morning && /^\d\d:\d\d/.test(t.Fajr || '')) out.push({ id: `azm-${k}`, at: at(t.Fajr, o.morning), view: 'adhkar', title: L('☀️ Morning adhkar', '☀️ أذكار الصباح'), body: L('A few minutes for your morning adhkar', 'دقائق لأذكار الصباح') });
    if (t && o.evening && /^\d\d:\d\d/.test(t.Asr || '')) out.push({ id: `aze-${k}`, at: at(t.Asr, o.evening), view: 'adhkar', title: L('🌙 Evening adhkar', '🌙 أذكار المساء'), body: L('A few minutes for your evening adhkar', 'دقائق لأذكار المساء') });
    if (/^\d\d:\d\d$/.test(o.sleep || '')) out.push({ id: `azs-${k}`, at: at(o.sleep, 0), view: 'adhkar', title: L('🛏️ Adhkar before sleep', '🛏️ أذكار النوم'), body: '' });
  }
  return out.filter(x => x.at > now - 60e3);
}

/* ---------- on Today: the right adhkar for this part of the day ---------- */
function nowSet() {
  const t = window.JundFeatures?.timesFor?.(today()); if (!t) return null;
  const hm = new Date().toTimeString().slice(0, 5);
  if (t.Fajr && t.Dhuhr && hm >= t.Fajr.slice(0, 5) && hm < t.Dhuhr.slice(0, 5)) return 'morning';
  if (t.Asr && t.Isha && hm >= t.Asr.slice(0, 5) && hm < t.Isha.slice(0, 5)) return 'evening';
  return null;
}
function paintToday() {
  const host = document.getElementById('az-today'); if (!host) return;
  const show = (store.get('homeShow', {}) || {}).adhkar !== false;
  const which = nowSet(), p = prog(), st = which && p.sets[which];
  if (!show || !which || st?.done) { host.hidden = true; return; }
  const f = FEATURED.find(x => x.id === which);
  host.hidden = false;
  host.innerHTML = `<button type="button" class="az-home" id="az-open"><span>${f.ic}</span><b>${AR() ? f.ar : f.en}</b>${st?.n ? `<small>${num(st.n)}/${num(st.of)}</small>` : `<small>${L('Start', 'ابدأ')}</small>`}<span class="az-chev">‹</span></button>`;
  $('#az-open', host).onclick = () => open(which);
}
function open(id) { screen(); cur = id && FEATURED.some(f => f.id === id) ? { id } : null; J.show('adhkar'); paint(); }

setTimeout(screen, 0);
window.addEventListener('mustatar-screen', () => { if (!screen().hidden) paint(); paintToday(); });
setInterval(paintToday, 5 * 60e3);
window.JundAdhkar = { open, paint, paintToday, alarms, countOf, FEATURED };
})();
