"""Builds dist/index.html (one self-contained page) from src/ and data/. Run: python3 tools/build.py

The leaderboard address comes from config/api-url.txt (one https:// line, the Cloudflare Worker's
public address). Without it the game builds and plays fine offline, with no leaderboard."""
import json, pathlib, re
root = pathlib.Path(__file__).resolve().parent.parent
t = (root / 'src/template.html').read_text()
for key, path in [('/*STYLE*/', 'src/style.css'), ('/*MAP*/', 'data/map.json'), ('/*LOGIC*/', 'src/logic.js'), ('/*UI*/', 'src/ui.js')]:
    t = t.replace(key, (root / path).read_text().replace('</script', '<\\/script'))
cfg = root / 'config/api-url.txt'
api = cfg.read_text().strip().rstrip('/') if cfg.exists() else ''
if api:
    if not re.fullmatch(r'https://[a-z0-9.-]+(/[A-Za-z0-9._/-]*)?', api):
        raise SystemExit('config/api-url.txt must be one https:// address')
    t = t.replace('/*API*/', api)
# The backend checks each game's country and difficulty against this list, made from the same map.
nat = json.loads((root / 'data/map.json').read_text())['nat']
tier = lambda t: 'Easy' if t >= 4 else 'Normal' if t >= 2 else 'Hard'  # same rule as difficulty() in src/ui.js
(root / 'worker/src/nations.js').write_text('// Made by tools/build.py from data/map.json. Do not edit by hand.\nexport const NATIONS = ' +
    json.dumps({k: tier(v['t']) for k, v in sorted(nat.items())}, separators=(',', ':')) + ';\n')
(root / 'dist').mkdir(exist_ok=True)
(root / 'dist/index.html').write_text(t)
print('built dist/index.html', len(t), 'bytes', 'with leaderboard at ' + api if api else 'offline (no leaderboard address)')
