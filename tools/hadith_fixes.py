"""Misprints of the digital copy of Riyad as-Salihin, corrected (23 December 2026).
Found by comparing every word with al-Bukhari and Muslim (a word that stands in neither book in that place), then read one
by one in its sentence. Only what is plainly a misprint is here; wordings that an-Nawawi's book really has are left alone.
  python3 tools/hadith_fixes.py            corrects data/hadith.json (running it again changes nothing)"""
import json, re, sys

FIX = {
    1271: [('لا إله إلى الله', 'لا إله إلا الله')], 571: [('إلى فى اثنتين', 'إلا في اثنتين')],
    396: [('إلى ذراع', 'إلا ذراع'), ('بعلم أهل النار', 'بعمل أهل النار')], 496: [('الحمد الله', 'الحمد لله')],
    1712: [('خلف على', 'حلف على')], 1679: [('عن الله يوم القيامة', 'عند الله يوم القيامة')], 1623: [('الأمر المعروف', 'الأمر بالمعروف')],
    551: [('يمن تعول', 'بمن تعول')], 376: [('إما عادل', 'إمام عادل')], 1433: [('لقد كنت بعدك', 'لقد قلت بعدك'), ('المؤمنيين', 'المؤمنين')],
    1436: [('والذكرات', 'والذاكرات')], 1796: [('وهم لكم', 'وهي لكم')], 1766: [('على جلده', 'إلى جلده')], 1586: [('ألا لا غادر', 'ألا ولا غادر')],
    787: [('الإداواة', 'الإداوة')], 588: [('فىالطريق', 'في الطريق')], 1837: [('قالك', 'قال:')], 149: [('الدراداء', 'الدرداء')], 42: [('وجههه', 'وجهه')], 572: [('فقالو»', 'فقالوا»'), ('فقالو:', 'فقالوا:')],
    586: [('ندعوا بالموت', 'ندعو بالموت')], 633: [('ومالا يعطى', 'وما لا يعطى')], 668: [('وأطيعو؛', 'وأطيعوا؛')], 919: [('لا تدعو علي أنفسكم', 'لا تدعوا على أنفسكم')], 1497: [('ولا تدعو على', 'ولا تدعوا على')],
    1051: [('تغلبو على', 'تغلبوا على')], 1074: [('أوقتها', 'وقتها')], 1624: [('فقالم', 'فقام')], 1430: [('راكع.-أو ساجد-', 'راكع أو ساجد')],
    1803: [('فهو كافر', 'فهو كفر')], 188: [('لا، الإمام أقاموا', 'لا، ما أقاموا')], 220: [('دما حرا»', 'دمًا حرامًا»')], 1530: [('كعب مالك', 'كعب بن مالك')], 185: [('مالا يفعلون', 'ما لا يفعلون')],
    1064: [('درجة))', 'درجة')],
    1807: [('تعالى أقامرك', 'تعال أقامرك')], 1884: [('ملأى، في سورة يقول الله', 'ملأى، فيقول الله')], 98: [('تنفطر', 'تتفطر')], 775: [('في سنة', 'في شنة')],
    925: [('وأشار إلا لسانه', 'وأشار إلى لسانه')], 935: [('تمنين أن', 'تمنيت أن')], 987: [('إذ كنا', 'إذا كنا')], 1210: [('عقال كانوا', 'عقالاً كانوا')],
    1331: [('جار رجل', 'جاء رجل')], 1011: [('أن رجل سمع', 'أن رجلاً سمع')], 815: [('إحدى عشرا ركعة', 'إحدى عشرة ركعة')], 350: [('الأسوق', 'الأسواق')],
    519: [('ذوقاً', 'ذواقاً'), ('الأثاقي', 'الأثافي')], 1850: [('كيلاً', 'كليلاً')], 417: [('فغدما', 'فغدا')], 700: [('رجالً', 'رجالاً')], 709: [('هل أجد له باب،', 'هل أجد له باباً،')],
    141: [('أبي موس ', 'أبي موسى ')], 173: [('البدي ', 'البدري ')], 242: [('رضي الله عنه النبي', 'رضي الله عنه عن النبي')], 262: [('سهل بن سعيد', 'سهل بن سعد')],
    117: [('جنادة رضي الله عنها', 'جنادة رضي الله عنه')], 1763: [('جويرة بنت الحارس', 'جويرية بنت الحارث')], 236: [('رضي الله عنه ﷺ', 'رضي الله عنه عن النبي ﷺ')],
    54: [('رضي الله عن النبي', 'رضي الله عنه عن النبي')], 239: [('رسول الله r', 'رسول الله ﷺ')], 151: [('رسول الله 0', 'رسول الله ﷺ'), (' (', '')], 31: [(' (', '')],
    218: [('«: أ', '«أ')], 405: [('ماقدم', 'ما قدم')], 954: [('مننفسك', 'من نفسك')], 1048: [(' (11)', '')], 119: [('الثالث عنه', 'عن أبي ذر رضي الله عنه')], 120: [('الرابع عنه:', 'عن أبي ذر رضي الله عنه:')],
}
DROP = {351, 372, 525, 591, 1455}   # an-Nawawi's notes on spelling stand in the middle of the text; 1455: no narrator, and lines typed twice
MARKS = '[\u064B-\u0652\u0670\u0640]*'
def loose(s): return ''.join(re.escape(c) + (MARKS if '\u0621' <= c <= '\u064A' else '') for c in s)   # with or without vowels

def quotes(t):
    """« and » typed the wrong way round: put in turn by what stands before them. If that does not come out even, the
    marks are taken away: the words are the hadith, the marks are only typing."""
    odd = lambda x: re.search(r'[:،]\s*»|«\s*[،.؛]|\S»[\u0621-\u064A]|«\s|\S«|»\s*(?:يا رسول|أرأيت)', x) or re.search('«[^»]*«|»[^«]*»', x) or x.count('«') != x.count('»') or re.match('[^«]*»', x)
    if not odd(t): return t
    x = re.sub(r'»(?=[\u0621-\u064A])', '» ', t)
    if not odd(x): return x
    out, open_ = [], False
    for k, c in enumerate(t):
        if c in '«»':
            before = re.sub('[\u064B-\u0652\u0640]', '', ''.join(out)).rstrip()
            speech = bool(re.search(r'(?:[:،]|(?:قال|فقال|يقول|ﷺ))$', before)) and not before.endswith('»')
            open_ = speech; out.append(' «' if speech else '» ')
        else: out.append(c)
    x = re.sub(r'\s+', ' ', ''.join(out)); x = re.sub(r'«\s+', '«', x); x = re.sub(r'\s+»', '»', x); x = re.sub(r'»\s+(?=[،.؛:؟!])', '»', x).strip()
    return x if not odd(x) else re.sub(r'\s+', ' ', t.replace('«', ' ').replace('»', ' ')).replace(' ،', '،').replace(' .', '.').replace(' ؟', '؟').strip()

def polish(n, t):
    for _ in range(4): t = once(n, t)
    return t
def once(n, t):
    for a, b in FIX.get(n, []): t = re.sub(loose(a), b, t)
    t = re.sub(r'^و?(?:فال|ال)(?:أول|ثاني|ثالث|رابع|خامس|سادس|سابع|ثامن|تاسع|عاشر)[؛:\s]*(?=عن)', '', t)
    t = re.sub(r'^و\s*(?=عن )', '', t)
    t = re.sub(r'ﷺى?(?: الله عليه وسلم)+', 'ﷺ', t); t = re.sub(r'(?<!ل)رسول ﷺ', 'رسول الله ﷺ', t)
    t = quotes(t)
    t = re.sub(r'\s*-ب(?:كسر|ضم|فتح)[^-]{3,60}-', '', t)
    t = re.sub(r'\(\(\s*([^():]{2,14}):\s*(\d+)\s*\)\)', lambda m: f'[{m[1].strip()}: ' + m[2].translate(str.maketrans('0123456789', '٠١٢٣٤٥٦٧٨٩')) + ']', t)
    t = re.sub(r'\s*\(\([^()]*$', '', t)                                          # a reference cut in the middle
    t = t.replace('((', '(').replace('))', ')')
    t = re.sub(r'\{\s+', '{', t); t = re.sub(r'\s+\}', '}', t)
    t = t.replace('_!', '!').replace('!؟', '؟!').replace('.؟', '؟').replace('،:', '،').replace('.»', '»').replace('«.', '«')
    return re.sub(r'\s+', ' ', re.sub(r'(?:[:،؛]|\s)+$', '', t)).strip()

if __name__ == '__main__':
    p = sys.argv[1] if len(sys.argv) > 1 else 'data/hadith.json'; d = json.load(open(p, encoding='utf-8')); out = []; k = 0
    for n, t, s in d:
        if n in DROP: k += 1; continue
        x = polish(n, t); k += x != t; out.append([n, x, s])
        if '-v' in sys.argv and x != t: print(n, x[:900], '\n')
    json.dump(out, open(p, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(len(d), '→', len(out), 'hadiths;', k, 'changed')
