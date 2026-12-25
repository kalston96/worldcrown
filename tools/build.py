"""Builds dist/index.html (one self-contained page) from src/ and data/. Run: python3 tools/build.py

The leaderboard address comes from config/api-url.txt (one https:// line, the Cloudflare Worker's
public address). Without it the game builds and plays fine offline, with no leaderboard."""
import pathlib, re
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
(root / 'dist').mkdir(exist_ok=True)
(root / 'dist/index.html').write_text(t)
print('built dist/index.html', len(t), 'bytes', 'with leaderboard at ' + api if api else 'offline (no leaderboard address)')
