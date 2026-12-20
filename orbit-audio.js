/* NULL ORBIT // five original scores, synthesized on device. No sound files,
 * network requests or audio dependencies. Beat time always comes from the run.
 * start(mode, bpm, elapsedSec) must be invoked from the user's gesture. */
(function (root) {
  'use strict';
  const tracks = {
    pulse: {name:'Glass Harbour', base:42, prog:[0,5,3,4], scale:[0,2,3,5,7,9,10], kicks:[0,8], snare:[4,12], bass:[0,6,9,14], notes:[0,4,2,1, 0,2,4,6], lead:[2,7,10,14], wave:'triangle', tone:1800, pad:'sine'},
    rift: {name:'Copper Circuit', base:38, prog:[0,2,5,3], scale:[0,2,3,5,7,8,10], kicks:[0,7,10], snare:[4,12], bass:[0,3,7,10,14], notes:[4,0,2,3, 5,4,1,0], lead:[1,6,11,14], wave:'square', tone:1250, pad:'triangle'},
    collapse: {name:'Black Tides', base:40, prog:[0,1,5,3], scale:[0,1,3,5,7,8,10], kicks:[0,6,13], snare:[8], bass:[0,3,6,11,14], notes:[0,1,4,2, 0,6,2,1], lead:[3,7,10,14], wave:'sawtooth', tone:1120, pad:'sine'},
    minute: {name:'Sunline', base:41, prog:[0,4,5,3], scale:[0,2,4,5,7,9,11], kicks:[0,8,12], snare:[4,12], bass:[0,6,8,14], notes:[0,2,4,6, 4,1,2,0], lead:[2,5,10,13], wave:'triangle', tone:2250, pad:'triangle'},
    daily: {name:'Violet Signal', base:43, prog:[0,3,1,4], scale:[0,2,3,5,7,9,10], kicks:[0,7,12], snare:[8], bass:[0,5,9,14], notes:[2,4,1,0, 6,4,2,0], lead:[3,6,11,14], wave:'sine', tone:2500, pad:'triangle'},
    overdrive: {name:'Chrome Velocity', base:37, prog:[0,5,1,3], scale:[0,2,3,5,7,8,11], kicks:[0,6,8,11], snare:[4,12], bass:[0,2,6,8,10,14], notes:[0,4,1,6,2,5,4,1], lead:[1,3,7,10,13,15], wave:'square', tone:1320, pad:'triangle'},
    singularity: {name:'Event Horizon', base:39, prog:[0,6,1,5], scale:[0,1,3,5,6,8,10], kicks:[0,3,8,10,13], snare:[4,12], bass:[0,3,5,8,11,14], notes:[0,2,6,3,1,5,4,2], lead:[2,5,7,9,13,15], wave:'sawtooth', tone:1170, pad:'sine'}
  };
  const lookup = id => Object.prototype.hasOwnProperty.call(tracks,id) ? tracks[id] : tracks.pulse;
  const hz = n => 440 * Math.pow(2, (n-69)/12);
  const clamp = (x,lo,hi) => Math.max(lo,Math.min(hi,x));
  const degree = (score, n) => score.base + 12*Math.floor(n/7) + score.scale[((n%7)+7)%7];
  const clock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())/1000;
  function create() {
    let ctx=null, master, noise=null, bus=null, timer=null, token=0, running=false, muted=false;
    let score=tracks.pulse, stepDur=0.1, origin=0, next=0, lastCue=-2;
    const active=new Set();
    function init() {
      if(ctx) return true;
      const AC=root.AudioContext || root.webkitAudioContext;
      if(!AC) return false;
      ctx=new AC();
      master=ctx.createGain(); master.gain.value=muted?0:0.72;
      const limiter=ctx.createDynamicsCompressor();
      limiter.threshold.value=-14; limiter.knee.value=12; limiter.ratio.value=4;
      limiter.attack.value=0.005; limiter.release.value=0.19;
      master.connect(limiter); limiter.connect(ctx.destination);
      noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*0.42),ctx.sampleRate);
      const samples=noise.getChannelData(0); let rng=19471;
      for(let i=0;i<samples.length;i++){rng=(Math.imul(1664525,rng)+1013904223)>>>0;samples[i]=rng/2147483648-1;}
      return true;
    }
    function chain(source,nodes,where,when,end) {
      let prev=source;
      for(const node of nodes) {prev.connect(node);prev=node;}
      prev.connect(where);
      active.add(source);
      source.onended=()=>{active.delete(source);source.disconnect();for(const n of nodes)n.disconnect();};
      source.start(when);source.stop(end);
    }
    function tone(when,midi,length,volume,wave,cutoff,attack=0.006,detune=0,destination=bus) {
      const o=ctx.createOscillator(), g=ctx.createGain(), end=when+length;
      o.type=wave; o.frequency.value=hz(midi); o.detune.value=detune;
      g.gain.setValueAtTime(0.0001,when);
      g.gain.exponentialRampToValueAtTime(volume,when+Math.min(attack,length*0.3));
      g.gain.exponentialRampToValueAtTime(0.0001,end);
      const nodes=[];
      if(cutoff) {
        const f=ctx.createBiquadFilter(); f.type='lowpass'; f.Q.value=0.58;
        f.frequency.setValueAtTime(cutoff,when);
        f.frequency.exponentialRampToValueAtTime(Math.max(200,cutoff*0.46),end);
        nodes.push(f);
      }
      chain(o,[...nodes,g],destination,when,end+0.006);
    }
    function drum(when,kind,volume) {
      if(kind==='kick') {
        const o=ctx.createOscillator(),g=ctx.createGain();
        o.frequency.setValueAtTime(141,when);o.frequency.exponentialRampToValueAtTime(48,when+0.065);
        o.frequency.exponentialRampToValueAtTime(40,when+0.19);
        g.gain.setValueAtTime(0.0001,when);g.gain.linearRampToValueAtTime(volume,when+0.004);
        g.gain.exponentialRampToValueAtTime(0.0001,when+0.22);
        chain(o,[g],bus,when,when+0.23);return;
      }
      const sn=kind==='snare', op=kind==='open';
      const n=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain(), life=sn?0.12:op?0.105:0.042;
      n.buffer=noise; n.playbackRate.value=sn?0.89:op?1.08:1.32;
      f.type=sn?'bandpass':'highpass'; f.frequency.value=sn?1760:6500; f.Q.value=sn?0.72:0.6;
      g.gain.setValueAtTime(0.0001,when);g.gain.linearRampToValueAtTime(volume,when+0.003);
      g.gain.exponentialRampToValueAtTime(0.0001,when+life);
      chain(n,[f,g],bus,when,when+life+0.004);
      if(sn) tone(when,48,0.065,0.072,'triangle',0);
    }
    function playStep(i,t) {
      const bar=Math.floor(i/16), s=i%16, cycle=bar%32, phrase=Math.floor(bar/2);
      const chord=score.prog[phrase%4], st=stepDur;
      const bridge=cycle>=24 && cycle<28, lift=cycle>=8 && !bridge;
      const swung=t+(s%2?st*0.075:0);
      if(score.kicks.includes(s) && (!bridge || s===0)) drum(t,'kick',s===0?0.58:0.42);
      if(score.snare.includes(s) && (!bridge || bar%2)) drum(t,'snare',0.30);
      if(!bridge && (s%4===2 || (lift && s%4===0))) drum(t,s===14 && bar%2?'open':'hat',s%4===2?0.108:0.051);
      if(!bridge && lift && s===15 && bar%4===3) drum(swung,'hat',0.062);
      if(score.bass.includes(s) && (!bridge || s===0)) {
        const walk=(bar%4===3 && s>=14)?-1:(s!==0 && s%3===0?4:0);
        const base=degree(score,chord+walk);
        // Keep sub fundamentals in the same readable register across inversions.
        const m=base>50?base-12:base;
        tone(swung,m,st*(bridge?5.4:s===0?2.45:1.65),0.265,'triangle',590);
      }
      if(s===0 && (bar%2===0 || lift && bar%4===3)) {
        const d=bridge?st*23:st*(bar%2?7.2:13.6);
        for(const [k,voice] of [0,2,4].entries()) {
          let m=degree(score,chord+voice+7);if(m>66)m-=12;
          tone(t+k*0.013,m,d,bridge?0.076:0.053,score.pad,990+voice*110,0.12,[-3,0,3][k]);
        }
      }
      const idx=score.lead.indexOf(s);
      if(idx>=0 && (!bridge || idx===0 || idx===2) && (bar%4!==3 || idx<3)) {
        const answer=bar%4>=2?4:0;
        const variant=cycle>=16 && cycle<24 && idx===3?2:0;
        const d=score.notes[answer+idx]+chord+14+variant;
        let m=degree(score,d);if(m>82)m-=12;
        tone(swung,m,st*(idx===3?3.7:2.5),score.wave==='square'?0.054:0.097,score.wave,score.tone,0.012);
        // Deliberately sparse dotted echo, no feedback accumulation on small speakers.
        if(idx===1 && bar%2===0) tone(swung+st*3,m,st*2,0.029,'sine',0);
      }
      if(lift && bar%4===3 && s===13) {
        tone(swung,degree(score,chord+14+2),st*2.7,0.041,'sine',0);
      }
    }
    function tick() {
      if(!running || !ctx || ctx.state!=='running') return;
      const n=ctx.currentTime;
      if(typeof document!=='undefined' && document.hidden){halt();return;}
      // Skip missed notes; never replay a backlog after tab throttling.
      next=Math.max(next,Math.ceil((n-0.007-origin)/stepDur));
      for(let limit=0;limit<8 && origin+next*stepDur<n+0.11;next++,limit++) {
        if(!muted) playStep(next,Math.max(origin+next*stepDur,n+0.002));
      }
    }
    function halt() {
      token++;running=false;if(timer!==null){clearInterval(timer);timer=null;}
      if(bus) {
        const old=bus;bus=null;
        const t=ctx.currentTime;old.gain.cancelScheduledValues(t);
        old.gain.setValueAtTime(old.gain.value,t);old.gain.linearRampToValueAtTime(0,t+0.03);
        for(const source of active) {try{source.stop(t+0.036);}catch(_){}}
        setTimeout(()=>old.disconnect(),80);
      }
    }
    async function start(id,bpm,offsetSeconds=0) {
      halt();const revision=token,requested=clock();
      try {
        if(!init()) return false;
        if(ctx.state!=='running') await ctx.resume();
        if(revision!==token || ctx.state!=='running' || (typeof document!=='undefined'&&document.hidden)) return false;
        score=lookup(id);stepDur=60/clamp(Number(bpm)||140,45,230)/4;
        const elapsed=Math.max(0,Number(offsetSeconds)||0)+Math.max(0,clock()-requested);
        origin=ctx.currentTime+0.016-elapsed;
        next=Math.max(0,Math.ceil((elapsed-0.016)/stepDur));
        bus=ctx.createGain();bus.gain.value=1;bus.connect(master);running=true;lastCue=-2;
        tick();timer=setInterval(tick,28);return true;
      } catch(_) {if(revision===token) halt();return false;}
    }
    function setMuted(value) {
      muted=!!value;
      if(ctx && master) master.gain.setTargetAtTime(muted?0:0.72,ctx.currentTime,0.015);
    }
    function hit(success=false) {
      if(muted || !ctx || ctx.state!=='running' || ctx.currentTime-lastCue<0.09) return;
      const t=ctx.currentTime+0.003;lastCue=t;
      tone(t,success?74:48,0.15,0.14,'sine',0,0.006,0,master);
      tone(t+(success?0.072:0.04),success?81:43,0.21,0.085,'triangle',900,0.006,0,master);
    }
    return Object.freeze({start,pause:halt,stop:halt,setMuted,hit});
  }
  root.OrbitAudio=Object.freeze({create,trackName:id=>lookup(id).name});
})(typeof window!=='undefined'?window:globalThis);
