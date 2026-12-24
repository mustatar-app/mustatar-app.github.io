"""The place in the living sky (nature.js, sky.js): every weather is drawn from its pictures, no drawing depends on a guess
of the phone's chip (that once cut the mountains in pieces), the finger moves the place, the person sets how loud each
sound is and adds sounds of his own, the writing of the clock is his choice, and weak or no internet harms nothing.
   python3 tests/place_test.py http://localhost:8765/"""
import asyncio, datetime, json, math, os, re, struct, sys, base64
from playwright.async_api import async_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"
HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
bad = []
def ok(c, name, more=""):
    print(("PASS " if c else "FAIL ") + name + ("" if c else f"  — {more}")); bad.extend([] if c else [name])
GL = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"]
WAV = b"RIFF" + struct.pack("<I", 36 + 16000) + b"WAVEfmt " + struct.pack("<IHHIIHH", 16, 1, 1, 8000, 16000, 2, 16) + b"data" + struct.pack("<I", 16000) + b"".join(struct.pack("<h", int(9000 * math.sin(i / 6))) for i in range(8000))
async def context(b, lang="en", store=None, person=False, w=360, h=740):
    c = await b.new_context(viewport=dict(width=w, height=h), color_scheme="dark", service_workers="block", timezone_id="Asia/Riyadh", is_mobile=True, has_touch=True)
    seed = dict(welcomed=True, opened=True, uiLang=lang, dailyWord=False, city="Makkah", **(store or {}))
    await c.add_init_script("for (const [k, v] of Object.entries(%s)) if (localStorage.getItem('jn_' + k) === null) localStorage.setItem('jn_' + k, JSON.stringify(v));%s"
        % (json.dumps(seed, ensure_ascii=False), "Object.defineProperty(navigator, 'webdriver', { get: () => false });" if person else ""))
    # the hour is fixed (10 in the morning in Makkah): between Maghrib and Isha "sunset" follows the real sun, already under the horizon, and is rightly cooler
    await c.clock.set_fixed_time(datetime.datetime(2026, 12, 20, 7, 0, tzinfo=datetime.timezone.utc))
    await c.route(re.compile(r"^https?://(?!localhost|127\.0\.0\.1)"), lambda r: r.abort())
    return c
async def opened(c, q=""):
    pg = await c.new_page(); pg.errs = []; pg.on("pageerror", lambda e: pg.errs.append(str(e))); await pg.goto(URL + q); await pg.wait_for_function("window.JundSky && document.querySelector('#sky-win')"); return pg
# what stands in a still picture of a weather: the mean of the sky, of the land, and how much there is to see
LOOK = """id => { JundSky.still(id, { inside: true, hor: .565, zoom: 1.18, veil: 0, fa: .17, fb: .43, t: 60 }); const g = JundNature.gl, c = g.canvas, W = c.width, H = c.height, px = new Uint8Array(W * H * 4); g.readPixels(0, 0, W, H, g.RGBA, g.UNSIGNED_BYTE, px);
  const part = (a, b) => { let n = 0, s = [0, 0, 0], q = 0; for (let y = Math.floor(H * (1 - b)); y < H * (1 - a); y += 3) for (let x = 0; x < W; x += 3) { const i = (y * W + x) * 4, l = px[i] * .3 + px[i + 1] * .6 + px[i + 2] * .1; for (let k = 0; k < 3; k++) s[k] += px[i + k]; q += l * l; n++; } const m = s.map(v => v / n), l = m[0] * .3 + m[1] * .6 + m[2] * .1; return { rgb: m, l, dev: Math.sqrt(Math.max(0, q / n - l * l)) }; };
  return { sky: part(.02, .30), land: part(.40, .72), err: g.getError() }; }"""
async def main():
    # ---- the rule that keeps every phone's mountains whole
    for f in ("nature.js", "sky.js"):
        s = open(os.path.join(HERE, f), encoding="utf-8").read(); ok(not re.search(r"fract\s*\(\s*sin|43758|1e4\s*\*\s*sin", s), f"{f}: no number is guessed inside the drawing chip")
    N = lambda n: os.path.getsize(os.path.join(HERE, "nat", n))
    phone = sum(N(n) for n in ("sky.png", "far-p.webp", "mid-p.webp", "fg-p.webp", "near.webp", "person.webp", "cumulus.webp", "storm.webp", "cirrus.webp", "galaxy.webp", "moon.webp", "stars.bin", "personu.webp"))
    ok(phone < 1.6e6, "a phone fetches less than 1.6 MB for the whole place, once", f"{phone / 1e6:.2f} MB")
    async with async_playwright() as p:
        b = await p.chromium.launch(args=GL)
        c = await context(b); pg = await opened(c); await pg.evaluate("JundSky.pictures()"); await pg.evaluate("JundSky.enter()")
        see = {i: await pg.evaluate(LOOK, i) for i in ("dawn", "day", "sunset", "night", "rain", "storm", "mist", "snow")}
        ok(all(v["err"] == 0 for v in see.values()), "every weather is drawn without a fault", {k: v["err"] for k, v in see.items()})
        ok(all(v["land"]["dev"] > 5 for v in see.values()), "in every weather there is a place to see, not one flat colour", {k: round(v["land"]["dev"], 1) for k, v in see.items()})
        l = {k: v["sky"]["l"] for k, v in see.items()}; n = see["night"]["sky"]["rgb"]; ok(l["night"] == min(l.values()) and l["night"] < 85 and n[2] > 2 * n[0] and n[2] > 1.5 * n[1] and l["storm"] < l["rain"] < l["day"] and l["day"] > 110, "the night is the darkest and a deep clear blue, a storm darker than rain, the day bright", {k: round(v) for k, v in l.items()})
        d, s = see["day"]["sky"]["rgb"], see["sunset"]["land"]["rgb"]; ok(d[2] > d[0] + 15 and s[0] > s[2] + 25, "the day's sky is blue and the sunset's land is warm", [d, s])
        w = see["snow"]["land"]["l"]; ok(w > see["rain"]["land"]["l"] + 15, "snow lies on the land", [w, see["rain"]["land"]["l"]])
        # ---- the sounds of a weather are his to set, and each weather keeps its own
        await pg.evaluate("JundSky.choose('night', false)"); await pg.evaluate("JundSky.sound.play()"); await pg.wait_for_timeout(300); await pg.click("#si-mix")
        ok(await pg.locator(".si-sheet [data-snd]").count() == 6, "six sounds of nature to mix")
        await pg.evaluate("(() => { const i = document.querySelector('[data-snd=rain]'); i.value = 40; i.oninput(); })()")
        ok(await pg.evaluate("[JundSky.mixOf('night').rain, JundSky.mixOf('day').rain ?? 0]") == [.4, 0], "rain added to the night stays with the night")
        got = await pg.evaluate("async b64 => { const f = new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'my_garden.wav', { type: 'audio/wav' }); return await JundSky.own.add(f); }", base64.b64encode(WAV).decode())
        ok(got["name"] == "my garden", "a sound of his own is added, named after its file", got)
        no = await pg.evaluate("JundSky.own.add(new File(['not a sound'], 'x.mp3', { type: 'audio/mpeg' })).then(() => 'taken', e => e)"); ok(isinstance(no, str) and "cannot play" in no, "a file that is not a sound is refused with an honest word", no)
        await pg.evaluate("id => { JN.store.set('skyMix', { night: { ['own:' + id]: .8 } }); }", got["id"]); await pg.reload(); await pg.wait_for_function("window.JundSky && document.querySelector('#sky-win')")
        await pg.evaluate("JundSky.enter()"); await pg.evaluate("JundSky.sound.play()"); await pg.wait_for_function("Object.keys(JundSky.sound.live).some(k => k.startsWith('own:'))", timeout=9000)
        ok(await pg.evaluate("JundSky.sound.hushed") == 0, "after closing the app his sound is still there, plays, and does not quiet the rest"); await pg.evaluate("JundSky.mixer()")
        ok("my garden" in await pg.inner_text(".si-sheet"), "it stands first in the list with its own slider")
        await pg.go_back(); await pg.wait_for_timeout(250); ok(await pg.evaluate("JundSky.inside() && !document.querySelector('.si-sheet')"), "the back button closes the list first, not the place")
        await pg.evaluate("JundSky.mixer()"); await pg.click(".ss-x"); await pg.wait_for_function("!document.querySelector('.ss-x')"); ok(await pg.evaluate("!JN.store.get('skyOwn', []).length && !Object.keys(JundSky.mixOf('night')).some(k => k.startsWith('own'))"), "and can be removed")
        await pg.evaluate("JundSky.choose('storm', false)"); ok(await pg.evaluate("JundSky.mixOf('storm').thunder") == 1, "a thunderstorm has its thunder")
        # ---- who stands there: three people or no one, kept after closing; each picture is there and small
        await pg.click("#si-me"); ok(await pg.locator(".ss-people [data-who]").count() == 4, "three people to choose from, or no one")
        await pg.wait_for_function("[...document.querySelectorAll('.ss-people img')].every(i => i.complete)"); ok(await pg.evaluate("[...document.querySelectorAll('.ss-people img')].every(i => i.naturalWidth > 40)"), "each with its small picture")
        for k, f in (("coat", "personj"), ("thobe", "persont"), ("shawl", "person")):
            await pg.click(f'[data-who="{k}"]'); a = await pg.evaluate("async f => { await JundSky.pictures(); const im = new Image(); im.src = JundNature.FILES[f]; await im.decode(); const u = new Image(); u.src = JundNature.FILES[f + 'u']; await u.decode(); return [JundNature.PEOPLE[JN.store.get('skyWho')], im.width, u.width]; }", f); ok(a[0] == f and a[1] > 600 and a[2] > 600, f"“{k}” is chosen, and has an umbrella for the rain", a)
        seen = {}
        for k in ("coat", "none"):
            await pg.click(f'[data-who="{k}"]'); await pg.evaluate("JundSky.still('day', { inside: true, hor: .565, zoom: 1.18, veil: 0, fa: .17, fb: .43, t: 60 })"); await pg.wait_for_timeout(700)
            seen[k] = await pg.evaluate("(() => { JundSky.still('day', { inside: true, t: 60 }); const g = JundNature.gl, c = g.canvas, p = JundNature.BOX.person, z = 1.18, px = new Uint8Array(4), x = Math.round(c.width / 2 + .115 * z * c.height), y = Math.round(c.height * (1 - .565 + (-p[3] + .11) * z)); g.readPixels(x, y, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); return [px[0], px[1], px[2]]; })()")
        ok(sum(abs(a - b) for a, b in zip(seen["coat"], seen["none"])) > 40, "the dark coat stands there, and “no one” leaves the place empty", seen)
        await pg.click('[data-who="coat"]'); await pg.click(".si-sheet [data-shut]"); ok(await pg.evaluate("JundNature.BOX.person[3] < .045"), "he stands on the height, above the lake")
        # ---- the writing of the clock
        await pg.click("#si-aa"); ok(await pg.locator(".ss-c").count() == 6, "six writings for the clock"); await pg.click('.ss-c[data-clock="hand"]')
        await pg.wait_for_function("document.fonts.check(\"500 40px 'Clock Hand'\", '12')", timeout=8000); ok("Clock Hand" in await pg.evaluate("getComputedStyle(document.querySelector('#si-clock')).fontFamily"), "the clock changes at once")
        # the clock and the day may be in Arabic while the app is in English, and never half and half
        two = lambda: pg.evaluate("[document.querySelector('#si-clock').textContent, document.querySelector('#si-sub').textContent, document.querySelector('#si-work').textContent]")
        await pg.click('.ss-l[data-lang="ar"]'); a, d, w = await two(); ok(re.fullmatch(r"[٠-٩]{1,2}:[٠-٩]{2}", a) and not re.search(r"[A-Za-z0-9]", d) and "15 min" in w, "the clock and the day are in Arabic, the app stays in English", [a, d, w])
        await pg.click('.ss-l[data-lang="en"]'); a, d, w = await two(); ok(re.fullmatch(r"\d{1,2}:\d{2}", a) and not re.search(r"[٠-٩؀-ۿ]", d), "and back in English", [a, d]); await pg.click('.ss-l[data-lang="ar"]')
        ok(not pg.errs, "no page errors", pg.errs[:2]); await pg.close()
        pg = await opened(c); await pg.evaluate("JundSky.enter()"); ok(await pg.evaluate("document.querySelector('#sky-in').dataset.clock") == "hand", "and it is kept"); ok(await pg.evaluate("JN.store.get('skyWho')") == "coat", "so is the person"); ok(bool(re.fullmatch(r"[٠-٩]{1,2}:[٠-٩]{2}", await pg.inner_text("#si-clock"))), "and the Arabic clock"); await c.close()
        # ---- opening the app: the clock is over Today's window, one touch turns it off there, and it stays off
        for lang, digits in (("ar", "[٠-٩]"), ("en", "[0-9]")):
            c = await context(b, lang, dict(sky="day"), w=360, h=640); pg = await opened(c); rx = digits + "{1,2}:" + digits + "{2}"
            ok(bool(re.fullmatch(rx, await pg.inner_text("#sky-win .sw-clock"))), f"{lang}: the clock is there when the app opens", await pg.inner_text("#sky-win"))
            m = await pg.evaluate("""() => { const r = s => document.querySelector(s).getBoundingClientRect(), c = document.createRange(); c.selectNodeContents(document.querySelector('.sw-clock')); const t = c.getBoundingClientRect(), hit = a => !(a.right <= t.left || a.left >= t.right || a.bottom <= t.top || a.top >= t.bottom), a = r('.sw-time'), v = r('.sw-vol');
              return { tall: r('#sky-win').height, free: t.left >= 0 && t.right <= innerWidth && ![...document.querySelectorAll('.topbar button, .sw-snd, .sw-chip')].filter(x => x.getClientRects().length).some(x => hit(x.getBoundingClientRect())), apart: a.right <= v.left || a.left >= v.right }; }""")
            ok(m["free"] and m["apart"], f"{lang}: it touches no button, and its switch stands beside the sound", m)
            await pg.click(".sw-time"); await pg.wait_for_timeout(700); ok(await pg.locator(".sw-clock").count() == 0 and await pg.evaluate("document.querySelector('#sky-win').getBoundingClientRect().height") < m["tall"] - 40 and not await pg.evaluate("JundSky.inside()"), f"{lang}: one touch turns it off, and the page moves up")
            await pg.reload(); await pg.wait_for_selector("#sky-win .sw-time"); ok(await pg.locator(".sw-clock").count() == 0 and await pg.get_attribute(".sw-time", "aria-pressed") == "false", f"{lang}: it stays off the next time")
            await pg.click(".sw-time"); ok(bool(re.fullmatch(rx, await pg.inner_text(".sw-clock"))), f"{lang}: and one touch brings it back")
            await pg.evaluate("(JundSky.enter(), JundSky.letters())"); await pg.click('.ss-c[data-clock="tall"]'); await pg.click('.ss-l[data-lang="en"]'); await pg.wait_for_timeout(300)
            ok(bool(re.fullmatch(r"[0-9]{1,2}:[0-9]{2}", await pg.inner_text("#si-clock"))) and (await pg.inner_text('.ss-l[data-lang="en"] b')) == "12:30", f"{lang}: an English clock keeps its English digits", await pg.inner_text(".si-mid"))
            await pg.click('.ss-l[data-lang="ar"]'); await pg.evaluate("(document.querySelector('[data-shut]').click(), JundSky.leave())")
            await pg.wait_for_function("document.querySelector('#sky-win').dataset.clock === 'tall' && /[٠-٩]/.test(document.querySelector('.sw-clock').textContent)", timeout=5000); ok(not pg.errs, f"{lang}: it wears the writing chosen in the place", pg.errs[:2]); await c.close()
        # the minute turns while the app is open
        c = await context(b, "en", dict(sky="day")); pg = await c.new_page(); await pg.clock.install(time="2026-12-23T12:59:40+03:00"); await pg.goto(URL); await pg.wait_for_selector(".sw-clock"); one = await pg.inner_text(".sw-clock"); await pg.clock.run_for(30000); two_ = await pg.inner_text(".sw-clock"); ok([one, two_] == ["12:59", "1:00"], "the clock moves with the minute", [one, two_]); await c.close()
        # ---- the finger, on a moving picture; then no internet at all
        c = await context(b, "ar", dict(sky="day"), person=True, w=300, h=560); pg = await opened(c, "?sky=1"); await pg.wait_for_function("JundSky.look().ready", timeout=30000); await pg.evaluate("JundSky.enter()"); await pg.wait_for_timeout(500)
        ok(await pg.evaluate("document.querySelector('#sky-in').dir === 'rtl' && document.documentElement.scrollWidth <= innerWidth"), "in Arabic the place is right to left and fits")
        x0 = (await pg.evaluate("JundSky.look().cam"))[0]; await pg.evaluate("(() => { const b = document.querySelector('#sky-in'), e = (n, x) => b.dispatchEvent(new PointerEvent(n, { pointerId: 5, clientX: x, clientY: 250, bubbles: true })); e('pointerdown', 40); e('pointermove', 240); })()"); await pg.wait_for_timeout(1500)
        x1 = (await pg.evaluate("JundSky.look().cam"))[0]; ok(x1 - x0 > .02, "the finger moves the place", [x0, x1]); ok(not pg.errs, "no page errors while it moves", pg.errs[:2])
        await pg.close(); await c.route(re.compile(r"/nat/"), lambda r: r.abort()); pg = await opened(c, "?sky=1"); await pg.wait_for_function("JundSky.look().ready", timeout=30000); ok(True, "the second time the pictures come from the phone, with no internet"); await c.close()
        c = await context(b, person=True, w=300, h=560); await c.route(re.compile(r"/nat/"), lambda r: r.abort()); pg = await opened(c, "?sky=1"); await pg.wait_for_timeout(1200)
        ok(await pg.evaluate("!JundSky.look().ready && !JundSky.look().dead && document.querySelector('.as-dock').getClientRects().length > 0") and not pg.errs, "without the pictures the app is whole and keeps its soft colour", pg.errs[:2]); await b.close()
    print("ALL PASSED" if not bad else f"FAILED: {bad}"); sys.exit(1 if bad else 0)
asyncio.run(main())
