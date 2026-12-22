/* Mustatar — كلمة اليوم (the word of the day): once a day, when the app opens, one calm card: a verse or a word of the
   Companions and the scholars (Ibn Taymiyyah, Ibn al-Qayyim, Ibn Rajab and the salaf) on zuhd, taqwa, patience and
   trust in Allah — in Arabic, with its meaning in the reader's language (English by default; Arabic readers get
   al-Muyassar under the verse). Every saying was checked against the printed book; the page is given with it.
   Meanings of the verses come from the app's own translations (data/q); meanings of the sayings are our renderings. */
(() => {
'use strict';
const J = window.JN; if (!J) return;
const { store, esc } = J;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const A = () => window.ZadLang === 'ar', L = (en, ar) => A() ? ar : en;
const arN = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);

const THEMES = { zuhd: ['Zuhd', 'الزهد'], taqwa: ['Taqwa', 'التقوى'], sabr: ['Patience', 'الصبر'], tawakkul: ['Trust in Allah', 'التوكل'], heart: ['The heart', 'القلب'] };
// verses: [surah, ayah, theme]; the text and its meaning are read from the app's Mushaf and translations
const VERSES = [[57, 20, 'zuhd'], [65, 2, 'taqwa'], [2, 153, 'sabr'], [65, 3, 'tawakkul'], [18, 46, 'zuhd'], [49, 13, 'taqwa'], [39, 10, 'sabr'], [3, 159, 'tawakkul'],
  [3, 185, 'zuhd'], [3, 102, 'taqwa'], [2, 155, 'sabr'], [9, 51, 'tawakkul'], [87, 17, 'zuhd'], [59, 18, 'taqwa'], [3, 200, 'sabr'], [33, 3, 'tawakkul'],
  [29, 64, 'zuhd'], [2, 197, 'taqwa'], [16, 127, 'sabr'], [8, 2, 'tawakkul'], [13, 28, 'heart'], [12, 90, 'sabr'], [3, 173, 'tawakkul'], [94, 5, 'sabr']];
// ar: as printed; en/ur/ul (Roman Urdu)/hi: the meaning
const SAYINGS = [
  { t: 'heart', by: 'ابن تيمية', ar: 'إنَّ في الدنيا جنَّةً من لم يدخلها لا يدخل جنَّة الآخرة', src: 'الوابل الصيب لابن القيم ص١٠٩ (ط. عطاءات العلم)',
    en: 'In this world there is a Paradise: whoever does not enter it will not enter the Paradise of the Hereafter.',
    ur: 'دنیا میں ایک جنت ہے، جو اس میں داخل نہ ہوا وہ آخرت کی جنت میں داخل نہیں ہوگا۔',
    ul: 'Duniya mein ek jannat hai, jo us mein dakhil na hua woh aakhirat ki jannat mein dakhil nahin hoga.',
    hi: 'दुनिया में एक जन्नत है, जो उसमें दाख़िल न हुआ वह आख़िरत की जन्नत में दाख़िल नहीं होगा।' },
  { t: 'sabr', by: 'عمر بن الخطاب رضي الله عنه', ar: 'وجدنا خيرَ عيشِنا بالصبر', src: 'صحيح البخاري، كتاب الرقاق، باب الصبر عن محارم الله',
    en: 'We found the best of our life in patience.', ur: 'ہم نے اپنی زندگی کا بہترین حصہ صبر میں پایا۔',
    ul: 'Hum ne apni zindagi ka behtareen hissa sabr mein paaya.', hi: 'हमने अपनी ज़िंदगी का सबसे अच्छा हिस्सा सब्र में पाया।' },
  { t: 'zuhd', by: 'علي بن أبي طالب رضي الله عنه', ar: 'ارتحلت الدنيا مدبرةً، وارتحلت الآخرة مقبلةً، ولكلِّ واحدةٍ منهما بنون، فكونوا من أبناء الآخرة، ولا تكونوا من أبناء الدنيا؛ فإنَّ اليوم عملٌ ولا حساب، وغدًا حسابٌ ولا عمل', src: 'صحيح البخاري، كتاب الرقاق، باب في الأمل وطوله',
    en: 'This world has set off, turning away, and the Hereafter has set off, coming near, and each has its children. So be children of the Hereafter, not children of this world: today there is action and no reckoning, and tomorrow reckoning and no action.',
    ur: 'دنیا پیٹھ پھیر کر جا رہی ہے اور آخرت سامنے سے آ رہی ہے، اور دونوں کے بیٹے ہیں۔ تو آخرت کے بیٹے بنو، دنیا کے بیٹے نہ بنو؛ کیونکہ آج عمل ہے حساب نہیں، اور کل حساب ہوگا عمل نہیں۔',
    ul: 'Duniya peeth pher kar ja rahi hai aur aakhirat saamne se aa rahi hai, aur dono ke bete hain. To aakhirat ke bete bano, duniya ke bete na bano; kyunke aaj amal hai hisaab nahin, aur kal hisaab hoga amal nahin.',
    hi: 'दुनिया पीठ फेरकर जा रही है और आख़िरत सामने से आ रही है, और दोनों के बेटे हैं। तो आख़िरत के बेटे बनो, दुनिया के बेटे न बनो; क्योंकि आज अमल है हिसाब नहीं, और कल हिसाब होगा अमल नहीं।' },
  { t: 'taqwa', by: 'طلق بن حبيب', ar: 'التقوى أن تعملَ بطاعة الله، على نورٍ من الله، ترجو ثوابَ الله، وأن تتركَ معصيةَ الله، على نورٍ من الله، تخافُ عقابَ الله', src: 'جامع العلوم والحكم لابن رجب ١/٤٠٠ (ت. الأرنؤوط)',
    en: 'Taqwa is to obey Allah, upon light from Allah, hoping for Allah’s reward; and to leave disobeying Allah, upon light from Allah, fearing Allah’s punishment.',
    ur: 'تقویٰ یہ ہے کہ تم اللہ کی طرف سے ملی روشنی پر اللہ کی اطاعت کرو، اللہ کے ثواب کی امید رکھتے ہوئے؛ اور اللہ کی طرف سے ملی روشنی پر اللہ کی نافرمانی چھوڑ دو، اللہ کے عذاب سے ڈرتے ہوئے۔',
    ul: 'Taqwa yeh hai ke tum Allah ki taraf se mili roshni par Allah ki itaa\'at karo, Allah ke sawaab ki umeed rakhte hue; aur Allah ki taraf se mili roshni par Allah ki nafarmani chhod do, Allah ke azaab se darte hue.',
    hi: 'तक़वा यह है कि तुम अल्लाह की ओर से मिली रौशनी पर अल्लाह की आज्ञा मानो, अल्लाह के सवाब की उम्मीद रखते हुए; और अल्लाह की ओर से मिली रौशनी पर अल्लाह की नाफ़रमानी छोड़ दो, अल्लाह के अज़ाब से डरते हुए।' },
  { t: 'sabr', by: 'ابن تيمية', ar: 'بالصبر واليقين تُنال الإمامة في الدين', src: 'مدارج السالكين لابن القيم ٢/١٥٤',
    en: 'Through patience and certainty, leadership in the religion is reached.', ur: 'صبر اور یقین ہی سے دین میں امامت ملتی ہے۔',
    ul: 'Sabr aur yaqeen hi se deen mein imamat milti hai.', hi: 'सब्र और यक़ीन से ही दीन में इमामत (अगुआई) मिलती है।' },
  { t: 'tawakkul', by: 'ابن القيم', ar: 'التوكُّل نصف الدين، والنصف الثاني الإنابة؛ فإنَّ الدين استعانةٌ وعبادة', src: 'مدارج السالكين ٢/١١٣ (ط. دار الكتاب العربي)',
    en: 'Trust in Allah is half of the religion, and the other half is turning back to Him; for the religion is seeking His help and worshipping Him.',
    ur: 'توکل آدھا دین ہے اور دوسرا آدھا انابت (اللہ کی طرف رجوع) ہے، کیونکہ دین مدد مانگنا اور عبادت کرنا ہے۔',
    ul: 'Tawakkul aadha deen hai aur doosra aadha inaabat (Allah ki taraf ruju\') hai, kyunke deen madad maangna aur ibaadat karna hai.',
    hi: 'तवक्कुल आधा दीन है और दूसरा आधा इनाबत (अल्लाह की ओर लौटना) है, क्योंकि दीन मदद माँगना और इबादत करना है।' },
  { t: 'zuhd', by: 'ابن تيمية', ar: 'الزهد تركُ ما لا ينفع في الآخرة، والورع تركُ ما تخاف ضرره في الآخرة', src: 'مدارج السالكين لابن القيم ٢/١٠',
    en: 'Zuhd is leaving what will not benefit you in the Hereafter; scrupulousness is leaving what you fear will harm you in the Hereafter.',
    ur: 'زہد یہ ہے کہ جو چیز آخرت میں فائدہ نہ دے اسے چھوڑ دو، اور ورع یہ ہے کہ جس چیز کے آخرت میں نقصان کا ڈر ہو اسے چھوڑ دو۔',
    ul: 'Zuhd yeh hai ke jo cheez aakhirat mein faida na de use chhod do, aur wara\' yeh hai ke jis cheez ke aakhirat mein nuqsaan ka dar ho use chhod do.',
    hi: 'ज़ुह्द यह है कि जो चीज़ आख़िरत में फ़ायदा न दे उसे छोड़ दो, और वरअ (परहेज़गारी) यह है कि जिस चीज़ से आख़िरत में नुक़सान का डर हो उसे छोड़ दो।' },
  { t: 'taqwa', by: 'عمر بن عبد العزيز', ar: 'ليس تقوى الله بصيام النهار، ولا بقيام الليل، والتخليط فيما بين ذلك، ولكن تقوى الله تركُ ما حرَّم الله، وأداءُ ما افترض الله، فمن رُزق بعد ذلك خيرًا فهو خيرٌ إلى خير', src: 'جامع العلوم والحكم لابن رجب ١/٤٠٠ (ت. الأرنؤوط)',
    en: 'Taqwa of Allah is not fasting the day and standing the night while mixing in between; taqwa of Allah is leaving what Allah forbade and doing what Allah made obligatory. Whoever is given good after that, it is good upon good.',
    ur: 'اللہ کا تقویٰ دن کے روزے اور رات کے قیام کا نام نہیں جبکہ بیچ میں ملاوٹ ہو؛ بلکہ اللہ کا تقویٰ اللہ کی حرام کی ہوئی چیزوں کو چھوڑنا اور اس کے فرائض ادا کرنا ہے۔ اس کے بعد جسے کوئی بھلائی ملے تو وہ بھلائی پر بھلائی ہے۔',
    ul: 'Allah ka taqwa din ke rozay aur raat ke qiyaam ka naam nahin jabke beech mein milaawat ho; balke Allah ka taqwa Allah ki haraam ki hui cheezon ko chhodna aur us ke faraiz ada karna hai. Is ke baad jise koi bhalaai mile to woh bhalaai par bhalaai hai.',
    hi: 'अल्लाह का तक़वा दिन के रोज़े और रात के क़ियाम का नाम नहीं जबकि बीच में मिलावट हो; बल्कि अल्लाह का तक़वा अल्लाह की हराम की हुई चीज़ों को छोड़ना और उसके फ़र्ज़ अदा करना है। इसके बाद जिसे कोई भलाई मिले तो वह भलाई पर भलाई है।' },
  { t: 'sabr', by: 'عبد الله بن مسعود رضي الله عنه', ar: 'الإيمان نصفان: نصفٌ صبرٌ، ونصفٌ شكر', src: 'عدة الصابرين لابن القيم ص١٠٨ (ط. دار ابن كثير)',
    en: 'Faith is two halves: half patience and half thankfulness.', ur: 'ایمان کے دو حصے ہیں: آدھا صبر اور آدھا شکر۔',
    ul: 'Imaan ke do hisse hain: aadha sabr aur aadha shukr.', hi: 'ईमान के दो हिस्से हैं: आधा सब्र और आधा शुक्र।' },
  { t: 'tawakkul', by: 'عبد الله بن عباس رضي الله عنهما', ar: '«حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ» قالها إبراهيم ﷺ حين أُلقي في النار، وقالها محمد ﷺ حين قالوا: ﴿إِنَّ النَّاسَ قَدْ جَمَعُوا لَكُمْ فَاخْشَوْهُمْ﴾', src: 'صحيح البخاري ٤٥٦٣',
    en: '“Allah is enough for us, and He is the best Guardian”: Ibrahim said it when he was thrown into the fire, and Muhammad ﷺ said it when they told him, “The people have gathered against you, so fear them.”',
    ur: '«ہمیں اللہ کافی ہے اور وہ بہترین کارساز ہے» — یہ بات ابراہیم علیہ السلام نے کہی جب انہیں آگ میں ڈالا گیا، اور محمد ﷺ نے کہی جب لوگوں نے کہا: «لوگ تمہارے خلاف جمع ہو گئے ہیں، ان سے ڈرو۔»',
    ul: '“Humein Allah kaafi hai aur woh behtareen kaarsaaz hai” — yeh baat Ibrahim (alaihis salaam) ne kahi jab unhein aag mein daala gaya, aur Muhammad ﷺ ne kahi jab logon ne kaha: “Log tumhare khilaaf jama ho gaye hain, un se daro.”',
    hi: '“हमें अल्लाह काफ़ी है और वह सबसे अच्छा कारसाज़ है” — यह बात इब्राहीम (अलैहिस्सलाम) ने कही जब उन्हें आग में डाला गया, और मुहम्मद ﷺ ने कही जब लोगों ने कहा: “लोग तुम्हारे ख़िलाफ़ जमा हो गए हैं, उनसे डरो।”' },
  { t: 'heart', by: 'ابن تيمية', ar: 'ما يصنع أعدائي بي؟ أنا جنَّتي وبستاني في صدري، أين رُحتُ فهي معي لا تفارقني؛ أنا حبسي خلوة، وقتلي شهادة، وإخراجي من بلدي سياحة', src: 'الوابل الصيب لابن القيم ص١٠٩ (ط. عطاءات العلم)',
    en: 'What can my enemies do to me? My Paradise and my garden are in my chest; wherever I go they are with me. My prison is a retreat with my Lord, my killing is martyrdom, and my exile from my land is a journey.',
    ur: 'میرے دشمن میرا کیا بگاڑ سکتے ہیں؟ میری جنت اور میرا باغ میرے سینے میں ہے، میں جہاں جاؤں وہ میرے ساتھ ہے۔ میری قید خلوت ہے، میرا قتل شہادت ہے، اور مجھے وطن سے نکالنا سیاحت ہے۔',
    ul: 'Mere dushman mera kya bigaad sakte hain? Meri jannat aur mera baagh mere seene mein hai, main jahan jaun woh mere saath hai. Meri qaid khalwat hai, mera qatl shahadat hai, aur mujhe watan se nikaalna siyaahat hai.',
    hi: 'मेरे दुश्मन मेरा क्या बिगाड़ सकते हैं? मेरी जन्नत और मेरा बाग़ मेरे सीने में है, मैं जहाँ जाऊँ वह मेरे साथ है। मेरी क़ैद एकांत है, मेरा क़त्ल शहादत है, और मुझे वतन से निकालना सैर है।' },
  { t: 'taqwa', by: 'أبو الدرداء رضي الله عنه', ar: 'تمامُ التقوى أن يتَّقي اللهَ العبدُ حتى يتَّقيه من مثقال ذرَّة، حتى يتركَ بعضَ ما يرى أنَّه حلالٌ خشيةَ أن يكون حرامًا، يكون حجابًا بينه وبين الحرام', src: 'جامع العلوم والحكم لابن رجب ١/٤٠٠ (ت. الأرنؤوط)',
    en: 'Complete taqwa is that the servant fears Allah even in the weight of an atom, until he leaves some of what he thinks is lawful, fearing it may be unlawful, as a barrier between him and the unlawful.',
    ur: 'پورا تقویٰ یہ ہے کہ بندہ ذرہ برابر چیز میں بھی اللہ سے ڈرے، یہاں تک کہ بعض ان چیزوں کو بھی چھوڑ دے جنہیں وہ حلال سمجھتا ہے، اس ڈر سے کہ کہیں حرام نہ ہوں، تاکہ وہ اس کے اور حرام کے درمیان پردہ بن جائیں۔',
    ul: 'Poora taqwa yeh hai ke banda zarra barabar cheez mein bhi Allah se dare, yahan tak ke baaz un cheezon ko bhi chhod de jinhein woh halaal samajhta hai, is dar se ke kahin haraam na hon, taake woh us ke aur haraam ke darmiyan parda ban jaayen.',
    hi: 'पूरा तक़वा यह है कि बंदा ज़र्रा बराबर चीज़ में भी अल्लाह से डरे, यहाँ तक कि कुछ उन चीज़ों को भी छोड़ दे जिन्हें वह हलाल समझता है, इस डर से कि कहीं हराम न हों, ताकि वे उसके और हराम के बीच पर्दा बन जाएँ।' },
  { t: 'heart', by: 'ابن تيمية', ar: 'المحبوس من حُبِس قلبُه عن ربِّه تعالى، والمأسور من أسره هواه', src: 'الوابل الصيب لابن القيم ص١٠٩ (ط. عطاءات العلم)',
    en: 'The real prisoner is the one whose heart is held back from his Lord, and the real captive is the one held captive by his desires.',
    ur: 'اصل قیدی وہ ہے جس کا دل اپنے رب سے روک دیا گیا، اور اصل اسیر وہ ہے جسے اس کی خواہش نے قید کر لیا۔',
    ul: 'Asal qaidi woh hai jis ka dil apne Rab se rok diya gaya, aur asal aseer woh hai jise us ki khwahish ne qaid kar liya.',
    hi: 'असल क़ैदी वह है जिसका दिल अपने रब से रोक दिया गया, और असल बंदी वह है जिसे उसकी ख़्वाहिश ने क़ैद कर लिया।' },
  { t: 'taqwa', by: 'ابن تيمية', ar: 'إذا لم تجد للعمل حلاوةً في قلبك وانشراحًا فاتَّهمه؛ فإنَّ الربَّ تعالى شكور', src: 'مدارج السالكين لابن القيم ٢/٦٨',
    en: 'If you find no sweetness and openness of heart in a deed, doubt the deed; for the Lord is the Appreciative.',
    ur: 'اگر کسی عمل میں تمہیں دل کی مٹھاس اور کشادگی نہ ملے تو اس عمل پر شک کرو، کیونکہ رب تعالیٰ قدر دان (شکور) ہے۔',
    ul: 'Agar kisi amal mein tumhein dil ki mithaas aur kushaadgi na mile to us amal par shak karo, kyunke Rab Ta\'ala qadardaan (Shakoor) hai.',
    hi: 'अगर किसी अमल में तुम्हें दिल की मिठास और कुशादगी न मिले तो उस अमल पर शक करो, क्योंकि रब तआला क़द्रदान (शकूर) है।' },
  { t: 'heart', by: 'ابن القيم', ar: 'فَفِي الْقَلْبِ شَعَثٌ لَا يَلُمُّهُ إِلَّا الْإِقْبَالُ عَلَى اللَّهِ، وَفِيهِ وَحْشَةٌ لَا يُزِيلُهَا إِلَّا الْأُنْسُ بِهِ فِي خَلْوَتِهِ، وَفِيهِ حُزْنٌ لَا يُذْهِبُهُ إِلَّا السُّرُورُ بِمَعْرِفَتِهِ وَصِدْقِ مُعَامَلَتِهِ', src: 'مدارج السالكين ٣/١٥٦ (ط. دار الكتاب العربي)',
    en: 'In the heart there is a scattering that nothing gathers except turning to Allah; a loneliness that nothing removes except closeness to Him in private; and a sadness that nothing lifts except the joy of knowing Him and dealing with Him truthfully.',
    ur: 'دل میں ایک پراگندگی ہے جسے اللہ کی طرف متوجہ ہونے کے سوا کوئی چیز نہیں سمیٹتی، ایک وحشت ہے جسے خلوت میں اس سے انس کے سوا کوئی چیز دور نہیں کرتی، اور ایک غم ہے جسے اس کی معرفت کی خوشی اور اس سے سچے معاملے کے سوا کوئی چیز نہیں ہٹاتی۔',
    ul: 'Dil mein ek paraagandagi hai jise Allah ki taraf mutawajjeh hone ke siwa koi cheez nahin sameti; ek wahshat hai jise khalwat mein us se uns ke siwa koi cheez door nahin karti; aur ek gham hai jise us ki ma\'rifat ki khushi aur us se sachche mu\'aamle ke siwa koi cheez nahin hataati.',
    hi: 'दिल में एक बिखराव है जिसे अल्लाह की ओर मुड़ने के सिवा कोई चीज़ नहीं समेटती; एक वीरानी है जिसे एकांत में उससे लगाव के सिवा कोई चीज़ दूर नहीं करती; और एक ग़म है जिसे उसकी पहचान की ख़ुशी और उससे सच्चे मामले के सिवा कोई चीज़ नहीं हटाती।' },
  { t: 'zuhd', by: 'ابن القيم', ar: 'إضاعة الوقت أشدُّ من الموت؛ لأنَّ إضاعة الوقت تقطعك عن الله والدار الآخرة، والموتُ يقطعك عن الدنيا وأهلها', src: 'الفوائد ص٤٤ (ط. عطاءات العلم)',
    en: 'Wasting time is worse than death: wasting time cuts you off from Allah and the Hereafter, while death only cuts you off from this world and its people.',
    ur: 'وقت ضائع کرنا موت سے بھی سخت ہے، کیونکہ وقت ضائع کرنا تمہیں اللہ اور آخرت سے کاٹ دیتا ہے، اور موت تمہیں صرف دنیا اور دنیا والوں سے کاٹتی ہے۔',
    ul: 'Waqt zaaya karna maut se bhi sakht hai, kyunke waqt zaaya karna tumhein Allah aur aakhirat se kaat deta hai, aur maut tumhein sirf duniya aur duniya waalon se kaatti hai.',
    hi: 'वक़्त बर्बाद करना मौत से भी सख़्त है, क्योंकि वक़्त बर्बाद करना तुम्हें अल्लाह और आख़िरत से काट देता है, और मौत तुम्हें सिर्फ़ दुनिया और दुनिया वालों से काटती है।' },
  { t: 'zuhd', by: 'ابن القيم', ar: 'للعبد ربٌّ هو ملاقيه، وبيتٌ هو ساكنُه، فينبغي له أن يسترضيَ ربَّه قبل لقائه، ويعمُرَ بيته قبل انتقاله إليه', src: 'الفوائد ص٤٤ (ط. عطاءات العلم)',
    en: 'The servant has a Lord he will meet and a home he will live in; so let him seek his Lord’s pleasure before meeting Him, and build his home before moving into it.',
    ur: 'بندے کا ایک رب ہے جس سے اسے ملنا ہے، اور ایک گھر ہے جس میں اسے رہنا ہے؛ تو اسے چاہیے کہ ملاقات سے پہلے اپنے رب کو راضی کر لے، اور منتقل ہونے سے پہلے اپنا گھر آباد کر لے۔',
    ul: 'Bande ka ek Rab hai jis se use milna hai, aur ek ghar hai jis mein use rehna hai; to use chahiye ke mulaaqaat se pehle apne Rab ko raazi kar le, aur muntaqil hone se pehle apna ghar aabaad kar le.',
    hi: 'बंदे का एक रब है जिससे उसे मिलना है, और एक घर है जिसमें उसे रहना है; तो उसे चाहिए कि मुलाक़ात से पहले अपने रब को राज़ी कर ले, और जाने से पहले अपना घर आबाद कर ले।' },
  { t: 'taqwa', by: 'ابن القيم', ar: 'المخلوق إذا خفته استوحشت منه وهربت منه، والرب تعالى إذا خفته أنست به وقربت إليه', src: 'الفوائد ص٣١ (ط. دار الكتب العلمية)',
    en: 'When you fear a created being, you feel estranged and run from him; when you fear the Lord, you find closeness to Him and draw near.',
    ur: 'مخلوق سے ڈرو تو اس سے وحشت ہوتی ہے اور آدمی اس سے بھاگتا ہے، اور رب تعالیٰ سے ڈرو تو اس سے انس ہوتا ہے اور آدمی اس کے قریب ہوتا ہے۔',
    ul: 'Makhlooq se daro to us se wahshat hoti hai aur aadmi us se bhaagta hai, aur Rab Ta\'ala se daro to us se uns hota hai aur aadmi us ke qareeb hota hai.',
    hi: 'मख़लूक़ से डरो तो उससे वीरानी होती है और आदमी उससे भागता है, और रब तआला से डरो तो उससे लगाव होता है और आदमी उसके क़रीब होता है।' },
  { t: 'sabr', by: 'ابن رجب', ar: 'سلوا الله الثباتَ على الطاعات إلى الممات، وتعوَّذوا به من تقلُّب القلوب', src: 'لطائف المعارف ص٣٩٩ (ت. السواس)',
    en: 'Ask Allah for steadfastness in obedience until death, and seek His refuge from the turning of hearts.',
    ur: 'اللہ سے موت تک نیکیوں پر ثابت قدمی مانگو، اور دلوں کے پلٹ جانے سے اس کی پناہ مانگو۔',
    ul: 'Allah se maut tak nekiyon par saabit qadmi maango, aur dilon ke palat jaane se us ki panaah maango.',
    hi: 'अल्लाह से मौत तक नेकियों पर साबित क़दमी माँगो, और दिलों के पलट जाने से उसकी पनाह माँगो।' },
  { t: 'zuhd', by: 'ابن رجب', ar: 'كلّ وقت يخليه العبد من طاعة مولاه فقد خسره', src: 'لطائف المعارف ص٣٩٣ (ت. عوض الله)',
    en: 'Every moment the servant leaves empty of obeying his Master is a moment he has lost.', ur: 'ہر وہ وقت جسے بندہ اپنے مالک کی اطاعت سے خالی چھوڑ دے، وہ اس نے کھو دیا۔',
    ul: 'Har woh waqt jise banda apne Maalik ki itaa\'at se khaali chhod de, woh us ne kho diya.', hi: 'हर वह वक़्त जिसे बंदा अपने मालिक की इताअत से ख़ाली छोड़ दे, वह उसने खो दिया।' },
  { t: 'taqwa', by: 'ابن رجب', ar: 'مَن عمِل طاعةً من الطاعات وفرغَ منها، فعلامةُ قَبولها أن يصلَها بطاعةٍ أخرى، وعلامةُ رَدِّها أن يعقِبَ تلك الطاعة بمعصيةٍ', src: 'لطائف المعارف ص٣٩٩ (ت. السواس)',
    en: 'Whoever does an act of obedience and finishes it: a sign it was accepted is that he follows it with another; a sign it was rejected is that he follows it with a sin.',
    ur: 'جو کوئی نیکی کرے اور اس سے فارغ ہو، تو اس کی قبولیت کی نشانی یہ ہے کہ اس کے بعد دوسری نیکی کرے، اور رد ہونے کی نشانی یہ ہے کہ اس کے بعد گناہ کرے۔',
    ul: 'Jo koi neki kare aur us se faarigh ho, to us ki qabooliyat ki nishaani yeh hai ke us ke baad doosri neki kare, aur radd hone ki nishaani yeh hai ke us ke baad gunaah kare.',
    hi: 'जो कोई नेकी करे और उससे फ़ारिग़ हो, तो उसके क़बूल होने की निशानी यह है कि उसके बाद दूसरी नेकी करे, और रद्द होने की निशानी यह है कि उसके बाद गुनाह करे।' },
  { t: 'zuhd', by: 'ابن القيم', ar: 'الدنيا من أولها إلى آخرها لا تساوي غمَّ ساعة، فكيف بغمِّ العمر', src: 'الفوائد ص٤٤ (ط. عطاءات العلم)',
    en: 'This whole world, from its beginning to its end, is not worth one hour of grief; so how about a lifetime of it?',
    ur: 'یہ پوری دنیا شروع سے آخر تک ایک گھڑی کے غم کے برابر بھی نہیں، تو پوری عمر کے غم کا کیا حال؟',
    ul: 'Yeh poori duniya shuru se aakhir tak ek ghadi ke gham ke barabar bhi nahin, to poori umr ke gham ka kya haal?',
    hi: 'यह पूरी दुनिया शुरू से आख़िर तक एक घड़ी के ग़म के बराबर भी नहीं, तो पूरी उम्र के ग़म का क्या हाल?' },
  { t: 'heart', by: 'ابن القيم', ar: 'وأيّ حياة أطيب من حياة مَن اجتمعت همومه كلّها وصارت همًّا واحدًا في مرضاة الله', src: 'الداء والدواء ص٤٣٠ (ط. عطاءات العلم)',
    en: 'What life is sweeter than the life of one whose concerns have all gathered into a single concern: pleasing Allah?',
    ur: 'اس شخص کی زندگی سے زیادہ پاکیزہ زندگی کس کی ہوگی جس کی ساری فکریں سمٹ کر ایک فکر بن گئیں: اللہ کی رضا؟',
    ul: 'Us shakhs ki zindagi se zyada paakeeza zindagi kis ki hogi jis ki saari fikrein simat kar ek fikr ban gayin: Allah ki raza?',
    hi: 'उस शख़्स की ज़िंदगी से ज़्यादा पाकीज़ा ज़िंदगी किसकी होगी जिसकी सारी फ़िक्रें सिमटकर एक फ़िक्र बन गईं: अल्लाह की रज़ा?' },
];
// one a day, a verse and a saying in turn, the themes going round
const ALL = []; for (let i = 0; i < Math.max(VERSES.length, SAYINGS.length); i++) { if (VERSES[i]) ALL.push({ v: VERSES[i] }); if (SAYINGS[i]) ALL.push({ s: SAYINGS[i] }); }
const dayNo = () => { const d = new Date(); return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); };
const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };   // the phone's own day, not London's

// the reader's language: 'ar' = Arabic only (verses get al-Muyassar), otherwise a translation code (English by default)
const lang = () => store.get('readLang', null) || (store.get('quranSet', {})?.tr) || 'en';
const LANGS = () => [['ar', L('Arabic only (with al-Muyassar)', 'العربية فقط (مع التفسير الميسّر)')], ['en', 'English'], ['ur', 'اردو'], ['ur-la', 'Roman Urdu'], ['hi', 'हिन्दी'],
  ['ml', 'മലയാളം'], ['ta', 'தமிழ்'], ['bn', 'বাংলা'], ['id', 'Indonesia'], ['ms', 'Melayu'], ['tr', 'Türkçe'], ['fa', 'فارسی'], ['fr', 'Français'], ['es', 'Español'], ['pt', 'Português'],
  ['de', 'Deutsch'], ['ru', 'Русский'], ['zh', '中文'], ['sw', 'Kiswahili'], ['ha', 'Hausa'], ['bs', 'Bosanski'], ['sv', 'Svenska']];
const langName = c => (LANGS().find(x => x[0] === c) || [c, c])[1];
function setLang(c) {
  store.set('readLang', c);
  const q = store.get('quranSet', {}) || {};
  store.set('quranSet', c === 'ar' ? { ...q, mode: q.mode === 'tr' ? 'mushaf' : (q.mode || 'mushaf') } : { ...q, tr: c, mode: q.mode === 'mushaf' && A() ? 'mushaf' : 'tr' });
}
const files = {};
const get = p => files[p] || (files[p] = fetch(p).then(r => { if (!r.ok) throw 0; return r.json(); }).catch(e => { delete files[p]; throw e; }));
const fixT = v => v.replace(/ٗ/g, 'ࣰ').replace(/ٞ/g, 'ࣱ').replace(/ٖ/g, 'ࣲ');
// a saying's meaning in the reader's language; other languages fall back to English
const meaningOf = (it, c) => c === 'ar' ? '' : c === 'ur' ? it.ur : c === 'ur-la' ? it.ul : c === 'hi' ? it.hi : it.en;

async function item(k) {
  const x = ALL[((k % ALL.length) + ALL.length) % ALL.length], c = lang();
  if (x.s) {
    let mean = meaningOf(x.s, c), fallback = !['ar', 'en', 'ur', 'ur-la', 'hi'].includes(c);
    // the other languages' meanings come from a small file, read only when needed (works offline once read)
    if (fallback) { try { const m = (await get('data/sayings-tr.json'))[c]?.[SAYINGS.indexOf(x.s)]; if (m) { mean = m; fallback = false; } } catch {} }
    return { kind: 'saying', theme: x.s.t, ar: x.s.ar, by: x.s.by, src: x.s.src, mean, meanDir: /^(ur|fa)$/.test(c) ? 'rtl' : 'auto', fallback };
  }
  const [s, a, t] = x.v, q = await get('data/quran.json');
  const out = { kind: 'verse', theme: t, s, a, ar: fixT(q[s - 1][1][a - 1]), name: q[s - 1][0], src: `${q[s - 1][0]}: ${arN(a)}` };
  try {
    if (c === 'ar') { out.tafsir = (await get('data/q/tafsir-ar.json'))[s - 1][a - 1]; }
    else { out.mean = (await get(`data/q/tr-${c}.json`))[s - 1][a - 1]; out.meanDir = /^(ur|fa)$/.test(c) ? 'rtl' : 'auto'; }
  } catch {}
  return out;
}

let off = 0;
async function open(auto) {
  const k = dayNo() + off, it = await item(k).catch(() => null); if (!it) return false;
  if (auto && document.querySelector('dialog[open], .wl, .vx.ow')) return false;
  $('dialog.dw')?.remove();
  const d = document.createElement('dialog'); d.className = 'dw'; d.dir = A() ? 'rtl' : 'ltr'; d.setAttribute('data-noi18n', '');
  const th = THEMES[it.theme] || THEMES.heart;
  d.innerHTML = `<div class="dw-top"><span class="dw-k">${L('Word of the day', 'كلمة اليوم')} · <b>${A() ? th[1] : th[0]}</b></span><button type="button" class="dw-x" aria-label="${L('Close', 'إغلاق')}">✕</button></div>
    <div class="dw-body" tabindex="-1">
      <p class="dw-ar ${it.kind === 'verse' ? 'is-verse' : ''}" lang="ar" dir="rtl">${it.kind === 'verse' ? `﴿${esc(it.ar)}﴾` : esc(it.ar)}</p>
      <p class="dw-src" dir="rtl">${it.kind === 'verse' ? `[${esc(it.src)}]` : `${esc(it.by)} · <small>${esc(it.src)}</small>`}</p>
      ${it.tafsir ? `<div class="dw-mean" dir="rtl" lang="ar"><b>${L('Tafsir al-Muyassar', 'التفسير الميسّر')}</b><p>${esc(it.tafsir)}</p></div>` : it.mean ? `<div class="dw-mean"><p dir="${it.meanDir}">${esc(it.mean)}</p>${it.fallback ? `<small class="muted">${L('(This saying is not yet in your language; shown in English.)', '(هذه الكلمة ليست بلغتك بعد، فهي بالإنجليزية.)')}</small>` : ''}</div>` : ''}
    </div>
    <div class="dw-foot">
      <button type="button" class="dw-lang" id="dw-lang">${esc(langName(lang()))} ▾</button>
      <span class="dw-acts"><button type="button" class="ghost small" id="dw-next">${L('Another', 'كلمة أخرى')}</button><button type="button" class="ghost small" id="dw-studio">${L('To Studio', 'إلى الاستوديو')}</button><button type="button" class="primary small" id="dw-share">${L('Share', 'مشاركة')}</button></span>
    </div>
    ${auto ? `<button type="button" class="link fine dw-off" id="dw-off">${L('Don’t show this when I open the app', 'لا تُظهرها عند فتح التطبيق')}</button>` : ''}`;
  document.body.appendChild(d); d.showModal(); $('.dw-body', d).focus({ preventScroll: true });
  d.addEventListener('close', () => d.remove()); d.addEventListener('click', e => { if (e.target === d) d.close(); });
  $('.dw-x', d).onclick = () => d.close();
  $('#dw-next', d).onclick = () => { off++; open(false); };
  $('#dw-lang', d).onclick = () => langSheet(() => open(false));
  $('#dw-off', d)?.addEventListener('click', () => { store.set('dailyWord', false); d.close(); window.JundCal?.toast?.(L('Off. Find it any time in My worship.', 'أُوقفت. تجدها متى شئت في «عبادتي».'), 4000); });
  // the word as a picture in Studio: the Arabic, its meaning in the reader's language, and where it is from
  $('#dw-studio', d).onclick = () => {
    d.close();
    if (!window.JundStudio?.verse) { window.JundCal?.toast?.(L('Studio is not ready yet', 'الاستوديو غير جاهز بعد')); return; }
    J.show('studio');
    const sub = it.mean || '', ref = it.kind === 'verse' ? `سورة ${it.name} · ${arN(it.a)}` : `${it.by} · ${it.src}`;
    setTimeout(() => window.JundStudio.verse({ text: it.ar, sub, ref, plain: it.kind !== 'verse' }), 60);
  };
  $('#dw-share', d).onclick = async () => {
    if (it.kind === 'verse' && window.JundQuran?.shareSheet) { d.close(); await window.JundQuran.ready(); window.JundQuran.shareSheet(it.s, it.a); return; }
    const t = `${it.ar}\n— ${it.by}\n[${it.src}]${it.mean ? '\n\n' + it.mean : ''}\n\n${L('— via the Mustatar app', '— بواسطة تطبيق مستطر')}`;
    try { if (navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); window.JundCal?.toast?.(L('✓ Copied', '✓ نُسخت')); } } catch {}
  };
  return true;
}
// choosing the language, in our own sheet
function langSheet(after) {
  const d = document.createElement('dialog'); d.className = 'q-sheet'; d.dir = A() ? 'rtl' : 'ltr'; d.setAttribute('data-noi18n', '');
  const cur = lang();
  d.innerHTML = `<div class="q-sh-top"><b>${L('Your language for the Quran and the daily word', 'لغتك للقرآن وكلمة اليوم')}</b><button type="button" class="q-ib" data-x aria-label="${L('Close', 'إغلاق')}">✕</button></div>
    <div class="q-opts">${LANGS().map(([c, n]) => `<button type="button" class="q-opt${c === cur ? ' on' : ''}" data-c="${c}"><span><b dir="auto">${esc(n)}</b></span>${c === cur ? '<i>✓</i>' : ''}</button>`).join('')}</div>`;
  document.body.appendChild(d); d.showModal();
  d.addEventListener('close', () => d.remove()); d.addEventListener('click', e => { if (e.target === d) d.close(); });
  $('[data-x]', d).onclick = () => d.close();
  $$('[data-c]', d).forEach(b => b.onclick = () => { setLang(b.dataset.c); d.close(); after?.(); });
}
let waiting = 0;
// once a day, when the app opens (after the welcome, and never on top of something else)
function maybe() {
  if (store.get('dailyWord', true) === false || !store.get('welcomed') || store.get('dailySeen', '') === todayKey()) return;
  if (navigator.webdriver && !store.get('dailyForce')) return;      // automated checks of other screens are not interrupted
  clearTimeout(waiting); let tries = 0;
  waiting = setTimeout(async function go() {
    if (document.hidden || store.get('dailySeen', '') === todayKey() || store.get('dailyWord', true) === false) return;
    if (document.getElementById('intro')) { waiting = setTimeout(go, 300); return; }   // the opening screen first, then the word
    // something else is open, or he is already writing: it waits its turn (for five minutes) instead of being lost for the day
    const busy = document.querySelector('dialog[open], .wl, .vx.ow, .px.in') || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '') || !document.querySelector('#screen-assistant:not([hidden])');
    if (!busy && await open(true)) { store.set('dailySeen', todayKey()); return; }     // counted as seen only when it is on the screen
    if (++tries < 100) waiting = setTimeout(go, 3000);
  }, 1800);
}
addEventListener('load', maybe);
document.addEventListener('visibilitychange', () => { if (!document.hidden) maybe(); });
window.JundDaily = { open: () => open(false), langSheet, lang, setLang, LANGS, ALL, SAYINGS, VERSES, item };
})();
