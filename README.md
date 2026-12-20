# ZXC // NULL ORBIT

A rhythm survival arcade. Steer a ship around the core and find the next opening before the wall reaches your orbit.

**[Play on GitHub Pages](https://triple6xseven.github.io/zxc-null-orbit/)** · **[Start with Vaporwave](https://triple6xseven.github.io/zxc-null-orbit/?mode=vapor)**

- **Keyboard:** hold **← / →** or **A / D** to steer. **Space** starts, pauses, or resumes a run. **Esc** pauses.
- **Touch:** hold either half of the arena or the on-screen arrows. Release to stay in place.
- **Music:** use the track preview to listen without starting a run. Sound starts after a user action; the mute setting and best times are stored in this browser.
- **Accessibility:** backgrounding the tab pauses play. Reduced Motion disables camera rotation. The game prevents accidental pinch and double-tap zoom during a run without disabling page zoom in the menus or on pause.

## Courses

| Section | Course | BPM | What to expect | Original track |
|---|---|---:|---|---|
| New Courses | Undertow | 128 | Long sweeps, breathing room and gentle camera turns | Tidal Memory |
| New Courses | Breakline | 158 | Syncopated bursts and direction changes | Split Current |
| New Courses | Prism | 176 | A 3+3+2 rhythm and asymmetric camera motion | Chromatic Sky |
| New Courses | Vaporwave | 96 | Wide openings and a slow climb in difficulty | Sunset Mall |
| Arcade | Pulse | 142 | A forgiving start with an endless ramp | Glass Harbour |
| Arcade | Rift | 163 | Faster turns and tighter passages | Copper Circuit |
| Arcade | Collapse | 184 | Dense phrases and narrow gaps | Black Tides |
| Arcade | Overdrive | 202 | Fast cuts and tight reaction windows | Chrome Velocity |
| Arcade | Singularity | 218 | The fastest Arcade course | Event Horizon |
| Challenges | 60 Seconds | 150 | Survive for 60 seconds | Sunline |
| Challenges | Daily Run | 154 | Survive for 45 seconds on the same UTC-dated course as everyone else | Violet Signal |

New walls enter from the distance rather than appearing at the ship. As a course progresses the walls speed up and openings tighten. Camera motion changes presentation, not what hits the ship. The generator leaves a route between the centers of consecutive openings without requiring maximum turn speed. That is a collision-model guarantee, not a claim that every pattern is easy to beat by hand.

Links with `?mode=<course-id>` preselect a course without starting play or sound. The music is synthesized locally with Web Audio; there are no audio files to download. The rhythm and two-direction controls are inspired by [Super Hexagon](https://superhexagon.com/); the game's artwork, soundtrack and patterns are original.

## Build 04.5

The redesigned menu puts course selection and soundtrack preview up front. The full game and repository documentation are in English. This build also includes the new browser and home-screen icon assets, and keeps touch turns from zooming the page during a run.

The menu shows the build number and whether you have played that build in the current browser. When served over HTTP(S), it checks `orbit-version.json` for a newer published build. The check is optional; the game still plays if the file is unavailable.

Course history: 04.1 added Overdrive and Singularity; 04.2 added Undertow, Breakline and Prism; 04.3 added Vaporwave and direct course links.

## Run locally

Open `index.html`. The shipped game needs no build, Node.js, package install or server. Node and Playwright are only needed for development checks.

### Code map

- `orbit-catalog.js` defines stable course IDs, sections, labels, tempos, goals, tracks and the build number. The menu reads this catalog directly.
- `orbit-engine.js`: `OrbitEngine.create(courseId, seed).next()` generates deterministic walls. Each wall exposes a crossing time (seconds), opening angle and width (radians), inward speed and thickness. `radius(wall, time)` and `hit(wall, time, angle)` query the shared geometry; `camera(courseId, time)` provides visual rotation.
- `orbit-render.js` draws the Canvas arena. `orbit-audio.js` holds the scores, synth and mix. `orbit-menu.js` builds the course chooser; `orbit-app.js` ties together controls, simulation, view state and storage.

### Verify and publish

```sh
node --test orbit-catalog.test.cjs orbit-engine.test.js
node orbit-release.cjs --check
```

The tests check catalog/engine/soundtrack agreement and seeded routes with discrete steering. To change the published build, edit `build` in `orbit-catalog.js` and run `node orbit-release.cjs` to update the HTML asset versions and the public JSON together.

For browser regression checks:

```sh
npm install --no-save playwright
npx playwright install chromium
node orbit-browser.test.cjs .
node orbit-win.test.cjs .
node orbit-opening.test.cjs .
```

These cover browser interaction, menu/pause rendering and successful runs in both finite challenges through normal controls. Use `node orbit-render.bench.cjs ../baseline .` to compare CPU time spent preparing Canvas frames across two local copies. See [PERFORMANCE.md](PERFORMANCE.md) for what the benchmark does and does not measure.

### Opening and soundtrack pass (04.6)

Endless courses teach the first turn before ramping back to their usual pace. The lit indicator shows the next gap; future walls can be read farther out. Existing personal bests are retained, though older endless runs used a different opening. Daily Run and 60 Seconds keep the same gate sequences. Several scores use new lead lines and revised mixes; preview them from the course selector.
