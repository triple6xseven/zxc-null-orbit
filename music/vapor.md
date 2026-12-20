# Sunset Mall

Original score for NULL ORBIT's Vaporwave course. It contains no third-party
recordings, samples, melodies or generated audio from external services.
The master is a finished, offline-rendered stereo recording; the game does
not synthesize its notes during play.

## Arrangement

96 BPM, 4/4, 32 bars. Four eight-bar passages share a key and low-slung
groove without copying the same phrase. Airy electric-piano chords and
soft kick open the track; the bass and lead answer each other through
the body; a lighter breakdown swaps the glassy keys for flute-like
phrasing, then the groove returns with a higher melodic variation.
All instruments and effects were made in local code: FM tines,
detuned pad voices, bass, custom drums, tape drift and a stereo room
whose tail wraps across the musical boundary.

## Reproduce

From this directory, with Python, NumPy, SciPy and FFmpeg:

```sh
python vapor.py vapor.m4a
```

Add `--wav sunset-mall-master.wav` for the stereo floating-point PCM master.
The render uses a fixed seed; AAC bytes may vary with FFmpeg version.
No network or source media is needed to reproduce it.

## Delivered master

- AAC-LC, stereo, 44,100 Hz; encoded setting 144 kbps, measured stream ~153 kbps.
- Exact container duration: **80.000000 s**. PCM: **3,528,000 samples per channel**.
- FFmpeg BS.1770 / EBU-style measurement: **−15.66 LUFS-I**, **−1.57 dBTP**, 3.0 LU loudness range.
- M4A file size: 1,540,864 bytes.
- SHA-256: `22af8d534c8c9fc5531a8a91d269328292eb2e2a59237cb4e8aa5b7b60237e29`.

Play loop at **0.0–80.0 s**, not necessarily to the decoder's buffer end.
Some AAC decoders expose a padded final frame. The decoded sample step across
the intended loop boundary is 0.00568 linear full scale, smaller than the
0.04616 99th-percentile within-track inter-sample step. This is a numerical
seam check, not a physical-device listening test.
