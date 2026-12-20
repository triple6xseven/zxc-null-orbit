'use strict';
// Run with Node 18+; no packages, browser, time zone or network required.
// The witness uses the same restricted input alphabet as a real player, not teleportation:
// only turn left, turn right, or coast with no turn. A turn lasts a complete input tick.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const local = path.join(__dirname, 'orbit-engine.js');
const E = require(fs.existsSync(local) ? local : '../orbit-engine.js');
const modes = Object.keys(E.modes);
const TAU = Math.PI * 2;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const finite = (n, msg) => assert.ok(Number.isFinite(n), msg);
const metrics = { seedsPerMode: 0, simulatedRuns: 0, simulatedSeconds: 0, crossings: 0, controls: 0,
  minimumCenterTravelSlackSec: Infinity, smallestCrossingMarginRad: Infinity, longestRunSec: 0 };

// Estimate exact begin/end of the danger interval by querying collision geometry,
// not by trusting generation metadata or a claimed reachability margin.
function edge(gate, sign) {
  let yes = 0, no = 1 / 64;
  while (no < 4 && E.inDanger(gate, gate.time + sign * no)) { yes = no; no *= 2; }
  assert.ok(no < 4, 'unbounded hazard');
  for (let i = 0; i < 30; i++) {
    const mid = (yes + no) / 2;
    if (E.inDanger(gate, gate.time + sign * mid)) yes = mid;
    else no = mid;
  }
  return gate.time + sign * yes;
}

function track(mode, seed, horizon) {
  const gen = E.create(mode, seed);
  const gates = [];
  let previousCenter = 0, previousExit = 0, previousTime = -1;
  for (let i = 0; i < 10000; i++) {
    const gate = gen.next();
    if (!gate) {
      assert.ok(Number.isFinite(E.modes[mode].goal), 'unexpected end of endless mode');
      break;
    }
    for (const field of ['angle', 'gap', 'speed', 'time', 'thickness']) finite(gate[field], field);
    assert.ok(gate.time > previousTime && gate.speed > 0 && gate.thickness > 0);
    assert.ok(gate.gap > E.angularRadius * 2 && gate.gap < TAU, 'no room for player or no wall');
    assert.ok(E.inDanger(gate, gate.time), 'center crossing should be live');
    assert.equal(E.hit(gate, gate.time, gate.angle), false, 'center of opening must be safe');
    assert.ok(E.hit(gate, gate.time, gate.angle + Math.PI), 'negative control: solid wall must hit');
    assert.ok(!E.hit(gate, gate.time - 4, gate.angle + Math.PI), 'early wall must not hit');
    const begin = edge(gate, -1), end = edge(gate, 1);
    assert.ok(begin < end && end - begin > 0.001);
    const physicalHalfTime = (gate.thickness / 2 + E.radialRadius) / gate.speed;
    assert.ok(Math.abs((gate.time-begin) - physicalHalfTime) < 1e-8, 'leading edge geometry');
    assert.ok(Math.abs((end-gate.time) - physicalHalfTime) < 1e-8, 'trailing edge geometry');
    assert.ok(Math.abs(E.radius(gate, gate.time) - 1) < 1e-10);
    if (!i) assert.ok(begin >= 2.5, 'first contact must be telegraphed');
    if (begin > horizon) break;
    assert.ok(begin > previousExit, 'non-overlap contract of the center-to-center witness');
    const travel = Math.abs(wrap(gate.angle - previousCenter)) / E.turnSpeed;
    const slack = begin - previousExit - travel;
    assert.ok(slack > -1e-6, 'unreachable center: ' + JSON.stringify({mode,seed,i,slack}));
    metrics.minimumCenterTravelSlackSec = Math.min(metrics.minimumCenterTravelSlackSec, slack);
    gates.push({ gate, begin, end });
    previousCenter = gate.angle; previousExit = end; previousTime = gate.time;
  }
  assert.ok(gates.length && gates.length < 9999, 'missing or runaway schedule');
  return gates;
}

// Intersect each motion segment with the true radial-contact window. Within that slice
// motion is affine. If both endpoints lie in the same unwrapped safe gap interval, the
// complete slice is safe, even if a narrow hazard falls wholly between two input ticks.
function inside(g, at, angle) {
  const margin = 0.5 * g.gap - E.angularRadius - Math.abs(wrap(angle - g.angle));
  assert.ok(margin > 0, 'swept turn intersects wall');
  assert.equal(E.hit(g, at, angle), false, 'runtime hit disagrees with witness');
  metrics.smallestCrossingMarginRad = Math.min(metrics.smallestCrossingMarginRad, margin);
}

function drive(mode, seed, dt, seconds) {
  const gates = track(mode, seed, seconds);
  let angle = 0, target = 0;
  let observed = 0;
  for (let step = 0, t = 0; t < seconds; t = ++step * dt) {
    while (target < gates.length && t > gates[target].end) target++;
    if (target >= gates.length) break;
    const current = gates[target], arc = wrap(current.gate.angle - angle);
    // Give the controller only a clearly visible gate and reserve 150 ms after the
    // old gate clears before acting. It never uses hidden future angles.
    const mayAct = t >= current.gate.time - 1.6 && t >= (target ? gates[target-1].end : 0) + 0.15;
    const input = mayAct && Math.abs(arc) > E.turnSpeed * dt * 0.5 ? Math.sign(arc) : 0;
    const velocity = input * E.turnSpeed, nextT = Math.min(seconds, t + dt);
    for (let k = target; k < gates.length && gates[k].begin <= nextT; k++) {
      const {gate, begin, end} = gates[k];
      const lo = Math.max(t,begin), hi = Math.min(nextT,end);
      if (lo > hi) continue;
      const a = angle + velocity * (lo - t), b = angle + velocity * (hi - t);
      inside(gate, lo, a); inside(gate, hi, b);
      assert.ok(Math.abs(wrap(b - gate.angle) - wrap(a - gate.angle)) < Math.PI,
        'endpoints must lie in same lifted gap, not opposite sides of its boundary');
      if (begin >= t && begin < nextT) observed++;
    }
    angle = wrap(angle + velocity * (nextT - t));
    metrics.controls++;
  }
  assert.equal(observed,gates.length, 'all scheduled gate openings were exercised');
  metrics.simulatedRuns++; metrics.simulatedSeconds += seconds; metrics.crossings += observed;
  metrics.longestRunSec = Math.max(metrics.longestRunSec, seconds);
}

assert.ok(Number.isFinite(E.turnSpeed) && E.turnSpeed > 0);
assert.ok(Number.isFinite(E.angularRadius) && E.angularRadius > 0);
assert.equal(E.modes.minute.goal, 60); assert.equal(E.modes.daily.goal, 45);
for (const mode of modes) {
  assert.ok(E.modes[mode].bpm > 0);
  const list = seed => {
    const gen = E.create(mode, seed);
    return Array.from({length: 24}, () => gen.next());
  };
  assert.deepEqual(list(20261220), list(20261220), mode + ': same seed');
  assert.notDeepEqual(list(20261220), list(20261221), mode + ': different seeds');
  if (mode === 'daily') {
    assert.deepEqual(list('2026-12-20'), list('2026-12-20'), 'UTC date-key reproducibility');
    assert.notDeepEqual(list('2026-12-20'), list('2026-12-21'), 'consecutive date-key variation');
  }
  if (!Number.isFinite(E.modes[mode].goal)) {
    for (const seed of [0,42,314159,20261220]) {
      const lesson=E.create(mode,seed);
      let old=lesson.next();
      assert.ok(edge(old,-1)>3.3,mode+': no immediate collision at start');
      assert.equal(E.hit(old,old.time,0),false,mode+': initial line crosses first gate safely');
      for(let gate=1;gate<=3;gate++){
        const next=lesson.next();
        // A slower decision model than the automated game pilot: wait 350ms
        // after the old turn clears, then steer at only 80% effective speed.
        const usable=edge(next,-1)-edge(old,1)-.35-Math.abs(wrap(next.angle-old.angle))/(E.turnSpeed*.8);
        assert.ok(usable>.6,mode+': early course must allow a deliberate turn');
        old=next;
      }
    }
  }
  const probe = E.create(mode, 314159);
  let sample = Array.from({length: 80}, () => probe.next());
  if (Number.isFinite(E.modes[mode].goal)) sample = sample.filter(g => g.time <= E.modes[mode].goal);
  const first = sample[0], late = sample.at(-1);
  assert.ok(late.gap < first.gap && late.speed > first.speed, 'effective difficulty progression');
  for (let i=1;i<sample.length;i++) {
    assert.ok(sample[i].gap <= sample[i-1].gap + 1e-12 && sample[i].speed >= sample[i-1].speed - 1e-12,
      'progression must not jump backwards');
  }
  assert.ok(sample.some(g => E.hit(g, g.time, 0)), 'negative control: no-input run should not win');
}

// Hundreds of deterministic tracks across mode, direction and low/high refresh.
// Infinite modes are sampled for four minutes; this is not proof of human performance.
const seedCount = 96;
for (const mode of modes) {
  for (let ix = 0; ix < seedCount; ix++) {
    const seed = Math.imul(ix + 1, 0x9e3779b1) >>> 0;
    const dt = 1 / [30,60,120][ix % 3];
    try { drive(mode, seed, dt, Math.min(240, E.modes[mode].goal)); }
    catch (err) { err.message += ' [' + [mode,seed,1/dt+'Hz'].join(', ') + ']'; throw err; }
  }
}
metrics.seedsPerMode = seedCount;
console.log(JSON.stringify(metrics, null, 2));
