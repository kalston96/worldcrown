// Worldcrown game rules. Pure logic: no DOM here, so tests can run it in Node.
var WC = (function () {
  var RECRUIT = { n: 8, cost: 12 };
  var MAXDEV = 3, MAXSEC = 5, GIFT = 25, TREATY_TURNS = 8, WIN_SHARE = 0.6;
  var SECTORS = ['agri', 'ind', 'tech', 'trade'];
  var REG = {}, ADJ = {}, IDS = [], NAT = {};
  var rnd = Math.random;

  function init(map, rng) {
    REG = {}; ADJ = {}; IDS = []; NAT = map.nat;
    if (rng) rnd = rng;
    map.r.forEach(function (r) { REG[r.id] = r; ADJ[r.id] = []; IDS.push(r.id); });
    map.a.forEach(function (p) { ADJ[p[0]].push(p[1]); ADJ[p[1]].push(p[0]); });
  }
  function homeOf(rid) { return REG[rid].nat; }
  function isCapital(rid) { return !!REG[rid].cap; }
  function devCost(d) { return 20 + 15 * d; }
  // Growing a sector costs more across a bigger country.
  function secCost(l, size) { return Math.round((30 + 30 * l) * Math.max(1, (size || 1) / 6)); }
  function sectorCost(s, nid, k) { return secCost(s.nations[nid].sec[k], owned(s, nid).length); }
  function recruitCost(s, nid) { return RECRUIT.cost - s.nations[nid].sec.ind; }
  // Province lists per nation, rebuilt only when a province changes hands (s.ov counts changes).
  var OWNC = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  function owned(s, nid) {
    var c = OWNC && OWNC.get(s);
    if (!c || c.v !== s.ov) {
      c = { v: s.ov, m: {} };
      for (var i = 0; i < IDS.length; i++) { var o = s.owner[IDS[i]]; (c.m[o] || (c.m[o] = [])).push(IDS[i]); }
      if (OWNC) OWNC.set(s, c);
    }
    return c.m[nid] || [];
  }
  function setOwner(s, rid, nid) { s.owner[rid] = nid; s.ov = (s.ov || 0) + 1; }
  function baseIncome(rid) { return 2 + Math.floor((REG[rid].t - 1) / 2); }
  function troopsOf(s, nid) { return owned(s, nid).reduce(function (a, r) { return a + s.troops[r]; }, 0); }
  function dealsOf(s, nid) { return s.deals.filter(function (d) { return d[0] === nid || d[1] === nid; }).map(function (d) { return d[0] === nid ? d[1] : d[0]; }); }
  function dealValue(trade) { return 2 + Math.floor(trade / 2); }
  function maxDeals(s, nid) { var t = 1 + Math.floor(s.nations[nid].sec.trade / 2); return nid === s.player ? t : t + 1; }
  function portsOf(s, nid) { return owned(s, nid).filter(function (r) { return REG[r].port; }); }

  // What one resource province earns its owner each turn, before the tech bonus.
  function resYield(sec, res) {
    if (res === 'farm') return 2 + 2 * sec.agri;
    if (res === 'oil') return 3 + 3 * sec.ind;
    if (res === 'ore') return 2 + 2 * sec.ind;
    if (res === 'tech') return 2 + 3 * sec.tech;
    return 0;
  }
  // The full money picture for a nation. sec can be swapped in to price an upgrade.
  function econ(s, nid, secOverride) {
    var n = s.nations[nid], sec = secOverride || n.sec, mine = owned(s, nid);
    var e = { land: 0, farm: 0, ind: 0, tech: 0, trade: 0, deals: 0, ports: 0, farms: 0, oil: 0, ore: 0, hubs: 0 };
    mine.forEach(function (r) {
      var g = REG[r];
      e.land += baseIncome(r) + 2 * s.dev[r];
      if (g.port) e.ports++;
      if (g.res === 'farm') { e.farms++; e.farm += resYield(sec, 'farm'); }
      if (g.res === 'oil') { e.oil++; e.ind += resYield(sec, 'oil'); }
      if (g.res === 'ore') { e.ore++; e.ind += resYield(sec, 'ore'); }
      if (g.res === 'tech') { e.hubs++; e.tech += resYield(sec, 'tech'); }
    });
    // every sector level also adds a little to the national economy
    e.farm += sec.agri; e.ind += sec.ind; e.tech += sec.tech;
    if (e.ports) {
      e.trade = sec.trade + e.ports * (1 + sec.trade) + Math.floor((e.farms + e.oil + e.ore + e.hubs) * sec.trade / 2);
      e.deals = dealsOf(s, nid).length * dealValue(sec.trade);
    }
    var gross = e.land + e.farm + e.ind + e.tech + e.trade + e.deals;
    e.mult = 1 + 0.05 * sec.tech;
    e.bonus = Math.round(gross * e.mult) - gross;
    e.food = 6 + e.farms * (4 + 3 * sec.agri);
    e.troops = troopsOf(s, nid);
    e.upkeep = Math.floor(Math.max(0, e.troops - e.food) / 10);
    e.total = gross + e.bonus - e.upkeep;
    return e;
  }
  function income(s, nid) { return econ(s, nid).total; }
  function upkeep(s, nid) { return econ(s, nid).upkeep; }
  // Gold per turn that one province adds for whoever owns it now.
  function regionIncome(s, rid) {
    var o = s.nations[s.owner[rid]], g = REG[rid], v = baseIncome(rid) + 2 * s.dev[rid] + resYield(o.sec, g.res);
    if (portsOf(s, o.id).length) v += (g.port ? 1 + o.sec.trade : 0) + (g.res ? o.sec.trade / 2 : 0);
    return Math.round(v * (1 + 0.05 * o.sec.tech));
  }
  function secGain(s, nid, k) {
    var sec = {}, n = s.nations[nid];
    SECTORS.forEach(function (x) { sec[x] = n.sec[x]; });
    sec[k]++;
    return econ(s, nid, sec).total - econ(s, nid).total;
  }
  function canUpgrade(s, nid, k) {
    var n = s.nations[nid];
    if (n.sec[k] >= MAXSEC) return 'Maxed';
    if (k === 'trade' && !portsOf(s, nid).length) return 'Needs a port';
    if (n.gold < sectorCost(s, nid, k)) return 'Not enough gold';
    return '';
  }
  function upgrade(s, nid, k) {
    if (canUpgrade(s, nid, k)) return false;
    var n = s.nations[nid]; n.gold -= sectorCost(s, nid, k); n.sec[k]++; return true;
  }
  function power(s, nid) { return troopsOf(s, nid) + Math.max(0, income(s, nid)) * 3 + 1; }
  function treatyOn(s, nid) { var n = s.nations[nid]; return n && n.treaty > s.turn; }

  function newGame(playerNid) {
    var s = { v: 3, ov: 0, turn: 1, player: playerNid, nations: {}, owner: {}, troops: {}, dev: {}, acted: {},
      asked: {}, askedT: {}, offers: [], deals: [], won: false, lost: false, keepGoing: false, last: null };
    var i = 0;
    Object.keys(NAT).forEach(function (nid) {
      var t = NAT[nid].t;
      s.nations[nid] = { id: nid, name: NAT[nid].n, ci: i++, gold: 15 + t * 5, alive: true,
        aggr: 0.75 + rnd() * 0.6, rel: Math.round(rnd() * 20 - 10), treaty: 0,
        sec: { agri: 0, ind: 0, tech: t >= 4 ? 1 : 0, trade: 0 } };
    });
    IDS.forEach(function (rid) {
      var g = REG[rid];
      s.owner[rid] = g.nat; s.troops[rid] = g.cap ? 5 + 3 * g.t : 3 + 2 * g.t; s.dev[rid] = 0; s.acted[rid] = false;
    });
    s.nations[playerNid].gold += 10;
    return s;
  }

  // Defenders fight at 1.2x; a nation's own capital is fortified at 1.5x.
  function defMult(s, rid) { return isCapital(rid) && s.owner[rid] === homeOf(rid) ? 1.5 : 1.2; }
  function winChance(A, D, mult) {
    var w = 0; mult = mult || 1.2;
    for (var i = 0; i < 400; i++) if (A * (0.8 + rnd() * 0.4) > D * mult * (0.8 + rnd() * 0.4)) w++;
    return w / 400;
  }

  function endDeal(s, a, b) { s.deals = s.deals.filter(function (d) { return !((d[0] === a && d[1] === b) || (d[0] === b && d[1] === a)); }); }
  function dropPortless(s, L) {
    s.deals = s.deals.filter(function (d) {
      var ok = s.nations[d[0]].alive && s.nations[d[1]].alive && portsOf(s, d[0]).length && portsOf(s, d[1]).length;
      if (!ok && (d[0] === s.player || d[1] === s.player)) {
        var o = d[0] === s.player ? d[1] : d[0];
        L('Your trade deal with ' + s.nations[o].name + ' ended: a side lost its last port.', true, 'bad');
      }
      return ok;
    });
  }

  function capture(s, rid, nid, troops, L) {
    var old = s.owner[rid], hadPort = portsOf(s, nid).length > 0;
    setOwner(s, rid, nid); s.troops[rid] = troops; s.dev[rid] = Math.max(0, s.dev[rid] - 1); s.acted[rid] = true;
    if (nid === s.player && REG[rid].port && !hadPort) L('You now hold a port in ' + REG[rid].n + '. Trade is open to you.', true, 'good');
    if (old && owned(s, old).length === 0 && s.nations[old].alive) {
      s.nations[old].alive = false;
      L(s.nations[old].name + ' has fallen to ' + s.nations[nid].name + '.', old === s.player || nid === s.player, 'fall');
    }
    dropPortless(s, L);
  }

  // A troops leave `from` and hit `to`. Returns what happened.
  function battle(s, from, to, A, L) {
    var D = s.troops[to];
    var ap = A * (0.8 + rnd() * 0.4), dp = D * defMult(s, to) * (0.8 + rnd() * 0.4);
    s.troops[from] -= A; s.acted[from] = true;
    endDeal(s, s.owner[from], s.owner[to]);
    var res = { won: false, attLoss: 0, defLoss: 0, from: from, to: to, sent: A };
    if (ap > dp) {
      res.won = true;
      res.attLoss = Math.min(A - 1, Math.round(A * (dp / ap) * 0.6));
      res.defLoss = D;
      capture(s, to, s.owner[from], A - res.attLoss, L);
    } else {
      res.attLoss = Math.round(A * 0.7);
      res.defLoss = Math.min(D - 1, Math.round(D * (ap / dp) * 0.5));
      s.troops[from] += A - res.attLoss;
      s.troops[to] = Math.max(1, D - res.defLoss);
    }
    return res;
  }

  function recruit(s, rid) {
    var n = s.nations[s.owner[rid]], c = recruitCost(s, n.id);
    if (n.gold < c) return false;
    n.gold -= c; s.troops[rid] += RECRUIT.n; return true;
  }
  function develop(s, rid) {
    var n = s.nations[s.owner[rid]], d = s.dev[rid];
    if (d >= MAXDEV || n.gold < devCost(d)) return false;
    n.gold -= devCost(d); s.dev[rid] = d + 1; return true;
  }
  function move(s, from, to, k) {
    if (s.acted[from] || s.owner[from] !== s.owner[to] || ADJ[from].indexOf(to) < 0) return false;
    k = Math.min(k, s.troops[from] - 1); if (k < 1) return false;
    s.troops[from] -= k; s.troops[to] += k; s.acted[from] = true; s.acted[to] = true; return true;
  }

  function playerAttack(s, from, to, k) {
    var L = log(s), victim = s.owner[to];
    if (s.owner[from] !== s.player || victim === s.player || s.acted[from] || ADJ[from].indexOf(to) < 0) return null;
    if (treatyOn(s, victim)) return null;
    k = Math.min(k, s.troops[from] - 1); if (k < 1) return null;
    var vn = s.nations[victim];
    vn.rel = Math.max(-100, vn.rel - 35);
    Object.keys(s.nations).forEach(function (id) { if (id !== victim && id !== s.player) s.nations[id].rel = Math.max(-100, s.nations[id].rel - 4); });
    var r = battle(s, from, to, k, L);
    r.victim = vn.name; checkEnd(s); return r;
  }

  function gift(s, nid) {
    var p = s.nations[s.player], n = s.nations[nid];
    if (p.gold < GIFT) return false;
    p.gold -= GIFT; n.gold += GIFT; n.rel = Math.min(100, n.rel + 15); return true;
  }
  function proposePeace(s, nid) {
    var n = s.nations[nid];
    if (s.asked[nid] === s.turn || treatyOn(s, nid)) return null;
    s.asked[nid] = s.turn;
    var ratio = power(s, s.player) / power(s, nid);
    var ok = n.rel + (ratio - 1) * 35 >= 10;
    if (ok) { n.treaty = s.turn + TREATY_TURNS; n.rel = Math.min(100, n.rel + 5); } else n.rel -= 5;
    return ok;
  }
  function breakTreaty(s, nid) {
    s.nations[nid].treaty = 0; s.nations[nid].rel = Math.max(-100, s.nations[nid].rel - 50);
    Object.keys(s.nations).forEach(function (id) { if (id !== nid && id !== s.player) s.nations[id].rel -= 8; });
  }
  // Why a trade deal between the player and nid can't happen yet ('' means it can).
  function dealInfo(s, nid) {
    var p = s.player, why = '';
    if (dealsOf(s, p).indexOf(nid) >= 0) return { has: true, why: '', value: dealValue(s.nations[p].sec.trade) };
    if (!portsOf(s, p).length) why = 'You need a port';
    else if (!portsOf(s, nid).length) why = 'They have no port';
    else if (dealsOf(s, p).length >= maxDeals(s, p)) why = 'Raise Trade for more deals';
    else if (s.askedT[nid] === s.turn) why = 'Asked this turn';
    return { has: false, why: why, value: dealValue(s.nations[p].sec.trade) };
  }
  function proposeDeal(s, nid) {
    var d = dealInfo(s, nid); if (d.has || d.why) return null;
    s.askedT[nid] = s.turn;
    var n = s.nations[nid], ok = n.rel >= -10;
    if (ok) { s.deals.push([s.player, nid]); n.rel = Math.min(100, n.rel + 5); } else n.rel -= 3;
    return ok;
  }
  function cancelDeal(s, nid) { endDeal(s, s.player, nid); s.nations[nid].rel = Math.max(-100, s.nations[nid].rel - 10); }
  function annexInfo(s, nid) {
    var n = s.nations[nid], cnt = owned(s, nid).length, ratio = power(s, s.player) / power(s, nid);
    var why = [];
    if (cnt > 8) why.push('they hold 8 provinces or fewer');
    if (n.rel < 40) why.push('relations reach Warm (40+)');
    if (ratio < 2.5) why.push('your power is 2.5x theirs');
    var bordering = owned(s, nid).some(function (r) { return ADJ[r].some(function (x) { return s.owner[x] === s.player; }); });
    if (!bordering) why.push('they share a border with you');
    return { ok: why.length === 0, why: why, cost: 25 * cnt + Math.max(0, income(s, nid)) * 3 };
  }
  function annex(s, nid) {
    var a = annexInfo(s, nid), p = s.nations[s.player];
    if (!a.ok || p.gold < a.cost) return false;
    p.gold -= a.cost;
    owned(s, nid).slice().forEach(function (r) { setOwner(s, r, s.player); s.acted[r] = true; });
    s.nations[nid].alive = false; s.nations[nid].treaty = 0;
    log(s)(s.nations[nid].name + ' joined your empire peacefully.', true, 'win');
    dropPortless(s, log(s));
    checkEnd(s); return true;
  }
  function acceptOffer(s, nid) {
    var i = s.offers.indexOf(nid); if (i < 0) return false;
    s.offers.splice(i, 1); s.nations[nid].treaty = s.turn + TREATY_TURNS; s.nations[nid].rel = Math.min(100, s.nations[nid].rel + 10); return true;
  }
  function declineOffer(s, nid) { var i = s.offers.indexOf(nid); if (i >= 0) { s.offers.splice(i, 1); s.nations[nid].rel -= 5; } }

  function log(s) {
    if (!s.pending) s.pending = [];
    return function (text, mine, kind) { s.pending.push({ text: text, mine: !!mine, kind: kind || 'info' }); };
  }

  function aiAct(s, n, L) {
    var mine = owned(s, n.id); if (!mine.length) return;
    var p = s.player;
    function foes(r) { return ADJ[r].filter(function (x) { return s.owner[x] !== n.id; }); }
    function threat(r) { return foes(r).reduce(function (m, x) { return Math.max(m, s.troops[x]); }, 0) / s.troops[r]; }
    var front = mine.filter(function (r) { return foes(r).length; });
    // spend gold: guard a threatened border first, then grow the economy, then build an army
    for (var g = 0; g < 20; g++) {
      front.sort(function (a, b) { return threat(b) - threat(a); });
      var maxT = front.length ? threat(front[0]) : 0;
      var best = null, bv = 1 / (14 * n.aggr);
      if (maxT < 1.3) {
        SECTORS.forEach(function (k) {
          if (canUpgrade(s, n.id, k) === 'Maxed' || canUpgrade(s, n.id, k) === 'Needs a port') return;
          var v = secGain(s, n.id, k) / sectorCost(s, n.id, k);
          if (v > bv) { bv = v; best = ['sec', k]; }
        });
        mine.forEach(function (r) {
          if (s.dev[r] >= MAXDEV) return;
          var v = 2 / devCost(s.dev[r]);
          if (v > bv) { bv = v; best = ['dev', r]; }
        });
      }
      if (best) {
        var cost = best[0] === 'sec' ? sectorCost(s, n.id, best[1]) : devCost(s.dev[best[1]]);
        if (n.gold >= cost) { if (best[0] === 'sec') upgrade(s, n.id, best[1]); else develop(s, best[1]); continue; }
        if (n.gold < cost + recruitCost(s, n.id) * 2 && maxT < 1) break; // save up for it
      }
      if (n.gold >= recruitCost(s, n.id)) recruit(s, front[0] || mine[0]);
      else break;
    }
    // sign trade deals with other port nations
    if (portsOf(s, n.id).length && dealsOf(s, n.id).length < maxDeals(s, n.id) - 1 && rnd() < 0.35) {
      var ids = Object.keys(s.nations).filter(function (id) {
        return id !== n.id && id !== p && s.nations[id].alive && dealsOf(s, n.id).indexOf(id) < 0 &&
          dealsOf(s, id).length < maxDeals(s, id) - 1 && portsOf(s, id).length;
      });
      if (ids.length) s.deals.push([n.id, ids[Math.floor(rnd() * ids.length)]]);
    }
    // march interior troops toward the border
    if (front.length) {
      var dist = {}, q = front.slice();
      front.forEach(function (r) { dist[r] = 0; });
      while (q.length) { var c = q.shift(); ADJ[c].forEach(function (x) { if (s.owner[x] === n.id && dist[x] === undefined) { dist[x] = dist[c] + 1; q.push(x); } }); }
      mine.forEach(function (r) {
        if (dist[r] > 0 && s.troops[r] > 2 && !s.acted[r]) {
          var to = ADJ[r].filter(function (x) { return dist[x] === dist[r] - 1; })[0];
          if (to) move(s, r, to, s.troops[r] - 1);
        }
      });
    }
    if (s.turn <= 2) return;
    var maxAtk = 1 + Math.floor(Math.sqrt(mine.length) / 2);
    for (var k = 0; k < maxAtk; k++) {
      var tgt = null, bs = 0;
      owned(s, n.id).forEach(function (src) {
        if (s.acted[src] || s.troops[src] < 5) return;
        foes(src).forEach(function (t) {
          var o = s.owner[t];
          if (o === p && treatyOn(s, n.id)) return;
          if (o === p && s.turn <= 5) return;
          var need = 1.45 / n.aggr + (o === p ? 0.3 + Math.max(0, n.rel) / 100 : 0);
          // ports and resources are worth fighting for
          var want = (REG[t].port && !portsOf(s, n.id).length ? 0.25 : 0) + (REG[t].res ? 0.05 : 0);
          var sc = (s.troops[src] - 1) / (s.troops[t] * defMult(s, t) + 0.5);
          if (sc > need && sc + want > bs) { bs = sc + want; tgt = [src, t]; }
        });
      });
      if (!tgt) break;
      var victim = s.owner[tgt[1]], vname = s.nations[victim].name;
      var r = battle(s, tgt[0], tgt[1], s.troops[tgt[0]] - 1, L);
      var rn = REG[tgt[1]].n;
      if (victim === p) L(n.name + (r.won ? ' captured your ' + rn + '.' : ' attacked your ' + rn + ' and was pushed back.'), true, r.won ? 'loss' : 'hold');
      else if (r.won) L(n.name + ' took ' + rn + ' from ' + vname + '.', false, 'war');
    }
  }

  function randomEvent(s, L) {
    if (rnd() > 0.35) return;
    var mine = owned(s, s.player); if (!mine.length) return;
    var r = mine[Math.floor(rnd() * mine.length)], p = s.nations[s.player], x = rnd(), e = econ(s, s.player);
    function pay(g, text) { g = Math.max(8, Math.round(g)); p.gold += g; L(text.replace('#', g), true, 'good'); }
    if (x < 0.15 && e.farms) pay(e.farm * 1.5, 'Bumper harvest: your farmland sells for +# gold.');
    else if (x < 0.3 && e.oil + e.ore) pay(e.ind * 1.5, 'Commodity prices spike: your oil and metals earn +# gold.');
    else if (x < 0.42 && e.ports) pay((e.trade + e.deals) * 1.5 + 6, 'A trade fair fills your ports: +# gold.');
    else if (x < 0.52 && e.hubs) pay(e.tech * 2, 'A tech breakthrough licenses abroad: +# gold.');
    else if (x < 0.62) pay(income(s, s.player) * 0.5, 'Boom year: markets surge, +# gold.');
    else if (x < 0.78) { s.troops[r] += 6; L('Volunteers rally in ' + REG[r].n + ': +6 troops.', true, 'good'); }
    else if (x < 0.9 && mine.length > 2) { var lost = Math.floor(s.troops[r] * 0.25); s.troops[r] -= lost; L('Unrest in ' + REG[r].n + ': ' + lost + ' troops desert.', true, 'bad'); }
    else if (s.dev[r] < MAXDEV) { s.dev[r]++; L('New roads in ' + REG[r].n + ': it builds up a level.', true, 'good'); }
  }

  function checkEnd(s) {
    var mine = owned(s, s.player).length;
    if (mine === 0) s.lost = true;
    var rivals = Object.keys(s.nations).filter(function (id) { return id !== s.player && s.nations[id].alive; }).length;
    if (!s.won && (mine >= Math.ceil(IDS.length * WIN_SHARE) || rivals === 0)) s.won = true;
  }

  function endTurn(s) {
    var L = log(s), p = s.player;
    var order = Object.keys(s.nations).filter(function (id) { return id !== p && s.nations[id].alive; });
    order.sort(function () { return rnd() - 0.5; });
    order.forEach(function (id) {
      var n = s.nations[id]; if (!n.alive) return;
      n.gold = Math.max(0, n.gold + income(s, id));
      aiAct(s, n, L);
    });
    var pn = s.nations[p];
    pn.gold = Math.max(0, pn.gold + income(s, p));
    // local militia refills small garrisons; bigger armies must be recruited
    IDS.forEach(function (r) { if (s.troops[r] < 6 + 2 * REG[r].t) s.troops[r] += REG[r].cap ? 2 : 1; s.acted[r] = false; });
    Object.keys(s.nations).forEach(function (id) {
      var n = s.nations[id]; if (id === p || !n.alive) return;
      if (n.rel > 0) n.rel--; else if (n.rel < 0) n.rel++;
      if (n.treaty && n.treaty === s.turn + 1) L('Your peace treaty with ' + n.name + ' has ended.', true, 'info');
    });
    s.offers = [];
    order.forEach(function (id) {
      var n = s.nations[id];
      if (!n.alive || treatyOn(s, id) || n.rel < -40) return;
      var borders = owned(s, id).some(function (r) { return ADJ[r].some(function (x) { return s.owner[x] === p; }); });
      if (borders && power(s, p) >= 2 * power(s, id) && rnd() < 0.15) s.offers.push(id);
    });
    dropPortless(s, L);
    randomEvent(s, L);
    s.turn++;
    checkEnd(s);
    var rep = { turn: s.turn - 1, items: s.pending || [], offers: s.offers.slice() };
    s.pending = []; s.last = rep;
    return rep;
  }

  return { init: init, newGame: newGame, owned: owned, income: income, econ: econ, regionIncome: regionIncome, upkeep: upkeep,
    power: power, troopsOf: troopsOf, devCost: devCost, secCost: secCost, sectorCost: sectorCost, secGain: secGain, canUpgrade: canUpgrade, upgrade: upgrade,
    recruitCost: recruitCost, winChance: winChance, defMult: defMult, recruit: recruit, develop: develop, move: move,
    playerAttack: playerAttack, gift: gift, proposePeace: proposePeace, breakTreaty: breakTreaty, annexInfo: annexInfo,
    annex: annex, acceptOffer: acceptOffer, declineOffer: declineOffer, endTurn: endTurn, treatyOn: treatyOn, homeOf: homeOf,
    isCapital: isCapital, dealsOf: dealsOf, dealValue: dealValue, maxDeals: maxDeals, dealInfo: dealInfo, proposeDeal: proposeDeal, cancelDeal: cancelDeal,
    portsOf: portsOf, resYield: resYield, setOwner: setOwner,
    REG: function () { return REG; }, ADJ: function () { return ADJ; }, IDS: function () { return IDS; }, NAT: function () { return NAT; },
    RECRUIT: RECRUIT, MAXDEV: MAXDEV, MAXSEC: MAXSEC, SECTORS: SECTORS, GIFT: GIFT, WIN_SHARE: WIN_SHARE };
})();
if (typeof module !== 'undefined') module.exports = WC;
