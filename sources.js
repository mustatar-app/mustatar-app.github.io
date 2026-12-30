/* Mustatar — the words of the Quran and the Sunnah in the assistant's answers.
   The AI never writes a verse or a hadith from its memory: it was found inventing one and giving it a number (December
   2026). It is given real texts to choose from, points at them ([[2:153]], [[h680]]), and the app puts the true words and
   the reference in their place. Whatever looks like a quotation and is not in these books is taken out.
   The books: the Mushaf (data/quran.json, with the app's own translations) and Riyad as-Salihin — only the hadiths that
   al-Bukhari or Muslim narrated, each compared with their books (data/hadith.json, tools/build_hadith.py). */
(() => {
'use strict';
const arN = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const latin = s => String(s).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x6F0);
// letters only, one spelling: no vowels, one alef, haa for taa marbuta
const plain = s => String(s).normalize('NFC').replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u08F0-\u08F2\u0640\u200b-\u200f]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ء/g, '');
// for matching the Mushaf's own spelling with ordinary spelling: the letters that never differ
const bones = s => plain(s).replace(/[^\u0621-\u064A]/g, '').replace(/[اويى]/g, '');
const KIN = [[/^(?:م?داوم|ادوم|دوام|دام|يدوم|دائم|دايم)/, 'داوم'], [/^(?:غضب|يغضب|تغضب|غضبان)/, 'غضب'], [/^(?:غيب|يغتب|اغتاب|اغتب)/, 'غيب'], [/^(?:صبر|صابر|اصبر|يصبر)/, 'صبر'], [/^(?:توكل|متوكل|يتوكل)/, 'توكل'], [/^(?:تواضع|متواضع|يتواضع)/, 'تواضع'], [/^(?:استغفر|استغفار|مستغفر|يستغفر)/, 'استغفر'], [/^(?:خشوع|خاشع|يخشع|تخشع)/, 'خشع']];
const cut = w => { const k = KIN.find(([r]) => r.test(w.replace(/^(?:وال|فال|بال|لل|ال|و|ف)(?=.{3})/, ''))); return k ? k[1] : cut_(w); };
const cut_ = w => { let x = w.replace(/^(وال|فال|بال|كال|لل|ال)(?=.{3})/, ''); if (x === w && x.length > 4) x = x.replace(/^[وفبلك](?=.{4})/, ''); return x.replace(/(?<=.{3})(كما|هما|هم|هن|ها|كم|نا|ون|ين|ان|ات|وا|ه|ك|ي)$/, ''); };
const STOP = new Set('من في علي عن الي ما لا هل هذا هذه ذلك التي الذي كان قال ان انا انت هو هي مع كل كيف متي اين لماذا ماذا وش ايش شي عند لي له بعد قبل يوم الله رسول النبي صلي عليه وسلم حديث ايه دليل حكم فضل'.split(' '));
const stems = t => [...new Set(plain(t).replace(/[^\u0621-\u064A\s]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !STOP.has(w)).map(cut).filter(w => w.length > 2))];

let H = null, Q = null, loading = null, EN_ = {};   // EN_: the meaning in English of the hadiths used most (data/hadith-en.json, written for Mustatar)
function load() {
  return loading ||= Promise.all([fetch('data/hadith.json').then(r => r.json()), fetch('data/quran.json').then(r => r.json()), fetch('data/hadith-en.json').then(r => r.json()).catch(() => ({}))]).then(([h, q, en]) => {
    EN_ = en;
    H = h.map(([n, text, src]) => ({ n, text, src, st: new Set(stems(text)), b: bones(text), len: text.length }));
    Q = q.map(([name, vs], i) => { const v = vs.map(x => window.JN?.mushafMarks?.(x) ?? x); return { s: i + 1, name, v, b: v.map(bones) }; });
  }).catch(e => { loading = null; throw e; });
}
const verse = (s, a) => { const su = Q?.[s - 1], t = su?.v[a - 1]; return t ? { s: +s, a: +a, name: su.name, text: t } : null; };
const hadith = n => H?.find(h => h.n === +n) || null;

/* ---------- finding the texts ---------- */
const idfOf = (list, has) => { const N = list.length, c = {}; return w => c[w] ??= Math.log(1 + N / (1 + list.reduce((k, x) => k + (has(x, w) ? 1 : 0), 0))); };
let idfH, vs, idfV;
function findHadith(words, k = 6) {
  const q = [...new Set(words.flatMap(stems))]; if (!q.length) return [];
  idfH ||= idfOf(H, (h, w) => h.st.has(w));
  return H.map(h => { let s = 0, n = 0; for (const w of q) if (h.st.has(w)) { s += idfH(w); n++; } return { h, s: s * (1 + .25 * n) / Math.pow(h.len, .22), n }; })
    .filter(x => x.n && (x.n > 1 || q.length < 3 || x.s > 1.2)).sort((a, b) => b.s - a.s).map(x => x.h).filter((h, i, l) => !l.slice(0, i).some(g => g.b.slice(-28) === h.b.slice(-28))).slice(0, k);   // the same words told twice: once is enough
}
function findVerses(words, k = 8) {
  vs ||= Q.flatMap(su => su.v.map((t, i) => ({ s: su.s, a: i + 1, w: ' ' + plain(t).split(/\s+/).map(x => bones(x)).join(' ') + ' ', len: t.length })));
  idfV ||= idfOf(vs, (v, w) => v.w.includes(w));
  const q = [...new Set(words.flatMap(stems).map(bones))].filter(w => w.length > 2); if (!q.length) return [];
  return vs.map(v => { let s = 0, n = 0; for (const w of q) if (v.w.includes(w)) { s += idfV(w); n++; } return { v, s: s * (1 + .3 * n) / Math.pow(v.len, .2), n }; })
    .filter(x => x.n > 1 || (q.length < 3 && x.n)).sort((a, b) => b.s - a.s).slice(0, k).map(x => verse(x.v.s, x.v.a));
}
// words of the Companions and the scholars: the checked ones of the word of the day (daily.js)
function findSayings(words, k = 2) {
  const q = [...new Set(words.flatMap(stems))], list = window.JundDaily?.SAYINGS || [];
  return list.map((x, i) => { const st = new Set(stems(x.ar)); return { ...x, i, n: q.filter(w => st.has(w)).length }; }).filter(x => x.n > 1 || (x.n && q.length < 5)).sort((a, b) => b.n - a.n).slice(0, k);
}
// a text that is nothing but one whole verse. The same words can be in two surahs; the first place is given
function exact(text) { const b = bones(text); if (b.length < 5) return null; for (const su of Q) { const i = su.b.indexOf(b); if (i >= 0) return verse(su.s, i + 1); } return null; }
/* the longest pieces of a text that stand in the Quran or in our hadiths: [{ i, j, mark }] over its words */
let allQ, allH;
function runs(text, min = 4) {
  allQ ||= Q.map(su => su.b.join('')); allH ||= H.map(h => h.b).join('|');
  const w = [...String(text).matchAll(/[\u0621-\u065F\u0670\u0671\u06D6-\u06ED\u08F0-\u08F2\u0640]+/g)].map(m => ({ at: m.index, end: m.index + m[0].length, b: bones(m[0]) })), out = [];
  for (let i = 0; i + min <= w.length; i++) {
    const take = j => w.slice(i, j).map(x => x.b).join(''); let j = i + min, b = take(j); while (b.length < 9 && j < w.length) b = take(++j); if (b.length < 9) break;
    // every surah that has these words: the one that carries them furthest
    let su = -1, far = 0, hay = '';
    allQ.forEach((t, k) => { if (!t.includes(b)) return; let e = j; while (e < w.length && t.includes(take(e + 1))) e++; if (e > far) { far = e; su = k; hay = t; } });
    if (min > 3 && b.length > 13 && allH.includes(b)) { let e = j; while (e < w.length && allH.includes(take(e + 1))) e++; if (e > far) { far = e; su = -1; hay = allH; } }
    if (!far) continue; j = far;
    b = take(j); let s = 0, a = 0, n = 0;
    if (su >= 0) { const at = hay.indexOf(b); let k = 0, x = 0; while (k + Q[su].b[x].length <= at) k += Q[su].b[x++].length; s = su + 1; a = x + 1; } else n = H.find(h => h.b.includes(b))?.n || 0;
    out.push({ from: w[i].at, to: w[j - 1].end, words: j - i, s, a, n }); i = j - 1;
  }
  return out.sort((x, y) => y.words - x.words);
}
// a hadith the AI remembers by its words: the one in the book that carries most of them (what it remembers itself is never shown)
function recall(phrase, min = .58) {
  const q = stems(phrase); if (q.length < 2) return null; idfH ||= idfOf(H, (h, w) => h.st.has(w));
  const all = q.reduce((s, w) => s + idfH(w), 0); let best = null, top = 0;
  for (const h of H) { let s = 0, n = 0; for (const w of q) if (h.st.has(w)) { s += idfH(w); n++; } const r = s / all - h.len / 60000; if (n > 1 && r > top) { top = r; best = h; } }
  return top >= min ? best : null;
}
// the subjects people ask about most, with texts that speak about them directly (the hadiths are looked up by their words)
const TOPICS = [
  [/غضب|عصبي|anger|angry|temper/i, ['3:134'], ['ليس الشديد بالصرعة إنما الشديد الذي يملك نفسه عند الغضب', 'رجلا قال أوصني قال لا تغضب فردد مرارا']],
  [/غيب[ةه]|[أا]غتاب|نميم|backbit|gossip/i, ['49:12'], ['أتدرون ما الغيبة ذكرك أخاك بما يكره', 'من كان يؤمن بالله واليوم الآخر فليقل خيرا أو ليصمت']],
  [/زهد|zuhd|worldly/i, ['57:20', '28:77'], ['كن في الدنيا كأنك غريب أو عابر سبيل', 'ليس الغنى عن كثرة العرض ولكن الغنى غنى النفس']],
  [/[إا]خلاص|نية|رياء|sincer|intention|show(?:ing)? off/i, ['98:5'], ['إنما الأعمال بالنيات وإنما لكل امرئ ما نوى', 'إن الله لا ينظر إلى أجسامكم ولا إلى صوركم ولكن ينظر إلى قلوبكم']],
  [/حاسب|محاسبة|muhasaba|self.?account/i, ['59:18', '75:14', '91:9-10'], ['من كانت عنده مظلمة لأخيه من عرضه أو من شيء فليتحلله منه اليوم', 'نعمتان مغبون فيهما كثير من الناس الصحة والفراغ']],
  [/تراويح|تهجد|قيام الليل|وتر|taraw|tahajjud|night prayer|\bwitr\b/i, ['73:20'], ['ما كان رسول الله يزيد في رمضان ولا في غيره على إحدى عشرة ركعة', 'صلاة الليل مثنى مثنى فإذا خفت الصبح فأوتر بواحدة', 'من قام رمضان إيمانا واحتسابا غفر له ما تقدم من ذنبه']],
  [/ظلمت|مظلمة|حقوق الناس|[أا]عتذر من|wronged|injustice|people'?s rights/i, ['4:58'], ['من كانت عنده مظلمة لأخيه من عرضه أو من شيء فليتحلله منه اليوم', 'اتقوا الظلم فإن الظلم ظلمات يوم القيامة']],
  [/توب|ذنب|ذنوب|معصي|معاصي|repent|\bsins?\b/i, ['39:53', '3:135'], ['لله أفرح بتوبة عبده من أحدكم', 'والله إني لأستغفر الله وأتوب إليه في اليوم أكثر من سبعين مرة']],
  [/صبر|مصيب|ابتلاء|بلاء|patien|hardship|\btest(?:ed)?\b/i, ['2:153', '2:155-157', '39:10'], ['عجبا لأمر المؤمن إن أمره كله له خير', 'ما يصيب المسلم من نصب ولا وصب ولا هم ولا حزن']],
  [/قلبي|القلب|قسوة|heart/i, ['13:28', '57:16'], ['ألا وإن في الجسد مضغة إذا صلحت صلح الجسد كله', 'مثل الذي يذكر ربه والذي لا يذكره مثل الحي والميت']],
  [/خشوع|[أا]خشع|khushu|focus in (?:my )?pray/i, ['23:1-2'], ['أن تعبد الله كأنك تراه فإن لم تكن تراه فإنه يراك']],
  [/لماذا نصلي|الصلوات الخمس|فضل الصلاة|pray(?:er|ers|ing)?\b|salah/i, ['29:45'], ['أرأيتم لو أن نهرا بباب أحدكم يغتسل منه كل يوم خمس مرات']],
  [/والدي|بر |[أا]مي|[أا]بي\s|parents|mother|father/i, ['17:23-24'], ['من أحق الناس بحسن صحابتي قال أمك']],
  [/رحم|[أا]قارب|relatives|kinship/i, [], ['من أحب أن يبسط له في رزقه وينسأ له في أثره فليصل رحمه']],
  [/حسد|envy|jealous/i, ['4:54'], ['لا تباغضوا ولا تحاسدوا ولا تدابروا وكونوا عباد الله إخوانا']],
  [/كبر|تكبر|عجب|arrogan|pride/i, ['31:18'], ['لا يدخل الجنة من كان في قلبه مثقال ذرة من كبر']],
  [/المداوم|داوم|[أا]ستمر|القليل|قليل|consisten|small deeds/i, [], ['وكان أحب الدين إليه ما داوم صاحبه عليه', 'لا تكن مثل فلان كان يقوم الليل فترك قيام الليل']],
  [/رزق|توكل|مستقبل|tawakkul|trust in allah|provision/i, ['65:2-3'], ['احرص على ما ينفعك واستعن بالله ولا تعجز']],
  [/دعاء|[أا]دعو|\bdua/i, ['2:186'], ['أقرب ما يكون العبد من ربه وهو ساجد فأكثروا الدعاء']],
  [/موت|قبر|الآخرة|death|hereafter/i, ['3:185'], ['إذا مات الإنسان انقطع عمله إلا من ثلاث صدقة جارية أو علم ينتفع به']],
  [/زوجت|زوجي|my wife|my husband|marriage/i, ['4:19'], ['لا يفرك مؤمن مؤمنة إن كره منها خلقا رضي منها آخر']],
  [/القر[آا]ن|quran|qur'an/i, ['17:9'], ['خيركم من تعلم القرآن وعلمه', 'اقرؤوا القرآن فإنه يأتي يوم القيامة شفيعا لأصحابه']],
];
async function find({ words = [], verses = [], hadith: known = [] }, lang = '') {
  const sure = TOPICS.filter(([r]) => r.test(String(words[0] || ''))).slice(0, 3); known = [...sure.flatMap(x => x[2]), ...known]; verses = [...sure.flatMap(x => x[1]), ...verses];
  await load();
  const v = []; const add = x => { if (x && !v.some(y => y.s === x.s && y.a === x.a)) v.push(x); };
  for (const r of runs(String(words[0] || ''), 3).slice(0, 2)) if (r.s) { const x = verse(r.s, r.a); if (x) { x.his = true; add(x); } }   // words of a verse in his own message: that verse first
  for (const r of verses.slice(0, 12)) { const m = /(\d{1,3})\s*:\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?/.exec(latin(r)); if (m) for (let a = +m[2]; a <= Math.min(+(m[3] || m[2]), +m[2] + 3); a++) add(verse(m[1], a)); }
  for (const x of findVerses(words, v.length > 3 ? 4 : 7)) add(x);
  const hs = []; for (const h of [...known.slice(0, 8).map(k => recall(k)), ...findHadith(words, 6), ...known.slice(0, 5).map(k => recall(k, .34))]) if (h && !hs.some(g => g.n === h.n || g.b.slice(-28) === h.b.slice(-28))) hs.push(h);
  // for a reader of English: the ones whose English stands with them first, and no page-long Arabic without it
  const list = lang === 'en' ? [...hs.filter(h => EN_[h.n]), ...hs.filter(h => !EN_[h.n] && h.len < 320)] : hs;
  return { verses: v.slice(0, 12), hadith: list.slice(0, 9), sayings: findSayings(words) };
}
// what the AI is shown: plain letters (short), each with the mark it must point with
const forAI = (f, lang = '') => 'SOURCES (the only texts you may use; point at one with its mark, and Mustatar writes its exact words and reference there):\n'
  + f.verses.map(v => `[[${v.s}:${v.a}]]${v.his ? ' (THE VERSE HE MEANS)' : ''} سورة ${v.name}: ${plain(v.text.replace(/\u0670/g, 'ا')).slice(0, 420)}`).join('\n') + '\n'
  + (f.hadith.map(h => `[[h${h.n}]]${lang && lang !== 'ar' ? (lang === 'en' && EN_[h.n] ? ' (Mustatar adds its English)' : ' (give its meaning yourself)') : ''} ${plain(h.text).slice(0, 460)}`).join('\n') || '(no hadith found for this)')
  + (f.sayings?.length ? '\nWORDS OF THE COMPANIONS AND SCHOLARS:\n' + f.sayings.map(x => `[[q${x.i}]] ${x.by}: ${plain(x.ar)}`).join('\n') : '');

/* ---------- which questions need them ---------- */
// whole words only: «السنة» is also a year, «حديث» also means new, «محاسب» is a job, «حجز» is not «حج»
const PRE = '(?:^|[^\\p{L}\\p{M}])(?:[وفبلك]{0,2}ال|[وف]?لل|[وفبلك])?', END = '(?:ه|ها|ي|ك|نا|هم|كم|ا|ًا|اً)?(?![\\p{L}\\p{M}])';
const WORDS_ = 'قر[آا]ن|[آا]ية|آيه|آيات|[أا]حاديث|فتوى|فتاوى|حلال|حرام|مكروه|مستحب|صلاة|صلاه|صلات|[أا]صلي|صليت|يصلي|تصلي|يصلون|نصلي|وضوء|[أا]توض[أا]|صيام|صوم|[أا]صوم|صائم|زكاة|زكات|حج|[أا]حج|حججت|عمرة|[أا]عتمر|طلاق|طالق|طلقت|نكاح|ميراث|كفارة|توبة|[أا]توب|تبت|استغفار|[أا]ستغفر|ذنب|ذنوب|معصية|معاصي|إيمان|تقوى|زهد|[أا]زهد|توكل|صبر|[أا]صبر|إخلاص|رياء|توحيد|شرك|عقيدة|دعاء|[أا]دعية|[أا]ذكار|جنة|جهنم|قبر|سورة|شرعا|شرعًا|شرع|شريعة|قسوة|تزكية|خشوع|[أا]خشع|غيبة|نميمة|حسد|كبر|عجب|ورع|قناعة|موت|عاشوراء|عرفة|وتر|تراويح|تهجد|ركعة|ركعات|ربا|[إا]سلام|[إا]سلامي|حجاب|سنن|بدعة|سجود|ركوع|استخارة';
const PHRASES = 'قيام الليل|ليلة القدر|واجب شرع|بر الوالدين|صلة الرحم|غض البصر|ذكر الله|الدار الآخرة|يوم القيامة|يوم الآخر|الرضا بالقضاء|قلبي قاس|محاسبة (?:ال)?نفس|[أا]?حاسب نفس|نحاسب [أا]نفس|تجديد النية|[إا]خلاص النية|(?:ما|وش|ايش|إيش|بيان|ماهو|ما هو)\\s+(?:هو\\s+)?حكم|الحكم الشرعي|حكم (?:ال(?!مبارا)|من|صلاة|صيام|لبس|[أا]كل|شرب|قراءة|سماع)|(?:ما|وش|ايش)\\s+فضل|فضل (?:رمضان|الجمعة|الذكر|الاستغفار)|تفسير (?:ال)?(?:[آا]ي|سور|قول|قر)|(?:السنة النبوية|من السنة|سنة النبي|سنة مؤكدة|والسنة|سن[ّ]?ة\\s*[؟?]$)|(?:هل|[أا]عطني|هات|اذكر|صحة|درجة|معنى|هذا|شرح|[أا]ريد)\\s+(?:ال)?حديث|حديثا? (?:نبوي|شريف|صحيح|ضعيف|قدسي|عن)|الحديث (?:النبوي|الشريف|القدسي)|(?:إلى|الى|مع|عند|رضا|محبة|رحمة|يغفر|غفر|خشية|طاعة|أحب|يحبني|كلام)\\s+الله|رسول الله|النبي|ربي|الصحابة|السلف الصالح|(?:أمور|في|تعاليم) الدين';
const CUE = new RegExp(`🕋|ﷺ|${PRE}(?:${WORDS_})${END}|(?:^|[^\\p{L}\\p{M}])[وف]?(?:${PHRASES})`, 'u');
const CUE_EN = /\b(?:islam|islamic|muslims?|qur['’]?an|koran|hadith|sunnah|allah|prophet|(?<!my )god|halal|haram|fatwa|ruling on|salah|salat|pray(?:er|ers|ing)? (?:in islam|five|times a day)|wudu|zakat|ramadan fast|(?<!intermittent )fasting|hajj|umrah|tawbah|repent(?:ance)?|dua|dhikr|surah|ayah|taqwa|zuhd|khushu|backbit\w*|muhasaba|tazkiyah|tawakkul|jannah|hereafter|shirk|tawhid|aqeedah|fiqh|divorced? (?:my|her)|talaq)\b/i;
const DOING = /\b(?:remind|add|move|delete|timer|schedule|calendar|translate|summari[sz]e|minutes|e-?mail|what time is|when is my|timetable|(?:remove|cancel|drop|clear)\b[^.?!]{0,30}\b(?:class(?:es)?|lessons?)|(?:class(?:es)?|lessons?)\b[^.?!]{0,30}\b(?:remove|cancel|drop|over|finished))\b|ذك[ّ]?رني|أضف|اضف|احذف|انقل|مؤقت|موعد|عندي (?:اختبار|درس|موعد|اجتماع)|(?:متى|كم) .*(?:درس|محاضرة|اختبار)|درس ال|ترجم|لخ[ّ]?ص|قس[ّ]?م|محضر|إيميل|ايميل|من ملاحظاتي|from my notes|كم باقي|how many days|جدول|شغ[ّ]?ل|هدفي/i;
// about his own day (calendar, tasks), not a question that goes on from a religious one
const daily = q => DOING.test(q) || /(?:^|\s)[وف]?عندي(?:\s|$|؟)|جدولي|يومي\b|دروسي|مواعيدي|\b(?:do i have|my (?:day|week|lessons?|tasks?|classes|notes))\b/i.test(String(q));
const islamic = q => { const t = String(q).replace(/(?:و?عليكم )?السلام(?: عليكم)?(?: ورحمة الله)?(?: وبركاته)?|[إا]ن شاء الله|ما شاء الله|بإذن الله|جزا(?:ك|كم) الله[^\s]*(?: خيرا?ً?)?/g, ' '); return window.JundSources?.asked === String(q).trim() || /🕋/.test(t) || ((CUE.test(t) || CUE_EN.test(t)) && !DOING.test(t)); };
// a ruling on his own life: never given by an AI
const personal = q => /(?:طلق|طالق|الطلاق|حلفت|حلفي|يمين|نذرت|كفارة|ميراث|ورثة|تركة|قرض|ربا|أكلت|افطرت|أفطرت|جامعت|زوجتي|زوجي|طليق)/.test(q) && /(?:قلت|عليّ|علي|هل|أنا|انا|زوجتي|زوجي|لي\s|عندي|ماذا أفعل|وش اسوي|يجوز لي|حلفت|نذرت)/.test(q)
  || /\b(?:divorc|talaq|oath|swore|inherit|interest|loan|riba|broke my fast)/i.test(q) && /\b(?:I|my|me)\b/.test(q);

/* ---------- putting the true words in ---------- */
const TR = { en: 'en', ur: 'ur', hi: 'hi', id: 'id', tr: 'tr', fr: 'fr', es: 'es', de: 'de', bn: 'bn', ru: 'ru', ms: 'ms', fa: 'fa', pt: 'pt', sw: 'sw', ha: 'ha', ta: 'ta', ml: 'ml', bs: 'bs', sv: 'sv', zh: 'zh', ul: 'ur-la' };
const trs = {};
async function meaning(s, a, lang) {
  const f = TR[lang]; if (!f) return '';
  try { trs[f] ||= await (await fetch(`data/q/tr-${f}.json`)).json(); return String(trs[f][s - 1]?.[a - 1] || '').replace(/<[^>]+>/g, '').trim(); } catch { return ''; }
}
// what the AI copied out again just after a text (in plain letters), or said again in English: gone
function again(after, src, lang, en = '') {
  let end = 0, all = '', n = 0;
  for (const m of after.matchAll(/([\u0621-\u065F\u0670\u0671\u06D6-\u06ED\u08F0-\u08F2\u0640]+)([^\u0621-\u065F\u0670\u0671A-Za-z\n]*)/g)) { if (m.index !== end && !/^[^\p{L}\n]*$/u.test(after.slice(end, m.index))) break; const x = all + bones(m[1]); if (!src.includes(x)) break; all = x; n++; end = m.index + m[0].length; }
  const rest = after.slice(end), whole = !rest || /[.؟!\n]\s*$/.test(after.slice(0, end)) || rest[0] === '\n';
  if (n && !DHIKR.has(all) && (lang === 'ar' ? n > 4 && (whole || n > 7) : !/[:：]\s*$/.test(after.slice(0, end)) || n > 4)) after = rest.replace(/^[\s«»"“”،,.:؛;)\]-]+/, '');
  const w = s => s.toLowerCase().replace(/[^a-z' ]/g, ' ').split(/\s+/).filter(x => x.length > 3), has = new Set(w(en));
  for (let i = 0; en && i < 8; i++) { const m = /^\s*[^\n]*?(?:[.!?]["”’']?(?=\s|$)|\n|$)/.exec(after); if (!m?.[0].trim()) break; const x = w(m[0].replace(/^.{0,60}?\b(?:said|says|reported|asked)\s*[:,]/i, '')); if (x.length < 3 || x.filter(y => has.has(y)).length / x.length < .6) break; after = after.slice(m[0].length).replace(/^[\s"”]+/, ''); }
  return after;
}
async function fill(text, lang = 'ar', most = 3) {
  if (!/\[\[/.test(text)) return text;
  await load();
  const ar = lang === 'ar', parts = String(text).split(/\s*[«"“(\[]?\s*(\[\[\s*(?:[hq]\s*\d+|[\d٠-٩]+\s*:\s*[\d٠-٩]+(?:\s*[-–]\s*[\d٠-٩]+)?)\s*\]\])\s*[»"”)\]]?\s*/), used = new Set(), shown = [];
  let out = parts[0];
  for (let i = 1; i < parts.length; i += 2) {
    const k = latin(parts[i]).replace(/[[\]\s]/g, ''); let block = '';
    const same = k[0] === 'h' ? hadith(k.slice(1)) : null;
    if (used.has(k) || shown.length >= most || (same && shown.some(b => b.includes(same.b.slice(-26)) || same.b.includes(b.slice(-26))))) block = '';                                                  // the same text is shown once
    else if (k[0] === 'h') { const h = hadith(k.slice(1)); if (h) block = ar ? `> ${h.text} — ${{ bm: 'متفق عليه', b: 'رواه البخاري', m: 'رواه مسلم' }[h.src]} (رياض الصالحين ${arN(h.n)})` : `> ${h.text}${lang === 'en' && EN_[h.n] ? `\n> “${EN_[h.n]}”` : ''}\n> — ${{ bm: 'al-Bukhari and Muslim', b: 'al-Bukhari', m: 'Muslim' }[h.src]} (Riyad as-Salihin ${h.n})`; }
    else if (k[0] === 'q') { const x = window.JundDaily?.SAYINGS?.[+k.slice(1)]; if (x) block = `> «${x.ar}»${!ar && (x[lang] || x.en) ? `\n> “${x[lang] || x.en}”` : ''}\n> — ${ar ? x.by : x.byEn || x.by} (${x.src})`; }
    else { const [s, r] = k.split(':'), [a, b] = r.split('-').map(Number), list = []; for (let x = a; x <= Math.min(b || a, a + 6); x++) { const v = verse(s, x); if (v) list.push(v); }
      if (list.length) { const ref = `${a}${list.length > 1 ? '-' + list.at(-1).a : ''}`;
        block = `> ﴿${list.map(v => v.text).join(list.length > 1 ? ' ۝ ' : '')}﴾ ${ar ? `[${list[0].name}: ${arN(ref)}]` : ''}`.trimEnd();
        if (!ar) { const m = (await Promise.all(list.map(v => meaning(v.s, v.a, lang)))).filter(Boolean).join(' '); block += m ? `\n> “${m}” (${s}:${ref})` : ` (${s}:${ref})`; } } }
    if (block) { used.add(k); shown.push(bones(block.split('— ')[0].split('﴾')[0])); }
    // what the AI wrote around the mark: a loose bracket, a comma, or the reference said again
    let before = out.replace(/\s*(?:[-–—•>]\s*)*$/, '');
    // «عن أبي قتادة أنه قال:» written by the AI just before the hadith that begins with the same words: once is enough
    if (block && k[0] === 'h') { const last = before.split('\n').at(-1), b = bones(last.split(/[.؟!]\s/).at(-1)), h = hadith(k.slice(1)); if (b.length > 14 && h.b.slice(0, b.length + 60).includes(b.slice(2, -2))) before = before.slice(0, before.length - last.split(/[.؟!]\s/).at(-1).length).trimEnd(); }
    if (!block) before = before.replace(/(?:^|(?<=[\n.؟?!]))[^\n.؟?!]*[:：]\s*$/, '').trimEnd();   // «كما قال تعالى:» with nothing after it
    let after = parts[i + 1].replace(/^(?:[\s.,،:؛;\]\[)»"”]+|[-–—]\s*(?=سورة|Surah|\())+/, '').replace(/^\(?(?:سورة\s+[\u0621-\u064A\s]{2,16}|Surah\s+[A-Za-z' -]{2,20})[\s:،,]*(?:(?:آية|الآية|verse)\s*)?[\d٠-٩]*\)?\s*(?=\n|$)/, '').replace(/^\s+/, '');
    if (block && k[0] === 'h') { const h = hadith(k.slice(1)); after = again(after, h.b, lang, lang === 'en' ? EN_[h.n] || '' : ''); }
    out = block ? (before ? before + '\n' : '') + block + (after ? '\n\n' + after : '') : before + (after ? (/[.!؟?:]$/.test(before) || /^[-–•>#\d]/.test(after) ? '\n' : ' ') + after : '');
  }
  // the same text once more in plain letters, copied from the list it was given: gone
  if (shown.length) {
    let after = false;   // just under a text
    out = out.split('\n').filter(l => {
      if (/^\s*>/.test(l)) { after = true; return true; } if (!l.trim()) return true;
      const x = bones(l), w = l.split(/\s+/).map(bones).filter(Boolean), three = w.slice(2).map((_, i) => w.slice(i, i + 3).join('')), near = after; after = false;
      const copied = shown.some(b => (x.length > (near ? 6 : 14) && !/[A-Za-z]/.test(l) && b.includes(x)) || (w.length > 7 && three.filter(t => b.includes(t)).length / three.length > .7));
      if (copied) after = near; return !copied;
    }).join('\n');
  }
  out = out.replace(/(^|\n)\s*و?(?:عن|قال|وفي|في)\s*[:：]?\s*(?=\n+>)/g, '$1');   // a loose «عن» just above a text
  return out.replace(/(﴾ \[[^\]\n]{3,30}\]|\(رياض الصالحين [٠-٩]+\)) +(?=\S)/g, '$1\n\n').replace(/\n{3,}/g, '\n\n').trim();
}
const DHIKR = new Set(['سبحان الله', 'الحمد لله', 'لا إله إلا الله', 'الله أكبر', 'أستغفر الله', 'أستغفر الله وأتوب إليه', 'أستغفر الله العظيم', 'سبحان الله وبحمده', 'سبحان الله العظيم', 'سبحان الله وبحمده سبحان الله العظيم', 'لا حول ولا قوة إلا بالله', 'حسبي الله ونعم الوكيل', 'اللهم صل على محمد', 'اللهم صل وسلم على نبينا محمد', 'إن شاء الله', 'أعوذ بالله من الشيطان الرجيم', 'بسم الله', 'سبحان الله والحمد لله ولا إله إلا الله والله أكبر', 'اللهم اغفر لي', 'رب اغفر لي'].map(bones));
const NEAR = /قال (?:الله|تعالى|تعالي|النبي|رسول)|قوله تعالى|يقول (?:الله|تعالى|النبي|رسول)|النبي|رسول الله|ﷺ|حديث|الحديث|رواه|أخرجه|متفق عليه|البخاري|صحيح مسلم|الترمذي|أبو داود|سورة|آية|القرآن|\([\u0621-\u064A\s]{2,14}\s*[:：]?\s*[\d٠-٩]+\)|\b(?:Prophet|hadith|Qur['’ʾ]?an|Allah (?:says|said)|Bukhari|Muslim|narrated|Surah|verse)\b/i;
// a quotation in the answer that is not one of ours: point at the real one if it is in the books, otherwise report it
async function audit(text, said = '', religion = false) {
  let t = String(text); const bad = [];
  // a verse in another language with its number: the app's own translation takes its place
  t = t.replace(/[*_]*[“"«]([^”"»\n]{12,700})[”"»][*_]*\s*[([]\s*(?:(?:Qur['’]?an|Q|Surah[^\d()]{0,24}|سورة[^\d()]{0,20})[\s,:]*)?(\d{1,3}\s*:\s*\d{1,3}(?:\s*[-–]\s*\d{1,3})?)\s*[)\]]/g, (m, q, ref) => /[\u0621-\u064A]/.test(q) ? m : `[[${ref.replace(/\s/g, '').replace('–', '-')}]]`);
  if (religion) {
    // words of a verse or a hadith written without any mark: marked, so that the true text and its place are shown
    await load();
    // (five words at least, and twenty letters: a few ordinary words together are not a verse)
    for (const r of runs(t.replace(/\[\[[^\]]*\]\]/g, m => ' '.repeat(m.length)), 5).filter(r => bones(t.slice(r.from, r.to)).length >= 15 && !/[﴿«"“]\s*$/.test(t.slice(0, r.from))).sort((a, b) => b.from - a.from)) {
      const before = t.slice(0, r.from), open = (before.match(/[﴿«“]/g) || []).length > (before.match(/[﴾»”]/g) || []).length; if (open) continue;   // inside a quotation: seen to below
      t = before + `«${t.slice(r.from, r.to)}»` + t.slice(r.to);
    }
  }
  if (!/[﴿«"“{]/.test(t) && !/(?:رواه|أخرجه|البخاري|مسلم|Bukhari|Muslim)/.test(t)) return { text: t, bad };
  await load(); const mine = bones(said);
  // a hadith number of its own making goes first
  if (/(?:البخاري|مسلم|الترمذي|داود|النسائي|ماجه|أحمد|Bukhari|Muslim|Tirmidhi)/.test(t)) t = t.replace(/[،,]?\s*(?:برقم|رقم(?: الحديث)?|حديث رقم|no\.?|number|#|hadith)\s*[:(]?\s*[\d٠-٩]{1,5}/gi, '').replace(/((?:البخاري|مسلم|Bukhari|Muslim|Tirmidhi|الترمذي))\s*[:،,]?\s*[\d٠-٩]{2,5}/g, '$1');
  // words given to Allah or to His Messenger without quotation marks: marked as a quotation, then looked up like the rest
  t = t.replace(/((?:قال|يقول)\s+(?:الله\s+)?(?:تعالى|سبحانه|عز وجل|النبي|رسول الله)(?:\s*(?:ﷺ|صلى الله عليه وسلم))?\s*[:：]\s*)(?![«"“﴿[>\s])([^\n«"“﴿[]{14,}?)(?=[.\n؟!]|$)/g, '$1«$2»')
    .replace(/((?:Prophet|Messenger of Allah|Allah)[^.\n"“[]{0,40}\b(?:said|says|taught)\s*[:,]\s*)(?!["“[>\s])([A-Z][^\n"“[]{20,}?)(?=[.\n]|$)/g, '$1“$2”');
  const spots = [...t.matchAll(/﴿([^﴾]{6,})﴾(?:\s*[([][^)\]]{2,40}[)\]])?|[«"“]([^«»"“”]{14,600})[»"”](?:\s*[([][^)\]]{2,60}[)\]])?/g)];
  for (const m of spots.reverse()) {
    const q = m[1] || m[2], b = bones(q), near = t.slice(Math.max(0, m.index - 90), m.index + m[0].length + 70);
    const plainQuote = !m[1] && !NEAR.test(near); if (plainQuote && !religion) continue;   // an ordinary quotation
    if (!/[\u0621-\u064A]{3}/.test(plain(q))) { if (!plainQuote && NEAR.test(near) && !(mine && mine.includes(b)) && !said.includes(q)) bad.push(m[0].replace(/\s*[([][^)\]]*[)\]]$/, '')); continue; }
    if (DHIKR.has(b)) continue;                                                  // «أستغفر الله»: said, not quoted
    let mark = '';
    if (b.length >= 9) { const in_ = Q.flatMap(su => su.b.map((v, i) => v.includes(b) ? { s: su.s, a: i + 1, n: v.length } : null).filter(Boolean)).sort((x, y) => x.n - y.n)[0]; if (in_) mark = `[[${in_.s}:${in_.a}]]`;   // the verse that is nearest to being just these words
      else for (const su of Q) { const i = su.b.findIndex(v => v.includes(b)); if (i >= 0) { mark = `[[${su.s}:${i + 1}]]`; break; } const whole = su.b.join(''), at = b.length > 24 ? whole.indexOf(b) : -1; if (at >= 0) { let k = 0, x = 0; while (k + su.b[x].length <= at) k += su.b[x++].length; let y = x, e = k + su.b[x].length; while (e < at + b.length && y + 1 < su.b.length) e += su.b[++y].length; mark = `[[${su.s}:${x + 1}-${y + 1}]]`; break; } }
      if (!mark) { const h = H.find(x => x.b.includes(b)) || (b.length > 44 && H.find(x => x.b.includes(b.slice(0, 30)))); if (h) mark = `[[h${h.n}]]`; } }
    if (b.length > 4 && mine.includes(b) && !(mark && religion && mark[2] !== 'h')) continue;   // his own words, said back to him
    if (mark) t = t.slice(0, m.index) + mark + t.slice(m.index + m[0].length); else if (!plainQuote) bad.push(m[0].replace(/\s*[([][^)\]]*[)\]]$/, ''));
  }
  return { text: t, bad };
}
// the last guard: the sentence that carries an unknown quotation goes, and he is told
function drop(text, bad, ar) {
  let t = text; for (const q of bad) { const i = t.indexOf(q); if (i < 0) continue; let a = i, b = i + q.length; while (a > 0 && !/[\n.؟!?]/.test(t[a - 1])) a--; while (b < t.length && !/[\n.؟!?]/.test(t[b])) b++; t = (t.slice(0, a) + t.slice(b + 1)); }
  return t.replace(/\n{3,}/g, '\n\n').trim() + (ar ? '\n\n(حذفتُ نصًا لم أجده في المصحف ولا في رياض الصالحين، حتى لا أنسب إلى الدين ما لم يثبت عندي.)' : '\n\n(I left out a quotation I could not find in the Quran or in Riyad as-Salihin.)');
}
// his own case (a divorce, an oath, an inheritance): the same careful words every time, written by us and never by an AI
const own = q => personal(q) && (CUE.test(q) || CUE_EN.test(q));
const CASE = {
  ar: 'هذه من المسائل التي لا يُجاب فيها إلا بعد سماع ما حدث كاملًا: ما قيل بالضبط، والحال وقتها، وما كان قبل ذلك. لهذا لا أعطيك فيها حكمًا، لا بكذا ولا بخلافه.\n\n**ما تفعله اليوم:**\n- اسأل جهة الفتوى الرسمية في بلدك (في السعودية: الرئاسة العامة للبحوث العلمية والإفتاء)، أو المحكمة في الطلاق والميراث.\n- اكتب الآن ما قيل وما حدث كما هو، قبل أن تنسى شيئًا منه.\n- اهدأ، ولا تبنِ على ظنّك شيئًا حتى تسمع الجواب.\n\nأسأل الله أن ييسّر أمرك ويصلح حالك.',
  en: 'This is a case that can only be answered by someone who hears all of it: the exact words, the state you were in, and what came before. So I will not give you a ruling on it, neither one way nor the other.\n\n**What to do today:**\n- Ask the official fatwa body of your country (in Saudi Arabia: the General Presidency of Scholarly Research and Ifta), or a scholar you trust; for divorce and inheritance, the court.\n- Write down now exactly what was said and what happened, before you forget any of it.\n- Stay calm, and build nothing on a guess until you have the answer.\n\nMay Allah make it easy for you and put your affairs right.' };
// «أكمل الآية: ومن يتق الله يجعل له»: found in the Mushaf by the app itself
async function complete(q) {
  const t = String(q); if (!/(?:[أا]كمل|كم[ّ]?ل|تكملة|[أا]تم[ّ]?)\s.{0,14}(?:ال)?[آا]ي|complete the (?:verse|ayah)/i.test(t)) return '';
  await load(); const r = runs(t, 3)[0]; if (!r?.s) return '';
  const said = bones(t.slice(r.from, r.to)), all = Q.flatMap(su => su.v.map((v, i) => ({ s: su.s, a: i + 1, b: su.b[i], n: v.length }))).filter(x => x.b.includes(said)).sort((x, y) => x.n - y.n).slice(0, 3); if (!all.length) return '';
  const en = !/[\u0621-\u064A]{3}.*[\u0621-\u064A]{3}/.test(t.replace(t.slice(r.from, r.to), '')), body = await fill(all.map(x => `[[${x.s}:${x.a}]]`).join('\n'), en ? 'en' : 'ar');
  return (en ? (all.length > 1 ? 'These words come in more than one verse:' : 'The verse is:') : (all.length > 1 ? 'وردت هذه الكلمات في أكثر من آية:' : 'الآية كاملة:')) + '\n' + body;
}
window.JundSources = { bones, exact, daily, complete, own, CASE, load, runs, find, findHadith, findVerses, forAI, islamic, personal, fill, audit, drop, verse, hadith, plain };
})();
