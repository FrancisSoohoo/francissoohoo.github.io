"""Keeps the site's own copy of its Google fonts, so that no visitor's browser has to ask Google for them.
     python tools/pack-fonts.py          fetch the fonts again (needs the internet) and write fonts/fonts.css
     python tools/pack-fonts.py --trim   no internet: cut the small copies again (after writing new Chinese text)
     python tools/pack-fonts.py --check  no internet: is every Chinese character on the site in the fonts we have?
   Run --check after writing new Chinese text. Google cuts these fonts into about a hundred pieces; only the pieces
   with characters that the site uses are kept. A piece has 213 characters and the site uses a few of each, so every
   piece also has a small copy (-s) with just those: that is what a visitor loads. The whole piece stays behind it for
   any other character in it, one typed by a visitor or one that is new here. Trimming needs fontTools (pip install fonttools)."""
import concurrent.futures, glob, html, os, re, subprocess, sys, urllib.request

CSS = 'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,300..900&family=JetBrains+Mono:wght@400;600&family=Noto+Sans+TC:wght@500;700;900&display=swap'
SEAL = 'https://fonts.googleapis.com/css2?family=Noto+Serif+TC:wght@900&text=%E5%8F%B8%E5%BE%92%E5%85%86%E6%B5%9A%E9%A6%99%E6%B8%AF%E8%A3%BD%E9%80%A0%E6%A0%A1%E9%A9%97&display=block'  # the name chop and the stamps
AS = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36'}  # asks for woff2
SKIP = ('vendor', 'fonts', '.git', '.claude', '.impeccable', 'snaps')

def written():
    """Every character in the site's own pages, scripts and styles."""
    out = set()
    for top, dirs, files in os.walk('.'):
        dirs[:] = [d for d in dirs if d not in SKIP]
        for f in files:
            if f.endswith(('.html', '.js', '.css', '.json')):
                t = re.sub(r'\\u[0-9a-fA-F]{4}-\\u[0-9a-fA-F]{4}', '', open(os.path.join(top, f), encoding='utf-8', errors='ignore').read())  # (a range in a pattern is not text)
                out |= set(t) | {chr(int(h, 16)) for h in re.findall(r'\\u?([0-9a-fA-F]{4})', t)} | {c for e in re.findall(r'&#?\w{2,8};', t) for c in html.unescape(e)}
    return {ord(c) for c in out}

def spans(face):
    r = re.search(r'unicode-range:([^;}]+)', face)
    return [(lambda a: (int(a[0], 16), int(a[-1], 16)))(p.strip()[2:].split('-')) for p in r[1].split(',')] if r else [(0, 0x10FFFF)]

def han(chars): return {c for c in chars if 0x3400 <= c <= 0x9FFF or 0xF900 <= c <= 0xFAFF}
def get(url): return urllib.request.urlopen(urllib.request.Request(url, headers=AS), timeout=30).read()
def faces(css): return re.findall(r'@font-face\s*{[^}]+}', css)

def missing(css, chars):
    have = [s for f in faces(css) if 'Noto Sans TC' in f for s in spans(f)]
    return sorted(chr(c) for c in han(chars) if not any(a <= c <= b for a, b in have))

def brotli():
    """fontTools wants the brotli module for woff2. Where that is not installed, Node does the same work."""
    try: import brotli as b; return b
    except ImportError: pass
    run = lambda js, data: subprocess.run(['node', '-e', "const z=require('zlib'),b=require('fs').readFileSync(0);process.stdout.write(" + js + ')'], input=data, capture_output=True, check=True).stdout
    m = sys.modules['brotli'] = type(sys)('brotli'); m.MODE_FONT = 2; m.error = subprocess.CalledProcessError
    m.decompress = lambda data: run('z.brotliDecompressSync(b)', data)
    m.compress = lambda data, mode=2, **_: run('z.brotliCompressSync(b,{params:{[z.constants.BROTLI_PARAM_MODE]:2,[z.constants.BROTLI_PARAM_QUALITY]:11,[z.constants.BROTLI_PARAM_LGWIN]:22}})', data)
    return m

def ranges(chars):
    """U+4E00-4E02, U+4E05: how a style sheet writes a list of characters."""
    out = []
    for c in sorted(chars):
        if out and c == out[-1][1] + 1: out[-1][1] = c
        else: out.append([c, c])
    return ', '.join(f'U+{a:04X}' if a == b else f'U+{a:04X}-{b:04X}' for a, b in out)

def trim():
    """Beside every piece of Noto Sans TC a small copy with the characters the site uses; what is left of its range stays with the whole piece."""
    brotli(); from fontTools import subset
    for old in glob.glob('fonts/*-s.woff2'): os.remove(old)
    css, chars, cut, size = open('fonts/fonts.css', encoding='utf-8').read(), written(), {}, 0
    # a trimmed sheet: back to whole pieces first
    first = [f for f in faces(css) if '-s.woff2' not in f]; full = {}
    for f in faces(css):
        n = re.search(r'url\(([^)]+)\)', f)[1]; full.setdefault(n.replace('-s.', '.'), set()).update(c for a, b in spans(f) for c in range(a, b + 1))
    small, whole = [], []
    for f in first:
        n = re.search(r'url\(([^)]+)\)', f)[1]; own = full[n]; used = own & chars if 'Noto Sans TC' in f else set(); put = lambda f, name, c: re.sub(r'unicode-range:[^;}]+', 'unicode-range: ' + ranges(c), f).replace(n, name)
        if not used: whole.append((n, put(f, n, own) if 'unicode-range' in f else f)); continue
        s = n.replace('.woff2', '-s.woff2')
        if s not in cut:
            o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['*']; o.name_IDs = ['*']; o.notdef_outline = True; o.hinting = True; o.glyph_names = False; o.recalc_bounds = False; o.legacy_kern = True
            font = subset.load_font('fonts/' + n, o); cut[s] = used & set(font.getBestCmap()); t = subset.Subsetter(o); t.populate(unicodes=cut[s]); t.subset(font); subset.save_font(font, 'fonts/' + s, o); size += os.path.getsize('fonts/' + s)
        small.append(put(f, s, used)); whole.append((n, put(f, n, own - used)))
    whole = [f for _, f in sorted(whole, key=lambda x: x[0])]  # (the three weights of a piece side by side: packed for the way over, the second and third cost next to nothing)
    open('fonts/fonts.css', 'w', encoding='utf-8', newline='\n').write(css[:css.index('@font-face')] + '\n'.join(small + whole) + '\n')
    print(len(cut), 'small copies,', size // 1024, 'KB')

def fetch():
    chars, keep, names = written(), [], {}
    for face in faces(get(CSS).decode()) + faces(get(SEAL).decode()):
        if any(a <= c <= b for a, b in spans(face) for c in chars): keep.append(face)
    for face in keep:
        url = re.search(r'url\((https://[^)]+)\)', face)[1]
        if url not in names:
            fam = re.search(r"font-family: '([^']+)'", face)[1].replace(' ', '')
            names[url] = f"{fam}-{sum(n.startswith(fam + '-') for n in names.values()) + 1:02d}.woff2"
    with concurrent.futures.ThreadPoolExecutor(8) as pool: data = dict(zip(names, pool.map(get, names)))
    for old in glob.glob('fonts/*.woff2'): os.remove(old)
    for url, name in names.items(): open('fonts/' + name, 'wb').write(data[url])
    css = '\n'.join(keep)
    for url, name in names.items(): css = css.replace(url, name)
    open('fonts/fonts.css', 'w', encoding='utf-8', newline='\n').write('/* Archivo, JetBrains Mono, Noto Sans TC and Noto Serif TC, all under the SIL Open Font License (OFL.txt).\n   Written by tools/pack-fonts.py: change it there, not here. */\n' + css + '\n')
    print(len(names), 'files,', sum(map(len, data.values())) // 1024, 'KB')

sys.stdout.reconfigure(encoding='utf-8')
if not {'--check', '--trim'} & set(sys.argv): fetch()
if '--check' not in sys.argv: trim()
sheet = open('fonts/fonts.css', encoding='utf-8').read(); gone = missing(sheet, written())
if not gone and (new := missing('\n'.join(f for f in faces(sheet) if '-s.woff2' in f), written())): print('these work, but a visitor loads a whole piece for them: ' + ''.join(new) + '  -> run tools/pack-fonts.py --trim')
print('Chinese characters without a font: ' + ''.join(gone) + '  -> run tools/pack-fonts.py' if gone else 'every Chinese character has its font'); sys.exit(bool(gone))
