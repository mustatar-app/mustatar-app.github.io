/* Mustatar — the parts of the app that the first screen does not need (Studio, the Mushaf, voice, study tools…) are fetched
   right after it is drawn, in this order. They are there a moment later, long before anyone reaches them; the first screen
   does not wait for them (24 December 2026: about a third of the weight of the first opening).
   A new file that Today does not need belongs here and in sw.js, not in index.html. JundLater.ready: when all have run. */
(() => {
'use strict';
const FILES = ['vendor/mp4box.all.min.js', 'mp4fix.js', 'mp4make.js', 'pdf.js', 'studio.js', 'translate.js', 'import.js', 'proof.js', 'transcript.js', 'goals.js', 'islam.js', 'vendor/geomag.js', 'qibla.js', 'mushaf.js', 'checkin.js', 'search.js', 'drive.js', 'study.js', 'voice.js', 'dictate.js', 'ical.js'];
let done; const ready = new Promise(r => { done = r; });
const add = src => new Promise(r => { const s = document.createElement('script'); s.src = src; s.async = false; s.onload = s.onerror = r; document.head.appendChild(s); });
const go = () => Promise.all(FILES.map(add)).then(() => { window.JundLater.all = true; done(); dispatchEvent(new Event('mustatar-later')); });
window.JundLater = { FILES, ready, all: false };
// after the first picture is on the glass, or at once when a screen of these was asked for by its address
if (/[?&](view|shared|job)=/.test(location.search)) go(); else requestAnimationFrame(() => setTimeout(go, 0));
})();
