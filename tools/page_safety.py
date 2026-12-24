"""Writes the page's own rule (Content-Security-Policy) of which code may run: the app's files, the few small scripts written
in the page itself (by their fingerprint) and Google's sign-in. Anything else — code hidden in a note, a file, a link or an
answer of the AI — is refused by the phone. Run it after changing a <script> inside index.html or note.html:
  python3 tools/page_safety.py          writes the rule
  python3 tools/page_safety.py --check  only says whether it is right"""
import base64, hashlib, re, sys
def rule(page, google):
    prints = " ".join("'sha256-" + base64.b64encode(hashlib.sha256(s.encode()).digest()).decode() + "'" for s in re.findall(r"<script>(.*?)</script>", page, re.S))
    # 'unsafe-eval': the reader of iPhone photos (vendor/heic2any) builds functions while it runs; blob: the page reader on the phone
    own = "script-src 'self' blob: 'unsafe-eval' " + ("https://accounts.google.com/gsi/client " if google else "") + prints if google else "script-src 'self' " + prints
    return f"{own}; object-src 'none'; base-uri 'none'; form-action 'self'; frame-src " + ("https://accounts.google.com" if google else "'none'")
bad = []
for name, google in (("index.html", True), ("note.html", False)):
    page = open(name, encoding="utf-8").read(); tag = f'<meta http-equiv="Content-Security-Policy" content="{rule(page, google)}">'
    old = re.search(r'<meta http-equiv="Content-Security-Policy"[^>]*>', page)
    if "--check" in sys.argv: bad += [] if old and old.group(0) == tag else [name]; continue
    page = page.replace(old.group(0), tag) if old else page.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n' + tag, 1)
    open(name, "w", encoding="utf-8").write(page); print("written:", name)
if bad: print("FAIL the rule does not match the scripts in " + ", ".join(bad) + ": run python3 tools/page_safety.py")
elif "--check" in sys.argv: print("PASS the page's rule of what may run matches its scripts")
sys.exit(1 if bad else 0)
