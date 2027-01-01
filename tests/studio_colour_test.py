"""Studio's slim tools and colours, as he asked on 1 January 2027: Aa opens one row of tools, a colour is taken from the picture itself
(or the room around it), colours are swiped, and the picture stays in view.
  python3 tests/studio_colour_test.py http://localhost:8765/ [folder for pictures]"""
import asyncio, json, os, re, struct, sys, tempfile, zlib
from playwright.async_api import async_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"; PICS = sys.argv[2] if len(sys.argv) > 2 else ""; bad = []
def ok(c, name, more=""):
    print(("PASS " if c else "FAIL ") + name + ("" if c else "  — " + json.dumps(more, ensure_ascii=False)[:600])); bad.extend([] if c else [name])
# a wide picture: orange on its left half, teal on its right half
W, H = 900, 600; raw = b"".join(b"\0" + bytes((230, 120, 20)) * (W // 2) + bytes((10, 130, 140)) * (W // 2) for _ in range(H))
chunk = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
PNG = os.path.join(tempfile.mkdtemp(), "two.png"); open(PNG, "wb").write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", W, H, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b""))
near = lambda c, t, d=14: all(abs(a - b) <= d for a, b in zip(c, t))
rgb = lambda h: [int(h[i:i + 2], 16) for i in (1, 3, 5)]
BOX = "s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for lang in ("en", "ar"):
            c = await b.new_context(viewport=dict(width=360, height=740), is_mobile=True, has_touch=True, service_workers="block", device_scale_factor=2 if PICS else 1)
            await c.add_init_script("for (const [k, v] of Object.entries(%s)) if (localStorage.getItem('jn_' + k) === null) localStorage.setItem('jn_' + k, JSON.stringify(v));" % json.dumps(dict(welcomed=True, opened=True, uiLang=lang, dailyWord=False)))
            await c.route(re.compile(r"^https?://(?!mustatar\.dawajund|localhost|127\.0\.0\.1)"), lambda r: r.abort())
            pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
            async def shot(n):
                if PICS: await pg.screenshot(path=f"{PICS}/{lang}-{n}.png")
            color = lambda: pg.evaluate("document.querySelector('#st-color-btn u').style.background")
            px = lambda x, y: pg.evaluate("([x, y]) => { const c = document.querySelector('#st-canvas'); return [...c.getContext('2d').getImageData(x * c.width, y * c.height, 1, 1).data].slice(0, 3); }", [x, y])
            async def dip(x, y, lift=True):
                r = await pg.evaluate(BOX, "#st-canvas"); await pg.mouse.move(r[0] + r[2] * .5, r[1] + r[3] * .5); await pg.mouse.down(); await pg.mouse.move(r[0] + r[2] * x, r[1] + r[3] * y, steps=4)
                if lift: await pg.mouse.up(); await pg.wait_for_timeout(150)
            await pg.goto(URL); await pg.wait_for_function("window.JundStudio && window.JundDrawer"); await pg.evaluate("JN.show('studio')"); await pg.wait_for_timeout(400)
            await pg.set_input_files("#st-media", PNG); await pg.wait_for_function("!document.querySelector('#st-mb').hidden")
            # 1. Aa: the tools are there at once, in one row, and nothing else covers the picture
            await pg.click("#st-add"); await pg.fill("#st-text", "مرحبا" if lang == "ar" else "Hello"); r = await pg.evaluate("""() => { const t = [...document.querySelectorAll('.sx-tools button')].map(x => x.getBoundingClientRect()), a = document.querySelector('#st-tray').getBoundingClientRect(), s = getComputedStyle(document.querySelector('#st-text')); return { n: t.length, row: new Set(t.map(x => Math.round(x.top))).size, small: t.filter(x => x.width < 44 || x.height < 44).length, tall: innerHeight - a.top, box: s.backgroundColor, wide: document.documentElement.scrollWidth - innerWidth }; }""")
            ok(r["n"] == 5 and r["row"] == 1 and not r["small"] and r["tall"] < 140 and r["wide"] <= 0, f"{lang}: Aa shows five tools in one slim row, each big enough for a finger", r); ok(r["box"] == "rgba(0, 0, 0, 0)", f"{lang}: no white box behind white words while writing", r["box"]); await shot("1-write")
            # 2. the colours: the picture's own first, then pages to swipe
            await pg.click("#st-color-btn"); r = await pg.evaluate("[...document.querySelectorAll('#st-colors .sx-pg:first-child [data-color]')].map(x => x.dataset.color)"); ok(any(near(rgb(x), (230, 120, 20), 30) for x in r) and any(near(rgb(x), (10, 130, 140), 30) for x in r), f"{lang}: the picture's own colours stand first", r)
            ok(await pg.evaluate("document.activeElement.id") == "st-text", f"{lang}: choosing a tool keeps the keyboard open"); await shot("2-colours")
            r = await pg.evaluate("""async () => { const p = document.querySelector('#st-colors'), d = () => [...document.querySelectorAll('[data-row=st-colors] .sx-dots i')].findIndex(x => x.classList.contains('on')), a = d(); p.scrollBy({ left: p.clientWidth * (getComputedStyle(p).direction === 'rtl' ? -1 : 1) }); await new Promise(y => setTimeout(y, 500)); return [a, d(), p.scrollWidth / p.clientWidth]; }"""); ok(r[0] == 0 and r[1] == 1 and r[2] >= 3, f"{lang}: a swipe brings the next page of colours", r)
            # 3. any colour: the strip
            await pg.click("[data-row=st-colors] [data-any]"); s = await pg.evaluate(BOX, "[data-row=st-colors] .sx-spec"); await pg.mouse.click(s[0] + s[2] * (1 / 3), s[1] + s[3] * .5); v = await color(); n = [int(x) for x in re.findall(r"\d+", v)]; ok(n[1] > 200 and n[0] < 40 and n[2] < 40, f"{lang}: any colour can be made on the strip (green at a third)", v); await shot("3-any")
            # 4. the dropper: live while sliding, kept when lifted
            await pg.click("[data-row=st-colors] [data-dip]"); await dip(.25, .5, False); a = [int(x) for x in re.findall(r"\d+", await color())]; d = await pg.evaluate("[getComputedStyle(document.querySelector('#st-drop')).backgroundColor, getComputedStyle(document.querySelector('.sx-bottom')).visibility]"); await shot("4-drop"); await pg.mouse.up(); await pg.wait_for_timeout(150)
            ok(near(a, (230, 120, 20)) and near([int(x) for x in re.findall(r"\d+", d[0])], (230, 120, 20)) and d[1] == "hidden", f"{lang}: sliding over the orange half colours the text and the drop at once, with the buttons out of the way", [a, d])
            ok(await pg.evaluate("document.querySelector('#st-pipe').hidden && !document.querySelector('#st-edit').classList.contains('away') && document.activeElement.id === 'st-text'"), f"{lang}: lifting the finger goes back to writing")
            r = await pg.evaluate("JSON.parse(localStorage.jn_studioMine)"); ok(near(rgb(r[0]), (230, 120, 20)), f"{lang}: the chosen colour is kept for next time", r)
            # the room around the picture, and the phone's back button leaves the colour as it was
            await pg.click("[data-row=st-colors] [data-dip]"); await dip(.5, .04); v = await color(); ok(near([int(x) for x in re.findall(r"\d+", v)], (0, 0, 0), 3), f"{lang}: a colour can be taken from around the picture", v)
            await pg.click("[data-row=st-colors] [data-dip]"); await dip(.9, .5, False); await pg.evaluate("JundStudio.closeLayer()"); await pg.mouse.up(); v = await color(); ok(near([int(x) for x in re.findall(r"\d+", v)], (0, 0, 0), 3) and await pg.evaluate("!document.querySelector('#st-edit').hidden"), f"{lang}: back gives up the dropper and the old colour returns", v)
            # 5. styles and letters
            await pg.click("#st-look"); await pg.click("[data-look=box]"); r = await pg.evaluate("[document.querySelector('[data-look=box]').classList.contains('on'), getComputedStyle(document.querySelector('#st-text')).backgroundColor, document.querySelectorAll('#st-tray > :not([hidden])').length]"); ok(r == [True, "rgb(0, 0, 0)", 1], f"{lang}: a style is chosen by its look, one tray at a time", r); await shot("5-styles")
            await pg.click("#st-done")
            # 6. the colour around the photo: a slim row, the picture bright and whole above it
            y0 = await pg.evaluate(BOX, "#st-canvas"); await pg.click("#st-bg-btn"); await pg.wait_for_timeout(150); r = await pg.evaluate("[innerHeight - document.querySelector('#st-bgbar').getBoundingClientRect().top, document.querySelector('#st-sheet').hidden]"); ok(r[0] < 130 and r[1] and await pg.evaluate(BOX, "#st-canvas") == y0, f"{lang}: the page's colour is a slim row: nothing darkens and the picture does not move", r); await shot("6-around")
            await pg.click("[data-row=st-bgs] [data-dip]"); await dip(.75, .5); v = await px(.5, .03); ok(near(v, (10, 130, 140)), f"{lang}: the page around the photo takes a colour of the photo", v); await shot("7-around-done")
            await pg.click("#st-undo"); v = await px(.5, .03); ok(near(v, (0, 0, 0), 3), f"{lang}: Undo brings the old page colour back", v); await pg.evaluate("JundStudio.closeLayer()"); ok(await pg.evaluate("document.querySelector('#st-bgbar').hidden && !document.querySelector('#screen-studio').hidden"), f"{lang}: back closes the row first")
            # 7. a draft keeps a colour of his own
            await pg.click("#st-bg-btn"); await pg.click("[data-row=st-bgs] [data-dip]"); await dip(.75, .5); await pg.click("#st-bg-ok"); await pg.click("#st-draft"); await pg.wait_for_timeout(700); await pg.reload(); await pg.wait_for_function("window.JundStudio && window.JundDrawer"); await pg.evaluate("JN.show('studio')"); await pg.wait_for_timeout(400)
            await pg.click("#st-more"); await pg.wait_for_timeout(500); await pg.click("#st-drafts [data-do]"); await pg.wait_for_timeout(700); v = await px(.5, .03); ok(near(v, (10, 130, 140)), f"{lang}: a draft opens with its own colour", v)
            ok(not errs, f"{lang}: no errors", errs[:3]); await c.close()
        await b.close()
    print("ALL PASSED" if not bad else f"{len(bad)} FAILED"); sys.exit(1 if bad else 0)
asyncio.run(main())
