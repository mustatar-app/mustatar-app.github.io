"""The app opens at once from the copy on the phone: with no internet, and with internet so weak that nothing answers; a new
version still arrives by itself, whole. Uses its own small server (a copy of the app that can go silent or change version).
Run in the repo: python3 tests/open_fast_test.py"""
import asyncio, functools, http.server, os, re, sys, threading, time
from playwright.async_api import async_playwright
ROOT, PORT = os.getcwd(), 8791
state = {"mode": "ok", "over": {}, "hits": []}
fails = []
def check(ok, msg):
    print(("PASS " if ok else "FAIL ") + msg)
    if not ok: fails.append(msg)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        p = self.path.split("?")[0]; state["hits"].append(p)
        if state["mode"] == "silent":   # the internet is "there" but nothing ever answers
            while state["mode"] == "silent": time.sleep(.2)
            self.close_connection = True; return
        if p in state["over"]:
            b = state["over"][p]; self.send_response(200); self.send_header("content-type", "text/javascript"); self.send_header("content-length", str(len(b))); self.end_headers(); self.wfile.write(b); return
        super().do_GET()
    def end_headers(self):
        self.send_header("cache-control", "max-age=600"); super().end_headers()   # as GitHub Pages does
srv = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), functools.partial(H, directory=ROOT)); srv.daemon_threads = True
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f"http://localhost:{PORT}/"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); c = await b.new_context(viewport={"width": 390, "height": 844}, service_workers="allow")
        await c.add_init_script("for (const [k, v] of Object.entries({ welcomed: true, opened: true })) localStorage.setItem('jn_' + k, JSON.stringify(v));")
        pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(BASE); await pg.evaluate("navigator.serviceWorker.ready.then(() => 1)")
        await pg.wait_for_function("navigator.serviceWorker.controller", timeout=20000); await pg.wait_for_timeout(1500)
        async def opened(url=BASE):
            t = time.time(); await pg.goto(url, wait_until="commit", timeout=15000); await pg.wait_for_selector(".tabbar", timeout=15000); return time.time() - t
        t = await opened(); check(t < 6, f"online: opens from the phone ({t:.1f} s)")
        # weak internet: every answer hangs
        state["mode"] = "silent"; t = await opened(); check(t < 6, f"weak internet, nothing answers: opens all the same ({t:.1f} s)")
        n = await pg.evaluate("[!!window.JundKeep, !!window.JundPray, document.styleSheets.length > 0].join()"); check(n == "true,true,true", "every part of the app is there")
        t = await opened(BASE + "?view=calendar"); check(t < 6, f"a reminder's link opens too ({t:.1f} s)")
        t = await opened(BASE + "index.html"); check(t < 6, f"index.html as well ({t:.1f} s)")
        state["mode"] = "ok"; await pg.wait_for_timeout(500)
        # no internet at all
        await c.set_offline(True); t = await opened(); check(t < 6, f"no internet: opens ({t:.1f} s)"); await c.set_offline(False)
        # translations and the like: the kept copy after 4 seconds of silence
        await pg.goto(BASE); await pg.wait_for_timeout(800); await pg.evaluate("fetch('privacy.html').then(r => r.text())"); await pg.wait_for_timeout(400)
        state["mode"] = "silent"; t = time.time(); ln = await pg.evaluate("fetch('privacy.html').then(r => r.text()).then(x => x.length)"); t = time.time() - t; state["mode"] = "ok"
        check(ln > 100 and t < 8, f"other files: the kept copy when the internet gives no answer ({t:.1f} s)")
        # a new version: it comes by itself, although the browser's own memory still holds the old files
        sw, app = open("sw.js", encoding="utf-8").read(), open("app.js", encoding="utf-8").read()
        state["over"]["/app.js"] = app.replace("const APP_VERSION = '", "window.__NEW = 1; const APP_VERSION = 'new ").encode()
        await opened(); check(not await pg.evaluate("window.__NEW"), "before the new number is out, the phone keeps its whole old set")
        state["over"]["/sw.js"] = re.sub(r"jn-app-v\d+", "jn-app-v99999", sw).encode()
        await opened(); got = False
        for _ in range(40):
            await pg.wait_for_timeout(500)
            try: got = bool(await pg.evaluate("window.__NEW"))
            except Exception: got = False
            if got: break
        check(got, "a new version arrives and opens by itself")
        keys = await pg.evaluate("caches.keys()"); check([k for k in keys if k.startswith("jn-app-")] == ["jn-app-v99999"], f"the old set is cleared away ({keys})")
        check(not errs, f"no page errors {errs[:2]}"); await b.close()
    print("\nALL PASSED" if not fails else f"\n{len(fails)} FAILED"); os._exit(1 if fails else 0)
asyncio.run(main())
