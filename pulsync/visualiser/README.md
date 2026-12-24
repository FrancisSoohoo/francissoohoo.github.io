# PULSYNC 3D prototype viewer

A browser model of the whole PULSYNC box: the enclosure, the four rack-and-pinion launchers, the tubes, the palm pad, one Bela and two half-size breadboards. You can orbit it like a CAD viewer and play it with the arrow keys (the joystick).

Choose **Offline Demo** for browser music and Studio, or **Live Bela** for the native audio-only project. The older desktop simulator remains in `tools/visualiser`. See the [Mac and Windows quickstart](../../docs/LIVE_VISUALISER_QUICKSTART.md).

## Run

The page loads its audio and CAD files with `fetch`, so it must be served over HTTP. Opening `index.html` straight from disk won't load them. From the repo root:

```
python3 -m http.server 8791 --bind 127.0.0.1 --directory tools/prototype-3d
```

Then open http://127.0.0.1:8791/. Libraries and fonts are bundled locally.

## Offline modes

- **Create · Demo**: the four voices on a 16-step grid over `create_backing.wav`, with one live note per step per bar, as on the Bela.
- **Create · Studio**: a beat maker with:
  - 8 channels with simulated motion for the first four,
  - patterns A–H and per-step velocity, pitch and chance;
  - an arrangement timeline with the backing waveform and a loop brace;
  - parts dragged onto its tracks by their letter; in the room version two bars from the microphone are a part of their own (C by default, kept in the page only);
  - a mixer and effects;
  - export of the arrangement as `events.csv`.
- **Feel**: plays `feel_track.wav` exactly as recorded. Each line of `events.csv` animates its channel and the pad, with no sound added.

Tempo is fixed at 90 BPM while the backing track plays.

## Files

| Path | What it is |
|---|---|
| `index.html` | 3D page and offline music (Three.js r128 + Web Audio) |
| `patterns.js` | bar exchange validation, authored settings and A2 observation draft |
| `live-bela.js` | direct native session and command handling |
| `vendor/` | Three.js r128, OrbitControls, Inter, Space Grotesk and licences |
| `audio/create_backing.wav`, `audio/feel_track.wav`, `audio/events.csv` | the team's music files, unedited copies from `PULSYNC_Music_Files.zip` |
| `audio/Kick.wav` … `HiHat.wav` | copies of `bela/audio` samples |
| `cad/launcher-small.json`, `cad/launcher-big.json` | meshes tessellated from `launcher assembly - small switch.step` and `- big switch.step` (4 Dec) |

The two backing WAVs are about 22 MB each.
