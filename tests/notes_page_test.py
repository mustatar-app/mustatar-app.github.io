"""The Notes page (22 December): one search, four tabs, and "All" where everything stands by date; recordings under the same
head; a subject of the ☰ menu opens its lessons; the letters of the app are its own and come without internet.
Run: python3 -m http.server 8765 in the repo, then: python3 tests/notes_page_test.py http://localhost:8765/"""
import asyncio, datetime, json, re, sys
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"
fails = []
def check(ok, msg):
    print(("PASS " if ok else "FAIL ") + msg)
    if not ok: fails.append(msg)
def lesson(i, title, sub, sid, date, **x): return dict(id=i, title=title, date=date, unit=title, lang="ar", transcript="", subject=dict(id=sid, name=sub), notes=dict(title=title, subtitle=f"about {title}", sections=[]), **x)
LESSONS = [lesson("L1", "التحذير من الشرك وأنواعه", "التوحيد", "tawhid", "2026-12-22T06:00:00Z", color="coral", bg="desert"), lesson("L2", "The hadith of Jibril", "General", "general", "2026-12-21T06:00:00Z"),
           lesson("L3", "تفسير آيات اللعان", "التفسير", "tafsir", "2026-11-09T06:00:00Z"), lesson("L4", "درس الصبر", "التوحيد", "tawhid", "2025-05-02T06:00:00Z")]
KEEP = [dict(id="K1", title="Buy for the house", text="", items=[dict(t="Rice", done=False), dict(t="Soap", done=True)], color="mint", labels=["home"], updated=1766380000000 + 31536000000, created=1), dict(id="K2", title="", text="فكرة لدرس الجمعة عن الصبر", labels=[], pinned=True, updated=1700000000000, created=1),
        dict(id="K3", title="Old and archived", text="x", archived=True, labels=[], updated=1, created=1), dict(id="K4", title="In the bin", text="x", trashed=1766380000000 + 31536000000, labels=[], updated=1, created=1)]
RECS = [dict(id="T1", name="Recording 20 Dec 12:14", created=1797757200000, kind="audio", status="stopped", text="", err=""), dict(id="T2", name="Already notes", created=1797757200000, kind="audio", status="done", text="words", noteId="L2", noted=1)]
SEED = """async d => { for (const l of d.lessons) await __jn.idb.put(l);
  const put = (name, v, stores, st, list) => new Promise((ok, no) => { const q = indexedDB.open(name, v); q.onupgradeneeded = () => stores.forEach(s => q.result.objectStoreNames.contains(s) || q.result.createObjectStore(s, { keyPath: 'id' })); q.onsuccess = () => { const t = q.result.transaction(st, 'readwrite'); list.forEach(x => t.objectStore(st).put(x)); t.oncomplete = () => { q.result.close(); ok(); }; t.onerror = no; }; });
  await put('mustatar-tx', 1, ['items'], 'items', d.recs); await put('mustatar-keep', 2, ['notes', 'images'], 'notes', d.keep); }"""
ALL = """[...document.querySelectorAll('#nt-all .nt-h, #nt-all .nt-row')].map(e => e.matches('.nt-h') ? '# ' + e.textContent : e.dataset.k + ':' + e.dataset.id)"""

async def open_app(b, lang, w=360, **store):
    c = await b.new_context(viewport={"width": w, "height": 740}, service_workers="block", timezone_id="Asia/Riyadh", color_scheme="dark")
    st = {"welcomed": True, "opened": True, "uiLang": lang, **store}
    await c.add_init_script("for (const [k, v] of Object.entries(%s)) if (localStorage.getItem('jn_' + k) === null) localStorage.setItem('jn_' + k, JSON.stringify(v));" % json.dumps(st))
    c.asked = []
    async def out(r): c.asked.append(r.request.url); await r.abort()
    await c.route(re.compile(r"aladhan|googleapis|gstatic|workers\.dev|quranenc|github"), out)
    pg = await c.new_page(); pg.errs = []; pg.on("pageerror", lambda e: pg.errs.append(str(e)))
    await pg.clock.install(time=datetime.datetime.fromisoformat("2026-12-22T13:00:00+03:00"))
    await pg.goto(BASE); await pg.clock.run_for(2000); await pg.wait_for_timeout(400)
    await pg.evaluate(SEED, dict(lessons=LESSONS, keep=KEEP, recs=RECS)); await pg.reload(); await pg.clock.run_for(2000); await pg.wait_for_timeout(500)
    return c, pg
async def settle(pg): await pg.clock.run_for(700); await pg.wait_for_timeout(300)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for lang in ("en", "ar"):
            en = lang == "en"; c, pg = await open_app(b, lang)
            await pg.click('.tabbar [data-nav="library"]'); await settle(pg)
            r = await pg.evaluate(ALL)
            want = [("# Pinned", "# مثبّتة"), "note:K2", ("# Today", "# اليوم"), "lesson:L1", "list:K1", ("# Yesterday", "# أمس"), "lesson:L2", ("# Last 7 days", "# آخر ٧ أيام"), "rec:T1", ("# November", "# نوفمبر"), "lesson:L3", ("# May 2025", "# مايو ٢٠٢٥"), "lesson:L4"]
            want = [x if isinstance(x, str) else x[0 if en else 1] for x in want]
            check(sorted(r) == sorted(want) and [x for x in r if x[0] == "#"] == [x for x in want if x[0] == "#"], f"{lang}: All holds notes, lessons and the unfinished recording once, by date; nothing archived or deleted ({r})")
            edge = await pg.evaluate("""s => { const v = [...document.querySelectorAll('.nt-tx > b')].map(x => { const r = document.createRange(); r.selectNodeContents(x); return Math.round(r.getBoundingClientRect()[s]); }); return Math.max(...v) - Math.min(...v); }""", "left" if en else "right")
            check(edge <= 5, f"{lang}: every title begins at the same edge ({edge}px)")
            check(await pg.evaluate("document.documentElement.scrollWidth <= innerWidth") and await pg.evaluate("(() => { const s = document.querySelector('#lib-seg'); return s.scrollWidth <= s.clientWidth + 1; })()"), f"{lang}: the four tabs fit on a small phone")
            # one search for all of it
            await pg.fill("#lib-search", "الصبر"); await settle(pg); r = [x for x in await pg.evaluate(ALL) if x[0] != "#"]; check(sorted(r) == ["lesson:L4", "note:K2"], f"{lang}: one search looks through notes and lessons ({r})")
            await pg.click('#lib-seg [data-seg="keep"]'); await settle(pg); n = await pg.locator("#kp-grid .kp-card").count(); check(n == 1, f"{lang}: the same words are searched in My notes ({n})")
            await pg.click('#lib-seg [data-seg="files"]'); await settle(pg); n = await pg.locator("#library-list .lb-card").count(); check(n == 1, f"{lang}: and in Lessons ({n})")
            await pg.click('#lib-seg [data-seg="recs"]'); await settle(pg); check(await pg.locator(".rx").count() == 0, f"{lang}: and in Recordings"); await pg.fill("#lib-search", ""); await settle(pg)
            # recordings: the same head, the same tab lit
            s = await pg.evaluate("({ screen: document.body.dataset.screen, tab: document.querySelector('#lib-seg [aria-selected=true]').dataset.seg, nav: document.querySelector('.tabbar .on').dataset.nav, menu: !!document.querySelector('#dr-open').offsetParent, plus: !!document.querySelector('#one-plus').getClientRects().length, heads: document.querySelectorAll('#nt-head').length, n: document.querySelectorAll('.rx').length })")
            check(s == {"screen": "recordings", "tab": "recs", "nav": "library", "menu": True, "plus": True, "heads": 1, "n": 2}, f"{lang}: Recordings is a tab of Notes, with ☰ and ＋ ({s})")
            await pg.click('#lib-seg [data-seg="all"]'); await settle(pg); check(await pg.is_visible("#nt-all") and await pg.evaluate("document.body.dataset.screen") == "library", f"{lang}: and back to All")
            # each row opens its own thing
            await pg.click('.nt-row[data-id="L1"]'); await settle(pg); check(await pg.evaluate("document.body.dataset.screen") == "result", f"{lang}: a lesson opens"); await pg.evaluate("JN.show('library')"); await settle(pg)
            await pg.click('.nt-row[data-id="T1"]'); await settle(pg); check(await pg.locator(".rx.open").count() == 1, f"{lang}: a recording opens in Recordings"); await pg.evaluate("JN.show('library')"); await settle(pg)
            await pg.click('.nt-row[data-id="K1"]'); await settle(pg); check(await pg.locator(".kp-ed[open]").count() == 1, f"{lang}: a note opens"); await pg.click("#kp-ed-back"); await settle(pg)
            # a subject in the menu opens its lessons, chosen at the top; the search box stays free
            await pg.evaluate("JundDrawer.open()"); await settle(pg); await pg.click('#dr-projects [data-p="التوحيد"]'); await settle(pg)
            s = await pg.evaluate("({ tab: document.querySelector('#lib-seg [aria-selected=true]').dataset.seg, n: document.querySelectorAll('.lb-card').length, q: document.querySelector('#lib-search').value })"); check(s == {"tab": "files", "n": 2, "q": ""}, f"{lang}: a subject of the menu opens its lessons ({s})")
            # the letters
            f = await pg.evaluate("""async () => { await document.fonts.ready; const u = x => getComputedStyle(document.querySelector(x)).fontFamily; await Promise.all([document.fonts.load('400 16px Inter', 'Notes'), document.fonts.load('400 16px Vazirmatn', 'ملاحظات')]);
                return { ui: u('body'), head: u('.screen-title'), ok: [...document.fonts].filter(f => /Inter|Vazirmatn/.test(f.family) && f.status === 'loaded').map(f => f.family.replace(/"/g, '')) }; }""")
            check(f["ui"].startswith("Inter") and "Vazirmatn" in f["ui"] and f["head"].startswith("Inter") and {"Inter", "Vazirmatn"} <= set(f["ok"]), f"{lang}: the letters are Inter and Vazirmatn, from the app itself ({f})")
            check(not [u for u in c.asked if "Inter" in u or "Vazirmatn" in u or "Plex" in u], f"{lang}: they are not asked from the internet")
            tiny = await pg.evaluate("""() => { const out = []; for (const s of ['assistant', 'library', 'calendar', 'me', 'recordings']) { JN.show(s); for (const e of document.querySelectorAll('#screen-' + s + ' *, .tabbar *')) { if (!e.offsetParent || ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue; const z = parseFloat(getComputedStyle(e).fontSize); if (z < 11.4) out.push(s + ' ' + e.tagName + '.' + e.className + ' ' + z); } } return out.slice(0, 6); }""")
            check(not tiny, f"{lang}: no words too small to read ({tiny})")
            check(not pg.errs, f"{lang}: no page errors {pg.errs[:2]}"); await c.close()
        # who had the old letters moves once; who chose another keeps it
        c, pg = await open_app(b, "en", uiFont="plex"); check(await pg.evaluate("JN.store.get('uiFont')") == "main", "the old letters change to the new ones once"); await pg.evaluate("JN.store.set('uiFont', 'plex')"); await pg.reload(); await pg.clock.run_for(1500); check(await pg.evaluate("JN.store.get('uiFont')") == "plex", "and can be chosen again"); await c.close()
        c, pg = await open_app(b, "en", uiFont="cairo"); check(await pg.evaluate("JN.store.get('uiFont')") == "cairo", "a font the person chose himself stays"); await c.close()
        # the app opens in its own colours: the theme is known before anything is drawn, and the opening screen follows it
        for scheme, theme, want in (("dark", None, "navy"), ("light", None, "light"), ("light", "mustatar-night", "navy"), ("dark", "nature", "light")):
            c = await b.new_context(viewport={"width": 360, "height": 740}, service_workers="block", color_scheme=scheme); await c.route(re.compile(r"/app\.js|googleapis"), lambda r: r.abort())
            if theme: await c.add_init_script(f"localStorage.setItem('jn_theme', '\"{theme}\"')")
            pg = await c.new_page(); await pg.goto(BASE + "?intro=1"); await pg.wait_for_timeout(500)
            r = await pg.evaluate("(() => { const s = getComputedStyle(document.querySelector('#intro')); return [document.documentElement.dataset.theme, s.color, s.backgroundImage.includes('rgb(11, 16, 32)'), !!document.querySelector('#intro .in-land')]; })()")
            check(r == [want, "rgb(244, 242, 236)" if want == "navy" else "rgb(20, 27, 51)", want == "navy", True], f"the phone {scheme}, theme {theme or 'Mustatar'}: opens {'as night' if want == 'navy' else 'as day'} from the first moment ({r})"); await c.close()
        # nothing yet
        c = await b.new_context(viewport={"width": 360, "height": 740}, service_workers="block"); await c.add_init_script("localStorage.setItem('jn_welcomed','true');localStorage.setItem('jn_opened','true');localStorage.setItem('jn_uiLang','\"en\"')"); await c.route(re.compile(r"aladhan|googleapis|workers\.dev"), lambda r: r.abort())
        pg = await c.new_page(); await pg.goto(BASE); await pg.wait_for_timeout(1000); await pg.click('.tabbar [data-nav="library"]'); await pg.wait_for_timeout(500); t = await pg.inner_text("#nt-all"); check("Everything you write, record or add" in t and "Bring notes" in t, f"an empty page says what comes here ({t[:60]!r})")
        await b.close()
    print("\nALL PASSED" if not fails else f"\n{len(fails)} FAILED"); sys.exit(1 if fails else 0)
asyncio.run(main())
