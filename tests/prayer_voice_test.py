"""Prayer times can be said aloud: «باقي على أذان العصر عشر دقائق» before each prayer, if chosen.
- the setting is under Prayer times; turning it on says a sample at once;
- the reminders sent to the phone carry the sentence (the Android app says it even when closed);
- in a browser with the app open, it is said at the time.
Run: python3 tests/prayer_voice_test.py [http://localhost:8765/]"""
import asyncio, sys
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"
fails = []
def check(ok, msg):
    print(("PASS " if ok else "FAIL ") + msg, flush=True)
    if not ok: fails.append(msg)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for lang, want in (("ar", "باقي على أذان العصر عشر دقائق"), ("en", "10 minutes until the Asr adhan")):
            c = await b.new_context(service_workers="block")
            await c.add_init_script(f"localStorage.setItem('jn_uiLang', JSON.stringify('{lang}')); localStorage.setItem('jn_welcomed','true'); localStorage.setItem('jn_opened','true');"
                                    "window.__said = []; window.SpeechSynthesisUtterance = function (t) { this.text = t; }; Object.defineProperty(window, 'speechSynthesis', { value: { speak: u => window.__said.push(u.text), cancel: () => {} } });")
            await c.route("**/api.aladhan.com/**", lambda r: r.abort())
            pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
            await pg.goto(BASE); await pg.wait_for_timeout(1500)
            check(await pg.evaluate("JundPhone.spoken('Asr', 10)") == want, f"[{lang}] the sentence: {want}")
            # times a few minutes from now, so the notice before Asr is due soon
            await pg.evaluate("""(() => { const d = new Date(Date.now() + 11 * 60e3 + 2e3); const hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
                JundFeatures.timesFor = () => ({ Fajr: '00:01', Sunrise: '00:02', Dhuhr: '00:03', Asr: hm, Maghrib: '23:58', Isha: '23:59' }); })()""")
            await pg.evaluate("localStorage.setItem('jn_prayerAlert', JSON.stringify({ before: 10, at: 'vibrate', voice: true }))")
            items = await pg.evaluate("JundPhone.prayerAlarms().filter(x => x.id.startsWith('prb-') && x.say)")
            check(len(items) >= 1 and items[0]["say"].startswith(want.split(" ")[0]) and items[0]["lang"] == lang, f"[{lang}] the reminders for the phone carry the sentence ({len(items)})")
            await pg.evaluate("localStorage.setItem('jn_prayerAlert', JSON.stringify({ before: 10, at: 'vibrate', voice: false }))")
            check(await pg.evaluate("JundPhone.prayerAlarms().filter(x => x.say).length") == 0, f"[{lang}] off: nothing is said")
            # the setting under Prayer times: turning it on says a sample at once
            await pg.evaluate("JN.show('settings')"); await pg.wait_for_timeout(1200)
            has = await pg.locator("#pr-voice").count()
            check(has == 1, f"[{lang}] the setting is under Prayer times")
            if has:
                await pg.evaluate("document.querySelector('#pr-voice').click()"); await pg.wait_for_timeout(300)
                said = await pg.evaluate("window.__said")
                check(len(said) == 1 and said[0] == want, f"[{lang}] turning it on says a sample ({said})")
                check(await pg.evaluate("JSON.parse(localStorage.getItem('jn_prayerAlert')).voice") is True, f"[{lang}] and remembers it")
            check(not errs, f"[{lang}] no page errors {errs[:2]}")
            await c.close()
        await b.close()
    print(f"\n{'ALL PASSED' if not fails else str(len(fails)) + ' FAILED'}")
    sys.exit(1 if fails else 0)
asyncio.run(main())
