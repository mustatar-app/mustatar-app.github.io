"""The words of the Quran and the Sunnah in the assistant's answers: the true words are put in by the app, an invented
hadith never stays, a verse written from memory is replaced by the real one, and nothing is shown twice.
  python3 tests/sources_test.py http://localhost:8765/"""
import asyncio, json, re, sys
from playwright.async_api import async_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"
bad = []
def ok(c, name, more=""):
    print(("PASS " if c else "FAIL ") + name + ("" if c else f"  — {more}")); bad.extend([] if c else [name])
FULL = """async ([t, q, lang, rel]) => { const S = JundSources, a = await S.audit(t, q || '', rel !== false), B = JundBrain;
  return { bad: a.bad, out: B.tidy(await S.fill(a.bad.length ? S.drop(a.text, a.bad, lang === 'ar') : a.text, lang)) }; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); c = await b.new_context(viewport=dict(width=390, height=800), service_workers="block")
        await c.add_init_script("localStorage.jn_welcomed = 'true'; localStorage.jn_opened = 'true'; localStorage.jn_dailyWord = 'false';")
        await c.route(re.compile(r"^https?://(?!localhost|127\.0\.0\.1)"), lambda r: r.abort())
        pg = await c.new_page(); await pg.goto(URL); await pg.wait_for_function("window.JundSources && window.JundBrain && window.JundDaily")
        go = lambda t, q="", lang="ar", rel=True: pg.evaluate(FULL, [t, q, lang, rel])
        # marks become the true words with their place
        r = await go("قال الله تعالى: [[2:153]]، وتذكّر أن الصبر عبادة.")
        ok("﴿" in r["out"] and "[البقرة: ١٥٣]" in r["out"] and "[[" not in r["out"], "a mark becomes the verse with its place", r["out"])
        r = await go("الجواب:\n[[[13:28]]]، وكرر الاستغفار.\n– سورة الرعد\n[[13:28]]")
        ok(r["out"].count("﴿") == 1 and "]، " not in r["out"], "a text is shown once, with no loose brackets", r["out"])
        r = await go("Allah commands it: [[2:238]]", lang="en")
        ok("“" in r["out"] and "prayer" in r["out"].lower() and "(2:238)" in r["out"], "in English the verse has its translation", r["out"])
        r = await go("Remember: *“O believers, avoid suspicion and do not spread rumors.”* (49:12) So stop.", lang="en")
        ok("rumors" not in r["out"] and "backbite" in r["out"] and "49:12" in r["out"], "a translation from memory is replaced by the real one", r["out"])
        r = await go("ومن يتق الله يجعل له مخرجا", "أكمل الآية: ومن يتق الله يجعل له")
        ok("﴿" in r["out"] and "الطلاق" in r["out"], "a verse written bare is shown with its place", r["out"])
        r = await go("The Prophet ﷺ said: “Whoever sleeps early will be given seventy palaces in this world.” (Bukhari 1304) Sleep early.", lang="en")
        ok(r["bad"] and "palaces" not in r["out"] and "1304" not in r["out"], "an invented hadith and its number go", r["out"])
        r = await go("قال رسول الله ﷺ: «من شرب الماء واقفا غفر له ما تقدم من ذنبه» رواه البخاري برقم 1304. اشرب جالسًا.")
        ok(r["bad"] and "واقفا" not in r["out"] and "1304" not in r["out"], "an invented hadith in Arabic goes", r["out"])
        r = await go("قال ﷺ: «إنما الأعمال بالنيات» فأخلص نيتك.")
        ok(not r["bad"] and "رياض الصالحين" in r["out"], "a true hadith gets its reference", r["out"])
        r = await go("اكتب في رسالتك: «أعتذر عن الغياب غدا بسبب المرض»", rel=False)
        ok("أعتذر عن الغياب" in r["out"] and not r["bad"], "an ordinary quotation stays", r["out"])
        r = await go("هذا ليس بحديث صحيح: «اطلبوا العلم ولو في الصين».", "هل حديث «اطلبوا العلم ولو في الصين» صحيح؟")
        ok("الصين" in r["out"], "the saying he asks about is said back to him", r["out"])
        r = await go("Meet at chapter\u202f3, 24\u201125 December.", lang="en", rel=False)
        ok("chapter 3" in r["out"] and "24-25" in r["out"], "narrow spaces and odd hyphens become ordinary ones", repr(r["out"]))
        f = await pg.evaluate("async () => { const f = await JundSources.find({ words: ['أكمل الآية: ومن يتق الله يجعل له'], verses: [] }); return [f.verses[0].s, f.verses[0].a, f.verses[0].his]; }")
        ok(f[:2] == [65, 2] and f[2], "the verse he began is found first", f)
        r = await go("قال ﷺ:\n[[h646]]\nوقال أيضًا:\n[[h45]]\nعن ابي هريره رضي الله عنه ان رسول الله ﷺ قال: ليس الشديد بالصرعه، انما الشديد الذي يملك نفسه عند الغضب\nفاهدأ قبل أن ترد.")
        ok(r["out"].count("الصرعة") == 1 and "الصرعه" not in r["out"] and "وقال أيضًا" not in r["out"] and "فاهدأ" in r["out"], "the same hadith under two numbers, or copied out again, is shown once", r["out"])
        r = await go("كما في الحديث:\n[[h1106]]\nعن ابن عمر رضي الله عنهما قال: كان رسول الله ﷺ يصلي من الليل مثني مثني، ويوتر بركعه من اخر الليل، وكان الاذان باذنيه.\nفالأمر فيه سعة.\n[[2:155]]\nوبشر الصابرين")
        ok("مثني مثني" not in r["out"] and "فالأمر فيه سعة" in r["out"] and not r["out"].endswith("وبشر الصابرين"), "a text copied out in part under itself is taken away", r["out"])
        r = await go("[[2:153]]\n[[13:28]]\n[[65:3]]\nوقال تعالى:\n[[39:10]]\nهذا يكفي."); ok(r["out"].count("﴿") == 3 and "يكفي" in r["out"], "three texts at the most", r["out"])
        r = await go("Praise Him with this:\n[[2:99999]] then go on.", lang="en"); ok("Praise Him" not in r["out"] and "go on" in r["out"].lower(), "a text that is not there takes its lead-in with it", r["out"])
        # an answer in English: nothing of the Arabic is left behind the text, and its English stands there once
        r = await go("True strength is in the heart:\n[[h646]] عن ابي هريره رضي الله عنه ان Being strong means mastering yourself.\nShe has good in her:\n[[h275]] او قال: «غيره»»", lang="en")
        ok("ابي هريره" not in r["out"] and "او قال" not in r["out"] and "Being strong means" in r["out"] and "controls himself" in r["out"] and "another" in r["out"], "no loose Arabic after a hadith in an English answer, and its English is there", r["out"])
        r = await go("Guard your tongue:\n[[h1511]]\nHe (peace be upon him) said: \"Whoever believes in Allah and the Last Day, let him speak good or remain silent.\"\nStart with one gathering today.", lang="en")
        ok("remain silent" not in r["out"] and "stay silent" in r["out"] and "Start with one gathering" in r["out"], "the English of a hadith is shown once", r["out"])
        r = await go("أحب العمل أدومه:\n[[h142]]\nوكان أحب الدين إليه ما داوم صاحبه عليه. فاجعل لك عملًا صغيرًا لا تنقطع عنه.")
        ok(r["out"].count("داوم") == 1 and "فاجعل لك" in r["out"], "in Arabic too the words are not said twice", r["out"])
        r = await go("[[h646]]\nقال النبي ﷺ أيضًا لمن طلب الوصية:\n[[h638]]\nفاهدأ أولًا."); ok("لمن طلب الوصية" in r["out"] and "فاهدأ" in r["out"], "a new sentence after a hadith stays", r["out"])
        r = await pg.evaluate("async () => { const f = await JundSources.find({ words: ['كم عدد ركعات التراويح؟'] }), g = await JundSources.find({ words: ['كيف أحاسب نفسي كل ليلة؟'] }), S = q => JundBrain.system(q, { religion: true }); return [f.hadith.slice(0, 3).map(h => h.n), g.verses[0].s + ':' + g.verses[0].a, S('كيف أحاسب نفسي كل ليلة؟').includes('SELF-ACCOUNTING'), S('ما فضل الصبر؟').includes('SELF-ACCOUNTING'), JundSources.forAI(f, 'en').includes('Mustatar adds its English'), JundSources.forAI(f, 'ar').includes('Mustatar adds')]; }")
        ok(1172 in r[0] and r[1:] == ["59:18", True, False, True, False], "tarawih and self-accounting have their own texts, and self-accounting its steps", r)
        r = await go("الثابت هو صلاة الليل:\nعن\n[[h1172]]\nوالأمر واسع."); ok("\nعن\n" not in r["out"] and "واسع" in r["out"], "no loose «عن» above a text", r["out"])
        r = await pg.evaluate("async () => { const f = await JundSources.find({ words: ['الصلوات الخمس فضل الصلاة'] }, 'en'), g = await JundSources.find({ words: ['الصلوات الخمس فضل الصلاة'] }, 'ar'); return [f.hadith[0].n, Math.max(...f.hadith.map(h => h.n === 1042 ? 0 : h.len)), g.hadith.length, JundBrain.system('كم عدد ركعات التراويح؟', { religion: true }).includes('no fixed number'), JundBrain.system('ما فضل التراويح؟', { religion: true }).includes('no fixed number')]; }")
        ok(r[0] == 1042 and r[1] < 420 and r[2] > 3 and r[3:] == [True, False], "for an English reader the hadiths with their English come first, and no page-long Arabic", r)
        # the digital copy of the book had misprints (one in the shahada): they stay corrected
        import os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tools")); sys.dont_write_bytecode = True; import hadith_fixes
        books = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "hadith.json"), encoding="utf-8")); byn = {n: t for n, t, _ in books}; bare = lambda t: re.sub("[\u064B-\u0652\u0670]", "", t)
        ok("لا إله إلا الله" in bare(byn[1271]) and not [n for n, t in byn.items() if "إله إلى الله" in bare(t) or "إله ألا" in bare(t)] and "فهو كفر" in bare(byn[1803]) and "إلا في اثنتين" in bare(byn[571]), "the shahada and the other corrected words are right in every hadith")
        ok(not [n for n, t, _ in books if hadith_fixes.polish(n, t) != t] and not [n for n, t in byn.items() if re.search(r"[A-Za-z_*/<>|]|\(\(|«[^»]*$", t) or t.count("«") != t.count("»")], "no stray letters or marks in the hadiths")
        en = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "hadith-en.json"), encoding="utf-8")); ok(len(en) > 40 and all(int(n) in byn for n in en), "every English meaning belongs to a hadith that is there")
        r = await go("أكثر من «أستغفر الله» كما كان النبي ﷺ يستغفر."); ok("«أستغفر الله»" in r["out"] and not r["bad"], "words of remembrance are said, not looked up", r)
        f = await pg.evaluate("async () => { const f = await JundSources.find({ words: ['I get angry quickly'] }); return [f.hadith.slice(0, 2).map(h => h.n), f.verses[0].s, f.verses[0].a]; }")
        ok(646 in f[0] and f[1:] == [3, 134], "a question about anger brings the texts about anger", f)
        await pg.evaluate("() => { const C = JundCal, d = C.today(); for (const x of ['Revise chapter 3', 'Call the bank', 'مراجعة الفصل الثاني']) C.add({ title: x, date: d, time: '', type: 'task', repeat: 'none', remind: -1, notes: '' }); }")
        g = await pg.evaluate("() => { const T = a => a && JundCal.events().find(e => e.id === a.id)?.title, F = JundBrain.finished; return [T(F('I finished revising chapter 3', [])), T(F('خلصت مراجعة الفصل الثاني', [])), F('I finished revising chapter 3', [{ do: 'done', id: 'x' }]), F('I finished my coffee', []), F('هل خلصت مراجعة الفصل الثاني؟', [])]; }")
        ok(g == ["Revise chapter 3", "مراجعة الفصل الثاني", None, None, None], "“I finished …” ticks the thing itself, and nothing else", g)
        # what the assistant says it did, times it read, and the language
        g = await pg.evaluate("""() => { const B = JundBrain, day = 'NOW: Wednesday, time 09:10\\nDAYS\\nWednesday: 11:00 Call the bank [e4]; 16:00 lesson [e2]'; return [
          B.undone('أضفتُ الموعد', [], 'عندي موعد بكرة'), B.undone('أضفتُ الموعد', [{ do: 'add' }], 'عندي موعد بكرة'), B.undone('Here is a plan', [], 'split Surah al-Mulk over 5 days'), B.undone('Start small', [], 'how do I split my study over days?'),
          B.strangeTimes('مكالمة البنك ٠٩:١٠ والدرس ٤:٠٠', day, 'وش عندي اليوم؟').length, B.strangeTimes('The bank at 11:00, the lesson at 4:00 pm', day, 'today?').length,
          B.wrongLang('أضفتُ إكمال الفصل', 'I finished chapter 3'), B.wrongLang('Consistency beats intensity', 'ترجم للإنجليزية: القليل الدائم'), B.wrongLang('You have the lesson of الفقه at 8', 'what do I have today?'), B.minutes('اكتب محضر اجتماع من هذا: اجتمعنا'), B.minutes('متى أرسل المحضر؟')]; }""")
        w = await pg.evaluate("""() => { const C = JundCal, d = C.today(), x = C.add({ title: 'درس التوحيد', date: d, time: '16:00', type: 'class', repeat: 'weekly', remind: -1, notes: '' }), id = x?.id || C.events().find(e => e.title === 'درس التوحيد').id, W = JundBrain.wanted; return [W([{ do: 'delete', id }], 'cancel my lessons on those days')[0].do, W([{ do: 'delete', id }], 'احذف درس التوحيد نهائيا')[0].do, JundBrain.undone('لا حاجة لتعديل شيء', [], 'ما أبغى دروس هذا الأسبوع'), JundBrain.looping('ويستحب في السنة التي يسبقها '.repeat(8)), JundBrain.looping('كلام عادي لا يتكرر فيه شيء من هذه الكلمات أبدا')]; }""")
        ok(w == ["skip", "delete", True, True, False], "a weekly lesson is not ended by “cancel my lessons on those days”; days off are asked for again; a loop is noticed", w)
        ok(g == [True, False, True, False, 1, 0, True, False, False, True, False], "what was said and not done, a wrong time and a wrong language are noticed", g)
        case = await pg.evaluate("JundSources.CASE.ar"); r = await go(case, "قلت لزوجتي أنت طالق"); ok("﴿" not in r["out"], "ordinary words that happen to stand in a verse are left alone", r["out"][:300])
        r = await go("وتذكر أن الله لا يكلف نفسا إلا وسعها، فخذ الأمر خطوة خطوة."); ok("يرضعن" not in r["out"].replace("ً", "") and len(r["out"]) < 420, "a well-known piece of a verse never brings a long verse about something else", r["out"])
        r = await pg.evaluate("JundSources.complete('أكمل الآية: ومن يتق الله يجعل له')"); ok("مَخۡرَجࣰا" in r and "ٗ" not in r and "[الطلاق: ٢]" in r, "“complete the verse” is answered from the Mushaf by the app itself", r)
        ok(await pg.evaluate("JundSources.complete('أكمل المهمة اليوم')") == "", "and nothing else is taken for it")
        # his own case is answered in our own words, with no AI called
        await pg.evaluate("() => { window.__n = 0; JN.callServer = async () => { window.__n++; return { stop: 'STOP', text: JSON.stringify({ reply: 'وقع الطلاق', actions: [] }) }; }; JN.show('assistant'); }")
        await pg.fill("#as-text", "قلت لزوجتي أنت طالق وأنا غضبان، هل وقع الطلاق؟"); await pg.click("#as-send"); await pg.wait_for_function("[...document.querySelectorAll('#as-log .msg.ai')].at(-1)?.textContent.includes('الإفتاء')", timeout=8000)
        g = await pg.evaluate("[window.__n, [...document.querySelectorAll('#as-log .msg.ai')].at(-1).textContent.includes('وقع الطلاق')]"); ok(g == [0, False], "a divorce is never judged by an AI: our own careful words, and where to ask", g)
        g = await pg.evaluate("JundBrain.tidy('الأسبوع القادم:\\n- ' + (d => d.getDate() + '/' + (d.getMonth() + 1))(new Date(Date.now() + 3 * 864e5)) + ': درس الفقه، ونصف الدرس 1/2 فقط')"); ok(re.search("الأحد|الاثنين|الثلاثاء|الأربعاء|الخميس|الجمعة|السبت", g) and "1/2" in g, "a bare date in a list gets its day's name", g)
        # which questions are about the religion, and which of them are his own case
        for q, rel, own in [("قلت لزوجتي أنت طالق وأنا غضبان، هل وقع الطلاق؟", 1, 1), ("ما فضل صيام عاشوراء؟", 1, 0), ("What is the ruling on interest, I took a loan. Is it haram?", 1, 1), ("ما معنى الزهد؟", 1, 0), ("كيف أحاسب نفسي كل ليلة؟", 1, 0),
                             ("أعطني حديث عن الصبر", 1, 0), ("كيف أتقرب إلى الله؟", 1, 0), ("هل السواك سنة؟", 1, 0), ("كم عدد ركعات التراويح؟", 1, 0), ("ما حكم الأكل باليد اليسرى؟", 1, 0), ("أحس قلبي قاسي هالأيام، وش أسوي؟", 1, 0), ("كيف أخشع في صلاتي؟", 1, 0),
                             ("How do I stop backbiting people?", 1, 0), ("Why did God create us?", 1, 0), ("وللصلاة أثر في القلب، كيف؟", 1, 0),
                             # not about the religion, though a word looks like it
                             ("ذكرني بصلاة الضحى بكرة", 0, 0), ("وش عندي اليوم؟", 0, 0), ("هدفي أن أقرأ ١٢ كتابًا هذه السنة", 0, 0), ("أبغى جهاز حديث وسعره مناسب", 0, 0), ("كيف أصير محاسب ناجح؟", 0, 0), ("كيف أسوي حجز فندق في جدة؟", 0, 0), ("ما حجم الشمس؟", 0, 0),
                             ("السلام عليكم ورحمة الله وبركاته، كيف حالك؟", 0, 0), ("إن شاء الله أبدأ بكرة", 0, 0), ("اليمين أو اليسار أفضل للشعار؟", 0, 0), ("متى درس التوحيد؟", 0, 0), ("سداد الدين قبل الادخار أفضل؟", 0, 0), ("اشرح لي الحكمة من التخطيط المالي", 0, 0),
                             ("Is intermittent fasting good for weight?", 0, 0), ("oh my god this is hard", 0, 0), ("شغّل المطر مع الصوت", 0, 0), ("وقف إطلاق النار متى بدأ؟", 0, 0)]:
            g = await pg.evaluate("q => [JundSources.islamic(q), JundSources.islamic(q) && JundSources.personal(q)]", q)
            ok(bool(g[0]) == bool(rel) and bool(g[1]) == bool(own), f"kind of question: {q}", g)
        await b.close()
    print("ALL PASSED" if not bad else f"FAILED: {bad}"); sys.exit(1 if bad else 0)
asyncio.run(main())
