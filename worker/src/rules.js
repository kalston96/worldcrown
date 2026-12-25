// Pure checks for the backend, with no Cloudflare APIs, so Node tests can run them.
export const DIFFS = ['Easy', 'Normal', 'Hard'];
export const LIMITS = { startsPerHour: 30, finishesPerHour: 10, onlineWindowMs: 120000, minSecondsPerTurn: 1.5, maxGameDays: 60 };
export const WIN_PROVINCES = 1062; // 60% of 1,770 provinces, matching the game

// A player's name: 2 to 16 letters, digits, spaces, dots, dashes or underscores.
export function cleanName(raw) {
  if (typeof raw !== 'string') return null;
  const s = raw.normalize('NFKC').replace(/\s+/g, ' ').trim();
  if (s.length < 2 || s.length > 16) return null;
  if (!/^[\p{L}\p{N} ._-]+$/u.test(s)) return null;
  return s;
}

export function cleanNat(raw) { return typeof raw === 'string' && /^[a-z]{3}$/.test(raw) ? raw : null; }

// Is this finished game believable? Returns '' when it is, or the reason it isn't.
export function checkFinish(game, body, now) {
  if (!game) return 'unknown game';
  if (game.finished) return 'game already scored';
  if (body.token !== game.token) return 'bad token';
  if (body.nat !== game.nat) return 'country does not match';
  const turns = Number(body.turns), provinces = Number(body.provinces);
  if (!Number.isInteger(turns) || turns < 10 || turns > 5000) return 'bad turns';
  if (!Number.isInteger(provinces) || provinces < WIN_PROVINCES || provinces > 1770) return 'not a win';
  const seconds = (now - game.started) / 1000;
  if (seconds > LIMITS.maxGameDays * 86400) return 'game too old';
  if (seconds < turns * LIMITS.minSecondsPerTurn) return 'too fast';
  return '';
}

export function dayKey(now) { return new Date(now).toISOString().slice(0, 10); }
