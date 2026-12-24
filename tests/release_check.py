"""A release reaches people's phones only when sw.js has a new CACHE number, and the app opens without internet only when every
file of the page is in its FILES list. Run in the repo: python3 tests/release_check.py [the version to compare with, e.g. origin/main]"""
import os, re, subprocess, sys
base = sys.argv[1] if len(sys.argv) > 1 else ""
sw, page = open("sw.js", encoding="utf-8").read(), open("index.html", encoding="utf-8").read()
files = re.findall(r"'([^']+)'", re.search(r"const FILES = (\[.*?\]);", sw, re.S).group(1))
num = lambda t: int(re.search(r"CACHE = 'jn-app-v(\d+)'", t).group(1))
bad = []
need = [x for x in re.findall(r'<script[^>]*\bsrc="([^"]+)"', page) + re.findall(r"'([^']+\.js)'", re.search(r"const FILES = (\[.*?\]);", open("later.js", encoding="utf-8").read(), re.S).group(1)) + re.findall(r'<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"', page) if not x.startswith("http")]
bad += [f"{x} is in the page but not in FILES of sw.js" for x in need if x.split("?")[0] not in files]
bad += [f"{x} is in FILES of sw.js but does not exist" for x in files if x != "./" and not os.path.exists(x)]
if base:
    git = lambda *a: subprocess.run(["git", *a], capture_output=True, text=True, check=True).stdout
    changed = [f for f in git("diff", "--name-only", base, "--").split() if f in files or f in ("index.html", "sw.js")]
    old, new = num(git("show", f"{base}:sw.js")), num(sw)
    if changed and new <= old: bad.append(f"{', '.join(changed[:5])} changed, but CACHE in sw.js is still v{new} ({base} has v{old}): phones would never get it")
print("\n".join("FAIL " + b for b in bad) or f"PASS every file of the page is kept on the phone{', and the version number is new' if base else ''}")
sys.exit(1 if bad else 0)
