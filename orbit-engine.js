/* NULL ORBIT // deterministic motion, choreography and collision. World radius at the ship is 1. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.OrbitEngine = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const TAU = Math.PI * 2, turnSpeed = 5.15, angularRadius = 0.074, radialRadius = 0.067;
  const conf = (bpm, goal, entryBeats, exitBeats, wide, narrow, low, high, ramp, drift) =>
    Object.freeze({bpm, goal, entryBeats, exitBeats, wide, narrow, low, high, ramp, drift});
  const modes = Object.freeze({
    pulse: conf(142, Infinity, 4, 2, 1.75, 1.10, 1.18, 1.88, 85, 0.28),
    rift: conf(163, Infinity, 3.5, 1.75, 1.57, 0.97, 1.28, 2.03, 75, 0.38),
    collapse: conf(184, Infinity, 3.5, 1.5, 1.48, 0.89, 1.39, 2.15, 68, 0.48),
    daily: conf(154, 45, 4, 2, 1.68, 1.04, 1.21, 1.96, 42, 0.32),
    minute: conf(150, 60, 4, 1.75, 1.7, 1.01, 1.20, 2.00, 57, 0.34),
    overdrive: conf(202, Infinity, 2.75, 1.5, 1.34, .77, 1.76, 2.84, 48, .72),
    singularity: conf(218, Infinity, 2.50, 1.25, 1.23, .69, 1.92, 3.22, 38, .92)
  });
  const lerp = (a,b,t) => a+(b-a)*t;
  function wrap(a) { return a - TAU * Math.floor((a + Math.PI) / TAU); }
  function seed32(seed) {
    if (typeof seed === 'number' && Number.isFinite(seed)) return Math.trunc(seed) >>> 0;
    const s = String(seed == null ? 'null-orbit' : seed);
    let h = 2166136261;
    for (let i=0; i<s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function randomFor(seed) {
    let v = seed32(seed);
    return () => { v = (v + 0x6d2b79f5) >>> 0; let h = Math.imul(v ^ v>>>15, 1 | v);
      h ^= h + Math.imul(h ^ h>>>7, 61 | h); return ((h ^ h>>>14) >>> 0) / 4294967296; };
  }
  function profile(mode) {
    if (!Object.prototype.hasOwnProperty.call(modes, mode)) throw new RangeError('Unknown orbit mode: '+mode);
    return modes[mode];
  }
  function phase(mode, t) {
    const p = profile(mode), x = Math.max(0, Math.min(1, (t - 4) / p.ramp));
    return x*x*(3-2*x);
  }
  // Absolute visual rotation only. No discontinuous sign flip, no physics moving underneath the player.
  function camera(mode,t) {
    const p = profile(mode);
    const base=1.3*Math.sin(t*.184)+.47*Math.sin(t*.107)+.095*t;
    const aggressive=mode==='overdrive'||mode==='singularity';
    const beat=t*p.bpm/60;
    const reversals=aggressive ? .94*Math.sin(beat*TAU/24)+.34*Math.sin(beat*TAU/11)
      : mode==='collapse' ? .47*Math.sin(beat*TAU/26) : 0;
    return p.drift*(base+reversals);
  }
  // The rendered ring is a circular band centered at this radius. Angles are always world space.
  function radius(r,t) { return 1+(r.time-t)*r.speed; }
  function halfWindow(r) { return (r.thickness*.5+radialRadius)/r.speed; }
  function inDanger(r,t) { return Math.abs(t-r.time) <= halfWindow(r); }
  function hit(r,t,a) { return inDanger(r,t) && Math.abs(wrap(a-r.angle)) > r.gap*.5-angularRadius; }

  // Authored phrases, selected/mirrored only on phrase boundaries. Values are angular steps in sixths.
  const phrases = [
    [1,1,1,0,-1,-1,0,-1], [1,0,-1,0,1,1,-1,0], [1,1,-1,-1,-1,0,1,0],
    [1,2,-1,-1,0,-2,1,0], [1,-1,2,-1,1,-2,0,1], [1,1,0,-2,-1,0,2,1],
    [2,-2,1,1,-2,0,1,-1], [1,-2,2,0,-1,-1,2,0],
    [1,1,1,2,-1,-1,-2,-1], [2,0,-2,-1,1,2,0,-2],
    [2,-2,1,-2,1,2,-1,2], [-2,-1,2,1,1,-2,1,-1]
  ];
  function create(mode, seed) {
    const p=profile(mode), random=randomFor(seed), beat=60/p.bpm;
    const rush=mode==='overdrive'||mode==='singularity';
    let last=null, i=0, phrase=phrases[0], direction=1, lastPhrase=-1, quantError=0;
    function next() {
      const slot=i%8;
      if (slot===0) {
        const d=phase(mode,last ? last.time : 0);
        const min=rush ? (i===0?3:6) : 0;
        const pool=rush ? (i===0?5:6) : i===0||d<.24 ? 3 : d<.64 ? 6 : 8;
        let pick=min+Math.floor(random()*pool);
        if (pick===lastPhrase) pick=min+(pick-min+1)%pool;
        phrase=phrases[pick]; lastPhrase=pick; direction=random()<.5 ? -1 : 1;
      }
      const prevD=phase(mode,last ? last.time : 0);
      // Error-diffuse slowly changing cadence on a quarter-beat grid; leave air at phrase endings.
      const accents=rush ? [0,-.25,.25,-.25,.25,-.25,.25,0][slot]*Math.min(1,.4+prevD) : 0;
      const ideal=lerp(p.entryBeats,p.exitBeats,prevD)+(slot===0 && i!==0 ? .50 : 0)+accents+quantError;
      const beats=Math.max(rush?p.exitBeats:1.5, Math.round(ideal*4)/4);
      quantError=rush?Math.max(-.125,Math.min(.125,ideal-beats)):ideal-beats;
      const time=last ? last.time+beats*beat : Math.ceil(3.0/beat)*beat;
      const d=phase(mode,time), gap=lerp(p.wide,p.narrow,d);
      const ring={index:i, time, angle:0, gap, speed:lerp(p.low,p.high,d), thickness:lerp(.20,.27,d)};
      if (last) {
        const free=time-halfWindow(ring)-(last.time+halfWindow(last));
        // Constructive witness from center to center: remain still through each entire danger
        // interval; reserve .16s to react and traverse at <=86% of input turn speed.
        const maxStep=Math.max(0,(free-.16)*turnSpeed*.86);
        const turn=phrase[slot]*direction* Math.PI/3;
        ring.angle=wrap(last.angle+Math.sign(turn)*Math.min(Math.abs(turn),maxStep));
      }
      last=ring; i++; return ring;
    }
    return Object.freeze({next,mode,seed:seed32(seed)});
  }
  return Object.freeze({modes,turnSpeed,angularRadius,radialRadius,create,phase,camera,
    radius,halfWindow,inDanger,hit,wrap,seed32});
});
