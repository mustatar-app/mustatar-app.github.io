"""The opening stays light and quick, and only the app's own code may run (24 December 2026).
  python3 tests/opening_test.py http://localhost:8765/
A new person's first visit: nothing from another company, no question about his place, no jump of the page, a small weight
before the first picture. Then the page's own rule: code hidden in a note or a name is never run, on any page."""
import asyncio, os, re, subprocess, sys
from playwright.async_api import async_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"
bad = []
def ok(c, name, more=""):
    print(("PASS " if c else "FAIL ") + name + ("" if c else f"  — {more}")); bad.extend([] if c else [name])
WATCH = """window.__cls = 0; window.__asked = 0; window.__no = []; addEventListener('mustatar-open', () => { window.__open ??= performance.now(); });
new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
addEventListener('securitypolicyviolation', e => window.__no.push(e.violatedDirective + ' ' + e.blockedURI + ' ' + e.sourceFile + ':' + e.lineNumber));
const g = navigator.geolocation; if (g) for (const k of ['getCurrentPosition', 'watchPosition']) { const f = g[k].bind(g); g[k] = (...a) => { window.__asked++; return f(...a); }; }"""
async def main():
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
    r = subprocess.run([sys.executable, "tools/page_safety.py", "--check"], cwd=root, capture_output=True, text=True); ok(r.returncode == 0, "the page's rule matches its scripts", r.stdout.strip())
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader"])
        for lang in ("ar-SA", "en-US"):
            for old in (False, True):   # a new person, and one who comes back
                who = f"{lang[:2]}, {'coming back' if old else 'first visit'}"
                c = await b.new_context(viewport=dict(width=390, height=844), locale=lang, service_workers="block", timezone_id="Asia/Riyadh", is_mobile=True, has_touch=True); await c.add_init_script(WATCH)
                if old: await c.add_init_script("for (const [k, v] of Object.entries({ welcomed: true, opened: true, dailyWord: false, uiLang: '%s' })) if (localStorage.getItem('jn_' + k) === null) localStorage.setItem('jn_' + k, JSON.stringify(v));" % lang[:2])
                pg = await c.new_page(); asked, sizes, errs = [], {}, []
                pg.on("request", lambda q: asked.append(q.url)); pg.on("pageerror", lambda e: errs.append(str(e)))
                async def weigh(x):
                    try: sizes[x.url] = len(await x.body())
                    except Exception: pass
                pg.on("response", lambda x: asyncio.ensure_future(weigh(x)))
                await pg.goto(URL + ("" if old else "?intro=1")); await pg.wait_for_function("window.JundLater && JundLater.all", timeout=60000); await pg.wait_for_timeout(3500)
                other = sorted({re.sub(r"^https?://([^/]+).*", r"\1", u) for u in asked if u.startswith("http") and not u.startswith(URL)} - {"jund-notes-ai.dawajund.workers.dev"})
                # the welcome of a new person offers "Continue with Google": Google's button comes only when that screen is open, never before
                if not old:
                    g = await pg.evaluate("[window.__open || 0, performance.getEntriesByType('resource').filter(e => /google|gstatic/.test(e.name)).map(e => Math.round(e.startTime))]"); ok(g[0] and all(x >= g[0] - 50 for x in g[1]), f"{who}: Google's sign-in is not waited for: it comes after the opening", g)
                    other = [x for x in other if x not in ("accounts.google.com", "ssl.gstatic.com")]
                ok(not other, f"{who}: nothing {'else ' if not old else ''}is asked from another company", other)
                ok(await pg.evaluate("window.__asked") == 0, f"{who}: his place is not asked for at the opening")
                j = await pg.evaluate("window.__cls"); ok(j < .1, f"{who}: the page does not jump ({j:.3f})")
                early = await pg.evaluate("[...document.querySelectorAll('script[src]')].filter(s => s.defer).map(s => s.src)"); w = sum(sizes.get(u, 0) for u in early); ok(len(early) > 20 and w < 1_450_000, f"{who}: the code of the first screen is under 1.45 MB before packing ({w // 1000} KB)", len(early))
                fonts = [u.split("/")[-1] for u in asked if ".woff2" in u]; ok(len(fonts) <= 6, f"{who}: few letters are fetched ({len(fonts)})", fonts)
                ok(not errs, f"{who}: no page errors", errs[:2]); no = await pg.evaluate("window.__no"); ok(not no, f"{who}: nothing of the app itself is refused", no[:3])
                await c.close()
        # the order in which things come (24 December 2026, evening): the opening before the big style file, a new person's welcome before the rest of the app
        c = await b.new_context(viewport=dict(width=390, height=844), service_workers="block", locale="en-US"); pg = await c.new_page(); hold = asyncio.Event(); rest = asyncio.Event()
        async def late(r, e): await e.wait(); await r.continue_()
        await c.route("**/style.css", lambda r: late(r, hold)); await c.route("**/calendar.js", lambda r: late(r, rest))
        await pg.goto(URL + "?intro=1", wait_until="commit"); await pg.wait_for_function("performance.getEntriesByName('first-contentful-paint').length && document.querySelector('.in-mk')?.getBoundingClientRect().width > 100", timeout=8000); ok(True, "the opening is drawn before the big style file has arrived"); hold.set()
        await pg.wait_for_selector(".wl .op-verse", timeout=8000); await pg.wait_for_function("!document.querySelector('#intro')", timeout=8000); v = await pg.evaluate("[getComputedStyle(document.querySelector('.wl')).visibility, !!window.JundCal, !!window.pageRead, getComputedStyle(document.querySelector('main')).visibility]")
        ok(v == ["visible", False, False, "hidden"], "a new person reads the welcome while the rest of the app is still on its way", v)
        await pg.click("#op-skip"); await pg.wait_for_selector("#wl-name"); await pg.click(".wl-skip"); await pg.wait_for_timeout(300); ok(await pg.query_selector(".wl") is not None, "whoever is quicker than his internet waits on the welcome, not on an unfinished page")
        rest.set(); await pg.wait_for_function("!document.querySelector('.wl') && window.JundNav && getComputedStyle(document.querySelector('main')).visibility === 'visible'", timeout=15000); ok(await pg.evaluate("document.body.dataset.screen") == "assistant", "and then the app is there"); await c.close()
        # the opening's name never stands over the verse of the welcome page
        c = await b.new_context(viewport=dict(width=390, height=844), locale="ar-SA", service_workers="block"); await c.add_init_script("""addEventListener('DOMContentLoaded', () => { window.__both = 0; window.__seen = 0; const op = e => { let r = 1; for (; e && e !== document.documentElement; e = e.parentElement) r *= +getComputedStyle(e).opacity; return r; };
          (function f() { const i = document.querySelector('#intro .in-word'), v = document.querySelector('.wl .op-verse'); if (i && v) { window.__seen++; if (op(i) > .25 && op(v) > .25) window.__both++; } requestAnimationFrame(f); })(); })"""); pg = await c.new_page(); await pg.goto(URL + "?intro=1", wait_until="commit")
        await pg.wait_for_selector(".wl .op-verse", timeout=15000); await pg.wait_for_function("!document.querySelector('#intro')", timeout=8000); await pg.wait_for_timeout(500); n = await pg.evaluate("[__seen, __both, +getComputedStyle(document.querySelector('.op-mid')).opacity]"); ok(n[0] > 5 and n[1] == 0 and n[2] == 1, "the name of the app never stands over the verse", n); await c.close()
        # the whole opening once a day; opened again that day, the app is there as soon as it is ready
        c = await b.new_context(viewport=dict(width=390, height=844), service_workers="block"); await c.add_init_script("for (const [k, v] of Object.entries({ welcomed: true, opened: true, dailyWord: false })) if (localStorage.getItem('jn_' + k) === null) localStorage.setItem('jn_' + k, JSON.stringify(v)); if (localStorage.getItem('jn_introSeen') === null) localStorage.setItem('jn_introSeen', '1');"); kinds = []
        for i in range(3):
            pg = await c.new_page(); await pg.goto(URL + "?intro=2", wait_until="commit"); await pg.wait_for_selector("#intro", state="attached"); kinds.append(await pg.evaluate("document.querySelector('#intro').classList.contains('quick')"))
            if i == 1: await pg.wait_for_function("!document.querySelector('#intro')", timeout=8000); t = await pg.evaluate("performance.now() - performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd"); ok(t < 1500, f"opened again on the same day, the app is there at once ({t:.0f} ms after it is ready)"); await pg.evaluate("localStorage.setItem('jn_introDay', '2020-0-1')")
            await pg.close()
        ok(kinds == [False, True, False], "the whole opening is seen once a day", kinds); await c.close()
        # code hidden in what people write, or in a file, does not run
        c = await b.new_context(viewport=dict(width=390, height=844), service_workers="block"); await c.add_init_script(WATCH + "localStorage.setItem('jn_welcomed','true');localStorage.setItem('jn_opened','true');localStorage.setItem('jn_dailyWord','false');")
        pg = await c.new_page(); await pg.goto(URL); await pg.wait_for_function("window.JundLater && JundLater.all"); await pg.wait_for_timeout(800)
        await pg.evaluate("""() => { const d = document.createElement('div'); d.innerHTML = '<img src="data:x" onerror="window.__ran = 1"><a id="xx" href="javascript:window.__ran=2">x</a>'; document.body.append(d);
          const s = document.createElement('script'); s.textContent = 'window.__ran = 3'; document.body.append(s); const o = document.createElement('script'); o.src = 'https://example.com/x.js'; document.body.append(o); document.querySelector('#xx').click(); }"""); await pg.wait_for_timeout(500)
        ok(await pg.evaluate("window.__ran") is None, "hidden code is refused, however it comes in", await pg.evaluate("window.__ran")); ok(len(await pg.evaluate("window.__no")) >= 3, "and the phone says it was refused")
        await c.close()
        # the note a friend opens: names and words with code in them are shown as words
        pg = await b.new_page(); evil = '<img src=x onerror="window.__ran=1">'
        await pg.route("**/server.json*", lambda r: r.fulfill(json=dict(url="https://fake.server"))); await pg.route("https://fake.server/**", lambda r: r.fulfill(json=dict(ok=True, note=dict(title=evil, text=evil, labels=[evil], items=None), title=evil, text=evil), headers={"access-control-allow-origin": "*"}))
        await pg.goto(URL + "note.html?id=" + "a" * 32); await pg.wait_for_timeout(1200); ok(await pg.evaluate("window.__ran") is None and not await pg.query_selector("main img[src=x]"), "a shared note cannot carry code")
        await b.close()
    print("ALL PASSED" if not bad else f"FAILED: {len(bad)}"); sys.exit(1 if bad else 0)
asyncio.run(main())
