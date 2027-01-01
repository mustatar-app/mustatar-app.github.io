# Mustatar — project map

Mustatar (مستطر) turns recordings, files and text into notes and meeting minutes, in Arabic and English, for
meetings, lectures and everything else. It also has a calendar, an assistant and a studio. The app is plain
HTML, CSS and JavaScript with no build step, and it runs in any phone browser, plus a small Android wrapper.

## Where it runs

| Part | Where | Published by |
|---|---|---|
| The app (these files) | GitHub Pages: `mustatar-app.github.io`, and Cloudflare: `mustatar.<account>.workers.dev` | GitHub Pages on every change to `main`; `.github/workflows/deploy-app.yml` (config: `site/wrangler.toml`, left-out files: `.assetsignore`) |
| The server (AI, reminders, reports) | Cloudflare Worker `jund-notes-ai` | `.github/workflows/deploy-server.yml` (config: `server/wrangler.toml`) |
| Android app | `Mustatar.apk` on the GitHub releases page; app id `app.mustatar` | `.github/workflows/build-apk.yml` (signing key only in GitHub secrets) |
| Automatic checks | GitHub Actions on every change | `.github/workflows/tests.yml` runs `tests/engine_test.mjs` and the `tests/*_test.py` files |
| Every button | GitHub Actions when the app changes | `.github/workflows/click-all.yml` runs `tests/click_all.py`: every button on every screen, English and Arabic |
| Daily watch | GitHub, 06:43 in Makkah | `.github/workflows/daily-watch.yml` runs `tests/watch.py`: opens the live app, asks the server, writes one issue in plain words when something has stopped (GitHub emails it to the owner). Check: tests/watch_test.py |
| Live check | Started by hand | `.github/workflows/live-check.yml` runs `tests/live_check.py` on the real server and app: Google and passkey sign-in, assistant speed, app speed |

The app finds its server through `server.json`, which the server workflow writes.

## Secrets (never in this code)

| Secret in GitHub | Used for |
|---|---|
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` | Publishing the server and the app on Cloudflare |
| `GROQ_API_KEY` | The free AI on Groq (Whisper hearing, gpt-oss writing); handed to the server by the deploy workflow |
| `GEMINI_API_KEY` | Only YouTube links (Gemini watches the public video); nothing else uses Google |
| `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEY_PASSWORD` | Signing the Android app |

Cloudflare's own AI (Whisper, Gemma 4) needs no key: it is the `[ai]` binding in `server/wrangler.toml`. The owner code for the
reports page is stored only as a hash in `server/worker.js`.

## The app's files

| File | What it does |
|---|---|
| `index.html`, `style.css` | The page and its look |
| `privacy.html` | The privacy page (English and Arabic) |
| `app.js` | The core: making notes from recordings, files and text; the library; settings; backup and restore |
| `later.js` | The files the first screen does not need, fetched in order right after it is drawn. A new file goes here unless Today needs it; code that uses these at start waits for `JundLater.ready` |
| `prompt.js` | How notes are written ("the Jund way"); edit this to change the note style |
| `subjects.js` | Subjects or projects and their colours |
| `media.js`, `recorder.js`, `rec-worker.js` | Cutting audio and video into pieces; long recordings saved every 15 seconds; small MP3s |
| `recordings.js` | Recordings and meetings list; the sound stays on the phone until its notes are saved (`linkNote`), then 7 days (never-noted sound: 30 days; above 1 GB the oldest noted sound goes first), unless "Keep the audio" is ticked |
| `work.js` | The one ＋'s work: a link, text, file, photos or recording becomes notes in the background, one after another (`JundWork`), kept in the recordings store and carried on after closing; `app.js` `makeWork` does one piece; `recordings.js` is the list |
| `offline.js`, `offline-worker.js` | Whisper on the phone, with no internet |
| `scan-ocr.js` | Reading text from photos and scans on the phone |
| `quran.js`, `data/quran.json` | Checks quoted verses against the Mushaf text |
| `mushaf.js`, `data/q/` | The Quran in My worship: surahs, ajza', search (Uthmani and ordinary spelling, 2:255, juz, page, meaning), bookmarks, colours and notes on verses (`quranMarks`, synced as `quran`), last read, 19 translations (`data/q/tr-*.json`), al-Muyassar (`tafsir-ar.json`), transliteration (`tl.json`), juz/page/quarter index (`meta.json`), verse-by-verse recitation streamed from everyayah.com, a verse to Studio (`JundStudio.verse`). The printed pages fill the screen (`.mp-view`; `bars()` shows the tools and makes the page step back). The Mushaf font is `vendor/fonts/amiri-quran.woff2`; open tanween is converted to standard Unicode on load. Colours on the printed page are one layer behind the words (`markPageRibbons`, `.mp-band`), drawn again whenever a page is fitted; the menu of a verse is `verseSheet`, its icons `VI`. Checks: tests/verse_menu_test.py |
| `hubs.js`, `adhkar.js`, `qibla.js`, `islam.js` | The three places (My plan, shown as Goals and habits; My worship; My tools); adhkar and the tasbeeh; the Qibla (GPS first, true north via `vendor/geomag.js`, the World Magnetic Model); Discover Islam, which sits on its own on Me and in the side menu |
| `calendar.js`, `ical.js`, `inbox.js`, `reminders.js`, `pending.js` | Calendar, other calendars, reminders, daily reminder, "left to do". `toast()` is the small banner under the top bar (coloured dot, tap or swipe up to hide) |
| `assistant.js`, `voice.js`, `dictate.js`, `attach.js`, `thumbs.js` | The assistant: typing, voice, dictation, attached files. "From my notes: …" (Notes → Ask my notes) searches more notes and names the lesson |
| `pdf.js` | A PDF made on the phone from words (`JundPdf.make`): the browser lays out a hidden column, every piece is read with its place and drawn on pages the size of a phone (A4 when he says print or A4); invisible words over the picture so it can be searched and copied; a cover, a contents page and bookmarks from 4 parts up; a table of places or hotels becomes a card for each with a map link (`cards`); photos of places from Wikimedia Commons with their credit, only in a guide that came from the web (`photos`); its own small PDF writer; the viewer with Share and Save. The assistant uses it (`pdfFromChat`, `pdfOf` in assistant.js; `pdf`, `earlier`, `long` in brain.js). Checks: tests/pdf_test.py |
| `brain.js` | How the assistant thinks: a short core of instructions and a page for each kind of request (minutes, letters, Hijri dates, a plan…), the days written out by the app, the language of the answer, and what is tidied before it is shown |
| `sources.js`, `data/hadith.json` | The words of the Quran and the Sunnah in the assistant's answers. The AI only points at a text (`[[2:153]]`, `[[h680]]`, `[[q3]]`); the app puts in the true words, the translation and the place. Whatever is quoted and is not in the books is taken out. `data/hadith.json`: the hadiths of Riyad as-Salihin that al-Bukhari or Muslim narrated, made by `tools/build_hadith.py`; the misprints of the digital copy are corrected in `tools/hadith_fixes.py` (compared word by word with the two books). `data/hadith-en.json`: the meaning in English of the hadiths used most, written for Mustatar |
| `sky.js`, `nature.js`, `nat/`, `snd/` | The living sky behind the app. `sky.js` decides: it follows the real sun over the person's city (and the prayers of the day) or the weather chosen (morning, day, sunset, night, rain, thunderstorm, mist, snow), the camera (finger and tilt), the sounds, the clock. `nature.js` paints it with WebGL, no library: layers made in 3D for Mustatar (`tools/nature/`), each kept as bare colour and four lights, so any hour lights them truly; a physical sky, real stars and moon, a lake that mirrors it all. **Never use a random number worked out inside a shader** (`fract(sin…)`): phones' chips differ and it once cut the mountains in pieces. On Today it is a window with a small person seen from behind, on a height above the lake (never a face): a thobe and shawl, a plain thobe, a winter coat (the owner's Inetaf figure) or no one — `skyWho`, `skyMe`, chosen by the person button in the place; a tap steps inside: the whole screen, sound, a timer to work by, "Aa" for the writing of the clock (`skyClock`) and its language (`skyClockLang`); the same clock stands over the window on Today, with its own switch there (`skyHomeClock`), "Sounds" to mix each weather's sounds (`skyMix`) and add one's own (`skyOwn`, files in IndexedDB 'mustatar-snd', this phone only). Every page has its slow moving colour. Stops when the app is hidden, the battery is low or the phone asks for less motion; stores `sky`, `skyOn`, `skyMe`, `skyWho`, `skyStill`, `skyVol`. In the deep looks the cards take the colour of the hour (`--sky-base` set by `sync`, `--sky-card` in style.css). The pictures (about 1.4 MB) come once and stay in the cache 'mustatar-snd-1'. The opening screen clears into it (`arrive`). `docs/licences.md`. Checks: tests/sky_test.py, tests/place_test.py |
| `study.js` | Flashcards, quizzes, exam planner, memorisation |
| `studio.js` | Studio, a full-screen editor like Instagram's: Aa writes over the picture with one slim row of tools (`openTray`) and one row for every colour (`colourRow`: dropper `startPipe`, strip, the picture's colours, pages), used for the page's colour too; drag to move, two fingers to resize and turn, ↔ for the box width, ⤡ for size, drop on the bin to remove; ★ Saved texts; Colour, Translate, Ideas; More holds drafts, carousel, captions and post ideas. The photo or video has its place on the page (`bg.at`: `fit` all of it, `fill`, or `hand`; `placeOf`, `mediaBox`) and the page a colour around it (`bg.around`, black at first), so one can write beside it; one finger moves it, two resize it (when no text is chosen). Its button (Video / Photo) holds: show all, fill, choose another, remove. `hold` and `guide`: the blue lines while moving. ✕ asks: save as a draft, discard, keep editing (`dirty`, `discard`, `leave`). Drafts (`v: 2`) keep the video itself, its place, chosen part and subtitles. Checks: tests/studio_test.py, tests/studio_page_test.py, tests/studio_subs_test.py |
| `mp4make.js` | Studio's video, made straight from the file with the phone's own video chip (`JundVideo.make`; answers null when it cannot, then studio.js `recordVideo` plays and records it). Checks: tests/iphone_video_test.py |
| `translate.js` | Translate and correct, one page (`JundTranslate.open({ text, use })`): translation, marked corrections, meanings to choose from; a whole verse gets the published translation (`JundSources.exact`). Opened from My tools, search, Studio and a note's Aa ✓. Checks: tests/translate_test.py |
| `features.js` | Prayer times, morning brief, habits, focus timer and other tools |
| `nav.js` | The bottom bar: Today · Notes · Plan (the calendar, with one line to My plan) · Worship (the worship place; shown when chosen at the end of the welcome — `tabWorship`, switch in Tools) · Me, all the same size. The add sheet opens from the chat's ＋ (first row: add files to this chat). The Me screen (Studio, My tools, settings) and the back arrow on screens that are not tabs. The phone's back button goes back through screens (app.js `remember`/`popstate`) |
| `plan.js` | Plans and fair limits: Basic is free and runs only on the free daily AI allowance; the per-day and per-month counts, the plan card on Me and the plans page |
| `drawer.js`, `busy.js`, `mark.js`, `welcome.js`, `i18n.js` | Side menu like Claude's, opened by ☰ at the top of the tab screens: New chat, Studio card, past chats each with a one-line summary, projects, recent notes. The app starts a fresh chat when opened after 30 minutes and summarises the old one (assistant.js `summarize`), "working" spinner, the logo mark, the opening screen (Google, passkey, or continue without an account) and first-open questions (name, roles, languages, hours, what is hard, tools), Arabic interface |
| `report.js` | Problem reports and anonymous usage counts to the owner |
| `daily.js` | كلمة اليوم (word of the day): once a day on opening, a verse or a checked saying of the Companions and scholars (zuhd, taqwa, patience, trust), in the reader's language (`readLang`; English default, Arabic only shows al-Muyassar; sayings in en/ur/Roman Urdu/hi). The welcome asks for that language and interests |
| `picker.js` | Our own pop-ups: every drop-down list opens as a sheet in Mustatar's look (search when long); `JundAsk` (type to confirm), `JundSay` (a message); `alert` uses it too |
| `sw.js` | Offline opening and receiving shared files; change `CACHE` when shipping |
| `praytimes.js` | Prayer times worked out on the phone (`vendor/adhan.js`); `features.js` uses it |
| `vendor/` | Outside libraries kept in the project (PDF reader, MP3 maker, on-phone AI, video reader, HEIC photos) |
| `server/worker.js` | The server: AI routes, transcription, YouTube, reminders (Web Push), reports |
| `server/engine.js` | The free AI engine: which source does each job (Groq or Cloudflare), the fallback, "wait in line", the meter and the brake. Tested by `tests/engine_test.mjs` |
| `server/phone.js` | Reminders with the app closed for the browser version: one small store with its own alarm for each phone; the knock on the phone (Web Push). A phone from before moves over at its first visit. Checks: tests/reminders_test.py |
| `server/youtube.js` | YouTube links: Google's service hears the public video, 15 minutes at a time; the countries where it may not be offered; models that are used up, hang or fail rest (`askPart`, `hearPart`; the header `x-tried` of /youtube says what each answered). The jobs themselves are in `space.js` (`hearVideo`), the phone's side in `app.js` (`hearVideo`, `ytOnServer`, `ytMay`). Checks: tests/youtube_test.py |
| `server/space.js` | Accounts (passkeys, "Continue with Google") and each person's own private database (one Durable Object per person); sync, usage, delete my data |
| `android/` | The Android wrapper: the app in a web view, plus four home-screen widgets and reminders |

## Speed and safety of the page
The order of the opening: `#intro` and its styles (inside `index.html`) → `style.css` → `app.js` → `welcome.js` (a new person can read it now) → the
rest → `later.js`. `?intro=1` shows the whole opening, `?intro=2` the real rule (whole once a day, then short: `jn_introDay`).
`tests/opening_test.py` holds the opening to its limits (nothing from other companies, no question about the place, no jump, weight).
After changing a `<script>` written inside `index.html` or `note.html`, run `python3 tools/page_safety.py`: it writes the page's rule of
which code may run. `_headers` is read by Cloudflare. Long lists: `JN.dateText` (one formatter for each kind of date), `JN.whenCalm`
(work for a part that is not on the screen), and `content-visibility` at the end of `style.css`.

## Data

Notes live on the phone in the browser's storage (database `jund-notes` — the old name is kept on purpose,
because renaming it would lose people's notes). When signed in, `space` in `app.js` copies every lesson and
app data (calendar, habits, memorisation, studio, captions, assistant, About me and tools) to the person's own
database and back. `GOOGLE_CLIENT_ID` in `server/wrangler.toml` switches on "Continue with Google".

## Checking a change

```
python3 -m http.server 8765 &
python3 tests/app_test.py http://localhost:8765/
```

## The move to Cloudflare (step 2, part 4)

The app's home is `https://mustatar.dawajund.workers.dev`. The old address (`mustatar-app.github.io`, still published
by GitHub Pages) shows a "new address" banner that carries every note and setting to the new address
(`exportAll`/`importAll` in `app.js`). The Android app does the same once on its first start
(`MainActivity`: `?move=export` at the old address → `?move=import` at the new one), then opens only the new address.
Passkeys inside the Android app use the app's identity (`android:apk-key-hash:…`, accepted in `server/space.js`) and the
`get_login_creds` relation in `.well-known/assetlinks.json`.

## The free AI engine (server/engine.js)

| Job | First | Then | When all are full |
|---|---|---|---|
| Recordings into text | Whisper large-v3 on Groq (pieces up to 25 MB), then Whisper turbo on Groq | Whisper turbo on Cloudflare | `rate` (the app waits in line) or `quota` (used up today) |
| Notes, long text, page photos | Gemma 4 26B on Cloudflare | gpt-oss on Groq (only if it fits Groq's 8,000 tokens a minute); Qwen on Groq for 1–2 page photos | same |
| Assistant and voice | gpt-oss on Groq | Gemma 4 on Cloudflare | same |
| YouTube links | Gemini (the only Google use) | — | — |

Free allowances: Cloudflare 10,000 units a day for the whole account (the brake stops at 9,500; when the owner allows paying,
only paid plans go past it — free users never cost money); Groq, since its cut of 14 December 2026, 100 requests a day for each model, and 2 hours of sound a day (30 minutes an hour) for each of the two Whisper models. A Groq model that is full rests until the time Groq named (15 minutes at most) and is not asked meanwhile; the limits Groq writes on its answers are remembered (`learn` in engine.js, `limits` in the accounts database) and shown on the owner's page. The owner
view (Settings → Send feedback → owner) shows today's use against each allowance and sets the brake.

Recordings resume: `app.js` `hearFile` saves every heard piece in IndexedDB `mustatar-heard` (key: the recorder session id, or the picked file's name+size+date); a piece whose answer was cut off is asked again; a piece that keeps failing stops the job with "stopped at part N of M" and "Carry on" sends only the missing pieces. 1-minute pieces for every language. Checks: tests/resume_test.py.

Recordings heard on the server (signed in, when `/` says `jobs: true`): `app.js` `hearOnServer` cuts the sound, uploads the pieces to `/jobs/:id/piece` (parts ≤ 900 KB; an interrupted upload carries on via `/have`), starts the job and shows progress; the person's `UserSpace` Durable Object hears a few pieces per alarm (`JOB_BATCH`, default 4), waits in line when the free AI is full, keeps each piece's words and deletes its sound, and when all are heard leaves a due reminder in the person's Web Push record ("Your recording is transcribed"). The server starts with the first piece (`/start` early; `err = 'sending'` while it waits for more; `jobPiece` wakes it), so closing in the middle loses only the pieces not sent yet. Reopening the app picks up finished jobs (`resumeServerJobs`); the job is deleted once its notes are saved. If the server cannot take a recording, the phone does it as before. Checks: tests/jobs_test.py, tests/jobs_app_test.py, tests/closed_app_test.py (closing at every stage; the sign-in renewed, ended, and the newest copy winning).

Quran bookmarks sync one item each (`data:qmark:<s:a>`, newest wins per bookmark, removals kept as `del`) and the reading place as `data:qlast`, saved only when the reader settles (never while the page is redrawn or moved by the app). The old single `quran` item is merged once (`quranMigrated`). Checks: tests/quran_sync_test.py.

Me → Your field and My words (nav.js) shape the notes prompt (app.js `fieldAndWords`) and are sent to hearing as `words` (worker.js → engine.js `hear`, as the prompt). The result screen saves Word (.doc) as well as PDF. Recording shows a one-time consent note. Checks: tests/batch_test.py.

`import.js`: Bring your work (Me → Bring your work, or empty Notes): reads Google Keep Takeout, Evernote .enex, Notion zips, Word, Markdown, text and web pages on the phone (its own small zip reader, zip64 too) and saves each as an ordinary note under its label, tag or folder; importing twice never doubles. Also the backup file (Settings → Save a backup) with every list the app keeps, never the sign-in. New notes reads Word (.docx) through it.
`proof.js`: under a note made from a recording, how much was heard (minutes with speech, quiet minutes); "Where is this from?" on any note: tap a line to see the minute and the words it came from (▶ listen from there while the sound is kept), or plainly "not found" when it was added while writing. Runs on the phone with no AI. hearFile (app.js) keeps each piece's place in time as `timeline` and `heard` on the note. Checks: tests/proof_import_test.py.
`transcript.js`: the full transcript of a recording (a note's tools → Full transcript; Recordings → Full transcript): every word with the time of its sentence, tap to hear, search without the marks of letters, copy, text file, PDF. The times are `m` in each piece of `timeline` = [place in the words, second, …]: made in engine.js `tidyMarked`, sent by `/transcribe?marks=1` and by `/jobs/:id?text=1` (column `m` of `jtext`). Styles begin with `fw-` (`tr-` belongs to translate.js). Checks: tests/transcript_test.py.
`countdown.js`: countdowns on Today (Ramadan, last ten nights, Eid al-Fitr, Day of Arafah, Eid al-Adha, Islamic New Year, Ashura on Umm al-Qura dates worked out on the phone; exams from the calendar in the next 60 days; your own, once or every year) and timers (several, pause, +1 min) and a stopwatch with laps. A running timer shows at the top and goes to the phone's alarms (calendar.js nativeReminders / reminderList) so it rings with the app closed. Opened from the Today row, ＋ → Timer / Countdown, Me → Countdowns and timers, or the assistant ("timer" and "countdown" actions; it is told the exact dates). Checks: tests/countdown_test.py.
`mp4fix.js`: Studio videos are recorded by the phone as a fragmented MP4 (pieces, no total length); WhatsApp and some galleries then played or sent only the first ~3 seconds. `JundMp4.fix` rewrites it as one ordinary MP4 (ftyp, moov with the full length and sample tables, mdat) with the same picture and sound, before saving or sharing. Checks: tests/mp4fix_test.py.
`notes.js`: the Notes page. One head (`#nt-head`: title, one search, ✦ Ask, four tabs) that moves between the Notes screen and the Recordings screen; the tabs are All · My notes (keep.js) · Lessons (app.js `renderLibrary`) · Recordings (recordings.js, its own screen). All is one list by date of notes, lessons and recordings that have no notes yet. The chosen tab is kept in `notesTab`; the search box `#lib-search` feeds all four. `JN.openSubject(name)` opens a subject's lessons (the ☰ menu). Checks: tests/notes_page_test.py.
Letters: Inter (English) and Vazirmatn (Arabic, Urdu) are kept in `vendor/fonts` and need no internet; the variables are `--ui` and `--head`. Other letters to choose from are in `UI_FONTS` (app.js) and come from Google Fonts only when chosen. No words smaller than about 12px.
Two languages on one page: `JN.dirOf(text)` says from which side a line starts ('rtl', 'ltr' or ''), `JN.dirA(text, base)` writes the attribute, `JN.bidi(title)` keeps a person's title apart inside a sentence of the app. Never put `dir="auto"` on a box that holds several paragraphs. `JN.mushafMarks` / `JN.oldMarks`: the vowel signs of `data/quran.json` in standard Unicode. Selecting: only words (end of `style.css`). `--sky-now` (sky.js `tellColour`): the colour of the sky as it is seen, for bars that must hide what passes under them. Checks: tests/direction_test.py (opens every page in both languages and lists each line that faces the wrong way).
Pictures on notes (bg.js `style`): always in a band of their own at the bottom (`--pic`, `--pic-h`), never behind the words; only dots and lines are paper. Checks: tests/readable_test.py.
`keep.js`: My notes, like Google Keep (a tab of the Notes page): cards in two columns or a list, Keep's colours, pin, labels, checklists, voice notes (/transcribe), reminders (to the calendar), search, archive, bin (7 days) with Undo. Saved at once in IndexedDB 'mustatar-keep', synced as 'keep:<id>' items to the private space, and in the backup. Press and hold to pick notes → ✦ Work on them with AI: ask about them (a chat that answers only from them, assistant.js `withNotes` / `scope`), combine, summarise, to-do list, study file (New notes), quiz, explain, post, merge without AI, or your own request; the AI's result is always a new note. Imports (Keep, Evernote, Notion, Markdown, Word) now land here, with Keep's colours, pins and labels. The assistant also reads matching quick notes and can save a note ("note" action). Checks: tests/keep_test.py.
Today (assistant.js): the verse, the date, prayer and what is coming, the nearest countdown as one line, four shortcuts (Note, My notes, Studio, Record), then the chat. Every opening of the app starts a new, empty chat; the last one is kept in the ☰ list with its summary. The assistant has no message limit (plan.js).
Photos in My notes (keep.js): up to 12 per note, kept as JPEG ≤1600 px under ~0.9 MB in IndexedDB store 'images', synced as 'kimg:<id>' items, in the backup (keepImages); the card shows the first; the photo viewer has "Grab the text" (JundAttach.readScanBatch → /read-pages) and delete.
Share with a friend (keep.js → server/share.js, note.html): signed-in owner POSTs a cleaned copy (photos made smaller) → a long random id; each shared note is its own SharedNote Durable Object (SQLite). Edits PUT the latest a moment later; Stop sharing DELETEs it; only the owner can change it. note.html?id=… shows it to anyone with the link and "Save to my notes" writes it into that phone's My notes. Checks: tests/share_test.py (against the server on this machine).

The assistant's exam (`tests/ai_exam.py`): 47 real questions asked in the app and answered by the real AI, with strict marking. It needs the live server, so it runs in the live check: put the names of the questions in `tests/ai_exam_now.txt` (empty = all) on a branch, start `live-check.yml` on that branch, and remove the file before merging. Run it after every change to `brain.js`, `sources.js` or the choice of AI.
Which AI answers: ordinary messages go to gpt-oss on Groq first; the religion, letters, translations, minutes and feelings (`careful`) go to Gemma 4 on Cloudflare first, because its Arabic is better (about 65 units a message; the free day has 10,000), then to Groq.
`tests/classes_over_test.py`: one AI stumbles → the other is asked (assistant.js `orOther`, app.js `readStream`), lessons that are over leave for good (`end` action, brain.js `over`), and the words match what was done (`honest`).
`tests/never_orders_test.py`: only he gives orders. Words that others may have written (notes, lessons, files, pages) stand between marks with a number made new for each message (`JundBrain.fence`), the instructions say that they are only to be read (brain.js "ONLY HE GIVES ORDERS"; one line of the same in prompt.js, voice.js, keep.js and the web search in engine.js), and the app does an action only when his own message asked for that kind of thing (`JundBrain.his`; what was left out is said, `leftOut`). Ten attack sentences, also asked to the real AI (`orders-…` in ai_exam.py). 👎 → "Report this answer" sends the question and the answer to the owner (`JundReport.answer`); Google Play asks for such a button. The same test: a lesson he names by its title or subject is really put before the AI (assistant.js `context`, `about`), and a lesson he does not have is never made up.
`tests/inner_pages_test.py` opens every page inside the pages on a 360-wide phone, Arabic dark and English light: nothing wider than the phone, cut, squeezed or left in English. Add a page to its list when a new one is made. The small tiles of a lesson (Talk, Flashcards, Share…) are made by `JundHub.tile`; icons are in `hubs.js` `IC`.
`/research` with `steps: true` answers line by line (JSON per line: `{step:{search|found|write}}`, last line the answer; engine.js `readSteps`); `lookUp` in assistant.js reads it. A chat whose search goes on lives in `webChats`; `JundAssistant.chatState(id)` gives the dot in the ☰ list. Checks: tests/progress_test.py, tests/engine_test.mjs (18).
