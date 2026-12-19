"""Builds dist/index.html (one self-contained page) from src/ and data/. Run: python3 tools/build.py"""
import pathlib
root = pathlib.Path(__file__).resolve().parent.parent
t = (root / 'src/template.html').read_text()
for key, path in [('/*STYLE*/', 'src/style.css'), ('/*MAP*/', 'data/map.json'), ('/*LOGIC*/', 'src/logic.js'), ('/*UI*/', 'src/ui.js')]:
    t = t.replace(key, (root / path).read_text().replace('</script', '<\\/script'))
(root / 'dist').mkdir(exist_ok=True)
(root / 'dist/index.html').write_text(t)
print('built dist/index.html', len(t), 'bytes')
