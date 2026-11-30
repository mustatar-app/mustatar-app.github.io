# The Calm look is the default (day or night with the phone), the menu is a floating pill that names the open page,
# and anyone can go back to the classic look in Settings.
import asyncio, sys
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/'
fails = []
def check(ok, w): print(("PASS " if ok else "FAIL ") + w); (None if ok else fails.append(w))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for scheme, want in (('light', 'day'), ('dark', 'night')):
            c = await b.new_context(service_workers="block", viewport={"width": 390, "height": 844}, color_scheme=scheme)
            await c.add_init_script("if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.clear(); localStorage.setItem('jn_theme', JSON.stringify('navy')); localStorage.setItem('jn_appBg', JSON.stringify('nightsky')); localStorage.setItem('jn_welcomed','true'); localStorage.setItem('jn_opened','true'); }")
            pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
            await pg.goto(BASE); await pg.wait_for_timeout(1500)
            check(await pg.evaluate("document.documentElement.dataset.calm") == want, f"Calm is the new default ({scheme} phone → {want}), even for someone who had the old look")
            bar = await pg.evaluate("(() => { const t = document.querySelector('.tabbar'), r = t.getBoundingClientRect(), s = getComputedStyle(t); return { w: r.width, left: r.left, right: innerWidth - r.right, radius: parseFloat(s.borderRadius), bottom: innerHeight - r.bottom, label: [...t.querySelectorAll('button span')].filter(x => x.offsetParent).map(x => x.innerText) }; })()")
            check(bar['w'] < 390 and abs(bar['left'] - bar['right']) < 3 and bar['radius'] >= 20 and bar['bottom'] >= 8, f"the menu is a centred floating pill ({bar})")
            check(bar['label'] == ['Today'], "only the open page shows its name")
            check(not errs, f"no page errors {errs[:2]}")
            await c.close()
        c = await b.new_context(service_workers="block", viewport={"width": 390, "height": 844})
        await c.add_init_script("localStorage.setItem('jn_welcomed','true'); localStorage.setItem('jn_opened','true'); localStorage.setItem('jn_designV','1'); localStorage.setItem('jn_theme', JSON.stringify('light'));")
        pg = await c.new_page(); await pg.goto(BASE); await pg.wait_for_timeout(1200)
        check(await pg.evaluate("!document.documentElement.dataset.calm && document.documentElement.dataset.theme === 'light'"), "the classic look is still there for whoever picks it")
        await b.close()
asyncio.run(main())
raise SystemExit(1 if fails else 0)
