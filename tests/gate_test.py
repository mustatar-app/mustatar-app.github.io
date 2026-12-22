"""The AI is counted per phone (and per internet address) for people without an account, so a script cannot use up
everyone's free AI: after the day's allowance the server answers "limit" (the app stops cleanly, it does not wait in line).
Run against the server on this machine:  python3 tests/gate_test.py http://127.0.0.1:8787"""
import json, sys, urllib.request, urllib.error, secrets

API = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8787"
fails = []
def check(ok, w): print(("PASS " if ok else "FAIL ") + w); (None if ok else fails.append(w))

def research(dev=None, origin="http://localhost:8765"):
    h = {"content-type": "application/json", "origin": origin}
    if dev: h["x-mst-device"] = dev
    req = urllib.request.Request(API + "/research", data=json.dumps({"q": "test", "lang": "en"}).encode(), headers=h, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=30) as r: return r.status, json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"{}")

dev = "test" + secrets.token_hex(10)
codes = [research(dev) for _ in range(7)]
print([c[0] for c in codes], codes[-1][1])
check(all(c[1].get("code") != "limit" for c in codes[:6]), "a phone without an account gets its small allowance of web searches")
check(codes[6][0] == 429 and codes[6][1].get("code") == "limit", "after the allowance the server says 'limit' (not 'wait in line')")
# a script changing its phone id is still counted by its internet address
more = [research("x" + secrets.token_hex(10)) for _ in range(14)]
check(any(c[0] == 429 and c[1].get("code") == "limit" for c in more), "changing the phone id does not escape the limit (counted by address too)")
# a made-up sign-in is not a person: it is treated as no account
req = urllib.request.Request(API + "/write", data=json.dumps({"system": "s", "user": "u", "claude": True}).encode(),
                             headers={"content-type": "application/json", "origin": "http://localhost:8765", "authorization": "Bearer abc.def", "x-mst-device": "z" + secrets.token_hex(10)}, method="POST")
try:
    with urllib.request.urlopen(req, timeout=30) as r: st = r.status
except urllib.error.HTTPError as e: st = e.code
check(st != 401, f"a forged sign-in is simply not signed in ({st})")
# the owner's page: a wrong code is refused, and after ten in a day the address is locked out, even with the right code
def owner(code, path="/owner/meter"):
    req = urllib.request.Request(API + path, data=json.dumps({"code": code}).encode(), headers={"content-type": "application/json", "origin": "http://localhost:8765"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=30) as r: return r.status, json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read() or b"{}")
right = "GATE-TEST-CODE"   # given to the test server only (--var OWNER_CODE)
check(owner(right.lower() + " ")[0] == 200, "the code from the server's secret opens the owner's page (capitals and spaces do not matter)")
check(owner("")[0] == 403 and owner(None)[0] == 403, "no code is a wrong code")
tries = [owner("WRONG%d" % i) for i in range(9)]
check([t[0] for t in tries[:8]] == [403] * 8 and tries[8][0] == 429 and tries[8][1].get("code") == "ownerwait", f"ten wrong codes, then no more tries that day ({[t[0] for t in tries]})")
check(owner(right)[0] == 429 and owner(right, "/owner/reports")[0] == 429, "locked: even the right code waits, so guessing teaches nothing")
print("FAIL " + ", ".join(fails) if fails else "ALL PASSED"); sys.exit(1 if fails else 0)
