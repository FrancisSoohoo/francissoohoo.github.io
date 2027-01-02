# python tools/forge/bake.py bear [few] : makes a figure and writes roof/models/<name>.bin (few, say .26: the little one for the table, <name>-s.bin). Needs the local server on port 5173.
import sys, base64, gzip, io, pathlib
from playwright.sync_api import sync_playwright
name, few = sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else 1
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True); g = b.new_page(); g.set_default_timeout(600000); g.on('console', lambda m: print(m.text)); g.on('pageerror', lambda e: print('ERROR', e)); g.goto('http://localhost:5173/tools/forge/bake.html')
    s = g.evaluate("""async ([n, few]) => { const P = await import('/tools/forge/people.js?' + Date.now()), r = P[n]().bake(t => console.log(t), few); console.log(r.points + ' points, ' + r.tris + ' triangles'); let s = ''; for (let i = 0; i < r.bytes.length; i += 32768) s += String.fromCharCode(...r.bytes.subarray(i, i + 32768)); return btoa(s); }""", [name, few]); b.close()
out = pathlib.Path(__file__).parents[2] / 'roof/models' / f"{name}{'-s' if few < 1 else ''}.bin"; raw = base64.b64decode(s); f = io.BytesIO(); z = gzip.GzipFile(fileobj=f, mode='wb', compresslevel=9, mtime=0); z.write(raw); z.close(); out.write_bytes(f.getvalue()); print(out.name, len(raw) // 1024, 'KB, packed', len(f.getvalue()) // 1024, 'KB')
