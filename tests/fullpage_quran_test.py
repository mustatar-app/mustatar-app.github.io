"""The Quran as a full page: the printed page is the whole screen; a tap beside the verses shows or hides the tools, and while
they show nothing on the page is covered; a tap on a verse opens its menu at once; the slider, the page colour, the
listening bar, a phone on its side; and leaving by any way frees the app.
It runs as the second half of mushaf_pages_test.py, or alone:
python3 -m http.server 8765 in the repo, then: python3 tests/fullpage_quran_test.py http://localhost:8765/"""
import asyncio, sys, wave, io
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"
fails = []
_b = io.BytesIO(); _w = wave.open(_b, 'wb'); _w.setnchannels(1); _w.setsampwidth(1); _w.setframerate(8000); _w.writeframes(b'\x80' * 80000); _w.close(); QUIET = _b.getvalue()   # ten quiet seconds in place of the reciter
def check(ok, msg):
    print(("PASS " if ok else "FAIL ") + msg, flush=True)
    if not ok: fails.append(msg)
INIT = "if (!sessionStorage.x) { sessionStorage.x = 1; for (const [k, v] of Object.entries({ welcomed: true, opened: true, designV: 2, uiLang: '%s', theme: '%s', quranSet: { mode: 'mushaf' } })) localStorage.setItem('jn_' + k, JSON.stringify(v)); }"
BARS = "!!document.querySelector('#mp-view.bars')"
SHEET = "document.querySelector('dialog.q-sheet[open]')?.innerText || ''"
# the page on screen, the tools, and whether anything of the page is under them
BOX = """() => { const r = s => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]; };
  const pg = [...document.querySelectorAll('#mp .mp-pg.full')].map(x => x.getBoundingClientRect()).find(b => b.left < innerWidth / 2 && b.right > innerWidth / 2);
  return { page: pg && [Math.round(pg.left), Math.round(pg.top), Math.round(pg.right), Math.round(pg.bottom)], up: r('.mp-up'), down: r('.mp-down'), w: innerWidth, h: innerHeight }; }"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        async def page(lang, theme, w=390, h=844, **kw):
            c = await b.new_context(viewport={"width": w, "height": h}, service_workers="block", has_touch=True, is_mobile=True, **kw); await c.add_init_script(INIT % (lang, theme))
            for u in ("**/api.aladhan.com/**", "**/*.workers.dev/**"): await c.route(u, lambda r: r.abort())
            await c.route("**/everyayah.com/**", lambda r: r.fulfill(status=200, headers={"content-type": "audio/wav"}, body=QUIET))
            pg = await c.new_page(); pg.errs = []; pg.on("pageerror", lambda e: pg.errs.append(str(e)))
            await pg.goto(BASE); await pg.wait_for_timeout(900); return c, pg
        for lang, theme in (("ar", "mustatar-day"), ("en", "mustatar-night")):
            c, pg = await page(lang, theme); await pg.evaluate("JundQuran.open(2, 255)"); await pg.wait_for_timeout(1800)
            check(await pg.evaluate(BARS), f"{lang}: the tools show for a moment on opening")
            x = await pg.evaluate(BOX)
            check(x["page"][1] >= x["up"][3] and x["page"][3] <= x["down"][1], f"{lang}: while they show, nothing of the page is under them ({x['page']}, {x['up']}, {x['down']})")
            fit = await pg.evaluate("(() => { const s = document.querySelector('#mp .mp-pg[data-p=\"42\"] .mp-lines'), W = s.getBoundingClientRect().width; return [...s.querySelectorAll('.mp-ln')].map(l => Math.round([...l.children].reduce((w, c) => w + c.getBoundingClientRect().width, 0) / W * 100)); })()")
            check(max(fit) <= 100 and min(fit) >= 80, f"{lang}: the lines fit the page, drawn while the tools show ({min(fit)}–{max(fit)}%)")
            await pg.wait_for_timeout(4200); x = await pg.evaluate(BOX)
            check(not await pg.evaluate(BARS) and x["page"] == [0, 0, 390, 844], f"{lang}: then the page is the whole screen ({x['page']})")
            check(await pg.evaluate("getComputedStyle(document.querySelector('.tabbar')).display") == "none", f"{lang}: no bottom tabs over it")
            foot = await pg.inner_text('#mp .mp-pg[data-p="42"] .mp-in'); check(("البقرة" in foot and "٤٢" in foot) if lang == "ar" else ("Al-Baqarah" in foot and "42" in foot), f"{lang}: the surah, the juz and the page number stay, small")
            size = await pg.evaluate("parseFloat(getComputedStyle(document.querySelector('.mp-foot')).fontSize)"); check(size >= 12, f"{lang}: and can be read ({size}px)")
            # a tap beside the verses is for the tools, a tap on a verse is for the verse
            await pg.touchscreen.tap(195, 14); await pg.wait_for_timeout(700)
            check(await pg.evaluate(BARS) and not await pg.evaluate(SHEET), f"{lang}: a tap at the top of the page shows the tools")
            v = await pg.evaluate("(() => { const e = document.querySelector('#mp [data-v=\"2:255\"]').getBoundingClientRect(); return [e.left + e.width / 2, e.top + e.height / 2]; })()")
            await pg.touchscreen.tap(*v); await pg.wait_for_timeout(500); t = await pg.evaluate(SHEET)
            check("255" in t or "٢٥٥" in t, f"{lang}: a tap on a verse opens it")
            await pg.evaluate("document.querySelector('dialog.q-sheet[open]').close()"); await pg.wait_for_timeout(200)
            g = await pg.evaluate("(() => { const e = document.querySelector('#mp .mp-pg[data-p=\"42\"] .mp-foot').getBoundingClientRect(); return [e.left + 20, e.top + e.height / 2]; })()")
            await pg.touchscreen.tap(*g); await pg.wait_for_timeout(500); check(not await pg.evaluate(BARS), f"{lang}: a tap beside the verses hides the tools")
            hid = await pg.evaluate("[...document.querySelectorAll('.mp-bar')].every(x => x.inert && getComputedStyle(x).visibility === 'hidden')"); check(hid, f"{lang}: hidden tools cannot be touched or reached by a screen reader")
            # turning the page hides them
            await pg.touchscreen.tap(195, 14); await pg.wait_for_timeout(500)
            await pg.evaluate("document.querySelector('#mp').scrollBy({ left: -innerWidth, behavior: 'smooth' })"); await pg.wait_for_timeout(1500)
            check(not await pg.evaluate(BARS) and await pg.evaluate("document.querySelector('#mp-range').value") == "43", f"{lang}: turning the page goes back to reading, page 43")
            # the slider
            await pg.evaluate("(() => { const r = document.querySelector('#mp-range'); document.querySelector('#mp').click(); r.value = 604; r.dispatchEvent(new Event('input')); })()"); await pg.wait_for_timeout(300)
            at = await pg.inner_text("#mp-at"); check(("الناس" in at or "الإخلاص" in at) if lang == "ar" else "604" in at, f"{lang}: sliding tells the place before going there ({at})")
            await pg.evaluate("document.querySelector('#mp-range').dispatchEvent(new Event('change'))"); await pg.wait_for_timeout(900)
            check(await pg.evaluate(BARS) and "604" in (await pg.inner_text("#q-where")).translate(str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")), f"{lang}: the slider goes to page 604, the tools stay")
            # the colour of the page
            col = "getComputedStyle(document.querySelector('.mp-pg')).backgroundColor"
            first = await pg.evaluate(col); check((first == "rgb(255, 253, 245)") == (lang == "ar"), f"{lang}: the page follows the app's look ({first})")
            await pg.click("#mp-moon"); await pg.wait_for_timeout(300); check(await pg.evaluate(col) != first, f"{lang}: one tap makes it dark or light ({await pg.evaluate(col)})")
            await pg.click("#q-set"); await pg.wait_for_timeout(200); await pg.click('[data-paper-set="white"]'); await pg.wait_for_timeout(300)
            check(await pg.evaluate(col) == "rgb(255, 255, 255)" and await pg.evaluate("JSON.parse(localStorage.getItem('jn_quranSet')).paper") == "white", f"{lang}: white page from the settings, and it is kept")
            await pg.evaluate("document.querySelector('dialog.q-sheet[open]')?.close()")
            # listening: the page ends above the player
            await pg.evaluate("JundQuran.player.start(114, 1)"); await pg.wait_for_timeout(300); y = await pg.evaluate("[document.querySelector('#mp-view').getBoundingClientRect().bottom, document.querySelector('.q-player')?.getBoundingClientRect().top]")
            check(y[1] is not None and y[0] <= y[1], f"{lang}: while listening the page ends above the player ({y})"); await pg.evaluate("JundQuran.player.stop()"); await pg.wait_for_timeout(200)
            check(await pg.evaluate("document.querySelector('#mp-view').getBoundingClientRect().height") == 844, f"{lang}: and is the whole screen again after")
            # back, and leaving by another way
            await pg.evaluate("JundHardBack()"); await pg.wait_for_timeout(500)
            check(await pg.evaluate("!document.querySelector('#mp-view') && !document.body.classList.contains('q-pages') && !!document.querySelector('#q-home')"), f"{lang}: the phone's back button goes to the list of surahs")
            await pg.evaluate("JundQuran.open(18, 1)"); await pg.wait_for_timeout(900); await pg.evaluate("JN.show('assistant')"); await pg.wait_for_timeout(3500)
            check(await pg.evaluate("getComputedStyle(document.body).overflow !== 'hidden' && getComputedStyle(document.querySelector('.tabbar')).display !== 'none'"), f"{lang}: leaving by a reminder or a link frees the app")
            check(not pg.errs, f"{lang}: no page errors {pg.errs[:1]}"); await c.close()
        # with the tools away, one tap on a verse opens that verse, and the tools stay away
        c, pg = await page("ar", "light"); await pg.evaluate("JundQuran.open(2, 255)"); await pg.wait_for_timeout(6300)
        await pg.evaluate("document.querySelector('#mp-view.bars') && document.querySelector('#mp').click()"); await pg.wait_for_timeout(400)
        await pg.evaluate("document.querySelector('#mp [data-v=\"2:254\"]').click()"); await pg.wait_for_timeout(400)
        check("٢٥٤" in await pg.evaluate(SHEET) and not await pg.evaluate(BARS), "one tap opens the verse that was tapped, without the tools"); await c.close()
        # on its side
        c, pg = await page("ar", "light", 844, 390); await pg.evaluate("JundQuran.open(36, 1)"); await pg.wait_for_timeout(6300)
        s = await pg.evaluate("(() => { const p = [...document.querySelectorAll('#mp .mp-pg.full')].find(x => Math.abs(x.getBoundingClientRect().left) < 5); return [p.scrollHeight > p.clientHeight * 1.5, parseFloat(getComputedStyle(p.querySelector('.mp-lines')).fontSize)]; })()")
        check(s[0] and s[1] > 24, f"a phone on its side: large words, the page slides up and down ({s})"); await c.close()
        # less motion
        c, pg = await page("en", "light", reduced_motion="reduce"); await pg.evaluate("JundQuran.open(1, 1)"); await pg.wait_for_timeout(800)
        check(await pg.evaluate("getComputedStyle(document.querySelector('#mp')).transitionDuration") == "0s", "no movement for people who asked for less"); await c.close()
        await b.close()
    print("\nALL PASSED" if not fails else f"\n{len(fails)} FAILED")
    if __name__ == "__main__": sys.exit(1 if fails else 0)
    return len(fails)
if __name__ == "__main__": asyncio.run(main())
