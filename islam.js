/* Mustatar — "Discover Islam": a small corner with short answers from the Quran and authentic Sunnah, in Arabic or
   English, an "Ask" box (the assistant answers only from sources and never gives personal fatwas), and useful links. */
(() => {
'use strict';
const J = window.JN; if (!J) return;
const { esc, store } = J;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
let lang = store.get('islamLang', null) || (window.ZadLang === 'ar' ? 'ar' : 'en');
const A = () => lang === 'ar', L = (en, ar) => A() ? ar : en;
// ﷺ gets its own font, so the words around it keep theirs
const E = t => esc(t).replace(/ﷺ/g, '<span class="saw">ﷺ</span>');

// each topic: a one-line answer, then the evidence with its reference, then where to read more
const ico = (k, n = 24) => window.JundHub?.IC?.[k] ? window.JundHub.svg(window.JundHub.IC[k], n) : '';
const TOPICS = [
  { id: 'what', ic: 'one', ar: { t: 'ما الإسلام؟', one: 'الإسلام هو الاستسلام لله وحده: أن تعبده وحده لا شريك له، وتتبع رسوله محمدًا ﷺ.', ev: [['﴿إِنَّ الدِّينَ عِندَ اللَّهِ الْإِسْلَامُ﴾', 'سورة آل عمران: ١٩']] },
    en: { t: 'What is Islam?', one: 'Islam means submitting to the One God: worshipping Him alone, with no partner, and following His Messenger Muhammad ﷺ.', ev: [['“Indeed, the religion in the sight of Allah is Islam.”', 'Quran, Al Imran 3:19 (meaning)']] } },
  { id: 'allah', ic: 'light', ar: { t: 'الله سبحانه', one: 'الله واحد أحد، خالق كل شيء، لا شريك له ولا مثيل.', ev: [['﴿قُلْ هُوَ اللَّهُ أَحَدٌ ۝ اللَّهُ الصَّمَدُ ۝ لَمْ يَلِدْ وَلَمْ يُولَدْ ۝ وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ﴾', 'سورة الإخلاص']] },
    en: { t: 'Who is Allah?', one: 'Allah is the One God, the Creator of everything, with no partner and nothing like Him.', ev: [['“Say: He is Allah, the One. Allah, the Eternal Refuge. He neither begets nor is born, and there is none comparable to Him.”', 'Quran, Al-Ikhlas 112 (meaning)']] } },
  { id: 'prophet', ic: 'heart', ar: { t: 'النبي محمد ﷺ', one: 'محمد بن عبد الله ﷺ خاتم الأنبياء، أرسله الله رحمةً للناس كلهم.', ev: [['﴿وَمَا أَرْسَلْنَاكَ إِلَّا رَحْمَةً لِّلْعَالَمِينَ﴾', 'سورة الأنبياء: ١٠٧'], ['﴿مَّا كَانَ مُحَمَّدٌ أَبَا أَحَدٍ مِّن رِّجَالِكُمْ وَلَٰكِن رَّسُولَ اللَّهِ وَخَاتَمَ النَّبِيِّينَ﴾', 'سورة الأحزاب: ٤٠']] },
    en: { t: 'Prophet Muhammad ﷺ', one: 'Muhammad son of Abdullah ﷺ is the last of the prophets, sent by Allah as a mercy to all people.', ev: [['“And We have not sent you except as a mercy to the worlds.”', 'Quran, Al-Anbiya 21:107 (meaning)'], ['“He is the Messenger of Allah and the seal of the prophets.”', 'Quran, Al-Ahzab 33:40 (meaning)']] } },
  { id: 'quran', ic: 'quran', ar: { t: 'القرآن الكريم', one: 'القرآن كلام الله، أنزله على محمد ﷺ هدايةً للناس، وتكفّل الله بحفظه.', ev: [['﴿ذَٰلِكَ الْكِتَابُ لَا رَيْبَ فِيهِ هُدًى لِّلْمُتَّقِينَ﴾', 'سورة البقرة: ٢'], ['﴿إِنَّا نَحْنُ نَزَّلْنَا الذِّكْرَ وَإِنَّا لَهُ لَحَافِظُونَ﴾', 'سورة الحجر: ٩']] },
    en: { t: 'The Quran', one: 'The Quran is the word of Allah, revealed to Muhammad ﷺ as guidance for people, and Allah has promised to preserve it.', ev: [['“This is the Book about which there is no doubt, a guidance for those conscious of Allah.”', 'Quran, Al-Baqarah 2:2 (meaning)'], ['“Indeed, it is We who sent down the Reminder, and indeed, We will be its guardian.”', 'Quran, Al-Hijr 15:9 (meaning)']] } },
  { id: 'pillars', ic: 'five', ar: { t: 'أركان الإسلام والإيمان', one: 'أركان الإسلام خمسة، وأركان الإيمان ستة، كما بيّنها النبي ﷺ.', ev: [['«بُنِيَ الإسلامُ على خمسٍ: شهادةِ أن لا إله إلا الله وأنَّ محمدًا رسولُ الله، وإقامِ الصلاة، وإيتاءِ الزكاة، والحجِّ، وصومِ رمضان»', 'متفق عليه: البخاري (٨) ومسلم (١٦)'], ['«الإيمان أن تؤمن بالله وملائكته وكتبه ورسله واليوم الآخر، وتؤمن بالقدر خيره وشره»', 'رواه مسلم (٨) في حديث جبريل']] },
    en: { t: 'Pillars of Islam and faith', one: 'Islam has five pillars and faith has six, as the Prophet ﷺ explained.', ev: [['“Islam is built on five: testifying that there is no god but Allah and that Muhammad is the Messenger of Allah, establishing prayer, giving zakah, pilgrimage, and fasting Ramadan.”', 'Bukhari 8, Muslim 16 (meaning)'], ['“Faith is to believe in Allah, His angels, His books, His messengers, the Last Day, and to believe in destiny, its good and its bad.”', 'Muslim 8, the hadith of Jibril (meaning)']] } },
  { id: 'new', ic: 'islam', ar: { t: 'مسلم جديد: ابدأ هنا', one: 'خطوات أولى يسيرة، خطوة بعد خطوة، ولا تستعجل.', steps: ['الشهادتان: «أشهد أن لا إله إلا الله، وأشهد أن محمدًا رسول الله».', 'تعلّم الطهارة والوضوء.', 'الصلوات الخمس: أوقاتها في أعلى صفحة «اليوم» في هذا التطبيق.', 'احفظ سورة الفاتحة؛ فهي تُقرأ في كل ركعة.', 'تعلّم من أهل العلم الموثوقين، وابدأ بكتاب ميسّر بلغتك من الروابط أدناه.'], ev: [['﴿يُرِيدُ اللَّهُ بِكُمُ الْيُسْرَ وَلَا يُرِيدُ بِكُمُ الْعُسْرَ﴾', 'سورة البقرة: ١٨٥']] },
    en: { t: 'New Muslim: start here', one: 'Simple first steps, one at a time, without rushing.', steps: ['The testimony of faith: “I bear witness that there is no god but Allah, and I bear witness that Muhammad is the Messenger of Allah.”', 'Learn purification and wudu (ablution).', 'The five daily prayers: their times are at the top of the Today page in this app.', 'Learn Surah Al-Fatihah; it is recited in every unit of prayer.', 'Learn from trusted people of knowledge; start with a simple book in your language from the links below.'], ev: [['“Allah intends ease for you and does not intend hardship for you.”', 'Quran, Al-Baqarah 2:185 (meaning)']] } },
];
const ASK = { ar: ['لماذا خلقنا الله؟', 'كيف أصبح مسلمًا؟', 'ما الفرق بين الإسلام والإيمان؟', 'لماذا يصلي المسلمون خمس مرات؟'], en: ['Why did God create us?', 'How do I become a Muslim?', 'What is the difference between Islam and faith (iman)?', 'Why do Muslims pray five times a day?'] };
// useful links (sent by the brothers)
const LINKS = [
  { u: 'https://www.khadmati.net', t: { ar: 'خدمتي', en: 'Khadmati' }, d: { ar: 'تسهيل التواصل مع العمالة المنزلية بلغاتهم، والتعريف بالإسلام، ومواد دعوية وكتب بلغات متعددة، وأرقام الدعاة والمترجمين.', en: 'Talk with domestic workers in their languages, introduce Islam, books and da‘wah material in many languages, and numbers of callers and translators.' } },
  { u: 'https://balagh.islamhouse.com/v/00D4D46C', t: { ar: 'بلاغ — دار الإسلام', en: 'Balagh — IslamHouse' }, d: { ar: 'عرّف الناس بالإسلام بلغاتهم دون الحاجة إلى إتقانها، وتابع أثرك عبر تقارير دورية.', en: 'Introduce people to Islam in their own languages without knowing them, and follow your impact through regular reports.' } },
  { u: 'https://islamhouse.com/ar/books/2829525/', t: { ar: 'كنز المسلم', en: 'Kanz al-Muslim (book)' }, d: { ar: 'كتاب من موقع دار الإسلام.', en: 'A book on IslamHouse.' } },
  { u: 'https://byenah.com/ar', t: { ar: 'بيان الإسلام', en: 'byenah.com' }, d: { ar: 'موقع للتعريف بالإسلام.', en: 'A site introducing Islam.' } },
  { u: 'https://theislam.chat/po', t: { ar: 'محادثة عن الإسلام بالذكاء الاصطناعي', en: 'Islam chat (AI)' }, d: { ar: 'اسأل عن الإسلام في محادثة.', en: 'Ask about Islam in a chat.' } },
  { u: 'https://edialoguec.org.sa/programs/4', t: { ar: 'أكاديمية رسل السلام — جمعية ركن الحوار', en: 'Rusul al-Salam Academy — Rukn al-Hiwar' }, d: { ar: 'برامج لتأهيل الدعاة والتعريف بالإسلام.', en: 'Programmes for introducing Islam.' } },
  { u: 'https://islamhouse.com/', t: { ar: 'دار الإسلام (IslamHouse)', en: 'IslamHouse' }, d: { ar: 'آلاف الكتب والمقالات والمقاطع بعشرات اللغات.', en: 'Thousands of books, articles and videos in dozens of languages.' } },
];

function screen() {
  let s = $('#screen-islam');
  if (!s) { s = document.createElement('section'); s.className = 'screen'; s.id = 'screen-islam'; s.hidden = true; s.setAttribute('data-noi18n', ''); ($('#screen-adhkar') || $('#screen-goals') || $('#screen-calendar')).after(s); }
  return s;
}
let cur = null;
function paint() {
  const s = screen(); if (s.hidden) return;
  s.dir = A() ? 'rtl' : 'ltr'; s.lang = lang;
  if (cur) return paintTopic(s);
  s.innerHTML = `<div class="is-top"><h2 class="screen-title" style="margin:0">${L('Discover Islam', 'تعرّف على الإسلام')}</h2>
      <button type="button" class="ghost small" id="is-lang">🌐 <bdi>${A() ? 'English' : 'العربية'}</bdi></button></div>
    <p class="muted fine">${L('Short answers from the Quran and the authentic Sunnah, with their sources.', 'إجابات قصيرة من القرآن والسنة الصحيحة، مع مصادرها.')}</p>
    <div class="is-ask"><textarea id="is-q" rows="2" dir="auto" placeholder="${L('Ask about Islam…', 'اسأل عن الإسلام…')}"></textarea><button type="button" class="as-go" id="is-go" aria-label="${L('Ask', 'اسأل')}">↑</button></div>
    <div class="is-chips">${ASK[lang].map(q => `<button type="button" class="chip-b" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>
    <div class="is-grid">${TOPICS.map(x => `<button type="button" class="is-tile" data-t="${x.id}"><span>${ico(x.ic)}</span><b>${E(x[lang].t)}</b></button>`).join('')}</div>
    <h3 class="is-h">${L('Useful links', 'روابط تهمّك')}</h3>
    <div class="is-links">${LINKS.map(l => `<a class="is-link" href="${l.u}" target="_blank" rel="noopener"><b>${esc(l.t[lang])}</b><small>${esc(l.d[lang])}</small><span class="is-url" dir="ltr">${esc(l.u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))}</span></a>`).join('')}</div>
    <p class="muted fine is-note">${L('For a personal religious ruling (fatwa), ask a trusted scholar.', 'للفتوى في مسألة تخصّك، اسأل عالمًا موثوقًا.')}</p>`;
  $('#is-lang', s).onclick = () => { lang = A() ? 'en' : 'ar'; store.set('islamLang', lang); paint(); };
  $$('[data-t]', s).forEach(b => b.onclick = () => { cur = b.dataset.t; paint(); s.scrollIntoView?.({ block: 'start' }); });
  $$('[data-q]', s).forEach(b => b.onclick = () => ask(b.dataset.q));
  $('#is-go', s).onclick = () => { const q = $('#is-q', s).value.trim(); if (q) ask(q); };
}
function paintTopic(s) {
  const x = TOPICS.find(t => t.id === cur), c = x[lang];
  s.innerHTML = `<div class="is-top"><button type="button" class="ghost small" id="is-back">‹ ${L('Back', 'رجوع')}</button><b>${E(c.t)}</b><span></span></div>
    <p class="is-one">${E(c.one)}</p>
    ${c.steps ? `<ol class="is-steps">${c.steps.map(t => `<li>${E(t)}</li>`).join('')}</ol>` : ''}
    ${c.ev.map(([t, ref]) => `<div class="is-ev"><p class="${A() ? 'is-ar' : ''}">${E(t)}</p><small>${esc(ref)}</small></div>`).join('')}
    <div class="is-more"><button type="button" class="ghost small" id="is-askit">${L('Ask about this', 'اسأل عن هذا')}</button>
      <a class="ghost small is-btn" href="https://islamhouse.com/${lang}/" target="_blank" rel="noopener">${L('Read more in your language', 'اقرأ المزيد بلغتك')}</a></div>`;
  $('#is-back', s).onclick = () => { cur = null; paint(); };
  $('#is-askit', s).onclick = () => ask(L(`Tell me more about: ${c.t}`, `أخبرني أكثر عن: ${c.t}`));
}
// the question goes to the assistant, marked as a question about Islam (it then answers only from sources)
function ask(q) {
  J.show('assistant');
  const t = $('#as-text'); if (!t) return;
  if (window.JundSources) window.JundSources.asked = String(q).trim();   // asked on this page: always answered from the Quran and the Sunnah
  t.value = q; t.dispatchEvent(new Event('input'));
  setTimeout(() => $('#as-send')?.click(), 80);
}
function open(topic) { screen(); cur = topic && TOPICS.some(t => t.id === topic) ? topic : null; J.show('islam'); paint(); }
window.addEventListener('mustatar-screen', () => { const s = $('#screen-islam'); if (s && !s.hidden) paint(); });
// back from a topic goes to the topics, not out of Discover Islam
function back() { const s = $('#screen-islam'); if (!cur || !s || s.hidden) return false; cur = null; paint(); return true; }
window.JundIslam = { open, back, TOPICS, LINKS };
})();
