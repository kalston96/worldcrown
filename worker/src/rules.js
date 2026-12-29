// Pure checks for the backend, with no Cloudflare APIs, so Node tests can run them.
import { NATIONS } from './nations.js';
export const DIFFS = ['Easy', 'Normal', 'Hard'];
export const LIMITS = { startsPerHour: 30, finishesPerHour: 10, onlineWindowMs: 120000, sessionsPerIp: 3, onlineMax: 5000, minSecondsPerTurn: 1.5, maxGameDays: 60 };
export const WIN_PROVINCES = 1062; // 60% of 1,770 provinces, matching the game

// A player's name: 2 to 16 letters, digits, spaces, dots, dashes or underscores.
export function cleanName(raw) {
  if (typeof raw !== 'string') return null;
  const s = raw.normalize('NFKC').replace(/\s+/g, ' ').trim();
  if (s.length < 2 || s.length > 16) return null;
  if (!/^[\p{L}\p{N} ._-]+$/u.test(s)) return null;
  return s;
}

// Only a real country of the game counts, and its difficulty comes from the map, not from the player.
export function cleanNat(raw) { return typeof raw === 'string' && Object.hasOwn(NATIONS, raw) ? raw : null; }
export const natDiff = nat => NATIONS[nat] || null;

// Turns already played when a game reaches the server (a save from before the leaderboard). New games start at turn 1.
export function cleanBase(raw) { const t = Number(raw); return Number.isInteger(t) && t >= 1 && t <= 5000 ? t - 1 : 0; }

// Is this finished game believable? Returns '' when it is, or the reason it isn't.
export function checkFinish(game, body, now) {
  if (!game) return 'unknown game';
  if (game.finished) return 'game already scored';
  if (body.token !== game.token) return 'bad token';
  if (body.nat !== game.nat) return 'country does not match';
  const turns = Number(body.turns), provinces = Number(body.provinces), base = Number(game.base) || 0;
  if (!Number.isInteger(turns) || turns < 10 || turns > 5000 || turns <= base) return 'bad turns';
  if (!Number.isInteger(provinces) || provinces < WIN_PROVINCES || provinces > 1770) return 'not a win';
  const seconds = (now - game.started) / 1000;
  if (seconds > LIMITS.maxGameDays * 86400) return 'game too old';
  // Only turns played since the game reached the server are timed.
  if (seconds < (turns - base) * LIMITS.minSecondsPerTurn) return 'too fast';
  return '';
}

// Players online, kept in memory so pings cost no writes. A new session counts only while its
// hashed IP has fewer than `perIp` sessions and the total is under `max`, so a script sending
// made-up session IDs can't inflate the count or grow the map without limit.
export class Online {
  constructor(perIp = LIMITS.sessionsPerIp, max = LIMITS.onlineMax, windowMs = LIMITS.onlineWindowMs) {
    this.perIp = perIp; this.max = max; this.windowMs = windowMs;
    this.sessions = new Map(); // sid -> { t, ip }
    this.byIp = new Map();     // ip -> number of sessions
  }
  sweep(now) {
    for (const [sid, v] of this.sessions) if (now - v.t > this.windowMs) {
      this.sessions.delete(sid);
      const n = (this.byIp.get(v.ip) || 1) - 1;
      if (n > 0) this.byIp.set(v.ip, n); else this.byIp.delete(v.ip);
    }
  }
  // Returns true if the session is counted.
  ping(sid, ip, now) {
    this.sweep(now);
    const known = this.sessions.get(sid);
    if (known) { known.t = now; return true; }
    if ((this.byIp.get(ip) || 0) >= this.perIp || this.sessions.size >= this.max) return false;
    this.sessions.set(sid, { t: now, ip });
    this.byIp.set(ip, (this.byIp.get(ip) || 0) + 1);
    return true;
  }
  count(now) { this.sweep(now); return this.sessions.size; }
}

export function dayKey(now) { return new Date(now).toISOString().slice(0, 10); }
