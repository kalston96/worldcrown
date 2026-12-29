{
const MAP = JSON.parse(document.getElementById('mapdata').textContent);
WC.init(MAP);
const REG = WC.REG(), ADJ = WC.ADJ(), IDS = WC.IDS(), NAT = WC.NAT();
const SAVE = 'worldcrown-save-v3';
const $ = id => document.getElementById(id);
const wrap = $('mapwrap'), svg = $('map'), world = $('world'), panel = $('panel'), modal = $('modal');
let S = null, mode = 'pick', sel = null, pickNid = null, atkFrom = null, amount = 0, moveTo = null;
const view = { x: 0, y: 0, k: 1 }, MAXK = 16;

// ---------- colours ----------
const COLORS = {};
function colorOf(nid) {
  if (S && nid === S.player) return '#f5b82e';
  if (!COLORS[nid]) {
    const i = Object.keys(COLORS).length;
    let h = (i * 137.508 + 200) % 360;
    if (h > 30 && h < 62) h += 40;
    COLORS[nid] = `hsl(${h.toFixed(0)} ${34 + (i % 3) * 8}% ${40 + (i % 4) * 5}%)`;
  }
  return COLORS[nid];
}
IDS.forEach(r => colorOf(WC.homeOf(r)));

// ---------- draw the map once ----------
const NS = 'http://www.w3.org/2000/svg';
function el(tag, attrs, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
el('rect', { width: MAP.w, height: MAP.h, fill: 'url(#waves)' }, world);
const gGrat = el('g', {}, world), gShadow = el('g', { class: 'shadow', transform: 'translate(3,5)' }, world), gRim = el('g', { class: 'rim' }, world);
const gReg = el('g', {}, world), gSea = el('g', {}, world), gNm = el('g', {}, world), gRs = el('g', { class: 'rs' }, world), gBd = el('g', {}, world), gFx = el('g', { class: 'fx' }, world);
for (let x = 0; x <= MAP.w; x += 150) el('path', { d: `M${x},0V${MAP.h}`, class: 'grat' }, gGrat);
for (let y = 0; y <= MAP.h; y += 120) el('path', { d: `M0,${y}H${MAP.w}`, class: 'grat' }, gGrat);
const P = {}, B = {}, N = {}, CAP = {}, RS = {};
const ICON = { farm: '\u{1F33E}', oil: '\u{1F6E2}\uFE0F', ore: '\u26CF\uFE0F', tech: '\u{1F4A1}', port: '\u2693' };
const RESNAME = { farm: 'Farmland', oil: 'Oil', ore: 'Metals', tech: 'Tech hub' };
function icons(r) { return (r.res ? ICON[r.res] : '') + (r.port ? ICON.port : ''); }
const STAR = 'M0,-6 1.8,-1.9 6,-1.9 2.6,0.8 3.8,5 0,2.5 -3.8,5 -2.6,0.8 -6,-1.9 -1.8,-1.9Z';
el('path', { d: MAP.land }, gShadow);
el('path', { d: MAP.land, 'vector-effect': 'non-scaling-stroke' }, gRim);
MAP.r.forEach(r => {
  P[r.id] = el('path', { d: r.d, class: 'rg', 'data-id': r.id, 'vector-effect': 'non-scaling-stroke' }, gReg);
  const g = el('g', { class: 'bd' }, gBd); el('circle', { r: 16, class: 'ring', 'data-id': r.id }, g); el('circle', { r: 12, 'data-id': r.id }, g);
  if (r.cap) CAP[r.id] = el('path', { d: STAR, class: 'cap', transform: 'translate(12,-12)' }, g);
  el('text', {}, g); B[r.id] = g;
  const t = el('text', { class: 'nm' }, gNm); t.textContent = r.n; N[r.id] = t;
  if (icons(r)) { const ic = el('text', {}, gRs); ic.textContent = icons(r); RS[r.id] = ic; }
});
MAP.sea.forEach(([a, b]) => {
  const A = REG[a], C = REG[b];
  if (Math.hypot(A.x - C.x, A.y - C.y) > 260) return;
  el('path', { d: `M${A.x},${A.y}L${C.x},${C.y}`, class: 'sea', 'vector-effect': 'non-scaling-stroke' }, gSea);
});

// ---------- pan and zoom ----------
let lastK = 0, pinching = false;
// Troop badges, icons and names show only where a piece is big enough on screen,
// biggest pieces first, and never on top of each other.
function labels() {
  const k = view.k, s = 1 / k * (k < 0.6 ? 0.8 : 1);
  lastK = k;
  const order = MAP.r.slice().sort((a, b) => b.sz - a.sz), taken = new Set(), names = new Set();
  const cell = (x, y, cw, ch) => Math.floor(x * k / cw) + ':' + Math.floor(y * k / ch);
  const free = (set, r, cw, ch) => {
    const cx = Math.floor(r.x * k / cw), cy = Math.floor(r.y * k / ch);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (set.has((cx + i) + ':' + (cy + j))) return false;
    return true;
  };
  order.forEach(r => {
    const px = r.sz * k, keep = r.id === sel || r.id === moveTo || r.id === atkFrom;
    const showB = !!S && (keep || (px >= 34 && free(taken, r, 34, 34)));
    if (showB) taken.add(cell(r.x, r.y, 34, 34));
    const showN = px >= 90 && free(names, r, 110, 26);
    if (showN) names.add(cell(r.x, r.y, 110, 26));
    const showI = showB && px >= 64;
    const g = B[r.id];
    if (showB) g.setAttribute('transform', `translate(${r.x},${r.y}) scale(${s})`);
    if (g.style.display !== (showB ? '' : 'none')) g.style.display = showB ? '' : 'none';
    if (showN) N[r.id].setAttribute('transform', `translate(${r.x},${r.y + (showB ? 32 : 0) / k}) scale(${1 / k})`);
    if (N[r.id].style.display !== (showN ? '' : 'none')) N[r.id].style.display = showN ? '' : 'none';
    if (RS[r.id]) {
      if (showI) RS[r.id].setAttribute('transform', `translate(${r.x},${r.y + 21 / k}) scale(${1 / k})`);
      if (RS[r.id].style.display !== (showI ? '' : 'none')) RS[r.id].style.display = showI ? '' : 'none';
    }
  });
}
// The svg is twice the size of the screen (half a screen of margin all round), so a swipe can
// slide it with a cheap CSS transform and only redraw once the finger lifts.
function clampView(v) {
  const W = wrap.clientWidth, H = wrap.clientHeight;
  const minK = Math.min(W / MAP.w, H / MAP.h) * 0.9;
  v.k = Math.max(minK, Math.min(MAXK, v.k));
  const mw = MAP.w * v.k, mh = MAP.h * v.k;
  v.x = mw < W ? (W - mw) / 2 : Math.min(60, Math.max(W - mw - 60, v.x));
  v.y = mh < H ? (H - mh) / 2 : Math.min(60, Math.max(H - mh - 60, v.y));
  return v;
}
function applyView() {
  clampView(view);
  const W = wrap.clientWidth, H = wrap.clientHeight;
  world.setAttribute('transform', `translate(${view.x + W / 2},${view.y + H / 2}) scale(${view.k})`);
  svg.style.transform = '';
  if (view.k !== lastK) labels();
}
// Show where the map is heading during a gesture without redrawing it.
function preview(v) {
  const f = v.k / view.k;
  svg.style.transform = `translate(${v.x - view.x * f}px,${v.y - view.y * f}px) scale(${f})`;
}
function zoomAt(f, cx, cy) {
  const k2 = Math.max(0.05, Math.min(MAXK, view.k * f));
  view.x = cx - (cx - view.x) * (k2 / view.k); view.y = cy - (cy - view.y) * (k2 / view.k); view.k = k2; applyView();
}
function fitTo(ids, pad) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  ids.forEach(id => { const r = REG[id], h = r.sz / 2; x0 = Math.min(x0, r.x - h); y0 = Math.min(y0, r.y - h); x1 = Math.max(x1, r.x + h); y1 = Math.max(y1, r.y + h); });
  const W = wrap.clientWidth, H = wrap.clientHeight; pad = pad || 120;
  view.k = Math.min(W / (x1 - x0 + pad), H / (y1 - y0 + pad), 8);
  view.x = W / 2 - (x0 + x1) / 2 * view.k; view.y = H / 2 - (y0 + y1) / 2 * view.k; applyView();
}
function homeIds() {
  const mine = mineIds(), cap = mine.find(r => REG[r].cap && REG[r].nat === S.player) || mine[0];
  if (!cap) return mine;
  const c = REG[cap], near = mine.filter(r => Math.hypot(REG[r].x - c.x, REG[r].y - c.y) < 220);
  return near.length ? near : mine;
}
function fitWorld() { view.k = 0.01; applyView(); }
const ptrs = new Map(); let down = null, pinch = null, live = null;
const local = e => { const r = wrap.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
svg.addEventListener('pointerdown', e => {
  svg.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, local(e));
  if (ptrs.size === 1) down = { ...local(e), t: Date.now(), id: e.target.getAttribute && e.target.getAttribute('data-id'), moved: false };
  if (ptrs.size === 2) {
    const [a, b] = [...ptrs.values()], base = live || view;
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, v: { ...base } };
    pinching = true; if (down) down.moved = true;
  }
});
svg.addEventListener('pointermove', e => {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.set(e.pointerId, local(e));
  if (ptrs.size === 2 && pinch) {
    const [a, b] = [...ptrs.values()], f = Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, p = pinch.v;
    const k2 = Math.max(0.05, Math.min(MAXK, p.k * f)), g = k2 / p.k;
    live = clampView({ k: k2, x: mx - (pinch.mx - p.x) * g, y: my - (pinch.my - p.y) * g });
    preview(live);
  } else if (down && !pinch) {
    const q = local(e), dx = q.x - down.x, dy = q.y - down.y;
    if (Math.hypot(dx, dy) > 8) down.moved = true;
    if (down.moved) { live = clampView({ k: view.k, x: view.x + dx, y: view.y + dy }); preview(live); }
  }
});
function commit() { if (live) { view.x = live.x; view.y = live.y; view.k = live.k; live = null; } applyView(); }
function endPtr(e) {
  ptrs.delete(e.pointerId);
  if (ptrs.size < 2 && pinch) { pinch = null; pinching = false; }
  if (ptrs.size === 0) {
    if (down && !down.moved && down.id) tap(down.id);
    down = null; commit();
  } else if (ptrs.size === 1 && down) {
    // one finger left after a pinch: carry on panning from where things are now
    commit(); const [q] = [...ptrs.values()]; down = { ...q, moved: true };
  }
}
svg.addEventListener('pointerup', endPtr);
svg.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); if (ptrs.size === 0) { down = null; pinch = null; pinching = false; commit(); } });
svg.addEventListener('wheel', e => { e.preventDefault(); const q = local(e); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, q.x, q.y); }, { passive: false });
new ResizeObserver(() => applyView()).observe(wrap);

// ---------- helpers ----------
const nat = id => S.nations[id];
const mineIds = () => WC.owned(S, S.player);
function relLabel(v) { return v <= -50 ? 'Hostile' : v < -10 ? 'Wary' : v <= 10 ? 'Neutral' : v < 40 ? 'Friendly' : 'Warm'; }
function difficulty(nid) { const t = NAT[nid].t; return t >= 4 ? 'Easy' : t >= 2 ? 'Normal' : 'Hard'; }
function assets(ids) {
  const c = { farm: 0, oil: 0, ore: 0, tech: 0 }; let ports = 0;
  ids.forEach(r => { if (REG[r].res) c[REG[r].res]++; if (REG[r].port) ports++; });
  const parts = Object.keys(c).filter(k => c[k]).map(k => `${ICON[k]} ${c[k]} ${RESNAME[k].toLowerCase()}${k === 'tech' && c[k] > 1 ? 's' : ''}`);
  parts.push(ports ? `${ICON.port} ${ports} port${ports > 1 ? 's' : ''}` : 'landlocked, no port');
  return parts.join(', ');
}
function save() { try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch (e) {} }
function load() { try { const v = JSON.parse(localStorage.getItem(SAVE)); return v && v.v === 3 && !v.lost ? v : null; } catch (e) { return null; } }
let toastTimer = 0;
function toast(msg, kind) { const t = $('toast'); t.textContent = msg; t.className = 'on ' + (kind || ''); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.className = kind || '', 2800); }
function flash(rid) { const p = P[rid]; p.classList.remove('flash'); void p.getBBox(); p.classList.add('flash'); }

// ---------- treasury ----------
let shownGold = null, goldAnim = 0;
function setGold(v) {
  const t = $('treasury'), b = $('gold');
  if (shownGold === null || shownGold === v) { shownGold = v; b.textContent = v; return; }
  const from = shownGold, d = v - from, t0 = performance.now();
  shownGold = v; cancelAnimationFrame(goldAnim);
  t.classList.remove('up', 'down'); void t.offsetWidth; t.classList.add(d > 0 ? 'up' : 'down');
  const pop = $('gpop'); pop.textContent = (d > 0 ? '+' : '') + d; pop.style.color = d > 0 ? '#5ff0c0' : '#ff8b8e';
  pop.classList.remove('go'); void pop.offsetWidth; pop.classList.add('go');
  const step = now => { const k = Math.min(1, (now - t0) / 600); b.textContent = Math.round(from + d * (1 - Math.pow(1 - k, 3))); if (k < 1) goldAnim = requestAnimationFrame(step); };
  goldAnim = requestAnimationFrame(step);
}
const COIN = '<i class="coin"></i>';

// ---------- online: leaderboard and live player count ----------
// API_URL is the address of the free Cloudflare backend in worker/. Empty means play offline.
const API_URL = '/*API*/'.startsWith('/*') ? '' : '/*API*/';
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let online = null;
async function net(path, body) {
  if (!API_URL || typeof fetch !== 'function') return null;
  try {
    const ctl = typeof AbortController === 'function' ? new AbortController() : null, t = ctl && setTimeout(() => ctl.abort(), 6000);
    const r = await fetch(API_URL + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: ctl && ctl.signal } : { signal: ctl && ctl.signal });
    if (t) clearTimeout(t);
    const d = await r.json().catch(() => null);
    return d ? Object.assign(d, { _ok: r.ok }) : null;
  } catch (e) { return null; }
}
function sessionId() {
  try { let v = sessionStorage.getItem('wc-sid'); if (!v) { v = Array.from({ length: 24 }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join(''); sessionStorage.setItem('wc-sid', v); } return v; }
  catch (e) { return null; }
}
async function ping() {
  if (!API_URL || (typeof document.visibilityState === 'string' && document.visibilityState !== 'visible')) return;
  const sid = sessionId(); if (!sid) return;
  const d = await net('/ping', { sid });
  if (d && typeof d.online === 'number') { online = d.online; if (mode === 'pick') render(); }
  if (d && S && !S.online && !S.won && !S.lost) registerGame(); // the first try failed, so try again now we're back online
}
const onlineLine = () => (online !== null ? `<p class="k">${online} ${online === 1 ? 'player' : 'players'} online now.</p>` : '');
let registering = null; // the game whose /start request is still on its way
async function registerGame() {
  if (!S || S.online || registering === S) return;
  // Keep hold of this game: on a slow connection the player may start another one before the
  // answer arrives, and that answer must not be attached to the new game.
  const game = S; registering = game;
  const d = await net('/start', { nat: game.player, turn: game.turn }); // turn > 1 for a save from before the leaderboard
  if (registering === game) registering = null;
  if (d && d.gid && S === game && !game.online) { game.online = { gid: String(d.gid), token: String(d.token) }; save(); }
}
function savedName() { try { return localStorage.getItem('wc-name') || ''; } catch (e) { return ''; } }
function scoreForm() {
  if (!API_URL || !S || (S.online && S.online.sent)) return '';
  if (!S.online) return '<p class="k">This game never reached the leaderboard server, so this win can\'t be posted.</p>';
  return `<div class="score"><label for="pname">Your name on the leaderboard</label><input id="pname" maxlength="16" autocomplete="nickname" value="${esc(savedName())}" placeholder="2 to 16 letters">
    <div class="row">${btn('postscore', 'Post my win', `${S.turn} turns, ${difficulty(S.player)}`, 'gold')}</div></div>`;
}
async function boardHtml() {
  const d = await net('/leaderboard');
  if (!d || !d.boards) return `<h3>Leaderboard</h3><p class="k">${API_URL ? "The leaderboard can't be reached right now. Try again in a minute." : 'The leaderboard works on the public play link.'}</p><div class="row">${btn('closemodal', 'Close', '', 'gold')}</div>`;
  const NAMES = WC.NAT();
  const board = (diff) => {
    const rows = (d.boards[diff] || []).slice(0, 20);
    return `<div class="k" style="margin-top:12px">${diff} countries</div>` + (rows.length ? rows.map((x, i) => `<div class="rank"><span class="num k">${i + 1}</span><span></span><span>${esc(x.name)} <small class="k">${esc(NAMES[x.nat] ? NAMES[x.nat].n : String(x.nat).toUpperCase())}</small></span><span class="num">${esc(x.turns)}</span><span class="k">turns</span></div>`).join('') : '<p class="k">No wins yet. Be the first.</p>');
  };
  return `<h3>Leaderboard</h3><p class="k">Fewest turns to win.${typeof d.online === 'number' ? ` ${d.online} playing now.` : ''}</p>${['Hard', 'Normal', 'Easy'].map(board).join('')}<div class="row">${btn('closemodal', 'Close', '', 'gold')}</div>`;
}


// ---------- battle effects ----------
function battleFx(from, to, won, lossA, lossD) {
  const A = REG[from], C = REG[to], k = view.k;
  const mx = (A.x + C.x) / 2, my = (A.y + C.y) / 2 - Math.hypot(C.x - A.x, C.y - A.y) * 0.3;
  const col = won ? '#ffd968' : '#ff6b6f';
  const arc = el('path', { d: `M${A.x},${A.y}Q${mx},${my} ${C.x},${C.y}`, stroke: col, 'stroke-width': 5 / k, opacity: 0.95 }, gFx);
  const len = arc.getTotalLength ? arc.getTotalLength() : 300;
  arc.style.strokeDasharray = len; arc.style.strokeDashoffset = len;
  const ring = el('circle', { cx: C.x, cy: C.y, r: 0, fill: 'none', stroke: col, 'stroke-width': 4 / k }, gFx);
  const ring2 = el('circle', { cx: C.x, cy: C.y, r: 0, fill: col, opacity: 0 }, gFx);
  const t1 = el('text', { x: C.x, y: C.y, fill: '#ff8b8e', transform: `translate(${C.x},${C.y}) scale(${1 / k}) translate(${-C.x},${-C.y})`, opacity: 0 }, gFx);
  t1.textContent = '-' + lossD;
  const t2 = el('text', { x: A.x, y: A.y, fill: '#ff8b8e', transform: `translate(${A.x},${A.y}) scale(${1 / k}) translate(${-A.x},${-A.y})`, opacity: 0 }, gFx);
  t2.textContent = '-' + lossA;
  const t0 = performance.now(), R = 40 / k;
  const step = now => {
    const e = (now - t0) / 1000;
    arc.style.strokeDashoffset = len * (1 - Math.min(1, e / 0.35));
    arc.setAttribute('opacity', e < 0.6 ? 0.95 : Math.max(0, 0.95 - (e - 0.6) * 3));
    const b = Math.max(0, Math.min(1, (e - 0.3) / 0.5));
    ring.setAttribute('r', R * b); ring.setAttribute('opacity', 1 - b);
    ring2.setAttribute('r', R * 0.6 * b); ring2.setAttribute('opacity', b > 0 ? 0.45 * (1 - b) : 0);
    const f = Math.max(0, Math.min(1, (e - 0.4) / 1));
    [t1, t2].forEach(t => { t.setAttribute('opacity', f > 0 ? 1 - f * f : 0); t.setAttribute('y', (t === t1 ? C.y : A.y) - 18 / k - f * 26 / k); });
    if (e < 1.5) requestAnimationFrame(step); else [arc, ring, ring2, t1, t2].forEach(x => x.remove());
  };
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { [arc, ring, ring2, t1, t2].forEach(x => x.remove()); return; }
  requestAnimationFrame(step);
}

// ---------- paint ----------
const LAST = {};
function setIf(id, key, v, fn) { const o = LAST[id] || (LAST[id] = {}); if (o[key] !== v) { o[key] = v; fn(v); } }
function paint() {
  const targets = new Set();
  if (S && mode === 'move' && sel) ADJ[sel].forEach(x => { if (S.owner[x] === S.player) targets.add(x); });
  if (S && mode === 'play' && sel && S.owner[sel] === S.player && !S.acted[sel]) ADJ[sel].forEach(x => { if (S.owner[x] !== S.player) targets.add(x); });
  MAP.r.forEach(r => {
    const id = r.id, own = S ? S.owner[id] : r.nat, p = P[id], g = B[id];
    const pickMe = mode === 'pick' && pickNid && r.nat === pickNid, isMine = !!S && own === S.player;
    setIf(id, 'f', pickMe ? '#f5b82e' : colorOf(own), v => { p.style.fill = v; });
    const cls = 'rg' + (id === sel || id === moveTo ? ' sel' : '') + (mode === 'play' && targets.has(id) && id !== sel ? ' tgt' : '') +
      (mode === 'move' && targets.has(id) && id !== moveTo ? ' mv' : '') + (isMine ? ' mine' : '');
    setIf(id, 'c', cls, v => p.setAttribute('class', v));
    if (S) {
      setIf(id, 'bf', colorOf(own), v => { g.children[1].style.fill = v; });
      if (CAP[id]) setIf(id, 'cp', (own === r.nat ? 1 : 0) + (isMine ? 2 : 0), v => { CAP[id].style.display = v & 1 ? '' : 'none'; CAP[id].setAttribute('class', 'cap' + (v & 2 ? ' mine' : '')); });
      setIf(id, 't', S.troops[id], v => { g.lastChild.textContent = v; });
      setIf(id, 'bc', 'bd' + (isMine ? ' mine' : '') + (isMine && S.acted[id] ? ' used' : ''), v => g.setAttribute('class', v));
    }
  });
  if (S && !LAST._badges) { LAST._badges = 1; lastK = 0; applyView(); }
  if (!S && LAST._badges) { LAST._badges = 0; lastK = 0; applyView(); }
  if (S && sel && B[sel] && B[sel].style.display === 'none') {
    const r = REG[sel], k = view.k; B[sel].setAttribute('transform', `translate(${r.x},${r.y}) scale(${1 / k * (k < 0.6 ? 0.8 : 1)})`); B[sel].style.display = '';
  }
  if (S) {
    const p = nat(S.player), inc = WC.income(S, S.player), mine = mineIds().length;
    $('me').textContent = p.name;
    $('turnlbl').textContent = 'Turn ' + S.turn;
    setGold(p.gold);
    $('inc').textContent = (inc >= 0 ? '+' : '') + inc + ' per turn';
    $('inc').classList.toggle('neg', inc < 0);
    $('share').textContent = Math.round(mine / IDS.length * 100) + '%';
    $('top').style.visibility = '';
    $('endturn').hidden = false;
  } else { $('top').style.visibility = 'hidden'; $('endturn').hidden = true; }
}

// ---------- panels ----------
function btn(act, label, sub, cls, dis, arg) {
  return `<button class="btn ${cls || ''}" data-act="${act}"${arg ? ` data-arg="${arg}"` : ''}${dis ? ' disabled' : ''}>${label}${sub ? `<small>${sub}</small>` : ''}</button>`;
}
function render() {
  paint();
  if (mode === 'pick') return panelPick();
  if (mode === 'move') return panelMove();
  if (!sel) return panelIdle();
  if (S.owner[sel] === S.player) return panelOwn();
  return panelForeign();
}
function panelPick() {
  if (!pickNid) {
    const saved = load();
    panel.innerHTML = `<h2>Choose your nation</h2><p class="lead">Tap any country on the map to lead it. Bigger nations are easier.</p>
      ${onlineLine()}<div class="row">${saved ? btn('continue', 'Continue saved game', `${saved.nations[saved.player].name}, turn ${saved.turn}`, 'gold') : ''}${btn('rules', 'How to play')}${API_URL ? btn('leaderboard', 'Leaderboard') : ''}</div>`;
    return;
  }
  const regs = IDS.filter(r => REG[r].nat === pickNid), d = difficulty(pickNid), nm = NAT[pickNid].n;
  panel.innerHTML = `<h2>${nm}<span class="tag diff">${d}</span></h2>
    <p>${regs.length} province${regs.length > 1 ? 's' : ''}: ${assets(regs)}.</p>
    <p>${d === 'Easy' ? 'A great power with a strong economy.' : d === 'Normal' ? 'A solid start with room to grow.' : 'Small and exposed. Play smart and make friends.'}</p>
    <div class="row">${btn('start', 'Lead ' + nm, 'Start a new game', 'gold')}${btn('unpick', 'Pick another')}</div>`;
}
function panelIdle() {
  const mine = mineIds(), ready = mine.filter(r => !S.acted[r]).length, goal = Math.ceil(IDS.length * WC.WIN_SHARE);
  panel.innerHTML = `<h2>${nat(S.player).name}, turn ${S.turn}</h2>
    <p>You hold <b class="lead">${mine.length}</b> of ${IDS.length} provinces. Win at ${goal}. ${ready} still have orders this turn.</p>
    <div class="meter"><i style="width:${Math.min(100, mine.length / goal * 100)}%"></i></div>
    <p>${assets(mine)}.</p>
    <div class="row">${btn('economy', 'Economy', `${COIN}${WC.income(S, S.player)} per turn`, 'gold')}${btn('report', 'Last report')}${btn('ranks', 'Rankings')}${btn('menu', 'Menu')}</div>`;
}
function resLine(rid) {
  const r = REG[rid], bits = [];
  if (r.res) bits.push(`${ICON[r.res]} ${RESNAME[r.res]}`);
  bits.push(r.port ? `${ICON.port} Port` : 'Inland');
  return `<div class="res">${bits.map(b => `<span>${b}</span>`).join('')}</div>`;
}
function facts(rid) {
  return `<div class="facts"><div><b class="num">${S.troops[rid]}</b><small>troops</small></div><div><b class="num">+${WC.regionIncome(S, rid)}</b><small>gold/turn</small></div><div><b class="num">${WC.defMult(S, rid) > 1.2 ? 'x1.5' : 'x1.2'}</b><small>defence</small></div></div>${resLine(rid)}`;
}
function panelOwn() {
  const g = nat(S.player).gold, used = S.acted[sel], rc = WC.recruitCost(S, S.player);
  const foes = ADJ[sel].filter(x => S.owner[x] !== S.player).length;
  panel.innerHTML = `<h2><span class="dot" style="background:#f5b82e"></span>${REG[sel].n}${WC.defMult(S, sel) > 1.2 ? '<span class="tag">Capital</span>' : ''}${used ? '<span class="tag">Orders used</span>' : ''}</h2>
    ${facts(sel)}
    <div class="row">${btn('recruit', `Recruit +${WC.RECRUIT.n}`, `${COIN}${rc}`, 'gold', g < rc)}
    ${btn('move', 'Move troops', used ? 'Used this turn' : 'To your neighbour', '', used || S.troops[sel] < 2 || !ADJ[sel].some(x => S.owner[x] === S.player))}</div>
    <p>${used ? 'This province already acted. Recruiting still works.' : foes ? `Borders ${foes} foreign province${foes > 1 ? 's' : ''}. Tap a dashed one to attack.` : 'Safe inside your borders. Move troops to the front.'}</p>
    <div class="row">${btn('economy', 'Grow economy', 'For your whole country')}${btn('close', 'Done')}</div>`;
}
function panelForeign() {
  const oid = S.owner[sel], o = nat(oid), treaty = WC.treatyOn(S, oid);
  const srcs = ADJ[sel].filter(x => S.owner[x] === S.player && !S.acted[x] && S.troops[x] >= 2).sort((a, b) => S.troops[b] - S.troops[a]);
  const touching = ADJ[sel].some(x => S.owner[x] === S.player);
  if (!srcs.includes(atkFrom)) { atkFrom = srcs[0] || null; amount = atkFrom ? Math.max(1, Math.round((S.troops[atkFrom] - 1) * 0.75)) : 0; }
  let war = '';
  if (!touching) war = `<p>Not on your border yet. Expand toward it first.</p>`;
  else if (treaty) war = `<p>You have a peace treaty until turn ${o.treaty}.</p><div class="row">${btn('break', 'Break treaty', 'Everyone will trust you less', 'red')}</div>`;
  else if (!atkFrom) war = `<p>Your bordering provinces have used their orders or have too few troops. Try next turn.</p>`;
  else {
    const max = S.troops[atkFrom] - 1, ch = Math.round(WC.winChance(amount, S.troops[sel], WC.defMult(S, sel)) * 100);
    war = `<div class="chips">${srcs.map(r => `<button class="chip ${r === atkFrom ? 'on' : ''}" data-act="from" data-arg="${r}">From ${REG[r].n} (${S.troops[r]})</button>`).join('')}</div>
      <div class="odds"><span>Send <b class="num" id="amt">${amount}</b> of ${max}</span><span>Win chance <b class="num" id="odds" style="color:${ch >= 60 ? 'var(--teal)' : ch >= 35 ? 'var(--gold)' : 'var(--red)'}">${ch}%</b></span></div>
      <input type="range" id="slider" min="1" max="${max}" value="${amount}" aria-label="Troops to send">
      <div class="row">${btn('attack', `Attack ${REG[sel].n}`, `They have ${S.troops[sel]} troops${WC.defMult(S, sel) > 1.2 ? ', fortified capital' : ''}`, 'red')}</div>`;
  }
  const an = WC.annexInfo(S, oid), pg = nat(S.player).gold, dl = WC.dealInfo(S, oid), cnt = WC.owned(S, oid).length;
  const deal = dl.has ? btn('canceldeal', 'End trade deal', `You earn +${dl.value} a turn from it`, '', false)
    : btn('deal', 'Trade deal', dl.why || `+${dl.value} gold a turn for each of you`, 'teal', !!dl.why);
  panel.innerHTML = `<h2><span class="dot" style="background:${colorOf(oid)}"></span>${REG[sel].n}${REG[sel].n !== o.name ? `<span class="tag">${o.name}</span>` : ''}</h2>
    ${facts(sel)}
    <p>${o.name}: <b class="lead">${relLabel(o.rel)}</b> toward you (${o.rel}). ${cnt} province${cnt > 1 ? 's' : ''}, power ${WC.power(S, oid)} vs your ${WC.power(S, S.player)}.${dl.has ? ' You trade with them.' : ''}</p>
    ${war}
    <div class="row">${btn('gift', `Gift ${WC.GIFT} gold`, `${COIN}${WC.GIFT}, relations +15`, 'teal', pg < WC.GIFT)}
    ${btn('peace', 'Offer peace', treaty ? 'Treaty active' : S.asked[oid] === S.turn ? 'Asked this turn' : `${8} turns, no attacks`, 'teal', treaty || S.asked[oid] === S.turn)}
    ${btn('annex', 'Annex', an.ok ? `${COIN}${an.cost}` : 'Needs: ' + an.why[0], 'teal', !an.ok || pg < an.cost)}</div>
    <div class="row">${deal}${btn('close', 'Done')}</div>`;
  const sl = $('slider');
  if (sl) sl.addEventListener('input', () => {
    amount = +sl.value; $('amt').textContent = amount;
    const ch = Math.round(WC.winChance(amount, S.troops[sel], WC.defMult(S, sel)) * 100), o2 = $('odds');
    o2.textContent = ch + '%'; o2.style.color = ch >= 60 ? 'var(--teal)' : ch >= 35 ? 'var(--gold)' : 'var(--red)';
  });
}
function panelMove() {
  if (!moveTo) {
    panel.innerHTML = `<h2>Move from ${REG[sel].n}</h2><p>Tap one of your provinces outlined in teal.</p><div class="row">${btn('cancelmove', 'Cancel')}</div>`;
    return;
  }
  const max = S.troops[sel] - 1;
  if (!amount || amount > max) amount = max;
  panel.innerHTML = `<h2>${REG[sel].n} to ${REG[moveTo].n}</h2>
    <div class="odds"><span>Move <b class="num" id="amt">${amount}</b> of ${max}</span></div>
    <input type="range" id="slider" min="1" max="${max}" value="${amount}" aria-label="Troops to move">
    <div class="row">${btn('domove', 'Move troops', 'Both provinces finish their orders', 'gold')}${btn('cancelmove', 'Cancel')}</div>`;
  const sl = $('slider'); sl.addEventListener('input', () => { amount = +sl.value; $('amt').textContent = amount; });
}

// ---------- taps ----------
function tap(rid) {
  if (mode === 'pick') { pickNid = REG[rid].nat; render(); return; }
  if (!S || S.lost) return;
  if (mode === 'move') {
    if (S.owner[rid] === S.player && ADJ[sel].includes(rid)) { moveTo = rid; amount = S.troops[sel] - 1; render(); }
    else { mode = 'play'; moveTo = null; sel = rid; render(); }
    return;
  }
  sel = sel === rid ? null : rid; atkFrom = null; render();
}

// ---------- modals ----------
function showModal(html) { modal.innerHTML = `<div class="card">${html}</div>`; modal.hidden = false; }
function hideModal() { modal.hidden = true; modal.innerHTML = ''; }
modal.addEventListener('click', e => { if (e.target === modal) hideModal(); });
const KIND = { loss: 'var(--red)', bad: 'var(--red)', hold: 'var(--teal)', good: 'var(--teal)', win: 'var(--gold)', fall: 'var(--gold)', war: '#7c93a6', info: '#7c93a6' };
function reportHtml(rep) {
  const mine = rep.items.filter(i => i.mine), world = rep.items.filter(i => !i.mine).slice(-6);
  const li = i => `<li><span class="dot" style="background:${KIND[i.kind] || '#7c93a6'}"></span><span>${i.text}</span></li>`;
  const offers = rep.offers.filter(id => S.offers.includes(id)).map(id => `<li><span class="dot" style="background:${colorOf(id)}"></span><span style="flex:1">${nat(id).name} offers an 8-turn peace treaty.</span></li><div class="row">${btn('accept', 'Accept', '', 'teal', false, id)}${btn('decline', 'Decline', '', '', false, id)}</div>`).join('');
  const g = rep.gold;
  return `<div class="banner"><h3>Dispatch, turn ${rep.turn}</h3><div class="k">What happened while you planned</div></div>
    ${g !== undefined ? `<div class="gline"><span>${COIN}Treasury this turn</span><b style="color:${g >= 0 ? '#ffd968' : '#ff8b8e'}">${g >= 0 ? '+' : ''}${g}</b></div>` : ''}
    ${mine.length || offers ? `<div class="k">Your empire</div><ul>${mine.map(li).join('')}${offers}</ul>` : '<p class="k">A quiet turn at home.</p>'}
    ${world.length ? `<div class="k">Around the world</div><ul>${world.map(li).join('')}</ul>` : ''}
    <div class="row">${btn('closemodal', 'Back to the map', '', 'gold')}</div>`;
}
function ranksHtml() {
  const list = Object.values(S.nations).filter(n => n.alive).map(n => ({ n, r: WC.owned(S, n.id).length, t: WC.troopsOf(S, n.id) })).sort((a, b) => b.r - a.r || b.t - a.t).slice(0, 12);
  const alive = Object.values(S.nations).filter(n => n.alive).length;
  return `<h3>World powers</h3><p class="k">${alive} nations still standing. Provinces, then troops.</p>
    ${list.map((x, i) => `<div class="rank"><span class="num k">${i + 1}</span><span class="dot" style="background:${colorOf(x.n.id)}"></span><span${x.n.id === S.player ? ' style="color:var(--gold);font-weight:700"' : ''}>${x.n.name}</span><span class="num">${x.r}</span><span class="num k">${x.t}</span></div>`).join('')}
    <div class="row">${btn('closemodal', 'Close', '', 'gold')}</div>`;
}
const SEC = {
  agri: { name: 'Agriculture', icon: ICON.farm, what: 'Each farmland pays +2 more, and food feeds 3 more troops per farm for free.' },
  ind: { name: 'Industry', icon: '\u{1F3ED}', what: 'Oil pays +3 more, metals +2 more, and troops cost 1 gold less to recruit.' },
  tech: { name: 'Technology', icon: ICON.tech, what: 'Tech hubs pay +3 more, and all your income rises 5%.' },
  trade: { name: 'Trade', icon: ICON.port, what: 'Ports pay +1 more, you export your resources, and deals pay more. Needs a port.' }
};
function econHtml() {
  const id = S.player, e = WC.econ(S, id), n = nat(id), deals = WC.dealsOf(S, id);
  const line = (label, v, sub) => v ? `<div class="eline"><span>${label}${sub ? `<small>${sub}</small>` : ''}</span><b class="${v < 0 ? 'neg' : ''}">${v > 0 ? '+' : ''}${v}</b></div>` : '';
  const pips = l => Array.from({ length: WC.MAXSEC }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('');
  const cards = WC.SECTORS.map(k => {
    const lv = n.sec[k], why = WC.canUpgrade(S, id, k), cost = WC.sectorCost(S, id, k), gain = lv < WC.MAXSEC ? WC.secGain(S, id, k) : 0;
    const sub = why === 'Maxed' ? 'Fully grown' : why === 'Needs a port' ? 'Take a coastal province first' : `${COIN}${cost}, then +${gain} per turn`;
    return `<div class="sector"><div class="sh"><span class="si">${SEC[k].icon}</span><b>${SEC[k].name}</b><span class="pips">${pips(lv)}</span></div>
      <p>${SEC[k].what}</p>${btn('upgrade', lv ? 'Grow to level ' + (lv + 1) : 'Start ' + SEC[k].name, sub, gain >= cost / 8 ? 'gold' : '', !!why, k)}</div>`;
  }).join('');
  const dl = deals.length ? deals.map(o => `<div class="eline"><span><span class="dot" style="background:${colorOf(o)}"></span> ${nat(o).name}</span>${btn('canceldeal', 'End', '', '', false, o)}</div>`).join('')
    : `<p class="k">${e.ports ? 'No deals yet. Tap a nation that has a port and choose Trade deal.' : 'You need a port before anyone will trade with you. Take a coastal province.'}</p>`;
  return `<div class="banner"><h3>Treasury</h3><div class="k">${COIN}${n.gold} gold, ${e.total >= 0 ? '+' : ''}${e.total} per turn</div></div>
    <div class="k">Where your gold comes from</div>
    ${line('Provinces', e.land, mineIds().length + ' provinces')}
    ${line(ICON.farm + ' Farmland', e.farm, e.farms + ' farm' + (e.farms === 1 ? '' : 's'))}
    ${line(ICON.oil + ' Oil and metals', e.ind, `${e.oil} oil, ${e.ore} metals`)}
    ${line(ICON.tech + ' Tech hubs', e.tech, e.hubs + ' hub' + (e.hubs === 1 ? '' : 's'))}
    ${line(ICON.port + ' Ports and exports', e.trade, e.ports ? e.ports + ' port' + (e.ports === 1 ? '' : 's') : 'landlocked')}
    ${line('Trade deals', e.deals, deals.length + ' partner' + (deals.length === 1 ? '' : 's'))}
    ${line('Tech bonus', e.bonus, `+${Math.round((e.mult - 1) * 100)}% on everything`)}
    ${line('Army upkeep', -e.upkeep, `${e.troops} troops, food feeds ${Math.min(e.troops, e.food)} free`)}
    <div class="k" style="margin-top:12px">Grow your economy</div>
    <div class="sectors">${cards}</div>
    <div class="k" style="margin-top:12px">Trade deals (${deals.length} of ${WC.maxDeals(S, id)})</div>${dl}
    <div class="row">${btn('closemodal', 'Back to the map', '', 'gold')}</div>`;
}
const RULES = `<h3>How to play</h3><ul>
  <li><span class="dot" style="background:var(--gold)"></span><span>Your provinces are gold. Each earns gold every turn, more if it has farmland, oil, metals or a tech hub. Coastal provinces have ports.</span></li>
  <li><span class="dot" style="background:var(--gold)"></span><span>Tap your gold coin to open Economy. Grow Agriculture, Industry, Technology or Trade to earn more. Trade needs a port, so landlocked nations must take a coastal province first.</span></li>
  <li><span class="dot" style="background:var(--gold)"></span><span>Troops cost upkeep, 1 gold per 10, but your farms feed some for free. Tap your province to recruit or move troops next door. Your economy is country-wide: every province you hold, old or newly captured, earns at your country's levels. Each province gets one order (attack or move) per turn.</span></li>
  <li><span class="dot" style="background:var(--red)"></span><span>Tap a neighbour to attack. Defenders fight at 1.2x, capitals at 1.5x. Check the win chance before you send.</span></li>
  <li><span class="dot" style="background:var(--teal)"></span><span>Trade deals pay both sides every turn until someone attacks. Gifts warm relations. Peace treaties stop attacks for 8 turns. Small, friendly nations can be annexed for gold.</span></li>
  <li><span class="dot" style="background:var(--gold)"></span><span>Win by holding ${Math.ceil(IDS.length * WC.WIN_SHARE)} of ${IDS.length} provinces. Lose if you lose them all. Your game saves on this device.</span></li></ul>
  <div class="row">${btn('closemodal', 'Got it', '', 'gold')}</div>`;

// ---------- actions ----------
function afterChange() { save(); checkEnd(); render(); }
function checkEnd() {
  if (S.lost) { showModal(`<h1>Fallen</h1><p class="lead">${nat(S.player).name} has been conquered on turn ${S.turn}.</p><div class="row">${btn('newgame', 'Try again', '', 'gold')}</div>`); try { localStorage.removeItem(SAVE); } catch (e) {} return true; }
  if (S.won && !S.keepGoing) { showModal(`<div class="splash">${CROWN}<h1>Worldcrown</h1></div><p class="lead">${nat(S.player).name} rules the world after ${S.turn} turns, holding ${mineIds().length} of ${IDS.length} provinces.</p>${scoreForm()}<div class="row">${btn('keep', 'Finish the job')}${btn('newgame', 'New game', '', 'gold')}</div>`); return true; }
  return false;
}
const ACT = {
  rules: () => showModal(RULES),
  leaderboard: async () => { showModal('<h3>Leaderboard</h3><p class="k">Loading...</p>'); showModal(await boardHtml()); },
  postscore: async () => {
    const inp = $('pname'), name = inp ? inp.value.trim() : '';
    if (name.length < 2) { toast('Pick a name of 2 to 16 letters or numbers.', 'bad'); return; }
    try { localStorage.setItem('wc-name', name); } catch (e) {}
    if (!S || !S.online) return;
    const o = S.online, d = await net('/finish', { gid: o.gid, token: o.token, name, nat: S.player, turns: S.turn, provinces: mineIds().length });
    if (d && d._ok && d.rank) { o.sent = true; save(); toast(`Posted! You're number ${d.rank} on the ${d.diff} board.`, 'good'); showModal(await boardHtml()); }
    else toast(d && d.error ? `Couldn't post: ${d.error}.` : "Couldn't reach the leaderboard. Try again in a minute.", 'bad');
  },
  economy: () => { if (S) showModal(econHtml()); },
  upgrade: k => { if (WC.upgrade(S, S.player, k)) { toast(`${SEC[k].name} is now level ${nat(S.player).sec[k]}`, 'good'); save(); render(); showModal(econHtml()); } },
  deal: () => { const id = S.owner[sel], ok = WC.proposeDeal(S, id); if (ok === null) return; toast(ok ? `Trade deal signed with ${nat(id).name}.` : `${nat(id).name} won't trade with you yet. Try a gift.`, ok ? 'good' : 'bad'); afterChange(); },
  canceldeal: a => { const id = a || S.owner[sel]; WC.cancelDeal(S, id); toast(`Trade with ${nat(id).name} ended.`, 'bad'); save(); render(); if (a) showModal(econHtml()); },
  continue: () => { S = load(); if (!S) return; hideModal(); mode = 'play'; sel = null; render(); fitTo(homeIds()); registerGame(); },
  unpick: () => { pickNid = null; render(); },
  start: () => {
    S = WC.newGame(pickNid); mode = 'play'; sel = null; pickNid = null; save(); render(); fitTo(homeIds());
    showModal(RULES); registerGame();
  },
  close: () => { sel = null; render(); },
  recruit: () => { if (WC.recruit(S, sel)) { toast(`+${WC.RECRUIT.n} troops in ${REG[sel].n}`); afterChange(); } },
  move: () => { mode = 'move'; moveTo = null; render(); },
  cancelmove: () => { mode = 'play'; moveTo = null; render(); },
  domove: () => { if (WC.move(S, sel, moveTo, amount)) { toast(`Moved ${amount} troops to ${REG[moveTo].n}`); sel = moveTo; } mode = 'play'; moveTo = null; afterChange(); },
  from: a => { atkFrom = a; amount = Math.max(1, Math.round((S.troops[a] - 1) * 0.75)); render(); },
  attack: () => {
    const target = sel, src = atkFrom, r = WC.playerAttack(S, atkFrom, target, amount);
    if (!r) return;
    battleFx(src, target, r.won, r.attLoss, r.defLoss);
    setTimeout(() => flash(target), 450);
    if (r.won) toast(`Victory! You took ${REG[target].n}. Lost ${r.attLoss} troops.`, 'good');
    else toast(`Repelled at ${REG[target].n}. Lost ${r.attLoss}, they lost ${r.defLoss}.`, 'bad');
    atkFrom = null; afterChange();
  },
  gift: () => { const id = S.owner[sel]; if (WC.gift(S, id)) { toast(`${nat(id).name} appreciates the gift.`, 'good'); afterChange(); } },
  peace: () => { const id = S.owner[sel], ok = WC.proposePeace(S, id); if (ok === null) return; toast(ok ? `${nat(id).name} signed an 8-turn peace treaty.` : `${nat(id).name} turned you down.`, ok ? 'good' : 'bad'); afterChange(); },
  break: () => { const id = S.owner[sel]; WC.breakTreaty(S, id); toast(`Treaty with ${nat(id).name} torn up.`, 'bad'); afterChange(); },
  annex: () => { const id = S.owner[sel], name = nat(id).name, rs = WC.owned(S, id); if (WC.annex(S, id)) { rs.forEach(flash); toast(`${name} joined your empire.`, 'good'); afterChange(); } },
  report: () => showModal(S.last ? reportHtml(S.last) : '<h3>No report yet</h3><p class="k">End your first turn to see what the world did.</p><div class="row">' + btn('closemodal', 'Close', '', 'gold') + '</div>'),
  ranks: () => showModal(ranksHtml()),
  menu: () => showModal(`<h3>Menu</h3><div class="row">${btn('rules', 'How to play')}${btn('ranks', 'Rankings')}${btn('leaderboard', 'Leaderboard')}</div><div class="row">${btn('askreset', 'New game', 'Ends this one', 'red')}${btn('closemodal', 'Close', '', 'gold')}</div>`),
  askreset: () => showModal(`<h3>Start over?</h3><p class="k">Your current game will be lost.</p><div class="row">${btn('newgame', 'Yes, new game', '', 'red')}${btn('closemodal', 'Keep playing', '', 'gold')}</div>`),
  newgame: () => { try { localStorage.removeItem(SAVE); } catch (e) {} S = null; mode = 'pick'; sel = null; pickNid = null; hideModal(); render(); fitWorld(); },
  keep: () => { S.keepGoing = true; save(); hideModal(); },
  closemodal: () => hideModal(),
  accept: a => { WC.acceptOffer(S, a); save(); toast(`Peace with ${nat(a).name} for 8 turns.`, 'good'); showModal(reportHtml(S.last)); render(); },
  decline: a => { WC.declineOffer(S, a); save(); showModal(reportHtml(S.last)); render(); },
  endturn: () => {
    if (!S || S.lost) return;
    mode = 'play'; sel = null; moveTo = null;
    const before = mineIds(), g0 = nat(S.player).gold;
    const rep = WC.endTurn(S); rep.gold = nat(S.player).gold - g0; save(); render();
    before.filter(r => S.owner[r] !== S.player).forEach(flash);
    if (!checkEnd()) showModal(reportHtml(rep));
  },
  zin: () => zoomAt(1.4, wrap.clientWidth / 2, wrap.clientHeight / 2),
  zout: () => zoomAt(1 / 1.4, wrap.clientWidth / 2, wrap.clientHeight / 2),
  home: () => S ? fitTo(homeIds()) : fitWorld()
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
  const f = ACT[b.dataset.act]; if (f) f(b.dataset.arg);
});

// ---------- go ----------
const CROWN = '<svg class="crown" viewBox="0 0 96 72" aria-hidden="true"><defs><linearGradient id="crg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0a8"/><stop offset=".5" stop-color="#f5b82e"/><stop offset="1" stop-color="#a86d08"/></linearGradient></defs><path d="M10 58 4 18l24 18L48 6l20 30 24-18-6 40z" fill="url(#crg)" stroke="#5a3a03" stroke-width="2.5" stroke-linejoin="round"/><rect x="10" y="58" width="76" height="9" rx="3" fill="url(#crg)" stroke="#5a3a03" stroke-width="2.5"/><circle cx="48" cy="40" r="6" fill="#e5484d" stroke="#5a3a03" stroke-width="2"/><circle cx="26" cy="46" r="4" fill="#35c9a0" stroke="#5a3a03" stroke-width="2"/><circle cx="70" cy="46" r="4" fill="#5aa9e6" stroke="#5a3a03" stroke-width="2"/></svg>';
function splash() {
  const saved = load();
  showModal(`<div class="splash">${CROWN}<h1>Worldcrown</h1><p class="lead">Take one nation. Take the world.</p>
    <div class="row">${saved ? btn('continue', 'Continue', `${saved.nations[saved.player].name}, turn ${saved.turn}`, 'gold') : ''}${btn('closemodal', 'Choose a nation', 'Tap it on the map', saved ? '' : 'gold')}</div>
    <div class="row">${btn('rules', 'How to play')}</div></div>`);
}
requestAnimationFrame(() => { fitWorld(); render(); splash(); });
if (API_URL) { ping(); setInterval(ping, 60000); document.addEventListener('visibilitychange', ping); }
}
