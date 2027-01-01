"""The full transcript of a recording (transcript.js): every word with its time, heard again by a tap, searched, copied,
saved as a text file and as a PDF; old recordings, YouTube and a phone without the sound.
Run: python3 tests/transcript_test.py http://localhost:8765/"""
import asyncio, base64, json, os, subprocess, sys, tempfile
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"
SHOTS = os.environ.get("SHOTS"); T = tempfile.mkdtemp(); fails = []
def check(ok, what):
    print(("PASS " if ok else "FAIL ") + what); (None if ok else fails.append(what))
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "sine=f=300:sample_rate=16000", "-t", "150", "-ac", "1", f"{T}/talk.wav"], check=True)

AR1 = ["بسم الله والحمد لله", "نبدأ درس اليوم عن الطَّهارة", "وهي شرط من شروط الصلاة"]
EN1 = ["Welcome everyone to the weekly meeting.", "First, the budget <b>for March</b>.", "Ali will call the printer."]
def piece(lines, secs):
    t, m = "", []
    for x, s in zip(lines, secs):
        t += " " if t else ""; m += [len(t), s]; t += x
    return {"text": t, "marks": m}
HEARD = [piece(AR1, [0.4, 6.2, 14.8]), piece(["غسل الوجه من فرائض الوضوء"], [3.5]), {"text": "", "marks": []}]

def lesson(i, tl, lang="ar", **k):
    return {"id": i, "subject": {"id": "mine:F", "name": "F", "place": "mine"}, "unit": "Lesson " + i, "kind": "transcript", "lang": lang, "engine": "server", "date": "2027-01-01T10:00:00Z",
            "transcript": " ".join(x["t"] for x in tl), "timeline": tl, "heard": {"total": tl[-1]["e"], "speech": 60, "pieces": len(tl)}, "txid": "tx-" + i,
            "notes": {"title": k.pop("title", "الطهارة"), "sections": [{"heading": "الوضوء", "blocks": [{"t": "list", "ordered": False, "items": ["غسل الوجه"]}]}], "mindmap": [], "report": {}}, "chat": [], **k}

async def page(b, lang, size=(360, 740), theme="light"):
    c = await b.new_context(viewport={"width": size[0], "height": size[1]}, is_mobile=True, has_touch=True, service_workers="block", accept_downloads=True, color_scheme=theme, permissions=["clipboard-read", "clipboard-write"])
    await c.add_init_script(f"localStorage.setItem('jn_uiLang', JSON.stringify('{lang}'));localStorage.setItem('jn_theme', JSON.stringify('{theme}'));localStorage.setItem('jn_welcomed','true');localStorage.setItem('jn_opened','true');localStorage.setItem('jn_plan',JSON.stringify('test'));localStorage.setItem('jn_dailyOn','false')")
    await c.route("**/api.aladhan.com/**", lambda r: r.abort())
    pg = await c.new_page(); pg.errs = []; pg.asked = []
    pg.on("pageerror", lambda e: pg.errs.append(str(e)))
    async def srv(route):
        q = route.request; cors = {"access-control-allow-origin": "*", "access-control-allow-headers": "*"}
        if q.method == "OPTIONS": return await route.fulfill(status=204, headers=cors)
        if "/transcribe" in q.url:
            pg.asked.append(q.url); return await route.fulfill(status=200, headers={**cors, "content-type": "application/json"}, body=json.dumps(HEARD[(len(pg.asked) - 1) % 3], ensure_ascii=False))
        await route.fulfill(status=200, headers={**cors, "content-type": "application/json"}, body='{"ok":true,"app":"mustatar","key":true}')
    await pg.route("**/*workers.dev/**", srv)
    await pg.goto(BASE); await pg.wait_for_function("window.JundLater?.all", timeout=20000); await pg.wait_for_timeout(900)
    return c, pg
async def put(pg, l, sound=True):
    wav = base64.b64encode(open(f"{T}/talk.wav", "rb").read()).decode() if sound else ""
    await pg.evaluate("""async ([l, w]) => { document.getElementById('fw-dlg')?.close(); window.JundRecs.audioFor = async () => w ? await (await fetch('data:audio/wav;base64,' + w)).blob() : null; await JN.saveLesson(l); await JN.openLesson(l); }""", [l, wav])
    await pg.wait_for_timeout(700)
async def shot(pg, n):
    if SHOTS: await pg.screenshot(path=f"{SHOTS}/{n}.png")

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        # ---------- from the sound to the saved times ----------
        c, pg = await page(b, "en")
        await pg.evaluate("JN.show('new')"); await pg.wait_for_timeout(300); await pg.set_input_files("#file", f"{T}/talk.wav")
        for _ in range(60):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("__jn.pending().some(p => /Transcribed/.test(p.status||''))"): break
        tl = await pg.evaluate("__jn.pending()[0].timeline")
        check(all("marks=1" in u for u in pg.asked) and len(tl) == 3, f"t1 the times of the sentences are asked for with every piece ({len(pg.asked)})")
        check(tl[0]["m"] == HEARD[0]["marks"] and "m" not in tl[2], "t2 they are kept with the words")
        s = await pg.evaluate("t => JundTranscript.sentences(t)", tl); base = tl[1]["s"]
        check([x["t"] for x in s] == AR1 + ["غسل الوجه من فرائض الوضوء"], f"t3 every sentence stands by itself, no word lost ({len(s)})")
        check([round(x["at"], 1) for x in s] == [0.4, 6.2, 14.8, round(base + 3.5, 1)], f"t4 the time of each is its place in the whole recording ({[x['at'] for x in s]})")

        # ---------- the page, Arabic words in the English app ----------
        L1 = lesson("A", tl); await put(pg, L1); await pg.click("#rt-words"); await pg.wait_for_selector("#fw-dlg.has-sound", timeout=8000)
        check(await pg.inner_text("#fw-dlg .fw-at >> nth=0") == "0:00" and await pg.locator("#fw-dlg section").count() == 2, "t5 paragraphs, each with its time")
        words = await pg.evaluate("[...document.querySelectorAll('#fw-dlg section p')].map(x => x.textContent).join(' ')")
        check(words == " ".join(AR1 + ["غسل الوجه من فرائض الوضوء"]), "t6 every word of the recording is on the page")
        check("before you quote" in await pg.inner_text("#fw-dlg"), "t7 it says honestly that a computer wrote it")
        await shot(pg, "tr_en_page")
        await pg.click("#fw-dlg .fw-s >> nth=2"); await pg.wait_for_timeout(900)
        now = await pg.inner_text("#fw-now"); lit = await pg.evaluate("document.querySelector('.fw-s.on')?.dataset.k")
        check(lit == "2" and now in ("0:14", "0:15", "0:16"), f"t8 a tap on a sentence plays from it, and lights it ({now}, {lit})")
        await pg.click("[data-speed]"); check("1.25" in await pg.inner_text("[data-speed]"), "t9 it can be heard faster")
        await pg.click("[data-pp]"); await pg.wait_for_timeout(200); check(await pg.get_attribute("[data-pp]", "aria-label") == "Play", "t10 and paused")
        # search without the marks and the forms of letters
        await pg.fill("#fw-q", "الطهاره"); await pg.wait_for_timeout(400)
        check(await pg.evaluate("document.querySelector('.fw-s mark')?.textContent") == "الطَّهارة" and "1 of 1" in await pg.inner_text("#fw-n"), "t11 search finds «الطَّهارة» from «الطهاره»")
        await shot(pg, "tr_en_search")
        await pg.fill("#fw-q", "zzz"); await pg.wait_for_timeout(400); check("Not found" in await pg.inner_text("#fw-n"), "t12 and says when a word is not there")
        await pg.fill("#fw-q", ""); await pg.wait_for_timeout(400); check(await pg.locator(".fw-s mark").count() == 0, "t13 an empty search leaves the words clean")
        await pg.click("[data-copy]"); await pg.wait_for_timeout(200)
        clip = await pg.evaluate("navigator.clipboard.readText()"); check(AR1[0] in clip and "0:00" not in clip, "t14 Copy takes the words without the times")
        async with pg.expect_download() as dl: await pg.click("[data-txt]")
        f = await (await dl.value).path(); txt = open(f, encoding="utf-8").read()
        check((await dl.value).suggested_filename.endswith(".txt") and "[0:00] " + AR1[0] in txt and "غسل الوجه" in txt, "t15 the text file has the words with the times")
        await pg.click("[data-pdf]"); await pg.wait_for_selector("#pd-dlg .pd-pages img", timeout=20000); await pg.wait_for_timeout(500)
        await shot(pg, "tr_en_pdf"); check(await pg.locator("#pd-dlg .pd-pages img").count() >= 1, "t16 the PDF opens, ready to share")
        await pg.click("#pd-dlg [data-x]"); await pg.click("#fw-dlg [data-x]"); await pg.wait_for_timeout(200)
        check(await pg.locator("#fw-dlg").count() == 0, "t17 closing it goes back to the note")
        # words that look like code stay words
        x = piece(EN1, [0, 5, 9]); await put(pg, lesson("B", [{"s": 0, "e": 60, "t": x["text"], "m": x["marks"]}], "en", title="Weekly meeting"))
        await pg.click("#rt-words"); await pg.wait_for_timeout(500); await pg.fill("#fw-q", "march"); await pg.wait_for_timeout(400)
        check("<b>for March</b>" in await pg.inner_text("#fw-dlg .fw-body") and await pg.evaluate("document.querySelector('.fw-s mark').textContent") == "March", "t18 heard words are shown as words, never as code")
        await pg.click("#fw-dlg [data-x]")
        # a recording from before today, one without its sound, YouTube, and a note from text
        await put(pg, lesson("C", [{"s": 0, "e": 60, "t": "old words one"}, {"s": 60, "e": 120, "t": "old words two"}], "en"), sound=False)
        await pg.click("#rt-words"); await pg.wait_for_timeout(500)
        check(await pg.evaluate("[...document.querySelectorAll('.fw-at')].map(x => x.textContent).join()") == "0:00,1:00", "t19 an older recording has the time of its minutes, and nothing made up")
        check("no longer on this phone" in await pg.inner_text("#fw-dlg") and await pg.is_hidden(".fw-play"), "t20 without the sound the words stay, and it says so")
        await pg.click("#fw-dlg [data-x]")
        await put(pg, lesson("D", [{"s": 0, "e": 900, "t": "video words", "yt": 1}], "en"))
        check(await pg.locator("#rt-words").count() == 0, "t21 YouTube stays for notes: no full transcript is offered")
        bad = lesson("E", [{"s": 0, "e": 60, "t": "short", "m": [0, 1, 900, 4, "x", 3]}], "en"); await put(pg, bad); await pg.click("#rt-words"); await pg.wait_for_timeout(400)
        check((await pg.inner_text("#fw-dlg section p")).strip() == "short", "t22 broken times never hide the words"); await pg.click("#fw-dlg [data-x]")
        # three hours open quickly
        long = [{"s": i * 60, "e": i * 60 + 60, "t": " ".join(["كلمة أخرى من الدرس الطويل"] * 24), "m": [v for k in range(12) for v in (k * 52, k * 5)]} for i in range(180)]
        ms = await pg.evaluate("async tl => { const t = performance.now(); const d = await JundTranscript.open({title:'Long', date: Date.now(), timeline: tl, txid: ''}); d.getBoundingClientRect(); return performance.now() - t; }", long)
        check(ms < 2500, f"t23 three hours of words open at once ({ms:.0f} ms)")
        check("2:59:" in await pg.evaluate("[...document.querySelectorAll('.fw-at')].at(-1).textContent"), "t24 with hours in the time")
        check(not pg.errs, f"t25 no page errors {pg.errs[:2]}"); await c.close()

        # ---------- the Arabic app, dark ----------
        c, pg = await page(b, "ar", theme="dark"); await put(pg, L1)
        check("النص كاملًا" in await pg.inner_text("#rt-words"), "a1 the button is in Arabic")
        await pg.click("#rt-words"); await pg.wait_for_selector("#fw-dlg.has-sound", timeout=8000); await pg.click("#fw-dlg .fw-s >> nth=1"); await pg.wait_for_timeout(600); await shot(pg, "tr_ar_page")
        t = await pg.inner_text("#fw-dlg")
        check("٠:٠٠" in t and not any(ch.isdigit() and ch.isascii() for ch in t), "a2 Arabic digits only")
        check(await pg.evaluate("(() => { const d = document.getElementById('fw-dlg'); return d.dir === 'rtl' && [...d.querySelectorAll('button,input,p,b')].every(e => { const r = e.getBoundingClientRect(); return !r.width || (r.left >= -1 && r.right <= innerWidth + 1); }); })()"), "a3 right to left, nothing wider than the phone")
        await pg.click("[data-pdf]"); await pg.wait_for_selector("#pd-dlg .pd-pages img", timeout=20000); await pg.wait_for_timeout(500); await shot(pg, "tr_ar_pdf")
        check(not pg.errs, f"a4 no page errors {pg.errs[:2]}"); await c.close(); await b.close()
asyncio.run(main())
print("\n" + (f"{len(fails)} check(s) failed" if fails else "All checks passed")); sys.exit(1 if fails else 0)
