import subprocess, re, urllib.request
L = "https://mustatar.dawajund.workers.dev/"
q = urllib.request.Request(L + "sw.js", headers={"User-Agent": "Mozilla/5.0"})
print("LIVE VERSION", re.findall(r"jn-app-v\d+", urllib.request.urlopen(q, timeout=30).read().decode())[:1], flush=True)
bad = 0
for f in ("verse_menu_test.py", "fullpage_quran_test.py", "watch_live"):
    if f == "watch_live": bad += bool(subprocess.run("sudo apt-get install -y -qq espeak-ng > /dev/null; WATCH_WAIT=20 python3 tests/watch.py", shell=True).returncode); continue
    s = open("tests/" + f, encoding="utf-8").read().replace("**/*.workers.dev/**", "**/jund-notes-ai.dawajund.workers.dev/**")
    open("tests/_live.py", "w", encoding="utf-8").write(s); print("==", f, flush=True); bad += bool(subprocess.run(["python3", "tests/_live.py", L]).returncode)
print("LIVE BAD", bad); raise SystemExit(bool(bad))
