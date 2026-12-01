/* Mustatar — the Qibla: the direction of the Kaaba from exactly where you are, as a calm compass.
   - Uses the phone's own location first (the prayer-times city is only a fallback): near Makkah the direction
     changes a lot from one district to another, so a city's centre is not enough.
   - The compass gives magnetic north; it is turned to true north for your place (World Magnetic Model 2025).
   - Corrects for a phone held sideways, smooths the needle, and asks for a figure-8 when the compass is unsure. */
(() => {
'use strict';
const J = window.JN; if (!J) return;
const { store } = J;
const A = () => window.ZadLang === 'ar', L = (en, ar) => A() ? ar : en;
const N = n => A() ? String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]) : String(n);
const KAABA = { lat: 21.422487, lon: 39.826206 };
const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
// the great-circle direction from a place to the Kaaba, in degrees from true north
function bearing(lat, lon) {
  const f1 = rad(lat), f2 = rad(KAABA.lat), dl = rad(KAABA.lon - lon);
  return (deg(Math.atan2(Math.sin(dl) * Math.cos(f2), Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl))) + 360) % 360;
}
function distanceKm(lat, lon) { const R = 6371, a = Math.sin(rad(KAABA.lat - lat) / 2) ** 2 + Math.cos(rad(lat)) * Math.cos(rad(KAABA.lat)) * Math.sin(rad(KAABA.lon - lon) / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(a)); }
const declination = (lat, lon) => { try { return window.JundGeomag?.declination(lat, lon) || 0; } catch { return 0; } };
const screenAngle = () => (screen.orientation && typeof screen.orientation.angle === 'number') ? screen.orientation.angle : (typeof window.orientation === 'number' ? window.orientation : 0);
const DIRS = { en: ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'], ar: ['الشمال', 'الشمال الشرقي', 'الشرق', 'الجنوب الشرقي', 'الجنوب', 'الجنوب الغربي', 'الغرب', 'الشمال الغربي'] };
const dirName = b => (A() ? DIRS.ar : DIRS.en)[Math.round(b / 45) % 8];

let geoAsked = 0;
function open() {
  const saved = store.get('prayerPlace', null);
  let place = store.get('qiblaHere', null);                       // the last precise fix (kept a day)
  if (place && Date.now() - (place.t || 0) > 864e5) place = null;
  if (!place && saved && saved.lat != null) place = { lat: saved.lat, lon: saved.lon, name: saved.name, city: !(saved.key === 'here'), acc: null };
  const d = document.createElement('dialog'); d.className = 'qb'; d.dir = A() ? 'rtl' : 'ltr'; d.setAttribute('data-noi18n', '');
  d.innerHTML = `<div class="tsb-top"><button type="button" class="az-tb" id="qb-x" aria-label="${L('Close', 'إغلاق')}">✕</button><b>${L('Qibla', 'القبلة')}</b><span></span></div>
    <div class="qb-dial" id="qb-dial"><div class="qb-rose" id="qb-rose">
        <span class="qb-n">${L('N', 'ش')}</span><span class="qb-e">${L('E', 'ق')}</span><span class="qb-s">${L('S', 'ج')}</span><span class="qb-w">${L('W', 'غ')}</span>
        <div class="qb-arrow" id="qb-arrow"><i></i><b>🕋</b></div></div>
      <div class="qb-phone" aria-hidden="true"></div></div>
    <p class="qb-big" id="qb-big">…</p>
    <p class="muted qb-how" id="qb-how"></p>
    <p class="qb-state" id="qb-state"></p>
    <div class="cf-b"><button type="button" class="ghost" id="qb-here">${L('Find my location again', 'حدّد موقعي من جديد')}</button><button type="button" class="primary" id="qb-compass">${L('Turn on the compass', 'شغّل البوصلة')}</button></div>
    <p class="muted fine qb-tip">${L('Hold the phone flat, screen up, away from metal, magnets and phone covers with magnets. If the needle seems wrong, move the phone in a figure 8 a few times.', 'أمسك الجوال مستويًا والشاشة للأعلى، بعيدًا عن المعادن والمغناطيس وأغطية الجوال الممغنطة. إن بدا السهم خاطئًا فحرّك الجوال على شكل الرقم ٨ عدة مرات.')}</p>`;
  document.body.appendChild(d); d.showModal();
  const $ = s => d.querySelector(s);
  let q = null, decl = 0, heading = null, sx = 0, sy = 0, live = false, stop = () => {}, lastBuzz = 0, jumps = [];
  const say = (id, t) => { const el = $(id); if (el) el.textContent = t; };
  function setPlace(p) {
    place = p; q = bearing(p.lat, p.lon); decl = declination(p.lat, p.lon);
    const km = distanceKm(p.lat, p.lon);
    $('#qb-arrow').style.transform = `rotate(${q.toFixed(1)}deg)`;
    say('#qb-big', km < 0.12 ? '🕋' : N(Math.round(q)) + '°');
    const where = p.city ? (p.name || L('your city', 'مدينتك')) : L('where you are', 'مكانك الآن') + (p.acc ? L(` (±${Math.round(p.acc)} m)`, ` (±${N(Math.round(p.acc))} م)`) : '');
    let how = km < 0.12 ? L('You are at the Kaaba.', 'أنت عند الكعبة.')
      : L(`From ${where}: ${Math.round(q)}° from true north, towards the ${dirName(q)}. ${Math.round(km).toLocaleString('en')} km to the Kaaba.`,
        `من ${where}: ${N(Math.round(q))}° من الشمال الحقيقي، جهة ${dirName(q)}. المسافة إلى الكعبة ${N(Math.round(km).toLocaleString('en'))} كم.`);
    if (p.city && km < 80) how += ' ' + L('You are close to Makkah, so the direction depends on your exact spot: allow location for a correct Qibla.', 'أنت قريب من مكة، فالاتجاه يختلف من حيّ إلى حيّ: اسمح بالموقع ليكون الاتجاه صحيحًا.');
    else if (p.city) how += ' ' + L('(Based on your prayer-times city. Allow location for your exact spot.)', '(بحسب مدينة أوقات الصلاة. اسمح بالموقع لمكانك الدقيق.)');
    say('#qb-how', how);
  }
  function locate(force) {
    if (!navigator.geolocation) { if (!place) say('#qb-how', L('Choose your city in prayer times, or allow location.', 'اختر مدينتك في أوقات الصلاة، أو اسمح بالموقع.')); return; }
    if (!force && Date.now() - geoAsked < 3000) return; geoAsked = Date.now();
    say('#qb-state', L('Finding where you are…', 'جارٍ تحديد مكانك…'));
    navigator.geolocation.getCurrentPosition(pos => {
      const { latitude: lat, longitude: lon, accuracy: acc } = pos.coords;
      const p = { lat, lon, acc, city: false, t: Date.now() };
      store.set('qiblaHere', p); setPlace(p); say('#qb-state', heading == null ? '' : $('#qb-state').textContent);
      if (acc > 500) say('#qb-state', L('Your location is rough. Step outside or turn on GPS for a better reading.', 'موقعك تقريبي. اخرج إلى مكان مفتوح أو شغّل GPS لقراءة أدق.'));
    }, () => {
      say('#qb-state', '');
      if (!place) { say('#qb-big', '?'); say('#qb-how', L('Location was not allowed. Choose your city in prayer times, or allow location.', 'لم يُسمح بالموقع. اختر مدينتك في أوقات الصلاة، أو اسمح بالموقع.')); }
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  }
  const onTurn = e => {
    if (q == null) return;
    let h = null, sure = true;
    if (e.webkitCompassHeading != null) { h = e.webkitCompassHeading; if (e.webkitCompassAccuracy != null && (e.webkitCompassAccuracy < 0 || e.webkitCompassAccuracy > 25)) sure = false; }
    else if ((e.type === 'deviceorientationabsolute' || e.absolute === true) && e.alpha != null) h = 360 - e.alpha;
    if (h == null) return;
    if (e.webkitCompassHeading == null) h += screenAngle();          // iOS already allows for a sideways phone
    h = (h + decl + 720) % 360;                                        // magnetic north → true north
    // smooth the needle (averaging the direction, not the number, so 359° and 1° do not fight)
    const k = heading == null ? 1 : 0.18;
    sx = sx * (1 - k) + Math.cos(rad(h)) * k; sy = sy * (1 - k) + Math.sin(rad(h)) * k;
    const prev = heading; heading = (deg(Math.atan2(sy, sx)) + 360) % 360;
    // a compass that jumps around while the phone is still needs calibrating
    if (prev != null) { jumps.push(Math.abs(((h - prev + 540) % 360) - 180)); if (jumps.length > 40) jumps.shift(); }
    const shaky = jumps.length >= 30 && jumps.reduce((a, b) => a + b, 0) / jumps.length > 25;
    $('#qb-rose').style.transform = `rotate(${-heading}deg)`;
    const off = ((q - heading + 540) % 360) - 180, on = Math.abs(off) < 5;
    $('#qb-dial').classList.toggle('on', on);
    if (on && Date.now() - lastBuzz > 1500) { navigator.vibrate?.(30); lastBuzz = Date.now(); }
    say('#qb-state', !sure || shaky ? L('The compass is unsure: move the phone in a figure 8, away from metal.', 'البوصلة غير متأكدة: حرّك الجوال على شكل ٨، بعيدًا عن المعادن.')
      : on ? L('✓ You are facing the Qibla', '✓ أنت متجه إلى القبلة')
      : Math.abs(off) < 45 ? (off > 0 ? L(`Turn right ${Math.round(off)}°`, `استدر يمينًا ${N(Math.round(off))}°`) : L(`Turn left ${Math.round(-off)}°`, `استدر يسارًا ${N(Math.round(-off))}°`))
      : L('Turn until the Kaaba is at the top', 'استدر حتى تصير الكعبة في الأعلى'));
    if (!live) { const bt = $('#qb-compass'); bt.textContent = L('Compass on', 'البوصلة تعمل'); bt.disabled = true; }
    live = true;
  };
  let attached = false;
  async function compass(auto) {
    // iPhones need a tap and a yes; some Android browsers also offer the question. Either way, listen, and judge by
    // whether readings actually arrive.
    try { if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') await DeviceOrientationEvent.requestPermission(); } catch {}
    if (!attached) {
      attached = true;
      // one source only: true-north readings where the phone has them. Mixing in the ordinary "orientation" readings,
      // which on some phones are relative and drift, made the needle right at first and then slowly wander off.
      const evs = 'ondeviceorientationabsolute' in window ? ['deviceorientationabsolute'] : ['deviceorientation'];
      evs.forEach(ev => addEventListener(ev, onTurn)); stop = () => evs.forEach(ev => removeEventListener(ev, onTurn));
    }
    setTimeout(() => { if (live) return; say('#qb-state', auto ? L('Tap “Turn on the compass” to let the needle follow you.', 'اضغط «شغّل البوصلة» ليتبعك السهم.') : L('No compass reading from this phone. Face the degrees shown, from north.', 'لا قراءة من بوصلة هذا الجهاز. اتجه بالدرجة الظاهرة من الشمال.')); }, 3000);
  }
  if (place) setPlace(place);
  locate(true);
  // start the compass at once where the phone allows it without a tap (Android); iPhones wait for the button
  compass(true);
  $('#qb-compass').onclick = () => compass(false);
  $('#qb-here').onclick = () => locate(true);
  $('#qb-x').onclick = () => d.close();
  d.addEventListener('close', () => { stop(); d.remove(); });
}
window.JundQibla = { open, bearing, distanceKm, declination };
})();
