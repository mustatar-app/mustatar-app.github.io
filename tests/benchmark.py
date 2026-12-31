import subprocess, sys, json, time, re, urllib.request
A = "https://mustatar.dawajund.workers.dev/"; print("== HE: live", flush=True)
UA = {"user-agent": "Mozilla/5.0 (Linux; Android 15) Chrome/131.0 Mobile Safari/537.36 MustatarExam"}
for b in (A, "https://mustatar-app.github.io/"): print(b, re.search(r"jn-app-v\d+", urllib.request.urlopen(urllib.request.Request(b + "sw.js", headers=UA)).read().decode())[0], flush=True)
print("privacy", "Wikimedia" in urllib.request.urlopen(urllib.request.Request(A + "privacy.html", headers=UA)).read().decode(), flush=True)
for t in ("pdf_test", "progress_test"):
    r = subprocess.run([sys.executable, f"tests/{t}.py", A], capture_output=True, text=True); print(t, [l for l in r.stdout.splitlines() if "FAIL" in l or "ALL" in l], r.stderr[-300:], flush=True)
sys.path.insert(0, "tests"); sys.argv = ["x"]
import ai_exam as X
body = dict(q="Complete tour guide with prices, hotels and visiting timings for Abha, Al Baha, Taif and Jizan", lang="en", full=True, steps=True, context="Today: Thu Dec 31 2026.")
t = time.time(); r = urllib.request.urlopen(urllib.request.Request(X.SERVER + "/research", data=json.dumps(body).encode(), method="POST", headers={**UA, "content-type": "application/json", "origin": X.APP}), timeout=280)
for l in r:
    l = l.decode().strip()
    if not l: continue
    try: j = json.loads(l)
    except Exception: print("?", l[:200]); continue
    if j.get("text"): print("END", round(time.time() - t), "s", "searches", j.get("searches"), "sources", len(j.get("sources", [])), len(j["text"]), {k: v for k, v in j.items() if k not in ("text", "sources")}); print(j["text"][:7000])
    else: print(round(time.time() - t), l[:200], flush=True)
