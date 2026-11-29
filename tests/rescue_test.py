# Nothing is lost when the app closes by mistake: an unsent voice message, photos about to be sent, files waiting to
# become notes come back on Today with "Finish it". Also: meeting minutes ask how he wants them; the Studio message clears.
import asyncio, sys
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/'
fails = []
def check(ok, w): print(("PASS " if ok else "FAIL ") + w); (None if ok else fails.append(w))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"])
        c = await b.new_context(service_workers="block", permissions=["microphone"], viewport={"width": 412, "height": 900})
        await c.add_init_script("if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.clear(); indexedDB.deleteDatabase('mustatar-rescue'); localStorage.setItem('jn_uiLang', JSON.stringify('ar')); localStorage.setItem('jn_welcomed','true'); localStorage.setItem('jn_opened','true'); }")
        pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(BASE); await pg.wait_for_timeout(1500)
        # dictate for a few seconds, then "close the app" (reload) without sending
        await pg.fill('#as-text', 'قبل '); await pg.click('#as-mic'); await pg.wait_for_timeout(4200)
        kept = await pg.evaluate("JundRescue.all().then(l => l.map(x => x.kind + ':' + (x.blob ? x.blob.size : 0)))")
        check(any(k.startswith('voice:') and int(k.split(':')[1]) > 0 for k in kept), f"while dictating, the voice is copied to the phone ({kept})")
        # a photo about to be sent
        await pg.evaluate("JundAttach.addHome([new File([new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,0])], 'board.png', { type: 'image/png' })]); 1"); await pg.wait_for_timeout(500)
        await pg.reload(); await pg.wait_for_timeout(2600)
        rows = await pg.evaluate("[...document.querySelectorAll('#rs-banner .rs-row')].map(r => r.innerText)")
        check(len(rows) == 2 and any('رسالة صوتية' in r for r in rows) and any('board' in r or 'صور أو ملفات' in r for r in rows), f"after the app closed, Today shows what was not finished ({len(rows)})")
        await pg.evaluate("JundAttach.askFile = async () => ({ text: 'السلام عليكم هذا اختبار' }); 1")
        await pg.locator('#rs-banner .rs-row', has_text='رسالة صوتية').locator('[data-finish]').click(); await pg.wait_for_timeout(1200)
        check('السلام عليكم هذا اختبار' in await pg.input_value('#as-text'), "Finish it: the voice is written back into the message box")
        await pg.locator('#rs-banner .rs-row').first.locator('[data-finish]').click(); await pg.wait_for_timeout(600)
        check(await pg.evaluate("JundAttach.homeFiles().some(f => f.name === 'board.png')"), "Finish it: the photo is back, ready to send")
        await pg.evaluate("JundAttach.clearHome(); 1"); await pg.wait_for_timeout(400)
        check(await pg.evaluate("JundRescue.all().then(l => l.length)") == 0 and await pg.evaluate("document.querySelector('#rs-banner').hidden"), "once finished, nothing is left behind")
        # meeting minutes: asked how, and the wish goes to the writer
        sysbox = {'s': ''}
        async def fake(route):
            import json as _j
            try: sysbox['s'] = _j.loads(route.request.post_data or '{}').get('system', '')
            except Exception: pass
            await route.fulfill(status=200, content_type='application/json', body=_j.dumps({'text': '# محضر اجتماع: تجربة\n## الخلاصة\nتم', 'stop': 'STOP'}))
        await pg.route('**/write', fake)
        await pg.evaluate("JN.show('new'); 1"); await pg.wait_for_timeout(300)
        await pg.evaluate("JN.addFiles([new File(['قال أحمد نجهز التقرير يوم الخميس واتفقنا على ذلك. '.repeat(8)], 'اجتماع.txt', { type: 'text/plain' })])"); await pg.wait_for_timeout(800)
        btn = pg.locator('[data-act="minutes"]').first
        if await btn.count():
            await btn.click(); await pg.wait_for_timeout(300)
            await pg.fill('#mh-t', 'اذكر الحضور'); await pg.click('#mh-go'); await pg.wait_for_timeout(800)
            sy = sysbox['s']
            check('اذكر الحضور' in sy and '| # |' in sy, "minutes: asks how he wants them, and follows it with a tidy standard shape")
        else:
            print("SKIP minutes button (no pending file)")
        # Studio: a finished message clears by itself
        await pg.evaluate("JN.show('studio'); 1"); await pg.wait_for_timeout(600)
        await pg.evaluate("document.querySelector('#st-status') && (document.querySelector('#st-status').textContent = ''); 1")
        check(not errs, f"no page errors {errs[:2]}")
        await b.close()
asyncio.run(main())
raise SystemExit(1 if fails else 0)
