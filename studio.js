/* Mustatar — Studio: put Arabic and English text on a photo, a video or a colour, in ready Instagram-style looks.
   Every text can be saved with its look and put back with one tap. Also: post ideas from the week's notes.
   Everything runs on the phone; only "Post ideas" uses the internet. */
(() => {
'use strict';
const J = window.JN; if (!J) return;
const { store, esc } = J;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const screen = $('#screen-studio');

const FONTS = {
  modern: { name: 'Modern', css: "'IBM Plex Sans Arabic', system-ui, sans-serif", w: 700 },
  cairo: { name: 'Cairo', css: "'Cairo', 'Poppins', sans-serif", w: 700 },
  tajawal: { name: 'Tajawal', css: "'Tajawal', 'Montserrat', sans-serif", w: 700 },
  naskh: { name: 'Naskh', css: "'Amiri', 'IBM Plex Sans Arabic', serif", w: 700 },
  scheh: { name: 'Scheherazade', css: "'Scheherazade New', 'Lora', serif", w: 700 },
  kufi: { name: 'Kufi', css: "'Reem Kufi', 'IBM Plex Sans Arabic', sans-serif", w: 700 },
  changa: { name: 'Bold Kufi', css: "'Changa', 'Oswald', sans-serif", w: 700 },
  messiri: { name: 'Display', css: "'El Messiri', 'Playfair Display', serif", w: 700 },
  ruqaa: { name: 'Handwritten', css: "'Caveat', 'Aref Ruqaa', cursive", w: 700 },
  marhey: { name: 'Fun', css: "'Marhey', 'Pacifico', cursive", w: 600 },
  heavy: { name: 'Heavy', css: "'Lalezar', 'Anton', 'IBM Plex Sans Arabic', sans-serif", w: 400 },
  poster: { name: 'Poster', css: "'Rakkas', 'Bebas Neue', sans-serif", w: 400 },
  type: { name: 'Typewriter', css: "'Special Elite', 'IBM Plex Sans Arabic', monospace", w: 400 },
  elegant: { name: 'Elegant', css: "'Playfair Display', 'Amiri', serif", w: 700 },
  quran: { name: 'Mushaf', css: "'Mustatar Quran', 'Amiri Quran', 'Amiri', serif", w: 400 },
};
const LOOKS = {
  classic: { name: 'Classic', font: 'modern' },
  box: { name: 'Strong box', font: 'modern', box: 'solid' },
  soft: { name: 'Soft box', font: 'modern', box: 'soft' },
  outline: { name: 'Outline', font: 'heavy', outline: true },
  neon: { name: 'Neon', font: 'kufi', neon: true },
  type: { name: 'Typewriter', font: 'type', box: 'paper' },
  hand: { name: 'Handwritten', font: 'ruqaa' },
  elegant: { name: 'Elegant', font: 'elegant' },
};
const COLORS = ['#ffffff', '#111111', '#4f8cff', '#ff5a5f', '#ffcc00', '#22c55e', '#a855f7', '#f97316', '#ec4899', '#14b8a6'];
const BGS = {
  black: ['#000000', '#000000'],
  navy: ['#0b1324', '#1f3b73'], night: ['#0f0f12', '#2b2b33'], ocean: ['#0ea5e9', '#1e3a8a'], sunset: ['#f97316', '#be185d'],
  mint: ['#34d399', '#065f46'], paper: ['#f6efe0', '#e6d9be'], rose: ['#fda4af', '#9f1239'], gold: ['#facc15', '#a16207'],
};
const SIZES = { story: [1080, 1920, 'Story 9:16'], post: [1080, 1350, 'Post 4:5'], square: [1080, 1080, 'Square'] };

/* ---------- state ---------- */
let size = store.get('studioSize', 'story');
// or { kind: 'image', img } / { kind: 'video', video, file }, with at (its place on the page) and around (the colour of the page beside it)
let bg = { kind: 'color', key: 'navy' };
let layers = [], sel = null, built = false, fontsLoaded = false;
let trim = { start: 0, end: 0 };
const newId = () => 'T' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
// Arabic without harakat (also the small Quran marks), for easy reading or when the marks come out jumbled
const noHarakat = t => String(t).replace(/\u0640\u0670/g, 'ا').replace(/\u0671/g, 'ا').replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF\u0640]/g, '');
window.noHarakat = noHarakat;
let harakat = store.get('studioHarakat', true);
const shown = l => harakat ? (l.text || '') : noHarakat(l.text || '');
const isAr = t => (String(t).match(/[؀-ۿ]/g) || []).length > (String(t).match(/[A-Za-z]/g) || []).length;

function loadFonts() {
  if (fontsLoaded) return Promise.resolve();
  fontsLoaded = true;
  const l = document.createElement('link'); l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=Reem+Kufi:wght@700&family=Aref+Ruqaa:wght@700&family=Lalezar&family=Caveat:wght@700&family=Special+Elite&family=Playfair+Display:wght@700&family=Anton'
    + '&family=Cairo:wght@700&family=Poppins:wght@700&family=Tajawal:wght@700&family=Montserrat:wght@700&family=Scheherazade+New:wght@700&family=Lora:wght@700'
    + '&family=Changa:wght@700&family=Oswald:wght@700&family=El+Messiri:wght@700&family=Marhey:wght@600&family=Pacifico&family=Rakkas&family=Bebas+Neue&display=swap';
  document.head.appendChild(l);
  return new Promise(r => { l.onload = r; l.onerror = r; setTimeout(r, 4000); })
    .then(() => Promise.all(['700 40px "Reem Kufi"', '700 40px "Aref Ruqaa"', '40px Lalezar', '700 40px Caveat', '40px "Special Elite"', '700 40px "Playfair Display"', '700 40px Amiri', '40px "Mustatar Quran"', '700 40px "IBM Plex Sans Arabic"',
      '700 40px Cairo', '700 40px Tajawal', '700 40px "Scheherazade New"', '700 40px Changa', '700 40px "El Messiri"', '600 40px Marhey', '40px Rakkas', '40px "Bebas Neue"', '40px Pacifico', '700 40px Poppins', '700 40px Montserrat', '700 40px Oswald']
      .map(f => document.fonts.load(f, 'Aa بسم').catch(() => {}))))
    .then(() => draw());
}

/* ---------- the screen: a full-screen editor like Instagram's ---------- */
const AR = window.ZadLang === 'ar';
const L = (en, ar) => AR ? ar : en;
const FONT_AR = { modern: 'عصري', cairo: 'القاهرة', tajawal: 'تجوال', naskh: 'نسخ', scheh: 'شهرزاد', kufi: 'كوفي', changa: 'كوفي عريض', messiri: 'عرض', ruqaa: 'رقعة', marhey: 'مرح', heavy: 'عريض', poster: 'ملصق', type: 'آلة كاتبة', elegant: 'أنيق', quran: 'مصحف' };
// the text styles that the "A" button goes through, like Instagram
const STYLE_CYCLE = ['classic', 'box', 'soft', 'type', 'outline', 'neon'];
const STYLE_AR = { classic: 'عادي', box: 'صندوق', soft: 'صندوق شفاف', type: 'ورقة', outline: 'محدد', neon: 'نيون', hand: 'رقعة', elegant: 'أنيق' };
const ic = d => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const IC = {
  close: '<path d="M6 6l12 12M18 6L6 18"/>', undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  cmp: '<circle cx="12" cy="12" r="8"/><path d="M12 4v16" /><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>',
  photo: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-8 8"/>',
  bg: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 0 0 16"/>', star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>',
  tr: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z"/>',
  ideas: '<path d="M12 3c.6 3.9 2.1 5.4 6 6-3.9.6-5.4 2.1-6 6-.6-3.9-2.1-5.4-6-6 3.9-.6 5.4-2.1 6-6z"/>', more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  alS: '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>', alC: '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>', alE: '<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>',
  film: '<rect x="3" y="6" width="12" height="12" rx="2.5"/><path d="M15 10.8l6-3.3v9l-6-3.3z"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  cc: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10.5 10.2a2.4 2.4 0 1 0 0 3.6M17 10.2a2.4 2.4 0 1 0 0 3.6"/>',
};
let editing = null, sheetOpen = null;

function build() {
  built = true;
  screen.innerHTML = `
  <div class="sx" dir="${AR ? 'rtl' : 'ltr'}">
    <div class="sx-top">
      <button type="button" class="sx-ic" id="st-back" aria-label="${L('Close Studio', 'إغلاق الاستوديو')}">${ic(IC.close)}</button>
      <div class="sx-seg" id="st-size">${Object.entries(SIZES).map(([k, v]) => `<button type="button" data-k="${k}">${AR ? { story: 'ستوري ٩:١٦', post: 'منشور ٤:٥', square: 'مربع' }[k] : v[2]}</button>`).join('')}</div>
      <span class="sx-gap"></span>
      <button type="button" class="sx-ic" id="st-undo" aria-label="${L('Undo', 'تراجع')}" disabled>${ic(IC.undo)}</button>
      <button type="button" class="sx-ic" id="st-cmp" aria-label="${L('Hold to compare', 'اضغط مطولًا للمقارنة')}">${ic(IC.cmp)}</button>
    </div>
    <div class="sx-stage" id="st-stage">
      <div class="st-canvas-wrap" id="st-wrap">
        <canvas id="st-canvas"></canvas>
        <div class="sx-sel" id="st-sel" hidden>
          <button type="button" class="sx-h sx-del" id="st-sel-del" aria-label="${L('Remove this text', 'احذف هذا النص')}">×</button>
          <span class="sx-h sx-w" data-h="w" title="${L('Drag to make the box wider or narrower', 'اسحب لتوسيع الصندوق أو تضييقه')}">↔</span>
          <span class="sx-h sx-s" data-h="s" title="${L('Drag to make the text bigger or smaller', 'اسحب لتكبير النص أو تصغيره')}">⤡</span>
        </div>
        <i class="sx-guide" id="st-gx" hidden></i><i class="sx-guide" id="st-gy" hidden></i>
        <div class="sx-hint" id="st-hint">${L('Tap Aa to write · drag to move · pinch to resize', 'اضغط Aa للكتابة · اسحب للتحريك · قرّب الإصبعين للتكبير')}</div>
        <div class="sx-trash" id="st-trash" hidden>${ic(IC.trash)}</div>
      </div>
      <div class="sx-rail">
        <button type="button" class="sx-r" id="st-add"><b class="sx-aa">Aa</b><small>${L('Text', 'نص')}</small></button>
        <label class="sx-r" id="st-pick"><input type="file" id="st-media" accept="image/*,video/*" hidden>${ic(IC.photo)}<small>${L('Photo', 'صورة')}</small></label>
        <button type="button" class="sx-r" id="st-mb" hidden><span id="st-mb-ic"></span><small id="st-mb-t"></small></button>
        <button type="button" class="sx-r" id="st-bg-btn">${ic(IC.bg)}<small>${L('Colour', 'خلفية')}</small></button>
        <button type="button" class="sx-r sx-saved-btn" id="st-saved-btn">${ic(IC.star)}<small>${L('Saved', 'المحفوظة')}</small><i class="sx-n" id="st-saved-n"></i></button>
        <button type="button" class="sx-r" id="st-tr">${ic(IC.tr)}<small>${L('Translate', 'ترجمة')}</small></button>
        <button type="button" class="sx-r" id="st-subs" hidden>${ic(IC.cc)}<small>${L('Subtitles', 'ترجمة الفيديو')}</small></button>
        <button type="button" class="sx-r" id="st-design">${ic(IC.ideas)}<small>${L('Ideas', 'أفكار')}</small></button>
        <button type="button" class="sx-r" id="st-more">${ic(IC.more)}<small>${L('More', 'المزيد')}</small></button>
      </div>
    </div>
    <!-- the video trimmer, like WhatsApp and Instagram: frames in a strip, drag the two handles to keep a part,
         tap the strip to jump, play to watch the part with a line moving along it -->
    <div id="st-trim" class="sx-trim" hidden>
      <div class="tr-wrap" dir="ltr">
        <button type="button" class="tr-play" id="st-play" aria-label="${L('Play the part', 'شغّل الجزء')}">▶</button>
        <div class="tr-strip" id="tr-strip" aria-label="${L('Video timeline: drag the handles to choose the part to keep', 'شريط الفيديو: اسحب الطرفين لاختيار الجزء الذي تبقيه')}">
          <canvas id="tr-thumbs"></canvas>
          <div class="tr-dim" id="tr-dl"></div><div class="tr-dim" id="tr-dr"></div>
          <div class="tr-win" id="tr-win"><span class="tr-h" id="tr-h0" role="slider" tabindex="0" aria-label="${L('Start', 'البداية')}"></span><span class="tr-h" id="tr-h1" role="slider" tabindex="0" aria-label="${L('End', 'النهاية')}"></span></div>
          <div class="tr-head" id="tr-head"></div>
        </div>
      </div>
      <div class="tr-times" dir="ltr"><b id="st-t0v"></b><span id="st-len"></span><b id="st-t1v"></b></div>
      <input type="range" id="st-t0" min="0" step="0.1" hidden><input type="range" id="st-t1" min="0" step="0.1" hidden>
    </div>
    <div class="sx-bottom">
      <button type="button" class="ghost small" id="st-draft">${L('Save draft', 'حفظ مسودة')}</button>
      <span class="sx-gap"></span>
      <button type="button" class="ghost" id="st-share">${L('Share', 'مشاركة')}</button>
      <button type="button" class="primary" id="st-export">Save image</button>
    </div>
    <div class="sx-bgbar" id="st-bgbar" hidden><div class="sx-bgbar-h"><small id="st-bg-h"></small><button type="button" class="sx-ic sx-ok" id="st-bg-ok" aria-label="${L('Done', 'تم')}">${ic('<path d="m5 12.5 4.5 4.5L19 7.5"/>')}</button></div>${rowHTML('st-bgs')}</div>
    <div class="progress small" id="st-progress" hidden><div class="spinner" aria-hidden="true"></div><div id="st-progress-text">Making the video…</div></div>
    <div class="muted sx-status" id="st-status" aria-live="polite"></div>
  </div>

  <div class="sx-edit" id="st-edit" hidden dir="${AR ? 'rtl' : 'ltr'}">
    <div class="sx-edit-top">
      <button type="button" class="sx-ic" id="st-save-text" aria-label="${L('Save this text', 'احفظ هذا النص')}">${ic(IC.star)}</button>
      <span class="sx-gap"></span>
      <button type="button" class="sx-ic sx-ok" id="st-done" aria-label="${L('Done', 'تم')}">${ic('<path d="m5 12.5 4.5 4.5L19 7.5"/>')}</button>
    </div>
    <div class="sx-edit-mid">
      <input type="range" id="st-size-r" class="sx-vsize" min="0.03" max="0.16" step="0.002" aria-label="${L('Size', 'الحجم')}">
      <textarea id="st-text" rows="3" dir="auto" placeholder="${L('Write here…', 'اكتب هنا…')}"></textarea>
    </div>
    <div class="sx-tray" id="st-tray">
      <div class="sx-fonts" id="st-fonts" data-tray="font">${Object.entries(FONTS).map(([k, v]) => `<button type="button" class="sx-font" data-font="${k}" style="font-family:${v.css};font-weight:${v.w}">${AR ? FONT_AR[k] : v.name}</button>`).join('')}</div>
      <div data-tray="color" hidden>${rowHTML('st-colors')}</div>
      <div class="sx-fonts" id="st-looks" data-tray="look" hidden>${STYLE_CYCLE.map(k => `<button type="button" class="sx-font sx-look" data-look="${k}"><span class="lk-${k}">${AR ? STYLE_AR[k] : LOOKS[k].name}</span></button>`).join('')}</div>
    </div>
    <div class="sx-tools" role="toolbar" aria-label="${L('Text tools', 'أدوات النص')}">
      <button type="button" data-tool="font" id="st-font-btn" aria-label="${L('Font', 'الخط')}"><b>Aa</b></button>
      <button type="button" data-tool="color" id="st-color-btn" aria-label="${L('Colour', 'اللون')}"><i class="sx-wheel"><u></u></i></button>
      <button type="button" data-tool="look" id="st-look" aria-label="${L('Text style', 'نمط النص')}"><b class="sx-abox">A</b></button>
      <button type="button" id="st-align" aria-label="${L('Alignment', 'المحاذاة')}"></button>
      <button type="button" id="st-hk" aria-label="${L('Arabic marks (harakat)', 'التشكيل')}"><b class="sx-hk">بَّ</b></button>
    </div>
  </div>

  <div class="sx-pipe" id="st-pipe" hidden><div class="sx-drop" id="st-drop"></div><div class="sx-ring" id="st-ring"></div><div class="sx-pipe-t">${L('Slide to the colour you want, then lift your finger', 'مرّر إصبعك إلى اللون الذي تريده ثم ارفعه')}</div></div>

  <div class="sx-sheet" id="st-sheet" hidden><div class="sx-sheet-panel" role="dialog" aria-modal="true"><div class="px-grip"></div><div id="st-sheet-body"></div></div></div>

  <div hidden id="st-holders">
    <div id="sh-saved"><div class="row-between"><b class="sx-sh-h">${L('Saved texts', 'النصوص المحفوظة')}</b><small class="muted">${L('Tap to put on the picture', 'اضغط لوضعه على الصورة')}</small></div><div class="sx-saved" id="st-saved"></div></div>
    <div id="sh-media"><b class="sx-sh-h" id="st-m-h"></b>
      <div class="sx-two"><button type="button" class="ghost" id="st-fit">${L('Show all of it', 'أظهره كاملًا')}</button><button type="button" class="ghost" id="st-fill">${L('Fill the page', 'املأ الصفحة')}</button></div>
      <p class="muted fine">${L('On the page: one finger moves it, two fingers make it bigger or smaller. You can write beside it too.', 'على الصفحة: إصبع واحد يحرّكه، وإصبعان يكبّرانه أو يصغّرانه. ويمكنك الكتابة بجانبه أيضًا.')}</p>
      <div class="sx-two"><label class="ghost sx-lb" for="st-media">${L('Choose another', 'اختر غيره')}</label><button type="button" class="ghost danger" id="st-rmbg"></button></div></div>
    <div id="sh-close"><b class="sx-sh-h">${L('Leave Studio?', 'هل تخرج من الاستوديو؟')}</b><p class="muted fine">${L('Your work on this page is not in the drafts yet.', 'عملك في هذه الصفحة ليس في المسودات بعد.')}</p>
      <div class="sx-col"><button type="button" class="primary" id="st-c-save">${L('Save as a draft', 'احفظه مسودة')}</button><button type="button" class="ghost danger" id="st-c-no">${L('Discard it', 'تخلّص منه')}</button><button type="button" class="ghost" id="st-c-stay">${L('Keep editing', 'أكمل التعديل')}</button></div></div>
    <div id="sh-ideas"><b class="sx-sh-h">${L('Design ideas', 'أفكار تصميم')}</b><div id="st-design-list"></div></div>
    <div id="sh-more">
      <div class="row-gap"><button type="button" class="ghost small" id="st-new">${L('New design', 'تصميم جديد')}</button></div>
      <div class="sx-sec"><b class="sx-sh-h">${L('Drafts', 'المسودات')}</b><div id="st-drafts"></div></div>
      <div class="sx-sec"><b class="sx-sh-h">${L('Carousel', 'كاروسيل (عدة شرائح)')}</b>
        <p class="muted fine" style="margin:0 0 8px">${L('One slide per paragraph (leave an empty line between slides). Each slide uses the look, font, colour and background chosen above.', 'شريحة لكل فقرة (اترك سطرًا فارغًا بين الشرائح). كل شريحة تأخذ الشكل والخط واللون والخلفية المختارة.')}</p>
        <textarea id="st-car" rows="5" dir="auto" placeholder="${L('Slide 1 text', 'نص الشريحة ١')}&#10;&#10;${L('Slide 2 text', 'نص الشريحة ٢')}"></textarea>
        <div class="row-gap" style="margin-top:8px"><button type="button" class="ghost small" id="st-car-ai">${L('Write slides from my last note', 'اكتب الشرائح من آخر ملاحظاتي')}</button><button type="button" class="primary small" id="st-car-go">${L('Make the carousel', 'اصنع الكاروسيل')}</button></div>
        <small class="muted" id="st-car-st"></small></div>
      <div class="sx-sec"><b class="sx-sh-h">${L('Saved captions — tap to copy', 'تعليقات محفوظة — اضغط للنسخ')}</b><div id="st-caps"></div>
        <textarea id="st-cap-new" rows="2" dir="auto" placeholder="${L('Write a caption or hashtags to keep', 'اكتب تعليقًا أو وسومًا لحفظها')}"></textarea>
        <button type="button" class="ghost small" id="st-cap-save">${L('Save caption', 'احفظ التعليق')}</button></div>
      <div class="sx-sec"><div class="row-between"><b class="sx-sh-h">${L('Post ideas from your notes', 'أفكار منشورات من ملاحظاتك')}</b><button type="button" class="ghost small" id="st-ideas">${L('Get ideas', 'اقترح أفكارًا')}</button></div>
        <div id="st-ideas-list" class="muted" style="margin-top:8px">${L('Ideas for your page from what you studied this week. Tap “Use” to put the hook on the picture.', 'أفكار لصفحتك مما درسته هذا الأسبوع. اضغط «استخدم» لوضع العبارة على الصورة.')}</div></div>
    </div>
  </div>`;

  const cv = $('#st-canvas');
  cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move);
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  $$('#st-sel [data-h]').forEach(h => { h.addEventListener('pointerdown', handleDown); h.addEventListener('pointermove', handleMove); h.addEventListener('pointerup', handleUp); h.addEventListener('pointercancel', handleUp); });
  $('#st-sel-del').onclick = e => { e.stopPropagation(); if (!sel) return; snap(); removeLayer(sel); };
  $('#st-back').onclick = () => {
    if (editing) { closeEditor(); return; } if (closeSheet()) return;
    if (dirty()) openSheet('close'); else leave();
  };
  $('#st-c-stay').onclick = closeSheet;
  $('#st-c-no').onclick = () => { closeSheet(); discard(); leave(); };
  $('#st-c-save').onclick = async () => { const b = $('#st-c-save'); b.disabled = true; const all = await saveDraft(); b.disabled = false; closeSheet(); if (all) { discard(); leave(); window.JundCal?.toast(L('✓ Draft saved: Studio → More → Drafts', '✓ حُفظت المسودة: الاستوديو ← المزيد ← المسودات')); } };
  $('#st-mb').onclick = () => openSheet('media');
  $('#st-fit').onclick = () => { snap(); setPlace('fit'); }; $('#st-fill').onclick = () => { snap(); setPlace('fill'); };
  $$('#st-size button').forEach(b => b.onclick = () => { if (size === b.dataset.k) return; snap(); size = b.dataset.k; store.set('studioSize', size); sync(); draw(); });
  $('#st-media').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) { try { loadMedia(f); } catch (err) { status('✗ ' + err.message); window.JundReport?.problem('studio media: ' + err.message); } } };
  $('#st-add').onclick = () => { const l = addLayer({ text: '' }); openEditor(l); };
  $('#st-text').onfocus = snap;
  $('#st-text').oninput = () => { const l = editing || sel || addLayer({ text: '' }); l.text = $('#st-text').value; draw(); };
  $('#st-done').onclick = closeEditor;
  $('#st-edit').addEventListener('click', e => { if (e.target.id === 'st-edit') closeEditor(); });
  $$('#st-edit [data-tool]').forEach(b => b.onclick = () => openTray(b.dataset.tool));
  $$('#st-looks [data-look]').forEach(b => b.onclick = () => { const l = editing || sel; if (!l) return; snap(); l.look = b.dataset.look; if (l.look === 'type') l.font = 'type'; else if (l.font === 'type') l.font = 'modern'; syncEditor(); draw(); b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); });
  // the tools do not take the keyboard away
  $$('#st-tray, #st-edit .sx-tools').forEach(x => x.addEventListener('mousedown', e => e.preventDefault()));
  textRow = colourRow('st-colors', { now: () => (editing || sel)?.color, set: c => { const l = editing || sel; if (!l) return; l.color = c; syncEditor(); draw(); }, first: () => ['#ffffff', '#111111', ...picColours()], rest: [COLORS.slice(2), SOFT, DEEP] });
  // beside a photo or video the colour is the page around it; it never throws the video away
  bgRow = colourRow('st-bgs', { now: () => mediaOf() ? bg.around || 'black' : bg.key, set: c => { if (bg.kind === 'color') bg = { kind: 'color', key: c }; else bg.around = c; bgRow.mark(); draw(); }, first: () => ['black', '#ffffff', ...picColours()], rest: [Object.keys(BGS).slice(1), COLORS.slice(2), SOFT, DEEP] });
  $('#st-bg-ok').onclick = closeSheet;
  const pp = $('#st-pipe'); pp.addEventListener('pointerdown', pipeMove); pp.addEventListener('pointermove', e => { if (pipe?.on) pipeMove(e); }); pp.addEventListener('pointerup', e => { if (pipe?.on) { pipeMove(e); endPipe(true); } }); pp.addEventListener('pointercancel', () => { if (pipe) pipe.on = false; });
  window.visualViewport?.addEventListener('resize', overKeys); window.visualViewport?.addEventListener('scroll', overKeys);
  $$('#st-fonts [data-font]').forEach(b => b.onclick = () => { const l = editing || sel; if (!l) return; snap(); l.font = b.dataset.font; syncEditor(); draw(); b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); });
  $('#st-size-r').onpointerdown = snap;
  $('#st-size-r').oninput = () => { const l = editing || sel; if (!l) return; l.size = Number($('#st-size-r').value); syncEditor(); draw(); };
  $('#st-align').onclick = () => { const l = editing || sel; if (!l) return; snap(); l.align = { center: 'start', start: 'end', end: 'center' }[l.align || 'center']; syncEditor(); draw(); };
  $('#st-hk').onclick = () => { harakat = !harakat; store.set('studioHarakat', harakat); syncEditor(); draw(); };
  $('#st-save-text').onclick = () => { const l = editing || sel; if (l?.text.trim()) { saveText(l); window.JundCal?.toast(L('★ Saved — find it under “Saved”', '★ حُفظ — تجده في «المحفوظة»')); } };
  $('#st-undo').onclick = undo;
  const cmp = on => { comparing = on; draw(); };
  $('#st-cmp').onpointerdown = () => cmp(true); $('#st-cmp').onpointerup = $('#st-cmp').onpointerleave = $('#st-cmp').onpointercancel = () => cmp(false);
  $('#st-rmbg').onclick = () => {
    const film = bg.kind === 'video'; snap(); stopVideo(); bg = { kind: 'color', key: 'navy' }; closeSheet(); sync(); draw();
    window.JundCal?.toast(film ? L('Video removed', 'أُزيل الفيديو') : L('Photo removed', 'أُزيلت الصورة'), 6000, { label: L('Undo', 'تراجع'), fn: undo });
  };
  $('#st-draft').onclick = saveDraft;
  $('#st-new').onclick = () => { snap(); stopVideo(); bg = { kind: 'color', key: 'navy' }; layers = []; sel = null; draftId = null; subs = null; closeSheet(); sync(); draw(); };
  $('#st-saved-btn').onclick = () => openSheet('saved');
  $('#st-bg-btn').onclick = () => { if (sheetOpen === 'bg') closeSheet(); else openSheet('bg'); };
  $('#st-more').onclick = () => openSheet('more');
  $('#st-sheet').addEventListener('click', e => { if (e.target.id === 'st-sheet') closeSheet(); });
  renderDrafts();
  $('#st-export').onclick = () => exportIt(false);
  $('#st-share').onclick = () => exportIt(true);
  $('#st-ideas').onclick = ideas;
  $('#st-tr').onclick = translate;
  $('#st-subs').onclick = subsSheet;
  $('#st-design').onclick = () => { openSheet('ideas'); designIdeas(); };
  $('#st-cap-save').onclick = () => { const t = $('#st-cap-new').value.trim(); if (t) { saveCaption(t); $('#st-cap-new').value = ''; } };
  renderCaps();
  $('#st-car-go').onclick = carousel;
  $('#st-car-ai').onclick = carouselFromNote;
  ['st-t0', 'st-t1'].forEach(id => $('#' + id).oninput = () => {
    trim.start = Math.min(Number($('#st-t0').value), Number($('#st-t1').value) - 0.5);
    trim.end = Math.max(Number($('#st-t1').value), trim.start + 0.5);
    showTrim(); if (bg.video) { bg.video.currentTime = id === 'st-t0' ? trim.start : trim.end; }
  });
  $('#st-play').onclick = () => {
    const v = bg.video; if (!v) return;
    if (!v.paused) { v.pause(); playIcon(); return; }
    if (v.currentTime < trim.start || v.currentTime >= trim.end - 0.05) v.currentTime = trim.start;
    v.muted = false; v.play().then(playIcon, playIcon); loop();
  };
  trimmer();
  window.addEventListener('resize', () => { if (!screen.hidden) { fit(); placeSel(); } });
  sync(); renderSaved(); draw();
}

/* the bottom sheets: Saved texts, Background, Design ideas, More (the parts are moved in, never rebuilt, so nothing is lost) */
function openSheet(which) {
  closeSheet();
  if (which === 'bg') { $('#st-bgbar').hidden = false; sheetOpen = 'bg'; bgRow.fill(); return; }   // a slim row under the picture, which stays bright and in full view
  const body = $('#st-sheet-body'), part = $('#sh-' + which); if (!part) return;
  body.appendChild(part); sheetOpen = which;
  const sh = $('#st-sheet'); sh.hidden = false; requestAnimationFrame(() => sh.classList.add('in'));
  if (which === 'saved') renderSaved();
  if (which === 'more') renderDrafts();
}
function closeSheet() {
  if (sheetOpen === 'bg') { $('#st-bgbar').hidden = true; sheetOpen = null; return true; }
  const sh = $('#st-sheet'); if (!sh || sh.hidden) return false;
  const body = $('#st-sheet-body'); [...body.children].forEach(c => $('#st-holders').appendChild(c));
  sh.classList.remove('in'); sh.hidden = true; sheetOpen = null; return true;
}
// for the phone's back button: close what is open in Studio first
function closeLayer() { if (pipe) { endPipe(false); return true; } if (editing) { closeEditor(); return true; } if (closeSheet()) return true; if (sel) { sel = null; sync(); draw(); return true; } return false; }

/* the text editor, over the picture */
function openEditor(l) {
  closeSheet();
  editing = l; sel = l;
  const ed = $('#st-edit'); ed.hidden = false; $('.sx', screen).classList.add('writing');
  $('#st-text').value = l.text || '';
  openTray('font');
  syncEditor(); draw(); overKeys();
  setTimeout(() => { const t = $('#st-text'); t.focus(); t.setSelectionRange(t.value.length, t.value.length); }, 30);
}
function closeEditor() {
  if (!editing) return;
  const l = editing; editing = null;
  $('#st-edit').hidden = true; $('.sx', screen).classList.remove('writing');
  $('#st-text').blur();
  if (!l.text.trim()) { layers = layers.filter(x => x !== l); sel = layers.at(-1) || null; }
  else if (!l.of) fitText(l);
  sync(); draw();
}
function syncEditor() {
  const l = editing || sel; if (!l) return;
  const f = FONTS[l.font] || FONTS.modern, t = $('#st-text');
  // the writing box looks like the text will look on the picture (its colour, box and glow)
  const look = LOOKS[l.look] || LOOKS.classic;
  t.style.fontFamily = f.css; t.style.fontWeight = f.w;
  t.style.background = look.box === 'soft' ? 'rgba(0,0,0,.55)' : look.box === 'paper' ? '#fffdf5' : look.box ? l.color : 'transparent';
  t.style.color = look.box === 'solid' ? (lum(l.color) > 0.6 ? '#111111' : '#ffffff') : look.box === 'soft' ? '#ffffff' : look.box === 'paper' ? '#1a1a1a' : look.neon ? '#ffffff' : l.color;
  t.style.textShadow = look.neon ? `0 0 10px ${l.color}, 0 0 22px ${l.color}` : look.box ? 'none' : '0 1px 6px rgba(0,0,0,.6)';
  t.style.webkitTextStroke = look.outline ? `1px ${l.color}` : '';
  if (look.outline) t.style.color = lum(l.color) > 0.6 ? '#111111' : '#ffffff';
  t.style.textAlign = l.align === 'start' ? 'start' : l.align === 'end' ? 'end' : 'center';
  t.style.fontSize = Math.max(18, Math.min(40, l.size * 330)) + 'px';
  for (const q of ['background', 'color']) t.style.setProperty(q, t.style[q], 'important');   // a page theme painted this box white under white words
  $('#st-align').innerHTML = ic({ start: IC.alS, center: IC.alC, end: IC.alE }[l.align || 'center']);
  $('#st-color-btn u').style.background = l.color;
  $$('#st-looks [data-look]').forEach(b => b.classList.toggle('on', l.look === b.dataset.look));
  $('#st-hk').classList.toggle('off', !harakat);
  $('#st-size-r').value = l.size;
  $$('#st-fonts [data-font]').forEach(b => b.classList.toggle('on', l.font === b.dataset.font));
  textRow?.mark();
}

/* ---------- one row for every colour: the dropper, any colour, the picture's own colours, then pages to swipe ---------- */
const SOFT = ['#fda4af', '#fdba74', '#fde68a', '#bbf7d0', '#a5f3fc', '#c7d2fe', '#f5d0fe'], DEEP = ['#7f1d1d', '#7c2d12', '#14532d', '#0f3d56', '#312e81', '#4b5563', '#d1d5db'];
const PER = 7;
let textRow = null, bgRow = null, pipe = null;
function rowHTML(id) {
  return `<div class="sx-cr" data-row="${id}"><button type="button" class="sx-dip" data-dip aria-label="${L('Take a colour from the picture', 'خذ لونًا من الصورة')}">${ic('<path d="m13.5 7.5 3 3M12 6l6 6M14 8l3.2-3.2a2.1 2.1 0 0 1 3 3L17 11M13 9l-7.6 7.6L4 20l3.4-1.4L15 11"/>')}</button>
    <button type="button" class="sx-any" data-any aria-pressed="false" aria-label="${L('Any colour', 'أي لون')}"><i></i></button>
    <div class="sx-mid"><div class="sx-pages" id="${id}"></div><div class="sx-dots" aria-hidden="true"></div><div class="sx-spec" dir="ltr" hidden><i></i></div></div></div>`;
}
const hex2 = (...c) => '#' + c.map(x => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');
// the colours that stand out most in the photo or video on the page
function picColours() {
  const m = mediaOf(); if (!m || !m.w) return [];
  try {
    const c = document.createElement('canvas'); c.width = c.height = 48; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(m.el, 0, 0, 48, 48);
    const d = g.getImageData(0, 0, 48, 48).data, by = new Map();
    for (let i = 0; i < d.length; i += 4) { const k = (d[i] >> 5) << 6 | (d[i + 1] >> 5) << 3 | d[i + 2] >> 5, b = by.get(k) || [0, 0, 0, 0]; b[0]++; b[1] += d[i]; b[2] += d[i + 1]; b[3] += d[i + 2]; by.set(k, b); }
    const all = [...by.values()].map(([n, r, v, b]) => { const q = [r / n, v / n, b / n]; return { q, s: Math.sqrt(n) * (1 + (Math.max(...q) - Math.min(...q)) / 60) }; }).sort((a, b) => b.s - a.s), out = [];
    for (const x of all) { if (out.length === PER - 2) break; if ([[0, 0, 0], [255, 255, 255], ...out].every(o => Math.hypot(...o.map((v, i) => v - x.q[i])) > 44)) out.push(x.q); }
    return out.map(q => hex2(...q));
  } catch { return []; }
}
// the colours he chose himself come back next time
const mine = () => store.get('studioMine', []), keepMine = c => store.set('studioMine', [c, ...mine().filter(x => x !== c)].slice(0, PER));
function colourRow(id, o) {
  const pages = $('#' + id), row = pages.closest('.sx-cr'), dots = $('.sx-dots', row), spec = $('.sx-spec', row), key = id === 'st-bgs' ? 'bg' : 'color';
  const any = $('[data-any]', row), step = () => $$('i', dots).forEach((d, i) => d.classList.toggle('on', i === Math.round(Math.abs(pages.scrollLeft) / Math.max(1, pages.clientWidth))));
  const strip = on => { spec.hidden = !on; pages.style.visibility = dots.style.visibility = on ? 'hidden' : ''; any.setAttribute('aria-pressed', on); };
  const me = {
    fill() {
      const list = [...o.first(), ...mine(), ...o.rest.flat()].filter((c, i, a) => a.indexOf(c) === i && !(c === '#000000' && a[0] === 'black')), n = Math.ceil(list.length / PER);
      pages.innerHTML = Array.from({ length: n }, (_, p) => `<div class="sx-pg">${list.slice(p * PER, p * PER + PER).map(c => `<button type="button" data-${key}="${c}" aria-label="${L('colour', 'لون')} ${c}"><i style="background:${BGS[c] ? `linear-gradient(135deg,${BGS[c].join(',')})` : c}"></i></button>`).join('')}</div>`).join('');
      dots.innerHTML = '<i></i>'.repeat(n); strip(false);
      $$('button', pages).forEach(b => b.onclick = () => { snap(); o.set(b.dataset[key]); me.mark(); });
      pages.scrollLeft = 0; step(); me.mark();
    },
    mark() { const now = o.now(); $$('button', pages).forEach(b => b.classList.toggle('on', b.dataset[key] === now)); },
  };
  pages.addEventListener('scroll', step, { passive: true });
  any.onclick = () => strip(spec.hidden);
  $('[data-dip]', row).onclick = () => startPipe({ now: o.now, set: o.set, done: c => { keepMine(c); me.fill(); } });
  // any colour at all: along the strip the hue, up and down lighter and darker
  let held = null;
  const at = e => {
    const r = spec.getBoundingClientRect(), x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), y = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)), l = .95 - .87 * y, a = Math.min(l, 1 - l), f = n => { const k = (n + x * 12) % 12; return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); };
    held = hex2(f(0), f(8), f(4)); Object.assign(spec.firstElementChild.style, { left: x * 100 + '%', top: y * 100 + '%', background: held }); o.set(held);
  };
  spec.onpointerdown = e => { snap(); try { spec.setPointerCapture(e.pointerId); } catch {} at(e); };
  spec.onpointermove = e => { if (held) at(e); };
  spec.onpointerup = spec.onpointercancel = () => { if (held) keepMine(held); held = null; };
  return me;
}
// which tray stands over the tools
function openTray(t) {
  $$('#st-tray [data-tray]').forEach(x => x.hidden = x.dataset.tray !== t); $$('#st-edit [data-tool]').forEach(b => { b.classList.toggle('on', b.dataset.tool === t); b.setAttribute('aria-pressed', b.dataset.tool === t); });
  if (t === 'color') textRow.fill(); else $('#st-tray [data-tray="' + t + '"] .on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
}
// the tools stand just above the phone's keyboard
function overKeys() { const vv = window.visualViewport, ed = $('#st-edit'); if (!vv || !ed || !editing || Math.abs(vv.scale - 1) > .02) return; ed.style.bottom = 'auto'; ed.style.top = vv.offsetTop + 'px'; ed.style.height = vv.height + 'px'; }
/* the dropper: slide over the picture, the drop shows the colour and the text (or the page) takes it at once; lifting the finger keeps it */
function startPipe(o) {
  const cv = $('#st-canvas'), c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  pipe = { ...o, was: o.now(), g, W: c.width, H: c.height, on: false, x: .5, y: .5, shot: true };
  paint(g, c.width, c.height, true); pipe.shot = false;   // the picture without the text that is being coloured
  snap(); $('#st-text').blur(); $('#st-edit').classList.add('away'); $('#st-pipe').hidden = false; $('#st-pipe').classList.remove('going'); $('.sx', screen).classList.add('piping'); draw(); placePipe();
}
function placePipe() {
  const r = $('#st-canvas').getBoundingClientRect(), q = $('#st-pipe').getBoundingClientRect(), x = r.left - q.left + pipe.x * r.width, y = r.top - q.top + pipe.y * r.height, low = y < 130;
  const px = Math.max(0, Math.min(pipe.W - 3, Math.round(pipe.x * pipe.W) - 1)), py = Math.max(0, Math.min(pipe.H - 3, Math.round(pipe.y * pipe.H) - 1)), d = pipe.g.getImageData(px, py, 3, 3).data, s = [0, 0, 0];
  for (let i = 0; i < 36; i += 4) for (let k = 0; k < 3; k++) s[k] += d[i + k] / 9;
  pipe.c = hex2(...s); Object.assign($('#st-ring').style, { left: x + 'px', top: y + 'px', background: pipe.c }); Object.assign($('#st-drop').style, { left: x + 'px', top: y + 'px', background: pipe.c }); $('#st-drop').classList.toggle('low', low);
}
function pipeMove(e) {
  if (!pipe) return; if (e.type === 'pointerdown') { pipe.on = true; $('#st-pipe').classList.add('going'); try { e.target.setPointerCapture?.(e.pointerId); } catch {} } e.preventDefault();
  const r = $('#st-canvas').getBoundingClientRect(); pipe.x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); pipe.y = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
  placePipe(); pipe.set(pipe.c);
}
function endPipe(keep) {
  const p = pipe; pipe = null; $('#st-pipe').hidden = true; $('.sx', screen).classList.remove('piping'); $('#st-edit').classList.remove('away');
  if (keep) { p.set(p.c); p.done(p.c); } else { p.set(p.was); history.pop(); }
  sync(); draw(); if (editing) $('#st-text').focus({ preventScroll: true });
}

// the picture fills the space between the top and bottom bars, keeping its shape
function fit() {
  const wrap = $('#st-wrap'), stage = $('#st-stage'); if (!wrap || !stage) return;
  const [W, H] = SIZES[size];
  const railW = 76, availW = Math.max(160, stage.clientWidth - railW), availH = Math.max(200, stage.clientHeight);
  const k = Math.min(availW / W, availH / H);
  wrap.style.width = Math.floor(W * k) + 'px'; wrap.style.height = Math.floor(H * k) + 'px';
}

function sync() {
  const [W, H] = SIZES[size];
  const cv = $('#st-canvas'); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  fit();
  $$('#st-size button').forEach(b => b.classList.toggle('on', b.dataset.k === size));
  const m = mediaOf(), film = bg.kind === 'video';
  bgRow?.mark();
  $('#st-bg-h').textContent = !m ? L('Background colour', 'لون الخلفية') : film ? L('Colour around the video', 'اللون حول الفيديو') : L('Colour around the photo', 'اللون حول الصورة');
  $('#st-pick').hidden = !!m; $('#st-mb').hidden = !m; $('#st-mb-ic').innerHTML = ic(film ? IC.film : IC.photo);
  $('#st-mb-t').textContent = $('#st-m-h').textContent = film ? L('Video', 'الفيديو') : L('Photo', 'الصورة'); $('#st-rmbg').textContent = film ? L('Remove the video', 'أزل الفيديو') : L('Remove the photo', 'أزل الصورة');
  if (m) { const at = placeOf(m, W, H); $('#st-fit').classList.toggle('on', at.mode === 'fit'); $('#st-fill').classList.toggle('on', at.mode === 'fill'); }
  $('#st-undo').disabled = !history.length;
  $('#st-export').textContent = bg.kind === 'video' ? 'Save video' : 'Save image';
  $('#st-trim').hidden = bg.kind !== 'video';
  $('#st-subs').hidden = bg.kind !== 'video';
  $('#st-hint').hidden = layers.length > 0;
  const n = saved().length, nb = $('#st-saved-n'); if (nb) nb.textContent = n ? (AR ? ar(n) : n) : '';
  if (editing) syncEditor();
}
const ar = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);

/* ---------- the list of texts, undo, compare, drafts ---------- */
let history = [], comparing = false, draftId = null;
const state = () => ({ layers: JSON.parse(JSON.stringify(layers)), sel: sel?.id || null, bgKind: bg.kind, bgKey: bg.key });
function snap() { history.push({ ...state(), bg: { ...bg, at: bg.at && { ...bg.at } }, size, trim: { ...trim }, subs }); if (history.length > 40) history.shift(); const u = $('#st-undo'); if (u) u.disabled = false; }
function undo() {
  const s = history.pop(); if (!s) return;
  layers = s.layers; sel = layers.find(l => l.id === s.sel) || null;
  if (bg.video && bg.video !== s.bg.video) bg.video.pause();
  const other = s.bg.video && s.bg.video !== bg.video; bg = s.bg; size = s.size; trim = s.trim; subs = s.subs;
  sync(); if (bg.video) { showTrim(); if (other) thumbs(bg.video); } draw();
}
// is there work on the page that is not in the drafts?
let keptAs = '';
const mark = () => JSON.stringify([layers.map(l => ({ ...l, free: 0 })), size, bg.kind, bg.key, bg.around, bg.at, bg.kind === 'color' ? 0 : [bg.file?.name, bg.file?.size, bg.id], trim]);
const dirty = () => (layers.some(l => l.text.trim()) || bg.kind !== 'color') && mark() !== keptAs;
function discard() { stopVideo(); bg = { kind: 'color', key: 'navy' }; layers = []; sel = null; draftId = null; subs = null; history = []; keptAs = ''; status(''); sync(); draw(); }
function leave() { sel = null; sync(); draw(); stopVideo(); playIcon(); window.JundBack?.(); }
function renderLayers() {
  const box = $('#st-layers'); if (!box) return;
  box.innerHTML = layers.length ? layers.map((l, i) => `<div class="st-layer ${l === sel ? 'on' : ''}"><button type="button" class="st-lt" data-li="${i}" dir="auto">${esc((l.text || '').split('\n')[0].slice(0, 40) || '(empty)')}</button><button type="button" class="x ghost small" data-lx="${i}" aria-label="Delete this text">×</button></div>`).join('')
    : '<span class="muted" style="font-size:.88rem">No text yet. Tap “+ Add text”.</span>';
  $$('[data-li]', box).forEach(b => b.onclick = () => { sel = layers[+b.dataset.li]; $('#st-text').value = sel.text; sync(); draw(); });
  $$('[data-lx]', box).forEach(b => b.onclick = () => { snap(); const l = layers[+b.dataset.lx]; layers = layers.filter(x => x !== l); if (sel === l) sel = layers.at(-1) || null; $('#st-text').value = sel?.text || ''; sync(); draw(); });
}
// drafts live in the phone's own storage (photos are kept smaller)
const DB = () => new Promise((res, rej) => { const r = indexedDB.open('daftar-studio', 1); r.onupgradeneeded = () => r.result.createObjectStore('drafts', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const tx = async (mode, fn) => { const db = await DB(); return new Promise((res, rej) => { const t = db.transaction('drafts', mode); const r = fn(t.objectStore('drafts')); t.oncomplete = () => res(r?.result); t.onerror = () => rej(t.error); }); };
// a draft keeps the video itself too (the phone's own storage), when there is room; the answer says whether everything was kept
async function saveDraft() {
  let img = null;
  if (bg.kind === 'image') {
    const k = Math.min(1, 1440 / Math.max(bg.img.naturalWidth, bg.img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(bg.img.naturalWidth * k); c.height = Math.round(bg.img.naturalHeight * k);
    c.getContext('2d').drawImage(bg.img, 0, 0, c.width, c.height); img = c.toDataURL('image/jpeg', 0.85);
  }
  const [W, H] = SIZES[size], t = document.createElement('canvas'); t.width = 216; t.height = Math.round(216 * H / W);
  paint(t.getContext('2d'), t.width, t.height, false);
  draftId ||= 'D' + Date.now().toString(36);
  const d = { v: 2, id: draftId, date: new Date().toISOString(), size, bgKey: bg.kind === 'color' ? bg.key : 'navy', around: bg.around || '', at: bg.at || null, img, video: bg.kind === 'video', trim: { ...trim }, subs, layers: JSON.parse(JSON.stringify(layers)), thumb: t.toDataURL('image/jpeg', 0.7) };
  let all = true;
  try {
    if (bg.file) {
      const room = await navigator.storage?.estimate?.().then(e => e.quota - e.usage, () => Infinity) ?? Infinity;
      if (room < bg.file.size * 1.2) throw new Error('no room');
      if (bg.file.size > 2e7) status('Saving the draft with its video…');
    }
    await tx('readwrite', s => s.put({ ...d, file: bg.file || null }));
  } catch (e) {
    if (!bg.file) { status('✗ The draft could not be saved: ' + (e?.message || e)); return false; }
    all = false; await tx('readwrite', s => s.put(d));
  }
  keptAs = mark();
  status(all ? '✓ Draft saved.' : '✓ Draft saved without its video: the phone has no room for it. Pick the video again when you open the draft.');
  renderDrafts();
  return all;
}
async function renderDrafts() {
  const box = $('#st-drafts'); if (!box) return;
  let list = []; try { list = (await tx('readonly', s => s.getAll())) || []; } catch {}
  list.sort((a, b) => b.date.localeCompare(a.date));
  box.innerHTML = list.length ? `<div class="st-drafts">${list.map(d => `<div class="st-draft"><button type="button" data-do="${d.id}"><img src="${d.thumb}" alt=""></button><small>${new Date(d.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</small><button type="button" class="x ghost small" data-dx="${d.id}" aria-label="Delete draft">×</button></div>`).join('')}</div>`
    : '<span class="muted" style="font-size:.88rem">Tap “Save draft” to keep your work and finish it later.</span>';
  $$('[data-do]', box).forEach(b => b.onclick = async () => {
    const d = list.find(x => x.id === b.dataset.do); snap(); stopVideo();
    size = d.size; layers = JSON.parse(JSON.stringify(d.layers)); sel = null; draftId = d.id; subs = d.subs || null;
    const kept = () => { sync(); draw(); keptAs = mark(); };
    // drafts from before (no version) had their photo filling the page: they stay as they were
    const at = d.at || (d.v ? null : { mode: 'fill', auto: false, z: 1, x: 0.5, y: 0.5 });
    bg = { kind: 'color', key: d.bgKey };
    if (d.img) { const im = new Image(); im.onload = () => { bg = { kind: 'image', img: im, id: d.id, around: d.around, at }; kept(); }; im.src = d.img; }
    else if (d.file) openVideo(d.file, { size: d.size, at, around: d.around, trim: d.trim, subs: d.subs, done: kept });
    closeSheet(); kept();
    if (d.video && !d.file) status('This draft had a video: pick it again with “Photo or video”.');
  });
  $$('[data-dx]', box).forEach(b => b.onclick = async () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = trAr('Delete?'); return; } await tx('readwrite', s => s.delete(b.dataset.dx)); if (draftId === b.dataset.dx) draftId = null; renderDrafts(); });
}

function addLayer(o) {
  if (layers.length || o.text) snap();
  const l = { id: newId(), text: o.text ?? 'اكتب هنا', look: o.look || 'classic', font: o.font || LOOKS[o.look || 'classic'].font,
    color: o.color || '#ffffff', size: o.size || 0.075, align: o.align || 'center', x: 0.5, y: 0.4 + (layers.length % 3) * 0.12, wrap: o.wrap || 0.84, rot: o.rot || 0 };
  layers.push(l); fitText(l); sel = l; sync(); draw();
  return l;
}
// a long text is made smaller until all of it (and its translation) fits on the picture
function fitText(base) {
  const tr = layers.filter(x => x.of === base.id);
  for (let i = 0; i < 24; i++) {
    const h = hOf(base) + tr.reduce((a, t) => a + hOf(t) + 0.025, 0);
    if (h <= 0.86 || base.size <= 0.03) break;
    base.size = Math.max(0.03, base.size * 0.9); placeTr(base);
  }
  const h = hOf(base) + tr.reduce((a, t) => a + hOf(t) + 0.025, 0);
  // keep the whole block inside the picture
  const top = base.y - hOf(base) / 2;
  if (top < 0.06 || top + h > 0.94) { base.y = Math.max(0.06, Math.min(0.94 - h, top)) + hOf(base) / 2; placeTr(base); }
}

/* ---------- media ---------- */
function stopVideo() { if (bg.video) bg.video.pause(); }   // its address is kept, so Undo can bring the video back
function loadMedia(f) {
  closeSheet();
  if ((f.type || '').startsWith('video/') || /\.(mp4|mov|webm|3gp)$/i.test(f.name)) { snap(); stopVideo(); openVideo(f); }
  else {
    snap(); stopVideo(); const url = URL.createObjectURL(f);
    // photos from phone cameras can be very big: make a copy of at most 2400 px, so every phone can draw it
    status('Opening the picture…');
    openPicture(f, url).then(img => {
      bg = { kind: 'image', img, id: newId(), around: bg.around }; sync(); draw(); status('');
      $('#st-canvas')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }).catch(() => {
      const heic = /heic|heif/i.test(f.type + f.name);
      const msg = heic ? '✗ This HEIC photo could not be converted. Take a screenshot of it and use that.' : '✗ This picture cannot be opened. Try another photo, or a screenshot of it.';
      status(msg); window.JundCal?.toast(msg, 6000); window.JundReport?.problem('studio photo failed: ' + (f.type || 'no type') + ' ' + Math.round(f.size / 1024) + 'KB');
    });
  }
}
// was: what a draft kept about its video (shape of the page, place, colour around it, the chosen part, subtitles)
function openVideo(f, was = null) {
    const url = URL.createObjectURL(f), v = document.createElement('video');
    v.src = url; v.playsInline = true; v.preload = 'auto'; v.muted = true; v.crossOrigin = 'anonymous';
    v.onloadedmetadata = async () => {
      // some videos say "unknown length" at first: ask the player for the real end before setting the part to keep
      if (!Number.isFinite(v.duration) || !v.duration) { v.currentTime = 1e7; await new Promise(r => { v.ondurationchange = r; setTimeout(r, 3000); }); v.currentTime = 0; }
      trim = was?.trim?.end ? { start: was.trim.start, end: Math.min(v.duration, was.trim.end) } : { start: 0, end: v.duration };
      for (const id of ['st-t0', 'st-t1']) $('#' + id).max = String(v.duration);
      $('#st-t0').value = String(trim.start); $('#st-t1').value = String(trim.end);
      // the page: a 4:5 video gets a 4:5 page, every other one a whole phone screen. A wide video is seen whole, with room above and below to write
      const r = v.videoWidth / v.videoHeight; size = was?.size || (r >= 0.7 && r < 0.9 ? 'post' : 'story');
      bg = { kind: 'video', video: v, file: f, around: was ? was.around : bg.around, at: was?.at || null }; subs = was?.subs || null; sync(); showTrim(); v.currentTime = trim.start + 0.05; was?.done?.();
      requestAnimationFrame(() => thumbs(v));
    };
    v.onseeked = () => { draw(); head(); };
    v.onpause = v.onplay = playIcon;
    v.onerror = () => status('✗ This video cannot be opened here. Try an MP4 file.');
}
// iPhone and some Android cameras save photos as HEIC, which browsers cannot open: turn them into JPG here, on the phone
const isHeic = f => /hei[cf]/i.test(f.type || '') || /\.hei[cf]$/i.test(f.name || '');
function loadHeicTool() {
  if (window.heic2any) return Promise.resolve(window.heic2any);
  return loadHeicTool.p ||= new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = 'vendor/heic2any.min.js'; sc.onload = () => window.heic2any ? ok(window.heic2any) : no(new Error('no converter')); sc.onerror = no; document.head.appendChild(sc); });
}
async function fromHeic(f) {
  const conv = await loadHeicTool();
  const out = await conv({ blob: f, toType: 'image/jpeg', quality: 0.9 });
  return Array.isArray(out) ? out[0] : out;
}
async function openPicture(f, url) {
  const MAX = 2400;
  let src = null;
  if (isHeic(f)) { status('Converting the HEIC photo…'); f = await fromHeic(f); URL.revokeObjectURL(url); url = URL.createObjectURL(f); }
  try { src = await createImageBitmap(f); } catch {}
  // a photo with no file type that will not open may still be HEIC
  if (!src && !isHeic(f)) { try { const j = await fromHeic(f); src = await createImageBitmap(j); } catch {} }
  if (!src) src = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = url; });
  const w = src.width || src.naturalWidth, h = src.height || src.naturalHeight;
  if (!w || !h) throw new Error('empty');
  const k = Math.min(1, MAX / Math.max(w, h));
  const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  try { src.close?.(); } catch {}
  URL.revokeObjectURL(url);
  const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.9));
  return await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = URL.createObjectURL(blob); });
}
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function showTrim() {
  $('#st-t0').value = trim.start; $('#st-t1').value = trim.end;
  $('#st-t0v').textContent = fmt(trim.start); $('#st-t1v').textContent = fmt(trim.end);
  const len = trim.end - trim.start;
  $('#st-len').textContent = len > 90 ? L(`${fmt(len)} · Reels are best under 90 s`, `${fmt(len)} · الريلز أفضل تحت ٩٠ ث`) : fmt(len);
  const d = bg.video?.duration || 0; if (!d) return;
  const a = trim.start / d * 100, b = trim.end / d * 100;
  $('#tr-win').style.left = a + '%'; $('#tr-win').style.width = (b - a) + '%';
  $('#tr-dl').style.width = a + '%'; $('#tr-dr').style.left = b + '%';
  $('#tr-h0').setAttribute('aria-valuetext', fmt(trim.start)); $('#tr-h1').setAttribute('aria-valuetext', fmt(trim.end));
  head();
}
const playIcon = () => { const v = bg.video; $('#st-play').textContent = v && !v.paused ? '❚❚' : '▶'; };
function head() {
  const v = bg.video, d = v?.duration || 0; if (!d) return;
  $('#tr-head').style.left = Math.min(100, v.currentTime / d * 100) + '%';
}
function loop() {
  const v = bg.video; if (!v || v.paused) { playIcon(); return; }
  if (v.currentTime >= trim.end) { v.currentTime = trim.start; }   // the part plays round, like WhatsApp's trimmer
  draw(); head(); requestAnimationFrame(loop);
}
// the frames in the strip, taken from a second copy of the video (so the one on screen is not disturbed)
async function thumbs(v) {
  const c = $('#tr-thumbs'), box = $('#tr-strip').getBoundingClientRect();
  const W = Math.max(200, Math.round(box.width || 300)), H = Math.max(36, Math.round(box.height || 48)), dpr = Math.min(2, devicePixelRatio || 1);
  c.width = W * dpr; c.height = H * dpr;
  const x = c.getContext('2d'); x.fillStyle = '#222'; x.fillRect(0, 0, c.width, c.height);
  const n = Math.max(6, Math.min(14, Math.round(W / (H * 0.62)))), w = c.width / n;
  const t = document.createElement('video'); t.muted = true; t.playsInline = true; t.preload = 'auto'; t.src = v.src;
  try {
    await new Promise((ok, no) => { t.onloadeddata = ok; t.onerror = no; setTimeout(ok, 6000); });
    for (let i = 0; i < n; i++) {
      if (bg.video !== v) return;   // another video was chosen
      t.currentTime = Math.min(v.duration - 0.05, (i + 0.5) * v.duration / n);
      await new Promise(ok => { t.onseeked = ok; setTimeout(ok, 1500); });
      const r = t.videoWidth / t.videoHeight || 1, sw = Math.min(t.videoWidth, t.videoHeight * (w / c.height)), sh = sw / (w / c.height);
      try { x.drawImage(t, (t.videoWidth - sw) / 2, (t.videoHeight - Math.min(sh, t.videoHeight)) / 2, sw, Math.min(sh, t.videoHeight), i * w, 0, w + 1, c.height); } catch {}
      void r;
    }
  } catch {} finally { t.removeAttribute('src'); t.load(); }
}
// dragging the handles, and tapping the strip to jump
function trimmer() {
  const strip = $('#tr-strip');
  const at = e => { const b = strip.getBoundingClientRect(), d = bg.video?.duration || 0; return Math.max(0, Math.min(d, (e.clientX - b.left) / b.width * d)); };
  const MIN = 0.5;
  const set = (which, t) => {
    const d = bg.video?.duration || 0; if (!d) return;
    if (which === 0) trim.start = Math.max(0, Math.min(t, trim.end - MIN));
    else trim.end = Math.min(d, Math.max(t, trim.start + MIN));
    const v = bg.video; if (!v.paused) v.pause();
    v.currentTime = which === 0 ? trim.start : trim.end; showTrim();
  };
  for (const [id, which] of [['tr-h0', 0], ['tr-h1', 1]]) {
    const h = $('#' + id);
    h.onpointerdown = e => {
      e.preventDefault(); e.stopPropagation(); h.setPointerCapture(e.pointerId); h.classList.add('on');
      h.onpointermove = m => set(which, at(m));
      h.onpointerup = h.onpointercancel = () => { h.onpointermove = null; h.classList.remove('on'); };
    };
    h.onkeydown = e => { const k = { ArrowLeft: -0.5, ArrowRight: 0.5, ArrowDown: -0.5, ArrowUp: 0.5 }[e.key]; if (k) { e.preventDefault(); set(which, (which ? trim.end : trim.start) + k); } };
  }
  strip.onpointerdown = e => {
    if (e.target.classList.contains('tr-h') || !bg.video) return;
    const v = bg.video, t = at(e);
    v.currentTime = Math.max(trim.start, Math.min(trim.end - 0.05, t)); head();
    strip.onpointermove = m => { v.currentTime = Math.max(trim.start, Math.min(trim.end - 0.05, at(m))); head(); };
    strip.setPointerCapture(e.pointerId);
    strip.onpointerup = strip.onpointercancel = () => { strip.onpointermove = null; };
  };
}

/* ---------- drawing ---------- */
const boxes = new Map();
// the photo or video on the page. at = { mode, z, x, y, auto }: 'fit' shows all of it, 'fill' covers the page, 'hand' is where his
// fingers put it (z: how much bigger than "all of it"; x, y: its middle, as parts of the page). auto: chosen by the app, so it
// is worked out again when the page changes its shape: filled when little is lost, otherwise all of it is shown
const mediaOf = () => bg.kind === 'image' ? { el: bg.img, w: bg.img.naturalWidth, h: bg.img.naturalHeight } : bg.kind === 'video' ? live || { el: bg.video, w: bg.video.videoWidth, h: bg.video.videoHeight } : null;
let live = null;   // while the video is being made: { el, w, h, t }, the picture taken from the file and its second
const zFill = (m, W, H) => Math.max(W / m.w, H / m.h) / Math.min(W / m.w, H / m.h);
function placeOf(m, W, H) {
  const at = bg.at ||= { mode: 'fit', z: 1, x: 0.5, y: 0.5, auto: true }, z = zFill(m, W, H);
  if (at.auto) at.mode = 1 - 1 / z > 0.12 ? 'fit' : 'fill';
  if (at.mode !== 'hand') { at.z = at.mode === 'fill' ? z : 1; at.x = at.y = 0.5; }
  return at;
}
function setPlace(mode) { const m = mediaOf(); if (!m) return; bg.at = { mode, z: 1, x: 0.5, y: 0.5, auto: false }; sync(); draw(); }
function mediaBox(m, W, H) { const at = placeOf(m, W, H), k = Math.min(W / m.w, H / m.h) * at.z, w = m.w * k, h = m.h * k; return { x: at.x * W - w / 2, y: at.y * H - h / 2, w, h }; }
function backdrop(ctx, key, W, H) { const c = BGS[key] || (/^#[\da-f]{6}$/i.test(key) ? [key, key] : BGS.navy), g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, c[0]); g.addColorStop(1, c[1]); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
function lum(hex) { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; }
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); ctx.fill(); }
function wrap(ctx, text, maxW) {
  const out = [];
  for (const para of String(text).split('\n')) {
    const words = para.split(/\s+/); let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t;
    }
    out.push(line);
  }
  return out;
}
function drawLayer(ctx, l, W, H, showSel) {
  const look = LOOKS[l.look] || LOOKS.classic, font = FONTS[l.font] || FONTS.modern;
  const px = Math.round(l.size * W), rtl = isAr(l.text), txt = shown(l);
  ctx.save();
  if (l.rot) { ctx.translate(l.x * W, l.y * H); ctx.rotate(l.rot); ctx.translate(-l.x * W, -l.y * H); }
  ctx.font = `${font.w} ${px}px ${font.css}`;
  ctx.direction = rtl ? 'rtl' : 'ltr';
  ctx.textBaseline = 'middle';
  const lines = wrap(ctx, txt || ' ', W * (l.wrap || 0.84));
  const lh = px * (l.font === 'naskh' || l.font === 'ruqaa' ? 1.55 : 1.3);
  const widths = lines.map(t => ctx.measureText(t).width);
  const maxW = Math.max(...widths, 10), totalH = lh * lines.length;
  const cx = l.x * W, top = l.y * H - totalH / 2;
  const al = l.align === 'center' ? 'center' : (l.align === 'start') !== rtl ? 'left' : 'right';
  const xFor = w => al === 'center' ? cx - w / 2 : al === 'left' ? cx - maxW / 2 : cx + maxW / 2 - w;
  const padX = px * 0.38, padY = px * 0.16;
  // boxes behind each line, like Instagram
  if (look.box) {
    const fill = look.box === 'soft' ? 'rgba(0,0,0,.55)' : look.box === 'paper' ? '#fffdf5' : l.color;
    ctx.fillStyle = fill;
    lines.forEach((t, i) => { if (!t.trim()) return; rr(ctx, xFor(widths[i]) - padX, top + i * lh - padY / 2, widths[i] + padX * 2, lh + padY, px * 0.28); });
  }
  let fill = l.color;
  if (look.box === 'solid') fill = lum(l.color) > 0.6 ? '#111111' : '#ffffff';
  if (look.box === 'soft') fill = '#ffffff';
  if (look.box === 'paper') fill = '#1a1a1a';
  if (look.neon) { ctx.shadowColor = l.color; ctx.shadowBlur = px * 0.55; fill = '#ffffff'; }
  else if (!look.box) { ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = px * 0.18; ctx.shadowOffsetY = px * 0.04; }
  ctx.textAlign = 'left';
  ctx.direction = 'ltr';  // we place each line ourselves; the text inside still shapes right to left
  lines.forEach((t, i) => {
    const y = top + i * lh + lh / 2;
    ctx.save(); ctx.direction = rtl ? 'rtl' : 'ltr'; ctx.textAlign = rtl ? 'right' : 'left';
    const x = rtl ? xFor(widths[i]) + widths[i] : xFor(widths[i]);
    if (look.outline) { ctx.lineJoin = 'round'; ctx.lineWidth = px * 0.12; ctx.strokeStyle = l.color; ctx.shadowBlur = 0; ctx.strokeText(t, x, y); ctx.fillStyle = lum(l.color) > 0.6 ? '#111' : '#fff'; ctx.fillText(t, x, y); }
    else { ctx.fillStyle = fill; ctx.fillText(t, x, y); if (look.neon) { ctx.shadowBlur = px * 0.2; ctx.fillText(t, x, y); } }
    ctx.restore();
  });
  ctx.restore();
  const b = { x: cx - maxW / 2 - padX, y: top - padY, w: maxW + padX * 2, h: totalH + padY * 2 };
  return b;   // the frame and handles of the chosen text are drawn over the picture (placeSel), never into it
}
function paint(ctx, W, H, showSel) {
  ctx.clearRect(0, 0, W, H);
  const m = mediaOf();
  backdrop(ctx, m ? bg.around || 'black' : bg.key, W, H);
  if (m && (bg.kind === 'image' || live || bg.video.readyState >= 2)) { const b = mediaBox(m, W, H); ctx.drawImage(m.el, b.x, b.y, b.w, b.h); }
  if (comparing && showSel) return;
  // the text being written is shown in the writing box instead, like Instagram
  for (const l of layers) { if (showSel && l === editing && (!pipe || pipe.shot)) continue; boxes.set(l.id, drawLayer(ctx, l, W, H, showSel && l === sel)); }
  if (bg.kind === 'video' && subs?.cues?.length) {
    const t = live ? live.t : bg.video.currentTime, c = subs.cues.find(x => t >= x.s && t < x.e);
    if (c) {
      const base = { id: '__sub', look: subs.look || 'soft', color: '#ffffff', size: subs.size || 0.042, align: 'center', x: 0.5, wrap: 0.9 };
      const a = c.t && subs.mode !== 'tr' ? { ...base, id: '__sub1', text: c.t, font: J.langOf(c.t) === 'ar' ? 'modern' : 'modern', y: subs.y || 0.8 } : null;
      const b = c.tr && subs.mode !== 'orig' ? { ...base, id: '__sub2', text: c.tr, font: 'modern', size: (subs.size || 0.042) * (a ? 0.85 : 1), y: a ? Math.min(0.95, (subs.y || 0.8) + hOf(a) / 2 + 0.04) : (subs.y || 0.8) } : null;
      if (a) drawLayer(ctx, a, W, H, false);
      if (b) drawLayer(ctx, b, W, H, false);
    }
  }
}
function draw(withFrame = true) {
  const cv = $('#st-canvas'); if (!cv) return;
  paint(cv.getContext('2d'), cv.width, cv.height, true);
  if (withFrame) placeSel(); else { const f = $('#st-sel'); if (f) f.hidden = true; }
}

/* ---------- touching the picture: move, pinch to resize and turn, handles for the box, drop on the bin to remove ---------- */
let drag = null, pinch = null, handle = null, mdrag = null;
// the blue lines, as in Instagram: what is being moved holds lightly to the middle of the page, to its margins, to the middle and
// the edges of the other texts, and to the middle of the empty room above and below the video; the line shows what it holds to
const HOLD = 7;   // points on the screen
let guides = { x: null, y: null };
function guide(x, y) {
  const news = (x !== null && x !== guides.x) || (y !== null && y !== guides.y); guides = { x, y };
  const gx = $('#st-gx'), gy = $('#st-gy'); gx.hidden = x === null; gy.hidden = y === null;
  if (x !== null) gx.style.left = x * 100 + '%'; if (y !== null) gy.style.top = y * 100 + '%';
  if (news) try { navigator.vibrate?.(8); } catch {}
}
// lines: [where the line is, how far from the middle of the thing its touching edge is, how much it is preferred]
function hold(v, lines, near) {
  let best = null; for (const [at, off = 0, first = 0] of lines) { const d = Math.abs(v + off - at) - first * near; if (Math.abs(v + off - at) <= near && (!best || d < best.d)) best = { d, at, v: at - off }; }
  return best ? [best.v, best.at] : [v, null];
}
// half the width of the words themselves (the room that boxes() leaves around them is not counted)
const half = (l, W) => { const b = boxes.get(l.id); return b ? (b.w / 2 - ((LOOKS[l.look] || LOOKS.classic).box ? 0 : l.size * W * 0.38)) / W : 0; };
function linesFor(l, W, H) {
  const xs = [[0.5, 0, 1]], ys = [[0.5, 0, 1]], w = l.rot ? 0 : half(l, W);
  if (w) xs.push([0.06, -w], [0.94, w]);
  for (const o of layers) { if (o === l) continue; xs.push([o.x]); ys.push([o.y]); const u = o.rot || !w ? 0 : half(o, W); if (u) xs.push([o.x - u, -w], [o.x + u, w]); }
  const m = mediaOf(); if (m) { const b = mediaBox(m, W, H), top = b.y / H, foot = (b.y + b.h) / H; ys.push([(top + foot) / 2]); if (top > 0.08) ys.push([top / 2]); if (foot < 0.92) ys.push([(1 + foot) / 2]); }
  return { xs, ys };
}
const ptrs = new Map();
function pt(e) { const cv = $('#st-canvas'), r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * cv.width, y: (e.clientY - r.top) / r.height * cv.height }; }
// a point in the text's own frame (the text may be turned)
function local(l, p) {
  const b = boxes.get(l.id); if (!b) return p;
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2, a = -(l.rot || 0), dx = p.x - cx, dy = p.y - cy;
  return { x: cx + dx * Math.cos(a) - dy * Math.sin(a), y: cy + dx * Math.sin(a) + dy * Math.cos(a) };
}
function hitAt(p) {
  return [...layers].reverse().find(l => { const b = boxes.get(l.id), q = local(l, p); const m = 12; return b && q.x >= b.x - m && q.x <= b.x + b.w + m && q.y >= b.y - m && q.y <= b.y + b.h + m; });
}
function overTrash(e) { const t = $('#st-trash'); if (!t || t.hidden) return false; const r = t.getBoundingClientRect(); return e.clientX > r.left - 20 && e.clientX < r.right + 20 && e.clientY > r.top - 20 && e.clientY < r.bottom + 20; }
function down(e) {
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  try { e.target.setPointerCapture?.(e.pointerId); } catch {}
  if (ptrs.size === 2 && !sel && mediaOf()) {   // no text is chosen: two fingers are for the photo or video
    const [a, b] = [...ptrs.values()], cv = $('#st-canvas'), at = placeOf(mediaOf(), cv.width, cv.height); if (!mdrag?.moved) snap();
    pinch = { media: true, d: Math.max(20, Math.hypot(b.x - a.x, b.y - a.y)), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, z: at.z, x: at.x, y: at.y };
    mdrag = null; e.preventDefault(); return;
  }
  if (ptrs.size === 2 && sel) {
    mdrag = null;
    const [a, b] = [...ptrs.values()];
    pinch = { l: sel, d: Math.hypot(b.x - a.x, b.y - a.y), ang: Math.atan2(b.y - a.y, b.x - a.x), size: sel.size, rot: sel.rot || 0 };
    drag = null; $('#st-trash').hidden = true; e.preventDefault(); return;
  }
  const p = pt(e), hit = hitAt(p);
  if (hit) {
    const again = hit === sel;
    sel = hit; snap();
    drag = { l: hit, dx: p.x - hit.x * $('#st-canvas').width, dy: p.y - hit.y * $('#st-canvas').height, moved: false, again, sx: e.clientX, sy: e.clientY };
    sync(); draw(); e.preventDefault();
  } else {   // beside the texts: a tap lets go of the chosen text, a drag moves the photo or video
    const m = mediaOf(), at = m && placeOf(m, $('#st-canvas').width, $('#st-canvas').height);
    mdrag = { m, x: at?.x, y: at?.y, sx: e.clientX, sy: e.clientY, moved: false }; if (m) e.preventDefault();
  }
}
function move(e) {
  if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch?.media && ptrs.size >= 2) {
    const [a, b] = [...ptrs.values()], cv = $('#st-canvas'), r = cv.getBoundingClientRect(), m = mediaOf(); if (!m) return;
    const full = zFill(m, cv.width, cv.height); let k = Math.hypot(b.x - a.x, b.y - a.y) / pinch.d, z = Math.min(8, Math.max(0.3, pinch.z * k));
    for (const s of [1, full]) if (Math.abs(z / s - 1) < 0.04) z = s;   // holds at "all of it" and at "fills the page"
    k = z / pinch.z;
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, px = (pinch.mx - r.left) / r.width, py = (pinch.my - r.top) / r.height;
    const [x, gx] = hold(px + (pinch.x - px) * k + (mx - pinch.mx) / r.width, [[0.5]], HOLD / r.width), [y, gy] = hold(py + (pinch.y - py) * k + (my - pinch.my) / r.height, [[0.5]], HOLD / r.height);
    putMedia(z, x, y); guide(gx, gy); draw(); return;
  }
  if (mdrag) {
    if (!mdrag.m || (!mdrag.moved && Math.hypot(e.clientX - mdrag.sx, e.clientY - mdrag.sy) < 10)) return;
    if (!mdrag.moved) { snap(); mdrag.moved = true; }
    const r = $('#st-canvas').getBoundingClientRect();
    const [x, gx] = hold(mdrag.x + (e.clientX - mdrag.sx) / r.width, [[0.5]], HOLD / r.width), [y, gy] = hold(mdrag.y + (e.clientY - mdrag.sy) / r.height, [[0.5]], HOLD / r.height);
    putMedia(bg.at.z, x, y); guide(gx, gy); draw(false); return;
  }
  if (pinch && ptrs.size >= 2) {
    const [a, b] = [...ptrs.values()], d = Math.hypot(b.x - a.x, b.y - a.y), ang = Math.atan2(b.y - a.y, b.x - a.x);
    pinch.l.size = Math.min(0.24, Math.max(0.02, pinch.size * d / pinch.d));
    let r = pinch.rot + ang - pinch.ang; if (Math.abs(r) < 0.06) r = 0;   // snaps back to straight
    pinch.l.rot = r; draw(); return;
  }
  if (!drag) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 6) return;
  drag.moved = true;
  const p = pt(e), cv = $('#st-canvas'), r = cv.getBoundingClientRect(), to = linesFor(drag.l, cv.width, cv.height), bin = overTrash(e);
  const [x, gx] = hold((p.x - drag.dx) / cv.width, bin ? [] : to.xs, HOLD / r.width), [y, gy] = hold((p.y - drag.dy) / cv.height, bin ? [] : to.ys, HOLD / r.height);
  drag.l.y = Math.min(0.98, Math.max(0.02, y));
  drag.l.x = Math.min(0.98, Math.max(0.02, x));
  guide(gx, gy);
  // each text moves on its own: dragging the Arabic leaves its translation where it is, and the other way round.
  // Once either has been moved by hand, the translation keeps its own place (it is no longer put back under the text).
  drag.l.free = true; for (const t of layers) if (t.of === drag.l.id) t.free = true;
  const tr = $('#st-trash'); tr.hidden = false; tr.classList.toggle('hot', overTrash(e) || bin);
  $('#st-sel').hidden = true;
  draw(false);
}
function up(e) {
  ptrs.delete(e.pointerId); guide(null, null);
  if (mdrag) { const d = mdrag; mdrag = null; if (!d.moved) sel = null; sync(); draw(); return; }
  if (pinch) { if (ptrs.size < 2) pinch = null; sync(); draw(); return; }
  if (!drag) return;
  const d = drag; drag = null;
  const tr = $('#st-trash'), drop = !tr.hidden && overTrash(e); tr.hidden = true; tr.classList.remove('hot');
  if (drop) { removeLayer(d.l); return; }
  // a tap on a text that was already chosen opens it for writing, like Instagram
  if (!d.moved && d.again) { openEditor(d.l); return; }
  sync(); draw();
}
// the photo or video where the fingers put it; exactly in the middle and exactly "all of it" or "full" is that choice again
function putMedia(z, x, y) {
  const cv = $('#st-canvas'), m = mediaOf(), full = zFill(m, cv.width, cv.height), mid = Math.abs(x - 0.5) < 1e-6 && Math.abs(y - 0.5) < 1e-6;
  bg.at = { mode: mid && Math.abs(z - 1) < 1e-6 ? 'fit' : mid && Math.abs(z - full) < 1e-6 ? 'fill' : 'hand', auto: false, z, x: Math.min(1.2, Math.max(-0.2, x)), y: Math.min(1.2, Math.max(-0.2, y)) };
}
function removeLayer(l) {
  layers = layers.filter(x => x !== l && x.of !== l.id);
  if (sel === l) sel = null;
  sync(); draw();
}
// the handles around the chosen text: ↔ makes the box wider or narrower (the text wraps), ⤡ makes the text bigger or smaller
function handleDown(e) {
  if (!sel) return; e.stopPropagation(); e.preventDefault();
  try { e.target.setPointerCapture?.(e.pointerId); } catch {} snap();
  const b = boxes.get(sel.id), r = $('#st-canvas').getBoundingClientRect(), k = r.width / $('#st-canvas').width;
  handle = { kind: e.target.dataset.h, l: sel, x0: e.clientX, y0: e.clientY, wrap: sel.wrap || 0.84, size: sel.size,
    cx: r.left + (b.x + b.w / 2) * k, cy: r.top + (b.y + b.h / 2) * k };
  handle.d0 = Math.hypot(e.clientX - handle.cx, e.clientY - handle.cy);
}
function handleMove(e) {
  if (!handle) return; e.preventDefault();
  const cv = $('#st-canvas'), r = cv.getBoundingClientRect();
  if (handle.kind === 'w') {
    const dx = (e.clientX - handle.x0) * (AR ? -1 : 1);   // the handle sits on the end side (left in Arabic)
    handle.l.wrap = Math.min(0.96, Math.max(0.18, handle.wrap + 2 * dx / r.width));
  } else {
    const d = Math.hypot(e.clientX - handle.cx, e.clientY - handle.cy);
    handle.l.size = Math.min(0.24, Math.max(0.02, handle.size * d / Math.max(20, handle.d0)));
  }
  draw();
}
function handleUp() { if (!handle) return; handle = null; sync(); draw(); }
// the frame with the handles sits on the chosen text
function placeSel() {
  const box = $('#st-sel'); if (!box) return;
  const l = sel, b = l && boxes.get(l.id);
  if (!l || !b || editing || comparing || pipe) { box.hidden = true; return; }
  const cv = $('#st-canvas'), k = cv.getBoundingClientRect().width / cv.width;
  box.hidden = false;
  // the frame stands a little away from the words, and is never lower than its three round handles need, so they do not cover the words or each other
  const px = 12, py = Math.max(8, (68 - b.h * k) / 2);
  Object.assign(box.style, { left: b.x * k - px + 'px', top: b.y * k - py + 'px', width: b.w * k + 2 * px + 'px', height: b.h * k + 2 * py + 'px', transform: `rotate(${l.rot || 0}rad)` });
}

/* ---------- saved texts ---------- */
// a light text colour is shown on a dark tile (and a dark one on a light tile), so it can be read in any theme
const light = c => { const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(String(c || '')); if (!m) return true; const [r, g, b] = m.slice(1).map(h => parseInt(h, 16)); return (r * 299 + g * 587 + b * 114) / 1000 > 150; };
const saved = () => store.get('studioSaved', []);
function saveText(l) {
  const list = saved().filter(x => !(x.text === l.text && x.look === l.look && x.font === l.font && x.color === l.color));
  list.unshift({ id: newId(), text: l.text, look: l.look, font: l.font, color: l.color, size: l.size, align: l.align });
  store.set('studioSaved', list.slice(0, 60));
  J.cloud.putData('studio', { saved: Date.now(), list: store.get('studioSaved', []) }).catch(() => {});
  renderSaved();
}
function renderSaved() {
  const box = $('#st-saved'); if (!box) return;
  const list = saved();
  const nb = $('#st-saved-n'); if (nb) nb.textContent = list.length ? (AR ? ar(list.length) : list.length) : '';
  box.innerHTML = list.length ? list.map(x => `<div class="sx-sv"><button type="button" class="sx-sv-t" data-use="${x.id}" dir="auto" style="font-family:${(FONTS[x.font] || FONTS.modern).css};font-weight:${(FONTS[x.font] || FONTS.modern).w};color:${x.color};background:${light(x.color) ? '#1d1f24' : '#f4f4f6'}">${esc(x.text.slice(0, 400))}</button><button type="button" class="x ghost small" data-rm="${x.id}" aria-label="${L('Remove', 'إزالة')}">×</button></div>`).join('')
    : `<p class="muted">${L('Texts you save appear here. Next time, one tap puts the same text and look back. Tap ☆ while writing to save a text.', 'النصوص التي تحفظها تظهر هنا، وبضغطة واحدة تعود بنفس الشكل. اضغط ☆ أثناء الكتابة لحفظ النص.')}</p>`;
  $$('[data-use]', box).forEach(b => b.onclick = () => { const x = saved().find(s => s.id === b.dataset.use); if (x) { closeSheet(); addLayer({ ...x }); } });
  $$('[data-rm]', box).forEach(b => b.onclick = () => { store.set('studioSaved', saved().filter(s => s.id !== b.dataset.rm)); renderSaved(); });
}

/* ---------- carousel: several slides in one go ---------- */
async function carousel() {
  const slides = $('#st-car').value.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
  if (!slides.length) { $('#st-car-st').textContent = trAr('Write the slides first.'); return; }
  await loadFonts();
  const base = sel || layers[0] || { look: 'classic', font: 'modern', color: '#ffffff', size: 0.07, align: 'center' };
  const keep = layers, keepSel = sel, [W, H] = SIZES[size], files = [];
  for (let i = 0; i < slides.length; i++) {
    layers = [{ ...base, id: 'c' + i, text: slides[i], x: 0.5, y: 0.5, size: slides[i].length > 120 ? 0.05 : slides[i].length > 60 ? 0.06 : base.size }];
    if (slides.length > 1) layers.push({ id: 'n' + i, text: `${i + 1}/${slides.length}`, look: 'classic', font: 'modern', color: '#ffffff', size: 0.03, align: 'center', x: 0.5, y: 0.94 });
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    paint(c.getContext('2d'), W, H, false);
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.93));
    files.push(new File([b], `carousel-${stamp()}-${i + 1}.jpg`, { type: 'image/jpeg' }));
  }
  layers = keep; sel = keepSel; draw();
  if (navigator.canShare?.({ files })) { try { await navigator.share({ files }); $('#st-car-st').textContent = trAr('✓ Shared ' + files.length + ' slides.'); return; } catch (e) { if (e.name === 'AbortError') return; } }
  if (window.JundNative) {
    const r = await window.JundNative.saveAll(files);
    $('#st-car-st').textContent = trAr(r.ok ? `✓ Saved ${files.length} slides in your gallery (${r.where === 'chosen' ? 'the place you chose' : r.where}).` : r.cancelled ? '' : '✗ Could not save: ' + (r.error || ''));
    return;
  }
  for (const f of files) { J.download(f, f.name); await new Promise(r => setTimeout(r, 400)); }
  $('#st-car-st').textContent = trAr(`✓ Saved ${files.length} slides to your downloads.`);
}
async function carouselFromNote() {
  const l = (await J.allLessons()).filter(x => !x.draft).sort((a, b) => b.date.localeCompare(a.date))[0];
  if (!l) { $('#st-car-st').textContent = trAr('Make some notes first.'); return; }
  $('#st-car-st').textContent = trAr('Writing slides from “' + (l.notes?.title || l.unit) + '”…');
  const text = window.JundFeatures.lessonText(l);
  try {
    const r = await J.callServer({ assistant: true, json: false, maxTokens: 2000, system: `Turn these notes into an Instagram carousel of 6 slides, in the same language as the notes. Slide 1 is a hook (max 10 words). Slides 2–5: one clear point each (max 30 words). Slide 6: a short takeaway. Separate slides with one empty line. Only the slide texts, no numbers, no labels. Stay faithful to the notes.`, user: text });
    $('#st-car').value = r.text.trim(); $('#st-car-st').textContent = trAr('✓ Check the slides, then make the carousel.');
  } catch (e) { $('#st-car-st').textContent = trAr('✗ ' + J.errText(e)); }
}

/* ---------- caption bank ---------- */
const caps = () => store.get('captions', []);
function saveCaption(t) {
  store.set('captions', [t, ...caps().filter(x => x !== t)].slice(0, 80));
  J.cloud.putData('captions', { saved: Date.now(), list: caps() }).catch(() => {});
  renderCaps();
}
function renderCaps() {
  const box = $('#st-caps'); if (!box) return;
  const l = caps();
  box.innerHTML = l.length ? l.map((t, i) => `<div class="cap-row"><button type="button" class="cap-t" data-c="${i}" dir="auto">${esc(t)}</button><button type="button" class="x ghost small" data-cx="${i}" aria-label="Remove">×</button></div>`).join('')
    : '<span class="muted">Captions you save, and the ones from post ideas, appear here.</span>';
  $$('[data-c]', box).forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(caps()[+b.dataset.c]); status('✓ Caption copied'); } catch {} });
  $$('[data-cx]', box).forEach(b => b.onclick = () => { const l2 = caps(); l2.splice(+b.dataset.cx, 1); store.set('captions', l2); renderCaps(); });
}

/* ---------- export ---------- */
// the Studio's messages in Arabic when the app is in Arabic
const TX = [
  [/^This draft had a video/, 'كانت في هذه المسودة فيديو: اختره مرة أخرى من «صورة أو فيديو».'],
  [/^Delete\?$/, 'أحذف؟'],
  [/^✓ Draft saved without its video/, '✓ حُفظت المسودة دون الفيديو: لا مساحة له في الهاتف. اختر الفيديو مرة أخرى حين تفتح المسودة.'],
  [/^✓ Draft saved\./, '✓ حُفظت المسودة.'],
  [/^Saving the draft with its video…/, 'تُحفظ المسودة مع الفيديو…'],
  [/^✗ The draft could not be saved/, '✗ تعذّر حفظ المسودة.'],
  [/^✗ This video cannot be opened here/, '✗ لا يمكن فتح هذا الفيديو هنا. جرّب ملف MP4.'],
  [/^Opening the picture…/, 'تُفتح الصورة…'],
  [/^Converting the HEIC photo…/, 'تُحوَّل صورة HEIC…'],
  [/^Write the slides first\./, 'اكتب الشرائح أولًا.'],
  [/^✓ Shared (\d+) slides\./, (m) => `✓ شُورِكت ${m[1]} شرائح.`],
  [/^✓ Saved (\d+) slides in your gallery/, (m) => `✓ حُفظت ${m[1]} شرائح في معرض الصور.`],
  [/^✓ Saved (\d+) slides to your downloads\./, (m) => `✓ حُفظت ${m[1]} شرائح في التنزيلات.`],
  [/^✗ Could not save: /, '✗ تعذّر الحفظ.'],
  [/^Make some notes first — ideas/, 'اكتب ملاحظات أولًا — الأفكار تأتي مما درسته.'],
  [/^Make some notes first\./, 'اكتب ملاحظات أولًا.'],
  [/^Writing slides from “(.*)”…/, (m) => `تُكتب الشرائح من «${m[1]}»…`],
  [/^✓ Check the slides, then make the carousel\./, '✓ راجع الشرائح، ثم اصنع الكاروسيل.'],
  [/^✓ Caption copied/, '✓ نُسخ الوصف'],
  [/^✗ The picture could not be made/, '✗ تعذّر صنع الصورة. حاول مرة أخرى، أو اختر صورة أصغر.'],
  [/^✓ Shared\.$/, '✓ شُورِكت.'],
  [/^✗ This phone cannot make videos in the app/, '✗ هذا الهاتف لا يصنع الفيديو داخل التطبيق. احفظ الصورة بدلًا منه.'],
  [/^Finishing the video…/, 'يُنهى الفيديو…'],
  [/^⏳ Translating…/, '⏳ تُترجم…'],
  [/^✓ Translation added under your text/, '✓ أُضيفت الترجمة تحت نصك — اسحبها حيث تشاء.'],
  [/^Reading your week…/, 'يُقرأ أسبوعك…'],
  [/^✓ The hook is on the picture/, '✓ الجملة الافتتاحية على الصورة؛ والوصف منسوخ ومحفوظ.'],
  [/^Thinking… (\d+) words/, (m) => `يفكّر… ${m[1]} كلمة`],
];
const trAr = t => { if (!AR || !t) return t; for (const [re, a] of TX) { const m = re.exec(t); if (m) return typeof a === 'function' ? a(m) : a; } return t; };
let statusTimer = 0;
function status(t) {
  const s = $('#st-status'); if (!s) return;
  s.textContent = trAr(t); clearTimeout(statusTimer);
  // work in progress ("…", "⏳") stays until replaced; anything else clears itself after a few seconds
  if (t && !/…$|^⏳/.test(String(t).trim())) statusTimer = setTimeout(() => { s.textContent = ''; }, 7000);
}
async function deliver(blob, name, share) {
  const file = new File([blob], name, { type: blob.type });
  if (!blob || !blob.size) { status('✗ The picture could not be made. Try again, or pick a smaller photo.'); return; }
  if (share && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); status('✓ Shared.'); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const r = await J.download(blob, name);
  if (r?.ok === false) { status(r.cancelled ? '' : '✗ Could not save: ' + (r.error || 'unknown problem')); return; }
  status(r?.where && r.where !== 'downloads'
    ? `✓ Saved in your gallery (${r.where === 'chosen' ? 'the place you chose' : r.where}). Open Instagram and pick it.`
    : '✓ Saved to your downloads. Open Instagram and pick it from your gallery.');
}
const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
async function exportIt(share) {
  // texts used in an export are kept as "saved" automatically
  layers.filter(l => l.text.trim()).forEach(saveText);
  if (bg.kind !== 'video') {
    const [W, H] = SIZES[size], c = document.createElement('canvas'); c.width = W; c.height = H;
    paint(c.getContext('2d'), W, H, false);
    c.toBlob(b => deliver(b, `jund-studio-${stamp()}.jpg`, share), 'image/jpeg', 0.93);
    return;
  }
  try { await exportVideo(share); }
  catch (e) {
    status('✗ The video could not be made: ' + (e.message || e) + '. Try a shorter part, or save the image.');
    window.JundReport?.problem('studio video: ' + (e.message || e));
  } finally { const p = $('#st-progress'); if (p) p.hidden = true; const b = $('#st-export'); if (b) b.disabled = false; }
}
let audioCtx = null; const audioOf = new WeakMap();   // each video has its own sound (a second video was saved without sound before)
const dg = x => AR ? String(x).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]).replace('.', '٫') : String(x);
const onIphone = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let making = false;
async function exportVideo(share) {
  if (making) return;
  const v = bg.video, [W0, H0] = SIZES[size], W = 720, H = Math.round(H0 * 720 / W0), len = trim.end - trim.start;
  // iPhone lets a video play with its sound only after a tap: it is told now, while the tap is fresh, in case the slower way is needed
  if (v.paused) { v.muted = false; const p = v.play(); v.pause(); p?.catch(() => {}); } else v.pause();
  making = true; $('#st-progress').hidden = false; $('#st-export').disabled = $('#st-share').disabled = true;
  const say = part => { $('#st-progress-text').textContent = L(`Making the video… ${Math.round(part * 100)}% (keep the app open)`, `يُصنع الفيديو… ${dg(Math.round(part * 100))}٪ (أبقِ التطبيق مفتوحًا)`); };
  let lock = null; say(0);
  try {
    lock = await Promise.race([Promise.resolve(navigator.wakeLock?.request('screen')).catch(() => null), new Promise(r => setTimeout(r, 400, null))]);
    let r = null;
    try {
      r = await window.JundVideo?.make({ file: bg.file, start: trim.start, end: trim.end, width: W, height: H, progress: say,
        draw: (ctx, el, t) => { live = { el, w: el.width, h: el.height, t }; try { paint(ctx, W, H, false); } finally { live = null; } } });
      if (r && !(await whole(r, len))) throw new Error('short');
    } catch (e) { r = null; if (!e.soft) window.JundReport?.problem('studio quick video: ' + (e.message || e)); }
    if (!r) { say(0); r = await recordVideo(v, W, H, len, say); }
    const out = r.blob, name = `jund-studio-${stamp()}.${out.type === 'video/mp4' ? 'mp4' : 'webm'}`;
    // the phone's share window opens only for a fresh tap, and that tap is old by now: the finished video is shown with its own buttons
    if (!window.JundNative && (share || onIphone())) readySheet(out, name, len); else await deliver(out, name, share);
  } finally { making = false; live = null; $('#st-share').disabled = false; try { lock?.release?.(); } catch {} }
  draw();
}
// is all of it there? The picture and the length are checked before he is given the video (it once froze after a second, unnoticed)
async function whole(r, len) {
  const pic = r.tracks?.find(t => !t.audio); if (pic && (pic.seconds < len - 0.7 || pic.samples < Math.min(len * 4, 400))) return false;
  const v = document.createElement('video'), url = URL.createObjectURL(r.blob); v.preload = 'metadata'; v.muted = true; v.playsInline = true;
  const d = await new Promise(ok => { v.onloadedmetadata = () => ok(v.duration); v.onerror = () => ok(0); setTimeout(ok, 5000, null); v.src = url; });
  v.removeAttribute('src'); URL.revokeObjectURL(url);
  return d === null || d === Infinity || d > len - 0.7;
}
// the slower way, for a phone or a file the quick one cannot take: the video is played once and recorded
async function recordVideo(v, W, H, len, say) {
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) throw new Error(L('this phone cannot make videos in the app', 'هذا الجوال لا يصنع الفيديو داخل التطبيق'));
  // both must be on the page and in sight: Safari sends no pictures of a hidden canvas, and gives no new ones of a hidden video
  const c = document.createElement('canvas'), hold = document.createElement('div'); c.width = W; c.height = H;
  hold.className = 'st-rec'; hold.setAttribute('aria-hidden', 'true'); hold.append(c, v); ($('#st-wrap') || document.body).append(hold);
  const ctx = c.getContext('2d'); paint(ctx, W, H, false);
  const stream = c.captureStream(30); let watch = 0, cap = 0, tick = 0;
  try {
    try {
      audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
      const audioSrc = audioOf.get(v) || audioCtx.createMediaElementSource(v); audioOf.set(v, audioSrc);
      const dest = audioCtx.createMediaStreamDestination();
      audioSrc.disconnect(); audioSrc.connect(dest); audioSrc.connect(audioCtx.destination);
      dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
      await Promise.race([audioCtx.resume(), new Promise(r => setTimeout(r, 1500))]);
    } catch {}
    const types = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    const mime = types.find(t => MediaRecorder.isTypeSupported(t)) || '';
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000 });
    const chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    const finished = new Promise(r => { rec.onstop = r; });
    v.muted = false;
    await new Promise(r => { v.onseeked = r; setTimeout(r, 4000); v.currentTime = trim.start; });
    v.onseeked = () => { draw(); head(); };
    rec.start(500);
    await v.play();
    await new Promise((res, no) => {
      // the last frame of a video brings no "next frame" call, so the end is also watched by the "ended" event, a timer,
      // and a limit of the clip's length plus 15 seconds. The page is drawn by a clock, never only when the video says it has a new frame
      let done = false, was = -1, still = 0;
      const finish = () => { if (done) return; done = true; v.removeEventListener('ended', finish); res(); };
      v.addEventListener('ended', finish);
      watch = setInterval(() => {
        if (v.ended || v.currentTime >= trim.end - 0.04) return finish();
        // the phone paused the video by itself (a call, another app): it goes on, or says so, instead of a video that stops in the middle
        if (v.currentTime === was) { still++; if (still % 10 === 0) v.play().catch(() => {}); if (still > 60 && !done) { done = true; no(new Error(L('the phone stopped the video in the middle. Keep Mustatar open and try again', 'أوقف الجوال الفيديو في منتصفه. أبقِ مستطر مفتوحًا وحاول مرة أخرى'))); } } else { was = v.currentTime; still = 0; }
      }, 150);
      cap = setTimeout(finish, (len + 15) * 1000);
      tick = setInterval(() => { if (done || v.currentTime >= trim.end) return; paint(ctx, W, H, false); say(Math.max(0, Math.min(1, (v.currentTime - trim.start) / len))); }, 1000 / 30);
    });
    v.pause(); clearInterval(tick); rec.stop(); await finished;
    const type = (mime || 'video/webm').split(';')[0]; let out = new Blob(chunks, { type }); const info = {};
    // the phone records in small pieces with no total length; some players and WhatsApp then show only the first 3 seconds.
    // Rewritten as one ordinary MP4 with its full length (same picture and sound).
    if (type === 'video/mp4' && window.JundMp4) out = await window.JundMp4.fix(out, info);
    const r = { blob: out, tracks: info.tracks };
    if (!(await whole(r, len))) throw new Error(L('only a part of it came out', 'خرج جزء منه فقط'));
    return r;
  } finally { clearInterval(watch); clearInterval(tick); clearTimeout(cap); v.pause(); v.onseeked = () => { draw(); head(); }; stream.getTracks().forEach(t => t.stop()); hold.remove(); }
}
// the finished video: he sees all of it, then shares or saves it
function readySheet(blob, name, len) {
  const d = document.createElement('dialog'), url = URL.createObjectURL(blob), file = new File([blob], name, { type: blob.type }), can = !!navigator.canShare?.({ files: [file] });
  d.className = 'cf-dlg st-ready'; d.dir = AR ? 'rtl' : 'ltr'; d.setAttribute('data-noi18n', '');
  const mb = (blob.size / 1048576).toFixed(1);
  d.innerHTML = `<b class="cf-t">${L('Your video is ready', 'الفيديو جاهز')}</b><video src="${url}" controls playsinline preload="metadata"></video>
    <p class="muted fine">${dg(fmt(len))} · ${L(`${mb} MB`, `${dg(mb)} م.ب`)}${can && onIphone() ? ' · ' + L('To keep it in Photos: Share, then “Save Video”.', 'لحفظه في الصور: مشاركة، ثم «حفظ الفيديو».') : ''}</p>
    <div class="st-subs-status muted fine" id="rd-st" aria-live="polite"></div>
    <div class="cf-b"><button type="button" class="ghost" id="rd-x">${L('Close', 'إغلاق')}</button><button type="button" class="${can ? 'ghost' : 'primary'}" id="rd-save">${L('Save', 'حفظ')}</button>${can ? `<button type="button" class="primary" id="rd-share">${L('Share', 'مشاركة')}</button>` : ''}</div>`;
  document.body.appendChild(d); d.showModal(); d.addEventListener('close', () => { d.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); });
  const st = t => { d.querySelector('#rd-st').textContent = t; }, q = s => d.querySelector(s);
  q('#rd-x').onclick = () => d.close();
  q('#rd-save').onclick = async () => { const r = await J.download(blob, name); st(r?.ok === false ? L('✗ Could not save it.', '✗ تعذّر الحفظ.') : L('✓ Saved to your downloads.', '✓ حُفظ في التنزيلات.')); };
  if (can) q('#rd-share').onclick = async () => {   // nothing before share(): the tap must still be fresh
    try { await navigator.share({ files: [file] }); st(L('✓ Shared.', '✓ تمت المشاركة.')); }
    catch (e) { if (e.name !== 'AbortError') { st(L('✗ The phone did not open the share window. Tap Share again, or Save.', '✗ لم يفتح الجوال نافذة المشاركة. اضغط مشاركة مرة أخرى، أو حفظ.')); window.JundReport?.problem('studio share: ' + (e.name || e)); } }
  };
}

/* ---------- video → its words: the script, and subtitles burned into the video (Arabic, English, or both) ---------- */
let subs = null;   // { mode: 'orig' | 'tr' | 'both', cues: [{ s, e, t, tr }], text, lang }
// the sound of the chosen part, as a small clear 16 kHz mono WAV (much smaller than the video)
async function videoAudio(file, from, to) {
  const buf = await file.arrayBuffer();
  const ac = new (window.AudioContext || window.webkitAudioContext)();
  let audio; try { audio = await ac.decodeAudioData(buf); } finally { try { ac.close(); } catch {} }
  const rate = 16000, s0 = Math.max(0, from), s1 = Math.min(audio.duration, to || audio.duration), n = Math.ceil((s1 - s0) * rate);
  if (n < rate * 0.5) throw new Error(L('This part is too short to have words.', 'هذا الجزء قصير جدًا.'));
  const off = new OfflineAudioContext(1, n, rate), src = off.createBufferSource();
  src.buffer = audio; src.connect(off.destination); src.start(0, s0, s1 - s0);
  const pcm = (await off.startRendering()).getChannelData(0);
  const out = new DataView(new ArrayBuffer(44 + pcm.length * 2)), w = (o, s) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); out.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVE'); w(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, rate, true); out.setUint32(28, rate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); w(36, 'data'); out.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 0x7fff, true);
  return new Blob([out], { type: 'audio/wav' });
}
/* The sound of the chosen part, in pieces the server can hear. Phones often cannot "decode" a whole video in the
   browser (that was the "decoding failed" error), so first the sound is lifted straight out of the file, the same way
   recordings are prepared for notes (no decoding); decoding is only a fallback; the last resort sends the file itself. */
async function soundParts(file, from, to) {
  const keep = p => (p.end == null || p.end > from) && (p.at < (to || Infinity));
  try {
    // long pieces: every cut between pieces can lose the word that falls on it
    const r = await window.JundMedia?.prepare(file, null, null, { pieceSec: 240 });
    if (r?.pieces?.length) {
      const parts = r.pieces.map(p => ({ blob: p.blob, mime: p.mime || 'audio/mp4', at: Number(p.start) || 0, end: p.end })).filter(keep);
      if (parts.length) return parts;
    }
  } catch {}
  try { return [{ blob: await videoAudio(file, from, to), mime: 'audio/wav', at: from }]; } catch {}
  if (file.size <= 95 * 1024 * 1024) return [{ blob: file, mime: file.type || 'video/mp4', at: 0 }];
  throw new Error(L('This video is too big to read here. Trim it shorter, or save it as a smaller video, then try again.', 'هذا الفيديو كبير جدًا. قصّه أقصر أو احفظه بحجم أصغر ثم حاول مرة أخرى.'));
}
// every line stays on screen long enough to read, and until the next one starts when the gap is short,
// so no words flash by unseen (that was "some words are written and some are not")
function steady(cues) {
  cues.sort((a, b) => a.s - b.s);
  for (let i = 0; i < cues.length; i++) {
    const c = cues[i], n = cues[i + 1], words = String(c.t || c.tr || '').split(/\s+/).length;
    const need = Math.max(0.9, words * 0.28);
    if (!(c.e > c.s)) c.e = c.s + need;
    if (c.e - c.s < need) c.e = c.s + need;
    if (n) { if (n.s - c.e < 1.2) c.e = n.s; if (c.e > n.s) c.e = n.s; if (c.e <= c.s) c.e = c.s + 0.3; }
  }
  return cues;
}
// long pieces are cut into short lines that fit on the screen, timed by their length
function cutCues(segs, field) {
  const out = [];
  for (const g of segs) {
    const words = String(g[field] || '').split(/\s+/).filter(Boolean), per = J.langOf(g[field] || '') === 'ar' ? 6 : 7;
    if (words.length <= per + 2) { out.push({ s: g.s, e: g.e, [field]: words.join(' ') }); continue; }
    const parts = []; for (let i = 0; i < words.length; i += per) parts.push(words.slice(i, i + per).join(' '));
    const total = parts.reduce((a, p) => a + p.length, 0); let at = g.s;
    for (const p of parts) { const d = (g.e - g.s) * p.length / total; out.push({ s: at, e: at + d, [field]: p }); at += d; }
  }
  return out;
}
function subsSheet() {
  if (bg.kind !== 'video') return;
  status('');
  const A = AR, d = document.createElement('dialog'); d.className = 'cf-dlg st-subs-dlg'; d.dir = A ? 'rtl' : 'ltr'; d.setAttribute('data-noi18n', '');
  const has = !!subs?.segs;
  d.innerHTML = `<b class="cf-t">${L('Words of this video', 'كلام هذا الفيديو')}</b>
    <p class="muted fine">${L('Mustatar listens to the part you kept, writes what is said, and puts it on the video as subtitles. Saving the video keeps them.', 'يسمع مستطر الجزء الذي أبقيته، ويكتب ما قيل، ويضعه على الفيديو ترجمةً مكتوبة. وحين تحفظ الفيديو تبقى عليه.')}</p>
    <div class="st-subs-opts">
      <label><input type="radio" name="sm" value="orig" ${!subs || subs.mode === 'orig' ? 'checked' : ''}> ${L('Subtitles in the spoken language', 'بلغة الكلام نفسها')}</label>
      <label><input type="radio" name="sm" value="ar" ${subs?.mode === 'tr' && subs.to === 'ar' ? 'checked' : ''}> ${L('Arabic subtitles', 'ترجمة عربية')}</label>
      <label><input type="radio" name="sm" value="en" ${subs?.mode === 'tr' && subs.to === 'en' ? 'checked' : ''}> ${L('English subtitles', 'ترجمة إنجليزية')}</label>
      <label><input type="radio" name="sm" value="both" ${subs?.mode === 'both' ? 'checked' : ''}> ${L('Both: spoken words + translation', 'الاثنان: الكلام + ترجمته')}</label>
    </div>
    <label class="st-subs-row"><span>${L('Look', 'الشكل')}</span><select id="sb-look"><option value="soft">${L('Soft box', 'صندوق شفاف')}</option><option value="box">${L('Strong box', 'صندوق')}</option><option value="classic">${L('Plain with shadow', 'بلا صندوق')}</option></select></label>
    <label class="st-subs-row"><span>${L('Place', 'المكان')}</span><select id="sb-y"><option value="0.8">${L('Bottom', 'أسفل')}</option><option value="0.5">${L('Middle', 'وسط')}</option><option value="0.18">${L('Top', 'أعلى')}</option></select></label>
    <div class="st-subs-status muted fine" id="sb-status"></div>
    <div class="cf-b">${has ? `<button type="button" class="ghost" id="sb-script">${L('Show the script', 'أظهر النص')}</button><button type="button" class="ghost danger" id="sb-off">${L('Remove subtitles', 'احذف الترجمة')}</button>` : `<button type="button" class="ghost" id="sb-x">${L('Cancel', 'إلغاء')}</button>`}<button type="button" class="primary" id="sb-go">${has ? L('Apply', 'طبّق') : L('Make subtitles', 'اصنع الترجمة')}</button></div>`;
  document.body.appendChild(d); d.showModal(); d.addEventListener('close', () => d.remove());
  if (subs?.look) d.querySelector('#sb-look').value = subs.look;
  if (subs?.y) d.querySelector('#sb-y').value = String(subs.y);
  const st = m => { d.querySelector('#sb-status').textContent = m; };
  d.querySelector('#sb-x')?.addEventListener('click', () => d.close());
  d.querySelector('#sb-off')?.addEventListener('click', () => { subs = null; d.close(); draw(); });
  d.querySelector('#sb-script')?.addEventListener('click', () => { d.close(); scriptSheet(); });
  d.querySelector('#sb-go').onclick = async () => {
    const pick = d.querySelector('[name=sm]:checked').value, go = d.querySelector('#sb-go'); go.disabled = true;
    try {
      if (!subs?.segs) {
        st(L('Taking the sound out of the video…', 'أُخرج الصوت من الفيديو…'));
        const parts = await soundParts(bg.file, trim.start, trim.end);
        const segs = []; let lang = '';
        for (let i = 0; i < parts.length; i++) {
          st(L(`Listening and writing what is said… ${i + 1}/${parts.length}`, `أسمع وأكتب ما قيل… ${i + 1}/${parts.length}`));
          const pt = parts[i];
          const res = await J.serverFetch(`/transcribe?timed=1&mime=${encodeURIComponent(pt.mime)}&langs=${encodeURIComponent(J.speechLangs?.() || 'ar,en')}`, { method: 'POST', headers: { 'content-type': pt.mime }, body: pt.blob });
          if (!res.ok) throw new Error(J.errText?.({ code: (await res.json().catch(() => ({}))).code }) || L('The server could not hear it. Try again.', 'تعذّر على الخادم سماعه. حاول مرة أخرى.'));
          const j = await res.json();
          lang ||= j.lang || '';
          for (const x of j.segments || []) {
            const s0 = x.s + pt.at, e0 = x.e + pt.at;
            if (e0 > trim.start && s0 < (trim.end || Infinity)) segs.push({ s: Math.max(trim.start, s0), e: Math.min(trim.end || e0, e0), t: x.t });
          }
        }
        if (!segs.length) throw new Error(L('No words were heard in this part.', 'لم يُسمع كلام في هذا الجزء.'));
        const text = segs.map(x => x.t).join(' ');
        subs = { segs, text, lang: lang || J.langOf(text) };
      }
      const want = pick === 'orig' ? null : pick === 'both' ? (subs.lang === 'ar' ? 'en' : 'ar') : pick;
      if (want && want === subs.lang) { subs.mode = 'orig'; }
      else if (want) {
        if (subs.to !== want || !subs.segs.every(x => x.tr)) {
          st(L('Translating…', 'أترجم…'));
          const r = await J.callServer({ assistant: true, json: true, maxTokens: 6000,
            system: `Translate each line into ${want === 'ar' ? 'clear, natural Arabic' : 'clear, natural English'} for video subtitles. Keep the same number of lines, in the same order, one translation per line. Quran verses: give the meaning faithfully. Translate only. Reply with JSON: {"lines": ["…"]}`,
            user: JSON.stringify({ lines: subs.segs.map(x => x.t) }) });
          const lines = JSON.parse(r.text).lines;
          if (!Array.isArray(lines) || lines.length !== subs.segs.length) throw new Error(L('The translation did not come back complete. Try again.', 'لم تكتمل الترجمة. حاول مرة أخرى.'));
          subs.segs.forEach((x, i) => { x.tr = String(lines[i] || ''); }); subs.to = want;
        }
        subs.mode = pick === 'both' ? 'both' : 'tr';
      } else subs.mode = 'orig';
      subs.look = d.querySelector('#sb-look').value; subs.y = Number(d.querySelector('#sb-y').value);
      // the lines on screen: short pieces for one language; whole pieces (two lines) for both
      subs.cues = steady(subs.mode === 'both' ? subs.segs.map(x => ({ s: x.s, e: x.e, t: x.t, tr: x.tr }))
        : subs.mode === 'tr' ? cutCues(subs.segs, 'tr') : cutCues(subs.segs, 't'));
      d.close(); bg.video.currentTime = Math.max(trim.start, subs.cues[0]?.s || trim.start); draw();
      status(L('✓ Subtitles are on the video. Press play to watch, then save the video.', '✓ الترجمة على الفيديو. اضغط تشغيل لتراها، ثم احفظ الفيديو.'));
    } catch (e) { st('✗ ' + (e.message || e)); go.disabled = false; }
  };
}
// the whole script of the video: read, copy, or keep in My notes
function scriptSheet() {
  if (!subs?.segs) return;
  const A = AR, mm = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const text = subs.segs.map(x => x.t).join(' ');
  const withTr = subs.segs.some(x => x.tr) ? '\n\n— ' + L('Translation', 'الترجمة') + ' —\n' + subs.segs.map(x => x.tr).join(' ') : '';
  const d = document.createElement('dialog'); d.className = 'cf-dlg st-subs-dlg'; d.dir = A ? 'rtl' : 'ltr'; d.setAttribute('data-noi18n', '');
  d.innerHTML = `<b class="cf-t">${L('Script of the video', 'نص الفيديو')}</b><div class="st-script" dir="auto">${subs.segs.map(x => `<p><small>${mm(x.s)}</small> ${esc(x.t)}${x.tr ? `<br><i dir="auto">${esc(x.tr)}</i>` : ''}</p>`).join('')}</div>
    <div class="cf-b"><button type="button" class="ghost" id="sc-copy">${L('Copy', 'نسخ')}</button><button type="button" class="ghost" id="sc-keep">${L('Save to My notes', 'احفظ في ملاحظاتي')}</button><button type="button" class="primary" id="sc-x">${L('Done', 'تم')}</button></div>`;
  document.body.appendChild(d); d.showModal(); d.addEventListener('close', () => d.remove());
  d.querySelector('#sc-x').onclick = () => d.close();
  d.querySelector('#sc-copy').onclick = async () => { try { await navigator.clipboard.writeText(text + withTr); status(L('✓ Copied', '✓ نُسخ')); } catch {} };
  d.querySelector('#sc-keep').onclick = async () => { await window.JundKeep?.capture({ title: L('Video script', 'نص فيديو'), text: text + withTr, grab: false }); status(L('✓ Saved in My notes', '✓ حُفظ في ملاحظاتي')); d.close(); };
}

/* ---------- translation of the text on the picture ---------- */
// how tall a text is on the picture (0–1 of the height), so the translation sits just under it
function hOf(l) {
  const [W, H] = SIZES[size], font = FONTS[l.font] || FONTS.modern, px = Math.round(l.size * W);
  const ctx = document.createElement('canvas').getContext('2d'); ctx.font = `${font.w} ${px}px ${font.css}`;
  const lh = px * (l.font === 'naskh' || l.font === 'ruqaa' ? 1.55 : 1.3);
  return wrap(ctx, shown(l) || ' ', W * (l.wrap || 0.84)).length * lh / H;
}
function placeTr(base) {
  for (const t of layers.filter(x => x.of === base.id)) {
    if (t.free) continue;   // moved by hand: it stays where he put it
    t.size = Math.max(0.032, base.size * 0.55); t.align = base.align; t.x = base.x; t.color = base.color;
    t.y = Math.min(0.94, base.y + hOf(base) / 2 + hOf(t) / 2 + 0.025);
  }
}
// the page "Translate and correct" does the work (translate.js); its result comes back here, under the text on the picture
async function translate() {
  const cur = sel || layers.at(-1), l = cur?.of ? layers.find(x => x.id === cur.of) || cur : cur, src = (l?.text || $('#st-text').value).trim();
  if (!src || src === 'Your text' || src === 'اكتب هنا') { status(L('Write a text first (tap Aa), then tap Translate.', 'اكتب نصًا أولًا (اضغط Aa)، ثم اضغط ترجمة.')); return; }
  window.JundTranslate?.open({ text: src, use: { label: L('Put it under my text', 'ضعها تحت نصي'),
    corrected: t => { snap(); if (l) { l.text = t; fitText(l); sel = l; } $('#st-text').value = t; sync(); draw(); status(L('✓ Corrected.', '✓ صُحّح.')); },
    translation: (t, to) => {
      const base = l || addLayer({ text: src });
      snap();
      layers = layers.filter(x => x.of !== base.id);
      const n = { id: newId(), of: base.id, text: t, look: 'classic', font: to === 'ar' ? 'naskh' : J.langOf(t) === 'ar' || !/[A-Za-z]/.test(t) ? 'modern' : 'elegant', color: base.color, size: 0.04, align: base.align, x: base.x, y: base.y };
      layers.push(n); placeTr(base); fitText(base); sel = n; $('#st-text').value = t; sync(); draw(); status('✓ Translation added under your text — drag it where you like.');
    } } });
}

/* ---------- design ideas for the text: tap one to apply it ---------- */
async function designIdeas() {
  const cur = sel || layers.at(-1), l = cur?.of ? layers.find(x => x.id === cur.of) || cur : cur, text = (l?.text || $('#st-text').value).trim();
  const box = $('#st-design-list');
  if (!text) { box.innerHTML = `<p class="muted">${L('Write a text first (tap Aa), then tap Ideas.', 'اكتب نصًا أولًا (اضغط Aa)، ثم اضغط أفكار.')}</p>`; return; }
  box.innerHTML = '<p class="muted fine">⏳ Thinking of designs…</p>';
  const system = `You are a calm, tasteful Islamic social-media designer. For the user's text, suggest 4 different designs for a ${SIZES[size][2]} picture.
Choose only from these options:
look: ${Object.keys(LOOKS).join(', ')}
font: ${Object.keys(FONTS).join(', ')}
color: ${COLORS.join(', ')}
bg: ${Object.keys(BGS).join(', ')}
align: start, center, end
size: a number from 0.04 to 0.12 (smaller for long text)
y: where the text sits, 0.15 (top) to 0.8 (bottom)
For each design write a short name, and "why": one or two simple sentences on the feeling and how to finish it (e.g. add the source small at the bottom, a photo of the sky behind, leave space). Keep it modest and halal: no faces, no music.
Return JSON only: {"designs":[{"name":"","why":"","look":"","font":"","color":"","bg":"","align":"","size":0.07,"y":0.4}]}`;
  try {
    const r = await J.callServer({ assistant: true, system, user: text, maxTokens: 2000 });
    const list = (J.parseJSON(r.text).designs || []).filter(d => d.name).slice(0, 4);
    if (!list.length) throw new Error('No ideas came back — try again');
    box.innerHTML = list.map((d, i) => `<div class="idea st-dz"><span class="st-dz-sw" style="background:linear-gradient(135deg,${(BGS[d.bg] || BGS.navy).join(',')});color:${COLORS.includes(d.color) ? d.color : '#fff'};font-family:${(FONTS[d.font] || FONTS.modern).css}">Aa</span>
      <div style="flex:1;min-width:0"><b>${esc(d.name)}</b><div class="muted" style="font-size:.86rem">${esc(d.why || '')}</div></div>
      <button type="button" class="ghost small" data-dz="${i}">Apply</button></div>`).join('');
    $$('[data-dz]', box).forEach(b => b.onclick = () => {
      const d = list[+b.dataset.dz]; snap();
      const t = l && layers.includes(l) ? l : layers.find(x => !x.of) || addLayer({ text });
      if (LOOKS[d.look]) t.look = d.look;
      t.font = FONTS[d.font] ? d.font : LOOKS[t.look].font;
      if (COLORS.includes(d.color)) t.color = d.color;
      if (['start', 'center', 'end'].includes(d.align)) t.align = d.align;
      if (+d.size >= 0.03 && +d.size <= 0.16) t.size = +d.size;
      if (+d.y > 0.05 && +d.y < 0.95) t.y = +d.y;
      if (BGS[d.bg] && bg.kind === 'color') bg = { kind: 'color', key: d.bg };
      if (layers.some(x => x.of === t.id)) t.y = Math.min(t.y, 0.7);
      placeTr(t); sel = t; closeSheet(); sync(); draw();
    });
  } catch (e) { box.innerHTML = `<p class="muted fine">✗ ${esc(J.errText(e))}</p>`; }
}

/* ---------- post ideas from the week's notes ---------- */
async function ideas() {
  if (!built) build();
  const box = $('#st-ideas-list');
  box.classList.remove('muted'); box.textContent = trAr('Reading your week…');
  const all = (await J.allLessons()).filter(l => !l.draft).sort((a, b) => b.date.localeCompare(a.date));
  const week = all.filter(l => Date.now() - new Date(l.date) < 7 * 864e5);
  const use = (week.length ? week : all).slice(0, 8);
  if (!use.length) { box.textContent = trAr('Make some notes first — ideas come from what you studied.'); return; }
  const digest = use.map(l => {
    const n = l.notes || {};
    const keys = (n.sections || []).flatMap(s => [s.heading, ...(s.blocks || []).filter(b => ['def', 'rule', 'example', 'quote'].includes(b.t)).slice(0, 2).map(b => b.text)]);
    return `# ${l.subject?.name || ''} — ${n.title || l.unit}\n${keys.filter(Boolean).join('\n').slice(0, 1200)}`;
  }).join('\n\n');
  const lang = J.langOf(digest);
  const system = lang === 'ar'
    ? 'أنت تقترح أفكار منشورات إنستغرام لطالب علم من ملاحظات دروسه. كل فكرة: جملة افتتاحية قصيرة جذابة (hook) تصلح نصًا على الصورة، وتعليق قصير (caption)، وشكل المنشور (format: صورة نصية / كاروسيل / ريلز قصير). التزم بما في الملاحظات ولا تخترع معلومات. أعد JSON فقط: {"ideas":[{"hook":"","caption":"","format":"","from":"اسم الدرس"}]} وست أفكار.'
    : 'You suggest Instagram post ideas for a student from his lesson notes. Each idea: a short catchy hook that works as text on the picture, a short caption, and a format (text image / carousel / short reel). Stay with what is in the notes and invent nothing. Return JSON only: {"ideas":[{"hook":"","caption":"","format":"","from":"lesson name"}]} with six ideas.';
  try {
    const r = await J.callServer({ assistant: true, system, user: digest, maxTokens: 4000, onText: t => { box.textContent = trAr(`Thinking… ${t.split(/\s+/).length} words`); } });
    const list = (J.parseJSON(r.text).ideas || []).filter(x => x.hook);
    store.set('studioIdeas', list);
    showIdeas(list);
  } catch (e) { box.textContent = '✗ ' + J.errText(e); }
}
function showIdeas(list) {
  const box = $('#st-ideas-list');
  if (!list?.length) return;
  box.classList.remove('muted');
  box.innerHTML = list.map((x, i) => `<div class="idea" dir="auto"><div class="row-between"><b>${esc(x.hook)}</b><button type="button" class="ghost small" data-idea="${i}">Use</button></div>
    <div class="muted" style="font-size:.86rem">${esc(x.format || '')}${x.from ? ' · ' + esc(x.from) : ''}</div>
    ${x.caption ? `<div style="font-size:.9rem;white-space:pre-wrap">${esc(x.caption)}</div>` : ''}</div>`).join('');
  $$('[data-idea]', box).forEach(b => b.onclick = () => {
    const x = list[+b.dataset.idea];
    closeSheet(); addLayer({ text: x.hook, look: 'box', color: '#ffffff' });
    if (x.caption) saveCaption(x.caption);
    try { navigator.clipboard.writeText(x.caption || ''); status('✓ The hook is on the picture; the caption is copied and saved.'); } catch {}
    $('#st-canvas').scrollIntoView({ block: 'center' });
  });
}

window.JundStudio = {
  open() { if (!built) { build(); showIdeas(store.get('studioIdeas', [])); } loadFonts(); sync(); draw(); renderSaved(); requestAnimationFrame(() => { fit(); placeSel(); }); },
  closeLayer: () => built && !screen.hidden && closeLayer(),
  ideas,
  load(f) { if (!built) build(); loadFonts(); loadMedia(f); },
  addText(t) { if (!built) build(); loadFonts(); addLayer({ text: t, font: 'naskh', look: 'classic', size: 0.06 }); },
  // a verse from the Quran page: the verse, its meaning under it, and where it is from — ready to share
  // plain: a saying of the Companions or scholars (no Quran brackets, a book script instead of the Mushaf script)
  verse({ text, sub = '', ref = '', plain = false }) {
    if (!built) build();
    if (layers.length) snap();
    if (bg.kind === 'color') bg = { kind: 'color', key: 'navy' };
    layers = [];
    const n = Array.from(text).length, base = { id: newId(), text: plain ? text : `﴿${text}﴾`, look: 'classic', font: plain ? 'naskh' : 'quran', color: '#ffffff', size: n < 45 ? 0.1 : n < 100 ? 0.08 : n < 200 ? 0.066 : 0.056, align: 'center', x: 0.5, y: 0.42, wrap: 0.84, rot: 0 };
    layers.push(base);
    if (sub) layers.push({ id: newId(), of: base.id, text: sub, look: 'classic', font: /[A-Za-zÀ-ž]/.test(sub) ? 'elegant' : 'modern', color: '#ffffff', size: 0.042, align: 'center', x: 0.5, y: 0.6, wrap: 0.84, rot: 0 });
    const tag = ref ? { id: newId(), text: ref, look: 'classic', font: 'naskh', color: '#F0B357', size: 0.034, align: 'center', x: 0.5, y: 0.9, wrap: 0.84, rot: 0 } : null;
    const bottom = () => base.y + hOf(base) / 2 + layers.filter(x => x.of === base.id).reduce((a, t) => a + hOf(t) + 0.025, 0);
    placeTr(base); fitText(base);
    for (let i = 0; tag && i < 20 && bottom() + 0.035 + hOf(tag) > 0.95; i++) { base.size *= 0.92; base.y = Math.max(0.1, base.y - 0.01); placeTr(base); }
    if (tag) { tag.y = Math.min(0.95 - hOf(tag) / 2, bottom() + 0.035 + hOf(tag) / 2); layers.push(tag); }
    sel = null; sync(); draw();
    loadFonts(); document.fonts?.load?.('40px "Mustatar Quran"', 'بسم').then(() => draw()).catch(() => {});
    status(plain ? L('✓ Ready. Change the background or the look, then share.', '✓ جاهزة. غيّر الخلفية أو الشكل إن شئت، ثم شارك.') : L('✓ The verse is ready. Change the background or the look, then share.', '✓ الآية جاهزة. غيّر الخلفية أو الشكل إن شئت، ثم شارك.'));
  },
  video: () => bg.video || null,   // the video on screen (the play button and tests use it)
  subs: () => subs,
};
// pull saved texts kept in the cloud
J.cloud.getData('studio').then(r => {
  if (!r?.list) return;
  const have = saved(); store.set('studioSaved', [...have, ...r.list.filter(x => !have.some(h => h.id === x.id))]); renderSaved();
}).catch(() => {});
})();
