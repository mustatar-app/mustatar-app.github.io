/* Mustatar — the main navigation: the bottom bar (Today · Notes · ＋ · Calendar · Me), the ＋ sheet
   (capture something, or plan something) and the Me screen (you, your growth tools, your workspace, settings). */
(() => {
'use strict';
const J = window.JN; if (!J) return;
const { store, esc } = J;
const AR = window.ZadLang === 'ar';
const L = (en, ar) => AR ? ar : en;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const IC = {
  islam: '<path d="M4 20V11l8-6 8 6v9z"/><path d="M12 5V2.5"/><path d="M9.5 20v-4a2.5 2.5 0 0 1 5 0v4"/>',
  adhkar: '<path d="M12 3v2M7 6l1 1.7M17 6l-1 1.7"/><circle cx="12" cy="14" r="6"/><circle cx="12" cy="14" r="1.5"/>',
  goal: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/>',
  rec: '<circle cx="12" cy="12" r="4" fill="#E5484D" stroke="none"/><circle cx="12" cy="12" r="8"/>',
  up: '<path d="M12 15V4m0 0 4 4m-4-4-4 4M5 15v3a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3"/>',
  scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  list: '<path d="M4 6.5l1.5 1.5L8 5.5M4 13l1.5 1.5L8 12M11.5 7H20M11.5 13.5H20M11.5 19H20M4.5 19H7"/>',
  voice: '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3"/>',
  yt: '<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5zM10.5 9.5v5l4-2.5z"/>',
  paste: '<path d="M9 4h6v3H9zM7 5.5H5.5V20h13V5.5H17M8.5 11h7M8.5 15h5"/>',
  task: '<path d="M5 12.5l4 4 10-10"/>',
  habit: '<path d="M12 21a8 8 0 1 1 8-8M12 8v5l3 2"/>',
  focus: '<path d="M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2.5 1.5M10 3h4"/>',
  review: '<path d="M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  studio: '<path d="M4 7V5h16v2M12 5v14M9 19h6"/>',
  checkin: '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3"/><path d="M16.5 20.5l1.5 1.5 3-3"/>',
  alarm: '<circle cx="12" cy="13" r="7"/><path d="M12 10v3l2 1.5M5 4L2.5 6.5M19 4l2.5 2.5"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  mic: '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3"/>',
  left: '<path d="M12 21a9 9 0 1 0 0-18v9z"/>',
  bell: '<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20.5a2.2 2.2 0 0 0 4 0"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  tools: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>',
  pin: '<path d="M12 21s-6-5.5-6-11a6 6 0 1 1 12 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  shield: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/>',
  save: '<path d="M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6"/>',
  send: '<path d="M4 12l16-8-6 16-2-7z"/>',
  study: '<path d="M3 8l9-4 9 4-9 4zM7 10v5c3 2 7 2 10 0v-5"/>',
  field: '<path d="M4 20V9l8-5 8 5v11M9 20v-6h6v6"/>',
  words: '<path d="M4 7V5h16v2M12 5v14M9 19h6"/><path d="M17 13l3 3-3 3"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/>',
  count: '<path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9"/>',
  note: '<path d="M5 4h10l4 4v12H5z"/><path d="M15 4v4h4M8 12h8M8 16h5"/>',
  bring: '<path d="M12 4v11m0 0-4-4m4 4 4-4M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
};
const svg = k => `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${IC[k]}</svg>`;
const chev = `<span class="mx-chev" aria-hidden="true">›</span>`;   // the browser turns it round in Arabic by itself
const row = (k, t, sub, extra = '') => `<button type="button" class="mx-row" data-k="${k}"><span class="mx-ic">${svg(IC[k] ? k : 'tools')}</span><span class="mx-t"><b>${t}</b>${sub ? `<small>${sub}</small>` : ''}</span>${extra ? `<span class="mx-x">${extra}</span>` : ''}${chev}</button>`;

/* ---------- the ＋ sheet: the same on every tab; only the group that comes first follows the tab ---------- */
const big = (k, t) => `<button type="button" class="px-big" data-k="${k}"><span class="px-bi">${svg(k)}</span><b>${t}</b></button>`;
let sheet, showing = 0;
function buildSheet() {
  sheet = document.createElement('div');
  sheet.className = 'px'; sheet.hidden = true; sheet.setAttribute('data-noi18n', ''); sheet.dir = AR ? 'rtl' : 'ltr';
  sheet.innerHTML = `<div class="px-panel" role="dialog" aria-modal="true" aria-label="${L('Add', 'إضافة')}">
    <div class="px-grip"></div>
    <button type="button" class="px-chatrow" data-k="attach">${svg('up')}<span><b>${L('Add files or photos to this chat', 'أضف ملفات أو صورًا إلى هذه المحادثة')}</b><small>${L('Then say what to do: notes, minutes, a summary, a question…', 'ثم قل ما تريد: ملاحظات، محضر، ملخص، سؤال…')}</small></span></button>
    <div class="px-g" data-g="make"><b class="px-h">${L('Turn into notes', 'حوّلها إلى ملاحظات')}</b>
    <div class="px-bigs">${big('rec', L('Record', 'سجّل'))}${big('up', L('File', 'ملف'))}${big('scan', L('Photo', 'صوّر'))}${big('link', L('Link or text', 'رابط أو نص'))}</div></div>
    <div class="px-g" data-g="write"><b class="px-h">${L('Write it yourself', 'اكتبها بنفسك')}</b>
    <div class="px-bigs">${big('note', L('Note', 'ملاحظة'))}${big('list', L('Checklist', 'قائمة'))}${big('voice', L('Voice note', 'ملاحظة صوتية'))}${big('task', L('Task', 'مهمة'))}</div></div>
    <details class="px-more"><summary>${L('More', 'المزيد')}</summary>
    <div class="mx-group">
      ${row('habit', L('Habit', 'عادة'), '')}
      ${row('alarm', L('Alarm', 'منبّه'), L('Rings even when the app is closed', 'يرن حتى والتطبيق مغلق'))}
      ${row('timer', L('Timer or stopwatch', 'مؤقت أو ساعة إيقاف'), '')}
      ${row('count', L('Countdown', 'عدّ تنازلي'), L('Ramadan, Eid, exams, your own dates', 'رمضان والعيد والاختبارات ومناسباتك'))}
      ${row('focus', L('Focus session', 'جلسة تركيز'), '')}
      ${row('lock', L('Focus lock', 'قفل التركيز'), L('Stay in Mustatar, phone silent', 'ابقَ في مستطر والهاتف صامت'))}
      ${row('studio', L('Post or story', 'منشور أو ستوري'), L('Studio: text on photos and videos', 'الاستوديو: نص على الصور والفيديو'))}
    </div></details>
    <input type="file" id="px-file" accept=".txt,.md,.docx,.html,.pdf,text/plain,application/pdf,audio/*,video/*,image/*,.m4a,.mp3,.aac,.wav,.ogg,.opus,.flac,.mp4,.mov,.3gp,.webm" multiple hidden>
    <input type="file" id="px-scan" accept="image/*" capture="environment" multiple hidden>
  </div>`;
  document.body.appendChild(sheet);
  sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });
  const go = (k, fn) => { $(`[data-k="${k}"]`, sheet).onclick = () => { closeSheet(); fn(); }; };
  go('rec', () => window.JundFeatures?.record());
  go('note', () => window.JundKeep?.newNote());
  // the file pickers must open in the same tap, so these do not wait for the sheet to close
  $('[data-k="attach"]', sheet).onclick = () => { closeSheet(); window.JundAttach?.chatPick?.(); };
  const picked = e => { const f = [...e.target.files]; e.target.value = ''; closeSheet(); if (f.length && J.filesOk(f)) window.JundWork?.files(f); };
  $('[data-k="up"]', sheet).onclick = () => { $('#px-file', sheet).click(); };
  $('[data-k="scan"]', sheet).onclick = () => { $('#px-scan', sheet).click(); };
  $('#px-file', sheet).onchange = $('#px-scan', sheet).onchange = picked;
  go('link', () => window.JundWork?.panel());
  go('list', () => window.JundKeep?.newNote({ list: true }));
  go('voice', () => window.JundKeep?.newNote({ voice: true }));
  go('studio', () => J.show('studio'));
  go('task', () => { const b = $('#ev-add'); if (b && !$('#screen-calendar').hidden) b.click(); else window.JundCal?.open(); });   // on the calendar: for the day that is open
  go('habit', () => window.JundFeatures?.addHabit());
  go('focus', () => window.JundFeatures?.openFocus());
  go('timer', () => window.JundCount?.open('timer'));
  go('alarm', () => window.JundAlarm?.open());
  go('lock', () => window.JundLock?.open());
  go('count', () => window.JundCount?.open('add'));
  // swipe the sheet down to close it
  let y0 = null;
  $('.px-panel', sheet).addEventListener('touchstart', e => { y0 = e.touches[0].clientY; }, { passive: true });
  $('.px-panel', sheet).addEventListener('touchend', e => { if (y0 !== null && e.changedTouches[0].clientY - y0 > 70) closeSheet(); y0 = null; }, { passive: true });
}
function openSheet(opts = {}) { if (!sheet) buildSheet(); sheet.classList.toggle('px-chat', !!opts.chat); sheet.dataset.first = opts.first || 'make'; sheet.hidden = false; cancelAnimationFrame(showing); showing = requestAnimationFrame(() => sheet.classList.add('in')); document.body.classList.add('vx-open'); }
function closeSheet() { if (!sheet) return; cancelAnimationFrame(showing); sheet.classList.remove('in'); document.body.classList.remove('vx-open'); setTimeout(() => { if (!sheet.classList.contains('in')) sheet.hidden = true; }, 200); }   // opened again meanwhile: stays open

/* ---------- the Me screen ---------- */
function me() {
  const sc = $('#screen-me'); if (!sc) return;
  sc.dir = AR ? 'rtl' : 'ltr';
  const u = store.get('mstUser', null), inn = !!store.get('mstToken', '') && u;
  const prof = J.me() || {};
  const name = (inn && u.name) || prof.name || L('You', 'أنت');
  const tools = store.get('tools', null) || {};
  const nTools = Object.values(tools).filter(Boolean).length;
  const place = $('#prayer-place')?.selectedOptions?.[0]?.textContent || '';
  const theme = $('#theme')?.selectedOptions?.[0]?.textContent || '';
  const habits = (store.get('habits', []) || []).length;
  const chats = window.JundAssistant?.chats?.().length || 0;
  sc.innerHTML = `
    <div class="me-head"><span class="me-av">${esc(String(name).trim().charAt(0).toUpperCase() || '·')}</span>
      <span class="me-who"><b dir="auto">${esc(name)}</b><small>${inn ? esc(u.email || L('Signed in', 'مسجّل الدخول')) + ' · ' + L('synced', 'متزامن') : L('Not signed in — your notes are on this phone only', 'لم تسجّل الدخول — ملاحظاتك على هذا الهاتف فقط')}</small></span>
      ${inn ? '' : `<button type="button" class="primary small" id="me-signin">${L('Sign in', 'تسجيل الدخول')}</button>`}</div>
    ${window.JundUpdate?.ready() ? `<button type="button" class="me-upd" id="me-upd"><span class="me-upd-dot"></span><span>${L('A new version is ready', 'نسخة جديدة جاهزة')}</span><b>${L('Restart', 'إعادة التشغيل')}</b></button>` : ''}
    <div id="me-plan"></div>
    <div class="me-hubs">${window.JundHub ? `<button type="button" class="me-hub" data-k="studio"><span class="me-hub-ic">${window.JundHub.svg(window.JundHub.IC.studio, 24)}</span><span class="me-hub-tx"><b>${L('Studio', 'الاستوديو')}</b><small>${L('Posts and stories: text on your photos and videos', 'منشورات وستوري: نص على صورك ومقاطعك')}</small></span><span class="me-hub-chev">${window.JundHub.svg(window.JundHub.IC.chev, 18)}</span></button>` : ''}${(document.body.classList.contains('no-worship-tab') ? ['worship', 'tools'] : ['tools']).map(h => { const H = window.JundHub?.HUBS?.[h]; if (!H) return ''; const now = H.now(); return `<button type="button" class="me-hub" data-hub="${h}"><span class="me-hub-ic">${window.JundHub.svg(window.JundHub.IC[H.ic], 24)}</span><span class="me-hub-tx"><b>${H.t()}</b><small dir="auto">${esc(now || H.sub())}</small></span><span class="me-hub-chev">${window.JundHub.svg(window.JundHub.IC.chev, 18)}</span></button>`; }).join('')}
      ${window.JundHub && document.body.classList.contains('no-worship-tab') ? `<button type="button" class="me-hub me-islam" id="me-islam"><span class="me-hub-ic">${window.JundHub.svg(window.JundHub.IC.islam, 24)}</span><span class="me-hub-tx"><b>${L('Discover Islam', 'تعرّف على الإسلام')}</b><small>${L('Short answers from trusted sources, in your language', 'إجابات قصيرة من مصادر موثوقة، بلغتك')}</small></span><span class="me-hub-chev">${window.JundHub.svg(window.JundHub.IC.chev, 18)}</span></button>` : ''}</div>
    <div class="mx-h">${L('Settings', 'الإعدادات')}</div>
    <div class="mx-group">
      ${row('user', L('Profile and languages', 'الملف الشخصي واللغات'), '')}
      ${row('field', L('Your field', 'مجالك'), L('Notes written the way your field needs', 'ملاحظات بالطريقة التي يحتاجها مجالك'), esc(fieldName()))}
      ${row('words', L('My words', 'كلماتي'), L('Names and terms the app should hear and spell right', 'أسماء ومصطلحات يسمعها التطبيق ويكتبها صحيحة'), (store.get('myWords', '') || '').split(/[,،\n]/).filter(w => w.trim()).length || '')}
      ${row('tools', L('Tools', 'الأدوات'), '', nTools ? L(nTools + ' on', nTools + ' مفعّلة') : '')}
      ${row('sun', L('Appearance and text size', 'المظهر وحجم النص'), '', esc(theme))}
      ${row('shield', L('Account and privacy', 'الحساب والخصوصية'), '')}
      ${row('save', L('Saving and backup', 'الحفظ والنسخ الاحتياطي'), '')}
      ${row('send', L('Send feedback', 'أرسل ملاحظة'), '')}
      ${row('review', L('Welcome tour', 'جولة الترحيب'), L('See the opening screen and first questions again', 'شاشة البداية والأسئلة الأولى من جديد'), '').replace('data-k="review"', 'data-k="tour"')}
    </div>
    <button type="button" class="link me-all" id="me-all">${L('All settings', 'كل الإعدادات')}</button>`;
  const on = (k, fn) => { const b = $(`[data-k="${k}"]`, sc); if (b) b.onclick = fn; };
  $$('[data-hub]', sc).forEach(b => b.onclick = () => window.JundHub?.open(b.dataset.hub));
  const isl = $('#me-islam', sc); if (isl) isl.onclick = () => window.JundIslam?.open();
  on('habit', () => J.show('habits'));
  on('goal', () => window.JundGoals?.open());
  on('adhkar', () => window.JundAdhkar?.open());
  on('islam', () => window.JundIslam?.open());
  on('checkin', () => window.JundCheckin?.open());
  on('alarm', () => window.JundAlarm?.open());
  on('lock', () => window.JundLock?.open());
  on('review', () => { J.show('calendar'); setTimeout(() => $('#week-review')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 80); });
  on('focus', () => window.JundFeatures?.openFocus());
  on('count', () => window.JundCount?.open(window.JundCount.timers().length ? 'timer' : 'list'));
  on('brief', () => pickBrief());
  on('study', () => window.JundStudy?.planner?.());
  on('chat', () => window.JundDrawer?.open());
  on('mic', () => J.show('recordings'));
  on('left', () => J.show('pending'));
  on('bell', () => J.show('inbox'));
  on('studio', () => J.show('studio'));
  on('bring', () => window.JundImport?.open());
  const card = sel => () => { J.show('settings'); setTimeout(() => { const c = typeof sel === 'function' ? sel() : $(sel); if (!c) return; c.scrollIntoView({ block: 'start', behavior: 'smooth' }); c.classList.add('flash'); setTimeout(() => c.classList.remove('flash'), 1600); }, 80); };
  const cardOf = sel => () => $(sel)?.closest('.card');
  const cardTitled = t => () => $$('#screen-settings .card').find(c => (c.querySelector('.card-h')?.textContent || '').trim().startsWith(t));
  on('user', card('#about-card'));
  on('field', pickField);
  on('words', editWords);
  on('tools', card('#tools-card'));
  on('pin', card(cardOf('#prayer-place')));
  on('sun', card(cardOf('#theme')));
  on('shield', card('#acct-card'));
  on('save', card(cardTitled('Saving and backup')));
  on('send', card('#fb-card'));
  on('tour', () => window.JundWelcome?.start(true));
  $('#me-all', sc).onclick = () => J.show('settings');
  const up = $('#me-upd', sc); if (up) up.onclick = () => window.JundUpdate.apply();
  const si = $('#me-signin', sc); if (si) si.onclick = card('#acct-card');
  window.JundRecs?.summary().then(s => { const e = $('#me-recs', sc); if (e && s.left.length) e.textContent = s.left.length; }).catch(() => {});
  window.JundPending?.count().then(n => { const e = $('#me-left', sc); if (e && n) e.textContent = n; }).catch(() => {});
  window.JundPlan?.card?.($('#me-plan', sc));
}

/* ---------- a back arrow on screens that are not one of the tabs ---------- */
(() => {
  const bar = $('.topbar'); if (!bar || $('#top-back')) return;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'icon-btn top-back'; b.id = 'top-back';
  b.setAttribute('aria-label', L('Back', 'رجوع'));
  b.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="${AR ? 'M9 5l7 7-7 7' : 'M15 5l-7 7 7 7'}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  b.onclick = () => window.JundBack?.();
  bar.prepend(b);
})();

/* ---------- your field: the notes are written the way the field needs (the instructions are in app.js FIELDS) ---------- */
const FIELD_NAMES = {
  general: [L('General', 'عام'), L('Clear notes for any subject', 'ملاحظات واضحة لأي موضوع')],
  business: [L('Business and meetings', 'الأعمال والاجتماعات'), L('Decisions, who does what, deadlines, numbers', 'القرارات، ومن يفعل ماذا، والمواعيد، والأرقام')],
  medicine: [L('Medicine and health', 'الطب والصحة'), L('Drugs and doses exactly, signs, tables, mnemonics', 'الأدوية والجرعات بدقة، والعلامات، والجداول، وطرق الحفظ')],
  engineering: [L('Engineering and computing', 'الهندسة والحاسب'), L('Formulas, units, steps, code kept exactly', 'المعادلات والوحدات والخطوات والكود كما هو')],
  law: [L('Law', 'القانون'), L('Articles and numbers, cases, definitions, exceptions', 'المواد وأرقامها، والقضايا، والتعريفات، والاستثناءات')],
  teaching: [L('Teaching', 'التدريس'), L('Aims, activities, homework, questions to ask', 'الأهداف، والأنشطة، والواجبات، وأسئلة للطلاب')],
  islamic: [L('Islamic studies', 'العلوم الشرعية'), L('Verses and hadith with sources, rulings with evidence', 'الآيات والأحاديث بمصادرها، والأحكام بأدلتها')],
};
function fieldName() { return (FIELD_NAMES[store.get('field', 'general')] || FIELD_NAMES.general)[0]; }
function dlg(id, html) {
  let d = document.getElementById(id);
  if (!d) { d = document.createElement('dialog'); d.id = id; d.className = 'mx-dlg'; d.setAttribute('data-noi18n', ''); document.body.appendChild(d); }
  d.dir = AR ? 'rtl' : 'ltr'; d.innerHTML = html; d.showModal();
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
  return d;
}
// the short brief before lessons and meetings: when it comes
function pickBrief() {
  const now = Number(store.get('briefLead', 60));
  const opts = [[0, L('Off', 'متوقف'), ''], [30, L('30 minutes before', 'قبل ٣٠ دقيقة'), ''], [60, L('1 hour before', 'قبل ساعة'), L('Recommended', 'مقترح')], [120, L('2 hours before', 'قبل ساعتين'), '']];
  const d = dlg('brief-dlg', `<b class="mx-dlg-h">${L('Brief before lessons and meetings', 'موجز قبل الدروس والاجتماعات')}</b>
    <p class="muted fine">${L('Before each class, meeting or exam in your calendar: a quick review of the last lesson, or what was decided and what is still left from the last meeting. It rings even with the app closed.', 'قبل كل درس أو اجتماع أو اختبار في تقويمك: مراجعة سريعة للدرس السابق، أو ما قُرّر وما بقي من الاجتماع السابق. يصلك حتى والتطبيق مغلق.')}</p>
    <div class="mx-group">${opts.map(([m, a, b]) => `<button type="button" class="mx-row" data-m="${m}"><span class="mx-t"><b>${a}</b>${b ? `<small>${b}</small>` : ''}</span><span class="mx-x">${m === now ? '✓' : ''}</span></button>`).join('')}</div>
    <div class="row-gap" style="justify-content:flex-end;margin-top:12px"><button type="button" class="ghost" data-x>${L('Close', 'إغلاق')}</button></div>`);
  d.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { store.set('briefLead', Number(b.dataset.m)); d.close(); me(); window.JundBrief?.prepare(); window.JundCal?.pushSync?.(); });
  d.querySelector('[data-x]').onclick = () => d.close();
}
function pickField() {
  const now = store.get('field', 'general');
  const d = dlg('field-dlg', `<b class="mx-dlg-h">${L('Your field', 'مجالك')}</b>
    <p class="muted fine">${L('Mustatar writes your notes the way this field needs. You can change it any time.', 'يكتب مستطر ملاحظاتك بالطريقة التي يحتاجها هذا المجال، وتستطيع تغييره متى شئت.')}</p>
    <div class="mx-group">${Object.entries(FIELD_NAMES).map(([k, v]) => `<button type="button" class="mx-row" data-f="${k}"><span class="mx-t"><b>${v[0]}</b><small>${v[1]}</small></span><span class="mx-x">${k === now ? '✓' : ''}</span></button>`).join('')}</div>
    <div class="row-gap" style="justify-content:flex-end;margin-top:12px"><button type="button" class="ghost" data-x>${L('Close', 'إغلاق')}</button></div>`);
  d.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { store.set('field', b.dataset.f); d.close(); me(); window.JundCal?.toast?.(L('✓ Your next notes follow this field', '✓ ملاحظاتك القادمة تتبع هذا المجال')); });
  d.querySelector('[data-x]').onclick = () => d.close();
}
function editWords() {
  const d = dlg('words-dlg', `<b class="mx-dlg-h">${L('My words', 'كلماتي')}</b>
    <p class="muted fine">${L('Names, places and terms you use often (your teacher, your company, special terms). Mustatar listens for them in recordings and spells them exactly like this. One per line or separated by commas.', 'الأسماء والأماكن والمصطلحات التي تتكرر عندك (اسم شيخك، شركتك، مصطلحات خاصة). يسمعها مستطر في التسجيلات ويكتبها كما كتبتها هنا. كل كلمة في سطر أو بينها فواصل.')}</p>
    <textarea id="words-t" rows="7" dir="auto" placeholder="${L('e.g. Ibn Uthaymeen, Kulliyat al-Haram, ROI, Q3 report', 'مثال: ابن عثيمين، كلية الحرم، العائد على الاستثمار')}">${esc(store.get('myWords', ''))}</textarea>
    <div class="row-gap" style="justify-content:flex-end;margin-top:12px"><button type="button" class="ghost" data-x>${L('Cancel', 'إلغاء')}</button><button type="button" class="primary" data-s>${L('Save', 'حفظ')}</button></div>`);
  d.querySelector('[data-x]').onclick = () => d.close();
  d.querySelector('[data-s]').onclick = () => { store.set('myWords', d.querySelector('#words-t').value.trim().slice(0, 2000)); d.close(); me(); window.JundCal?.toast?.(L('✓ Saved', '✓ حُفظ')); };
}

/* ---------- wiring ---------- */
// the bottom tabs: Today · Notes · Plan · Worship · Me. The Worship tab is chosen once (from the welcome answers, or the
// interface language for people who were here before) and kept; only the switch in Tools changes it afterwards.
const TAB_NAMES = { today: ['Today', 'اليوم'], notes: ['Notes', 'ملاحظات'], plan: ['Plan', 'خطتي'], worship: ['Worship', 'عبادتي'], me: ['Me', 'أنا'] };
$$('.tabbar [data-tl]').forEach(s => { const n = TAB_NAMES[s.dataset.tl]; if (n) s.textContent = L(n[0], n[1]); });
function worshipTab() {
  let v = store.get('tabWorship', null);
  if (v === null) { const i = (J.me?.() || {}).interests || []; v = AR || i.includes('quran') || i.includes('islam'); if (store.get('welcomed', false)) store.set('tabWorship', v); }   // new people: decided at the end of the welcome
  return !!v;
}
function applyTabs() { document.body.classList.toggle('no-worship-tab', !worshipTab()); }
applyTabs();
window.addEventListener('mustatar-tabs', applyTabs);
// the Today screen: the ＋ button replaces the four quick buttons above the message box
document.body.classList.add('nav2');
// the floating menu shrinks a little while you scroll down, and comes back when you scroll up (Calm look)
{ let y0 = scrollY; addEventListener('scroll', () => { const t = document.querySelector('.tabbar'); if (!t) return; const y = scrollY; document.body.classList.toggle('scrolled', y > 8); document.body.classList.toggle('scrolled-far', y > 200); if (Math.abs(y - y0) > 6) { t.classList.toggle('small', y > y0 && y > 80); y0 = y; } }, { passive: true }); }
// the round ＋ on Notes and Plan (on Today it is inside the message box). Held down, it starts recording at once
{ const p = document.createElement('button'); p.type = 'button'; p.id = 'one-plus'; p.className = 'one-plus'; p.setAttribute('data-noi18n', ''); p.setAttribute('aria-label', L('Add. Hold to record', 'أضف. اضغط مطولًا للتسجيل'));
  p.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  let t = 0, held = false; const end = () => clearTimeout(t);
  p.onpointerdown = () => { held = false; clearTimeout(t); t = setTimeout(() => { held = true; try { navigator.vibrate?.(20); } catch {} window.JundFeatures?.record(); }, 550); };
  p.onpointerup = p.onpointercancel = p.onpointerleave = end; p.oncontextmenu = e => e.preventDefault();
  p.onclick = () => { end(); if (held) { held = false; return; } openSheet({ first: 'write' }); };
  document.body.appendChild(p); }
window.JundNav = { me, openSheet, closeSheet, pickField, editWords, worshipTab, applyTabs };
})();
