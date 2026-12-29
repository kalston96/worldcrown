// Worldcrown backend. Routes:
//   POST /start   {nat, turn}            -> {gid, token}      a game reaches the server (counts a start); difficulty comes from the map
//   POST /ping    {sid}                  -> {online}          "I'm playing" every minute
//   POST /finish  {gid, token, name, nat, turns, provinces} -> {rank}  a won game
//   GET  /leaderboard                    -> {boards, online}
//   GET  /stats   (header x-stats-key)   -> numbers for the owner
//   GET  /admin                          -> the owner's phone stats page
// No cookies and no personal data. IP addresses are only hashed for rate limits and never stored raw.
import { DIFFS, LIMITS, Online, cleanName, cleanNat, natDiff, cleanBase, checkFinish, dayKey } from './rules.js';
import { ADMIN_HTML } from './admin.js';

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type, x-stats-key' };
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', ...CORS } });

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const url = new URL(req.url);
    if (url.pathname === '/admin') return new Response(ADMIN_HTML, { headers: { 'content-type': 'text/html; charset=utf-8' } });
    if (url.pathname === '/' ) return new Response('Worldcrown API', { headers: CORS });
    const ip = req.headers.get('cf-connecting-ip') || '';
    const hub = env.HUB.get(env.HUB.idFromName('main'));
    const fwd = new Request('https://hub' + url.pathname, { method: req.method, headers: { 'content-type': 'application/json', 'x-ip': await hash(ip), 'x-stats-ok': okKey(req, env) ? '1' : '' }, body: req.method === 'POST' ? await req.text() : undefined });
    const res = await hub.fetch(fwd);
    return new Response(res.body, { status: res.status, headers: { 'content-type': 'application/json', ...CORS } });
  }
};

function okKey(req, env) { const k = req.headers.get('x-stats-key') || ''; return !!env.STATS_KEY && k.length > 0 && k === env.STATS_KEY; }
async function hash(s) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('wc:' + s));
  return [...new Uint8Array(d)].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
}
const rnd = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');

export class Hub {
  constructor(state) {
    this.storage = state.storage;
    this.sql = state.storage.sql;
    this.online = new Online(); // players online, in memory and capped per hashed IP (see rules.js)
    this.sql.exec(`CREATE TABLE IF NOT EXISTS games (gid TEXT PRIMARY KEY, token TEXT, nat TEXT, diff TEXT, started INTEGER, finished INTEGER DEFAULT 0);
      CREATE TABLE IF NOT EXISTS scores (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, nat TEXT, diff TEXT, turns INTEGER, provinces INTEGER, at INTEGER);
      CREATE INDEX IF NOT EXISTS scores_rank ON scores (diff, turns, at);
      CREATE TABLE IF NOT EXISTS daily (day TEXT PRIMARY KEY, starts INTEGER DEFAULT 0, wins INTEGER DEFAULT 0, peak INTEGER DEFAULT 0);
      CREATE TABLE IF NOT EXISTS picks (day TEXT, nat TEXT, n INTEGER DEFAULT 0, PRIMARY KEY (day, nat));
      CREATE TABLE IF NOT EXISTS rate (ip TEXT, kind TEXT, hour INTEGER, n INTEGER DEFAULT 0, PRIMARY KEY (ip, kind, hour));`);
    // base: turns played before the game reached the server. Added after launch, so older tables get the column here.
    try { this.sql.exec('ALTER TABLE games ADD COLUMN base INTEGER DEFAULT 0'); } catch { /* already there */ }
  }
  // Rate limits only read the current hour, so older rows are deleted at the next hour mark,
  // by an alarm that runs even when no one is playing. A hashed IP is kept at most about an hour.
  async limited(ip, kind, max, now) {
    const hour = Math.floor(now / 3600000);
    this.sql.exec('DELETE FROM rate WHERE hour < ?', hour);
    this.sql.exec('INSERT INTO rate (ip, kind, hour, n) VALUES (?, ?, ?, 1) ON CONFLICT (ip, kind, hour) DO UPDATE SET n = n + 1', ip, kind, hour);
    const n = this.sql.exec('SELECT n FROM rate WHERE ip = ? AND kind = ? AND hour = ?', ip, kind, hour).one().n;
    if ((await this.storage.getAlarm()) === null) await this.storage.setAlarm((hour + 1) * 3600000 + 1000);
    return n > max;
  }
  async alarm() {
    const hour = Math.floor(Date.now() / 3600000);
    this.sql.exec('DELETE FROM rate WHERE hour < ?', hour);
    const left = this.sql.exec('SELECT MIN(hour) AS m FROM rate').one().m;
    if (left !== null && left !== undefined) await this.storage.setAlarm((left + 1) * 3600000 + 1000);
  }
  async fetch(req) {
    const url = new URL(req.url), now = Date.now(), ip = req.headers.get('x-ip') || '', day = dayKey(now);
    let body = {};
    if (req.method === 'POST') { try { body = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
      if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ error: 'bad json' }, 400); }
    if (url.pathname === '/ping') {
      if (typeof body.sid === 'string' && /^[a-f0-9]{16,32}$/.test(body.sid)) this.online.ping(body.sid, ip, now);
      const online = this.online.count(now);
      this.sql.exec('INSERT INTO daily (day, peak) VALUES (?, ?) ON CONFLICT (day) DO UPDATE SET peak = MAX(peak, excluded.peak) WHERE excluded.peak > peak', day, online);
      return json({ online });
    }
    if (url.pathname === '/start') {
      const nat = cleanNat(body.nat), diff = nat && natDiff(nat), base = cleanBase(body.turn);
      if (!nat || !diff) return json({ error: 'bad country' }, 400);
      if (await this.limited(ip, 'start', LIMITS.startsPerHour, now)) return json({ error: 'slow down' }, 429);
      const gid = rnd(12), token = rnd(16);
      this.sql.exec('INSERT INTO games (gid, token, nat, diff, started, base) VALUES (?, ?, ?, ?, ?, ?)', gid, token, nat, diff, now, base);
      this.sql.exec('INSERT INTO daily (day, starts) VALUES (?, 1) ON CONFLICT (day) DO UPDATE SET starts = starts + 1', day);
      this.sql.exec('INSERT INTO picks (day, nat, n) VALUES (?, ?, 1) ON CONFLICT (day, nat) DO UPDATE SET n = n + 1', day, nat);
      return json({ gid, token });
    }
    if (url.pathname === '/finish') {
      if (await this.limited(ip, 'finish', LIMITS.finishesPerHour, now)) return json({ error: 'slow down' }, 429);
      const name = cleanName(body.name);
      if (!name) return json({ error: 'Pick a name of 2 to 16 letters or numbers.' }, 400);
      const game = this.sql.exec('SELECT * FROM games WHERE gid = ?', String(body.gid || '')).toArray()[0];
      const why = checkFinish(game, body, now);
      if (why) return json({ error: why }, 400);
      this.sql.exec('UPDATE games SET finished = ? WHERE gid = ?', now, game.gid);
      const id = this.sql.exec('INSERT INTO scores (name, nat, diff, turns, provinces, at) VALUES (?, ?, ?, ?, ?, ?) RETURNING id', name, game.nat, game.diff, Number(body.turns), Number(body.provinces), now).one().id;
      this.sql.exec('INSERT INTO daily (day, wins) VALUES (?, 1) ON CONFLICT (day) DO UPDATE SET wins = wins + 1', day);
      // Same order as the board: fewer turns first, and an earlier score wins a tie.
      const rank = this.sql.exec('SELECT COUNT(*) AS n FROM scores WHERE diff = ? AND (turns < ? OR (turns = ? AND id <= ?))', game.diff, Number(body.turns), Number(body.turns), id).one().n;
      return json({ rank, diff: game.diff });
    }
    if (url.pathname === '/leaderboard') {
      const boards = {};
      for (const d of DIFFS) boards[d] = this.sql.exec('SELECT name, nat, turns, at FROM scores WHERE diff = ? ORDER BY turns ASC, at ASC, id ASC LIMIT 20', d).toArray();
      return json({ boards, online: this.online.count(now) });
    }
    if (url.pathname === '/stats') {
      if (!req.headers.get('x-stats-ok')) return json({ error: 'wrong key' }, 401);
      // Calendar windows: quiet days have no row, so cut by date rather than taking the newest rows.
      const days = this.sql.exec('SELECT day, starts, wins, peak FROM daily WHERE day >= ? ORDER BY day DESC', dayKey(now - 13 * 86400000)).toArray();
      const week = dayKey(now - 6 * 86400000);
      const picks = this.sql.exec('SELECT nat, SUM(n) AS n FROM picks WHERE day >= ? GROUP BY nat ORDER BY n DESC LIMIT 10', week).toArray();
      const totals = this.sql.exec('SELECT COUNT(*) AS games, SUM(finished > 0) AS wins FROM games').one();
      return json({ online: this.online.count(now), today: day, week, days, picks, totals });
    }
    return json({ error: 'not found' }, 404);
  }
}
