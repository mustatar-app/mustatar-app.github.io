/* Reminders while the app is closed, for people who use Mustatar in a browser or from the home screen (the Android app
   rings by itself and never comes here).

   Each phone has its OWN small store (one Durable Object per phone) with its own alarm clock: it sleeps, costs nothing,
   and wakes only when a reminder of that phone is due. Before 24 December 2026 all phones were read again every minute
   from one shared store, and its free allowance would have ended at about 65 phones, stopping reminders for everybody.
   What is kept: the browser's notification address, and the time and words of the coming reminders (at most 200). */
import { DurableObject } from 'cloudflare:workers';

const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
let keys = null;                               // the server's own signing key for notifications: read once, then kept
export async function vapid(env) {
  if (keys) return keys;
  let k = await env.PUSH.get('vapid', 'json');
  if (!k) {
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    k = { priv: await crypto.subtle.exportKey('jwk', pair.privateKey), pub: b64u(await crypto.subtle.exportKey('raw', pair.publicKey)) };
    await env.PUSH.put('vapid', JSON.stringify(k));
  }
  return keys = k;
}
// a knock on the phone (no words inside): the app then asks what is due and shows it
export async function sendPush(env, sub) {
  const k = await vapid(env), at = new URL(sub.endpoint), enc = o => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const unsigned = enc({ typ: 'JWT', alg: 'ES256' }) + '.' + enc({ aud: at.origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'https://mustatar-app.github.io/' });
  const key = await crypto.subtle.importKey('jwk', k.priv, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(unsigned));
  // PUSH_BASE: only in tests on this machine, in place of the browser's own notification service
  return fetch(env.PUSH_BASE ? env.PUSH_BASE + at.pathname : sub.endpoint, { method: 'POST', headers: { TTL: '3600', Urgency: 'high', Authorization: `vapid t=${unsigned}.${b64u(sig)}, k=${k.pub}`, 'Content-Length': '0' }, redirect: 'manual' });
}

const HALF_HOUR = 30 * 60e3, MONTH = 30 * 864e5;
export const phoneId = id => /^[a-f0-9]{16,64}$/.test(id || '');
export const phone = (env, id) => env.PHONES && phoneId(id) ? env.PHONES.get(env.PHONES.idFromName('phone:' + id)) : null;
const tidy = r => ({ at: +r.at || 0, title: String(r.title || '').slice(0, 120), body: String(r.body || '').slice(0, 200), tag: String(r.tag || '').slice(0, 80), ...(r.url ? { url: String(r.url).slice(0, 80) } : {}) });

export class Phone extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.s = ctx.storage; }
  async rec() { return this.kept ??= await this.s.get('rec') || null; }
  async keep(rec) {
    // written only when something changed: each write counts
    const now = JSON.stringify(rec); if (now === this.last) return;
    this.kept = rec; this.last = now; await this.s.put('rec', rec);
  }
  // the phone sends its coming reminders; what was already shown stays shown
  async sync({ sub, reminders }) {
    const old = await this.rec(), sent = new Set((old?.reminders || []).filter(r => r.sent).map(r => r.tag)), now = Date.now();
    this.last ??= old ? JSON.stringify(old) : '';
    const extra = (old?.reminders || []).filter(r => r.own && !r.sent && r.at > now - HALF_HOUR);   // the server's own news ("your recording is ready") not yet told
    const list = [...(Array.isArray(reminders) ? reminders : []).slice(0, 200).map(r => { const x = tidy(r); return { ...x, sent: sent.has(x.tag) }; }).filter(r => r.at > now - 6 * 3600e3), ...extra];
    await this.keep({ sub: { endpoint: sub.endpoint, keys: sub.keys }, reminders: list, seen: now }); await this.plan();
    return { ok: true, count: list.length, first: !old };
  }
  // what the phone shows when it is woken
  async due() { const r = await this.rec(), now = Date.now(); return r ? r.reminders.filter(x => x.at <= now + 60e3 && x.at > now - HALF_HOUR) : null; }
  // the server's own news for this phone, told now
  async tell(reminder) {
    const r = await this.rec(); if (!r) return false;
    const x = { ...tidy(reminder), at: Date.now(), sent: false, own: true };
    await this.keep({ ...r, reminders: [...r.reminders.filter(y => y.tag !== x.tag), x] }); await this.alarm(); return true;
  }
  async test() {
    const r = await this.rec(); if (!r) return null;
    await this.keep({ ...r, reminders: [...r.reminders.filter(y => !y.tag.startsWith('test-')), { at: Date.now(), title: 'Test reminder', body: 'Reminders work even when Mustatar is closed.', tag: 'test-' + Date.now(), sent: true }] });
    const p = await sendPush(this.env, r.sub).catch(() => null); return { ok: !!p?.ok, status: p?.status || 0 };
  }
  // notifications were switched off, or the phone has not been seen for a month: nothing of it stays here
  async forget() { this.kept = undefined; this.last = undefined; await this.s.deleteAlarm(); await this.s.deleteAll(); return { ok: true }; }
  // the next time to wake: the first reminder that was not shown yet, or the day to forget the phone
  async plan(after = 0) {
    const r = await this.rec(), now = Date.now(), t = (r?.reminders || []).filter(x => !x.sent && x.at > now - HALF_HOUR).reduce((m, x) => Math.min(m, x.at), Infinity), was = await this.s.getAlarm();
    if (!r) return;
    const at = Math.max(Math.min(t, (r.seen || now) + MONTH), now + Math.max(500, after)); if (was !== at) await this.s.setAlarm(at);
  }
  async alarm() {
    const r = await this.rec(); if (!r) return;
    if (Date.now() - (r.seen || Date.now()) >= MONTH) return this.forget();
    const now = Date.now(), due = r.reminders.filter(x => !x.sent && x.at <= now + 30e3 && x.at > now - HALF_HOUR);
    if (due.length) {
      const p = await sendPush(this.env, r.sub).catch(() => null);
      if (p && (p.status === 404 || p.status === 410)) return this.forget();   // the person switched notifications off
      if (!p?.ok) return this.plan(60e3);   // the notification service did not take it: again in a minute, for half an hour
      const told = new Set(due.map(x => x.tag)); await this.keep({ ...r, reminders: r.reminders.filter(x => x.at > now - 6 * 3600e3).map(x => told.has(x.tag) ? { ...x, sent: true } : x) });
    }
    return this.plan();
  }
}
