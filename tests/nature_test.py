"""Backgrounds are real nature: no lanterns, candles or balloons to choose, old notes that had them show nature instead;
the picture shows on notes in every theme and colour, words never sit on it, and the Nature theme works.
Run: python3 -m http.server 8765 in the repo, then: python3 tests/nature_test.py http://localhost:8765/"""
import asyncio, re, sys
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"
fails = []
def check(ok, msg):
    print(("PASS " if ok else "FAIL ") + msg)
    if not ok: fails.append(msg)
INIT = """if (!sessionStorage.x) { sessionStorage.x = 1; for (const [k, v] of Object.entries({ welcomed: true, opened: true, designV: 2, uiLang: '%s', theme: '%s', appBg: '%s' })) localStorage.setItem('jn_' + k, JSON.stringify(v)); }"""
NOTES = """JundKeep.addMany([{ id: 'n1', title: 'Plain', text: 'words', bg: 'rain' }, { id: 'n2', title: 'Coloured', text: 'words', bg: 'meadow', color: 'mint' }, { id: 'n3', title: 'Old', text: 'words', bg: 'lanterns' }]).then(() => JundKeep.open())"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        async def page(lang, theme, bg="", **kw):
            c = await b.new_context(viewport={"width": 390, "height": 844}, service_workers="block", **kw)
            await c.add_init_script(INIT % (lang, theme, bg))
            for u in ("**/api.aladhan.com/**", "**/*.workers.dev/**"): await c.route(u, lambda r: r.abort())
            pg = await c.new_page(); pg.errs = []; pg.on("pageerror", lambda e: pg.errs.append(str(e)))
            await pg.goto(BASE); await pg.wait_for_timeout(900); return c, pg
        src = open("bg.js", encoding="utf-8").read().split("*/", 1)[1]
        check(not re.search(r"'Lanterns'|'Celebration'|فوانيس|candle|شموع", src), "no lantern or candle is drawn anywhere in the backgrounds")
        for theme in ("mustatar-day", "mustatar-night", "light", "glass", "nature"):
            c, pg = await page("en", theme); await pg.evaluate(NOTES); await pg.wait_for_timeout(500)
            r = await pg.evaluate("""() => ['n1', 'n2', 'n3'].map(id => { const e = document.querySelector(`.kp-card[data-id="${id}"]`), s = getComputedStyle(e), t = e.querySelector('.kp-body').getBoundingClientRect(), b = e.getBoundingClientRect();
                return [s.backgroundImage.includes('data:image/svg'), b.bottom - t.bottom >= 96, s.backgroundColor]; })""")
            check(all(x[0] for x in r), f"{theme}: the picture shows on a plain, a coloured and an old note")
            check(all(x[1] for x in r), f"{theme}: words stand above the picture")
            check(r[0][2] != r[1][2], f"{theme}: the note's colour stays with the picture ({r[1][2]})")
            check(not pg.errs, f"{theme}: no page errors {pg.errs[:1]}")
            await c.close()
        # the picker of a note
        c, pg = await page("en", "mustatar-day"); await pg.evaluate(NOTES); await pg.wait_for_timeout(300)
        await pg.evaluate("JundKeep.edit('n1')"); await pg.wait_for_timeout(300); await pg.click("#kp-ed-color"); await pg.wait_for_timeout(300)
        ids = await pg.evaluate("[...document.querySelectorAll('.kp-bgs [data-bg]')].map(x => x.dataset.bg)")
        check(ids[1:7] == ["meadow", "rain", "forest", "river", "breeze", "morning"] and not set(ids) & {"lanterns", "eid", "mosque", "geo", "stars"}, f"a note offers nature first, no lanterns ({ids})")
        box = await pg.evaluate("[...document.querySelectorAll('.kp-bgs [data-bg]')].every(x => { const r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; })")
        check(box, "every choice is on the screen")
        await pg.click('.kp-bgs [data-bg="breeze"]'); await pg.wait_for_timeout(300)
        check("--nat-breeze" in await pg.evaluate("document.querySelector('#kp-ed').style.cssText"), "a tap puts the breeze in the open note")
        await pg.set_viewport_size({"width": 390, "height": 480}); await pg.wait_for_timeout(200)
        check("100% 0px" in await pg.evaluate("getComputedStyle(document.querySelector('#kp-ed')).backgroundSize"), "with the keyboard open the picture gives its room to the words")
        await c.close()
        # the Nature theme
        c, pg = await page("ar", "mustatar-day"); await pg.evaluate("JN.show('settings')")
        check("الطبيعة" in await pg.evaluate("[...document.querySelector('#theme').options].find(o => o.value === 'nature').textContent"), "Nature is a theme, named in Arabic")
        await pg.evaluate("const t = document.querySelector('#theme'); t.value = 'nature'; t.onchange(); 1"); await pg.wait_for_timeout(300)
        look = "[document.documentElement.dataset.appBg, document.documentElement.dataset.theme, document.documentElement.hasAttribute('data-nature'), !!document.querySelector('#app-bg-layer b')]"
        check(await pg.evaluate(look) == ["meadow", "light", True, True], "choosing Nature shows the green hills at once")
        await pg.evaluate("document.querySelector('#app-bg [data-bg=\"rain\"]').click()"); await pg.wait_for_timeout(200)
        check(await pg.evaluate("document.documentElement.dataset.appBg") == "rain" and await pg.evaluate("document.querySelectorAll('.bl-rain').length") == 2, "rain falls when the rain is chosen")
        await pg.reload(); await pg.wait_for_timeout(700)
        check(await pg.evaluate("document.documentElement.dataset.appBg") == "rain", "the choice is kept after the app is opened again")
        await pg.evaluate("localStorage.setItem('jn_theme', JSON.stringify('mustatar-day')); JundApplyTheme(); 1")
        check(await pg.evaluate("!document.querySelector('#app-bg-layer') && !document.documentElement.hasAttribute('data-nature')"), "back to the paper theme: nothing of the picture stays behind")
        check(not pg.errs, f"no page errors {pg.errs[:1]}"); await c.close()
        # less motion asked for on the phone: a still picture
        c, pg = await page("en", "nature", "breeze", reduced_motion="reduce")
        check(await pg.evaluate("getComputedStyle(document.querySelector('#app-bg-layer b')).animationName") == "none" and await pg.evaluate("getComputedStyle(document.querySelector('.bl-leaf')).display") == "none", "nothing moves for people who asked for less motion")
        await c.close(); await b.close()
    print("\nALL PASSED" if not fails else f"\n{len(fails)} FAILED"); sys.exit(1 if fails else 0)
asyncio.run(main())
