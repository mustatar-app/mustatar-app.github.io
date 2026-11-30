# Writing notes: lists continue by themselves, checklist lines split and join like a normal editor, pasted lines
# become items, each line keeps its own direction; spelling & grammar shows every change and can be undone.
import asyncio, sys, json
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/'
fails = []
def check(ok, w): print(("PASS " if ok else "FAIL ") + w); (None if ok else fails.append(w))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        c = await b.new_context(service_workers="block", viewport={"width": 390, "height": 760})
        await c.add_init_script("if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.clear(); localStorage.setItem('jn_uiLang', JSON.stringify('ar')); localStorage.setItem('jn_welcomed','true'); localStorage.setItem('jn_opened','true'); }")
        pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(BASE); await pg.wait_for_timeout(1500)
        await pg.evaluate("JundKeep.edit()"); await pg.wait_for_timeout(500)
        ta = pg.locator('#kp-text')
        await ta.click(); await pg.keyboard.type('مهام اليوم'); await pg.keyboard.press('Enter')
        await pg.keyboard.type('- شراء الكتب'); await pg.keyboard.press('Enter'); await pg.keyboard.type('مراجعة الدرس'); await pg.keyboard.press('Enter'); await pg.keyboard.press('Enter')
        await pg.keyboard.type('1. first'); await pg.keyboard.press('Enter'); await pg.keyboard.type('second')
        v = await ta.input_value()
        check(v == 'مهام اليوم\n- شراء الكتب\n- مراجعة الدرس\n1. first\n2. second', f"lists continue by themselves, and Enter on an empty mark ends the list ({v!r})")
        check(await ta.evaluate("e => getComputedStyle(e).unicodeBidi") == 'plaintext', "each line keeps its own direction (Arabic right, English left)")
        # checklist
        await pg.evaluate("document.querySelector('#kp-ed-add').click()"); await pg.wait_for_timeout(200)
        await pg.click('.kp-menu [data-a="list"]'); await pg.wait_for_timeout(300)
        items = await pg.evaluate("[...document.querySelectorAll('.kp-it')].map(e => e.value)")
        check(items == ['مهام اليوم', 'شراء الكتب', 'مراجعة الدرس', 'first', 'second'], f"turned into a checklist, marks removed ({items})")
        first = pg.locator('.kp-it').nth(3)
        await first.click(); await pg.keyboard.press('End'); await first.evaluate("e => e.setSelectionRange(2, 2)")
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(150)
        items = await pg.evaluate("[...document.querySelectorAll('.kp-it')].map(e => e.value)")
        check(items[3:6] == ['fi', 'rst', 'second'] and await pg.evaluate("document.activeElement.value") == 'rst', f"Enter splits a line at the cursor ({items})")
        await pg.keyboard.press('Home'); await pg.evaluate("document.activeElement.setSelectionRange(0, 0)"); await pg.keyboard.press('Backspace'); await pg.wait_for_timeout(150)
        items = await pg.evaluate("[...document.querySelectorAll('.kp-it')].map(e => e.value)")
        pos = await pg.evaluate("[document.activeElement.value, document.activeElement.selectionStart]")
        check(items[3] == 'first' and len(items) == 5 and pos == ['first', 2], f"Backspace at the start joins the line to the one above, cursor at the join ({items}, {pos})")
        await pg.keyboard.press('ArrowUp'); await pg.wait_for_timeout(100)
        check(await pg.evaluate("document.activeElement.value") == 'مراجعة الدرس', "the arrow keys move between lines")
        await pg.evaluate("""(() => { const el = document.querySelectorAll('.kp-it')[4]; el.focus(); el.setSelectionRange(el.value.length, el.value.length);
            const dt = new DataTransfer(); dt.setData('text', 'a\\nb\\n- c'); el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); })()"""); await pg.wait_for_timeout(200)
        items = await pg.evaluate("[...document.querySelectorAll('.kp-it')].map(e => e.value)")
        check(items[4:] == ['seconda', 'b', 'c'], f"pasting several lines makes several items ({items})")
        # spelling & grammar
        await pg.evaluate("document.querySelector('#kp-ed-add').click()"); await pg.wait_for_timeout(200)
        await pg.click('.kp-menu [data-a="list"]'); await pg.wait_for_timeout(300)
        await pg.evaluate("document.querySelector('#kp-text').value = 'ان شاء الله سوف اذهب الى المدرسه\\nI has a book'; document.querySelector('#kp-text').dispatchEvent(new Event('input'))")
        fixed = json.dumps({"title": "", "text": "إن شاء الله سوف أذهب إلى المدرسة\nI have a book"}, ensure_ascii=False)
        await pg.evaluate("window.__claude = null; JN.callServer = async (o) => { window.__claude = o.claude; return { stop: 'STOP', text: %s }; }; 1" % json.dumps(fixed))
        await pg.click('#kp-ed-fix'); await pg.wait_for_timeout(600)
        view = await pg.inner_text('#kp-fix')
        check('المدرسه' in view and 'المدرسة' in view and await pg.locator('#kp-fix ins').count() >= 4 and await pg.evaluate("window.__claude") is True, "spelling & grammar shows each correction (red → green), using the better model")
        await pg.click('#kp-fix-yes'); await pg.wait_for_timeout(300)
        check(await pg.input_value('#kp-text') == 'إن شاء الله سوف أذهب إلى المدرسة\nI have a book', "corrections applied in one tap")
        await pg.evaluate("document.querySelector('#toast .tst-act').click()"); await pg.wait_for_timeout(300)
        check(await pg.input_value('#kp-text') == 'ان شاء الله سوف اذهب الى المدرسه\nI has a book', "and can be undone")
        check(not errs, f"no page errors {errs[:2]}")
        await b.close()
asyncio.run(main())
raise SystemExit(1 if fails else 0)
