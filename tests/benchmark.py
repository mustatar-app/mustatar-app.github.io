import subprocess, sys, re, urllib.request, asyncio
subprocess.run([sys.executable, "-m", "pip", "install", "-q", "gtts"])
A = "https://mustatar.dawajund.workers.dev/"; print("== HE: live", flush=True)
UA = "Mozilla/5.0 (Linux; Android 15; SM-S938B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36 MustatarAudioCheck"
for b in (A, "https://mustatar-app.github.io/"):
    t = urllib.request.urlopen(urllib.request.Request(b + "sw.js", headers={"user-agent": UA})).read().decode(); print(b, re.search(r"jn-app-v\d+", t)[0], "transcript.js" in t, flush=True)
from gtts import gTTS
S = {"ar": ["بسم الله الرحمن الرحيم. درس اليوم عن الصيام.", "الصيام ركن من أركان الإسلام، ويبدأ من طلوع الفجر إلى غروب الشمس.", "والنية شرط في صيام الفرض قبل الفجر."],
     "en": ["Good morning everyone. Today's meeting is about the product launch.", "We agreed to finish the design on Monday and test on Wednesday.", "Ali will call the printer tomorrow."]}
def dur(f): return float(subprocess.run(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",f],capture_output=True,text=True).stdout)
TRUE = {}
for l, xs in S.items():
    at, t, a = [], 0, []
    subprocess.run(["ffmpeg","-loglevel","error","-y","-f","lavfi","-t","26","-i","anullsrc=r=24000:cl=mono","/tmp/q.wav"],check=True)
    for i, x in enumerate(xs):
        gTTS(x, lang=l).save(f"/tmp/{l}{i}.mp3"); subprocess.run(["ffmpeg","-loglevel","error","-y","-i",f"/tmp/{l}{i}.mp3","-ar","24000","-ac","1",f"/tmp/{l}{i}.wav"],check=True)
        at.append(round(t,1)); t += dur(f"/tmp/{l}{i}.wav") + 26; a += [f"/tmp/{l}{i}.wav", "/tmp/q.wav"]
    open("/tmp/l.txt","w").write("".join(f"file '{x}'\n" for x in a)); subprocess.run(["ffmpeg","-loglevel","error","-y","-f","concat","-safe","0","-i","/tmp/l.txt","-b:a","64k",f"/tmp/{l}.mp3"],check=True); TRUE[l] = at
from playwright.async_api import async_playwright
async def go():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for l in S:
            c = await b.new_context(viewport={"width":390,"height":800}, user_agent=UA, service_workers="block"); pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
            await pg.add_init_script("localStorage.setItem('jn_uiLang','\"en\"');localStorage.setItem('jn_welcomed','true');localStorage.setItem('jn_opened','true');localStorage.setItem('jn_dailyOn','false')")
            await pg.goto(A); await pg.wait_for_function("window.JundLater?.all", timeout=40000); await pg.wait_for_timeout(1500)
            await pg.evaluate("JN.show('new')"); await pg.set_input_files("#file", f"/tmp/{l}.mp3")
            for _ in range(150):
                await pg.wait_for_timeout(1000)
                st = await pg.evaluate("__jn.pending().map(p => p.status).join('|')")
                if re.search("Transcribed|✗", st): break
            tl = await pg.evaluate("__jn.pending()[0]?.timeline || []")
            print(l, st, "really said at", TRUE[l], flush=True)
            for x in await pg.evaluate("t => JundTranscript.sentences(t)", tl): print("   ", round(x["at"],1), x["t"], flush=True)
            await pg.evaluate("async tl => { const f = __jn.pending()[0].file; JundRecs.audioFor = async () => f; await JundTranscript.open({title:'x', date:Date.now(), timeline: tl, txid:'x'}); }", tl); await pg.wait_for_timeout(1500)
            n = await pg.locator(".fw-s").count(); await pg.locator(".fw-s").last.click(); await pg.wait_for_timeout(1200)
            print("   page:", n, "sentences; after a tap on the last:", await pg.inner_text("#fw-now"), "errors", errs, flush=True); await c.close()
        await b.close()
asyncio.run(go())
