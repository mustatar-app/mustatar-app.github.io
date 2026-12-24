"""One ＋ for everything and one list of work (work.js): the same sheet on every tab; a link, text, file or photos become notes by
themselves, one after another, while the person goes on using the app; the list shows what runs, waits, stopped and is ready; closing
the app loses nothing; the old separate screen is not needed.
Run: python3 -m http.server 8765 in the repo, then: python3 tests/one_plus_test.py http://localhost:8765/"""
import asyncio, io, json, sys, wave
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"
fails = []
def check(ok, msg):
    print(("PASS " if ok else "FAIL ") + msg, flush=True)
    if not ok: fails.append(msg)
TEXT = "Patience is of three kinds, and each has its evidence. " * 12
st = {"slow": 0, "fail": 0, "writes": [], "yt": [], "photos": 0}
notes = lambda t: json.dumps({"title": t, "subtitle": "x", "sections": [{"heading": "Main points", "blocks": [{"t": "list", "title": "Points", "items": ["One", "Two"]}]}], "mnemonics": [], "tasks": [], "mindmap": [], "report": {"inferred": [], "left_out": [], "maybe_wrong": [], "added": []}})
async def srv(r):
    q = r.request; cors = {"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-expose-headers": "x-model, retry-after, x-link-type, x-link-name"}
    ev = lambda t: "data: " + json.dumps({"choices": [{"index": 0, "delta": {"content": t}, "finish_reason": "stop"}]}) + "\n\ndata: [DONE]\n\n"
    sse = {**cors, "content-type": "text/event-stream"}
    try:
        if q.method == "OPTIONS": return await r.fulfill(status=204, headers=cors)
        if "/ytmeta" in q.url: return await r.fulfill(status=200, headers={**cors, "content-type": "application/json"}, body='{"title":"A talk on patience"}')
        if q.method == "GET": return await r.fulfill(status=200, headers={**cors, "content-type": "application/json"}, body='{"ok":true,"app":"mustatar","key":true}')
        if "/link" in q.url: return await r.fulfill(status=200, headers={**cors, "content-type": "application/json"}, body=json.dumps({"kind": "text", "title": "An article", "text": TEXT}))
        if "/youtube" in q.url:
            s = json.loads(q.post_data)["start"]; st["yt"].append(s)
            if st["slow"]: await asyncio.sleep(st["slow"])
            return await r.fulfill(status=200, headers=sse, body=ev(f"words from minute {s // 60} about patience and prayer." + (" [[END]]" if s >= 900 else "")))
        if "/transcribe" in q.url: st["photos"] += 1; return await r.fulfill(status=200, headers=sse, body=ev("The words of the page about patience."))
        body = q.post_data or ""; st["writes"].append(body)
        if st["slow"]: await asyncio.sleep(st["slow"])
        if st["fail"]: st["fail"] -= 1; return await r.fulfill(status=400, headers={**cors, "content-type": "application/json"}, body='{"error":"This text cannot be used.","code":"bad"}')
        await r.fulfill(status=200, headers=sse, body=ev(notes("Kinds of patience")))
    except Exception: pass
def pdf(pages):
    objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [%s] /Count %d >>" % (" ".join(f"{4 + 2 * i} 0 R" for i in range(pages)), pages), "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"]
    for i in range(pages):
        t = "BT /F1 12 Tf 40 780 Td 14 TL " + " ".join(f"(Page {i + 1} line {k} speaks about patience and prayer in detail.) Tj T*" for k in range(9)) + " ET"
        objs += [f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 840] /Resources << /Font << /F1 3 0 R >> >> /Contents {5 + 2 * i} 0 R >>", f"<< /Length {len(t)} >>\nstream\n{t}\nendstream"]
    out = b"%PDF-1.4\n"; pos = []
    for i, o in enumerate(objs): pos.append(len(out)); out += f"{i + 1} 0 obj\n{o}\nendobj\n".encode()
    x = len(out); out += (f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n" + "".join(f"{p:010d} 00000 n \n" for p in pos) + f"trailer << /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{x}\n%%EOF").encode()
    return out
PNG = bytes.fromhex("89504e470d0a1a0a0000000d4948445200000001000000010806000000" "1f15c4890000000d49444154789c6360f8cf500f0003860180" "5a34 7d6b 0000000049454e44ae426082".replace(" ", ""))
JOBS = "JundRecs.all().then(l => l.map(x => ({ id: x.id, name: x.name, kind: x.kind, status: x.status, err: x.err, note: x.noteId || '', files: (x.files || []).length })))"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"])
        async def new(lang="en"):
            c = await b.new_context(viewport={"width": 390, "height": 844}, service_workers="block", has_touch=True, is_mobile=True, permissions=["microphone"])
            await c.add_init_script("if (!sessionStorage.x) { sessionStorage.x = 1; for (const [k, v] of Object.entries({ welcomed: true, opened: true, designV: 2, uiLang: '%s', autoCorrect: false, adult18: true })) localStorage.setItem('jn_' + k, JSON.stringify(v)); }" % lang)
            await c.route("**/api.aladhan.com/**", lambda r: r.abort()); await c.route("**/*.workers.dev/**", srv)
            pg = await c.new_page(); pg.errs = []; pg.on("pageerror", lambda e: pg.errs.append(str(e))); await pg.goto(BASE); await pg.wait_for_timeout(1200); return c, pg
        async def until(pg, js, ms=9000):
            for _ in range(ms // 200):
                try:
                    if await pg.evaluate(js): return True
                except Exception: pass
                await pg.wait_for_timeout(200)
            return False
        done = lambda n: f"JundRecs.all().then(l => l.filter(x => x.status === 'done' && x.noteId).length === {n})"
        for lang in ("en", "ar"):
            c, pg = await new(lang)
            keys = "[...document.querySelectorAll('.px .px-g')].sort((a, b) => getComputedStyle(a).order - getComputedStyle(b).order).map(g => [...g.querySelectorAll('.px-big')].map(x => x.dataset.k).join()).join('|')"
            vis = "getComputedStyle(document.querySelector('#one-plus')).display !== 'none'"
            check(not await pg.evaluate(vis), f"{lang}: Today has its ＋ in the message box, not a second one")
            await pg.click("#as-att"); await pg.wait_for_timeout(300); today = await pg.evaluate(keys); await pg.evaluate("JundNav.closeSheet()"); await pg.wait_for_timeout(300)
            await pg.click('.tabbar [data-nav="library"]'); await pg.wait_for_timeout(300); await pg.click("#one-plus"); await pg.wait_for_timeout(350); nts = await pg.evaluate(keys)
            check(today == "rec,up,scan,link|note,list,voice,task" and nts == "note,list,voice,task|rec,up,scan,link", f"{lang}: the same ＋ on Today and Notes, only the order follows the tab ({today} / {nts})")
            box = await pg.evaluate("[...document.querySelectorAll('.px .px-big')].every(x => { const r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.height >= 60; })"); check(box, f"{lang}: all eight buttons are on the screen, large enough")
            await pg.click('.px [data-k="note"]'); await pg.wait_for_timeout(400); check(await pg.is_visible("#kp-ed"), f"{lang}: Note opens a new note"); await pg.click("#kp-ed-back"); await pg.wait_for_timeout(300)
            await pg.click('.tabbar [data-nav="calendar"]'); await pg.wait_for_timeout(300); await pg.click("#one-plus"); await pg.wait_for_timeout(300); await pg.click('.px [data-k="task"]'); await pg.wait_for_timeout(300)
            check(await pg.is_visible("#ev-title"), f"{lang}: on the calendar, ＋ → Task opens the task"); await pg.evaluate("document.querySelectorAll('dialog[open]').forEach(d => d.close())")
            check(await pg.evaluate("!document.querySelector('#kp-take') && document.querySelector('#ev-add').hidden && !document.querySelector('#screen-library [data-go=new]')"), f"{lang}: the other add buttons on Notes and Plan are gone")
            check(not pg.errs, f"{lang}: no page errors {pg.errs[:1]}"); await c.close()
        # text → notes, while the person goes on
        c, pg = await new(); st["slow"] = 1.5
        await pg.evaluate("JundKeep.open()"); await pg.click("#one-plus"); await pg.wait_for_timeout(300); await pg.click('.px [data-k="link"]'); await pg.wait_for_timeout(300)
        await pg.fill("#wk-in", "too short"); await pg.click("#wk-go"); await pg.wait_for_timeout(200); check("too short" in await pg.inner_text("#wk-err"), "a few words: said plainly, with the way to keep them")
        await pg.fill("#wk-in", TEXT); await pg.click("#wk-go"); await pg.wait_for_timeout(600)
        check(await pg.evaluate("document.body.dataset.screen") == "library" and not await pg.evaluate("!!document.querySelector('#work-panel')"), "after ＋ the person stays where he was")
        vis = await pg.evaluate("(() => { const b = document.querySelector('#toast .tst-act'); return b && getComputedStyle(b).color !== getComputedStyle(document.querySelector('#toast')).backgroundColor; })()"); check(vis, "the message's button can be seen (it had the colour of its background)")
        await pg.evaluate("JN.show('assistant')"); await pg.wait_for_timeout(400); t = await pg.inner_text("#work-line"); check("Patience" in t, f"Today shows one line about it ({t!r})")
        # a second and a third while the first runs: in line
        await pg.evaluate("JundWork.link('https://www.youtube.com/watch?v=abcdefghijk')"); await pg.evaluate("JundWork.link('https://example.org/article')"); await pg.wait_for_timeout(300)
        j = await pg.evaluate(JOBS); check([x["status"] for x in j] == ["waiting", "waiting", "working"], f"one works, two wait ({[(x['kind'], x['status']) for x in j]})")
        await pg.evaluate("document.querySelector('#work-line').click()"); await pg.wait_for_timeout(300); check(await pg.evaluate("document.body.dataset.screen") == "recordings" and "In line" in await pg.inner_text("#screen-recordings"), "the line opens the list")
        st["slow"] = 0; check(await until(pg, done(3), 15000), "all three become notes, one after another"); j = await pg.evaluate(JOBS)
        check(sorted(x["kind"] for x in j) == ["file", "text", "youtube"] and all(not x["files"] for x in j), f"a text, a video and a web page; files are not kept twice ({[(x['name'], x['status']) for x in j]})")
        check(await pg.evaluate("document.body.dataset.screen") == "recordings", "ready notes never push the screen away")
        await pg.click(".rx-open"); await pg.wait_for_timeout(500); check(await pg.evaluate("document.body.dataset.screen") == "result", "Open shows the notes")
        await pg.evaluate("JN.show('assistant')"); await pg.wait_for_timeout(300); check(not await pg.is_visible("#work-line"), "nothing running: no line on Today")
        # minutes, and the person's own wish
        n0 = len(st["writes"]); await pg.evaluate("JundWork.panel({ text: %s })" % json.dumps(TEXT)); await pg.click('[data-w="minutes"]'); await pg.fill("#wk-how", "Only the decisions"); await pg.click("#wk-go")
        check(await until(pg, done(4)), "minutes are written"); w = " ".join(st["writes"][n0:]); check("MEETING" in w and "Only the decisions" in w, "as minutes, with the person's own wish")
        # some pages of a PDF
        n0 = len(st["writes"]); await pg.evaluate("JundNav.openSheet()"); await pg.set_input_files("#px-file", files=[{"name": "book.pdf", "mimeType": "application/pdf", "buffer": pdf(5)}])
        await pg.wait_for_selector("#wk-pages:not([hidden])", timeout=9000); check(await pg.input_value("#wk-to") == "5", "a PDF: its pages are asked for")
        await pg.fill("#wk-from", "2"); await pg.fill("#wk-to", "3"); await pg.click("#wk-go"); check(await until(pg, done(5), 15000), "the pages become notes"); w = " ".join(st["writes"][n0:])
        check("Page 2 line" in w and "Page 3 line" in w and "Page 1 line" not in w and "Page 4 line" not in w, "only the pages asked for")
        # photos together
        await pg.evaluate("JundNav.openSheet()"); await pg.set_input_files("#px-scan", files=[{"name": f"p{i}.png", "mimeType": "image/png", "buffer": PNG} for i in (1, 2)]); await pg.wait_for_timeout(300)
        check("2 photos" in await pg.inner_text("#work-panel"), "photos chosen together are one lesson"); await pg.evaluate("document.querySelector('#work-panel').close()")
        # refused: the reason, and trying again
        st["fail"] = 9; await pg.evaluate("JundWork.panel({ text: %s })" % json.dumps(TEXT)); await pg.click("#wk-go"); ok = await until(pg, "JundRecs.all().then(l => l.some(x => x.status === 'failed' && x.err))", 20000); check(ok, "a failure says so, with its reason")
        st["fail"] = 0; await pg.evaluate("JundRecs.show()"); await pg.wait_for_timeout(300); await pg.click(".rx-head"); await pg.click('.rx [data-act="again"]'); check(await until(pg, done(6), 12000), "Try again finishes it")
        # stop
        st["slow"] = 3; await pg.evaluate("JundWork.panel({ text: %s })" % json.dumps(TEXT)); await pg.click("#wk-go"); await pg.wait_for_timeout(700); await pg.evaluate("JundRecs.show()"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('.rx').classList.contains('open') || document.querySelector('.rx-head').click()"); await pg.wait_for_timeout(200); await pg.click('.rx [data-act="stop"]'); check(await until(pg, "JundRecs.all().then(l => l[0].status === 'stopped')", 5000), "Stop stops it, and it can be carried on")
        await pg.evaluate("JundRecs.all().then(l => JundWork.again(l[0].id))"); await pg.wait_for_timeout(600)
        # the app is closed in the middle: it goes on by itself, and the video is not heard again from the start
        st["slow"] = 0; await until(pg, done(7), 12000); st["yt"].clear(); st["slow"] = 2.5; await pg.evaluate("JundWork.link('https://youtu.be/lmnopqrstuv')"); await pg.wait_for_timeout(3300)
        await pg.reload(); st["slow"] = 0; heard = list(st["yt"]); st["yt"].clear(); check(await until(pg, done(8), 15000), "closed in the middle, opened again: it finishes by itself")
        check(heard[0] == 0 and 0 not in st["yt"], f"from the part it had reached ({heard} then {st['yt']})")
        # no internet: it waits, then goes on
        await c.set_offline(True); await pg.evaluate("JundWork.panel({ text: %s })" % json.dumps(TEXT)); await pg.click("#wk-go"); await pg.wait_for_timeout(500); await pg.evaluate("JN.show('assistant')"); await pg.wait_for_timeout(300)
        check("Waiting for the internet" in await pg.inner_text("#work-line"), "without internet it waits, and says so"); await c.set_offline(False); check(await until(pg, done(9), 12000), "and starts by itself when it is back")
        # the assistant's own notes wait their turn instead of being refused
        st["slow"] = 2; await pg.evaluate("JundWork.panel({ text: %s })" % json.dumps(TEXT)); await pg.click("#wk-go"); await pg.wait_for_timeout(400)
        await pg.evaluate("window.__r = null; JN.makeAttachmentNotes([new File([%s], 'a.txt', { type: 'text/plain' })], () => {}).then(r => window.__r = r[0].lesson ? 'ok' : String(r[0].error), e => window.__r = String(e)); 1" % json.dumps(TEXT)); st["slow"] = 0
        check(await until(pg, "window.__r", 15000) and await pg.evaluate("window.__r") == "ok", f"notes asked for in the chat wait their turn ({await pg.evaluate('window.__r')})")
        # hold = record
        await pg.evaluate("JundKeep.open(); window.__rec = 0; JundFeatures.record = () => { window.__rec++; }; 1"); await pg.wait_for_timeout(500); r = await pg.evaluate("(() => { const b = document.querySelector('#one-plus').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; })()")
        await pg.mouse.move(*r); await pg.mouse.down(); await pg.wait_for_timeout(750); await pg.mouse.up(); await pg.wait_for_timeout(300)
        check(await pg.evaluate("window.__rec") == 1 and not await pg.evaluate("!!document.querySelector('.px.in')"), f"holding the ＋ starts recording, and the sheet stays closed ({await pg.evaluate('[window.__rec, document.body.className, document.body.dataset.screen, getComputedStyle(document.querySelector(\"#one-plus\")).display, [...document.querySelectorAll(\"dialog[open]\")].map(d => d.id).join()]')}, {r})")
        check(not pg.errs, f"no page errors {pg.errs[:2]}"); await c.close(); await b.close()
    print("\nALL PASSED" if not fails else f"\n{len(fails)} FAILED"); sys.exit(1 if fails else 0)
asyncio.run(main())
