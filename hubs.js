/* Mustatar — three places instead of many: خطتي (my plan), عبادتي (my worship), أدواتي (my tools).
   Each opens one calm page that says where you stand in every part; the back arrow returns to it. */
(() => {
'use strict';
const J = window.JN; if (!J) return;
const { esc, store } = J;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const A = () => window.ZadLang === 'ar', L = (en, ar) => A() ? ar : en;
const N = n => A() ? String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]) : String(n);
const today = () => window.JundCal?.today?.() || new Date().toISOString().slice(0, 10);
const IC = {
  plan: '<path d="M4 6h16M4 12h10M4 18h7"/><circle cx="18" cy="17" r="3"/>',
  worship: '<path d="M4 20V11l8-6 8 6v9z"/><path d="M12 5V2.5"/><path d="M9.5 20v-4a2.5 2.5 0 0 1 5 0v4"/>',
  tools: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
  goal: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  habit: '<path d="M5 12.5l4 4L19 7"/>', mirror: '<path d="M12 3a6 6 0 0 1 6 6v3a6 6 0 0 1-12 0V9a6 6 0 0 1 6-6z"/><path d="M12 18v3M8 21h8"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>', left: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  focus: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/>', count: '<path d="M9 3h6M12 3v3"/><circle cx="12" cy="14" r="7"/><path d="M12 14l3-2"/>',
  week: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>', lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  beads: '<circle cx="12" cy="5" r="1.6"/><circle cx="17" cy="7.5" r="1.6"/><circle cx="18.5" cy="13" r="1.6"/><circle cx="15.5" cy="17.5" r="1.6"/><circle cx="8.5" cy="17.5" r="1.6"/><circle cx="5.5" cy="13" r="1.6"/><circle cx="7" cy="7.5" r="1.6"/><path d="M12 19.5V22"/>',
  tasbeeh: '<circle cx="12" cy="4.5" r="1.5"/><circle cx="16.8" cy="6.6" r="1.5"/><circle cx="18.6" cy="11.4" r="1.5"/><circle cx="16.4" cy="16" r="1.5"/><circle cx="7.6" cy="16" r="1.5"/><circle cx="5.4" cy="11.4" r="1.5"/><circle cx="7.2" cy="6.6" r="1.5"/><path d="M12 17.5v4M10.5 21.5h3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>',
  quran: '<path d="M4 5.5C7 4.5 10 4.5 12 6c2-1.5 5-1.5 8-.5v13c-3-1-6-1-8 .5-2-1.5-5-1.5-8-.5z"/><path d="M12 6v13"/>', qibla: '<circle cx="12" cy="12" r="8.5"/><path d="M12 6l2.5 7h-5z" fill="currentColor"/><path d="M12 13v5"/>',
  pin: '<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>', islam: '<path d="M12 20v-8M12 13c0-4 3-6.5 7.5-6.5 0 4.5-3 6.5-7.5 6.5zM12 15c0-3-2.5-5-6.5-5 0 3.5 2.5 5 6.5 5z"/>',
  dawn: '<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 4.5v4M5 10l2 1.8M19 10l-2 1.8"/>', dusk: '<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 9V4.5M9.8 6.8L12 9l2.2-2.2"/>', star: '<path d="M12 4l2.3 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.8 2.7 1.1-5.4-4-3.7 5.4-.6z"/>',
  mat: '<rect x="6" y="3.5" width="12" height="17" rx="1.5"/><path d="M9 17V11a3 3 0 0 1 6 0v6zM8 20.5V22M12 20.5V22M16 20.5V22"/>', bed: '<path d="M3 18v-9M3 15h18v3M21 15v-1.5a3 3 0 0 0-3-3h-7V15"/><circle cx="7" cy="11.5" r="1.8"/>', plane: '<path d="M10.5 13.5L4 11.5l1.5-1.5 6 .5L15.5 6c1-1 2.5-1.5 3-1s0 2-1 3l-4.5 4 .5 6L12 19.5z"/>',
  home: '<path d="M4 11l8-6.5L20 11v8.5H4z"/><path d="M10 19.5V14h4v5.5"/>', door: '<path d="M6 20.5V11a6 6 0 0 1 12 0v9.5zM4 20.5h16M12 5v15.5"/><circle cx="14.3" cy="13.5" r=".7" fill="currentColor"/>', plate: '<circle cx="13" cy="12" r="6.5"/><circle cx="13" cy="12" r="3"/><path d="M3.5 5v14M3.5 5c1.8 1 1.8 5 0 6"/>',
  heart: '<path d="M12 19.5S4.5 15 4.5 9.5A3.9 3.9 0 0 1 12 7.8a3.9 3.9 0 0 1 7.5 1.7c0 5.5-7.5 10-7.5 10z"/>', way: '<path d="M12 21v-7M12 14L6.5 8.5M12 14l5.5-5.5M6.5 12V8.5H10M14 8.5h3.5V12"/>', one: '<circle cx="12" cy="12" r="8.5"/><path d="M10 9l2.5-1.5V16.5"/>', light: '<circle cx="12" cy="12" r="2.5"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18"/>',
  five: '<path d="M4 20h16M5.5 17V9M9 17V9M12 17V9M15 17V9M18.5 17V9M4 6.5h16"/>', sheet: '<path d="M7 3.5h7l4 4v13H7z"/><path d="M14 3.5v4h4M10 12h5M10 16h5"/>', gift: '<rect x="4.5" y="9.5" width="15" height="10" rx="1.5"/><path d="M4.5 13h15M12 9.5v10M12 9.5c-4 0-5-1.5-4.5-3s3-1.5 4.5 3c1.5-4.5 4-4.5 4.5-3s-.5 3-4.5 3z"/>', hill: '<path d="M3 19L9.5 8l3.5 6 2.5-4L21 19z"/>', drop: '<path d="M12 3.5s6.5 7 6.5 11.2a6.5 6.5 0 0 1-13 0C5.5 10.5 12 3.5 12 3.5z"/>',
  studio: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M8 16l3-8 3 8M9 13.5h4"/>', mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  alarm: '<circle cx="12" cy="13" r="7"/><path d="M12 9.5V13l2 2M5 4l3 2M19 4l-3 2"/>', chat: '<path d="M4 5h16v11H9l-5 4z"/>', bring: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  cards: '<rect x="7" y="6" width="12" height="14" rx="2"/><path d="M4.5 16V5.5a2 2 0 0 1 2-2H15"/>', quiz: '<path d="M9 9.2a3 3 0 1 1 4.3 2.7c-.9.5-1.3 1-1.3 2.1"/><circle cx="12" cy="17.5" r=".8" fill="currentColor"/><circle cx="12" cy="12" r="9"/>', mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="M4 7l8 6 8-6"/>', film: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M10.5 9.5v5l4-2.5z"/>', share: '<circle cx="6.5" cy="12" r="2.3"/><circle cx="17" cy="6.5" r="2.3"/><circle cx="17" cy="17.5" r="2.3"/><path d="M8.6 11l6.3-3.4M8.6 13l6.3 3.4"/>', find: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5M11 8.5v2.7l1.8 1.2"/>',
  chev: '<path d="M9 6l6 6-6 6"/>', tr: '<path d="M3.5 6h10M8.5 3.5V6M11.5 6c-.8 4-3.5 7-7.5 8.6M5.8 9.2c1.4 2.6 3.4 4.4 6 5.4M12.5 20.5l4-10 4 10M13.9 17h5.2"/>',
};
const svg = (p, s = 22) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;

const habitsToday = () => { const h = store.get('habits', []) || [], d = today(); return { done: h.filter(x => x.days?.[d]).length, of: h.length }; };
const goalsNow = () => (window.JundGoals?.all?.() || []).filter(g => g.status !== 'done');
const adhkarNow = () => { const p = store.get('adhkarProg', {}) || {}; if (p.date !== today()) return null; return p.sets || {}; };

const HUBS = {
  plan: { ic: 'plan', t: () => L('Goals and habits', 'أهدافي وعاداتي'), sub: () => L('Goals, habits, self-review and what is left — in one place.', 'الأهداف والعادات ومحاسبة النفس وما تبقّى، في مكان واحد.'),
    now: () => { const h = habitsToday(), g = goalsNow(), r = window.JundInbox?.count?.() || 0; return [h.of ? L(`${h.done}/${h.of} habits today`, `${N(h.done)}/${N(h.of)} عادات اليوم`) : '', g.length ? L(`${g.length} goals`, `${N(g.length)} أهداف`) : '', r ? L(`${r} reminders`, `${N(r)} تذكيرات`) : ''].filter(Boolean).join(' · '); },
    parts: [
      { k: 'goals', ic: 'goal', t: () => L('Goals & priorities', 'الأهداف والأولويات'), s: () => { const f = window.JundGoals?.frog?.(); const g = goalsNow(); return f ? L('Most important today: ', 'أهم شيء اليوم: ') + J.bidi(f.text) : g.length ? L(`${g.length} active`, `${N(g.length)} نشطة`) : L('Set what matters, and the steps to it', 'حدّد ما يهمّك وخطواته'); }, go: () => window.JundGoals?.open(), screen: 'goals' },
      { k: 'habits', ic: 'habit', t: () => L('Habits & coach', 'العادات والمدرّب'), s: () => { const h = habitsToday(); return h.of ? L(`${h.done} of ${h.of} done today`, `أنجزت ${N(h.done)} من ${N(h.of)} اليوم`) : L('Build a habit, day by day', 'ابنِ عادة يومًا بيوم'); }, go: () => J.show('habits'), screen: 'habits' },
      { k: 'checkin', ic: 'mirror', t: () => L('Self-review', 'محاسبة النفس'), s: () => L('Every evening, card by card, by voice', 'كل مساء، بطاقة بطاقة، بصوتك'), go: () => window.JundCheckin?.open() },
      { k: 'bell', ic: 'bell', t: () => L('Reminders', 'التذكيرات'), s: () => { const n = window.JundInbox?.count?.() || 0; return n ? L(`${n} coming up`, `${N(n)} قادمة`) : L('Nothing waiting', 'لا شيء ينتظر'); }, go: () => J.show('inbox'), screen: 'inbox', badge: () => window.JundInbox?.count?.() || 0 },
      { k: 'left', ic: 'left', t: () => L('Left to do', 'ما تبقّى'), s: () => L('Recordings and files not made into notes yet', 'تسجيلات وملفات لم تصر ملاحظات بعد'), go: () => J.show('pending'), screen: 'pending' },
      { k: 'focus', ic: 'focus', t: () => L('Focus', 'التركيز'), s: () => L('A quiet session, with the phone silent if you like', 'جلسة هادئة، والجوال صامت إن شئت'), go: () => window.JundFeatures?.openFocus() },
      { k: 'count', ic: 'count', t: () => L('Countdowns & timers', 'العدّ التنازلي والمؤقتات'), s: () => L('Ramadan, Eid, exams, your own dates', 'رمضان والعيد والاختبارات ومناسباتك'), go: () => window.JundCount?.open(window.JundCount.timers().length ? 'timer' : 'list') },
      { k: 'review', ic: 'week', t: () => L('Weekly review', 'مراجعة الأسبوع'), s: () => L('Your week on one page', 'أسبوعك في صفحة واحدة'), go: () => { J.show('calendar'); setTimeout(() => $('#week-review')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 80); } },
    ] },
  worship: { ic: 'worship', t: () => L('My worship', 'عبادتي'), sub: () => L('The Quran, adhkar, tasbeeh, the Qibla and prayer times.', 'القرآن والأذكار والمسبحة والقبلة وأوقات الصلاة.'),
    now: () => { const s = adhkarNow() || {}, m = s.morning, e = s.evening; return [m ? L(`Morning ${m.n}/${m.of}`, `الصباح ${N(m.n)}/${N(m.of)}`) : '', e ? L(`Evening ${e.n}/${e.of}`, `المساء ${N(e.n)}/${N(e.of)}`) : ''].filter(Boolean).join(' · '); },
    parts: [
      { k: 'quran', ic: 'quran', t: () => L('The Holy Quran', 'القرآن الكريم'), s: () => { const l = window.JundQuran?.lastText?.(); return l ? L('Continue: ', 'أكمل: ') + l : L('Read, listen, meanings and tafsir — in one place', 'القراءة والاستماع والمعاني والتفسير، في مكان واحد'); }, go: () => window.JundQuran?.open(), screen: 'quran' },
      { k: 'daily', ic: 'sun', t: () => L('Word of the day', 'كلمة اليوم'), s: () => L('A verse or a word of the salaf, in your language', 'آية أو كلمة من السلف، بلغتك'), go: () => window.JundDaily?.open() },
      { k: 'adhkar', ic: 'beads', t: () => L('Adhkar', 'الأذكار'), s: () => L('Morning, evening, travel, sleep and all of Hisn al-Muslim', 'الصباح والمساء والسفر والنوم وحصن المسلم كله'), go: () => window.JundAdhkar?.open(), screen: 'adhkar' },
      { k: 'tasbeeh', ic: 'tasbeeh', t: () => L('Tasbeeh', 'المسبحة'), s: () => { const n = (store.get('tasbeeh', {}) || {})[today()] || 0; return n ? L(`${n} today`, `${N(n)} اليوم`) : L('Tap anywhere to count', 'اضغط في أي مكان لتعدّ'); }, go: () => window.JundAdhkar?.tasbeeh() },
      { k: 'qibla', ic: 'qibla', t: () => L('Qibla', 'القبلة'), s: () => L('A compass to the Kaaba', 'بوصلة إلى الكعبة'), go: () => window.JundQibla?.open() },
      { k: 'pin', ic: 'pin', t: () => L('Prayer times & alerts', 'أوقات الصلاة والتنبيه'), s: () => $('#prayer-place')?.selectedOptions?.[0]?.textContent || L('Choose your city', 'اختر مدينتك'), go: () => { J.show('settings'); setTimeout(() => { const c = $('#prayer-place')?.closest('details,.card'); if (c) { if (c.tagName === 'DETAILS') c.open = true; c.scrollIntoView({ block: 'start', behavior: 'smooth' }); } }, 120); } },
      { k: 'islam', ic: 'islam', t: () => L('Discover Islam', 'تعرّف على الإسلام'), s: () => L('Short answers from trusted sources, in your language', 'إجابات قصيرة من مصادر موثوقة، بلغتك'), go: () => window.JundIslam?.open(), screen: 'islam' },
    ] },
  tools: { ic: 'tools', t: () => L('My tools', 'أدواتي'), sub: () => L('Translation, the alarm, focus lock, and bringing your work here.', 'الترجمة والمنبّه وقفل التركيز ونقل أعمالك إلى هنا.'), now: () => '',
    // one home for each thing: recordings are in Notes, Studio is on Me, chats are in the ☰ menu
    parts: [
      { k: 'translate', ic: 'tr', t: () => L('Translate and correct', 'ترجمة وتصحيح'), s: () => L('Translation, spelling and grammar, and the meaning you want', 'ترجمة وإملاء ونحو، وتختار المعنى الذي تقصده'), go: () => window.JundTranslate?.open() },
      { k: 'alarm', ic: 'alarm', t: () => L('Alarm', 'المنبّه'), s: () => { const n = (window.JundAlarm?.all?.() || []).filter(a => a.on !== false).length; return n ? L(`${n} on`, `${N(n)} مفعّل`) : L('Rings even when the app is closed', 'يرن حتى والتطبيق مغلق'); }, go: () => window.JundAlarm?.open() },
      { k: 'lock', ic: 'lock', t: () => L('Focus lock', 'قفل التركيز'), s: () => L('Stay in Mustatar, phone silent', 'ابقَ في مستطر والهاتف صامت'), go: () => window.JundLock?.open() },
      { k: 'bring', ic: 'bring', t: () => L('Bring your work', 'انقل أعمالك'), s: () => L('From Google Keep, Drive, Evernote, Notion…', 'من Google Keep وDrive وEvernote وNotion…'), go: () => window.JundImport?.open() },
    ] },
};

function screen() {
  let s = $('#screen-hub');
  if (!s) { s = document.createElement('section'); s.className = 'screen'; s.id = 'screen-hub'; s.hidden = true; s.setAttribute('data-noi18n', ''); $('#screen-me').after(s); }
  return s;
}
let cur = 'plan', asTab = false;
// the Worship tab is the worship place itself; the other places are opened from a tab's page (Plan) or from Me (tools)
const backTo = () => cur === 'plan' ? ['calendar', L('Plan', 'خطتي')] : ['me', L('Me', 'أنا')];
function paint() {
  const s = screen(), h = HUBS[cur]; if (!h) return;
  s.dir = A() ? 'rtl' : 'ltr';
  const now = h.now();
  const tabRoot = asTab && cur === 'worship';
  s.innerHTML = `${tabRoot ? '' : `<button type="button" class="link hub-back" id="hub-back">‹ ${backTo()[1]}</button>`}
    <h1 class="screen-title">${h.t()}</h1><p class="muted hub-sub">${h.sub()}</p>
    ${now ? `<div class="hub-now"><span class="hub-dot"></span>${esc(now)}</div>` : ''}
    <div class="hub-list">${h.parts.map(p => { const b = p.badge?.() || 0; return `<button type="button" class="hub-row" data-k="${p.k}"><span class="hub-ic">${svg(IC[p.ic])}</span>
      <span class="hub-tx"><b>${p.t()}</b><small dir="auto">${esc(p.s() || '')}</small></span>${b ? `<span class="hub-badge">${N(b > 9 ? '9+' : b)}</span>` : ''}<span class="hub-chev">${svg(IC.chev, 18)}</span></button>`; }).join('')}</div>`;
  $('#hub-back', s)?.addEventListener('click', () => J.show(backTo()[0]));
  $$('.hub-row', s).forEach(b => b.onclick = () => h.parts.find(p => p.k === b.dataset.k)?.go());
}
function open(name = 'plan', tab = false) { cur = HUBS[name] ? name : 'plan'; asTab = !!tab || (cur === 'worship' && !document.body.classList.contains('no-worship-tab')); screen(); J.show('hub'); paint(); scrollTo(0, 0); }

/* the Plan tab is the calendar: on top of it, one line opens "My plan" (goals, habits, self-review, reminders, focus…) */
function planLine() {
  const sc = $('#screen-calendar'); if (!sc || sc.hidden) return;
  let el = $('#plan-line', sc);
  if (!el) { el = document.createElement('button'); el.type = 'button'; el.id = 'plan-line'; el.className = 'hub-row plan-line'; el.setAttribute('data-noi18n', ''); sc.prepend(el); el.onclick = () => open('plan'); }
  el.dir = A() ? 'rtl' : 'ltr';
  const now = HUBS.plan.now();
  el.innerHTML = `<span class="hub-ic">${svg(IC.plan)}</span><span class="hub-tx"><b>${L('Goals and habits', 'أهدافي وعاداتي')}</b><small>${esc(now || L('Goals, habits, self-review, reminders, focus, countdowns', 'الأهداف والعادات ومحاسبة النفس والتذكيرات والتركيز والعدّ التنازلي'))}</small></span><span class="hub-chev">${svg(IC.chev, 18)}</span>`;
}

addEventListener('mustatar-screen', () => { if (!$('#screen-hub')?.hidden) paint(); else asTab = false; planLine(); });
// one small tile: an icon over a short name (the tools of a lesson)
const tile = (id, ic, en, ar) => `<button type="button" class="rt" id="${id}" data-noi18n>${svg(IC[ic], 20)}<span>${L(en, ar)}</span></button>`;
window.JundHub = { tile, open, HUBS, paint, svg, IC, current: () => cur, isTabRoot: () => asTab && cur === 'worship' };
})();
