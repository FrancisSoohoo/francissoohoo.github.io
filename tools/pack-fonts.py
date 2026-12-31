"""Keeps the site's own copy of its Google fonts, so that no visitor's browser has to ask Google for them.
     python tools/pack-fonts.py          fetch the fonts again (needs the internet) and write fonts/fonts.css
     python tools/pack-fonts.py --check  no internet: is every Chinese character on the site in the fonts we have?
   Run --check after writing new Chinese text. Google cuts these fonts into about a hundred pieces; only the pieces
   with characters that the site uses are kept, and a browser still loads only the ones a page needs."""
import concurrent.futures, glob, os, re, sys, urllib.request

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
                out |= set(t) | {chr(int(h, 16)) for h in re.findall(r'\\u([0-9a-fA-F]{4})', t)} | {chr(int(h, 16)) for h in re.findall(r'&#x([0-9a-fA-F]{2,5});', t)}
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
if '--check' not in sys.argv: fetch()
gone = missing(open('fonts/fonts.css', encoding='utf-8').read(), written())
print('Chinese characters without a font: ' + ''.join(gone) + '  -> run tools/pack-fonts.py' if gone else 'every Chinese character has its font'); sys.exit(bool(gone))
