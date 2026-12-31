import subprocess, re, urllib.request, json
L = "https://mustatar.dawajund.workers.dev/"
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=30).read().decode()
print("== HE live check\nLIVE VERSION", re.findall(r"jn-app-v\d+", get(L + "sw.js"))[:1], "pdf.js", len(get(L + "pdf.js")), flush=True)
bad = bool(subprocess.run(["python3", "tests/pdf_test.py", L]).returncode)
bad += bool(subprocess.run("sudo apt-get install -y -qq espeak-ng > /dev/null; WATCH_WAIT=20 python3 tests/watch.py", shell=True).returncode)
print("LIVE BAD", bad); raise SystemExit(bool(bad))
