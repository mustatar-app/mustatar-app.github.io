"""Studio's video on iPhone (his words of 30 December: "it's just stopping at 1 second, and it's taking a lot of time … it should
take the video completely"): all of a 20-second video is saved, quicker than playing it, and Share works after the wait.
The test browser is made to behave like Safari: a canvas or a video that is not on the page gives no pictures after the first
second, and the share window opens only for a fresh tap.
  python3 tests/iphone_video_test.py http://localhost:8765/ [folder for pictures]"""
import asyncio, base64, json, os, re, subprocess, sys, tempfile, time
from playwright.async_api import async_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"; PICS = sys.argv[2] if len(sys.argv) > 2 else ""
T = tempfile.mkdtemp(prefix="iph-"); bad = []
def ok(c, name, more=""):
    print(("PASS " if c else "FAIL ") + name + ("" if c else "  — " + json.dumps(more, ensure_ascii=False)[:700]), flush=True); bad.extend([] if c else [name])
def ff(*a): return subprocess.run(["ffmpeg", "-v", "error", "-y", *a], check=True, capture_output=True)
def probe(f):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", f, "-map", "0:v", "-f", "null", "-"], capture_output=True, text=True).stderr
    n = re.findall(r"frame=\s*(\d+)", r); d = re.search(r"Duration: (\d+):(\d+):([\d.]+)", r)
    return dict(frames=int(n[-1]) if n else 0, secs=int(d[1]) * 3600 + int(d[2]) * 60 + float(d[3]) if d else 0, audio="Audio: aac" in r or "Audio: opus" in r, size=(re.search(r"Video:.*?(\d{3,4}x\d{3,4})", r) or [0, ""])[1], err=subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-f", "null", "-"], capture_output=True, text=True).stderr[:300])
def frame(f, t, w=72, h=128):
    return subprocess.run(["ffmpeg", "-v", "error", "-ss", str(t), "-i", f, "-frames:v", "1", "-vf", f"scale={w}:{h}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True).stdout
def at(raw, x, y, w=72, h=128): i = (int(y * h) * w + int(x * w)) * 3; return tuple(raw[i:i + 3])
def tone(f, t):   # which of the two tones is heard at second t
    p = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(t), "-t", "0.2", "-i", f, "-ac", "1", "-ar", "8000", "-f", "s16le", "-"], capture_output=True).stdout
    s = [int.from_bytes(p[i:i + 2], "little", signed=True) for i in range(0, len(p) - 1, 2)]; z = sum(1 for a, b in zip(s, s[1:]) if (a < 0) != (b < 0)); return z / (len(s) / 8000 or 1) / 2
# the colour tells the second: red for the first 10 s, then blue; green at the top of the picture tells which way is up. The tone changes with it
def clip(name, secs, size, fps, *out, turn=0):
    w, h = size; half = secs / 2
    vf = f"color=0xd02020:s={w}x{h}:r={fps},drawbox=0:0:iw:ih:0x2020d0:fill:enable='gte(t,{half})',drawbox=0:0:iw:ih/8:0x10d010:fill,noise=alls=12:allf=t"
    if turn == 90: vf += ",transpose=2"   # stored lying on its side, as a phone does, with "turn it" written in the file
    ff("-f", "lavfi", "-i", vf, "-f", "lavfi", "-i", f"aevalsrc='0.3*sin(2*PI*t*if(lt(t,{half}),440,880))':s=48000", "-t", str(secs), "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", *out, "-c:a", "aac", "-ac", "2", f"{T}/{name}")
clip("tall.mp4", 20, (1080, 1920), 30, "-g", "60", "-bf", "2", "-preset", "veryfast")
clip("raw.mov", 6, (720, 1280), 60, "-g", "90", turn=90); ff("-display_rotation:v:0", "-90", "-i", f"{T}/raw.mov", "-c", "copy", f"{T}/side.mov")
ff("-f", "lavfi", "-i", "color=0xd02020:s=720x1280:r=30,drawbox=0:0:iw:ih:0x2020d0:fill:enable='gte(t,3)',drawbox=0:0:iw:ih/8:0x10d010:fill", "-f", "lavfi", "-i", "sine=f=440", "-t", "6", "-c:v", "libvpx", "-b:v", "1M", "-c:a", "libopus", f"{T}/other.webm")
SAFARI = """(() => {
  const born = new WeakMap(), cap = HTMLCanvasElement.prototype.captureStream, P = CanvasRenderingContext2D.prototype, di = P.drawImage, seen = window.__safari = { share: [], refused: 0, connected: null };
  HTMLCanvasElement.prototype.captureStream = function (f) { const s = cap.call(this, f), t = s.getVideoTracks()[0], from = Date.now(); seen.connected = this.isConnected; const w = setInterval(() => { if (!this.isConnected && Date.now() - from > 1000) { t.enabled = false; clearInterval(w); } }, 50); return s; };
  const cb = HTMLVideoElement.prototype.requestVideoFrameCallback; HTMLVideoElement.prototype.requestVideoFrameCallback = function (f) { return this.isConnected ? cb.call(this, f) : 0; };
  navigator.canShare = d => !!d?.files?.length;
  navigator.share = async d => { if (!navigator.userActivation.isActive) { seen.refused++; throw new DOMException('needs a tap', 'NotAllowedError'); } const f = d.files[0]; seen.last = f; seen.share.push([f.name, f.type, f.size]); };
})()"""
UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        for lang in ("en", "ar"):
            c = await b.new_context(viewport=dict(width=390, height=844), user_agent=UA, is_mobile=True, has_touch=True, service_workers="block", accept_downloads=True, color_scheme="dark", device_scale_factor=2 if PICS else 1)
            await c.add_init_script("for (const [k, v] of Object.entries(%s)) if (localStorage.getItem('jn_' + k) === null) localStorage.setItem('jn_' + k, JSON.stringify(v));" % json.dumps(dict(welcomed=True, opened=True, uiLang=lang, dailyWord=False, iosNudged=1)))
            await c.add_init_script(SAFARI); await c.route(re.compile(r"^https?://(?!localhost|127\.0\.0\.1)"), lambda r: r.abort())
            pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
            await pg.goto(URL); await pg.wait_for_function("window.JundStudio && window.JundLater?.all"); await pg.evaluate("JN.show('studio')"); await pg.wait_for_timeout(500)
            async def pick(f):
                await pg.evaluate("window.__was = JundStudio.video()"); await pg.set_input_files("#st-media", f"{T}/{f}"); await pg.wait_for_function("JundStudio.video() && JundStudio.video() !== window.__was && JundStudio.video().readyState >= 2", timeout=30000); await pg.wait_for_timeout(600)
            async def share(name, limit):
                t0 = time.time(); await pg.click("#st-share"); await pg.wait_for_timeout(250)
                if PICS and name == "tall": await pg.screenshot(path=f"{PICS}/{lang}-making.png")
                await pg.wait_for_selector(".st-ready[open]", timeout=limit * 1000); took = time.time() - t0; await pg.wait_for_timeout(700)
                if PICS: await pg.screenshot(path=f"{PICS}/{lang}-ready-{name}.png")
                await pg.click("#rd-share"); await pg.wait_for_timeout(300); r = await pg.evaluate("[__safari.share.length, __safari.refused, document.querySelector('#rd-st').textContent]")
                data = await pg.evaluate("async () => { const a = new Uint8Array(await __safari.last.arrayBuffer()); let s = ''; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768)); return btoa(s); }")
                f = f"{T}/{lang}-{name}.out"; open(f, "wb").write(base64.b64decode(data)); await pg.click("#rd-x"); return f, took, r
            blue = lambda c: c[2] > 130 and c[0] < 90; red = lambda c: c[0] > 130 and c[2] < 90; green = lambda c: c[1] > 130 and c[0] < 90
            # 1. an ordinary phone video of 20 seconds: whole, quick, shared
            await pick("tall.mp4"); await pg.click("#st-add"); await pg.fill("#st-text", "Seek beneficial knowledge" if lang == "en" else "اطلب العلم النافع"); await pg.click("#st-done")
            f, took, r = await share("tall", 200); i = probe(f); print("    took", round(took, 1), "s;", i)
            ok(abs(i["secs"] - 20) < .2 and i["frames"] > 560 and i["audio"] and not i["err"], f"{lang}: all 20 seconds are in the video, with sound", i)
            ok(r[0] == 1 and r[1] == 0 and "✓" in r[2], f"{lang}: Share opens the phone's share window with the whole video", r)
            a, z = frame(f, 5), frame(f, 19.7); ok(red(at(a, .1, .3)) and blue(at(z, .1, .3)) and green(at(z, .5, .03)), f"{lang}: the picture moves to the very end", [at(a, .1, .3), at(z, .1, .3), at(z, .5, .03)])
            ok(max(max(z[44 * 72 * 3:58 * 72 * 3][0::3]), 0) > 180, f"{lang}: the words are on it to the end")
            ok(abs(tone(f, 5) - 440) < 40 and abs(tone(f, 15) - 880) < 60, f"{lang}: the sound goes with the picture", [tone(f, 5), tone(f, 15)])
            ok(not await pg.evaluate("document.querySelector('.st-rec')") and not await pg.evaluate("document.querySelector('#st-share').disabled"), f"{lang}: Studio is free again afterwards")
            # 2. a part of it
            await pg.evaluate("(() => { const a = document.querySelector('#st-t0'), b = document.querySelector('#st-t1'); a.value = '8'; a.dispatchEvent(new Event('input')); b.value = '13'; b.dispatchEvent(new Event('input')); })()")
            f, took, r = await share("part", 120); i = probe(f); ok(abs(i["secs"] - 5) < .15 and red(at(frame(f, 1.7), .1, .3)) and blue(at(frame(f, 2.4), .1, .3)) and tone(f, 1.6) < 600 < tone(f, 2.4), f"{lang}: only the chosen part, picture and sound together", [i, tone(f, 1.6), tone(f, 2.4)])
            # 3. filmed upright by a phone: stored on its side, 60 pictures a second, a .mov file
            await pick("side.mov"); f, took, r = await share("side", 120); i = probe(f); z = frame(f, 5.5); ok(abs(i["secs"] - 6) < .2 and 150 < i["frames"] < 200 and i["audio"] and green(at(z, .5, .03)) and blue(at(z, .1, .9)), f"{lang}: a video filmed by the phone's camera stands upright and is whole", [i, at(z, .5, .03), at(z, .1, .9)])
            quick = await pg.evaluate("__safari.connected"); ok(quick is None, f"{lang}: phone videos take the quick way", quick)
            # 4. a file the quick way cannot take: recorded, on the page, and still whole
            await pick("other.webm"); f, took, r = await share("other", 120); i = probe(f); z = frame(f, 5.2); ok(await pg.evaluate("__safari.connected") is True and i["frames"] > 90 and i["audio"] and blue(at(z, .1, .5)), f"{lang}: another kind of video is recorded whole too", [i, at(z, .1, .5)])
            ok(r[0] == 4 and r[1] == 0, f"{lang}: and shared", r)
            # 5. the quick way fails in the middle: the other way takes over by itself; and if nothing works he is told, never given a part
            await pg.evaluate("window.__make = JundVideo.make; JundVideo.make = async () => { throw new Error('test'); }; 1"); await pick("side.mov"); f, took, r = await share("after", 120); ok(blue(at(frame(f, 5.2), .1, .9)), f"{lang}: when the quick way fails the other one takes over", probe(f))
            await pg.evaluate("window.__cs = HTMLCanvasElement.prototype.captureStream; HTMLCanvasElement.prototype.captureStream = undefined; 1"); await pg.click("#st-share"); await pg.wait_for_timeout(900); s = await pg.evaluate("[document.querySelector('#st-status').textContent, !!document.querySelector('.st-ready'), document.querySelector('#st-progress').hidden, document.querySelector('#st-share').disabled]")
            ok(s[0].startswith("✗") and s[1:] == [False, True, False], f"{lang}: when nothing works he is told so", s)
            ok(not errs, f"{lang}: no errors", errs); await c.close()
        await b.close()
asyncio.run(main())
print("\n" + (f"{len(bad)} check(s) failed: {bad}" if bad else "All checks passed")); sys.exit(1 if bad else 0)
