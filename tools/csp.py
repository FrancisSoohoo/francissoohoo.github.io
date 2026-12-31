"""Writes the browser safety rules (a Content Security Policy) into the head of every page: which code may run, and which
places a page may talk to. A script that somebody manages to slip into a page is then refused by the browser.
     python tools/csp.py          write the rules again
     python tools/csp.py --check  only say whether they are up to date
   Run it after ANY change to a <script> written inside one of these pages, the import map too, or a new prepare('...'): the rules hold a fingerprint of each
   of them, and a changed script without a new fingerprint does not run at all. (Scripts in files of their own need nothing.)"""
import base64, glob, hashlib, re, sys

PAGES = ['index.html', 'year2/index.html', 'roof/index.html', 'pulsync/index.html', 'pulsync/visualiser/index.html']
MUSIC = 'https://upload.wikimedia.org'  # recordings of the piano pieces and the V10, asked for when they are about to sound
RULES = [
    ('default-src', "'self'"),
    ('script-src', "'self' {scripts}"),
    ('style-src', "'self' 'unsafe-inline'"),  # the pages set sizes and colours on their own elements
    ('img-src', "'self' data: blob:"),  # data: the picture of the room you just left
    ('media-src', "'self' " + MUSIC),
    ('connect-src', "'self' data: " + MUSIC),
    ('object-src', "'none'"), ('base-uri', "'none'"), ('form-action', "'none'"),
]
PREPARE = '{"prerender":[{"urls":["%s"]}]}'  # what js/next.js writes into the page to make the next room ready, for every prepare('...') on the site
META = re.compile(r'\n<meta http-equiv="Content-Security-Policy"[^>]*>')

def rooms():
    assert "JSON.stringify({ prerender: [{ urls: [href] }] })" in open('js/next.js', encoding='utf-8').read(), 'js/next.js writes something else now: change PREPARE with it'
    return sorted({m for f in glob.glob('*/*.js') for m in re.findall(r"\bprepare\('([^']+)'\)", open(f, encoding='utf-8').read())})

def ruled(html):
    html = META.sub('', html)
    codes = [code for attrs, code in re.findall(r'<script\b([^>]*)>(.*?)</script>', html, re.S) if not re.search(r'\bsrc=', attrs)]
    if 'type="importmap"' in html: codes += [PREPARE % r for r in rooms()]  # (the pages with rooms to walk between)
    prints = ["'sha256-%s'" % base64.b64encode(hashlib.sha256(code.encode()).digest()).decode() for code in codes]
    rules = '; '.join(f'{k} {v}' for k, v in RULES).replace('{scripts}', ' '.join(dict.fromkeys(prints)))
    out, n = re.subn(r'(<meta charset="?utf-8"?\s*/?>)', lambda m: f'{m[1]}\n<meta http-equiv="Content-Security-Policy" content="{rules}">', html, count=1, flags=re.I)
    assert n == 1, 'no <meta charset> to put the rules after'
    return out

old = False
for page in PAGES:
    raw = open(page, encoding='utf-8', newline='').read(); was = raw.replace('\r\n', '\n'); now = ruled(was)
    if now == was: print('up to date ', page); continue
    old = True; print('OUT OF DATE' if '--check' in sys.argv else 'written    ', page)
    if '--check' not in sys.argv: open(page, 'w', encoding='utf-8', newline='').write(now.replace('\n', '\r\n') if '\r\n' in raw else now)
sys.exit(old and '--check' in sys.argv)
