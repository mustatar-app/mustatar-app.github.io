"""Prayer times without the internet: worked out on the phone, the same (within a minute) as the published Umm al-Qura
timetable of Makkah and Madinah for December 2026; Isha two hours after Maghrib in Ramadan; the city's own clock wherever the
phone is; outside Saudi Arabia the local authority's timetable first, and its own rule when the internet is off.
Run: python3 -m http.server 8765 in the repo, then: python3 tests/pray_offline_test.py http://localhost:8765/"""
import asyncio, json, sys
from playwright.async_api import async_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"
fails = []
def check(ok, msg):
    print(("PASS " if ok else "FAIL ") + msg)
    if not ok: fails.append(msg)
N = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"]
# published: makkah.live (Umm al-Qura), December 2026
MAKKAH = {1: "05:21 06:42 12:10 15:16 17:37 19:07", 5: "05:23 06:44 12:11 15:17 17:38 19:08", 9: "05:26 06:47 12:13 15:18 17:39 19:09", 13: "05:28 06:49 12:15 15:19 17:40 19:10",
          17: "05:30 06:52 12:17 15:21 17:42 19:12", 22: "05:33 06:54 12:19 15:23 17:44 19:14", 27: "05:35 06:57 12:22 15:26 17:47 19:17", 31: "05:37 06:58 12:24 15:28 17:49 19:19"}
MADINAH = {1: "05:26 06:48 12:11 15:13 17:33 19:03", 7: "05:29 06:52 12:13 15:14 17:33 19:03", 13: "05:33 06:56 12:16 15:15 17:35 19:05"}
mins = lambda t: int(t[:2]) * 60 + int(t[3:])
INIT = "for (const [k, v] of Object.entries({ welcomed: true, opened: true, %s })) if (localStorage.getItem('jn_' + k) == null) localStorage.setItem('jn_' + k, JSON.stringify(v));"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        async def page(extra, zone, answer=None):
            c = await b.new_context(viewport={"width": 390, "height": 844}, service_workers="block", timezone_id=zone); await c.add_init_script(INIT % extra)
            hits = []
            async def api(r):
                hits.append(r.request.url)
                if answer: await r.fulfill(status=200, headers={"access-control-allow-origin": "*", "content-type": "application/json"}, body=answer)
                else: await r.abort()
            await c.route("**/api.aladhan.com/**", api); await c.route("**/*.workers.dev/**", lambda r: r.abort())
            pg = await c.new_page(); pg.errs = []; pg.on("pageerror", lambda e: pg.errs.append(str(e)))
            await pg.goto(BASE); await pg.wait_for_timeout(900); return c, pg, hits
        T = "d => JundFeatures.timesFor(d)"
        for name, key, lat, lon, table in (("Makkah", "makkah", 21.4225, 39.8262, MAKKAH), ("Madinah", "madinah", 24.4672, 39.6111, MADINAH)):
            place = f"prayerPlace: {{ key: '{key}', name: '{name}', lat: {lat}, lon: {lon} }}"
            for zone in ("Asia/Riyadh", "America/New_York"):
                c, pg, hits = await page(place, zone); worst = 0
                for d, line in table.items():
                    t = await pg.evaluate(T, f"2026-12-{d:02d}"); worst = max([worst] + [abs(mins(t[n]) - mins(x)) for n, x in zip(N, line.split())])
                check(worst <= 1, f"{name}, phone in {zone}: the same as the published timetable (at most {worst} min apart)")
                if zone == "Asia/Riyadh":
                    r = await pg.evaluate(T, "2027-02-15"); s = await pg.evaluate(T, "2027-04-01")
                    check(mins(r["Isha"]) - mins(r["Maghrib"]) == 120 and mins(s["Isha"]) - mins(s["Maghrib"]) == 90, f"{name}: Isha is 2 hours after Maghrib in Ramadan, 1½ outside it")
                    y = await pg.evaluate("() => { const out = []; for (let i = 0; i < 366; i++) { const d = new Date(2027, 0, 1 + i, 12), s = d.toLocaleDateString('en-CA'), t = JundFeatures.timesFor(s); const v = t && Object.values(t); if (!v || v.join() !== [...v].sort().join()) out.push(s); } return out; }")
                    check(not y and not hits, f"{name}: every day of the coming year is there, in order, and nothing is fetched ({y[:2]}, {len(hits)} calls)")
                check(not pg.errs, f"{name}, {zone}: no page errors {pg.errs[:1]}"); await c.close()
        # London: the authority's own timetable first; its rule is kept for the days it did not give
        day = lambda d, f: {"date": {"gregorian": {"date": d}}, "timings": dict(zip(N, [f + " (GMT)", "08:04 (GMT)", "12:04 (GMT)", "13:41 (GMT)", "15:57 (GMT)", "17:50 (GMT)"])),
                            "meta": {"timezone": "Europe/London", "latitudeAdjustmentMethod": "ANGLE_BASED", "method": {"id": 3, "params": {"Fajr": 18, "Isha": 17}}}}
        now = "new Date().toLocaleDateString('en-CA')"
        here = "prayerPlace: { key: 'here', name: 'London', named: true, zone: 'Europe/London', lat: 51.5074, lon: -0.1278 }"
        c, pg, hits = await page(here, "Europe/London"); t0 = await pg.evaluate(f"JundFeatures.timesFor({now})")
        check(bool(t0) and hits, f"London without internet: times are shown at once ({t0 and t0['Fajr']}), and the local timetable was asked for"); await c.close()
        import datetime, zoneinfo; d = datetime.datetime.now(zoneinfo.ZoneInfo('Europe/London')).date();   # the day in London, not where this machine is
        ans = json.dumps({"data": [day(d.strftime("%d-%m-%Y"), "05:55")]})
        c, pg, hits = await page(here, "Europe/London", ans); t1 = await pg.evaluate(f"JundFeatures.timesFor({now})")
        rule = await pg.evaluate("JSON.parse(localStorage.getItem('jn_prayerPlace')).rule")
        check(t1["Fajr"] == "05:55", "with internet the local authority's own times come first")
        check(rule == {"f": 18, "i": 17, "min": 0, "high": "ANGLE_BASED"}, f"its rule is remembered for offline days ({rule})")
        far = await pg.evaluate(T, "2027-12-22"); check(far and 330 <= mins(far["Fajr"]) <= 375, f"a day outside the timetable uses that rule ({far and far['Fajr']})")
        check(not pg.errs, f"London: no page errors {pg.errs[:1]}"); await c.close()
        # the line on Today, with no internet at all
        c, pg, hits = await page("prayerPlace: { key: 'makkah', name: 'Makkah', lat: 21.4225, lon: 39.8262 }", "Asia/Riyadh")
        txt = await pg.inner_text("#hm-pt"); check(any(n in txt for n in N) and "Choose your city" not in txt, f"Today shows the next prayer with no internet ({txt[:60]!r})")
        await c.close(); await b.close()
    print("\nALL PASSED" if not fails else f"\n{len(fails)} FAILED"); sys.exit(1 if fails else 0)
asyncio.run(main())
