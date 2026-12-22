"""Packs the PULSYNC studio's heavy files for the web. Run from the repo root after changing any of them:
     python tools/pack-pulsync.py
   - vendor/*.ttf            -> *.woff, cut down to Latin, punctuation, arrows and music signs (needs fontTools)
   - model/pulsync.bin       -> pulsync.bin.gz (load.js unpacks it in the browser; the raw file stays as the fallback)
   - model/blueprints/*.png  -> *.webp, lossless (needs ffmpeg)"""
import glob, gzip, os, subprocess
from fontTools import subset

V = 'pulsync/visualiser/'
KEEP = 'U+0020-017F,U+02BC-02DD,U+2000-206F,U+2070-209F,U+20A0-20BF,U+2100-2189,U+2190-21FF,U+2200-22FF,U+2300-2328,U+2500-25FF,U+2600-2670,U+2713-2717,U+FE0E'
size = lambda p: f'{os.path.getsize(p) / 1024:.0f} KB'

for ttf in glob.glob(V + 'vendor/*.ttf'):
    out = ttf[:-4] + '.woff'
    subset.main([ttf, '--unicodes=' + KEEP, '--flavor=woff', '--layout-features+=tnum', '--output-file=' + out])
    print(ttf, size(ttf), '->', size(out))

raw = V + 'model/pulsync.bin'
with open(raw, 'rb') as f, open(raw + '.gz', 'wb') as g:
    with gzip.GzipFile(filename='', mode='wb', fileobj=g, compresslevel=9, mtime=0) as z: z.write(f.read())
print(raw, size(raw), '->', size(raw + '.gz'))

for png in glob.glob(V + 'model/blueprints/*.png'):
    out = png[:-4] + '.webp'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', png, '-c:v', 'libwebp', '-lossless', '1', '-compression_level', '6', '-q:v', '100', out], check=True)
    print(png, size(png), '->', size(out))
