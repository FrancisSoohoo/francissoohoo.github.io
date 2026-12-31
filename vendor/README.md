# Code by others

The site's own copies, so that nothing runs on it that is not in this repository.

| Folder | What | From |
|---|---|---|
| `three/` | three.js 0.160.0 (MIT): `three.module.min.js` and the 16 addons the site uses, unchanged | npm `three@0.160.0`, sha512 `DLU8lc0zNIPkM7rH5/e1Ks1Z8tWCGRq6g8mPowdDJpw1CFBJMU7UoJjC6PefXW7z//SSl0b2+GCw14LB+uDhng==` |
| `matter/` | matter-js 0.19.0 (MIT): `build/matter.min.js` with one line before and after it, so that it can be imported | npm `matter-js@0.19.0`, sha512 `v2huwvQGOHTGOkMqtHd2hercCG3f6QAObTisPPHg8TZqq2lz7eIY/5i/5YUV8Ibf3mEioFEmwibcPUF2/fnKKQ==` |

An addon that is not here yet: `npm pack three@0.160.0`, and copy it from `examples/jsm/` to the same place in `three/addons/`.
The PULSYNC studio has its own older three.js (r128) in `pulsync/visualiser/vendor/`.
