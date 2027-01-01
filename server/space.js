// Accounts and each person's own private space.
//
//   Each person's notes, tasks, habits, boards and settings live in their OWN small database: one
//   Durable Object with SQLite per person (class UserSpace). Nobody's data is mixed with anyone else's,
//   and one busy person never slows anyone else down.
//   Sign-in details (passkeys) live in one small Accounts database. A signed-in person gets a session
//   token signed by the server, so ordinary requests never need to look anything up.
//
//   POST /auth/passkey/register/start   → options for making a passkey (new account, or a new device)
//   POST /auth/passkey/register/finish  → checks the passkey, makes the account, returns a session
//   POST /auth/passkey/login/start      → options for signing in with any saved passkey
//   POST /auth/passkey/login/finish     → checks it, returns a session
//   GET  /auth/me                       → who is signed in
//   GET  /space/pull?since=N            → everything changed since N (in pages)
//   POST /space/push                    → save changes (the newest change of each item wins)
//   GET  /space/usage                   → how much space is used, and the limit
//   POST /space/delete-all              → "delete my data": the space and the account, for good

import { DurableObject } from 'cloudflare:workers';
import * as AI from './engine.js';
import * as YT from './youtube.js';
import { phone } from './phone.js';
import {
  generateRegistrationOptions, verifyRegistrationResponse,
  generateAuthenticationOptions, verifyAuthenticationResponse,
} from '@simplewebauthn/server';

const SESSION_DAYS = 90;
const FLOW_MINUTES = 5;
const MAX_ITEM = 1_000_000;            // bytes of one item (one note, one task…)
const MAX_PUSH = 500;                  // items per request
const PAGE = 500;                      // items per pull page
const SPACE_LIMIT = 100 * 1024 * 1024; // free plan: 100 MB of text per person
const JOB_PENDING_MAX = 200 * 1024 * 1024;   // sound waiting to be heard, per person (each piece is deleted once heard)
const JOB_CHUNK = 1_000_000;                   // one uploaded part of a piece (a database row holds up to 2 MB)
const KINDS = /^[a-z][a-z0-9_-]{0,31}$/;
// passkeys made inside the Android app carry the app's identity instead of a web address
const ANDROID_ORIGINS = ['android:apk-key-hash:nJ8TYGIV2h5a7op5cG45zI-U5HOGovC0_fmoOEWoq4g'];
const IDS = /^[A-Za-z0-9_.:-]{1,128}$/;

const enc = new TextEncoder();
const b64u = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const randomId = (n = 16) => b64u(crypto.getRandomValues(new Uint8Array(n)));

/* ---------------- each person's own database ---------------- */
const AT_ONCE = 3;   // pieces of a recording heard at the same time
export class UserSpace extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.setup();
  }
  setup() {
    this.sql.exec(`CREATE TABLE IF NOT EXISTS items (
      id TEXT PRIMARY KEY, kind TEXT NOT NULL, data TEXT NOT NULL,
      updated INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, seq INTEGER NOT NULL, size INTEGER NOT NULL)`);
    this.sql.exec('CREATE INDEX IF NOT EXISTS items_seq ON items(seq)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)');
    // recordings heard on the server, so the work goes on when the app is closed (see "jobs" below)
    this.sql.exec(`CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY, created INTEGER NOT NULL, state TEXT NOT NULL, n INTEGER NOT NULL,
      done INTEGER NOT NULL DEFAULT 0, title TEXT NOT NULL, meta TEXT NOT NULL, err TEXT NOT NULL DEFAULT '', wait INTEGER NOT NULL DEFAULT 0,
      tries INTEGER NOT NULL DEFAULT 0, finished INTEGER NOT NULL DEFAULT 0)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS jpieces (job TEXT NOT NULL, idx INTEGER NOT NULL, part INTEGER NOT NULL, parts INTEGER NOT NULL,
      mime TEXT NOT NULL, s REAL NOT NULL, e REAL NOT NULL, bytes BLOB NOT NULL, PRIMARY KEY (job, idx, part))`);
    this.sql.exec('CREATE TABLE IF NOT EXISTS jtext (job TEXT NOT NULL, idx INTEGER NOT NULL, s REAL NOT NULL, e REAL NOT NULL, t TEXT NOT NULL, PRIMARY KEY (job, idx))');
    // where each sentence of a piece begins (1 January 2027); a database made before gets the column here
    if (!this.sql.exec('PRAGMA table_info(jtext)').toArray().some(c => c.name === 'm')) this.sql.exec("ALTER TABLE jtext ADD COLUMN m TEXT NOT NULL DEFAULT ''");
  }
  meta(k, v) {
    if (v === undefined) return this.sql.exec('SELECT v FROM meta WHERE k = ?', k).toArray()[0]?.v;
    this.sql.exec('INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v', k, String(v));
  }
  closed() { return this.meta('closed') === '1'; }   // the person deleted their account
  used() { return this.sql.exec('SELECT COALESCE(SUM(size), 0) AS n, COUNT(*) AS c FROM items WHERE deleted = 0').toArray()[0]; }

  // changes: [{ id, kind, data, updated, deleted }]. For each item the newest "updated" wins.
  push(changes, limit = SPACE_LIMIT) {
    if (this.closed()) return { closed: true };
    let seq = Number(this.meta('seq') || 0), saved = 0, skipped = 0;
    const room = limit - this.used().n;
    let grow = 0;
    for (const c of changes) {
      const old = this.sql.exec('SELECT updated, size, deleted FROM items WHERE id = ?', c.id).toArray()[0];
      if (old && old.updated >= c.updated) { skipped++; continue; }
      const data = c.deleted ? '' : c.data;
      const size = enc.encode(data).length;
      grow += size - (old && !old.deleted ? old.size : 0);
      if (grow > room && !c.deleted) return { ok: false, error: 'full', saved, skipped, seq };
      seq++;
      this.sql.exec(`INSERT INTO items (id, kind, data, updated, deleted, seq, size) VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET kind = excluded.kind, data = excluded.data, updated = excluded.updated,
        deleted = excluded.deleted, seq = excluded.seq, size = excluded.size`,
        c.id, c.kind, data, c.updated, c.deleted ? 1 : 0, seq, size);
      saved++;
    }
    this.meta('seq', seq);
    return { ok: true, saved, skipped, seq };
  }
  pull(since) {
    if (this.closed()) return { closed: true };
    const rows = this.sql.exec('SELECT id, kind, data, updated, deleted, seq FROM items WHERE seq > ? ORDER BY seq LIMIT ?', since, PAGE + 1).toArray();
    const more = rows.length > PAGE;
    const items = rows.slice(0, PAGE).map(r => ({ id: r.id, kind: r.kind, data: r.deleted ? null : r.data, updated: r.updated, deleted: !!r.deleted }));
    return { items, seq: items.length ? rows[items.length - 1].seq : since, more };
  }
  usage(limit = SPACE_LIMIT) { if (this.closed()) return { closed: true }; const u = this.used(); return { bytes: u.n, items: u.c, limit }; }
  /* ---------- jobs: a recording heard on the server, piece by piece, even when the app is closed ----------
     The phone cuts the sound into one-minute pieces and uploads them (each in parts of at most ~1 MB); the server's
     alarm then hears a few pieces at each wake-up, waits in line when the free AI is full, saves each piece's words as
     soon as they are heard and deletes its sound. When all are heard, the person's phone is told (Web Push). */
  async jobCreate({ id, title, n, meta, run = false }) {
    if (this.closed()) return { closed: true };
    const pending = this.sql.exec('SELECT COALESCE(SUM(LENGTH(bytes)), 0) AS b FROM jpieces').toArray()[0].b;
    if (pending > JOB_PENDING_MAX) return { ok: false, error: 'queue full' };
    this.sql.exec('INSERT INTO jobs (id, created, state, n, title, meta) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING',
      id, Date.now(), run ? 'run' : 'upload', n, title, JSON.stringify(meta || {}));
    this.jobPurge();
    if (run) return this.jobStart(id);   // a YouTube video: there is nothing to upload
    await this.next(); return { ok: true, id };
  }
  /* What waits here is deleted by itself, on time, also when the person never comes back (the privacy page promises it):
     finished words after 3 days, a recording whose sending was never finished after 2, anything else after 6. */
  get keepFor() { return Number(this.env.JOB_KEEP_MS) || 3 * 86400_000; }
  jobPurge() {
    const now = Date.now(), k = this.keepFor;
    for (const r of this.sql.exec("SELECT id FROM jobs WHERE (state IN ('done', 'error') AND finished < ?) OR ((state = 'upload' OR err = 'sending') AND created < ?) OR created < ?", now - k, now - k * 2 / 3, now - k * 2).toArray()) this.jobDelete(r.id);
  }
  async jobPiece(id, { idx, part, parts, mime, s, e }, bytes) {
    const j = this.sql.exec('SELECT state, n FROM jobs WHERE id = ?', id).toArray()[0];
    if (!j) return { ok: false, error: 'no job' };
    if (!(idx >= 0 && idx < j.n && part >= 0 && part < parts && parts <= 40)) return { ok: false, error: 'bad piece' };
    if (this.sql.exec('SELECT 1 FROM jtext WHERE job = ? AND idx = ?', id, idx).toArray().length) return { ok: true, had: true };   // heard already
    this.sql.exec(`INSERT INTO jpieces (job, idx, part, parts, mime, s, e, bytes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(job, idx, part) DO UPDATE SET bytes = excluded.bytes, parts = excluded.parts, mime = excluded.mime`, id, idx, part, parts, mime, s, e, bytes);
    // the hearing has begun already and was waiting for this piece: it goes on at once
    if (j.state === 'run') {
      this.sql.exec("UPDATE jobs SET wait = 0, err = '' WHERE id = ? AND err = 'sending'", id);
      const at = await this.ctx.storage.getAlarm(); if (!at || at > Date.now() + 1500) if (!this.sql.exec('SELECT 1 FROM jobs WHERE id = ? AND wait > ?', id, Date.now()).toArray().length) await this.ctx.storage.setAlarm(Date.now() + 400);
    }
    return { ok: true };
  }
  // which pieces the server already has (whole), so an interrupted upload carries on instead of starting again
  jobHave(id) {
    const rows = this.sql.exec('SELECT idx, COUNT(*) AS got, MAX(parts) AS parts FROM jpieces WHERE job = ? GROUP BY idx', id).toArray();
    return [...rows.filter(r => r.got === r.parts).map(r => r.idx), ...this.sql.exec('SELECT idx FROM jtext WHERE job = ?', id).toArray().map(r => r.idx)];
  }
  async jobStart(id) {
    const j = this.sql.exec('SELECT state FROM jobs WHERE id = ?', id).toArray()[0];
    if (!j) return { ok: false, error: 'no job' };
    if (j.state === 'upload' || j.state === 'error') this.sql.exec("UPDATE jobs SET state = 'run', err = '', wait = 0, tries = 0 WHERE id = ?", id);
    const now = Date.now(), at = await this.ctx.storage.getAlarm();
    if (!at || at > now + 2000) await this.ctx.storage.setAlarm(now + 500);
    return { ok: true, id };
  }
  jobGet(id, withText = false) {
    const j = this.sql.exec('SELECT * FROM jobs WHERE id = ?', id).toArray()[0];
    if (!j) return { ok: false, error: 'no job' };
    // a rough time to wait: what is left at about 4 pieces a minute (the free AI's pace), or the line it waits in
    const yt = !!JSON.parse(j.meta || '{}').yt, left = yt ? Math.max(1, 4 - j.done) : j.n - j.done, eta = j.state === 'done' ? 0 : Math.max(j.wait - Date.now(), 0) + left * (yt ? 75_000 : 15_000);
    const out = { yt, wait: j.state === 'run' && j.wait > Date.now() ? j.wait : 0, ok: true, id: j.id, state: j.state, n: j.n, done: j.done, title: j.title, err: j.err, eta, created: j.created, finished: j.finished };
    if (withText && j.state === 'done') out.pieces = this.sql.exec('SELECT idx, s, e, t, m FROM jtext WHERE job = ? ORDER BY idx', id).toArray().map(({ m, ...p }) => m ? { ...p, m: JSON.parse(m) } : p);
    return out;
  }
  jobList() { return this.sql.exec('SELECT id FROM jobs ORDER BY created DESC LIMIT 20').toArray().map(r => this.jobGet(r.id)); }
  jobDelete(id) { this.sql.exec('DELETE FROM jpieces WHERE job = ?', id); this.sql.exec('DELETE FROM jtext WHERE job = ?', id); this.sql.exec('DELETE FROM jobs WHERE id = ?', id); return { ok: true }; }
  // the work itself: a few pieces at each wake-up (the batch size can be turned down without changing anything else)
  async alarm() {
    // a piece that arrives while others are being heard also wakes this up: never two at the same time, or a piece is heard twice
    if (this.hearing) return this.ctx.storage.setAlarm(Date.now() + 1500);
    this.hearing = true; try { return await this.hearSome(); } finally { this.hearing = false; }
  }
  async hearSome() {
    this.jobPurge();
    const t0 = Date.now(), batch = Math.max(1, Math.min(20, Number(this.env.JOB_BATCH) || 6));
    // the oldest job that is not waiting in line; one that waits (a YouTube video until tomorrow) does not hold the others up
    const j = this.sql.exec("SELECT * FROM jobs WHERE state = 'run' ORDER BY (wait > ?), CASE WHEN wait > ? THEN wait ELSE created END LIMIT 1", t0, t0).toArray()[0];
    if (!j || j.wait > t0) return this.next();
    const meta = JSON.parse(j.meta || '{}');
    if (meta.yt) return this.hearVideo(j, meta);
    // the first 18 minutes: three pieces at the same time, so that a short recording is ready soon. After that one by one: Groq
    // takes about 20 pieces a minute from the whole app, and what is over goes to Cloudflare, whose units everyone shares
    let heard = 0;
    while (heard < batch && Date.now() - t0 < 25_000) {
      const next = this.sql.exec('SELECT idx, parts, mime, s, e FROM jpieces WHERE job = ? AND idx NOT IN (SELECT idx FROM jtext WHERE job = ?) GROUP BY idx HAVING COUNT(*) >= MAX(parts) ORDER BY idx LIMIT ?', j.id, j.id, Math.min(j.done + heard < 18 ? AT_ONCE : 1, batch - heard)).toArray(), go = [];
      for (const p of next) {
        const chunks = this.sql.exec('SELECT bytes FROM jpieces WHERE job = ? AND idx = ? ORDER BY part', j.id, p.idx).toArray();
        if (chunks.length < p.parts) continue;   // still uploading this piece
        const size = chunks.reduce((n, c) => n + c.bytes.byteLength, 0), audio = new Uint8Array(size);
        let off = 0; for (const c of chunks) { audio.set(new Uint8Array(c.bytes), off); off += c.bytes.byteLength; }
        go.push({ p, audio });
      }
      if (!go.length) break;
      const answers = await Promise.all(go.map(({ p, audio }) => AI.hear(this.env, this.ctx, { audio: audio.buffer, mime: p.mime, langs: meta.langs || ['ar', 'en'], words: meta.words || '' }).catch(() => ({ ok: false })).then(r => ({ p, r }))));
      if (!this.sql.exec('SELECT 1 FROM jobs WHERE id = ?', j.id).toArray().length) return this.next();   // deleted by the person meanwhile
      for (const { p, r } of answers) if (r.ok) {
        this.sql.exec('INSERT INTO jtext (job, idx, s, e, t, m) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(job, idx) DO UPDATE SET t = excluded.t, m = excluded.m', j.id, p.idx, p.s, p.e, String(r.text || '').trim(), r.marks?.length ? JSON.stringify(r.marks) : '');
        this.sql.exec('DELETE FROM jpieces WHERE job = ? AND idx = ?', j.id, p.idx); heard++;
      }
      const some = answers.some(a => a.r.ok), no = answers.find(a => !a.r.ok), was = some ? 0 : j.tries;
      if (some) this.sql.exec("UPDATE jobs SET done = (SELECT COUNT(*) FROM jtext WHERE job = ?), tries = 0, err = '' WHERE id = ?", j.id, j.id);
      if (no) {
        const why = no.r.fail ? await no.r.fail({}).json().catch(() => ({})) : {};
        const wait = why.code === 'rate' ? (Number(why.retryAfter) || 30) * 1000 : why.code === 'quota' ? Math.min((Number(why.retryAfter) || 3600) * 1000, 6 * 3600_000) : Math.min(60_000 * 2 ** was, 15 * 60_000);
        const tries = why.code === 'rate' || why.code === 'quota' ? was : was + 1;
        if (tries > 8) { this.sql.exec("UPDATE jobs SET state = 'error', err = ?, finished = ? WHERE id = ?", 'The AI could not hear part ' + (no.p.idx + 1) + '. Try again later.', Date.now(), j.id); return this.next(); }
        this.sql.exec('UPDATE jobs SET wait = ?, tries = ?, err = ? WHERE id = ?', Date.now() + wait, tries, why.code === 'quota' ? 'quota' : why.code === 'rate' ? 'busy' : '', j.id);
        return this.next();
      }
    }
    const done = this.sql.exec('SELECT COUNT(*) AS c FROM jtext WHERE job = ?', j.id).toArray()[0].c;
    if (done >= j.n) {
      this.sql.exec("UPDATE jobs SET state = 'done', done = ?, finished = ? WHERE id = ?", done, Date.now(), j.id);
      await this.tell(meta.push, j);
      return this.next();
    }
    if (heard) return this.ctx.storage.setAlarm(Date.now() + 1000);
    // all that was sent is heard. The next piece wakes this up (jobPiece); if the app was closed while sending, it waits here
    this.sql.exec("UPDATE jobs SET wait = ?, err = 'sending' WHERE id = ?", Date.now() + 6 * 3600_000, j.id);
    return this.next();
  }
  // the next wake-up: at once when a job can go on, when the first of the waiting ones may, or when something here is to be deleted
  async next() {
    const k = this.keepFor, now = Date.now(), at = this.sql.exec("SELECT CASE state WHEN 'run' THEN MAX(wait, ?) WHEN 'upload' THEN created + ? ELSE finished + ? END AS t FROM jobs", now + 1000, k * 2 / 3 + 1000, k + 1000).toArray().map(r => r.t);
    if (at.length) await this.ctx.storage.setAlarm(Math.max(now + 1000, Math.min(...at)));
  }
  /* a YouTube video: Google's own service hears the public link, a quarter of an hour at a time (youtube.js), until the
     video ends: the first quarter alone, then three at the same time, so an hour is heard in about the time of two
     quarters. Each part is kept as soon as it is heard; a full day waits for tomorrow by itself. */
  async hearVideo(j, meta) {
    const day = new Date().toISOString().slice(0, 10), counted = new Set(Array.isArray(meta.counted) ? meta.counted : meta.counted >= 0 ? [...Array(meta.counted + 1).keys()] : []);
    const rows = () => new Map(this.sql.exec('SELECT idx, t FROM jtext WHERE job = ?', j.id).toArray().map(r => [r.idx, r.t]));
    const save = () => this.sql.exec('UPDATE jobs SET meta = ? WHERE id = ?', JSON.stringify(meta = { ...meta, counted: [...counted] }), j.id);
    const fail = err => { this.sql.exec("UPDATE jobs SET state = 'error', err = ?, finished = ? WHERE id = ?", err, Date.now(), j.id); return this.next(); };
    const later = (ms, err, tries = j.tries) => { this.sql.exec('UPDATE jobs SET wait = ?, tries = ?, err = ? WHERE id = ?', Date.now() + ms, tries, err, j.id); return this.next(); };
    const have = rows(), end = meta.last ?? YT.MAX_PARTS - 1, need = []; for (let i = 0; i <= end && need.length < (have.size ? 3 : 1); i++) if (!have.has(i)) need.push(i);
    // each quarter is counted once in the day's share, however many times it must be asked again
    let full = ''; const go = [];
    for (const i of need) {
      if (!counted.has(i)) {
        const g = await accounts(this.env).take(day, [{ who: 'u:' + meta.who, kind: 'yt', max: YT.YT_A_DAY.user }, { who: 'g:all', kind: 'yt', max: YT.YT_A_DAY.all }]);
        if (g.gone) { this.jobDelete(j.id); return this.next(); }
        if (!g.ok) { full = g.who === 'u' ? 'mine' : 'quota'; break; }
        counted.add(i);
      }
      go.push(i);
    }
    if (go.length) save(); else if (full) return later(new Date().setUTCHours(24, 5, 0, 0) - Date.now(), full);
    const heard = await Promise.all(go.map(async i => {
      const r = await YT.hearPart(this.env, { id: meta.yt, start: i * YT.PART }).catch(() => ({ ok: false, code: 'ai_busy' }));
      if (r.ok) this.sql.exec('INSERT INTO jtext (job, idx, s, e, t) VALUES (?, ?, ?, ?, ?) ON CONFLICT(job, idx) DO UPDATE SET t = excluded.t', j.id, i, i * YT.PART, (i + 1) * YT.PART, r.text = r.text.replace(/\[\[NOSPEECH\]\]/g, '').trim());
      return { i, ...r };
    }));
    // where the video ends: Google says so, or refuses to go further, or two quarters in a row are quiet
    let last = meta.last ?? null; const stop = i => { last = last === null ? i : Math.min(last, i); };
    for (const r of heard) if (r.ok && r.end) stop(r.i); else if (!r.ok && r.code === 'bad') { if (!r.i) return fail('video'); stop(r.i - 1); }
    const now = rows(); for (const i of now.keys()) if (i > 0 && now.get(i) === '' && now.get(i - 1) === '') stop(i);
    if (last !== null) { this.sql.exec('DELETE FROM jtext WHERE job = ? AND idx > ?', j.id, last); meta.last = last; save(); for (const i of now.keys()) if (i > last) now.delete(i); }
    let n = 0; while (now.has(n)) n++;
    const some = heard.some(r => r.ok); this.sql.exec("UPDATE jobs SET done = ?, tries = ?, wait = 0, err = '' WHERE id = ?", n, some ? 0 : j.tries, j.id);
    if (n > (last ?? YT.MAX_PARTS - 1)) {
      this.sql.exec("DELETE FROM jtext WHERE job = ? AND t = ''", j.id);
      if (!rows().size) return fail('nospeech');
      this.sql.exec("UPDATE jobs SET state = 'done', n = ?, done = ?, err = '', finished = ? WHERE id = ?", n, n, Date.now(), j.id); await this.tell(meta.push, j); return this.next();
    }
    const no = heard.find(r => !r.ok && r.code !== 'bad' && r.i <= (last ?? Infinity)), tries = some ? 0 : j.tries; if (!no) return this.next();
    if (no.code === 'off') return fail('video');
    if (no.code === 'quota') return later(Math.min(no.retryAfter * 1000, 25 * 3600_000), 'quota', tries);
    if (no.code === 'rate') return later(Math.max(15, no.retryAfter) * 1000, 'busy', tries);
    if (tries >= 8) return fail('busy');
    return later(Math.min(30_000 * 2 ** tries, 15 * 60_000), 'busy', tries + 1);
  }
  // "your recording is ready": a reminder due now, which the server's minute check sends as a notification
  async tell(pushId, j) {
    if (!pushId || !/^[a-f0-9]{16,64}$/.test(pushId) || !this.env.PUSH) return;
    try {
      const meta = JSON.parse(j.meta || '{}'), ar = meta.ui === 'ar', news = { tag: 'job-' + j.id, title: meta.yt ? (ar ? '✓ سُمع الفيديو' : '✓ Your video has been heard') : ar ? '✓ فُرّغ تسجيلك' : '✓ Your recording is transcribed',
        body: (ar ? 'افتح مستطر لتُكتب الملاحظات: ' : 'Open Mustatar to make the notes: ') + j.title, url: '?job=' + j.id };
      if (await phone(this.env, pushId)?.tell(news)) return;
      const rec = await this.env.PUSH.get('s:' + pushId, 'json'); if (!rec) return;   // a phone that has not moved to its own store yet
      rec.reminders = [...(rec.reminders || []).filter(x => x.tag !== news.tag), { id: news.tag, at: Date.now(), ...news }];
      await this.env.PUSH.put('s:' + pushId, JSON.stringify(rec));
    } catch {}
  }
  async wipe() { // everything is erased; the empty space stays closed so old sign-ins cannot reopen it
    await this.ctx.storage.deleteAll();
    this.setup();
    this.meta('closed', '1');
    return { ok: true };
  }
}

/* ---------------- the accounts database (sign-in only) ---------------- */
export class Accounts extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT NOT NULL, created INTEGER NOT NULL)');
    this.sql.exec(`CREATE TABLE IF NOT EXISTS creds (id TEXT PRIMARY KEY, user TEXT NOT NULL, key TEXT NOT NULL,
      counter INTEGER NOT NULL, transports TEXT NOT NULL, created INTEGER NOT NULL, used INTEGER NOT NULL)`);
    this.sql.exec('CREATE INDEX IF NOT EXISTS creds_user ON creds(user)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS flows (id TEXT PRIMARY KEY, challenge TEXT NOT NULL, user TEXT, name TEXT, expires INTEGER NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS google (sub TEXT PRIMARY KEY, user TEXT NOT NULL, email TEXT NOT NULL, created INTEGER NOT NULL)');
    // fair daily allowances for the AI, per person (u:…), per phone without an account (d:…), per internet address (ip:…)
    this.sql.exec('CREATE TABLE IF NOT EXISTS caps (day TEXT NOT NULL, who TEXT NOT NULL, kind TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, who, kind))');
    // the AI meter: how much each free source was used each day (no contents, no names)
    this.sql.exec('CREATE TABLE IF NOT EXISTS meter (day TEXT NOT NULL, k TEXT NOT NULL, n REAL NOT NULL, PRIMARY KEY (day, k))');
  }
  meterAdd(day, items) {
    if (!/^\d{4}-\d\d-\d\d$/.test(String(day))) return;
    for (const [k, n] of Object.entries(items || {}).slice(0, 12)) {
      if (!/^[a-z_.:-]{1,40}$/.test(k) || !Number.isFinite(n) || n <= 0 || n > 1e9) continue;
      this.sql.exec('INSERT INTO meter (day, k, n) VALUES (?, ?, ?) ON CONFLICT (day, k) DO UPDATE SET n = n + excluded.n', day, k, n);
    }
  }
  // one use of the AI: counts it and says whether it is still within the day's allowance.
  // Every "who" must be within its own limit; a person whose account was deleted is refused (gone).
  take(day, list) {
    if (!/^\d{4}-\d\d-\d\d$/.test(String(day))) return { ok: false };
    for (const x of list) if (x.who.startsWith('u:') && !this.sql.exec('SELECT id FROM users WHERE id = ?', x.who.slice(2)).toArray().length) return { ok: false, gone: true };
    for (const x of list) {
      const n = this.sql.exec('SELECT n FROM caps WHERE day = ? AND who = ? AND kind = ?', day, x.who, x.kind).toArray()[0]?.n || 0;
      if (n >= x.max) return { ok: false, kind: x.kind, who: x.who.split(':')[0] };
    }
    for (const x of list) this.sql.exec('INSERT INTO caps (day, who, kind, n) VALUES (?, ?, ?, 1) ON CONFLICT (day, who, kind) DO UPDATE SET n = n + 1', day, x.who, x.kind);
    if (Math.random() < 0.01) this.sql.exec('DELETE FROM caps WHERE day < ?', new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10));
    return { ok: true };
  }
  // the owner's page: wrong codes are counted per address. After 10 in a day even the right code is refused from there,
  // so guessing teaches nothing; the count and the answer are one step, so many tries at once cannot slip through
  ownerTry(day, who, ok) {
    const n = this.sql.exec("SELECT n FROM caps WHERE day = ? AND who = ? AND kind = 'owner'", day, who).toArray()[0]?.n || 0;
    if (n >= 10) return 'wait';
    if (!ok) this.sql.exec("INSERT INTO caps (day, who, kind, n) VALUES (?, ?, 'owner', 1) ON CONFLICT (day, who, kind) DO UPDATE SET n = n + 1", day, who);
    return ok ? 'ok' : 'wrong';
  }
  brake() { try { return JSON.parse(this.sql.exec("SELECT v FROM meta WHERE k = 'brake'").toArray()[0]?.v || 'null'); } catch { return null; } }
  setBrake(v) { this.sql.exec("INSERT INTO meta (k, v) VALUES ('brake', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v", JSON.stringify(v)); }
  // the limits the AI services write on their own answers (per model), for the owner's page
  limits() { try { return JSON.parse(this.sql.exec("SELECT v FROM meta WHERE k = 'limits'").toArray()[0]?.v || '{}'); } catch { return {}; } }
  setLimits(model, v) { const all = this.limits(); all[String(model).slice(0, 60)] = v; if (Object.keys(all).length > 20) return; this.sql.exec("INSERT INTO meta (k, v) VALUES ('limits', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v", JSON.stringify(all)); }
  meterToday(day) {
    const used = Object.fromEntries(this.sql.exec('SELECT k, n FROM meter WHERE day = ?', String(day)).toArray().map(r => [r.k, r.n]));
    return { used, brake: this.brake() };
  }
  meterRead(days = 14) {
    const since = new Date(Date.now() - Math.max(1, Math.min(90, days)) * 864e5).toISOString().slice(0, 10);
    this.sql.exec('DELETE FROM meter WHERE day < ?', new Date(Date.now() - 120 * 864e5).toISOString().slice(0, 10));
    return { rows: this.sql.exec('SELECT day, k, n FROM meter WHERE day >= ? ORDER BY day DESC, k', since).toArray(), brake: this.brake(), limits: this.limits() };
  }
  // "Continue with Google": the Google account is another door into the same Mustatar account
  googleUser(sub, email, name, linkTo) {
    const row = this.sql.exec('SELECT user FROM google WHERE sub = ?', sub).toArray()[0];
    if (row) return { user: row.user, created: false };
    const user = linkTo || randomId();
    if (!this.sql.exec('SELECT id FROM users WHERE id = ?', user).toArray().length)
      this.sql.exec('INSERT INTO users (id, name, created) VALUES (?, ?, ?)', user, name || '', Date.now());
    this.sql.exec('INSERT INTO google (sub, user, email, created) VALUES (?, ?, ?, ?)', sub, user, email || '', Date.now());
    return { user, created: !linkTo };
  }
  // the secret that signs sessions: made once, never leaves the server
  sessionKey() {
    let k = this.sql.exec("SELECT v FROM meta WHERE k = 'session'").toArray()[0]?.v;
    if (!k) { k = randomId(32); this.sql.exec("INSERT INTO meta (k, v) VALUES ('session', ?)", k); }
    return k;
  }
  saveFlow(challenge, user = null, name = null) {
    const now = Date.now();
    this.sql.exec('DELETE FROM flows WHERE expires < ?', now);
    const id = randomId();
    this.sql.exec('INSERT INTO flows (id, challenge, user, name, expires) VALUES (?, ?, ?, ?, ?)', id, challenge, user, name, now + FLOW_MINUTES * 60_000);
    return id;
  }
  takeFlow(id) { // a flow can be used once only
    const f = this.sql.exec('SELECT challenge, user, name, expires FROM flows WHERE id = ?', String(id)).toArray()[0];
    this.sql.exec('DELETE FROM flows WHERE id = ?', String(id));
    return f && f.expires >= Date.now() ? f : null;
  }
  userCreds(user) { return this.sql.exec('SELECT id, transports FROM creds WHERE user = ?', user).toArray().map(r => ({ id: r.id, transports: JSON.parse(r.transports) })); }
  addCred(user, name, cred) {
    const now = Date.now();
    if (!this.sql.exec('SELECT id FROM users WHERE id = ?', user).toArray().length)
      this.sql.exec('INSERT INTO users (id, name, created) VALUES (?, ?, ?)', user, name || '', now);
    this.sql.exec('INSERT INTO creds (id, user, key, counter, transports, created, used) VALUES (?, ?, ?, ?, ?, ?, ?)',
      cred.id, user, cred.key, cred.counter, JSON.stringify(cred.transports || []), now, now);
  }
  cred(id) { return this.sql.exec('SELECT id, user, key, counter, transports FROM creds WHERE id = ?', String(id)).toArray()[0] || null; }
  usedCred(id, counter) { this.sql.exec('UPDATE creds SET counter = ?, used = ? WHERE id = ?', counter, Date.now(), id); }
  user(id) { return this.sql.exec('SELECT id, name, created FROM users WHERE id = ?', id).toArray()[0] || null; }
  removeUser(id) { this.sql.exec('DELETE FROM google WHERE user = ?', id); this.sql.exec('DELETE FROM creds WHERE user = ?', id); this.sql.exec('DELETE FROM users WHERE id = ?', id); return { ok: true }; }
}

/* ---------------- sessions ---------------- */
let cachedKey = null;
async function hmacKey(env) {
  if (!cachedKey) {
    const secret = await accounts(env).sessionKey();
    cachedKey = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
  }
  return cachedKey;
}
async function makeSession(env, user) {
  const body = b64u(enc.encode(JSON.stringify({ u: user, exp: Date.now() + SESSION_DAYS * 86_400_000 })));
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(env), enc.encode(body));
  return body + '.' + b64u(sig);
}
// only read after sessionUser has checked the signature
async function sessionOld(req, env) {
  try {
    return JSON.parse(new TextDecoder().decode(unb64u(/^Bearer ([\w-]+)\./.exec(req.headers.get('authorization'))[1]))).exp < Date.now() + (SESSION_DAYS - (Number(env.SESSION_FRESH) || 7)) * 86_400_000;   // SESSION_FRESH: only in tests
  } catch { return false; }
}
export async function sessionUser(req, env) {
  const m = /^Bearer ([\w-]+)\.([\w-]+)$/.exec(req.headers.get('authorization') || '');
  if (!m) return null;
  try {
    if (!await crypto.subtle.verify('HMAC', await hmacKey(env), unb64u(m[2]), enc.encode(m[1]))) return null;
    const s = JSON.parse(new TextDecoder().decode(unb64u(m[1])));
    return s.exp > Date.now() && typeof s.u === 'string' ? s.u : null;
  } catch { return null; }
}

/* ---------------- Google sign-in: check the ID token Google gives the browser ---------------- */
let googleKeys = null, googleKeysAt = 0;
async function googleKey(kid) {
  if (!googleKeys || Date.now() - googleKeysAt > 3_600_000 || !googleKeys.find(k => k.kid === kid)) {
    const r = await fetch('https://www.googleapis.com/oauth2/v3/certs');
    googleKeys = (await r.json()).keys || []; googleKeysAt = Date.now();
  }
  const k = googleKeys.find(x => x.kid === kid);
  return k ? crypto.subtle.importKey('jwk', k, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']) : null;
}
export async function checkGoogleToken(token, clientId, now = Date.now()) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  try {
    const head = JSON.parse(new TextDecoder().decode(unb64u(parts[0])));
    const body = JSON.parse(new TextDecoder().decode(unb64u(parts[1])));
    if (head.alg !== 'RS256') return null;
    if (body.aud !== clientId || !['accounts.google.com', 'https://accounts.google.com'].includes(body.iss)) return null;
    if (!(body.exp * 1000 > now) || !body.sub || body.email_verified === false) return null;
    const key = await googleKey(head.kid);
    if (!key || !await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, unb64u(parts[2]), enc.encode(parts[0] + '.' + parts[1]))) return null;
    return { sub: String(body.sub), email: String(body.email || ''), name: String(body.given_name || body.name || '').slice(0, 60) };
  } catch { return null; }
}

const accounts = env => env.ACCOUNTS.get(env.ACCOUNTS.idFromName('accounts'));
/* ---------------- who may use the AI, and how much each day ----------------
   Signed in: a person's own allowance (and Claude, within its own small allowance). Not signed in: a smaller allowance
   per phone and per internet address, and never Claude (the free models only). Numbers are uses per day. */
const ALLOW = {
  user: { hear: 600, write: 800, talk: 800, read: 300, research: 40, yt: 24, link: 100, claude: 60 },
  anon: { hear: 240, write: 300, talk: 300, read: 100, research: 6, yt: 12, link: 40, claude: 0 },
};
const ALL_CLAUDE_A_DAY = 400;   // the whole app, so many new accounts cannot run up the Claude bill
export async function aiGate(req, env, kind) {
  const day = new Date().toISOString().slice(0, 10);
  const user = await sessionUser(req, env);
  const ip = req.headers.get('cf-connecting-ip') || 'local';
  const dev = req.headers.get('x-mst-device') || '';
  const list = [];
  if (user) list.push({ who: 'u:' + user, kind, max: ALLOW.user[kind] ?? 200 });
  else {
    if (/^[A-Za-z0-9_-]{16,64}$/.test(dev)) list.push({ who: 'd:' + dev, kind, max: ALLOW.anon[kind] ?? 80 });
    list.push({ who: 'ip:' + ip, kind, max: (ALLOW.anon[kind] ?? 80) * 3 });
  }
  const r = await accounts(env).take(day, list);
  if (r.gone) return { ok: false, status: 401, code: 'signin', error: 'Please sign in again.' };
  if (!r.ok) return { ok: false, status: 429, code: 'limit', error: user ? 'You have used today’s allowance for this. It comes back tomorrow.' : 'Today’s free allowance without an account is used up. Sign in (free) for more, or try tomorrow.' };
  return { ok: true, user };
}
/* ---------------- the owner's page ---------------- */
// the code lives in the server's secret OWNER_CODE; `old` is the hash used until that secret is added
const sha = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(x => x.toString(16).padStart(2, '0')).join('');
export async function ownerCheck(req, env, code, old) {
  const norm = c => String(c || '').trim().toUpperCase();
  const ok = await sha(norm(code)) === (norm(env.OWNER_CODE) ? await sha(norm(env.OWNER_CODE)) : old);
  const ip = req.headers.get('cf-connecting-ip') || 'local';
  return accounts(env).ownerTry(new Date().toISOString().slice(0, 10), 'own:' + (ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip), ok);
}
/* ---------------- recordings heard on the server (signed-in people) ---------------- */
export async function jobRoutes(req, env, h, path, url, json) {
  const user = await sessionUser(req, env);
  if (!user) return json({ error: 'Please sign in to keep working with the app closed.', code: 'signin' }, 401, h);
  const sp = space(env, user), m = /^\/jobs\/([A-Za-z0-9_-]{8,40})(\/[a-z]+)?$/.exec(path), id = m?.[1], act = m?.[2] || '';
  if (path === '/jobs' && req.method === 'GET') return json({ jobs: await sp.jobList() }, 200, h);
  if (path === '/jobs' && req.method === 'POST') {
    const b = await req.json().catch(() => ({}));
    if (b.yt) {
      const v = YT.ytId(String(b.yt)); if (!v) return json({ error: 'bad link', code: 'badlink' }, 400, h);
      if (YT.closedHere(req)) return json({ error: 'YouTube links are not offered in your country', code: 'region' }, 451, h);
      if (!env.GEMINI_API_KEY) return json({ error: 'YouTube links are not available on this server', code: 'bad' }, 400, h);
      const r = await sp.jobCreate({ id: randomId(12), title: String(b.title || 'YouTube').slice(0, 120), n: YT.MAX_PARTS, run: true,
        meta: { yt: v, who: user, push: /^[a-f0-9]{16,64}$/.test(String(b.push || '')) ? String(b.push) : '', ui: b.ui === 'ar' ? 'ar' : 'en' } });
      return json(r, r.ok ? 200 : 507, h);
    }
    const n = Math.floor(Number(b.n) || 0);
    if (!(n >= 1 && n <= 600)) return json({ error: 'bad job', code: 'bad' }, 400, h);
    const meta = { langs: String(b.langs || 'ar,en').split(/[\s,]+/).map(AI.langCode).filter(Boolean).slice(0, 6), words: String(b.words || '').replace(/[\u0000-\u001f]/g, ' ').slice(0, 400),
      push: /^[a-f0-9]{16,64}$/.test(String(b.push || '')) ? String(b.push) : '', ui: b.ui === 'ar' ? 'ar' : 'en' };
    const r = await sp.jobCreate({ id: randomId(12), title: String(b.title || 'Recording').slice(0, 120), n, meta });
    return json(r, r.ok ? 200 : 507, h);
  }
  if (!id) return json({ error: 'not found' }, 404, h);
  if (act === '/piece' && req.method === 'PUT') {
    const q = k => Number(url.searchParams.get(k));
    const info = { idx: Math.floor(q('idx')), part: Math.floor(q('part') || 0), parts: Math.floor(q('parts') || 1), s: q('s') || 0, e: q('e') || 0,
      mime: (url.searchParams.get('mime') || '').split(';')[0].trim() };
    if (!/^(audio|video)\/[\w.+-]+$/.test(info.mime)) return json({ error: 'not audio', code: 'type' }, 415, h);
    const bytes = await req.arrayBuffer();
    if (!bytes.byteLength || bytes.byteLength > JOB_CHUNK + 64) return json({ error: 'part too big', code: 'toolong' }, 413, h);
    if (info.part === 0) { const g = await aiGate(req, env, 'hear'); if (!g.ok) return json({ error: g.error, code: g.code }, g.status, h); }
    const r = await sp.jobPiece(id, info, bytes);
    return json(r, r.ok ? 200 : 400, h);
  }
  if (act === '/have' && req.method === 'GET') return json({ have: await sp.jobHave(id) }, 200, h);
  if (act === '/start' && req.method === 'POST') return json(await sp.jobStart(id), 200, h);
  if (!act && req.method === 'GET') { const r = await sp.jobGet(id, url.searchParams.get('text') === '1'); return json(r, r.ok ? 200 : 404, h); }
  if (!act && req.method === 'DELETE') return json(await sp.jobDelete(id), 200, h);
  return json({ error: 'not found' }, 404, h);
}

// Claude costs money: only for signed-in people, within their own small daily allowance and the whole app's.
// The server decides this, never the app: without it the free models answer.
export async function claudeAllowed(env, user) {
  if (!user) return false;
  const day = new Date().toISOString().slice(0, 10);
  const c = await accounts(env).take(day, [{ who: 'u:' + user, kind: 'claude', max: ALLOW.user.claude }, { who: 'g:all', kind: 'claude', max: ALL_CLAUDE_A_DAY }]);
  return !!c.ok;
}
const space = (env, user) => env.SPACE.get(env.SPACE.idFromName('user:' + user));

/* ---------------- routes ---------------- */
export async function accountRoutes(req, env, h, path, url, json, allowedOrigin) {
  if (!env.SPACE || !env.ACCOUNTS) return json({ error: 'accounts are not set up yet', code: 'noaccounts' }, 501, h);
  const origin = req.headers.get('origin') || '';
  const body = async () => { try { return await req.json(); } catch { return {}; } };

  if (path === '/auth/config' && req.method === 'GET')
    return json({ passkeys: true, googleClientId: env.GOOGLE_CLIENT_ID || '' }, 200, h);

  if (path === '/auth/google' && req.method === 'POST') {
    if (!allowedOrigin(origin)) return json({ error: 'forbidden' }, 403, h);
    if (!env.GOOGLE_CLIENT_ID) return json({ error: 'Google sign-in is not set up yet', code: 'nogoogle' }, 501, h);
    const b = await body();
    const g = await checkGoogleToken(b.credential, env.GOOGLE_CLIENT_ID);
    if (!g) return json({ error: 'Google sign-in could not be checked; please try again', code: 'google' }, 400, h);
    const signedIn = await sessionUser(req, env);
    const r = await accounts(env).googleUser(g.sub, g.email, g.name, signedIn);
    const u = await accounts(env).user(r.user);
    return json({ ok: true, token: await makeSession(env, r.user), user: { id: r.user, name: u?.name || g.name }, created: r.created }, 200, h);
  }

  if (path.startsWith('/auth/passkey/')) {
    if (req.method !== 'POST' || !allowedOrigin(origin)) return json({ error: 'forbidden' }, 403, h);
    const rpID = env.RP_ID || new URL(origin).hostname;
    const acc = accounts(env);
    const b = await body();

    if (path === '/auth/passkey/register/start') {
      // signed in already → this adds a passkey for another device; otherwise it starts a new account
      const signedIn = await sessionUser(req, env);
      const user = signedIn || randomId();
      const name = String(b.name || '').trim().slice(0, 60) || 'Mustatar';
      const options = await generateRegistrationOptions({
        rpName: 'Mustatar', rpID, userName: name, userID: enc.encode(user),
        attestationType: 'none',
        authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' },
        excludeCredentials: signedIn ? await acc.userCreds(user) : [],
      });
      return json({ flow: await acc.saveFlow(options.challenge, user, name), options }, 200, h);
    }
    if (path === '/auth/passkey/register/finish') {
      const f = await acc.takeFlow(b.flow);
      if (!f) return json({ error: 'took too long; please try again', code: 'expired' }, 400, h);
      let v;
      try { v = await verifyRegistrationResponse({ response: b.response, expectedChallenge: f.challenge, expectedOrigin: [origin, ...ANDROID_ORIGINS], expectedRPID: rpID }); }
      catch (e) { return json({ error: 'the passkey could not be checked', code: 'passkey' }, 400, h); }
      if (!v.verified) return json({ error: 'the passkey could not be checked', code: 'passkey' }, 400, h);
      const c = v.registrationInfo.credential;
      await acc.addCred(f.user, f.name, { id: c.id, key: b64u(c.publicKey), counter: c.counter, transports: c.transports });
      return json({ ok: true, token: await makeSession(env, f.user), user: { id: f.user, name: f.name } }, 200, h);
    }
    if (path === '/auth/passkey/login/start') {
      const options = await generateAuthenticationOptions({ rpID, userVerification: 'preferred' });
      return json({ flow: await acc.saveFlow(options.challenge), options }, 200, h);
    }
    if (path === '/auth/passkey/login/finish') {
      const f = await acc.takeFlow(b.flow);
      if (!f) return json({ error: 'took too long; please try again', code: 'expired' }, 400, h);
      const cred = await acc.cred(b.response?.id);
      if (!cred) return json({ error: 'this passkey is not known here', code: 'unknown' }, 400, h);
      let v;
      try {
        v = await verifyAuthenticationResponse({
          response: b.response, expectedChallenge: f.challenge, expectedOrigin: [origin, ...ANDROID_ORIGINS], expectedRPID: rpID,
          credential: { id: cred.id, publicKey: unb64u(cred.key), counter: cred.counter, transports: JSON.parse(cred.transports) },
        });
      } catch { return json({ error: 'the passkey could not be checked', code: 'passkey' }, 400, h); }
      if (!v.verified) return json({ error: 'the passkey could not be checked', code: 'passkey' }, 400, h);
      await acc.usedCred(cred.id, v.authenticationInfo.newCounter);
      const u = await acc.user(cred.user);
      return json({ ok: true, token: await makeSession(env, cred.user), user: { id: cred.user, name: u?.name || '' } }, 200, h);
    }
    return json({ error: 'not found' }, 404, h);
  }

  // everything below needs a signed-in person, and only ever touches that person's own space
  const user = await sessionUser(req, env);
  if (!user) return json({ error: 'please sign in', code: 'signin' }, 401, h);

  if (path === '/auth/me' && req.method === 'GET') {
    const u = await accounts(env).user(user);
    return u ? json({ user: { id: u.id, name: u.name, created: u.created } }, 200, h) : json({ error: 'please sign in', code: 'signin' }, 401, h);
  }
  const gone = r => r?.closed ? json({ error: 'this account was deleted', code: 'signin' }, 401, h) : null;
  if (path === '/space/pull' && req.method === 'GET') {
    const since = Math.max(0, parseInt(url.searchParams.get('since') || '0', 10) || 0);
    const r = await space(env, user).pull(since);
    // whoever uses the app stays signed in: a sign-in older than a week is made new again (it still ends after 90 days without use)
    return gone(r) || json(await sessionOld(req, env) ? { ...r, token: await makeSession(env, user) } : r, 200, h);
  }
  if (path === '/space/push' && req.method === 'POST') {
    const b = await body();
    const list = Array.isArray(b.changes) ? b.changes : null;
    if (!list || list.length > MAX_PUSH) return json({ error: `send 1 to ${MAX_PUSH} changes at a time`, code: 'bad' }, 400, h);
    const changes = [];
    for (const c of list) {
      const data = c?.deleted ? '' : (typeof c?.data === 'string' ? c.data : JSON.stringify(c?.data ?? null));
      if (!c || !IDS.test(String(c.id)) || !KINDS.test(String(c.kind)) || !Number.isFinite(c.updated) || enc.encode(data).length > MAX_ITEM)
        return json({ error: 'a change is not in the right shape', code: 'bad', id: String(c?.id || '').slice(0, 128) }, 400, h);
      changes.push({ id: String(c.id), kind: String(c.kind), data, updated: Math.floor(c.updated), deleted: !!c.deleted });
    }
    const r = await space(env, user).push(changes);
    return gone(r) || json(r, r.ok ? 200 : 413, h);
  }
  if (path === '/space/usage' && req.method === 'GET') { const r = await space(env, user).usage(); return gone(r) || json(r, 200, h); }
  if (path === '/space/delete-all' && req.method === 'POST') {
    const b = await body();
    if (b.confirm !== 'DELETE') return json({ error: 'confirm with "DELETE"', code: 'confirm' }, 400, h);
    await space(env, user).wipe();
    await accounts(env).removeUser(user);
    return json({ ok: true }, 200, h);
  }
  return json({ error: 'not found' }, 404, h);
}
