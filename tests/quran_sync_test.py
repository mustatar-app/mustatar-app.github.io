"""Quran reading place and bookmarks never jump back or get stuck:
- while the reader draws a surah or the app moves the page itself, the place is not saved (no "verse 1" written);
- bookmarks from another phone merge one by one (newest wins per bookmark), even when this phone has bookmarks;
- an older change from another phone never undoes a newer one here; a newer removal does remove;
- bookmarks from the old single "quran" item are kept once (migration).
Run: python3 tests/quran_sync_test.py [http://localhost:8765/]"""
import sys, asyncio, json
from playwright.async_api import async_playwright

fails = []
def check(ok, what):
    print(("✓ " if ok else "✗ ") + what)
    if not ok: fails.append(what)

async def main():
    url = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"
    old_blob = json.dumps({"saved": 1, "marks": {"4:1": {"b": 1, "t": 1}}, "last": {"s": 18, "a": 10, "t": 5}})
    async with async_playwright() as p:
        b = await p.chromium.launch(); c = await b.new_context(service_workers="block", viewport={"width": 400, "height": 800})
        await c.add_init_script(f"""if (!sessionStorage.getItem('seeded')) {{ sessionStorage.setItem('seeded', '1');
          localStorage.setItem('jn_welcomed','true'); localStorage.setItem('jn_opened','true'); localStorage.setItem('jn_dailyWord','false');
          localStorage.setItem('jn_quranMarks', JSON.stringify({{'2:255': {{b: 1, t: 1000}}}}));
          localStorage.setItem('jn_mstData:quran', {json.dumps(old_blob)});
          localStorage.setItem('jn_quranLast', JSON.stringify({{s: 2, a: 200, t: 100}})); }}""")
        await c.route("**/api.aladhan.com/**", lambda r: r.abort())
        await c.route("**/jund-notes-ai.dawajund.workers.dev/**", lambda r: r.fulfill(status=200, headers={"access-control-allow-origin": "*", "content-type": "application/json"}, body="{}"))
        pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(url); await pg.wait_for_timeout(1500)
        get = lambda k: pg.evaluate(f"JSON.parse(localStorage.getItem('jn_{k}'))")

        # migration: the old item's bookmark is added, this phone's bookmark kept, the newer place kept
        m = await get("quranMarks")
        check("4:1" in m and "2:255" in m, "old bookmarks kept once, this phone's kept too")
        check((await get("quranLast"))["s"] == 2, "the newer reading place is kept (not the older one from the old item)")

        # opening at verse 200 and redrawing must not save "verse 1"
        await pg.evaluate("JundQuran.read(2, 200)"); await pg.wait_for_timeout(2500)
        l = await get("quranLast")
        check(l["s"] == 2 and l["a"] != 1, f"opening a surah at a verse does not save verse 1 (saved {l['a']})")
        await pg.click(".q-modes [data-mode=tr]"); await pg.wait_for_timeout(2500)
        l = await get("quranLast")
        check(l["a"] != 1, f"redrawing in another mode does not save verse 1 (saved {l['a']})")
        # the reader really scrolls: the place is saved
        await pg.evaluate("scrollBy(0, 3000)"); await pg.wait_for_timeout(1800)
        l2 = await get("quranLast")
        check(l2["s"] == 2 and l2["t"] > 100 and l2["a"] > 1, f"scrolling by hand saves the place (verse {l2['a']})")

        # another phone: a new bookmark merges even though this phone has bookmarks
        await pg.evaluate("dispatchEvent(new CustomEvent('mustatar-data', {detail: {name: 'qmark:3:1', value: {k: '3:1', b: 1, t: Date.now()}}}))")
        m = await get("quranMarks")
        check("3:1" in m and "2:255" in m, "a bookmark from another phone is added next to this phone's")
        # an older removal does not undo; a newer removal does
        await pg.evaluate("JundQuran.fromCloud('qmark:2:255', {k: '2:255', del: true, t: 500})")
        check("2:255" in await get("quranMarks"), "an older removal from another phone is ignored")
        await pg.evaluate("JundQuran.fromCloud('qmark:2:255', {k: '2:255', del: true, t: Date.now() + 1000})")
        check("2:255" not in await get("quranMarks"), "a newer removal from another phone removes it")
        # an older place from another phone does not move the reader back
        await pg.evaluate("JundQuran.fromCloud('qlast', {s: 1, a: 1, t: 50})")
        check((await get("quranLast"))["s"] == 2, "an older reading place from another phone is ignored")
        check(not errs, "no page errors " + "; ".join(errs[:2]))
        await b.close()

asyncio.run(main())
print("FAIL " + ", ".join(fails) if fails else "ALL PASSED"); sys.exit(1 if fails else 0)
