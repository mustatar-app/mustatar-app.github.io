import asyncio, sys, re
sys.path.insert(0, "tests"); sys.argv = ["x"]
import ai_exam as X
from playwright.async_api import async_playwright
async def main():
    base = X.serve(); print("== HE: photos")
    src = open("pdf.js", encoding="utf-8").read(); k = "  for (const x of all) {\n"; assert src.count(k) == 1
    src = src.replace(k, "  console.log('PHOTO', name, near, [...lands].join(), all.length);\n" + k + "    { const i = x.imageinfo?.[0], t = x.title.replace(/^File:/, '').replace(/\\.\\w+$/, ''); console.log('PHOTO   ', t.slice(0, 60), !!i, i?.mime, i?.width, i?.height, 'not', NOT.test(t), 'fits', fits(name, t), 'lic', plain(i?.extmetadata?.LicenseShortName?.value), 'agrees', i && agrees(`${t} | ${plain(i.extmetadata?.ImageDescription?.value).slice(0, 600)} | ${plain(i.extmetadata?.Categories?.value)}`, near, lands), plain(i?.extmetadata?.Categories?.value).slice(0, 120)); }\n")
    async with async_playwright() as p:
        b = await p.chromium.launch(); c = await b.new_context(service_workers="block"); await c.route("**/pdf.js*", lambda r: r.fulfill(content_type="text/javascript", body=src)); g = await c.new_page()
        g.on("console", lambda m: print(m.text[:420]) if "PHOTO" in m.text or "photo" in m.text else None)
        await g.goto(base); await g.wait_for_timeout(1500); await g.evaluate("JundLater.ready")
        for lang, town, l in [("en", "Taif", ["Shubra Palace", "Al Rudaf Park", "Al Wahbah crater"]), ("en", "Abha", ["Shada Palace", "Rijal Almaa", "Abha Dam", "Habala Village", "Asir National Park"]), ("ar", "العُلا", ["جبل الفيل (Elephant Rock)", "مدائن صالح (الحِجر)"]), ("ar", "تبوك", ["جبل اللوز", "وادي الديسة"])]:
            h = '<div class="md"><h4 class="md-h">%s</h4><div class="md-tw"><table><thead><tr><th>%s</th><th>Price</th></tr></thead><tbody>%s</tbody></table></div><p>SAR 20 <a href="https://example.org/">x</a></p></div>' % (town, "Place" if lang == "en" else "المكان", "".join(f"<tr><td>{x}</td><td>20</td></tr>" for x in l))
            r = await g.evaluate("async ([h, lang]) => { const t = Date.now(), f = await JundPdf.make({ title: 'Guide', lang, html: h }); return [Date.now() - t, Object.entries(f.photos).map(([k, v]) => k + ' ' + decodeURIComponent(v.u).split('/').at(-1).slice(0, 70) + ' ' + v.by)]; }", [h, lang]); print("GOT", town, r, flush=True)
        await b.close()
asyncio.run(main())
