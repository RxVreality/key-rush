// The server. One Durable Object holds every box, so two people finishing at the same instant
// are handled one after the other and only the first can take the key.
// Everything here runs in the account of whoever set it up. Nothing is sent anywhere else.
import { DurableObject } from 'cloudflare:workers';
import { KINDS, make, check } from '../public/games/rules.js';
import { TAGS } from '../public/tags.js';

const STARTS_PER_MINUTE = 40, SOCKETS = 20, BOXES = 300, HOUR = 3_600_000, SHORTEST_PASSWORD = 12;

export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname, rush = env.RUSH.get(env.RUSH.idFromName('main'));
    if (path.startsWith('/api/')) return rush.fetch(req);
    // The games stay under wraps until the doors open, so nobody can study them or write a script for them early.
    if (path.startsWith('/games/')) return await rush.shown(testing(req)) ? env.ASSETS.fetch(req) : new Response('The games stay sealed until the doors open.', { status: 403, headers: { 'cache-control': 'no-store' } });
    return new Response('Not found', { status: 404 });
  },
};

const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers } });
const oops = (error, status = 400) => json({ error }, status);
const hex = bytes => [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
const token = () => hex(crypto.getRandomValues(new Uint8Array(20)));
const cookie = (req, name) => new RegExp(`(?:^|;\\s*)${name}=([0-9a-f]{40})(?:;|$)`).exec(req.headers.get('cookie') || '')?.[1] ?? null, testing = req => cookie(req, 'kt');
const sha = s => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
const rand = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
const keysOf = s => s.split('\n').map(k => k.trim()).filter(Boolean);
const text = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
// Before any keys are in, the owner can still try every game: one pretend box each, seen only in test mode.
const PRACTICE = Object.entries(KINDS).map(([kind, k], i) => ({ id: -1 - i, title: `Practice: ${k.name}`, tag: '', kind, key: 'none', ready: 1, taken: 0, at: null, ms: null }));
const link = v => { v = String(v ?? '').trim(); if (!v) return ''; const u = new URL(v); if (u.protocol !== 'https:' || u.username || u.password) throw 0; return u.href.slice(0, 500); };

// The part of an address that belongs to the connection. IPv6 devices keep changing the second half, so only the first half counts.
const network = ip => {
  if (!ip.includes(':')) return ip;
  const [a, b] = ip.toLowerCase().split('::').map(s => s ? s.split(':') : []), all = b ? [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b] : a;
  return all.slice(0, 4).map(g => g.replace(/^0+(?=.)/, '')).join(':');
};

export class Rush extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql; this.badLogins = new Map(); this.starts = new Map();
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS lockers(id INTEGER PRIMARY KEY, title TEXT NOT NULL, tag TEXT NOT NULL DEFAULT '', kind TEXT NOT NULL, key TEXT NOT NULL DEFAULT '', winner TEXT, line TEXT, won_at INTEGER, won_ms INTEGER, attempt TEXT);
      CREATE TABLE IF NOT EXISTS attempts(player TEXT PRIMARY KEY, id TEXT NOT NULL, locker INTEGER NOT NULL, kind TEXT NOT NULL, ch TEXT NOT NULL, started INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS attempts_by_age ON attempts(started);
      CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT NOT NULL);`);
    if (!this.setting('salt')) {
      const first = { salt: token(), test: token(), open: false, opensAt: null, maxWins: 1, site: { name: 'Key Rush', hello: '', shops: [], makeOwn: true } };
      for (const [k, v] of Object.entries(first)) this.save(k, v);
    }
  }
  all(q, ...a) { return this.sql.exec(q, ...a).toArray(); }
  one(q, ...a) { return this.all(q, ...a)[0]; }
  setting(k) { const r = this.one('SELECT v FROM settings WHERE k=?', k); return r ? JSON.parse(r.v) : null; }
  save(k, v) { this.sql.exec('INSERT INTO settings VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', k, JSON.stringify(v)); }
  isOpen() { const at = this.setting('opensAt'); return this.setting('open') || (at !== null && Date.now() >= at); }

  // The owner can play everything while the doors are closed. Their browser holds a code that nobody else has.
  isTest(code) { return !!code && code === this.setting('test'); }
  shown(code) { return this.isTest(code) || this.isOpen() || !!this.one('SELECT 1 FROM lockers WHERE winner IS NOT NULL LIMIT 1'); }
  alarm() { this.update(); } // the opening time has come

  // Everything here is safe for anyone to see. Keys are never part of it, and neither are the games before the doors open.
  board(test = false) {
    const shown = test || this.shown(), empty = test && !this.one('SELECT 1 FROM lockers LIMIT 1');
    return {
      site: this.setting('site'), open: this.isOpen(), opensAt: this.setting('opensAt'), now: Date.now(), maxWins: this.setting('maxWins'), racing: this.racing(test), shown, test,
      prizes: empty ? PRACTICE : this.all(`SELECT id, title, tag, kind, key<>'' AS ready, winner IS NOT NULL AS taken, won_at AS at, won_ms AS ms FROM lockers ORDER BY title COLLATE NOCASE, id`).map(p => shown ? p : { ...p, kind: '' }),
    };
  }
  mine(player) {
    return player ? { wins: this.all('SELECT id,title,key,won_at AS at FROM lockers WHERE winner=? ORDER BY won_at', player).map(({ key, ...w }) => ({ ...w, keys: keysOf(key) })) } : null;
  }
  overLimit(player, line) {
    const max = this.setting('maxWins'); if (!max) return false;
    if (player && this.one('SELECT count(*) AS n FROM lockers WHERE winner=?', player).n >= max) return true;
    // Fresh browsers on one connection: allow a household, stop a loop.
    return this.one('SELECT count(*) AS n FROM lockers WHERE line=?', line).n >= max * 3;
  }
  // True when this connection has done something too often in the last while.
  tooOften(log, line, most, span) {
    const now = Date.now(); if (log.size > 5000) for (const [k, t] of log) if (now - t.at(-1) > span) log.delete(k);
    const t = (log.get(line) || []).filter(x => now - x < span); if (t.length >= most) return true;
    log.set(line, [...t, now]); return false;
  }

  async fetch(req) {
    const url = new URL(req.url), path = url.pathname.slice(5), origin = req.headers.get('origin');
    if (origin && origin !== url.origin && origin.replace(/^https?:\/\//, '') !== url.host) return oops('Wrong site', 403);
    const player = cookie(req, 'kr'), test = this.isTest(testing(req));
    // Addresses are never stored, only a scrambled code that is different on every site.
    const line = hex(await sha(this.setting('salt') + network(req.headers.get('cf-connecting-ip') || 'local'))).slice(0, 32);

    if (path === 'ws') {
      if (req.headers.get('upgrade') !== 'websocket') return oops('Expected a websocket', 426);
      if (this.ctx.getWebSockets(line).length >= SOCKETS) return oops('Too many tabs open', 429);
      const [client, server] = Object.values(new WebSocketPair()), id = token().slice(0, 10); // a throwaway number for this visit, only used to tell racers apart
      this.ctx.acceptWebSocket(server, [line]);
      server.serializeAttachment({ id, race: null, v: 0, at: 0, test }); server.send(JSON.stringify({ t: 'hi', id }));
      return new Response(null, { status: 101, webSocket: client });
    }
    if (req.method === 'GET' && path === 'state') return json({ ...this.board(test), me: this.mine(player) });
    let body = {};
    if (req.method === 'POST') {
      if (!(req.headers.get('content-type') || '').startsWith('application/json')) return oops('Expected JSON', 415);
      if (Number(req.headers.get('content-length') || 0) > 200_000) return oops('Too big', 413);
      try { const raw = await req.text(); if (raw.length > 200_000) return oops('Too big', 413); body = JSON.parse(raw); } catch { return oops('Expected JSON'); }
      if (!body || typeof body !== 'object' || Array.isArray(body)) return oops('Expected JSON');
    }
    if (path === 'admin' || path.startsWith('admin/')) return this.admin(req, path, body, line);
    if (req.method !== 'POST') return oops('Not found', 404);

    if (path === 'leave') return json({ ok: true }, 200, { 'set-cookie': 'kt=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax' }); // out of test mode
    if (path === 'start') {
      if (!test && !this.isOpen()) return oops('The doors aren’t open yet', 409);
      if (!test && this.tooOften(this.starts, line, STARTS_PER_MINUTE, 60_000)) return oops('That’s a lot of tries. Wait a minute, then go again.', 429);
      const want = Number(body.prize) || 0, p = test && PRACTICE.find(p => p.id === want) || this.one('SELECT * FROM lockers WHERE id=?', want);
      if (!p || !p.key) return oops('That box is empty', 404);
      if (p.winner) return oops('Someone already opened that one', 409);
      if (!test && this.overLimit(player, line)) return oops('You already have your share of keys. Leave some for the others!', 409);
      const who = player ?? token(), id = token(), ch = make(p.kind, rand), now = Date.now();
      this.sql.exec('DELETE FROM attempts WHERE started<?', now - HOUR);
      this.sql.exec('INSERT OR REPLACE INTO attempts VALUES(?,?,?,?,?,?)', who, id, p.id, p.kind, JSON.stringify(ch), now);
      return json({ attempt: id, kind: p.kind, ch }, 200, player ? {} : { 'set-cookie': `kr=${who}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax` });
    }
    if (path === 'finish') {
      const id = String(body.attempt), again = () => player && this.one('SELECT * FROM attempts WHERE player=? AND id=?', player, id), prize = p => json({ won: true, ms: p.won_ms, title: p.title, keys: keysOf(p.key) });
      const over = () => { const p = player && this.one('SELECT * FROM lockers WHERE winner=? AND attempt=?', player, id); return p ? prize(p) : json({ won: false, reason: 'expired' }); }; // asked twice because the first answer got lost
      const a = again(), ran = a ? Date.now() - a.started : 0, lose = (reason, more) => { this.sql.exec('DELETE FROM attempts WHERE player=? AND id=?', player, id); return json({ won: false, reason, ...more }); };
      if (!a || ran > HOUR) return over();
      if (!check(a.kind, JSON.parse(a.ch), body.proof, ran)) return lose('check');
      // No box opens sooner than its game's floor, so being quicker than a person gains nothing.
      const wait = KINDS[a.kind].floor * 1000 - ran;
      if (wait > 0) { await new Promise(done => setTimeout(done, wait)); if (!again()) return over(); }
      const p = this.one('SELECT * FROM lockers WHERE id=?', a.locker);
      if (test) { lose('test'); return json({ won: true, test: true, ms: Date.now() - a.started, title: (p || PRACTICE.find(p => p.id === a.locker))?.title ?? '', keys: ['TEST-RUN-ONLY'] }); } // a test run never touches the real key
      if (!p || !p.key || !this.isOpen()) return lose('closed');
      if (p.winner) return lose('taken', { ms: p.won_ms });
      if (this.overLimit(player, line)) return lose('limit');
      // No awaits between the read above and this write, so nobody can slip in between.
      const ms = Date.now() - a.started;
      this.sql.exec('UPDATE lockers SET winner=?, line=?, won_at=?, won_ms=?, attempt=? WHERE id=? AND winner IS NULL', player, line, Date.now(), ms, id, p.id);
      this.sql.exec('DELETE FROM attempts WHERE player=?', player);
      this.update();
      return prize({ ...p, won_ms: ms });
    }
    return oops('Not found', 404);
  }

  // ---- live updates ----
  socks() { return this.ctx.getWebSockets().map(ws => [ws, ws.deserializeAttachment()]); }
  racing(test, skip) { const n = {}; for (const [ws, a] of this.socks()) if (a.race && a.test === test && ws !== skip) n[a.race] = (n[a.race] || 0) + 1; return n; }
  tell(msg, only) { const s = JSON.stringify(msg); for (const [ws, a] of this.socks()) if (!only || only(a)) try { ws.send(s); } catch {} }
  update() { for (const test of [false, true]) this.tell({ t: 'state', ...this.board(test) }, a => a.test === test); }
  // Test runs and real ones never see each other.
  rivals(race, test, skip) {
    const list = this.socks().filter(([ws, a]) => a.race === race && a.test === test && ws !== skip).map(([, a]) => ({ id: a.id, v: a.v }));
    this.tell({ t: 'rivals', race, list }, a => a.race === race && a.test === test);
  }
  webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > 200) return;
    let m; try { m = JSON.parse(raw); } catch { return; }
    const a = ws.deserializeAttachment(), now = Date.now(); if (!m || typeof m !== 'object') return;
    if (m.t === 'race') {
      const next = Number.isInteger(m.prize) ? m.prize : null, was = a.race; if (next === was) return;
      Object.assign(a, { race: next, v: 0 }); ws.serializeAttachment(a);
      if (was) this.rivals(was, a.test);
      if (a.race) this.rivals(a.race, a.test);
      this.tell({ t: 'racing', racing: this.racing(a.test) }, b => b.test === a.test);
    } else if (m.t === 'p' && a.race && typeof m.v === 'number' && now - a.at > 300) {
      a.at = now; a.v = Math.max(0, Math.min(1, m.v)) || 0; ws.serializeAttachment(a); this.rivals(a.race, a.test);
    }
  }
  webSocketClose(ws) {
    const { race, test } = ws.deserializeAttachment(); try { ws.close(); } catch {}
    if (race) { this.rivals(race, test, ws); this.tell({ t: 'racing', racing: this.racing(test, ws) }, a => a.test === test); }
  }
  webSocketError(ws) { this.webSocketClose(ws); }

  // ---- the owner's page ----
  async admin(req, path, body, line) {
    const secret = this.env.ADMIN_PASSWORD || '';
    if (secret.length < SHORTEST_PASSWORD) return oops(`This site needs an owner password of at least ${SHORTEST_PASSWORD} characters. In Cloudflare, open this Worker, go to Settings, then Variables and Secrets, and set ADMIN_PASSWORD.`, 503);
    const recent = (this.badLogins.get(line) || []).filter(t => Date.now() - t < 600_000), wrong = 'Wrong password, or too many tries. Wait ten minutes if you are sure of it.';
    if (recent.length >= 10) return oops(wrong, 401);
    const [a, b] = await Promise.all([sha(secret), sha((req.headers.get('authorization') || '').replace(/^Bearer /, ''))]);
    if (!crypto.subtle.timingSafeEqual(a, b)) { this.tooOften(this.badLogins, line, 10, 600_000); return oops(wrong, 401); }

    if (req.method === 'POST') {
      const id = Number(body.id) || 0, count = () => this.one('SELECT count(*) AS n FROM lockers').n, tagOf = t => Object.hasOwn(TAGS, t) ? t : '';
      if (path === 'admin/test') return json({ ok: true }, 200, { 'set-cookie': `kt=${this.setting('test')}; Path=/; Max-Age=604800; HttpOnly; Secure; SameSite=Lax` });
      if (path === 'admin/locker') {
        const title = text(body.title, 120), key = keysOf(String(body.key ?? '').slice(0, 4000)).join('\n');
        if (!title) return oops('Give the game a name');
        const kind = KINDS[body.kind] ? body.kind : this.freshKinds(1)[0];
        if (id) this.sql.exec('UPDATE lockers SET title=?, tag=?, kind=?, key=? WHERE id=?', title, tagOf(body.tag), kind, key, id);
        else { if (count() >= BOXES) return oops(`${BOXES} boxes is the most this can hold`); this.sql.exec('INSERT INTO lockers(title,tag,kind,key) VALUES(?,?,?,?)', title, tagOf(body.tag), kind, key); }
      } else if (path === 'admin/bulk') {
        const have = new Set(this.all('SELECT key FROM lockers').flatMap(r => keysOf(r.key))), items = [];
        for (const x of Array.isArray(body.items) ? body.items : []) {
          const title = text(x?.title, 120), all = keysOf(String(x?.key ?? '').slice(0, 1000)), keys = [...new Set(all)].filter(k => !have.has(k)); keys.forEach(k => have.add(k));
          if (title && (keys.length || !all.length)) items.push([title, tagOf(x.tag), keys.join('\n')]); // a key that is already in a box is skipped, so pasting twice does no harm
        }
        if (!items.length) return oops('Nothing new to add. Every one of those keys is already in a box.');
        if (count() + items.length > BOXES) return oops(`${BOXES} boxes is the most this can hold`);
        const kinds = this.freshKinds(items.length); items.forEach(([title, tag, key], i) => this.sql.exec('INSERT INTO lockers(title,tag,kind,key) VALUES(?,?,?,?)', title, tag, kinds[i], key));
      } else if (path === 'admin/relock') this.sql.exec('UPDATE lockers SET winner=NULL, line=NULL, won_at=NULL, won_ms=NULL, attempt=NULL WHERE id=?', id);
      else if (path === 'admin/delete') this.sql.exec('DELETE FROM lockers WHERE id=?', id);
      else if (path === 'admin/erase') { this.sql.exec('DELETE FROM lockers'); this.sql.exec('DELETE FROM attempts'); this.save('open', false); this.save('opensAt', null); this.save('salt', token()); this.save('test', token()); }
      else if (path === 'admin/site') {
        let shops; try { shops = (Array.isArray(body.shops) ? body.shops : []).slice(0, 4).map(x => ({ name: text(x?.name, 60), url: link(x?.url), note: text(x?.note, 160), ends: Number.isFinite(x?.ends) ? x.ends : null })).filter(x => x.name && x.url); } catch { return oops('Links have to be full web addresses that start with https://'); }
        this.save('site', { name: text(body.name, 40) || 'Key Rush', hello: text(body.hello, 200), shops, makeOwn: !!body.makeOwn });
      } else if (path === 'admin/settings') {
        if ('open' in body) { this.save('open', !!body.open); if (!body.open) { this.save('opensAt', null); await this.ctx.storage.deleteAlarm(); } }
        if ('opensAt' in body) { const at = Number.isFinite(body.opensAt) ? body.opensAt : null; this.save('opensAt', at); this.save('open', false); if (at) await this.ctx.storage.setAlarm(at); }
        if ('maxWins' in body) this.save('maxWins', Math.min(1000, Math.max(0, Math.floor(Number(body.maxWins)) || 0)));
      } else return oops('Not found', 404);
      this.update();
    }
    const own = new Map(this.all('SELECT id,key,kind FROM lockers').map(p => [p.id, p])), all = this.board();
    return json({ ...all, kinds: Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, v.name])), prizes: all.prizes.map(p => ({ ...p, ...own.get(p.id) })) });
  }
  // Spreads the mini-games out: the ones used least so far come first, in random order.
  freshKinds(n) {
    const used = Object.fromEntries(Object.keys(KINDS).map(k => [k, 0])); for (const r of this.all('SELECT kind, count(*) AS n FROM lockers GROUP BY kind')) if (r.kind in used) used[r.kind] = r.n;
    return Array.from({ length: n }, () => { const low = Math.min(...Object.values(used)), pick = Object.keys(used).filter(k => used[k] === low), k = pick[Math.floor(rand() * pick.length)]; used[k]++; return k; });
  }
}
