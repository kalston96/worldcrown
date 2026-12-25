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
