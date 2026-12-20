# Render optimization check

Compared the published `e628f59` renderer with the cached-geometry renderer in Chromium 158, Linux cloud x64. Three alternating runs per build and viewport; each run warms up for 60 frames and then submits 360 identical Collapse frames spanning 38–50 simulated seconds. The table shows the median of each run's p95 and the deterministic per-run operation counts.

| Viewport | DPR | Draw CPU p95 before → after | sin/cos calls before → after |
|---|---:|---:|---:|
| 414 × 896 | 2 (renderer caps at 1.8) | 0.6 → 0.3 ms | 1,692,309 → 5,592 |
| 1280 × 800 | 1 | 0.5 → 0.3 ms | 1,692,309 → 5,592 |

Each run submitted the same 554,246 line commands. Fifteen matched Canvas readbacks across all five modes at 414 × 896 (DPR 1) matched exactly. Collision math, timing, catch-up limit and seeded sequences are unchanged. Static menu and pause stop scheduling frames once drawn, and redraw on resize and when reduced motion changes. A browser regression covers idle and resize.

This is a JavaScript/Canvas command submission microbenchmark with Chromium's timer precision, not an FPS, GPU time, battery or physical iPhone measurement. Reproduce with `node orbit-render.bench.cjs ../baseline .` after installing Playwright as described in README.
