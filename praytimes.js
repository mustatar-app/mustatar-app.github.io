/* Mustatar — prayer times worked out on the phone from the sun, so they never wait for the internet.
   Saudi Arabia: Umm al-Qura (Isha 90 minutes after Maghrib, 120 in Ramadan), the same as the official timetable.
   Elsewhere: the rule the local authority uses. When the online timetable was read once for a place, its own rule
   (angles, high-latitude rule) is remembered and used here, so the times do not jump when the internet is off. */
(() => {
'use strict';
const A = window.adhan; if (!A) return;
const M = A.CalculationMethod, H = A.HighLatitudeRule;
const inSaudi = p => p.lat > 16 && p.lat < 32.5 && p.lon > 34.5 && p.lon < 55.7 && (/riyadh/i.test(zoneOf(p)) || p.key !== 'here');
const phoneZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } };
// the clock of the place: a Saudi city keeps its own clock wherever the phone is
function zoneOf(p) { return p.key && p.key !== 'here' ? 'Asia/Riyadh' : p.zone || phoneZone(); }
const BY_ZONE = [[/Riyadh|Aden/, 'UmmAlQura'], [/Dubai|Muscat/, 'Dubai'], [/Qatar|Bahrain/, 'Qatar'], [/Kuwait/, 'Kuwait'], [/Istanbul/, 'Turkey'], [/Tehran/, 'Tehran'],
  [/Karachi|Kolkata|Calcutta|Dhaka|Kabul|Colombo|Kathmandu|Katmandu/, 'Karachi'], [/Jakarta|Pontianak|Makassar|Jayapura|Kuala_Lumpur|Kuching|Singapore|Brunei/, 'Singapore'],
  [/^Africa\/|Damascus|Beirut|Baghdad|Amman|Jerusalem|Gaza|Hebron/, 'Egyptian'], [/^America\/|Honolulu/, 'NorthAmerica']];
function params(p, c) {
  if (inSaudi(p)) return M.UmmAlQura();
  const r = p.rule;   // the rule read from the online timetable of this place
  if (r && r.f > 0) {
    const x = new A.CalculationParameters('Other', r.f, r.i || 0, r.min || 0);
    x.highLatitudeRule = { ANGLE_BASED: H.TwilightAngle, ONE_SEVENTH: H.SeventhOfTheNight, MIDDLE_OF_THE_NIGHT: H.MiddleOfTheNight }[r.high] || H.recommended(c);
    return x;
  }
  const x = M[(BY_ZONE.find(([z]) => z.test(zoneOf(p))) || [, 'MuslimWorldLeague'])[1]]();
  x.highLatitudeRule = H.recommended(c); return x;
}
const cache = new Map();
// '2026-12-22' + a place → { Fajr: '05:33', Sunrise, Dhuhr, Asr, Maghrib, Isha } on the clock of that place (null near the poles)
function day(dateStr, p, ramadan) {
  const k = [dateStr, p.lat, p.lon, zoneOf(p), JSON.stringify(p.rule || 0), ramadan].join('|'); if (cache.has(k)) return cache.get(k);
  let out = null;
  try {
    const [y, m, d] = dateStr.split('-').map(Number), c = new A.Coordinates(p.lat, p.lon), x = params(p, c);
    if (inSaudi(p) && ramadan) x.adjustments.isha = 30;
    x.polarCircleResolution = A.PolarCircleResolution.AqrabBalad;
    const t = new A.PrayerTimes(c, new Date(y, m - 1, d), x), f = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: zoneOf(p) });
    out = Object.fromEntries([['Fajr', t.fajr], ['Sunrise', t.sunrise], ['Dhuhr', t.dhuhr], ['Asr', t.asr], ['Maghrib', t.maghrib], ['Isha', t.isha]].map(([n, v]) => { if (!(v > 0)) throw new Error('no ' + n); return [n, f.format(v)]; }));
  } catch { out = null; }
  if (cache.size > 800) cache.clear(); cache.set(k, out); return out;
}
// the rule inside the online timetable's answer
function ruleOf(meta) {
  const q = meta?.method?.params, min = /min/.test(String(q?.Isha)) ? parseInt(q.Isha, 10) : 0;
  return q && +q.Fajr > 0 ? { f: +q.Fajr, i: min ? 0 : +q.Isha || 0, min, high: meta.latitudeAdjustmentMethod || '' } : null;
}
window.JundPray = { day, inSaudi, ruleOf, zoneOf };
})();
