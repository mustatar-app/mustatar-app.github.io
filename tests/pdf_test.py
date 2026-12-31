"""The assistant makes a real PDF, and a search never looks like a failure (his two pictures of 31 December): "add all of them to a
pdf" gives a file with pages, links and nothing invented; while the web is searched the line moves and no red mark shows.
python3 -m http.server 8765 in the repo, then: python3 tests/pdf_test.py http://localhost:8765/ [folder for the files]"""
import asyncio, base64, json, os, re, sys, zlib
from urllib.parse import parse_qs, urlparse
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"
OUT = sys.argv[2] if len(sys.argv) > 2 else ""
fails = []
def check(ok, msg):
    print(("PASS " if ok else "FAIL ") + msg, flush=True)
    if not ok: fails.append(msg)
GUIDE = {"en": "Here is the guide to four cities in the south-west.\n\n## Taif\nCool air and rose farms. Best from March to May.\n\n| Place | Open | Price |\n|---|---|---|\n| Al Rudaf Park | 16:00–23:00 | free |\n| Shubra Palace | 08:00–14:00 | SAR 10 |\n\n| Hotel | Price | Rating | Cancelling |\n|---|---|---|---|\n| Awaliv International Hotel | SAR 320 | 8.4 | free |\n\n## Hotels\n- **Awaliv Hotel (Taif):** about SAR 320 a night\n- **Blue Inn (Abha):** about SAR 275 a night (فندق النسيم الأزرق)\n\n" + "\n\n".join(f"## Day {i}\nMorning: the old market and the museum. Afternoon: the mountain road, with a stop at the viewpoint. Evening: dinner in the centre.\n- Bring a jacket\n- Leave before 16:00" for i in range(1, 8)),
         "ar": "هذا دليل أربع مدن في الجنوب الغربي.\n\n## الطائف\nهواء بارد ومزارع الورد. أفضل وقت من مارس إلى مايو.\n\n| المكان | المواعيد | السعر |\n|---|---|---|\n| منتزه الردف | ١٦:٠٠–٢٣:٠٠ | مجاني |\n| قصر شبرا (Shubra Palace) | ٠٨:٠٠–١٤:٠٠ | ١٠ ريال |\n\n| الفندق | السعر | التقييم | الإلغاء |\n|---|---|---|---|\n| فندق عوالف | ٣٢٠ ريالًا | ٨٫٤ | مجاني |\n\n## الفنادق\n- **فندق عوالف (الطائف):** نحو ٣٢٠ ريالًا لليلة\n- **فندق Blue Inn (أبها):** نحو ٢٧٥ ريالًا لليلة\n\n" + "\n\n".join(f"## اليوم {i}\nصباحًا: السوق القديم والمتحف. وبعد الظهر: طريق الجبل، مع وقفة عند المطل. ومساءً: العشاء في وسط المدينة.\n- خذ معطفًا\n- اخرج قبل ١٦:٠٠" for i in "١٢٣٤٥٦٧")}
SRC = [{"title": "Hotels in Taif (official list)", "url": "https://example.org/hotels/taif-hotels-list-6049/"}, {"title": "Visit times", "url": "https://example.org/times?a=1&b=(2)"}]
SAY = {"en": ("Make me a complete tour guide with the prices and hotels", "Add all of them to a pdf file and make it professional and focused", "I am looking up the prices.", "Four cities in the south-west", "Undo"),
       "ar": ("اعمل لي دليل رحلة كاملًا بالأسعار والفنادق", "ضعها كلها في ملف PDF واجعله مرتبًا", "أبحث عن الأسعار.", "أربع مدن في الجنوب الغربي", "تراجع")}
def words(raw):
    """every page's hidden words, read out of the file itself"""
    out = []
    for m in re.finditer(rb"/Length (\d+)[^>]*>>\s*stream\r?\n", raw):
        s = raw[m.end():m.end() + int(m[1])]
        if s[:2] == b"\xff\xd8": continue
        try: s = zlib.decompress(s)
        except zlib.error: pass
        if b" Tr" in s: out.append("".join(bytes.fromhex(h.decode()).decode("utf-16-be", "ignore") for h in re.findall(rb"<([0-9A-Fa-f]+)>\s*Tj", s)))
    return out
last = lambda pg: pg.locator(".msg.ai").last
async def say(pg, t): await pg.fill("#as-text", t); await pg.click("#as-send")
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for lang, theme in (("en", "mustatar-night"), ("ar", "mustatar-day")):
            ask1, ask2, looking, title, _ = SAY[lang]; body = GUIDE[lang]
            c = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, service_workers="block", has_touch=True, is_mobile=True)
            await c.add_init_script("if (!sessionStorage.x) { sessionStorage.x = 1; for (const [k, v] of Object.entries({ welcomed: true, opened: true, designV: 2, uiLang: '%s', theme: '%s' })) localStorage.setItem('jn_' + k, JSON.stringify(v)); }" % (lang, theme))
            pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
            hits = []; gate = asyncio.Event()
            async def research(r):
                hits.append(json.loads(r.request.post_data)); head = {"access-control-allow-origin": "*"}
                if len(hits) == 1: return await r.fulfill(status=502, headers=head, json={"error": "busy", "code": "ai_busy"})
                await gate.wait(); await r.fulfill(headers=head, json={"text": body, "sources": SRC, "searches": 2})
            await c.route("**/research", research); await c.route("**/api.aladhan.com/**", lambda r: r.abort())
            asked = []; cors = {"access-control-allow-origin": "*"}
            async def commons(r):
                q = parse_qs(urlparse(r.request.url).query)["gsrsearch"][0]; asked.append(q)
                name = {"Shubra Palace": "Shubra Palace, Taif", "Al Rudaf Park": "A garden in another town"}.get(q, "Something else")
                await r.fulfill(headers=cors, json={"query": {"pages": {"1": {"index": 1, "title": f"File:{name}.jpg", "imageinfo": [{"mime": "image/jpeg", "width": 3000, "height": 2000, "thumburl": "https://thumb.wikimedia.org/t/" + ("right" if "Shubra" in name else "wrong") + ".jpg", "url": "x", "extmetadata": {"Artist": {"value": "<b>Sami P.</b>"}, "Categories": {"value": "Palaces in Saudi Arabia"}, "LicenseShortName": {"value": "CC BY-SA 4.0"}}}]}}}})
            shots = []
            async def upload(r): shots.append(r.request.url); await r.fulfill(headers=cors, content_type="image/jpeg", body=base64.b64decode(await pg.evaluate("(() => { const c = document.createElement('canvas'); c.width = 960; c.height = 640; const g = c.getContext('2d'); g.fillStyle = '#58806a'; g.fillRect(0, 0, 960, 640); return c.toDataURL('image/jpeg').split(',')[1]; })()")))
            await c.route("https://commons.wikimedia.org/**", commons); await c.route("https://thumb.wikimedia.org/**", upload)
            await pg.goto(BASE); await pg.wait_for_timeout(1500)
            await pg.evaluate("window.__sent = []; JN.callServer = async o => { __sent.push(o); return window.__next(o); }; 1")
            nxt = lambda o: pg.evaluate("o => { window.__next = () => ({ stop: 'STOP', text: JSON.stringify(o) }); }", o)
            # 1. the search: it is seen working, a first stumble is tried again by itself, and nothing says ✗
            await nxt({"reply": looking, "actions": [{"do": "research", "q": "prices of hotels in Taif, Abha, Al Baha and Jizan"}]})
            await say(pg, ask1); await pg.wait_for_timeout(1800); chat = await pg.inner_text("#as-log")
            check("✗" not in chat and await pg.locator(".msg.ai.working .ws-now").count() == 1, f"{lang}: while the web is searched a moving line shows, and no red mark")
            box = await pg.locator(".msg.ai.working").bounding_box(); dock = await pg.locator(".as-input").bounding_box()
            check(box and box["y"] + box["height"] <= dock["y"] + 1, f"{lang}: and it is not hidden behind the writing box")
            if OUT: await pg.screenshot(path=f"{OUT}/search-{lang}.png")
            gate.set(); await pg.wait_for_function("!document.querySelector('.msg.ai.working')"); chat = await last(pg).inner_text()
            check(len(hits) == 2 and hits[-1]["full"] is True and hits[-1]["lang"] == lang, f"{lang}: asked again once, for the whole guide")
            check("https://" not in chat and await last(pg).locator('a[href="https://example.org/hotels/taif-hotels-list-6049/"]').count() == 1, f"{lang}: the sources are names to tap, not long addresses")
            # 2. "add all of them to a pdf": an invented price is refused, then the document is made
            good = f"{body}\n\n## {'Sources' if lang == 'en' else 'المصادر'}\n- [Hotels in Taif](https://example.org/hotels/taif-hotels-list-6049/)\n- [False](https://made-up.example/x)"
            await pg.evaluate("([bad, good, title]) => { let n = 0; window.__next = () => ({ stop: 'STOP', text: JSON.stringify({ title, body: n++ ? good : bad }) }); }", [body + "\n\nTotal: 9471", good, title])
            await pg.evaluate("__sent.length = 0"); await say(pg, ask2); await pg.wait_for_selector(".pd-card", timeout=20000); m = await last(pg).inner_text()
            sent = await pg.evaluate("__sent.map(x => x.user)")
            check(len(sent) == 2 and "9471" in sent[1] and "Taif" in sent[0] or "الطائف" in sent[0], f"{lang}: a number that is not in the chat is sent back")
            check(title in m and not re.search(r"unable|cannot|لا أستطيع", m), f"{lang}: the answer is the file ({m[-90:]!r})")
            if OUT: await pg.wait_for_timeout(400); await pg.screenshot(path=f"{OUT}/card-{lang}.png")
            f = await pg.evaluate("""async () => { const l = JSON.parse(localStorage.getItem('jn_assistantLog')), m = l.at(-1), f = await JundPdf.get(m.pdf); const u = new Uint8Array(await f.blob.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return { n: f.n, saved: m.pdf.n, type: f.blob.type, b: btoa(s), html: m.pdf.html }; }""")
            raw = base64.b64decode(f["b"])
            if OUT: open(f"{OUT}/guide-{lang}.pdf", "wb").write(raw)
            xref = int(re.search(rb"startxref\n(\d+)", raw)[1]); objs = [int(x) for x in re.findall(rb"(\d{10}) 00000 n", raw)]
            check(raw.startswith(b"%PDF-1.5") and raw[xref:xref + 4] == b"xref" and all(re.match(rb"%d 0 obj" % (i + 1), raw[o:o + 12]) for i, o in enumerate(objs)), f"{lang}: a sound PDF file")
            check(f["n"] == f["saved"] and f["n"] >= 2 and raw.count(b"/Type /Page ") == f["n"] and len(raw) < 700_000 * f["n"], f"{lang}: {f['n']} pages, {len(raw) // 1024} KB")
            check(b"/URI (https://example.org/hotels/taif-hotels-list-6049/)" in raw and b"made-up" not in raw and "False" not in f["html"], f"{lang}: its links work, and an invented link is left out")
            # the shape of the file: phone pages, a cover, contents that jump, bookmarks, cards, a real photo with its credit, words to search
            w = words(raw); every = " ".join(w); place = "Shubra" ; town = "Taif" if lang == "en" else "الطائف"
            check(raw.count(b"/MediaBox [0 0 360 640]") >= 1 and b"595" not in b"".join(re.findall(rb"/MediaBox \[[^\]]*\]", raw)), f"{lang}: pages the size of a phone")
            got = await pg.evaluate("[...document.fonts].filter(f => /^Doc /.test(f.family.replace(/['\"]/g, '')) && f.status === 'loaded').length")
            check(got >= (3 if lang == "en" else 6), f"{lang}: titles and text are drawn in the letters made for documents ({got})")
            check(b"/Outlines" in raw and raw.count(b"/Dest") >= 10, f"{lang}: bookmarks, and a contents page that jumps ({raw.count(b'/Dest')})")
            check(len(w) == f["n"] and town in every and place in every, f"{lang}: the words of every page can be searched ({len(w)})")
            check(raw.count(b"google.com/maps/search") == 3, f"{lang}: each place and hotel opens on the map ({raw.count(b'google.com/maps/search')})")
            check(shots and all("right" in u for u in shots) and "CC BY-SA 4.0" in every and "Sami" in every, f"{lang}: only a photo that names the place, with its credit ({shots})")
            check(not any("Awaliv" in q or "عوالف" in q for q in asked), f"{lang}: no photo is guessed for a hotel ({asked})")
            await pg.wait_for_timeout(900); cb, dock = await pg.locator(".pd-card").bounding_box(), await pg.locator(".as-input").bounding_box()
            check(cb["y"] > 0 and cb["y"] + cb["height"] <= dock["y"] + 1, f"{lang}: the file is seen at once, above the writing box ({cb['y']:.0f}+{cb['height']:.0f}, {dock['y']:.0f})")
            pale = await pg.evaluate("h => { const e = document.createElement('div'); e.className = 'pd-col'; e.innerHTML = h; document.body.append(e); const l = [...e.querySelectorAll('*')].filter(x => x.textContent.trim() && getComputedStyle(x).color.match(/\\d+/g).slice(0, 3).reduce((s, v) => s + +v, 0) > 460).map(x => x.tagName); e.remove(); return l; }", f["html"])
            check(not pale, f"{lang}: every word is dark on the white page, whatever the look of the app ({pale[:4]})")
            check(await pg.locator(".pd-col").count() == 0, f"{lang}: nothing is left behind on the page")
            # 3. looking at it, sharing and saving it
            await pg.evaluate("window.__shared = []; Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true }); Object.defineProperty(navigator, 'share', { value: async d => { __shared.push([d.files[0].name, d.files[0].type, d.files[0].size]); }, configurable: true }); 1")
            await pg.click(".pd-card"); await pg.wait_for_selector("#pd-dlg .pd-pages img"); await pg.wait_for_timeout(500)
            check(await pg.locator("#pd-dlg img").count() == f["n"], f"{lang}: a tap shows every page")
            if OUT: await pg.screenshot(path=f"{OUT}/view-{lang}.png")
            await pg.click("#pd-dlg [data-share]"); await pg.wait_for_timeout(200); sh = await pg.evaluate("__shared")
            check(sh and sh[0][0].endswith(".pdf") and sh[0][1] == "application/pdf" and sh[0][2] == len(raw), f"{lang}: Share gives the file itself ({sh})")
            async with pg.expect_download() as dl: await pg.click("#pd-dlg [data-save]")
            check((await dl.value).suggested_filename.endswith(".pdf"), f"{lang}: Save puts it on the phone"); await pg.click("#pd-dlg [data-x]")
            # 4. after closing and opening the app the file is still there
            await pg.wait_for_timeout(300); await pg.reload(); await pg.wait_for_timeout(1800)
            n = await pg.evaluate("(async () => { await JundLater.ready; const l = JSON.parse(localStorage.getItem('jn_chats') || '[]').flatMap(c => c.log || []).concat(JSON.parse(localStorage.getItem('jn_assistantLog') || '[]')).filter(m => m.pdf); return l.length ? (await JundPdf.get(l.at(-1).pdf)).n : 0; })()")
            check(n == f["n"], f"{lang}: the same file is made again after the app was closed")
            check(not errs, f"{lang}: no errors {errs[:2]}"); await c.close()
        # 5. a new text asked for as a PDF; an AI that does not answer; words that only speak about a PDF
        c = await b.new_context(viewport={"width": 390, "height": 844}, service_workers="block"); await c.add_init_script("localStorage.setItem('jn_uiLang','\"en\"'); localStorage.setItem('jn_welcomed','true'); localStorage.setItem('jn_opened','true')")
        pg = await c.new_page(); await pg.goto(BASE); await pg.wait_for_timeout(1500)
        await pg.evaluate("o => { window.__n = 0; JN.callServer = async () => ({ stop: 'STOP', text: JSON.stringify(window.__n++ ? o : { reply: \"I'm unable to create a PDF file for you.\", actions: [] }) }); }", {"reply": "# Revision week\n\nRead one chapter every day and write three questions about it. On Thursday go back to the hard pages, and on Friday explain the whole book aloud to a friend. Sleep early before the exam.", "actions": []})
        await say(pg, "Write me a revision plan as a PDF"); await pg.wait_for_selector(".pd-card", timeout=15000); m = await last(pg).inner_text()
        check("Revision week" in m and "unable" not in m, "a new text is written and becomes a PDF; an AI that says it cannot is asked again")
        await pg.evaluate("JN.callServer = async () => { throw Object.assign(new Error('x'), { code: 'ai_busy' }); }; 1")
        await say(pg, "put it in a pdf"); await pg.wait_for_function("document.querySelectorAll('.pd-card').length === 2", timeout=15000)
        check("as they stand above" in await last(pg).inner_text(), "with no AI at all he still gets the file, with the answers as they are, and is told so")
        # 6. prices out of the AI's memory never reach him: the web is asked instead
        await pg.evaluate("JundLater.ready.then(() => { window.__q = []; JN.serverFetch = async (p, i) => { __q.push([p, JSON.parse(i?.body || '{}').q]); return new Response(JSON.stringify({ text: 'Real: SAR 415 a night', sources: [] }), { status: 200 }); }; JN.callServer = async () => ({ stop: 'STOP', text: JSON.stringify({ reply: '**Abha Palace** ~650 SAR/night, open 09:00', actions: [] }) }); })")
        await say(pg, "Which hotels in Abha are good, with prices?"); await pg.wait_for_function("document.querySelector('#as-log').innerText.includes('SAR 415')", timeout=10000)
        t = await pg.inner_text("#as-log"); check("650" not in t and "not from memory" in t, "invented prices are thrown away and looked up")
        r = await pg.evaluate("[JundBrain.madeUpPrices('It was 415 SAR', 'what was the hotel price?', 'SAR 415 a night'), JundBrain.madeUpPrices('Each pays 125 SAR', 'split 500 SAR between 4', '500 4'), JundBrain.madeUpPrices('نحو ٦٥٠ ريالًا', 'كم سعر الفندق', '')]")
        check(r == [False, False, True], f"a price that stands in the chat, or a sum, is left alone ({r})")
        # 7. straight from the web into a PDF, and a search that says it cannot make one
        await pg.evaluate("JN.serverFetch = async (p, i) => { __q.push(JSON.parse(i?.body || '{}').context || ''); return new Response(JSON.stringify({ text: 'لا أستطيع إنشاء ملف PDF هنا، لكن انسخ الجدول. الأسعار تقريبية.\\n\\n1. فندق النسيم: ٣١١ ريالًا لليلة، وفيه موقف وإفطار وهو قريب من وسط المدينة.\\n2. فندق الجبل: ٢٩٢ ريالًا لليلة، وهو هادئ وبعيد عن الزحام.', sources: [] }), { status: 200 }); }; JN.callServer = async () => ({ stop: 'STOP', text: JSON.stringify({ reply: 'أبحث لك', actions: [{ do: 'research', q: 'أسعار فنادق أبها' }] }) }); 1")
        await say(pg, "أعطني أسعار فنادق أبها لليلتين في ملف PDF"); await pg.wait_for_function("document.querySelectorAll('.pd-card').length === 3", timeout=15000); t = await last(pg).inner_text()
        check("لا أستطيع" not in t and "الأسعار تقريبية" in t and "٣١١" in t and "أسعار فنادق أبها لليلتين" in await pg.locator(".pd-card").last.inner_text() and "puts your answer in a PDF" in await pg.evaluate("__q.at(-1)"), f"from the web into a PDF, with its own name ({t[:80]!r})")
        # "I don't have the current information" is no answer: the web is asked
        r = await pg.evaluate("[JundBrain.gaveUp('I’m sorry, I don’t have the current information on prices, hotels, and visiting timings for Abha.', 'Make me a complete tour guide with the prices and hotels'), JundBrain.gaveUp('عذرًا، ليس لدي معلومات حالية عن الأسعار.', 'كم سعر فندق في أبها'), JundBrain.gaveUp('You have no tasks today.', 'what do I have today'), JundBrain.gaveUp('Water boils at 100 degrees.', 'explain boiling')]")
        check(r == [True, True, False, False], f"an AI that gives up on prices or a guide sends the question to the web ({r})")
        # the same name in another country (a real one: there is a «جبل الفيل» in Chad) is never shown
        async def two(r): await r.fulfill(headers={"access-control-allow-origin": "*"}, json={"query": {"pages": {str(i): {"index": i, "title": f"File:{t}.jpg", "imageinfo": [{"mime": "image/jpeg", "width": 2000, "height": 1300, "thumburl": f"https://upload.wikimedia.org/{i}.jpg", "url": "x", "extmetadata": {"Artist": {"value": "A"}, "LicenseShortName": {"value": "CC0"}, "Categories": {"value": cat}}}]} for i, t, cat in ((1, "جبل الفيل بتشاد", "Mountains of Chad"), (2, "جبل الفيل", "Rock formations"), (3, "Elephant rock, Al-'Ula", "Tourism in Saudi Arabia"))}}})
        await c.route("https://commons.wikimedia.org/**", two); got = []
        async def pic(r): got.append(r.request.url[-5:]); await r.abort()
        await c.route("https://upload.wikimedia.org/**", pic)
        guide = lambda name: '<div class="md"><h4 class="md-h">العلا</h4><div class="md-tw"><table><thead><tr><th>المكان</th><th>Price</th></tr></thead><tbody><tr><td>%s</td><td>٩٥ ريالًا</td></tr></tbody></table></div><p>في السعودية <a href="https://example.org/">مصدر</a></p></div>' % name
        await pg.evaluate("h => JundPdf.make({ title: 'دليل', lang: 'ar', html: h })", guide("جبل الفيل")); a = list(got); got.clear()
        await pg.evaluate("h => JundPdf.make({ title: 'دليل', lang: 'ar', html: h })", guide("صخرة الفيل (Elephant Rock AlUla)"))
        check(a == [] and got == ["3.jpg"], f"a photo from another country, or one that does not say where it is, is left out ({a}, {got})")
        # 8. his own notes: a "Place" column in minutes is no guide and is sent nowhere; A4 when he wants to print
        gone = []; await c.route("https://commons.wikimedia.org/**", lambda r: (gone.append(1), r.abort())[1])
        r = await pg.evaluate("""async () => { const t = (h, r) => '<div class="md"><div class="md-tw"><table><thead><tr>' + h.map(x => `<th>${x}</th>`).join('') + '</tr></thead><tbody><tr>' + r.map(x => `<td>${x}</td>`).join('') + '</tr></tbody></table></div></div>';
          const see = async o => { const f = await JundPdf.make({ title: 'x', lang: 'en', ...o }); return new TextDecoder('latin1').decode(await f.blob.arrayBuffer()); };
          const a = await see({ html: t(['Date', 'Subject', 'Who', 'Place'], ['3 May', 'Budget', 'Sami', 'Room 4']) }), b = await see({ html: t(['Place', 'Why'], ['Shubra Palace', 'old']) }), c = await see({ size: 'a4', html: '<div class="md"><p>hello</p></div>' });
          return [a.includes('google.com/maps'), b.includes('google.com/maps'), /MediaBox \\[0 0 59/.test(c)]; }""")
        check(r == [False, True, True] and not gone, f"minutes stay minutes, private names are not looked up, and A4 is there for printing ({r}, {len(gone)})")
        yes = ["Add all of them to a pdf file and make it professional and focused", "make a pdf", "turn this chat into a PDF", "حوّلها إلى PDF", "أبغى ملف بي دي اف", "send me that as pdf"]
        no = ["summarize this pdf", "How do I open a PDF?", "read the pdf I attached", "لخص هذا ملف PDF", "what do I have today", "don't make a pdf"]
        r = await pg.evaluate("([a, b]) => [a.filter(x => !JundBrain.pdf(x)), b.filter(x => JundBrain.pdf(x))]", [yes, no]); check(r == [[], []], f"it knows when a PDF is wanted ({r})")
        r = await pg.evaluate("[JundBrain.earlier('حوّلها إلى ملف PDF مرتب من فضلك'), JundBrain.earlier('أعطني أسعار فنادق أبها لليلتين في ملف')]"); check(r == [True, False], f"the city Abha is not the word \"them\" ({r})")
        await b.close()
    print("ALL PASSED" if not fails else f"{len(fails)} FAILED: {fails}"); sys.exit(bool(fails))
asyncio.run(main())
