# 🎵 Abdullah Beats & Code (Python Video + Audio Reels)

Frame-by-frame beat-synced visual effects, kinetic typography, radial light halos, **1,800 golden embers**, and procedural sound design in **Python** (NumPy, OpenCV, Pillow, SciPy).

**[@abdulla_trzz](https://github.com/abdulla_trzz)**.

## Run it
```bash
pip install numpy opencv-python pillow imageio-ffmpeg scipy

# Preview beat-synced stills -> stills/
python abdullah_beats.py --still 0.7,3.9,5.3,12.4

# Render full 14.5 s beat-synced video (1080x1920)
python abdullah_beats.py --render abdullah_beats.mp4

# Render the 14 s abdullah.awaken() code reel
python abdullah_code.py --render abdullah_code.mp4

# Generate the procedural soundtrack for abdullah_code.py
python abdullah_audio.py abdullah_audio.wav
```

Or launch directly from the repo root using `abdullah.py`:
```bash
python abdullah.py --beats --still 0.7,3.9,5.3,12.4
python abdullah.py --code --render abdullah_code.mp4
python abdullah.py --audio abdullah_audio.wav
```

## Files
| File | Description |
|---|---|
| `abdullah_beats.py` | Beat-synced 1080×1920 particle, shockwave & kinetic typography reel |
| `abdullah_code.py` | 14 s `abdullah.awaken()` terminal + radial halo + code rain reel |
| `abdullah_audio.py` | Procedural WAV soundtrack generator timed to `abdullah_code.py` |
| `src/` | Source clip & visual plates (`kling.mp4`, `abdullah_open.png`, `silhouette.png`) |
| `fonts/` | Bundled open-source fonts (SIL Open Font License) |

## Customize
Edit `BEATS` for your track's timing, `WORDS` for your custom typography, or `GOLD` to recolor the particle glow.
