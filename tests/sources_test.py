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
        # which questions are about the religion, and which of them are his own case
        for q, rel, own in [("قلت لزوجتي أنت طالق وأنا غضبان، هل وقع الطلاق؟", 1, 1), ("ما فضل صيام عاشوراء؟", 1, 0), ("ذكرني بصلاة الضحى بكرة", 0, 0), ("What is the ruling on interest, I took a loan. Is it haram?", 1, 1), ("وش عندي اليوم؟", 0, 0), ("ما معنى الزهد؟", 1, 0)]:
            g = await pg.evaluate("q => [JundSources.islamic(q), JundSources.islamic(q) && JundSources.personal(q)]", q)
            ok(bool(g[0]) == bool(rel) and bool(g[1]) == bool(own), f"kind of question: {q}", g)
        await b.close()
    print("ALL PASSED" if not bad else f"FAILED: {bad}"); sys.exit(1 if bad else 0)
asyncio.run(main())
