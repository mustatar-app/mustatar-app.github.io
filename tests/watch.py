"""The daily watch (the owner's yes, 30 December 2026): once a day GitHub opens the live app, asks the live server one short question
and lets it hear one short sentence. If something does not work three times in a row, it writes ONE message in plain words (an issue in
this repository; GitHub sends it to his email) and closes it by itself when all is well again. No secrets and nobody's data are used.
  python3 tests/watch.py            (WATCH_WAIT: seconds between the tries, REPO + GH_TOKEN: where to write; without them it only prints)"""
import json, os, subprocess, sys, time, urllib.request, urllib.error
SERVER = os.environ.get("SERVER", "https://jund-notes-ai.dawajund.workers.dev"); APP = os.environ.get("APP", "https://mustatar.dawajund.workers.dev")
GH = os.environ.get("GH_API", "https://api.github.com"); REPO = os.environ.get("REPO", ""); TOKEN = os.environ.get("GH_TOKEN", ""); WAIT = float(os.environ.get("WATCH_WAIT", "300"))
OWNER = os.environ.get("OWNER_LOGIN", ""); TITLE = "Mustatar: something has stopped"
UA = "Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36 MustatarWatch"
def http(url, body=None, kind="application/json", headers=None, method=None, wait=90):
    data = body if isinstance(body, (bytes, type(None))) else json.dumps(body).encode()
    r = urllib.request.Request(url, data=data, method=method, headers={"content-type": kind, "origin": APP, "user-agent": UA, **(headers or {})})
    with urllib.request.urlopen(r, timeout=wait) as x: return x.headers, x.read()

def app():
    _, b = http(APP + "/"); t = b.decode("utf-8", "replace"); assert "app.js" in t, "the page is not the app"
    _, s = http(APP + "/sw.js"); assert b"jn-app-v" in s, "a part of the app is missing"
def server():
    j = json.loads(http(SERVER + "/")[1]); assert j.get("ok") and j.get("key"), "it answers without its AI keys"
def assistant():
    h, b = http(SERVER + "/write", {"system": "You are a helpful assistant.", "user": "Answer with one word: what is the capital of Saudi Arabia?", "assistant": True, "maxTokens": 1500}, headers={"x-mst-stream": "openai"})
    said = "".join((json.loads(l[5:]).get("choices") or [{}])[0].get("delta", {}).get("content") or "" for l in b.decode("utf-8", "replace").splitlines() if l.startswith("data:") and l[5:].strip() not in ("", "[DONE]"))
    assert "riyadh" in said.lower(), f"the answer was not right: {said[:80]!r}"
    return h.get("x-model") or ""
SOUND = "/tmp/watch.mp3"
def hearing():
    if not os.path.exists(SOUND):
        subprocess.run(["espeak-ng", "-s", "140", "-w", "/tmp/watch.wav", "Good morning. Today we will read two pages of the book."], check=True)
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", "/tmp/watch.wav", "-ac", "1", "-b:a", "48k", SOUND], check=True)
    h, b = http(SERVER + "/transcribe?mime=audio/mpeg&langs=ar,en", open(SOUND, "rb").read(), "audio/mpeg"); t = b.decode("utf-8", "replace").lower()
    assert any(w in t for w in ("morning", "pages", "book")), f"it heard: {t[:120]!r}"
    return h.get("x-model") or ""
# name → (what is asked, what it means for people, what he can do)
CHECKS = [("app", app, "The app does not open at its address.", "People who opened it before can still use it. New people cannot open it."),
          ("server", server, "The server does not answer.", "Notes on the phone, the calendar, the Quran and prayer times go on working. The assistant and transcription do not."),
          ("assistant", assistant, "The assistant does not answer.", "Everything else in the app goes on working."),
          ("hearing", hearing, "Recordings are not being transcribed.", "Recordings are kept on the phone and nothing is lost. They can be transcribed later.")]
def look():
    bad, why, by = [], {}, {}
    for name, fn, *_ in CHECKS:
        for n in range(3):   # a short trouble is not a message: three tries, some minutes apart
            try: by[name] = fn() or ""; why.pop(name, None); break
            except Exception as e:
                why[name] = f"HTTP {e.code}" if isinstance(e, urllib.error.HTTPError) else str(e)[:160]
                if n < 2: time.sleep(WAIT)
        if name in why: bad.append(name)
        print(("FAIL " if name in why else "PASS ") + name, why.get(name) or by.get(name), flush=True)
        if name == "server" and name in why: break   # the two after it need the server
    return bad, why, by
def gh(path, body=None, method=None): return json.loads(http(f"{GH}/repos/{REPO}{path}", body, headers={"authorization": f"Bearer {TOKEN}", "accept": "application/vnd.github+json"}, method=method)[1] or b"null")
def tell(bad, why):
    if not (REPO and TOKEN): return
    mine = [i for i in gh("/issues?state=open&per_page=50") if i.get("title") == TITLE and "pull_request" not in i]
    if not bad:
        for i in mine:
            gh(f"/issues/{i['number']}/comments", {"body": "Everything works again. You do not need to do anything."}); gh(f"/issues/{i['number']}", {"state": "closed"}, "PATCH")
        return
    if mine: return   # told already; not again every day
    say = "\n\n".join(f"**{a}** {b}" for n, _, a, b in CHECKS if n in bad)
    gh("/issues", {"title": TITLE, "body": (f"@{OWNER} " if OWNER else "") + "the daily check of Mustatar found this, three times in a row:\n\n" + say
        + "\n\n**What to do:** open Claude and write: “The daily watch says something has stopped. Please repair it.”\n\nThis message closes by itself when everything works again.\n\n<sub>For Claude: " + "; ".join(f"{n}: {why[n]}" for n in bad).replace("@", "") + "</sub>"})
if __name__ == "__main__":
    bad, why, by = look(); tell(bad, why); sys.exit(0)   # the message is the alarm; a red mark besides would be a second, unclear one
