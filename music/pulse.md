# Glass Harbour · Pulse

Original melodic-techno score for Null Orbit; 142 BPM, 4/4, 32 bars, 128 quarter-note beats. Written and rendered for this build from deterministic synthesized waveforms. No external files, sample libraries, existing melodies, recordings, or online music services were used. The arranged sequence, sound synthesis, circular stereo ambience and mixing are in `pulse.py` (requires Python, NumPy and SciPy to regenerate, not to play).

## Arrangement
- Bars 1–8: main F-sharp minor hook has a short spoken-like rise and a longer answering phrase. Kick and sustained stereo harmony start immediately; syncopated sub and percussion open up.
- Bars 9–16: melodic variation and tension lift into the first extended downbeat-led statement, with a second layer and changing arpeggio answers.
- Bars 17–24: lower-register answer over a stepped-back pulse, then a gradual restoration of the bass rhythm and brighter lead.
- Bars 25–32: full return, then fewer subdivisions and a C-sharp dominant turnaround that resolves at the start. Tempo-delay and room tails were calculated on the circular timeline. The AAC boundary uses a 6 ms raised-cosine splice under the opening kick.

## Master verification
- Container: M4A, AAC-LC stereo, 44,100 Hz; actual audio bitrate 155,764 b/s; file size 1,063,919 bytes.
- Exact container duration: 2,385,127 frames, 54.0845124717 seconds. This is the nearest integer frame to a 142 BPM, 128-beat loop (54.0845070423 seconds). Use this as the content loop end, not any AAC padding a decoder exposes.
- FFmpeg EBU R128 on the AAC: −15.0 LUFS integrated, 3.2 LU loudness range, −4.2 dBTP true peak.
- FFmpeg decoded to the exact content interval: stereo difference RMS 0.03948 full scale; last-to-first absolute sample jump ≤0.00138 full scale (−57.2 dBFS).
- File SHA-256: `5bd4fb8919db7831343f3202da361eaf0f0e3a4593d81ddd348a504e72218920`.

Source: run `python pulse.py`, followed by `ffmpeg -i pulse-pre.wav -af volume=-1.2dB -c:a aac -profile:a aac_low -b:a 148k -ar 44100 -ac 2 -movflags +faststart -movie_timescale 44100 pulse.m4a` (metadata can be reapplied without affecting score). The source writes its intermediate WAV beside the script.
