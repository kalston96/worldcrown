// Checks for the leaderboard backend's rules (worker/src/rules.js). Run with: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const load = () => import('../worker/src/rules.js');

test('player names are cleaned and limited', async () => {
  const { cleanName } = await load();
  assert.strictEqual(cleanName('  Ada   Lovelace '), 'Ada Lovelace');
  assert.strictEqual(cleanName('José_99'), 'José_99');
  assert.strictEqual(cleanName('a'), null, 'too short');
  assert.strictEqual(cleanName('x'.repeat(17)), null, 'too long');
  assert.strictEqual(cleanName('<script>'), null, 'no markup');
  assert.strictEqual(cleanName(42), null);
});

test('a finished game must look real before it is scored', async () => {
  const { checkFinish, WIN_PROVINCES } = await load();
  const t0 = Date.UTC(2026, 11, 1);
  const game = { gid: 'g', token: 'tok', nat: 'usa', started: t0, finished: 0 };
  const ok = { token: 'tok', nat: 'usa', turns: 120, provinces: WIN_PROVINCES };
  assert.strictEqual(checkFinish(game, ok, t0 + 3600e3), '');
  assert.strictEqual(checkFinish(null, ok, t0), 'unknown game');
  assert.strictEqual(checkFinish({ ...game, finished: 5 }, ok, t0 + 3600e3), 'game already scored');
  assert.strictEqual(checkFinish(game, { ...ok, token: 'x' }, t0 + 3600e3), 'bad token');
  assert.strictEqual(checkFinish(game, { ...ok, nat: 'chn' }, t0 + 3600e3), 'country does not match');
  assert.strictEqual(checkFinish(game, { ...ok, provinces: 500 }, t0 + 3600e3), 'not a win');
  assert.strictEqual(checkFinish(game, { ...ok, turns: 3 }, t0 + 3600e3), 'bad turns');
  assert.strictEqual(checkFinish(game, ok, t0 + 60e3), 'too fast', '120 turns in a minute is not believable');
});

test('the backend win line matches the game', async () => {
  const { WIN_PROVINCES } = await load();
  const WC = require('../src/logic.js'), MAP = require('../data/map.json');
  WC.init(MAP);
  assert.strictEqual(WIN_PROVINCES, Math.ceil(WC.IDS().length * WC.WIN_SHARE));
});

test('the live player count is capped per network and in total', async () => {
  const { Online } = await load();
  const t0 = Date.UTC(2026, 11, 1);
  const o = new Online(3, 5, 120000);
  for (let i = 0; i < 10; i++) o.ping('a' + i, 'ip1', t0);
  assert.strictEqual(o.count(t0), 3, 'one network counts at most 3 sessions');
  assert.strictEqual(o.ping('a0', 'ip1', t0 + 1000), true, 'a counted session keeps pinging');
  o.ping('b0', 'ip2', t0); o.ping('b1', 'ip2', t0); o.ping('c0', 'ip3', t0);
  assert.strictEqual(o.count(t0 + 1000), 5, 'the total never passes the cap');
  assert.strictEqual(o.sessions.size, 5);
  assert.strictEqual(o.count(t0 + 120500), 1, 'quiet sessions drop out after two minutes');
  assert.strictEqual(o.ping('a9', 'ip1', t0 + 120500), true, 'and free their network slot');
  assert.strictEqual(o.count(t0 + 120500), 2);
});

test('only real countries register, with the difficulty from the map', async () => {
  const { cleanNat, natDiff } = await load();
  const fs = require('node:fs'), path = require('node:path');
  const nat = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'map.json'), 'utf8')).nat;
  const tier = t => (t >= 4 ? 'Easy' : t >= 2 ? 'Normal' : 'Hard');
  for (const [k, v] of Object.entries(nat)) assert.strictEqual(natDiff(k), tier(v.t), `${k} difficulty matches the map (run tools/build.py)`);
  assert.strictEqual(cleanNat('zzz'), null, 'made-up code');
  assert.strictEqual(cleanNat('toString'), null);
  assert.strictEqual(natDiff('idn'), 'Easy', 'Indonesia is never on the Hard board');
});

test('a save from before the leaderboard is timed from when it reached the server', async () => {
  const { checkFinish, cleanBase, WIN_PROVINCES } = await load();
  const t0 = Date.UTC(2026, 11, 1);
  const ok = { token: 'tok', nat: 'usa', turns: 110, provinces: WIN_PROVINCES };
  assert.strictEqual(cleanBase(101), 100, 'resumed at turn 101: 100 turns already played');
  assert.strictEqual(cleanBase(1), 0);
  assert.strictEqual(cleanBase('x'), 0);
  const resumed = { gid: 'g', token: 'tok', nat: 'usa', started: t0, finished: 0, base: 100 };
  assert.strictEqual(checkFinish(resumed, ok, t0 + 20e3), '', '10 turns in 20 seconds is fine');
  assert.strictEqual(checkFinish(resumed, ok, t0 + 5e3), 'too fast', '10 turns in 5 seconds is not');
  assert.strictEqual(checkFinish({ ...resumed, base: 0 }, ok, t0 + 20e3), 'too fast', 'a new game still times every turn');
  assert.strictEqual(checkFinish(resumed, { ...ok, turns: 100 }, t0 + 20e3), 'bad turns', 'must play past where it registered');
});
