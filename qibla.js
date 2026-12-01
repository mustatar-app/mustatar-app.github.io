/* Mustatar — the Qibla: the direction of the Kaaba from where you are, as a calm compass.
   Uses the place set for prayer times (or the phone's location), and the phone's compass when it has one. */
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

function open() {
  const p = store.get('prayerPlace', null) || { name: 'Makkah', lat: 21.4225, lon: 39.8262 };
  const q = bearing(p.lat, p.lon), km = Math.round(distanceKm(p.lat, p.lon));
  const d = document.createElement('dialog'); d.className = 'qb'; d.dir = A() ? 'rtl' : 'ltr'; d.setAttribute('data-noi18n', '');
  d.innerHTML = `<div class="tsb-top"><button type="button" class="az-tb" id="qb-x" aria-label="${L('Close', 'إغلاق')}">✕</button><b>${L('Qibla', 'القبلة')}</b><span></span></div>
    <div class="qb-dial" id="qb-dial"><div class="qb-rose" id="qb-rose">
        <span class="qb-n">N</span><span class="qb-e">E</span><span class="qb-s">S</span><span class="qb-w">W</span>
        <div class="qb-arrow" style="transform:rotate(${q.toFixed(1)}deg)"><i></i><b>🕋</b></div></div>
      <div class="qb-phone" aria-hidden="true"></div></div>
    <p class="qb-big">${km < 1 ? '🕋' : N(Math.round(q)) + '°'}</p>
    <p class="muted qb-how" id="qb-how">${km < 1 ? L('You are at the Kaaba.', 'أنت عند الكعبة.') : L(`From ${p.name || 'your place'}: turn ${Math.round(q)}° from north. ${km.toLocaleString()} km to Makkah.`, `من ${p.name || 'مكانك'}: اتجه ${N(Math.round(q))}° من الشمال. المسافة إلى مكة ${N(km.toLocaleString('en'))} كم.`)}</p>
    <div class="cf-b"><button type="button" class="ghost" id="qb-here">${L('Use where I am now', 'استخدم مكاني الآن')}</button><button type="button" class="primary" id="qb-compass">${L('Turn on the compass', 'شغّل البوصلة')}</button></div>
    <p class="muted fine qb-tip">${L('Hold the phone flat, away from metal and magnets.', 'أمسك الجوال مستويًا، بعيدًا عن المعادن والمغناطيس.')}</p>`;
  document.body.appendChild(d); d.showModal();
  let heading = null, stop = () => {};
  const rose = d.querySelector('#qb-rose');
  const onTurn = e => {
    let h = e.webkitCompassHeading != null ? e.webkitCompassHeading : (e.absolute || e.type === 'deviceorientationabsolute') && e.alpha != null ? 360 - e.alpha : null;
    if (h == null) return;
    heading = h; rose.style.transform = `rotate(${-h}deg)`;
    const off = Math.abs(((q - h + 540) % 360) - 180);
    d.querySelector('#qb-dial').classList.toggle('on', off < 6);
    if (off < 6) navigator.vibrate?.(8);
  };
  d.querySelector('#qb-compass').onclick = async () => {
    try { if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') { const ok = await DeviceOrientationEvent.requestPermission(); if (ok !== 'granted') throw 0; } } catch { d.querySelector('#qb-how').textContent = L('The compass was not allowed. Use the degrees above with any compass.', 'لم يُسمح بالبوصلة. استخدم الدرجة أعلاه مع أي بوصلة.'); return; }
    const ev = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
    addEventListener(ev, onTurn); stop = () => removeEventListener(ev, onTurn);
    d.querySelector('#qb-compass').textContent = L('Compass on', 'البوصلة تعمل');
    setTimeout(() => { if (heading == null) d.querySelector('#qb-how').textContent = L('This device has no compass. Face the degrees shown, from north.', 'هذا الجهاز بلا بوصلة. اتجه بالدرجة الظاهرة من الشمال.'); }, 2500);
  };
  d.querySelector('#qb-here').onclick = () => navigator.geolocation?.getCurrentPosition(pos => {
    const { latitude: lat, longitude: lon } = pos.coords;
    store.set('prayerPlace', { ...(store.get('prayerPlace', {}) || {}), key: 'here', lat, lon, named: false, name: L('My location', 'موقعي') });
    d.close(); open();
  }, () => { d.querySelector('#qb-how').textContent = L('Location was not allowed.', 'لم يُسمح بالموقع.'); });
  d.querySelector('#qb-x').onclick = () => d.close();
  d.addEventListener('close', () => { stop(); d.remove(); });
}
window.JundQibla = { open, bearing };
})();
