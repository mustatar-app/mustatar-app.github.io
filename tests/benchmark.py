"""only on this branch: the new tests on the live app"""
import subprocess, asyncio, re
subprocess.run("git clone -q --depth 1 https://github.com/mustatar-app/mustatar-app.github.io /tmp/new", shell=True, check=True)
live = "https://mustatar.dawajund.workers.dev/"
for t in ("iphone_video_test", "translate_test"):
    s = open(f"/tmp/new/tests/{t}.py", encoding="utf-8").read(); a = r"^https?://(?!localhost|127\.0\.0\.1)"; assert s.count(a) == 1
    open(f"/tmp/{t}.py", "w", encoding="utf-8").write(s.replace(a, r"^https?://(?!mustatar\.dawajund)"))
    r = subprocess.run(f"python3 /tmp/{t}.py {live}", shell=True, capture_output=True, text=True, timeout=900); print("--- RESULT", t, "rc", r.returncode); print((r.stdout + r.stderr[-1500:])[-7000:], flush=True)
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); c = await b.new_context(service_workers="block", viewport=dict(width=390, height=844)); await c.add_init_script("localStorage.jn_welcomed='true';localStorage.jn_opened='true';localStorage.jn_uiLang='\"en\"';localStorage.jn_dailyWord='false'")
        pg = await c.new_page(); await pg.goto(live); await pg.wait_for_function("window.JundTranslate && JundLater.all"); print("--- RESULT version", re.search(r"jn-app-v\d+", await pg.evaluate("fetch('sw.js',{cache:'reload'}).then(r=>r.text())"))[0])
        await pg.evaluate("JundTranslate.open({ text: 'رايت عينا في القريه' })"); await pg.wait_for_function("!document.querySelector('#tl-go').disabled && document.querySelector('#tl-out').children.length", timeout=120000); print("--- RESULT real AI:", await pg.inner_text("#tl-out")); await b.close()
asyncio.run(main())
