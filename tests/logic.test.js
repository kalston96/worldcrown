// Run with: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const WC = require('../src/logic.js');
const MAP = require('../data/map.json');

function seeded(seed) { let x = seed; return () => (x = (x * 1103515245 + 12345) % 2147483648) / 2147483648; }

test('map is connected and every province has neighbours', () => {
  WC.init(MAP, seeded(1));
  const ADJ = WC.ADJ(), ids = WC.IDS();
  assert.ok(ids.length > 1500, 'the map uses real states and provinces');
  ids.forEach(id => assert.ok(ADJ[id].length > 0, id + ' has no neighbours'));
  const seen = new Set([ids[0]]), q = [ids[0]];
  while (q.length) ADJ[q.shift()].forEach(x => { if (!seen.has(x)) { seen.add(x); q.push(x); } });
  assert.strictEqual(seen.size, ids.length);
});

test('every nation has one capital, and real assets are on the map', () => {
  WC.init(MAP, seeded(2));
  const REG = WC.REG();
  Object.keys(WC.NAT()).forEach(n => assert.strictEqual(WC.IDS().filter(r => REG[r].nat === n && REG[r].cap).length, 1, n));
  const s = WC.newGame('usa');
  assert.ok(WC.owned(s, 'usa').length >= 40, 'US states');
  assert.ok(WC.IDS().some(r => REG[r].nat === 'usa' && REG[r].n === 'Texas' && REG[r].res === 'oil'));
  assert.strictEqual(WC.portsOf(s, 'hun').length, 0, 'Hungary is landlocked');
  assert.ok(WC.portsOf(s, 'jpn').length > 0);
  assert.ok(WC.IDS().some(r => REG[r].res === 'oil' && REG[r].nat === 'sau'));
});

test('landlocked nations cannot grow trade until they take a port', () => {
  WC.init(MAP, seeded(3));
  const s = WC.newGame('hun');
  s.nations.hun.gold = 1000;
  assert.strictEqual(WC.canUpgrade(s, 'hun', 'trade'), 'Needs a port');
  assert.ok(WC.dealInfo(s, 'ita').why);
  const coast = WC.IDS().find(r => WC.REG()[r].nat === 'hrv' && WC.REG()[r].port);
  WC.setOwner(s, coast, 'hun');
  assert.strictEqual(WC.canUpgrade(s, 'hun', 'trade'), '');
  const before = WC.income(s, 'hun');
  assert.ok(WC.upgrade(s, 'hun', 'trade'));
  assert.ok(WC.income(s, 'hun') > before, 'trade pays');
});

test('economy sectors pay, and deals pay both sides', () => {
  WC.init(MAP, seeded(4));
  const s = WC.newGame('sau');
  s.nations.sau.gold = 1000;
  const i0 = WC.income(s, 'sau'), gain = WC.secGain(s, 'sau', 'ind');
  assert.ok(gain > 0);
  assert.ok(WC.upgrade(s, 'sau', 'ind'));
  assert.strictEqual(WC.income(s, 'sau'), i0 + gain);
  s.nations.egy.rel = 20;
  const e0 = WC.income(s, 'egy');
  assert.strictEqual(WC.proposeDeal(s, 'egy'), true);
  assert.ok(WC.income(s, 'egy') > e0);
  assert.ok(WC.dealInfo(s, 'egy').has);
});

test('recruit and attack follow the rules', () => {
  WC.init(MAP, seeded(5));
  const s = WC.newGame('mex');
  s.nations.mex.gold = 500;
  const src = WC.owned(s, 'mex').find(r => WC.ADJ()[r].some(x => s.owner[x] !== 'mex'));
  const t0 = s.troops[src];
  assert.ok(WC.recruit(s, src));
  assert.strictEqual(s.troops[src], t0 + WC.RECRUIT.n);
  s.troops[src] = 300;
  const tgt = WC.ADJ()[src].find(x => s.owner[x] !== 'mex');
  const r = WC.playerAttack(s, src, tgt, 250);
  assert.ok(r && r.won, 'a huge attack should win');
  assert.strictEqual(s.owner[tgt], 'mex');
  assert.strictEqual(WC.playerAttack(s, src, tgt, 5), null, 'a province gets one order per turn');
});

test('120 turns run without breaking numbers', () => {
  WC.init(MAP, seeded(6));
  const s = WC.newGame('bra');
  for (let i = 0; i < 120 && !s.lost; i++) {
    WC.SECTORS.forEach(k => { if (WC.secGain(s, 'bra', k) * 10 > WC.sectorCost(s, 'bra', k)) WC.upgrade(s, 'bra', k); });
    WC.owned(s, 'bra').forEach(r => {
      WC.recruit(s, r);
      const t = WC.ADJ()[r].find(x => s.owner[x] !== 'bra' && !WC.treatyOn(s, s.owner[x]));
      if (t && s.troops[r] > s.troops[t] * 1.6) WC.playerAttack(s, r, t, s.troops[r] - 1);
    });
    WC.endTurn(s);
  }
  WC.IDS().forEach(r => { assert.ok(Number.isFinite(s.troops[r]) && s.troops[r] >= 1, r); });
  Object.values(s.nations).forEach(n => assert.ok(Number.isFinite(n.gold) && n.gold >= 0));
  s.deals.forEach(d => assert.ok(WC.portsOf(s, d[0]).length && WC.portsOf(s, d[1]).length, 'deals need ports'));
  const alive = Object.values(s.nations).filter(n => n.alive).length;
  console.log('turn', s.turn, 'alive', alive, 'brazil provinces', WC.owned(s, 'bra').length, 'won', s.won, 'lost', s.lost);
  assert.ok(alive < 170, 'the world should consolidate over time');
});

test('the economy is country-wide: a captured province earns at the new owner\'s levels', () => {
  WC.init(MAP, seeded(7));
  const s = WC.newGame('sau');
  s.nations.sau.sec.ind = 5;
  const oil = WC.IDS().find(r => WC.REG()[r].res === 'oil' && WC.REG()[r].nat === 'irq');
  const before = WC.regionIncome(s, oil);
  WC.setOwner(s, oil, 'sau');
  assert.ok(WC.regionIncome(s, oil) > before, 'Saudi industry applies to the captured Iraqi oil');
});
