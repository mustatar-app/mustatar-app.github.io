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

/* The morning and evening wird used in Mustatar (the list the brothers gave), in four groups.
   e: the evening wording; only: said only in the morning or only in the evening; n: how many times (0 = as many as you like). */
const WIRD = [
  { g: 'الآيات', items: [
    { t: 'أعوذ بالله من الشيطان الرجيم {اللَّهُ لَا إِلَهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ لَهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ مَنْ ذَا الَّذِي يَشْفَعُ عِنْدَهُ إِلَّا بِإِذْنِهِ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ وَلَا يُحِيطُونَ بِشَيْءٍ مِنْ عِلْمِهِ إِلَّا بِمَا شَاءَ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ وَلَا يَئُودُهُ حِفْظُهُمَا وَهُوَ الْعَلِيُّ الْعَظِيمُ}', n: 1, src: 'آية الكرسي' },
    { only: 'evening', t: '{آمَنَ الرَّسُولُ بِمَا أُنزِلَ إِلَيْهِ مِن رَّبِّهِ وَالْمُؤْمِنُونَ كُلٌّ آمَنَ بِاللَّهِ وَمَلَائِكَتِهِ وَكُتُبِهِ وَرُسُلِهِ لَا نُفَرِّقُ بَيْنَ أَحَدٍ مِّن رُّسُلِهِ وَقَالُوا سَمِعْنَا وَأَطَعْنَا غُفْرَانَكَ رَبَّنَا وَإِلَيْكَ الْمَصِيرُ * لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا لَهَا مَا كَسَبَتْ وَعَلَيْهَا مَا اكْتَسَبَتْ رَبَّنَا لَا تُؤَاخِذْنَا إِن نَّسِينَا أَوْ أَخْطَأْنَا رَبَّنَا وَلَا تَحْمِلْ عَلَيْنَا إِصْرًا كَمَا حَمَلْتَهُ عَلَى الَّذِينَ مِن قَبْلِنَا رَبَّنَا وَلَا تُحَمِّلْنَا مَا لَا طَاقَةَ لَنَا بِهِ وَاعْفُ عَنَّا وَاغْفِرْ لَنَا وَارْحَمْنَا أَنتَ مَوْلَانَا فَانصُرْنَا عَلَى الْقَوْمِ الْكَافِرِينَ}', n: 1, src: 'آخر آيتين من سورة البقرة، بعد دخول وقت المغرب' },
    { t: 'بسم الله الرحمن الرحيم {قُلْ هُوَ اللَّهُ أَحَدٌ * اللَّهُ الصَّمَدُ * لَمْ يَلِدْ وَلَمْ يُولَدْ * وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ}', n: 3, src: 'سورة الإخلاص' },
    { t: 'بسم الله الرحمن الرحيم {قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ * مِن شَرِّ مَا خَلَقَ * وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ * وَمِن شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ * وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ}\nبسم الله الرحمن الرحيم {قُلْ أَعُوذُ بِرَبِّ النَّاسِ * مَلِكِ النَّاسِ * إِلَهِ النَّاسِ * مِن شَرِّ الْوَسْوَاسِ الْخَنَّاسِ * الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ * مِنَ الْجِنَّةِ وَالنَّاسِ}', n: 3, src: 'المعوذتان' },
  ] },
  { g: 'المصبحات', ge: 'الممسيات', items: [
    { t: 'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذَا الْيَوْمِ وَخَيْرَ مَا بَعْدَهُ، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذَا الْيَوْمِ وَشَرِّ مَا بَعْدَهُ، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ.',
      e: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذِهِ اللَّيْلَةِ وَخَيْرَ مَا بَعْدَهَا، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذِهِ اللَّيْلَةِ وَشَرِّ مَا بَعْدَهَا، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ.', n: 1, src: 'رواه مسلم' },
    { t: 'اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ.', e: 'اللَّهُمَّ بِكَ أَمْسَيْنَا، وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ الْمَصِيرُ.', n: 1, src: 'رواه الترمذي' },
    { t: 'اللَّهُمَّ إِنِّي أَصْبَحْتُ أُشْهِدُكَ، وَأُشْهِدُ حَمَلَةَ عَرْشِكَ، وَمَلَائِكَتَكَ، وَجَمِيعَ خَلْقِكَ، أَنَّكَ أَنْتَ اللهُ لَا إِلَهَ إِلَّا أَنْتَ وَحْدَكَ لَا شَرِيكَ لَكَ، وَأَنَّ مُحَمَّدًا عَبْدُكَ وَرَسُولُكَ.', e: 'اللَّهُمَّ إِنِّي أَمْسَيْتُ أُشْهِدُكَ، وَأُشْهِدُ حَمَلَةَ عَرْشِكَ، وَمَلَائِكَتَكَ، وَجَمِيعَ خَلْقِكَ، أَنَّكَ أَنْتَ اللهُ لَا إِلَهَ إِلَّا أَنْتَ وَحْدَكَ لَا شَرِيكَ لَكَ، وَأَنَّ مُحَمَّدًا عَبْدُكَ وَرَسُولُكَ.', n: 4, src: 'من قالها حين يصبح أو يمسي أربع مرات أعتقه الله من النار. رواه أبو داود' },
    { t: 'اللَّهُمَّ مَا أَصْبَحَ بِي مِنْ نِعْمَةٍ، أَوْ بِأَحَدٍ مِنْ خَلْقِكَ، فَمِنْكَ وَحْدَكَ لَا شَرِيكَ لَكَ، فَلَكَ الْحَمْدُ وَلَكَ الشُّكْرُ.', e: 'اللَّهُمَّ مَا أَمْسَى بِي مِنْ نِعْمَةٍ، أَوْ بِأَحَدٍ مِنْ خَلْقِكَ، فَمِنْكَ وَحْدَكَ لَا شَرِيكَ لَكَ، فَلَكَ الْحَمْدُ وَلَكَ الشُّكْرُ.', n: 1, src: 'من قالها حين يصبح فقد أدى شكر يومه، ومن قالها حين يمسي فقد أدى شكر ليلته. رواه أبو داود' },
    { t: 'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ رَبِّ الْعَالَمِينَ، اللَّهُمَّ إِنِّي أَسْأَلُكَ خَيْرَ هَذَا الْيَوْمِ: فَتْحَهُ وَنَصْرَهُ وَنُورَهُ وَبَرَكَتَهُ وَهُدَاهُ، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِيهِ وَشَرِّ مَا بَعْدَهُ.', e: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ رَبِّ الْعَالَمِينَ، اللَّهُمَّ إِنِّي أَسْأَلُكَ خَيْرَ هَذِهِ اللَّيْلَةِ: فَتْحَهَا وَنَصْرَهَا وَنُورَهَا وَبَرَكَتَهَا وَهُدَاهَا، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِيهَا وَشَرِّ مَا بَعْدَهَا.', n: 1, src: 'رواه أبو داود' },
    { t: 'أَصْبَحْنَا عَلَى فِطْرَةِ الْإِسْلَامِ، وَعَلَى كَلِمَةِ الْإِخْلَاصِ، وَعَلَى دِينِ نَبِيِّنَا مُحَمَّدٍ صَلَّى اللهُ عَلَيْهِ وَسَلَّمَ، وَعَلَى مِلَّةِ أَبِينَا إِبْرَاهِيمَ، حَنِيفًا مُسْلِمًا وَمَا كَانَ مِنَ الْمُشْرِكِينَ.', e: 'أَمْسَيْنَا عَلَى فِطْرَةِ الْإِسْلَامِ، وَعَلَى كَلِمَةِ الْإِخْلَاصِ، وَعَلَى دِينِ نَبِيِّنَا مُحَمَّدٍ صَلَّى اللهُ عَلَيْهِ وَسَلَّمَ، وَعَلَى مِلَّةِ أَبِينَا إِبْرَاهِيمَ، حَنِيفًا مُسْلِمًا وَمَا كَانَ مِنَ الْمُشْرِكِينَ.', n: 1, src: 'رواه أحمد' },
    { t: 'أَصْبَحْتُ أُثْنِي عَلَيْكَ حَمْدًا، وَأَشْهَدُ أَنْ لَا إِلَهَ إِلَّا اللهُ.', e: 'أَمْسَيْتُ أُثْنِي عَلَيْكَ حَمْدًا، وَأَشْهَدُ أَنْ لَا إِلَهَ إِلَّا اللهُ.', n: 3, src: 'رواه النسائي في «عمل اليوم والليلة» (571)، وهو في «السنن الكبرى» (9/212)' },
  ] },
  { g: 'المفردات', items: [
    { t: 'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي، فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ.', n: 1, src: 'سيد الاستغفار: من قالها موقنًا بها حين يصبح فمات من يومه دخل الجنة، ومن قالها موقنًا بها حين يمسي فمات من ليلته دخل الجنة. رواه البخاري' },
    { t: 'اللَّهُمَّ عَالِمَ الْغَيْبِ وَالشَّهَادَةِ، فَاطِرَ السَّمَاوَاتِ وَالْأَرْضِ، رَبَّ كُلِّ شَيْءٍ وَمَلِيكَهُ، أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا أَنْتَ، أَعُوذُ بِكَ مِنْ شَرِّ نَفْسِي، وَمِنْ شَرِّ الشَّيْطَانِ وَشِرْكِهِ، وَأَنْ أَقْتَرِفَ عَلَى نَفْسِي سُوءًا، أَوْ أَجُرَّهُ إِلَى مُسْلِمٍ.', n: 1, src: 'رواه الترمذي' },
    { t: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ، اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي دِينِي وَدُنْيَايَ وَأَهْلِي وَمَالِي، اللَّهُمَّ اسْتُرْ عَوْرَاتِي، وَآمِنْ رَوْعَاتِي، اللَّهُمَّ احْفَظْنِي مِنْ بَيْنِ يَدَيَّ، وَمِنْ خَلْفِي، وَعَنْ يَمِينِي، وَعَنْ شِمَالِي، وَمِنْ فَوْقِي، وَأَعُوذُ بِعَظَمَتِكَ أَنْ أُغْتَالَ مِنْ تَحْتِي.', n: 1, src: 'رواه أبو داود' },
    { t: 'يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ، أَصْلِحْ لِي شَأْنِي كُلَّهُ، وَلَا تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ.', n: 1, src: 'رواه الترمذي' },
    { t: 'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَالْعَجْزِ وَالْكَسَلِ، وَالْجُبْنِ وَالْبُخْلِ، وَضَلَعِ الدَّيْنِ، وَغَلَبَةِ الرِّجَالِ.', n: 1, src: 'رواه البخاري في صحيحه' },
    { t: 'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْعَجْزِ وَالْكَسَلِ، وَالْجُبْنِ وَالْهَرَمِ وَالْبُخْلِ، وَأَعُوذُ بِكَ مِنْ عَذَابِ الْقَبْرِ، وَمِنْ فِتْنَةِ الْمَحْيَا وَالْمَمَاتِ.', n: 1, src: 'رواه البخاري ومسلم' },
    { t: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ الَّتِي لَا يُجَاوِزُهُنَّ بَرٌّ وَلَا فَاجِرٌ، مِنْ شَرِّ مَا خَلَقَ وَذَرَأَ وَبَرَأَ، وَمِنْ شَرِّ مَا يَنْزِلُ مِنَ السَّمَاءِ، وَمِنْ شَرِّ مَا يَعْرُجُ فِيهَا، وَمِنْ شَرِّ مَا ذَرَأَ فِي الْأَرْضِ، وَمِنْ شَرِّ مَا يَخْرُجُ مِنْهَا، وَمِنْ شَرِّ فِتَنِ اللَّيْلِ وَالنَّهَارِ، وَمِنْ شَرِّ كُلِّ طَارِقٍ إِلَّا طَارِقًا يَطْرُقُ بِخَيْرٍ يَا رَحْمَنُ.', n: 1, src: 'رواه أحمد' },
    { t: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا، وَرِزْقًا طَيِّبًا، وَعَمَلًا مُتَقَبَّلًا.', n: 1, src: 'رواه ابن ماجه' },
    { t: 'اللَّهُمَّ إِنِّي عَبْدُكَ، ابْنُ عَبْدِكَ، ابْنُ أَمَتِكَ، نَاصِيَتِي بِيَدِكَ، مَاضٍ فِيَّ حُكْمُكَ، عَدْلٌ فِيَّ قَضَاؤُكَ، أَسْأَلُكَ اللَّهُمَّ بِكُلِّ اسْمٍ هُوَ لَكَ سَمَّيْتَ بِهِ نَفْسَكَ، أَوْ أَنْزَلْتَهُ فِي كِتَابِكَ، أَوْ عَلَّمْتَهُ أَحَدًا مِنْ خَلْقِكَ، أَوِ اسْتَأْثَرْتَ بِهِ فِي عِلْمِ الْغَيْبِ عِنْدَكَ، أَنْ تَجْعَلَ الْقُرْآنَ رَبِيعَ قَلْبِي، وَنُورَ صَدْرِي، وَجَلَاءَ حُزْنِي، وَذَهَابَ هَمِّي وَغَمِّي.', n: 1, src: '' },
    { t: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ بِنُورِ وَجْهِكَ الَّذِي أَشْرَقَتْ لَهُ السَّمَاوَاتُ وَالْأَرْضُ، أَنْ تَجْعَلَنِي فِي حِرْزِكَ وَحِفْظِكَ وَجِوَارِكَ وَتَحْتَ كَنَفِكَ.', n: 1, src: 'من دعاء ابن عباس رضي الله عنهما، رواه ابن أبي شيبة وغيره، وإسناده صحيح. قال العصيمي: من خير الدعاء بعد دعاء الأنبياء دعاء الصحابة.' },
    { t: 'أَعُوذُ بِوَجْهِ اللَّهِ الْعَظِيمِ الَّذِي لَيْسَ شَيْءٌ أَعْظَمَ مِنْهُ، وَبِكَلِمَاتِ اللَّهِ التَّامَّاتِ الَّتِي لَا يُجَاوِزُهُنَّ بَرٌّ وَلَا فَاجِرٌ، وَبِأَسْمَاءِ اللَّهِ الْحُسْنَى كُلِّهَا مَا عَلِمْتُ مِنْهَا وَمَا لَمْ أَعْلَمْ، مِنْ شَرِّ مَا خَلَقَ وَذَرَأَ وَبَرَأَ، وَمِنْ شَرِّ كُلِّ دَابَّةٍ هُوَ آخِذٌ بِنَاصِيَتِهَا، إِنَّ رَبِّي عَلَى صِرَاطٍ مُسْتَقِيمٍ.', n: 1, src: 'كان كعب الأحبار لا يترك هذا الدعاء، ويقول: لولا هذا الدعاء لسحرتني يهود.' },
  ] },
  { g: 'المكررات', items: [
    { t: 'اللَّهُمَّ عَافِنِي فِي بَدَنِي، اللَّهُمَّ عَافِنِي فِي سَمْعِي، اللَّهُمَّ عَافِنِي فِي بَصَرِي، لَا إِلَهَ إِلَّا أَنْتَ، اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْكُفْرِ وَالْفَقْرِ، وَأَعُوذُ بِكَ مِنْ عَذَابِ الْقَبْرِ، لَا إِلَهَ إِلَّا أَنْتَ.', n: 3, src: 'أخرجه أبو داود وأحمد في «المسند» والنسائي في «الكبرى» والبخاري في «الأدب المفرد»' },
    { t: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ، وَهُوَ السَّمِيعُ الْعَلِيمُ.', n: 3, src: 'من قالها ثلاثًا إذا أصبح وثلاثًا إذا أمسى لم يضره شيء. رواه ابن ماجه' },
    { t: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ.', n: 3, src: 'من قالها حين يصبح لم تضره عقرب حتى يمسي، ومن قالها حين يمسي لم تضره حتى يصبح. أخرجه مسلم' },
    { t: 'رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ صَلَّى اللهُ عَلَيْهِ وَسَلَّمَ نَبِيًّا.', n: 3, src: 'من قالها ثلاثًا حين يصبح وثلاثًا حين يمسي كان حقًا على الله أن يرضيه يوم القيامة. رواه أحمد' },
    { only: 'morning', t: 'سُبْحَانَ اللَّهِ عَدَدَ خَلْقِهِ، وَسُبْحَانَ اللَّهِ رِضَا نَفْسِهِ، وَسُبْحَانَ اللَّهِ زِنَةَ عَرْشِهِ، وَسُبْحَانَ اللَّهِ مِدَادَ كَلِمَاتِهِ.', n: 3, src: 'يقولها ثلاث مرات إذا أصبح. رواه مسلم' },
    { t: 'حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ، عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ.', n: 7, src: '' },
    { t: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ.', n: 100, src: 'من قالها مائة مرة حين يصبح وحين يمسي لم يأت أحد يوم القيامة بأفضل مما جاء به إلا أحد قال مثل ما قال أو زاد عليه. رواه مسلم' },
    { t: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.', n: 100, src: 'رواه البخاري ومسلم' },
    { t: 'أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ.', n: 100, src: 'رواه البخاري' },
    { t: 'رَبِّ اغْفِرْ لِي وَتُبْ عَلَيَّ، إِنَّكَ أَنْتَ التَّوَّابُ الْغَفُورُ.', n: 0, src: 'عدد مفتوح. يُعَدّ للنبي ﷺ أكثر من مائة مرة في المجلس الواحد.' },
    { t: 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ.', n: 0, src: 'عدد مفتوح' },
    { t: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ.', n: 0, src: 'عدد مفتوح' },
  ] },
];

// the wird for this time of day, with its group titles
function wird(which) {
  const out = [];
  for (const g of WIRD) for (const x of g.items) {
    if (x.only && x.only !== which) continue;
    out.push({ g: which === 'evening' && g.ge ? g.ge : g.g, t: which === 'evening' && x.e ? x.e : x.t, n: x.n, src: x.src });
  }
  return out;
}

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
  const isWird = cur.id === 'morning' || cur.id === 'evening';
  const secs = isWird ? [] : (f ? f.sec : cur.sec).filter(k => b[k]);
  const items = isWird ? wird(cur.id) : secs.flatMap(k => (b[k].text || []).map((t, i) => ({ k, i, t: clean(t), n: countOf(t) })))
    .filter(x => !/^الحمد لله وحده ، والصلاة والسلام على من لا نبي بعده\s*$/.test(x.t));
  const p = prog(), key = cur.id === 'sec' ? 'sec:' + cur.title : cur.id;
  const st = p.sets[key] ||= { left: {}, of: items.length };
  const leftOf = (x, j) => x.n === 0 ? ((st.left[j] || 0) > 0 ? 0 : 1) : (st.left[j] ?? x.n);
  const said = j => st.left[j] || 0;
  const doneN = items.filter((x, j) => leftOf(x, j) <= 0).length;
  const title = f ? (AR() ? f.ar : f.en) : cur.title;
  s.innerHTML = `<div class="az-top"><button type="button" class="ghost small" id="az-back">‹ ${L('Back', 'رجوع')}</button><b class="az-title">${f?.ic || '📖'} ${esc(title)}</b><button type="button" class="ghost small" id="az-reset">${L('Restart', 'من جديد')}</button></div>
    <div class="az-bar"><i style="width:${items.length ? Math.round(doneN / items.length * 100) : 0}%"></i></div>
    <p class="muted fine az-count">${num(doneN)} / ${num(items.length)}</p>
    <div class="az-list">${items.map((x, j) => { const left = leftOf(x, j), head = x.g && x.g !== items[j - 1]?.g ? `<h3 class="az-g">${esc(x.g)}</h3>` : ''; return `${head}<div class="az-card ${left <= 0 && x.n !== 0 ? 'done' : ''}" data-j="${j}">
      <p class="az-text" lang="ar">${esc(x.t)}</p>${x.src ? `<p class="az-src">${esc(x.src)}</p>` : ''}
      <button type="button" class="az-tap ${x.n === 0 ? 'open' : ''}" data-tap="${j}" aria-label="${L('Count', 'عدّ')}">${x.n === 0 ? (said(j) ? num(said(j)) : '+') : left <= 0 ? '✓' : num(left)}</button></div>`; }).join('')}</div>
    ${isWird ? `<button type="button" class="link az-more" id="az-hisn">${L('The full morning and evening adhkar from Hisn al-Muslim', 'أذكار الصباح والمساء كاملة من حصن المسلم')}</button>` : ''}
    <details class="az-notes" ${isWird ? 'hidden' : ''}><summary>${L('Sources and virtues', 'المصادر والفضل')}</summary>${secs.map(k => (b[k].footnote || []).map(n => `<p>${esc(n)}</p>`).join('')).join('')}</details>`;
  $('#az-back', s).onclick = () => { cur = null; paint(); };
  $('#az-hisn', s)?.addEventListener('click', () => { cur = { id: 'sec', sec: ['أذكار الصباح والمساء'], title: 'أذكار الصباح والمساء' }; paint(); });
  $('#az-reset', s).onclick = () => { delete p.sets[key]; saveProg(p); paint(); };
  $$('[data-tap]', s).forEach(btn => btn.onclick = () => {
    const j = Number(btn.dataset.tap), x = items[j];
    if (x.n === 0) { st.left[j] = said(j) + 1; st.n = items.filter((y, k) => leftOf(y, k) <= 0).length; st.of = items.length; st.done = st.n === items.length; saveProg(p); navigator.vibrate?.(10); btn.textContent = num(st.left[j]); $('.az-bar i', s).style.width = Math.round(st.n / items.length * 100) + '%'; $('.az-count', s).textContent = `${num(st.n)} / ${num(items.length)}`; if (st.done) { window.JundCal?.toast(L('✓ Done. May Allah accept it.', '✓ تمّت. تقبّل الله منك.'), 3000); window.JundAdhkar?.paintToday?.(); } return; }
    const left = Math.max(0, leftOf(x, j) - 1); st.left[j] = left;
    st.n = items.filter((y, k) => leftOf(y, k) <= 0).length; st.of = items.length; st.done = st.n === items.length;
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
  const show = (window.JundHomeShow ? window.JundHomeShow() : (store.get('homeShow', {}) || {})).adhkar !== false;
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
