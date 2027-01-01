"""Studio's page, as he asked on 26 December: a wide video is seen whole on a phone-size page with room above and below to write,
blue lines show when something is in line, the video can be moved, filled or removed, and leaving asks what to do with the work.
  python3 tests/studio_page_test.py http://localhost:8765/ [folder for pictures]"""
import asyncio, json, os, re, subprocess, sys, tempfile
from playwright.async_api import async_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"; PICS = sys.argv[2] if len(sys.argv) > 2 else ""
T = tempfile.mkdtemp(prefix="page-"); bad = []
def ok(c, name, more=""):
    print(("PASS " if c else "FAIL ") + name + ("" if c else "  — " + json.dumps(more, ensure_ascii=False)[:700])); bad.extend([] if c else [name])
def ff(*a): return subprocess.run(["ffmpeg", "-v", "error", "-y", *a], check=True, capture_output=True)
# a wide clip: green at its left edge, red at its right edge, so a cut edge is noticed; the second one has another sound
for name, col, hz in (("wide", "0x334455", 440), ("other", "0x553322", 880)):
    ff("-f", "lavfi", "-i", f"color={col}:s=1280x720:r=30,drawbox=0:0:60:720:0x00ff00:fill,drawbox=1220:0:60:720:0xff0000:fill", "-f", "lavfi", "-i", f"sine=f={hz}", "-t", "3", "-c:v", "libvpx", "-b:v", "1M", "-c:a", "libopus", f"{T}/{name}.webm")
ff("-f", "lavfi", "-i", "color=0x226644:s=1600x900,drawbox=0:0:80:900:0x00ff00:fill,drawbox=1520:0:80:900:0xff0000:fill", "-frames:v", "1", f"{T}/wide.jpg")
PX = "(x, y) => { const c = document.querySelector('#st-canvas'), d = c.getContext('2d').getImageData(Math.round(x * (c.width - 1)), Math.round(y * (c.height - 1)), 1, 1).data; return [d[0], d[1], d[2]]; }"
async def px(pg, *at): return [await pg.evaluate(f"([x, y]) => ({PX})(x, y)", list(a)) for a in at]
black = lambda c: max(c) < 12; green = lambda c: c[1] > 180 and c[0] < 90; red = lambda c: c[0] > 180 and c[1] < 90
async def touch(pg, *steps):   # each step: (kind, finger, x, y) as parts of the page
    await pg.evaluate("""s => { const cv = document.querySelector('#st-canvas'), r = cv.getBoundingClientRect(); for (const [t, id, x, y] of s) cv.dispatchEvent(new PointerEvent('pointer' + t, { pointerId: id, clientX: r.left + x * r.width, clientY: r.top + y * r.height, bubbles: true, cancelable: true, isPrimary: id === 1, pointerType: 'touch' })); }""", [list(s) for s in steps]); await pg.wait_for_timeout(60)
async def media(pg, f, kind="video"):
    await pg.set_input_files("#st-media", f"{T}/{f}"); await pg.wait_for_function("k => document.querySelector('#st-mb').hidden === false && (k !== 'video' || (JundStudio.video()?.readyState >= 2 && JundStudio.video().currentTime > 0))", arg=kind, timeout=20000); await pg.wait_for_timeout(700)
async def write(pg, t):
    await pg.click("#st-add"); await pg.fill("#st-text", t); await pg.click("#st-done"); await pg.wait_for_timeout(200)
mid = "(() => { const s = document.querySelector('#st-sel').getBoundingClientRect(), w = document.querySelector('#st-wrap').getBoundingClientRect(); return [(s.x + s.width / 2 - w.x) / w.width, (s.y + s.height / 2 - w.y) / w.height]; })()"
lines = "['gx', 'gy'].map(k => { const e = document.querySelector('#st-' + k); return e.hidden ? null : parseFloat(k === 'gx' ? e.style.left : e.style.top); })"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        for lang in ("en", "ar"):
            c = await b.new_context(viewport=dict(width=390, height=844), is_mobile=True, has_touch=True, service_workers="block", accept_downloads=True, color_scheme="dark", device_scale_factor=2 if PICS else 1)
            await c.add_init_script("for (const [k, v] of Object.entries(%s)) if (localStorage.getItem('jn_' + k) === null) localStorage.setItem('jn_' + k, JSON.stringify(v));" % json.dumps(dict(welcomed=True, opened=True, uiLang=lang, dailyWord=False, studioSize="square")))
            await c.route(re.compile(r"^https?://(?!mustatar\.dawajund|localhost|127\.0\.0\.1)"), lambda r: r.abort())
            pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
            async def shot(n):
                if PICS: await pg.screenshot(path=f"{PICS}/{lang}-{n}.png")
            await pg.goto(URL); await pg.wait_for_function("window.JundStudio && window.JundDrawer"); await pg.evaluate("JN.show('studio')"); await pg.wait_for_timeout(600)
            # 1. all of a wide video, on a page as tall as the phone, black above and below
            await media(pg, "wide.webm"); s = await pg.evaluate("[document.querySelector('#st-canvas').width, document.querySelector('#st-canvas').height]"); v = await px(pg, (.02, .5), (.98, .5), (.5, .1), (.5, .9))
            ok(s == [1080, 1920] and green(v[0]) and red(v[1]) and black(v[2]) and black(v[3]), f"{lang}: a wide video is seen whole on a phone-size page, black above and below", [s, v]); await shot("1-wide")
            r = await pg.evaluate("(() => { const c = document.querySelector('#st-canvas').getBoundingClientRect(), w = document.querySelector('#st-wrap').getBoundingClientRect(); return [c.width / c.height, c.width, c.height - w.height]; })()"); ok(abs(r[0] - 9 / 16) < .004 and r[1] > 290 and abs(r[2]) < 1, f"{lang}: the page is as large as the phone allows and not squeezed", r)
            # 2. words on the black, and the blue lines
            await write(pg, "كلكم ضال إلا من هديته، فاستهدوني أهدكم" if lang == "en" else "Seek guidance from Me, and I will guide you"); m = await pg.evaluate(mid)
            h = await pg.evaluate("""(() => { const q = s => document.querySelector(s).getBoundingClientRect(), hs = ['.sx-del', '.sx-w', '.sx-s'].map(q), f = q('#st-sel'), hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
              const words = { left: f.left + 13, right: f.right - 13, top: f.top + 8, bottom: f.bottom - 8 }; return [hit(hs[0], hs[1]), hit(hs[1], hs[2]), hit(hs[0], hs[2]), hs.some(x => Math.min(x.right, words.right) - Math.max(x.left, words.left) > 3 && hit(x, words))]; })()""")
            ok(h == [False] * 4, f"{lang}: the round handles cover neither the words nor each other", h); await shot("2-handles")
            await touch(pg, ("down", 1, *m), ("move", 1, m[0] + .1, .3), ("move", 1, .515, .165)); g = await pg.evaluate(lines); await shot("3-line"); await touch(pg, ("up", 1, .515, .165)); m2 = await pg.evaluate(mid)
            ok(g[0] == 50 and abs(m2[0] - .5) < .004 and m2[1] < .2, f"{lang}: the words go up on the black, hold to the middle, and the blue line shows it", [g, m2])
            top = await pg.evaluate("(() => { const c = document.querySelector('#st-canvas'), d = c.getContext('2d').getImageData(0, Math.round(c.height * .1), c.width, Math.round(c.height * .15)).data; let n = 0, blue = 0; for (let i = 0; i < d.length; i += 4) { if (d[i] > 200 && d[i + 1] > 200) n++; if (d[i + 2] > 200 && d[i] < 120) blue++; } return [n, blue]; })()")
            ok(top[0] > 1500 and not top[1] and await pg.evaluate(lines) == [None, None], f"{lang}: the words are on the black, and the line is gone and never in the picture", top)
            await touch(pg, ("down", 1, *m2), ("move", 1, m2[0] + .05, .3), ("move", 1, .62, .3)); g = await pg.evaluate(lines); await touch(pg, ("up", 1, .62, .3)); ok(g[0] != 50, f"{lang}: away from the middle nothing holds it there", g)
            await write(pg, "Two"); m = await pg.evaluate(mid); await touch(pg, ("down", 1, *m), ("move", 1, m[0], m[1] - .05), ("move", 1, m[0] - .3, .304)); g = await pg.evaluate(lines); await touch(pg, ("up", 1, m[0] - .3, .304)); ok(g[1] is not None and abs(g[1] - 30) < 1.2, f"{lang}: a second text holds to the first one's line", g)
            # 3. the video: moved, made bigger, filled, whole again; its colour around; another page
            await touch(pg, ("down", 1, .5, .55), ("move", 1, .5, .6), ("move", 1, .5, .7), ("up", 1, .5, .7)); v = await px(pg, (.02, .42), (.02, .65)); ok(black(v[0]) and green(v[1]), f"{lang}: one finger moves the video", v)
            await touch(pg, ("down", 1, .4, .7), ("up", 1, .4, .7), ("down", 1, .4, .65), ("down", 2, .6, .65), ("move", 2, .9, .65), ("move", 1, .1, .65), ("up", 1, .1, .65), ("up", 2, .9, .65)); v = await px(pg, (.02, .65)); ok(not green(v[0]) and not black(v[0]), f"{lang}: two fingers make the video bigger", v)
            await pg.click("#st-mb"); await pg.wait_for_timeout(350); await shot("4-video"); await pg.click("#st-fill"); v = await px(pg, (.5, .02), (.5, .98)); ok(not black(v[0]) and not black(v[1]), f"{lang}: “Fill the page” leaves no black", v)
            await pg.click("#st-fit"); v = await px(pg, (.02, .5), (.98, .5), (.5, .1)); ok(green(v[0]) and red(v[1]) and black(v[2]), f"{lang}: “Show all of it” brings all of it back", v); await pg.evaluate("JundStudio.closeLayer()")
            await pg.click("#st-bg-btn"); await pg.wait_for_timeout(300); await pg.click("#st-bgs [data-bg=gold]"); v = await px(pg, (.02, .5), (.5, .97)); ok(green(v[0]) and v[1][0] > 120 and await pg.evaluate("!!JundStudio.video()"), f"{lang}: a colour goes around the video and does not throw the video away", v); await pg.click("#st-bgs [data-bg=black]"); await pg.evaluate("JundStudio.closeLayer()")
            await pg.click("#st-size [data-k=square]"); v = await px(pg, (.02, .5), (.98, .5), (.5, .05)); ok(green(v[0]) and red(v[1]) and black(v[2]), f"{lang}: on a square page the video is whole too", v); await pg.click("#st-undo"); s = await pg.evaluate("document.querySelector('#st-canvas').height"); ok(s == 1920, f"{lang}: Undo brings the page's shape back", s)
            pi = await pg.evaluate("(() => { const s = getComputedStyle(document.querySelector('#st-play')), f = c => { const [r, g, b] = c.match(/[\\d.]+/g).map(Number); return (r * 299 + g * 587 + b * 114) / 1000; }; return Math.abs(f(s.color) - f(s.backgroundColor)); })()"); ok(pi > 120, f"{lang}: the play button's sign can be seen", pi)
            # 4. removing the video, and Undo
            await pg.click("#st-mb"); await pg.wait_for_timeout(300); await pg.click("#st-rmbg"); await pg.wait_for_timeout(200); ok(await pg.evaluate("!JundStudio.video() && document.querySelector('#st-trim').hidden && !document.querySelector('#st-pick').hidden && document.querySelector('#st-sheet').hidden"), f"{lang}: the video can be removed"); await shot("5-removed")
            await pg.click(".toast .tst-act"); await pg.wait_for_timeout(300); v = await px(pg, (.02, .5)); ok(green(v[0]) and await pg.evaluate("!document.querySelector('#st-trim').hidden"), f"{lang}: Undo brings the video back", v)
            # 5. leaving: keep editing, save as a draft with the video itself, open it again as it was, discard
            await pg.evaluate("(() => { const a = document.querySelector('#st-t0'); a.value = '1'; a.oninput(); })()"); await pg.wait_for_timeout(200); n = await pg.evaluate("document.querySelectorAll('#st-drafts img').length")
            await pg.click("#st-back"); await pg.wait_for_timeout(350); ok(await pg.evaluate("!!document.querySelector('#st-sheet-body #sh-close') && !document.querySelector('#screen-studio').hidden"), f"{lang}: ✕ asks what to do with the work"); await shot("6-leave")
            await pg.click("#st-c-stay"); ok(await pg.evaluate("document.querySelector('#st-sheet').hidden && !!JundStudio.video()"), f"{lang}: “Keep editing” changes nothing")
            await pg.click("#st-back"); await pg.wait_for_timeout(250); await pg.click("#st-c-save"); await pg.wait_for_function("document.querySelector('#screen-studio').hidden", timeout=15000); await pg.evaluate("JN.show('studio')"); await pg.wait_for_timeout(500)
            ok(await pg.evaluate("!JundStudio.video()") and await pg.evaluate("document.querySelectorAll('#st-drafts img').length") == n + 1, f"{lang}: “Save as a draft” keeps it and leaves a clean page")
            await pg.reload(); await pg.wait_for_function("window.JundStudio && window.JundDrawer"); await pg.evaluate("JN.show('studio')"); await pg.wait_for_timeout(500); await pg.click("#st-more"); await pg.wait_for_timeout(500); await pg.click("#st-drafts [data-do]"); await pg.wait_for_function("JundStudio.video()?.readyState >= 2", timeout=15000); await pg.wait_for_timeout(500)
            v = await px(pg, (.02, .5), (.98, .5), (.5, .97)); t = await pg.evaluate("[document.querySelector('#st-t0').value, document.querySelector('#st-canvas').height]"); ok(green(v[0]) and red(v[1]) and black(v[2]) and t == ["1", 1920], f"{lang}: the draft opens after a restart with its video, its page and its chosen part", [v, t])
            await pg.click("#st-back"); await pg.wait_for_timeout(300); ok(await pg.evaluate("document.querySelector('#screen-studio').hidden"), f"{lang}: nothing was changed since the draft, so ✕ just leaves"); await pg.evaluate("JN.show('studio')"); await pg.wait_for_timeout(300)
            await write(pg, "more"); await pg.click("#st-back"); await pg.wait_for_timeout(300); await pg.click("#st-c-no"); await pg.wait_for_timeout(300); await pg.evaluate("JN.show('studio')"); await pg.wait_for_timeout(300); ok(await pg.evaluate("!JundStudio.video() && document.querySelector('#st-undo').disabled && !document.querySelector('#st-hint').hidden"), f"{lang}: “Discard it” leaves a clean page")
            # a photo, and a draft from before this change: its photo filled the page and still does
            await pg.click("#st-size [data-k=story]"); await media(pg, "wide.jpg", "image"); v = await px(pg, (.02, .5), (.98, .5), (.5, .1)); ok(green(v[0]) and red(v[1]) and black(v[2]), f"{lang}: a wide photo is seen whole too", v)
            await pg.evaluate("""async () => { const c = document.createElement('canvas'); c.width = 160; c.height = 90; const x = c.getContext('2d'); x.fillStyle = '#884422'; x.fillRect(0, 0, 160, 90); const img = c.toDataURL('image/png'); const db = await new Promise(r => { const q = indexedDB.open('daftar-studio', 1); q.onsuccess = () => r(q.result); });
              await new Promise(r => { const t = db.transaction('drafts', 'readwrite'); t.objectStore('drafts').put({ id: 'Dold', date: '2099-01-01T00:00:00Z', size: 'story', bgKey: 'navy', img, video: false, layers: [{ id: 'T1', text: 'old', look: 'classic', font: 'modern', color: '#ffffff', size: .075, align: 'center', x: .5, y: .5, wrap: .84, rot: 0 }], thumb: img }); t.oncomplete = r; }); }""")
            await pg.click("#st-more"); await pg.wait_for_timeout(500); await pg.click("#st-drafts [data-do=Dold]"); await pg.wait_for_timeout(500); v = await px(pg, (.5, .03), (.5, .97)); ok(all(x[0] > 100 for x in v), f"{lang}: a draft from before looks as it did", v)
            # 6. the saved video: the whole page, words on the black, no blue; and a second video has its own sound
            if lang == "en":
                await pg.click("#st-more"); await pg.wait_for_timeout(300); await pg.click("#st-new")
                for i, f in enumerate(("wide.webm", "other.webm")):
                    await media(pg, f)
                    if not i:
                        await write(pg, "ABOVE"); m = await pg.evaluate(mid); await touch(pg, ("down", 1, *m), ("move", 1, m[0], m[1] - .1), ("move", 1, .5, .15), ("up", 1, .5, .15))
                    async with pg.expect_download(timeout=60000) as d: await pg.click("#st-export")
                    out = f"{T}/out{i}"; await (await d.value).save_as(out); W, H = map(int, re.search(r", (\d+)x(\d+)", subprocess.run(["ffmpeg", "-i", out], capture_output=True, text=True).stderr).groups())
                    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", "1", "-i", out, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], check=True, capture_output=True).stdout; at = lambda x, y: raw[(y * W + x) * 3:(y * W + x) * 3 + 3]
                    lit = sum(1 for y in range(H // 10, H // 5) for x in range(W) if min(at(x, y)) > 180)
                    ok((W, H) == (720, 1280) and max(at(W // 2, 20)) < 30 and at(8, H // 2)[1] > 150 and at(W - 8, H // 2)[0] > 150 and lit > 400, f"saved video {i + 1}: the whole page, all of the video, the words on the black", [W, H, lit])
                    r = subprocess.run(["ffmpeg", "-i", out, "-af", "volumedetect", "-vn", "-f", "null", "-"], capture_output=True, text=True).stderr; vol = re.search(r"max_volume: (-?[\d.]+|-inf)", r); ok(bool(vol) and vol.group(1) != "-inf" and float(vol.group(1)) > -40, f"saved video {i + 1} has its sound", vol and vol.group(0))
            ok(not errs, f"{lang}: no page errors", errs[:3]); await c.close()
        await b.close()
    print("ALL PASSED" if not bad else f"FAILED: {len(bad)}"); sys.exit(1 if bad else 0)
asyncio.run(main())
