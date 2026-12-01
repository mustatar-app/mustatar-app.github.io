/* Mustatar — three places instead of many: خطتي (my plan), عبادتي (my worship), أدواتي (my tools).
   Each opens one calm page that says where you stand in every part; a strip on top of each part moves between them. */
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
  meanings: '<path d="M4 5.5C7 4.5 10 4.5 12 6v13c-2-1.5-5-1.5-8-.5z"/><path d="M14.5 9h5M14.5 12.5h5M14.5 16h3.5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>',
  quran: '<path d="M4 5.5C7 4.5 10 4.5 12 6c2-1.5 5-1.5 8-.5v13c-3-1-6-1-8 .5-2-1.5-5-1.5-8-.5z"/><path d="M12 6v13"/>', qibla: '<circle cx="12" cy="12" r="8.5"/><path d="M12 6l2.5 7h-5z" fill="currentColor"/><path d="M12 13v5"/>',
  pin: '<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>', islam: '<path d="M14.5 4a8 8 0 1 0 5 13 6.6 6.6 0 1 1-5-13z"/><path d="M17.5 7l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7z"/>',
  studio: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M8 16l3-8 3 8M9 13.5h4"/>', mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  alarm: '<circle cx="12" cy="13" r="7"/><path d="M12 9.5V13l2 2M5 4l3 2M19 4l-3 2"/>', chat: '<path d="M4 5h16v11H9l-5 4z"/>', bring: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  chev: '<path d="M9 6l6 6-6 6"/>',
};
const svg = (p, s = 22) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;

const habitsToday = () => { const h = store.get('habits', []) || [], d = today(); return { done: h.filter(x => x.days?.[d]).length, of: h.length }; };
const goalsNow = () => (window.JundGoals?.all?.() || []).filter(g => g.status !== 'done');
const adhkarNow = () => { const p = store.get('adhkarProg', {}) || {}; if (p.date !== today()) return null; return p.sets || {}; };

const HUBS = {
  plan: { ic: 'plan', t: () => L('My plan', 'خطتي'), sub: () => L('Goals, habits, self-review and what is left — in one place.', 'الأهداف والعادات ومحاسبة النفس وما تبقّى، في مكان واحد.'),
    now: () => { const h = habitsToday(), g = goalsNow(), r = window.JundInbox?.count?.() || 0; return [h.of ? L(`${h.done}/${h.of} habits today`, `${N(h.done)}/${N(h.of)} عادات اليوم`) : '', g.length ? L(`${g.length} goals`, `${N(g.length)} أهداف`) : '', r ? L(`${r} reminders`, `${N(r)} تذكيرات`) : ''].filter(Boolean).join(' · '); },
    parts: [
      { k: 'goals', ic: 'goal', t: () => L('Goals & priorities', 'الأهداف والأولويات'), s: () => { const f = window.JundGoals?.frog?.(); const g = goalsNow(); return f ? L('Most important today: ', 'أهم شيء اليوم: ') + f.text : g.length ? L(`${g.length} active`, `${N(g.length)} نشطة`) : L('Set what matters, and the steps to it', 'حدّد ما يهمّك وخطواته'); }, go: () => window.JundGoals?.open(), screen: 'goals' },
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
      { k: 'quran', ic: 'quran', t: () => L('The Mushaf', 'المصحف'), s: () => { const l = window.JundQuran?.lastText?.(); return l ? L('Continue: ', 'أكمل: ') + l : L('The Arabic alone, page by page', 'العربية وحدها، صفحة صفحة'); }, go: () => window.JundQuran?.open(null, null, 'mushaf'), screen: 'quran', on: () => window.JundQuran?.mode?.() === 'mushaf' },
      { k: 'meanings', ic: 'meanings', t: () => L('Quran with meanings', 'القرآن مع المعاني'), s: () => L('Translation in 19 languages, or al-Muyassar', 'ترجمة بـ١٩ لغة، أو التفسير الميسّر'), go: () => window.JundQuran?.open(null, null, window.JundQuran?.mode?.() === 'tafsir' ? 'tafsir' : 'tr'), screen: 'quran', on: () => window.JundQuran?.mode?.() !== 'mushaf' },
      { k: 'daily', ic: 'sun', t: () => L('Word of the day', 'كلمة اليوم'), s: () => L('A verse or a word of the salaf, in your language', 'آية أو كلمة من السلف، بلغتك'), go: () => window.JundDaily?.open() },
      { k: 'adhkar', ic: 'beads', t: () => L('Adhkar', 'الأذكار'), s: () => L('Morning, evening, travel, sleep and all of Hisn al-Muslim', 'الصباح والمساء والسفر والنوم وحصن المسلم كله'), go: () => window.JundAdhkar?.open(), screen: 'adhkar' },
      { k: 'tasbeeh', ic: 'tasbeeh', t: () => L('Tasbeeh', 'المسبحة'), s: () => { const n = (store.get('tasbeeh', {}) || {})[today()] || 0; return n ? L(`${n} today`, `${N(n)} اليوم`) : L('Tap anywhere to count', 'اضغط في أي مكان لتعدّ'); }, go: () => window.JundAdhkar?.tasbeeh() },
      { k: 'qibla', ic: 'qibla', t: () => L('Qibla', 'القبلة'), s: () => L('A compass to the Kaaba', 'بوصلة إلى الكعبة'), go: () => window.JundQibla?.open() },
      { k: 'pin', ic: 'pin', t: () => L('Prayer times & alerts', 'أوقات الصلاة والتنبيه'), s: () => $('#prayer-place')?.selectedOptions?.[0]?.textContent || L('Choose your city', 'اختر مدينتك'), go: () => { J.show('settings'); setTimeout(() => { const c = $('#prayer-place')?.closest('details,.card'); if (c) { if (c.tagName === 'DETAILS') c.open = true; c.scrollIntoView({ block: 'start', behavior: 'smooth' }); } }, 120); } },
    ] },
  tools: { ic: 'tools', t: () => L('My tools', 'أدواتي'), sub: () => L('Studio, recordings, the alarm and your chats.', 'الاستوديو والتسجيلات والمنبّه ومحادثاتك.'), now: () => '',
    parts: [
      { k: 'mic', ic: 'mic', t: () => L('Recordings & meetings', 'التسجيلات والاجتماعات'), s: () => L('Every recording, its notes and minutes', 'كل تسجيل وملاحظاته ومحضره'), go: () => J.show('recordings'), screen: 'recordings' },
      { k: 'studio', ic: 'studio', t: () => L('Studio', 'الاستوديو'), s: () => L('Text on photos and videos, subtitles', 'نص على الصور والفيديو، وترجمة مكتوبة'), go: () => J.show('studio'), screen: 'studio' },
      { k: 'alarm', ic: 'alarm', t: () => L('Alarm', 'المنبّه'), s: () => { const n = (window.JundAlarm?.all?.() || []).filter(a => a.on !== false).length; return n ? L(`${n} on`, `${N(n)} مفعّل`) : L('Rings even when the app is closed', 'يرن حتى والتطبيق مغلق'); }, go: () => window.JundAlarm?.open() },
      { k: 'lock', ic: 'lock', t: () => L('Focus lock', 'قفل التركيز'), s: () => L('Stay in Mustatar, phone silent', 'ابقَ في مستطر والهاتف صامت'), go: () => window.JundLock?.open() },
      { k: 'chat', ic: 'chat', t: () => L('Assistant chats', 'محادثات المساعد'), s: () => { const n = window.JundAssistant?.chats?.().length || 0; return n ? L(`${n} chats`, `${N(n)} محادثة`) : L('Your conversations with Mustatar', 'محادثاتك مع مستطر'); }, go: () => window.JundDrawer?.open() },
      { k: 'bring', ic: 'bring', t: () => L('Bring your work', 'انقل أعمالك'), s: () => L('From Google Keep, Drive, Evernote, Notion…', 'من Google Keep وDrive وEvernote وNotion…'), go: () => window.JundImport?.open() },
    ] },
};
const hubOfScreen = name => { for (const [h, v] of Object.entries(HUBS)) if (v.parts.some(p => p.screen === name)) return h; return null; };

function screen() {
  let s = $('#screen-hub');
  if (!s) { s = document.createElement('section'); s.className = 'screen'; s.id = 'screen-hub'; s.hidden = true; s.setAttribute('data-noi18n', ''); $('#screen-me').after(s); }
  return s;
}
let cur = 'plan';
function paint() {
  const s = screen(), h = HUBS[cur]; if (!h) return;
  s.dir = A() ? 'rtl' : 'ltr';
  const now = h.now();
  s.innerHTML = `<button type="button" class="link hub-back" id="hub-back">${A() ? '›' : '‹'} ${L('Me', 'أنا')}</button>
    <h1 class="screen-title">${h.t()}</h1><p class="muted hub-sub">${h.sub()}</p>
    ${now ? `<div class="hub-now"><span class="hub-dot"></span>${esc(now)}</div>` : ''}
    <div class="hub-list">${h.parts.map(p => { const b = p.badge?.() || 0; return `<button type="button" class="hub-row" data-k="${p.k}"><span class="hub-ic">${svg(IC[p.ic])}</span>
      <span class="hub-tx"><b>${p.t()}</b><small dir="auto">${esc(p.s() || '')}</small></span>${b ? `<span class="hub-badge">${N(b > 9 ? '9+' : b)}</span>` : ''}<span class="hub-chev">${svg(IC.chev, 18)}</span></button>`; }).join('')}</div>`;
  $('#hub-back', s).onclick = () => J.show('me');
  $$('.hub-row', s).forEach(b => b.onclick = () => h.parts.find(p => p.k === b.dataset.k)?.go());
}
function open(name = 'plan') { cur = HUBS[name] ? name : 'plan'; screen(); J.show('hub'); paint(); scrollTo(0, 0); }

// on top of each part's own page: a strip with the other parts of the same place, and the way back to it
function strip() {
  $$('.hub-strip').forEach(x => x.remove());
  const name = document.body.dataset.screen, h = hubOfScreen(name); if (!h) return;
  const sc = $('#screen-' + name); if (!sc || sc.hidden) return;
  const hub = HUBS[h], el = document.createElement('nav'); el.className = 'hub-strip'; el.setAttribute('data-noi18n', ''); el.dir = A() ? 'rtl' : 'ltr';
  el.innerHTML = `<button type="button" class="hub-home" data-hub="${h}">${svg(IC[hub.ic], 16)} ${hub.t()}</button>${hub.parts.map(p => `<button type="button" class="${p.screen === name && (!p.on || p.on()) ? 'on' : ''}" data-k="${p.k}">${p.t()}</button>`).join('')}`;
  sc.before(el);   // outside the page, so it stays when the page repaints itself
  $('.hub-home', el).onclick = () => open(h);
  $$('[data-k]', el).forEach(b => b.onclick = () => hub.parts.find(p => p.k === b.dataset.k)?.go());
  el.querySelector('.on')?.scrollIntoView?.({ inline: 'center', block: 'nearest' });
}
addEventListener('mustatar-screen', () => { setTimeout(strip, 0); if (!$('#screen-hub')?.hidden) paint(); });
window.JundHub = { open, HUBS, paint, strip, svg, IC };
})();
