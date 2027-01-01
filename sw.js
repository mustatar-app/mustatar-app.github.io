// Opens the app from the copy kept on the phone, at once, with any internet or none; receives what other apps share.
// How a new version arrives: this file changes (a new CACHE number) → the phone fetches the whole new set in the
// background → it takes over, and app.js reloads at a calm moment. So every release needs a new number here
// (tests/release_check.py refuses a change without one).
const CACHE = 'jn-app-v187';
const FILES = ['./', 'style.css', 'app.js', 'scan-ocr.js', 'prompt.js', 'subjects.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'quran.js', 'data/quran.json', 'sources.js', 'brain.js', 'nature.js', 'sky.js', 'data/hadith.json', 'data/hadith-en.json', 'vendor/pdfjs/pdf.min.mjs', 'vendor/pdfjs/pdf.worker.min.mjs', 'media.js', 'vendor/mp4box.all.min.js', 'calendar.js', 'studio.js', 'assistant.js', 'vendor/adhan.js', 'praytimes.js', 'features.js', 'study.js', 'reminders.js', 'recorder.js', 'rec-worker.js', 'vendor/lame.min.js', 'i18n.js', 'native.js', 'voice.js', 'report.js', 'welcome.js', 'attach.js', 'drawer.js', 'dictate.js', 'mark.js', 'ical.js', 'busy.js', 'inbox.js', 'notes.js', 'thumbs.js', 'recordings.js', 'work.js', 'pending.js', 'plan.js', 'nav.js', 'later.js', 'vendor/fonts/amiri-ar-400.woff2', 'vendor/fonts/amiri-ar-700.woff2', 'vendor/fonts/scheherazade-ar-400.woff2', 'vendor/fonts/scheherazade-ar-700.woff2', 'keep.js', 'import.js', 'proof.js', 'transcript.js', 'countdown.js', 'brief.js', 'habits.js', 'goals.js', 'adhkar.js', 'rescue.js', 'islam.js', 'hubs.js', 'qibla.js', 'vendor/geomag.js', 'mushaf.js', 'daily.js', 'picker.js', 'vendor/fonts/amiri-quran.woff2', 'vendor/fonts/inter.woff2', 'vendor/fonts/inter-ext.woff2', 'vendor/fonts/vazirmatn.woff2', 'data/q/meta.json', 'data/mushaf.json', 'hisn.json', 'checkin.js', 'search.js', 'alarm.js', 'drive.js', 'bg.js', 'phone.js', 'mp4fix.js', 'mp4make.js', 'translate.js', 'pdf.js', 'icon-maskable-512.png'];

self.addEventListener('install', e => {
  // straight from the server, never from the browser's own memory: the new set must be whole and new
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('jn-app-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin === location.origin && url.pathname.startsWith('/__mustatar_share/')) return;
  // Share target: text or a .txt file sent from the recorder app
  if (e.request.method === 'POST' && url.pathname.endsWith('/share')) {
    e.respondWith((async () => {
      const form = await e.request.formData();
      const files = form.getAll('file').filter(f => typeof f !== 'string' && f.size);
      const token = crypto.randomUUID();
      const prefix = 'share-' + token;
      const c = await caches.open('jn-share');
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const type = file.type || (/\.pdf$/i.test(file.name) ? 'application/pdf' : 'application/octet-stream');
        await c.put(prefix + '-' + i, new Response(file, { headers: { 'content-type': type, 'x-name': encodeURIComponent(file.name || 'file') } }));
      }
      await c.put(prefix + '-meta', new Response(JSON.stringify({
        text: String(form.get('text') || ''), title: String(form.get('title') || ''), count: files.length
      })));
      return Response.redirect(new URL('./?shared=' + token, e.request.url).href, 303);
    })());
    return;
  }
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // the printed Mushaf's fonts and pages never change: kept in their own store (not emptied by app updates), read from it first
  if (url.pathname.includes('/mushaf/fonts/') || url.pathname.endsWith('/data/mushaf.json')) {
    e.respondWith(caches.open('jn-mushaf-1').then(c => c.match(e.request).then(hit => hit || caches.match(e.request).then(pre => pre || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; })))));
    return;
  }
  // the app itself: from the phone, at once
  if (OWN.has(url.pathname)) {
    e.respondWith(caches.open(CACHE).then(c => c.match(url.origin + url.pathname.replace(/index\.html$/, ''))).then(hit => hit || fresh(e.request)));
    return;
  }
  e.respondWith(fresh(e.request));
});
const OWN = new Set(FILES.map(f => new URL(f, self.registration?.scope || location.href).pathname));
OWN.add(new URL('index.html', self.registration?.scope || location.href).pathname);
// everything else (translations, tafsir, the server's address, other pages): the newest, and the kept copy when the
// internet is off or gives no answer in 4 seconds
async function fresh(req) {
  const kept = await caches.match(req, { ignoreSearch: true });
  const net = fetch(req, { cache: 'no-cache' }).then(r => {
    if (r.ok && r.status === 200) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {}); }
    return r;
  });
  if (!kept) return net.catch(async err => { if (req.mode === 'navigate') return (await caches.match('./')) || Promise.reject(err); throw err; });
  net.catch(() => {});
  return Promise.race([net.then(r => r.ok ? r : kept), new Promise(res => setTimeout(() => res(kept), 4000))]).catch(() => kept);
}

// tapping a reminder opens the app on the calendar
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const w = list.find(c => 'focus' in c);
    return w ? w.focus() : self.clients.openWindow('./?view=calendar');
  }));
});

// a reminder while the app is closed: the server wakes us, we ask it what is due and show it
self.addEventListener('push', e => {
  e.waitUntil((async () => {
    let due = [];
    try {
      const c = await caches.open('jn-push');
      const id = await (await c.match('id'))?.text(), base = await (await c.match('server'))?.text();
      if (id && base) due = (await (await fetch(`${base}/push/due?id=${id}`, { cache: 'no-store' })).json()).due || [];
    } catch {}
    // what was shown before (even if dismissed) is never shown again
    const c = await caches.open('jn-push');
    const seen = new Set(JSON.parse(await (await c.match('seen'))?.text().catch(() => '[]') || '[]'));
    const fresh = due.filter(d => !seen.has(d.tag));
    if (!fresh.length) { if (!due.length) return self.registration.showNotification('Mustatar', { body: 'You have a reminder.', icon: 'icon-192.png', tag: 'daftar' }); return; }
    for (const d of fresh) {
      const alarm = /^al-/.test(d.tag);
      await self.registration.showNotification(d.title, { body: d.body, tag: d.tag, icon: 'icon-192.png', badge: 'icon-192.png', renotify: true,
        requireInteraction: alarm, vibrate: alarm ? [800, 400, 800, 400, 800, 400, 800] : [200, 100, 200] });
      seen.add(d.tag);
    }
    await c.put('seen', new Response(JSON.stringify([...seen].slice(-300))));
  })());
});

