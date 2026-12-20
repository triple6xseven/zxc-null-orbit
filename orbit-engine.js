/* NULL ORBIT // deterministic motion, choreography and collision. World radius at the ship is 1. */
(function (root, factory) {
  const catalog=typeof module==='object'&&module.exports?require('./orbit-catalog.js'):root.OrbitCatalog;
  const api = factory(catalog);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.OrbitEngine = api;
})(typeof globalThis === 'object' ? globalThis : this, function (catalog) {
  'use strict';
  const TAU = Math.PI * 2, turnSpeed = 5.15, angularRadius = 0.074, radialRadius = 0.067;
  const conf = (id, entryBeats, exitBeats, wide, narrow, low, high, ramp, drift) => {
    const {bpm,goal}=catalog.courses[id];
    return Object.freeze({bpm,goal,entryBeats,exitBeats,wide,narrow,low,high,ramp,drift});
  };
  const modes = Object.freeze({
    pulse: conf('pulse', 4, 2, 1.75, 1.10, 1.18, 1.88, 85, 0.28),
    rift: conf('rift', 3.5, 1.75, 1.57, 0.97, 1.28, 2.03, 75, 0.38),
    collapse: conf('collapse', 3.5, 1.5, 1.48, 0.89, 1.39, 2.15, 68, 0.48),
    daily: conf('daily', 4, 2, 1.68, 1.04, 1.21, 1.96, 42, 0.32),
    minute: conf('minute', 4, 1.75, 1.7, 1.01, 1.20, 2.00, 57, 0.34),
    overdrive: conf('overdrive', 2.75, 1.5, 1.34, .77, 1.76, 2.84, 48, .72),
    singularity: conf('singularity', 2.50, 1.25, 1.23, .69, 1.92, 3.22, 38, .92),
    undertow: conf('undertow', 4.25, 2.50, 1.93, 1.23, 1.14, 1.85, 72, .53),
    breakline: conf('breakline', 3.50, 1.75, 1.63, .91, 1.32, 2.30, 58, .54),
    prism: conf('prism', 4, 8/3, 1.51, .84, 1.49, 2.51, 52, .58),
    vapor: conf('vapor', 4, 3, 2.10, 1.48, .98, 1.47, 105, .29)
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
  function smoothRange(x, a, b) {
    const s = Math.max(0, Math.min(1, (x-a)/(b-a)));
    return s*s*(3-2*s);
  }
  // Raw camera profiles remain the same. In endless modes they fade in with the opening.
  function baseCamera(mode,t) {
    const p = profile(mode);
    if (mode === 'undertow') {
      const beat=t*p.bpm/60;
      return .039*t+p.drift*(1.12*Math.sin(beat*TAU/24)+.34*Math.sin(beat*TAU/42));
    }
    if (mode === 'breakline') {
      const beat=t*p.bpm/60;
      return .062*t+p.drift*(.92*Math.sin(beat*TAU/16)+.31*Math.sin(beat*TAU/7));
    }
    if (mode === 'prism') {
      const beat=t*p.bpm/60, x=beat%8;
      // Asymmetric eased steps on the 3+3+2 phrase. Values and slopes close at beat 8.
      const rise=smoothRange(x,.16,1.26), cut=smoothRange(x,3.05,4.35), close=smoothRange(x,6.12,7.46);
      return .064*t + p.drift*(.44*rise-.98*cut+.54*close+
        .52*Math.sin(beat*TAU/32));
    }
    if (mode === 'vapor') {
      const beat=t*p.bpm/60;
      return .011*t+p.drift*(.92*Math.sin(beat*TAU/32)+.33*Math.sin(beat*TAU/50));
    }
    const base=1.3*Math.sin(t*.184)+.47*Math.sin(t*.107)+.095*t;
    const aggressive=mode==='overdrive'||mode==='singularity';
    const beat=t*p.bpm/60;
    const reversals=aggressive ? .94*Math.sin(beat*TAU/24)+.34*Math.sin(beat*TAU/11)
      : mode==='collapse' ? .47*Math.sin(beat*TAU/26) : 0;
    return p.drift*(base+reversals);
  }
  function camera(mode,t) {
    const value=baseCamera(mode,t);
    return Number.isFinite(profile(mode).goal) ? value : value*smoothRange(t,3.8,14);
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
  // Rhythm is in beats between gates; turns are in sixths of a circle. Rhythm slots
  // follow the transition out of a phrase, so the very first wall is always centered.
  const choreography = Object.freeze({
    undertow: {
      early:[4.25,4,4,3.75,5.25,4,4,5.5],
      late:[3,2.25,2.25,2.50,4,2.25,2.25,4.50],
      turns:[
        [.88,.95,1.02,1.1,0,-1.5,-1.1,0],
        [.76,1.05,1.12,.89,0,-1.38,-1.18,0],
        [1.01,1.07,.91,.94,0,-1.65,-1.03,0]
      ], margin:.23
    },
    breakline: {
      early:[4.25,2.5,3.5,2.5,4.5,2.5,2.75,4.5],
      late:[3.25,1.25,1.75,1.25,3,1.25,1.5,3],
      turns:[
        [2,-1,1,-1,-2,1,-1,2.2],
        [1.7,-1,1,-1,-2.1,1,-1,2.15],
        [-2.2,1,-1,1,1.9,-1,1,-2.25]
      ], margin:.18
    },
    prism: {
      early:[4,4,3],
      late:[3,3,2],
      turns:[
        [1.9,-1.72,.56], [-1.76,1.88,.70], [1.82,1.65,-.66], [-1.72,-1.93,.62]
      ], margin:.20
    },
    vapor: {
      early:[4,3.5,4.5,4,4,3.5,4.5,4],
      late:[3,2.5,3.5,3,3,2.5,3.5,3],
      turns:[
        [.86,.70,.54,0,-1.02,-.64,-.91,0],
        [.75,.88,0,-.96,-.73,-.60,0,1.08],
        [.63,.67,.91,-.45,0,-1.02,-.73,0]
      ], margin:.32
    }
  });
  function authoredCourse(mode, p, chart, seed) {
    const random=randomFor(seed), beat=60/p.bpm, phraseSize=chart.late.length;
    let last=null, i=0, pick=-1, direction=1, quantError=0;
    // A common downbeat aligns audio, camera and the 3+3+2 geometry without a music callback.
    const arrivalBeat=mode==='prism' ? 8 : Math.ceil(3/beat);
    function next() {
      const slot=(i+phraseSize-1)%phraseSize;
      if (i===1 || (i>1 && slot===0)) {
        let nextPick=Math.floor(random()*chart.turns.length);
        if (nextPick===pick) nextPick=(nextPick+1)%chart.turns.length;
        pick=nextPick; direction=random()<.5 ? -1 : 1;
      }
      const prevD=phase(mode,last ? last.time : 0);
      const ideal=lerp(chart.early[slot],chart.late[slot],prevD)+quantError;
      const beats=Math.round(ideal*4)/4;
      if (last) quantError=ideal-beats;
      const time= last ? last.time+beats*beat : arrivalBeat*beat;
      const d=phase(mode,time);
      const ring={index:i,time,angle:0,gap:lerp(p.wide,p.narrow,d),speed:lerp(p.low,p.high,d),thickness:lerp(.20,.27,d)};
      if (last) {
        const free=time-halfWindow(ring)-(last.time+halfWindow(last));
        // Stay centered for the full danger period, reserve reaction time, then turn
        // at no more than 86% of input speed. Long movements are placed on long beats.
        const cap=Math.max(0,(free-chart.margin)*turnSpeed*.86);
        const turn=chart.turns[pick][slot]*direction*Math.PI/3;
        ring.angle=wrap(last.angle+Math.sign(turn)*Math.min(cap,Math.abs(turn)));
      }
      last=ring; i++; return ring;
    }
    return Object.freeze({next,mode,seed:seed32(seed)});
  }
  function createOriginal(mode, seed) {
    const p=profile(mode);
    if (Object.prototype.hasOwnProperty.call(choreography, mode)) {
      return authoredCourse(mode,p,choreography[mode],seed);
    }
    const random=randomFor(seed), beat=60/p.bpm;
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
  // A short, repeatable lesson before the endless course opens up: hold,
  // follow one direction, then make the first clear reversal. After it fades,
  // the original chart supplies the exact cadence and relative turns.
  const lessonTurns=Object.freeze([0,1.075,.85,-1.13,-.84,1.18,.92,-1.23,-.83,1.23,.90,-1.14]);
  function create(mode,seed) {
    const p=profile(mode), original=createOriginal(mode,seed);
    if (Number.isFinite(p.goal)) return original;
    const quarter=15/p.bpm;
    const hand=randomFor(seed32(seed)^0x4f524254)()<.5 ? -1 : 1;
    let previous=null, originalPrevious=null, i=0;
    function next() {
      const wall=original.next();
      const entry=1-smoothRange(i,0,10);
      let ring=wall, time=Math.ceil(3.6/quarter)*quarter, angle=0;
      if (previous) {
        const originalInterval=wall.time-originalPrevious.time;
        const lift=1-smoothRange(i,2,12);
        // Keep gate centers on quarter beats, even while the opening breathes.
        const newInterval=lerp(originalInterval,Math.max(2.02,originalInterval),lift);
        time=previous.time+Math.ceil(newInterval/quarter-1e-8)*quarter;
        const originalTurn=wrap(wall.angle-originalPrevious.angle);
        const style=smoothRange(i,3,10);
        const turn=lerp(hand*(lessonTurns[i]||0),originalTurn,style);
        if (entry>0) {
          const gap=lerp(wall.gap,2.22,entry), speed=lerp(wall.speed,.94,entry);
          const thickness=lerp(wall.thickness,.18,entry);
          ring={...wall,time,gap,speed,thickness};
          const free=time-halfWindow(ring)-(previous.time+halfWindow(previous));
          // Movement starts after the last wall clears; keep a reaction budget
          // plus physical travel at 86% of player speed. No collision exception.
          const maximum=Math.max(0,(free-lerp(.16,.63,entry))*turnSpeed*.86);
          angle=wrap(previous.angle+Math.sign(turn)*Math.min(maximum,Math.abs(turn)));
        } else {
          angle=wrap(previous.angle+originalTurn);
        }
      } else {
        ring={...wall,gap:2.22,speed:.94,thickness:.18};
      }
      previous={...ring,time,angle};
      originalPrevious=wall; i++;
      return previous;
    }
    return Object.freeze({next,mode,seed:original.seed});
  }
  return Object.freeze({modes,turnSpeed,angularRadius,radialRadius,create,phase,camera,
    radius,halfWindow,inDanger,hit,wrap,seed32});
});
