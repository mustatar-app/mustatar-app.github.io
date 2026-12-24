"""The living sky: it follows the prayers of the day or the weather chosen, words stay clear on every weather, the place
opens and closes with the back button, the sound gives way to voices, it can be turned off, and a phone that cannot draw
it still works.   python3 tests/sky_test.py http://localhost:8765/"""
import asyncio, datetime, json, re, sys
from playwright.async_api import async_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"
bad = []
def ok(c, name, more=""):
    print(("PASS " if c else "FAIL ") + name + ("" if c else f"  — {more}")); bad.extend([] if c else [name])
GL = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
async def page(b, lang="en", scheme="dark", store=None, at="2026-12-23T12:40:00+03:00", person=False, extra=""):
    c = await b.new_context(viewport=dict(width=360, height=740), color_scheme=scheme, service_workers="block", timezone_id="Asia/Riyadh", is_mobile=True, has_touch=True)
    seed = dict(welcomed=True, opened=True, uiLang=lang, dailyWord=False, city="Makkah", **(store or {}))
    await c.add_init_script("for (const [k, v] of Object.entries(%s)) if (localStorage.getItem('jn_' + k) === null) localStorage.setItem('jn_' + k, JSON.stringify(v));%s%s"
        % (json.dumps(seed, ensure_ascii=False), "Object.defineProperty(navigator, 'webdriver', { get: () => false });" if person else "", extra))
    await c.route(re.compile(r"^https?://(?!localhost|127\.0\.0\.1)"), lambda r: r.abort())
    pg = await c.new_page(); pg.errs = []; pg.on("pageerror", lambda e: pg.errs.append(str(e)))
    if at: await pg.clock.set_fixed_time(datetime.datetime.fromisoformat(at))
    return pg
CONTRAST = """() => { const H = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), L = c => { const f = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; },
  R = (a, b) => { const [x, y] = [L(a), L(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); }, s = getComputedStyle(document.documentElement), v = n => H(s.getPropertyValue(n).trim()), day = document.documentElement.dataset.ink === 'day', out = [];
  for (const [id, w] of Object.entries(JundSky.W)) { if (day && w.dark) continue; const c = day ? w.light : w.deep;
    for (const k of ['base', 'tint', 'tint2']) for (const ink of ['--ink', '--ink-2']) { const r = R(H(c[k]), v(ink)); if (r < (ink === '--ink' ? 7 : 4.3)) out.push(`${id} ${k} ${ink} ${r.toFixed(2)}`); }
    // the cards: in the deep looks they take the colour of the hour (style.css --sky-card)
    for (const k of ['top', 'mid', 'low', 'near', 'base', 'tint', 'tint2']) { const own = v('--surface').map((x, i) => day ? x : x * .48 + H(c.base)[i] * .52), q = day ? .86 : .82, mix = own.map((x, i) => x * q + H(c[k])[i] * (1 - q)), r = R(mix, v('--ink-2')); if (r < 4.3) out.push(`${id} card on ${k} ${r.toFixed(2)}`); } }
  return out; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=GL)
        # ---- which sky, by the prayers of the day (Makkah, 23 December: Fajr 5:33, Sunrise 6:54, Maghrib 17:44, Isha 19:14)
        pg = await page(b); await pg.goto(URL); await pg.wait_for_function("window.JundSky")
        for h, want in (("04:30", "night"), ("06:10", "dawn"), ("12:00", "day"), ("17:50", "sunset"), ("22:30", "night")):
            got = await pg.evaluate("t => JundSky.byPrayer(new Date('2026-12-23T' + t))", h); ok(got == want, f"at {h} the sky is {want}", got)
        ok(await pg.evaluate("document.documentElement.hasAttribute('data-sky') && !!document.querySelector('#sky') && !JundSky.look().dead"), "the sky is drawn behind the app")
        ok(await pg.inner_text("#sky-win .sw-chip") == "Day", "Today's window names the weather", await pg.inner_text("#sky-win"))
        # ---- the place, the weathers, the way back
        await pg.click(".sw-in"); await pg.wait_for_timeout(300)
        ok(await pg.evaluate("JundSky.inside() && !!document.querySelector('#sky-in')"), "a tap steps into the place")
        ok(await pg.locator("#si-row [data-w]").count() == 9, "nine choices: the time of day and eight weathers")
        ok(await pg.evaluate("[...document.querySelectorAll('#sky-in button')].every(b => b.innerText.trim() || b.getAttribute('aria-label'))"), "every button there has a name")
        await pg.click('#si-row [data-w="rain"]'); await pg.wait_for_timeout(200)
        ok(await pg.evaluate("JundSky.look().id === 'rain' && JSON.parse(localStorage.jn_sky) === 'rain' && document.querySelector('[data-w=rain]').getAttribute('aria-checked') === 'true'"), "rain is chosen and kept")
        await pg.click('#si-work [data-min="25"]'); ok(await pg.evaluate("JundCount.timers().length") == 1, "“Work here for 25 min” starts a real timer")
        await pg.go_back(); await pg.wait_for_timeout(300)
        ok(not await pg.evaluate("JundSky.inside()") and await pg.is_visible(".as-dock"), "the phone's back button leaves the place, not the app")
        ok(not pg.errs, "no page errors", pg.errs[:2]); await pg.context.close()
        # ---- a night or a storm chosen by day
        pg = await page(b, scheme="light"); await pg.goto(URL); await pg.wait_for_function("window.JundSky")
        ok(await pg.evaluate("document.documentElement.dataset.ink") == "day", "a light phone has the light look")
        l = await pg.evaluate(CONTRAST); ok(not l, "words are clear on every weather, light look", l)
        n = await pg.evaluate("JundSky.choose('storm', false)"); ok(n == "Thunderstorm" and await pg.evaluate("document.documentElement.dataset.ink") == "night", "a storm dresses the app for the night", n)
        l = await pg.evaluate(CONTRAST); ok(not l, "words are clear on every weather, night look", l)
        await pg.evaluate("JundSky.choose('auto')"); ok(await pg.evaluate("document.documentElement.dataset.ink") == "day", "back to the time of day: the light look again")
        # ---- the sound gives way to a voice
        s = await pg.evaluate("""async () => { const S = JundSky.sound; S.hush(true); const a = S.hushed; S.hush(false); const w = document.createElement('audio'); w.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='; try { await w.play(); } catch {} const c = S.hushed; w.dispatchEvent(new Event('ended')); return [a, c, S.hushed]; }""")
        ok(s == [1, 1, 0], "the weather's sound is quiet while something else plays, and comes back", s)
        # ---- off
        await pg.evaluate("JN.show('settings')"); await pg.evaluate("document.querySelectorAll('.set-sec').forEach(d => d.open = true)")
        ok("alex36917" in await pg.evaluate("document.querySelector('.sky-by').textContent"), "Settings names who recorded the sounds")
        await pg.evaluate("document.querySelector('#sky-on').click()"); await pg.wait_for_timeout(200)
        ok(await pg.evaluate("!document.querySelector('#sky') && !document.documentElement.hasAttribute('data-sky') && !document.querySelector('#sky-win')"), "turned off in Settings: nothing of it is left")
        await pg.reload(); await pg.wait_for_function("window.JundSky"); ok(await pg.evaluate("!document.querySelector('#sky')"), "and it stays off"); await pg.context.close()
        # ---- Arabic
        pg = await page(b, "ar", store=dict(sky="mist", skyMe=False)); await pg.goto(URL); await pg.wait_for_function("window.JundSky"); await pg.wait_for_timeout(300)
        ok(await pg.inner_text("#sky-win .sw-chip") == "الضباب" and await pg.evaluate("document.querySelector('#sky-me')?.hidden ?? true"), "in Arabic, and without the person when he is hidden")
        await pg.click(".sw-in"); await pg.wait_for_timeout(300)
        ok(not re.search("[A-Za-z]{3}", await pg.inner_text("#sky-in")) and await pg.evaluate("document.querySelector('#sky-in').dir") == "rtl", "the place speaks Arabic, right to left", await pg.inner_text("#sky-in"))
        ok(await pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), "nothing wider than the phone"); await pg.context.close()
        # ---- opening the app: the first picture clears into the sky, then the app rises
        pg = await page(b, person=True, at=None, store=dict(introSeen="1")); await pg.goto(URL + "?intro=1"); await pg.wait_for_function("window.JundSky")
        await pg.evaluate("JundCal.toast('A message', 6000)"); ok(not await pg.evaluate("[...document.querySelectorAll('.toast, [class*=toast]')].some(t => t.getClientRects().length && t.textContent.includes('A message'))"), "a message waits while the app is opening")
        ok(await pg.evaluate("document.body.classList.contains('sky-arrive') && document.querySelector('#intro.sky') !== null"), "opening: the first picture clears into the real sky")
        await pg.wait_for_function("!document.querySelector('#intro') && !document.body.classList.contains('sky-arrive')", timeout=9000); await pg.wait_for_timeout(1300)
        await pg.wait_for_function("document.body.textContent.includes('A message')", timeout=4000); ok(True, "and is shown once the app is there")
        ok(await pg.evaluate("getComputedStyle(document.querySelector('main')).opacity === '1' && getComputedStyle(document.querySelector('.tabbar')).opacity === '1'"), "then the app is there, whole"); ok(not pg.errs, "no page errors on opening", pg.errs[:2]); await pg.context.close()
        # ---- a phone that cannot draw it
        pg = await page(b, person=True, at=None, extra="const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); };")
        await pg.goto(URL + "?intro=1"); await pg.wait_for_function("window.JundSky"); await pg.wait_for_function("!document.querySelector('#intro')", timeout=9000); await pg.wait_for_timeout(1200)
        ok(await pg.evaluate("!document.documentElement.hasAttribute('data-sky') && getComputedStyle(document.querySelector('main')).opacity === '1'") and not pg.errs, "a phone that cannot draw the sky still opens as before", pg.errs[:2])
        await pg.context.close()
        # ---- a drawing chip that refuses one of the pictures' programs: the app goes on without the place, and does not try again and again
        pg = await page(b, person=True, at=None, extra="const q = WebGL2RenderingContext.prototype.getProgramParameter; let n = 0; WebGL2RenderingContext.prototype.getProgramParameter = function (p, k) { return k === this.LINK_STATUS && ++n > 3 ? false : q.call(this, p, k); };")
        await pg.goto(URL + "?intro=1"); await pg.wait_for_function("window.JundSky"); await pg.wait_for_function("!document.querySelector('#intro')", timeout=9000); await pg.wait_for_function("!document.querySelector('#sky')", timeout=20000); await pg.evaluate("JundSky.sync()"); await pg.wait_for_timeout(500)
        ok(await pg.evaluate("!document.querySelector('#sky') && !document.documentElement.hasAttribute('data-sky') && getComputedStyle(document.querySelector('main')).opacity === '1'") and not pg.errs, "a chip that refuses the drawing leaves the app whole", pg.errs[:2])
        await b.close()
    print("ALL PASSED" if not bad else f"FAILED: {bad}"); sys.exit(1 if bad else 0)
asyncio.run(main())
