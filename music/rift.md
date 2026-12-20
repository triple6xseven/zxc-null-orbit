# Copper Circuit · RIFT

Original browser-game score, 163 BPM, F minor, 32 bars of 4/4. The groove borrows generic breakbeat/DnB idioms, not a recorded or transcribed break. No external samples, model generation, artwork, downloads, or services were used. All sound is synthesized with oscillators, seeded noise, filters and envelopes. No microphone or environmental recording. Source: `rift-synth.py`, RNG seed 20261220163.

- Bars 1–4: split drum/top motif entry and build.
- Bars 5–12: full A phrase across an eight-bar progression; alternate syncopated kick and ghost-snare figures.
- Bars 13–16: lighter kicks, half-time answer, rising percussive fill.
- Bars 17–24: drop with brighter detuned Reese, ride cymbal and octave responses to the main riff.
- Bars 25–28: varied call/response, then four-bar lead-out and pickup.
- Musical material: Fm9 → Dbmaj7 → Abadd9 → Ebsus4, with FM/folded pluck lead, stereo phase-widened pad, detuned Reese above controlled sub, and individually synthesized kick, snare bodies, snare noise, claps, closed/open hats, percussion and ride. BPM fixed throughout; change in density is not tempo drift.

## Web asset

| Property | Final file |
|---|---|
| Filename | `rift.m4a` |
| Technical format | AAC Low Complexity, stereo 48 kHz, MP4 with edit list / fast start |
| Length | 2,261,595 samples at 48 kHz / 47.1165625 s; ideal 128 beats × 60/163 = 47.1165644 s |
| Actual measured AAC bit rate | 155,667 b/s (144 kb/s encoder setting) |
| Encoded bytes | 926,960 |
| Decoded integrated loudness | −13.6 LUFS (FFmpeg EBU R128) |
| Decoded true peak | −1.7 dBTP (FFmpeg EBU R128 oversampling) |
| Loudness range | 2.4 LU |
| SHA-256 | `5b86fd420cb76e345a379ad1ac87e6128261c61d59cdb6d3c9edabfe3f8598ab` |

The circular mix wraps note and effect tails. An endpoint correction removes the premaster sample jump without a fade or silence pad. The AAC boundary was decoded and trimmed to the exact edit-list sample count for measurement: maximum adjacent seam step 0.0271 linear (whole-track 99th-percentile adjacent step ~0.1729); first/last PCM sample match before encoding. Separate browser playback and physical-device listening are not implied by these checks. If audio is decoded into a WebAudio buffer, set the loop end to the audio’s musical period (within one sample, never beyond the actual decoded buffer) if the decoder exposes extra AAC padding.

## Reproduce

```sh
python rift-synth.py
ffmpeg -i rift-premaster.wav -af volume=-0.9dB -c:a aac -profile:a aac_low -b:a 144k -movflags +faststart -movie_timescale 48000 -use_editlist 1 -metadata title="Copper Circuit" -metadata artist="Null Orbit Original Score" rift.m4a
ffmpeg -nostats -i rift.m4a -af ebur128=peak=true -f null -
```

Local tools: Python with NumPy 2.3.5 / SciPy 1.17.0, FFmpeg encoding, FFprobe frame/stream validation.
