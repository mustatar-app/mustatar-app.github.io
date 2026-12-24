# "Alert me from Mustatar too": the phone calendar's events alert from Mustatar at their own times, only when asked for
import asyncio, sys, json, os
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/'
SHOTS = os.environ.get('SHOTS')
fails = []
def check(ok, w): print(("PASS " if ok else "FAIL ") + w); (None if ok else fails.append(w))
# a pretend Android app: answers the calendar questions and remembers the reminders it was given
PHONE = """
  window.__sent = []; window.__old = false; const ls = [];
  const T = Date.now(), H = 36e5;
  window.__events = [
    { event: 1, title: '★ اختبار الكلية: القواعد الأصولية', begin: T + 5 * H, end: T + 6 * H, allDay: false, cal: 16, where: '', mine: '', about: 'المقرر: <b>الملخص</b>', alerts: [60, 15] },
    { event: 2, title: 'No alert set', begin: T + 6 * H, end: T + 7 * H, allDay: false, cal: 16, where: '', mine: '', about: '', alerts: [] },
    { event: 3, title: 'Already due', begin: T + 5 * 60e3, end: T + H, allDay: false, cal: 16, where: '', mine: '', about: '', alerts: [10] },
    { event: 4, title: 'Whole day', begin: T + 24 * H, end: T + 48 * H, allDay: true, cal: 16, where: '', mine: '', about: '', alerts: [10] },
    { event: 5, title: 'Far away', begin: T + 30 * 24 * H, end: T + 30 * 24 * H + H, allDay: false, cal: 16, where: '', mine: '', about: '', alerts: [10] } ];
  window.MustatarAndroid = { addEventListener: (k, f) => ls.push(f), postMessage: s => { const m = JSON.parse(s); 
    if (m.action === 'sync') window.__sent.push(m.items);
    if (!m.job) return;
    const evs = window.__old ? window.__events.map(({ alerts, about, ...e }) => e) : window.__events;
    const result = m.action === 'calendarRead' ? { ok: true, events: evs } : m.action === 'calendarWrite' ? { ok: true, count: 0 } : { ok: false };
    setTimeout(() => ls.forEach(f => f({ data: JSON.stringify({ file: m.job, result }) })), 20); } };
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for lang in ('ar', 'en'):
            c = await b.new_context(service_workers="block", viewport={'width': 390, 'height': 844}, device_scale_factor=2)
            await c.add_init_script(PHONE + "if (!sessionStorage.x) { sessionStorage.x = 1; localStorage.clear(); localStorage.setItem('jn_uiLang', JSON.stringify('%s')); localStorage.setItem('jn_welcomed','true'); localStorage.setItem('jn_opened','true'); localStorage.setItem('jn_phoneCal', JSON.stringify({ on: true, show: [16], write: null, list: [{ id: 16, name: 'EXAMS', account: 'me@example.com', writable: true, color: '#42D692' }] })); }" % lang)
            pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
            await pg.goto(BASE); await pg.wait_for_function("window.JundPhone && window.JundCal"); await pg.wait_for_timeout(3500)
            mine = "(window.__sent.at(-1) || []).filter(x => String(x.id).startsWith('pa:'))"
            async def refresh():
                await pg.evaluate("JundPhone.calRefresh(true)"); await pg.wait_for_timeout(500)
            await refresh()
            check(await pg.evaluate("JundCal.events().filter(e => e.ext === 'phone').length") == 5 and await pg.evaluate(mine + ".length") == 0, f"{lang}: the events show, and nothing alerts before the person asks")
            await pg.evaluate("JundNative && JN.show('settings')"); await pg.wait_for_timeout(500)
            await pg.evaluate("document.querySelector('#ph-cal-alert').closest('details')?.setAttribute('open', '')")
            sw = pg.locator('#ph-cal-alert'); await sw.evaluate("e => e.closest('label').scrollIntoView({ block: 'center' })")
            await sw.click(force=True); await pg.wait_for_timeout(700)
            check(await sw.is_checked() and await pg.evaluate("JSON.parse(localStorage.getItem('jn_phoneCal')).alert") is True, f"{lang}: the switch stays on")
            check(await sw.evaluate("e => { const s = e.closest('label').querySelector('small'); return s.scrollWidth <= s.clientWidth + 1; }"), f"{lang}: its explanation is read whole, not cut")
            if SHOTS: await pg.screenshot(path=f"{SHOTS}/{lang}.png")
            got = await pg.evaluate(mine); begin = await pg.evaluate("__events[0].begin")
            check([begin - x['at'] for x in got] == [3600000, 900000], f"{lang}: only the coming event with alerts is there, at its two times ({[x['title'] for x in got]})")
            check(all('المقرر: الملخص' in ' '.join(x['body'].split()) and '<' not in x['body'] for x in got), f"{lang}: the message holds the event's notes ({got[0]['body'] if got else ''})")
            await refresh()
            check(await pg.evaluate(mine + ".map(x => x.id).join()") == ','.join(x['id'] for x in got), f"{lang}: reading the calendar again keeps the same reminders (no doubles)")
            check(await pg.evaluate("!JSON.stringify(JundCal.events()).includes('المقرر')") and await pg.evaluate("JundCal.events().filter(e => e.ext === 'phone').every(e => e.remind === -1)"), f"{lang}: the notes and the alerts stay out of the synced calendar")
            await pg.evaluate("__events[0].begin += 36e5, __events[0].end += 36e5"); await refresh()
            check(await pg.evaluate(mine + "[0].at") == got[0]['at'] + 3600000, f"{lang}: an event moved in the phone's calendar moves its alert")
            await pg.evaluate("(() => { const d = new Date(); d.setDate(d.getDate() + 2); d.setHours(0, 13, 0, 0); __events[1].begin = d.getTime(); __events[1].alerts = [45]; })()"); await refresh()
            midnight = await pg.evaluate(mine + ".find(x => x.title === 'No alert set').body")
            check(midnight.startswith('١٢:١٣' if lang == 'ar' else '12:13'), f"{lang}: just after midnight is written 12, not 0 ({midnight})")
            await pg.evaluate("window.__old = true"); await refresh()
            check(await pg.evaluate(mine + f".some(x => x.title === __events[0].title && __events[0].begin - x.at === 30 * 60e3)"), f"{lang}: an older app uses the usual reminder")
            await pg.evaluate("window.__old = false"); await pg.locator('#ph-cal-alert').click(force=True); await pg.wait_for_timeout(700)
            check(await pg.evaluate(mine + ".length") == 0, f"{lang}: switched off, they are gone")
            check(not errs, f"{lang}: no page errors {errs[:2]}")
            await c.close()
        await b.close()
asyncio.run(main())
raise SystemExit(1 if fails else 0)
