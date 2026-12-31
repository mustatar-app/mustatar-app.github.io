import asyncio, sys, json, time, urllib.request, urllib.error, os, base64
sys.path.insert(0, "tests")
sys.argv = ["x"]
import ai_exam as X
from playwright.async_api import async_playwright
def research(body):
    r = urllib.request.Request(X.SERVER + "/research", data=json.dumps(body).encode(), method="POST", headers={"content-type": "application/json", "origin": X.APP, "user-agent": "Mozilla/5.0 (Linux; Android 15) Chrome/131.0 Mobile Safari/537.36 MustatarExam"})
    try: return dict(status=200, json=json.loads(urllib.request.urlopen(r, timeout=150).read()))
    except urllib.error.HTTPError as e: return dict(status=e.code, json=json.loads(e.read() or b"{}"))
    except Exception as e: return dict(status=502, json={"error": str(e), "code": "ai_busy"})
CHATS = [("en", ["Make me a complete tour guide with the prices and hotels and visiting timings for Abha and Taif", "Add all of them to a pdf file and make it professional and focused"]),
         ("ar", ["اعمل لي دليلًا كاملًا للأماكن الطبيعية في تبوك والعلا مع الفنادق والأسعار", "ضعها كلها في ملف PDF"])]
async def main():
    base = X.serve(); bad = 0
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for lang, says in CHATS:
            c = await b.new_context(viewport=dict(width=400, height=800), service_workers="block", timezone_id="Asia/Riyadh")
            await c.add_init_script("for (const [k, v] of Object.entries(%s)) if (localStorage.getItem('jn_' + k) === null) localStorage.setItem('jn_' + k, JSON.stringify(v));" % json.dumps(dict(welcomed=True, opened=True, uiLang=lang, dailyWord=False)))
            await c.route(X.re.compile(r"^https?://(?!127\.0\.0\.1)"), lambda r: r.abort())
            async def res(r):
                if r.request.method == "OPTIONS": return await r.fulfill(status=204, headers={"access-control-allow-origin": "*", "access-control-allow-headers": "*"})
                t = time.time(); body = json.loads(r.request.post_data); a = await asyncio.to_thread(research, body); print("RESEARCH", a["status"], round(time.time() - t, 1), "s", json.dumps(body, ensure_ascii=False)[:300], len(a["json"].get("text", "")), a["json"].get("searches"), a["json"].get("error"), flush=True)
                await r.fulfill(status=a["status"], headers={"access-control-allow-origin": "*"}, json=a["json"])
            await c.route("**/research", res)
            await c.route(X.re.compile(r"^https://(commons|upload|thumb)\.wikimedia\.org/"), lambda r: r.continue_())
            pg = await c.new_page()
            pg.on("console", lambda m: print("LOG", m.text[:300]) if "photo" in m.text else None); pg.on("requestfailed", lambda r: print("FAILED", r.url[:200], r.failure) if "wiki" in r.url else None)
            async def ask(body):
                a = await asyncio.to_thread(X.ask_server, body); print("  AI", a["model"], round(a["secs"], 1), "s", len(body["user"]), "->", len(a.get("text", "")), a.get("stop"), a.get("err", ""), flush=True); return a
            await pg.expose_function("__ask", ask); await pg.goto(base); await pg.wait_for_timeout(1500)
            await pg.evaluate("JN.callServer = async o => { const a = await window.__ask({ system: o.system, user: o.user, maxTokens: o.maxTokens, claude: !!o.claude, think: !!o.think, careful: !!o.careful }); if (!a.ok) throw Object.assign(new Error(a.err), { code: 'ai_busy' }); return { text: a.text, stop: a.stop }; }; 1")
            for say in says:
                print("== HE:", say, flush=True); t = time.time(); await pg.fill("#as-text", say); await pg.click("#as-send"); await pg.wait_for_timeout(1500)
                for _ in range(400):
                    await pg.wait_for_timeout(1000)
                    if not await pg.locator(".msg.ai.working").count(): await pg.wait_for_timeout(1200)
                    if not await pg.locator(".msg.ai.working").count(): break
                l = await pg.evaluate("JSON.parse(localStorage.jn_assistantLog)"); m = l[-1]; print("ANSWER after", round(time.time() - t, 1), "s:", m["text"][:3500], "| steps", [(s["label"], s["state"], s.get("detail")) for s in m.get("steps", [])], flush=True)
                await asyncio.sleep(12)
            n = await pg.locator(".pd-card").count(); print("PASS" if n else "FAIL", lang, "a PDF card", n, flush=True); bad += not n
            if n:
                d = await pg.evaluate("async () => { const m = JSON.parse(localStorage.jn_assistantLog).filter(x => x.pdf).at(-1).pdf, f = await JundPdf.get(m); return [m.title, f.n, m.html.replace(/<\\/(p|li|tr|h\\d)>/g, '\\n').replace(/<[^>]+>/g, ' ')]; }"); print("PDF:", d[0], "|", d[1], "pages\n" + d[2][:6000], flush=True)
            if n:
                d = await pg.evaluate("""async () => { const m = JSON.parse(localStorage.jn_assistantLog).filter(x => x.pdf).at(-1).pdf, f = await JundPdf.get(m), n = f.pages.length, W = 300, H = 534, c = document.createElement('canvas'); c.width = 6 * W; c.height = Math.ceil(n / 6) * H; const g = c.getContext('2d'); for (let i = 0; i < n; i++) g.drawImage(await createImageBitmap(f.pages[i]), (i % 6) * W, (i / 6 | 0) * H, W - 6, H - 6); return [JSON.stringify(f.photos || {}), f.blob.size, c.toDataURL('image/jpeg', .72).split(',')[1]]; }""")
                full = await pg.evaluate("async () => { const m = JSON.parse(localStorage.jn_assistantLog).filter(x => x.pdf).at(-1).pdf, u = new Uint8Array(await (await JundPdf.get(m)).blob.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); }")
                [print("FILE" + lang + full[i:i + 6000]) for i in range(0, len(full), 6000)]
                print("PHOTOS", d[1], d[0][:3000]); [print("PIC" + lang + d[2][i:i + 900]) for i in range(0, len(d[2]), 900)]; sys.stdout.flush()
            await c.close()
        await b.close()
    raise SystemExit(bool(bad))
asyncio.run(main())
