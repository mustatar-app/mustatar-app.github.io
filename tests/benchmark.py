import subprocess, sys, re, urllib.request
A = "https://mustatar.dawajund.workers.dev/"; print("== HE: live", flush=True)
UA = {"user-agent": "Mozilla/5.0 (Linux; Android 15) Chrome/131.0 Mobile Safari/537.36 MustatarExam"}
for b in (A, "https://mustatar-app.github.io/"): print(b, re.search(r"jn-app-v\d+", urllib.request.urlopen(urllib.request.Request(b + "sw.js", headers=UA)).read().decode())[0], flush=True)
for t in ("studio_colour_test", "studio_page_test"):
    r = subprocess.run([sys.executable, f"tests/{t}.py", A], capture_output=True, text=True); print(t, [l for l in r.stdout.splitlines() if "FAIL" in l or "ALL" in l], r.stderr[-300:], flush=True)
