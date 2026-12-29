// The owner's stats page, sized for a phone. The stats key is typed once and kept on that phone.
export const ADMIN_HTML = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Worldcrown stats</title><style>
body{margin:0;font:16px/1.4 system-ui,sans-serif;background:#0a1e2e;color:#eef3f7;padding:16px}
h1{font-size:22px;margin:0 0 12px;color:#f5b82e}.big{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.big div{background:#16304a;border-radius:12px;padding:10px}.big b{display:block;font-size:28px;color:#ffd968}.big small{color:#9fb3c4}
table{width:100%;border-collapse:collapse;margin-top:14px}td,th{padding:6px 4px;border-bottom:1px solid #ffffff14;text-align:right}td:first-child,th:first-child{text-align:left}
th{color:#9fb3c4;font-weight:600;font-size:13px}h2{font-size:16px;margin:18px 0 0;color:#9fb3c4}
input,button{font:inherit;padding:10px;border-radius:10px;border:1px solid #ffffff30;background:#16304a;color:#eef3f7}button{background:#f5b82e;color:#1a1300;border:0;font-weight:700}
.err{color:#ff8b8e}</style></head><body><h1>Worldcrown stats</h1><div id="out">Loading...</div>
<script>
const out = document.getElementById('out');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function ask(msg) {
  out.innerHTML = (msg ? '<p class="err">' + esc(msg) + '</p>' : '') + '<p>Type your stats key.</p><input id="k" type="password" autocomplete="off"> <button id="go">Open</button>';
  document.getElementById('go').onclick = () => { localStorage.setItem('wc-stats-key', document.getElementById('k').value); load(); };
}
async function load() {
  const key = localStorage.getItem('wc-stats-key');
  if (!key) return ask('');
  const r = await fetch('/stats', { headers: { 'x-stats-key': key } });
  if (r.status === 401) { localStorage.removeItem('wc-stats-key'); return ask('That key did not match.'); }
  // Days with no activity have no row, so match rows by date instead of taking the newest ones.
  const d = await r.json(), today = d.days.find(x => x.day === d.today) || { starts: 0, wins: 0, peak: 0 };
  const week = d.days.filter(x => x.day >= d.week).reduce((a, x) => ({ starts: a.starts + x.starts, wins: a.wins + x.wins }), { starts: 0, wins: 0 });
  out.innerHTML = '<div class="big"><div><b>' + esc(d.online) + '</b><small>playing now</small></div><div><b>' + esc(today.starts) + '</b><small>games today</small></div><div><b>' + esc(week.starts) + '</b><small>games this week</small></div></div>' +
    '<h2>Last 14 days</h2><table><tr><th>Day</th><th>Games</th><th>Wins</th><th>Most at once</th></tr>' +
    d.days.map(x => '<tr><td>' + esc(x.day) + '</td><td>' + esc(x.starts) + '</td><td>' + esc(x.wins) + '</td><td>' + esc(x.peak) + '</td></tr>').join('') + '</table>' +
    '<h2>Most picked countries this week</h2><table><tr><th>Country</th><th>Games</th></tr>' +
    d.picks.map(x => '<tr><td>' + esc(String(x.nat).toUpperCase()) + '</td><td>' + esc(x.n) + '</td></tr>').join('') + '</table>' +
    '<h2>All time</h2><p>' + esc(d.totals.games || 0) + ' games started, ' + esc(d.totals.wins || 0) + ' won.</p><p><small>Updates every 30 seconds.</small></p>';
}
load(); setInterval(() => { if (localStorage.getItem('wc-stats-key')) load(); }, 30000);
</script></body></html>`;
