/* NULL ORBIT // original score, made from waveforms on your device.
 * One context, lazy drum kits, bounded voices, no samples or downloads.
 * Call start(mode, bpm, elapsedSec) from a user gesture. */
(function (root) {
  'use strict';
  function chord(root, ...notes) { return {root, notes}; }
  const m9 = n => chord(n,0,3,7,10,14), M9 = n => chord(n,0,4,7,11,14);
  const six = n => chord(n,0,4,7,9,14), sus = n => chord(n,0,5,7,10,14);
  const dom = n => chord(n,0,4,7,10,14), dim = n => chord(n,0,3,6,10,13);
  function score(kit, key, lead, space, swing, spread, chords, kick, snare, hats, bass, motif, replies) {
    return {kit,key,lead,space,swing,spread,chords,kick,snare,hats,bass,motif,replies};
  }
  // Motifs index the current voicing: 0–4 are chord voices; 5–9 the octave above.
  const tracks = {
    pulse: score('wash','silk','glass',.21,.09,.38,
      [m9(42),M9(38),M9(45),sus(40),m9(42),six(45),M9(38),dom(37)],
      [0,8,14],[4,12],[2,6,10,14],[0,6,9,14],[2,7,10,14],[4,2,1,7, 3,6,4,2]),
    rift: score('break','reed','carbon',.16,.13,.31,
      [m9(38),M9(41),M9(46),m9(43),m9(38),dim(40),M9(46),sus(45)],
      [0,7,10],[4,12],[2,6,9,11,14],[0,3,7,10,14],[1,6,11,14],[0,4,3,7, 4,2,6,3]),
    collapse: score('warp','shadow','carbon',.16,.05,.22,
      [m9(40),M9(41),m9(45),M9(36),m9(40),dim(44),M9(41),dom(47)],
      [0,6,10,13],[8],[2,5,9,12,15],[0,3,6,11,14],[3,7,10,14],[4,3,7,2, 1,6,4,0]),
    minute: score('wash','silk','reed',.22,.07,.45,
      [six(41),M9(44),m9(46),M9(39),six(41),M9(37),M9(44),sus(48)],
      [0,8,12],[4,12],[2,6,10,14],[0,6,8,14],[2,5,10,13],[1,4,7,3, 5,2,8,4]),
    daily: score('wash','shadow','glass',.25,.1,.51,
      [m9(43),M9(46),M9(39),sus(41),m9(43),m9(36),M9(39),dom(38)],
      [0,7,12],[8],[2,5,10,13,15],[0,5,9,14],[3,6,11,14],[4,2,3,7, 6,4,1,3]),
    overdrive: score('break','reed','glass',.13,.14,.33,
      [m9(37),M9(45),M9(40),sus(47),m9(37),m9(42),M9(45),dom(44)],
      [0,6,8,11],[4,12],[2,5,9,11,14],[0,2,6,8,10,14],[1,3,7,10,13,15],[0,2,4,1,7,2, 3,6,4,1,2,5]),
    singularity: score('warp','shadow','carbon',.18,.06,.33,
      [m9(39),M9(40),dim(45),sus(44),m9(39),M9(35),dim(41),dom(46)],
      [0,3,8,10,13],[4,12],[2,6,9,11,14],[0,3,5,8,11,14],[2,5,7,9,13,15],[0,3,7,2,1,4, 3,6,4,0,5,2]),
    undertow: score('wash','silk','reed',.36,.18,.66,
      [m9(45),M9(41),M9(36),sus(43),m9(45),m9(38),M9(41),dom(40)],
      [0,10],[8],[3,7,10,14],[0,7,10,14],[3,10,15],[4,2,7, 3,1,4]),
    breakline: score('break','reed','carbon',.17,.23,.47,
      [m9(38),M9(46),m9(43),M9(41),m9(38),dim(40),M9(46),dom(45)],
      [0,3,10,14],[4,12],[2,5,7,9,11,14,15],[0,3,7,10,14],[1,5,8,11,14],[4,1,6,3,2, 0,7,4,1,3]),
    prism: score('warp','silk','glass',.28,.05,.71,
      [M9(44),M9(47),m9(41),sus(46),M9(44),six(49),M9(47),dom(51)],
      [0,6,12],[6,14],[3,6,9,12,15],[0,6,12],[2,7,12,15],[2,4,8,4, 1,6,9,3]),
    vapor: score('tape','tines','cassette',.37,.19,.68,
      [M9(39),m9(43),chord(36,0,4,7,10,13),m9(41),chord(46,0,4,9,10,14),six(39),M9(44),dom(46)],
      [0,10],[8],[3,7,11,15],[0,6,11],[3,7,12],[2,4,1, 4,3,2])
  };
  // Each measure is [held chord pitches, bass root, scored lead notes].
  // Lead events use [sixteenth-note position, MIDI pitch, length in sixteenths, accent].
  // These four charts are authored phrases, not pitch draws from the generic mode router.
  const charts = {
    vapor: {
      mix:.80, bass:'sub', keys:'tines', lead:'cassette', shape:'late', tempo:'half',
      bars:[
        [[55,62,65,70],39,[[2,70,2.4,1],[6,67,3.8,.85],[13,65,2.6,.72]]],
        [[55,62,65,70],43,[[3,67,3.8,1],[11,70,4.2,.81]]],
        [[55,62,63,70],36,[[1,72,5.3,1],[9,70,2.3,.81],[13,67,2.0,.76]]],
        [[56,60,63,67],41,[[4,65,5.7,1],[12,63,3.1,.71]]],
        [[55,62,65,69],46,[[2,70,2.4,1],[6,67,3.8,.85],[13,65,2.6,.72]]],
        [[55,62,65,70],39,[[3,67,3.8,1],[11,70,4.2,.81]]],
        [[55,60,63,70],44,[[1,72,5.3,1],[9,75,3.8,.84]]],
        [[56,62,65,72],46,[[3,74,2.2,.90],[7,72,2.5,.84],[13,70,2.7,.76]]],
        [[55,63,67,70],44,[[2,67,4.2,.81],[9,70,6.3,1]]],
        [[55,62,65,70],43,[[6,74,3.4,1],[12,72,3.4,.74]]],
        [[55,62,63,70],36,[[1,70,6.6,1],[11,67,4.4,.82]]],
        [[56,62,65,72],46,[[3,65,3,.80],[11,67,4.6,.88]]],
        [[55,62,65,70],39,[[2,70,3.9,.76],[9,67,6.4,.67]]],
        [[55,62,63,70],36,[[3,65,6.2,.69]]],
        [[56,60,63,67],41,[[5,63,6.1,.72]]],
        [[56,62,65,72],46,[[7,65,2.5,.78],[11,67,4.1,.86]]]
      ]
    },
    undertow: {
      mix:.87,bass:'sub',keys:'shadow',lead:'reed',shape:'dub',tempo:'stepped',
      bars:[
        [[55,60,64,71],45,[[5,64,4.5,1],[12,67,2.2,.73]]],
        [[53,57,64,67],41,[[2,69,6.3,1],[12,64,3,.75]]],
        [[55,59,64,67],36,[[7,62,4.2,.84],[14,64,2.2,.76]]],
        [[55,59,62,69],43,[[4,67,7.3,.80]]],
        [[55,60,64,71],45,[[5,64,4.5,1],[12,67,2.2,.73]]],
        [[53,57,64,67],41,[[2,69,6.3,1],[12,72,3,.79]]],
        [[55,59,64,67],36,[[7,71,3.9,.86],[13,67,3,.80]]],
        [[55,59,62,69],43,[[3,64,7.1,1]]],
        [[53,57,60,64],38,[[6,69,6.8,.85]]],
        [[55,59,62,67],40,[[2,71,4,.97],[10,67,4.7,.73]]],
        [[55,59,64,67],36,[[3,64,3.3,.91],[9,62,3.5,.78]]],
        [[55,59,62,69],43,[[5,59,6.1,.79]]],
        [[55,60,64,71],45,[[8,64,6.5,.72]]],
        [[53,57,64,67],41,[]],
        [[53,57,60,64],38,[[5,67,6.5,.83]]],
        [[55,59,62,69],43,[[4,62,4.1,.77],[11,64,4.2,.82]]]
      ]
    },
    pulse: {
      mix:.77,bass:'sub',keys:'silk',lead:'tines',shape:'air',tempo:'drive',
      bars:[
        [[57,61,64,68],42,[[3,73,3.2,1],[8,76,1.9,.90],[12,78,3.8,1]]],
        [[57,61,64,69],38,[[2,76,3.6,.87],[9,73,4,.94]]],
        [[57,61,64,71],45,[[3,73,3.2,1],[8,76,1.9,.90],[12,81,3.8,1]]],
        [[56,59,62,66],40,[[2,78,3.3,.87],[8,76,2.4,.83],[13,71,2.6,.80]]],
        [[57,61,64,68],42,[[3,73,3.2,1],[8,76,1.9,.90],[12,78,3.8,1]]],
        [[57,61,64,69],38,[[2,76,3.6,.87],[9,73,4,.94]]],
        [[57,61,64,71],45,[[3,73,3.2,1],[8,76,1.9,.90],[12,83,3.8,1]]],
        [[56,59,62,66],40,[[1,81,3,.84],[7,78,3.2,.88],[13,76,2.2,.77]]],
        [[54,57,61,64],47,[[5,76,2.8,.86],[10,73,4.7,.88]]],
        [[56,59,62,66],40,[[2,71,4.1,.86],[10,74,3.4,.76]]],
        [[57,61,64,71],45,[[3,73,3.2,.96],[8,76,2,.81],[12,81,3.8,.96]]],
        [[53,59,61,68],37,[[3,80,4,.86],[11,76,4.7,.79]]],
        [[57,61,64,68],42,[[5,73,7.3,.78]]],
        [[57,61,64,69],38,[[5,76,6.3,.76]]],
        [[57,61,64,71],45,[]],
        [[53,59,61,68],37,[[7,73,3.1,.78],[12,71,3.6,.73]]]
      ]
    },
    rift: {
      mix:.75,bass:'shadow',keys:'reed',lead:'carbon',shape:'cut',tempo:'break',
      bars:[
        [[53,57,60,64],38,[[2,62,1.6,1],[5,65,1.8,.84],[11,64,3.5,.88]]],
        [[53,57,60,64],38,[[3,62,3.6,1],[10,69,1.7,.92],[14,67,1.5,.78]]],
        [[53,57,60,65],46,[[2,65,1.6,1],[5,69,1.8,.84],[11,67,3.5,.88]]],
        [[55,58,62,65],43,[[2,62,3.7,.91],[12,58,3.1,.80]]],
        [[53,57,60,64],38,[[2,62,1.6,1],[5,65,1.8,.84],[11,64,3.5,.88]]],
        [[53,57,60,64],38,[[3,62,3.6,1],[10,69,1.7,.92],[14,67,1.5,.78]]],
        [[53,57,60,65],46,[[2,65,1.6,1],[5,69,1.8,.84],[11,72,3.5,.94]]],
        [[55,61,64,70],45,[[2,70,2.9,1],[9,67,2.3,.77],[13,64,2.3,.80]]],
        [[53,57,60,64],41,[[4,72,3.5,.96],[11,69,3.1,.81]]],
        [[55,57,62,64],45,[[7,67,2.1,1],[12,64,3.5,.75]]],
        [[53,57,60,65],46,[[2,65,4.4,1],[10,60,3.4,.81]]],
        [[55,61,64,70],45,[[3,61,2.8,.95],[9,64,2.9,.81],[13,67,2.2,.82]]],
        [[53,57,60,64],38,[[5,62,4.4,.84]]],
        [[53,57,60,64],38,[]],
        [[55,58,62,65],43,[[4,67,4.6,.81]]],
        [[55,61,64,70],45,[[7,64,2.8,.85],[12,61,3.1,.75]]]
      ]
    }
  };
  for(const [id,chart] of Object.entries(charts))tracks[id].chart=chart;
  const pockets = {
    half:{kick:[0,10],snare:[8],hats:[3,7,11,15],bass:[0,6,11],light:[0,8],swing:.17},
    stepped:{kick:[0,7,10],snare:[8],hats:[2,6,10,14],bass:[0,5,10,14],light:[0,8],swing:.095},
    drive:{kick:[0,8,11],snare:[4,12],hats:[2,6,10,14],bass:[0,3,8,14],light:[0,8],swing:.065},
    break:{kick:[0,3,7,10],snare:[4,12],hats:[2,5,7,9,13,15],bass:[0,3,7,10,14],light:[0,12],swing:.19}
  };
  const maxVoices=48, level=.60, TAU=2*Math.PI;
  const harmonics = {
    silk:[.86,.19,.075,.025,.052,.019,.008,.003],
    shadow:[.76,.42,.18,.025,-.054,-.032,.016,.006],
    glass:[.85,.13,.19,-.055,.075,.05,.017,.024,.009],
    carbon:[.68,.37,.31,.16,-.08,.03,.067,.017,.022],
    reed:[.91,.094,.23,-.032,.09,.014,.028],
    sub:[.95,.11,.08,.031],
    // Dark Rhodes-like tines and a soft, non-square tape lead.
    tines:[.90,.37,.11,-.045,.075,.016,-.013,.018],
    cassette:[.89,.16,.13,-.055,.052,.025,.023]
  };
  const kitSettings = {
    wash:{kickStart:117,kickEnd:44,tail:.17,snap:1450,hat:6900,body:164,noise:.60},
    break:{kickStart:155,kickEnd:49,tail:.115,snap:1850,hat:7600,body:184,noise:.78},
    warp:{kickStart:174,kickEnd:43,tail:.125,snap:2280,hat:7300,body:192,noise:.73},
    tape:{kickStart:108,kickEnd:42,tail:.165,snap:1190,hat:5150,body:137,noise:.53}
  };
  const lookup = id => Object.prototype.hasOwnProperty.call(tracks,id) ? tracks[id] : tracks.pulse;
  const hz = n => 440 * 2**((n-69)/12);
  const clamp = (x,lo,hi) => Math.max(lo,Math.min(hi,x));
  const clock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())/1000;
  function makeKit(ctx,id) {
    const k=kitSettings[id], sr=ctx.sampleRate;
    let rng=19471+k.kickStart;
    function noise(){rng=(Math.imul(1664525,rng)+1013904223)>>>0;return rng/2147483648-1;}
    function make(kind,length) {
      const buf=ctx.createBuffer(1,Math.floor(sr*length),sr);
      const a=buf.getChannelData(0);
      let ph=0, p1=0, p2=0, click=0;
      const isKick=kind==='kick', isSnare=kind==='snare', op=kind==='open';
      const smooth=(f)=>1-Math.exp(-TAU*f/sr);
      const l1=smooth(isSnare?3300:k.hat), l2=smooth(isSnare?k.snap*.60:3000), lc=smooth(640);
      for(let i=0;i<a.length;i++){
        const t=i/sr;
        const w=noise();p1+=l1*(w-p1);p2+=l2*(w-p2);click+=lc*(w-click);
        let y;
        if(isKick) {
          ph+=TAU*(k.kickEnd+(k.kickStart-k.kickEnd)*Math.exp(-t*48))/sr;
          y=Math.tanh((.96*Math.sin(ph)-.10*Math.sin(ph*2))*1.28)*Math.exp(-t/k.tail*2.7)+(w-click)*.18*Math.exp(-t*185);
        } else if(isSnare) {
          ph+=TAU*(k.body+45*Math.exp(-t*49))/sr;
          y=k.noise*(p1-p2)*Math.exp(-t*(id==='wash'?20:24))+.59*Math.sin(ph)*Math.exp(-t*53)
            +.1*Math.sin(ph*1.52)*Math.exp(-t*62);
        } else {
          const metal=Math.sin(t*TAU*4577)*Math.sin(t*TAU*6649)+Math.sin(t*TAU*8377)*.4;
          y=(.53*(w-p2)+.18*metal)*Math.exp(-t*(op?24:75));
        }
        a[i]=y*Math.min(1,t*(kind==='kick'?1100:600))*Math.min(1,(length-t)*185);
      }
      return buf;
    }
    return {kick:make('kick',.245),snare:make('snare',.178),hat:make('hat',.063),open:make('open',.135)};
  }
  function create() {
    let ctx=null, master, run=null, timer=null, token=0, muted=false;
    const active=new Map(), waves=Object.create(null), kits=Object.create(null);
    let st=.1, origin=0, next=0, lastCue=-2, scoreNow=tracks.pulse;
    function init() {
      if(ctx) return true;
      const AC=root.AudioContext || root.webkitAudioContext;
      if(!AC) return false;
      // Latency hint is optional and intentionally omitted for older Safari.
      ctx=new AC();
      master=ctx.createGain();master.gain.value=muted?0:level;
      const limiter=ctx.createDynamicsCompressor();
      limiter.threshold.value=-12;limiter.knee.value=9;limiter.ratio.value=5;
      limiter.attack.value=.012;limiter.release.value=.15;
      master.connect(limiter);limiter.connect(ctx.destination);
      return true;
    }
    function makeRun(score) {
      const bus=ctx.createGain(), harmony=ctx.createGain(), send=ctx.createGain(), echo=ctx.createDelay(1.5);
      const damp=ctx.createBiquadFilter(), tail=ctx.createGain(), returnTo=ctx.createGain();
      const bands=[bus,harmony,send,echo,damp,tail,returnTo];
      for(const node of bands) if(node.gain) node.gain.value=1;
      bus.connect(master);harmony.connect(bus);
      // Stereo imaging is fixed per lane, not allocated per note; mono fallback remains equally playable.
      const place=(destination,pan)=>{
        if(typeof ctx.createStereoPanner!=='function')return destination;
        const p=ctx.createStereoPanner();p.pan.value=pan;bands.push(p);p.connect(destination);return p;
      };
      const left=place(harmony,-score.spread*.72),right=place(harmony,score.spread*.60);
      echo.delayTime.value=st*3;tail.gain.value=.29;returnTo.gain.value=score.space;
      damp.type='lowpass';damp.frequency.value=1780;damp.Q.value=.4;
      send.connect(echo);echo.connect(damp);damp.connect(returnTo);
      returnTo.connect(place(bus,-score.spread));damp.connect(tail);tail.connect(echo);
      const kit=kits[score.kit]||(kits[score.kit]=makeKit(ctx,score.kit));
      return {bus,harmony,send,left,right,bands,kit,lastKick:-1};
    }
    function push(source,env,destinations,at,end) {
      source.connect(env);for(const d of destinations)env.connect(d);
      const release=()=>{
        if(!active.delete(source))return;
        source.onended=null;source.disconnect();env.disconnect();
      };
      active.set(source,release);source.onended=release;
      source.start(at);
      source.stop(end);
    }
    function setupWave(o,name) {
      if(name==='sine'||typeof ctx.createPeriodicWave!=='function'){o.type='sine';return;}
      if(!waves[name]) {
        const h=harmonics[name],r=new Float32Array(h.length+1),i=new Float32Array([0,...h]);
        waves[name]=ctx.createPeriodicWave(r,i);
      }
      o.setPeriodicWave(waves[name]);
    }
    function note(when,midi,length,volume,wave,attack,decay,sustain,destinations,tapeDrift=0) {
      if(active.size>=maxVoices || !destinations[0])return;
      const o=ctx.createOscillator(),env=ctx.createGain(),a=Math.min(attack,length*.27),d=Math.min(decay,length*.42);
      setupWave(o,wave);o.frequency.value=hz(midi);
      if(tapeDrift&&o.detune) {
        const d=o.detune;
        d.setValueAtTime(tapeDrift,when);
        d.linearRampToValueAtTime(tapeDrift+3.8,when+length*.29);
        d.linearRampToValueAtTime(tapeDrift-3.1,when+length*.63);
        d.linearRampToValueAtTime(tapeDrift+1.4,when+length*.94);
      }
      const g=env.gain, end=when+length, tail=Math.min(.14,length*.33);
      g.setValueAtTime(.0001,when);
      g.exponentialRampToValueAtTime(Math.max(.001,volume),when+a);
      g.exponentialRampToValueAtTime(Math.max(.0005,volume*sustain),when+a+d);
      g.setValueAtTime(Math.max(.0005,volume*sustain),end-tail);
      g.exponentialRampToValueAtTime(.0001,end);
      push(o,env,destinations,when,end+.005);
    }
    function drum(when,kind,volume,variation=0) {
      if(active.size>=maxVoices) return;
      const src=ctx.createBufferSource(), gain=ctx.createGain();src.buffer=run.kit[kind];
      src.playbackRate.value=1+variation;gain.gain.value=volume;
      push(src,gain,[run.bus],when,when+src.buffer.duration/src.playbackRate.value);
      if(kind==='kick' && when>run.lastKick+.07) {
        const g=run.harmony.gain;
        g.cancelScheduledValues(when);g.setValueAtTime(.96,when);
        g.linearRampToValueAtTime(.69,when+.016);g.setTargetAtTime(1,when+.043,.067);
        run.lastKick=when;
      }
    }
    function voice(c,n,min,max) {
      let x=c.root+c.notes[n%c.notes.length]+12*(1+Math.floor(n/c.notes.length));
      while(x<min)x+=12;while(x>max)x-=12;return x;
    }
    function harmonyAt(score,bar) {
      const cycle=bar%32;return score.chords[(cycle%8+(cycle>=16?4:0))%score.chords.length];
    }
    function authoredStep(chart,i,t) {
      const bar=Math.floor(i/16),s=i%16,n=bar%16, cycle=bar%32;
      const pocket=pockets[chart.tempo], [keys,root,hook]=chart.bars[n], mix=chart.mix;
      const quiet=n>=12&&n<15, open=n>=8&&n<12, reprise=cycle>=16, tape=chart.shape==='late', dub=chart.shape==='dub';
      const off=t+(s%2?st*pocket.swing:0);
      if((quiet?pocket.light:pocket.kick).includes(s)&&!(tape&&s===10&&n%2))drum(off,'kick',(s===0?.73:.51)*mix);
      if(pocket.snare.includes(s)&&(!quiet||n===14))drum(t+(tape?.021:0),'snare',(s===12?.64:.58)*mix,tape?-.11:0);
      if(!quiet&&pocket.hats.includes(s))drum(off,s===14&&open?'open':'hat',(s%4===2?.165:.114)*mix,tape?-.13:0);
      if(open&&s===15&&n%4===3)drum(off,'snare',.24*mix,.02);
      if((quiet?[0]:pocket.bass).includes(s)) {
        const pitch=s===0?root:s>=12&&n%4===3?root-2:s===7||s===10?root+7:root;
        let m=pitch;while(m>47)m-=12;while(m<35)m+=12;
        note(off,m,st*(quiet?9:s===0?2.45:chart.tempo==='break'?1.43:2.8),(.23+(s===0?.04:0))*mix,chart.bass,.025,.21,.53,[run.bus]);
      }
      const chordHit=s===0&&(!dub||quiet)||dub&&s===5&&!quiet||s===10&&open&&n%2===1;
      if(chordHit) for(let k=0;k<keys.length;k++) {
        const spread=k%2===0?run.left:run.right;
        const chordLen=quiet?14.1:tape?13.5:dub?5.4:10.4;
        const amp=(quiet?.054:s===10?.045:tape?.082:dub?.070:.072)*mix;
        note(t+k*(tape?.021:.008),keys[k],st*chordLen,amp,chart.keys,tape?.012:dub?.04:.053,
          tape?.38:.22,dub?.34:.46,[spread,run.send],tape?(k%2?1.7:-1.35):0);
      }
      for(const [position,midi,duration,velocity] of hook) {
        if(position!==s)continue;
        // A recurring lead and an answering half, then a smaller bridge with real rests.
        const length=st*duration*(quiet?1.17:1);
        const amplitude=(quiet?.080:tape?.115:dub?.126:.119)*mix*velocity;
        const answer=reprise&&open&&duration>3.9;
        note(off,midi,length,amplitude,chart.lead,tape?.079:dub?.037:.017,.16,tape?.66:.43,
          [run.right,run.send],tape?-4.1:0);
        if(tape||answer)note(off+.032,midi+(answer&&!tape?12:0),length*.94,amplitude*.39,chart.lead,
          .092,.18,.52,[run.left,run.send],tape?5.1:0);
      }
    }
    function playStep(i,t) {
      const score=scoreNow, bar=Math.floor(i/16), s=i%16, cycle=bar%32, sub=cycle%8;
      if(score.chart){authoredStep(score.chart,i,t);return;}
      const bridge=cycle>=24&&cycle<28, lift=cycle>=8&&!bridge, resolve=cycle>=28, breakout=cycle>=16&&cycle<24;
      const c=harmonyAt(score,bar), previous=harmonyAt(score,Math.max(0,bar-1));
      const swung=t+(s%2?st*score.swing:0), accent=s%4===0?1:.76;
      if(score.kick.includes(s)&&(!bridge||s===0&&bar%2===0))drum(swung,'kick',s===0?.85:s===12?.71:.64);
      if(score.snare.includes(s)&&(!bridge||bar%2===1&&s===8))drum(swung,'snare',s===12?.73:.64,sub===7?.035:0);
      if(!bridge && score.hats.includes(s)) drum(swung,((s===14&&lift&&bar%2)||s===15&&resolve)?'open':'hat',s%4===2?.22:.134,(sub%3-1)*.025);
      if(!bridge && lift && s===15 && sub===7 && !score.hats.includes(15))drum(swung,'snare',.26,.085);
      if(score.bass.includes(s)&&(!bridge||s===0)) {
        const idx=s===0?0:breakout&&s>=11?2:sub===7&&s>=12?3:s%5===0?2:0;
        let midi=c.root+c.notes[idx];while(midi>46)midi-=12;while(midi<34)midi+=12;
        const dur=st*(bridge?8:s===0?Math.min(4.5,score.bass[1]*.83):s>=12?1.52:2.12);
        note(swung,midi,dur,.26*accent,'sub',.016,.13,.62,[run.bus]);
      }
      if(s===0||s===8&&(scoreNow.space>=.28&&sub%2===1||breakout&&sub%2===0)) {
        const sleep=bridge||score.space>=.28;
        const duration=st*(s===0?(sleep?14.5:11.5):5.7);
        const voicing=sub%2?[1,2,4]:[1,3,4];
        // Close-position upper register, lower chord anchored by a separate sub.
        for(let k=0;k<voicing.length;k++) {
          const midi=voice(c,voicing[k],k===0?53:57,k===0?65:74);
          const destinations=k===1?[run.right,run.send]:[run.left,run.send];
          note(t+k*.019,midi,duration,(sleep?.071:.084)*(s===0?1:.64),score.key,sleep?.145:.056,.20,sleep?.67:.47,destinations);
        }
        if(breakout&&s===0&&sub%2===0)
          note(t,voice(previous,2,65,76),st*6.4,.04,'glass',.08,.24,.62,[run.right,run.send]);
      }
      const m=score.motif.indexOf(s), count=score.motif.length;
      const shouldPlay = m>=0 && (!bridge || m===0 && bar%2===1) && (sub!==3||m!==count-1||resolve);
      if(shouldPlay) {
        const answer=sub%4>=2?count:0, v=score.replies[answer+m];
        const high=resolve||breakout&&m===count-1;
        const midi=voice(c,v+(high?c.notes.length:0),high?67:62,high?85:80);
        const short=score.kit==='break'&&m%2!==0;
        note(swung,midi,st*(bridge?5.7:short?1.32:m===0?2.8:2.32),score.space>.3?.079:.096,score.lead,score.space>.3?.024:.014,.105,.38,[run.right,run.send]);
      }
    }
    function tick() {
      if(!run||!ctx||ctx.state!=='running')return;
      if(typeof document!=='undefined'&&document.hidden){halt();return;}
      const t=ctx.currentTime;
      // Skip missed notes; never replay a backlog after tab throttling.
      next=Math.max(next,Math.ceil((t-.007-origin)/st));
      for(let count=0;count<8&&origin+next*st<t+.105;next++,count++)if(!muted)playStep(next,Math.max(origin+next*st,t+.002));
    }
    function halt() {
      token++;if(timer!==null){clearInterval(timer);timer=null;}
      const old=run;run=null;
      if(ctx) {
        const t=ctx.currentTime;
        if(old) {
          const g=old.bus.gain;g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(0,t+.03);
        }
        const stopped=[...active];
        for(const [v] of stopped){try{v.stop(t+.037);}catch(_){}}
        if(old||stopped.length) setTimeout(()=>{
          if(old)for(const n of old.bands)n.disconnect();
          // Some older interrupted audio contexts defer onended. Free the
          // detached sources ourselves so later starts cannot inherit them.
          for(const [,release] of stopped)release();
        },95);
      }
    }
    async function start(id,bpm,offsetSeconds=0) {
      halt();const revision=token,requested=clock();
      try {
        if(!init())return false;
        if(ctx.state!=='running')await ctx.resume();
        if(revision!==token || ctx.state!=='running'||(typeof document!=='undefined'&&document.hidden))return false;
        st=60/clamp(Number(bpm)||140,45,230)/4;scoreNow=lookup(id);run=makeRun(scoreNow);
        const n=Number(offsetSeconds),elapsed=(Number.isFinite(n)?Math.max(0,n):0)+Math.max(0,clock()-requested);
        origin=ctx.currentTime+.019-elapsed;next=Math.max(0,Math.ceil((elapsed-.019)/st));lastCue=-2;
        // A quiet bed rehydrates the sustained harmony on mid-bar resume.
        // The beat grid is never moved, and no skipped drums are replayed.
        if(!muted&&elapsed>.2&&next%16>2) {
          const bar=Math.floor(next/16), chart=scoreNow.chart;
          const chord=harmonyAt(scoreNow,bar), held=chart?chart.bars[bar%16][0]:null;
          const key=chart?chart.keys:scoreNow.key;
          note(ctx.currentTime+.016,held?held[1]:voice(chord,1,55,67),.49,.045,key,.058,.18,.60,[run.left,run.send]);
          note(ctx.currentTime+.041,held?held[2]:voice(chord,3,58,71),.42,.04,key,.075,.15,.57,[run.right,run.send]);
        }
        tick();timer=setInterval(tick,28);return true;
      } catch(_) {if(revision===token)halt();return false;}
    }
    function setMuted(value) {
      muted=!!value;
      if(ctx&&master)master.gain.setTargetAtTime(muted?0:level,ctx.currentTime,.015);
    }
    function hit(success=false) {
      if(muted||!ctx||ctx.state!=='running'||ctx.currentTime-lastCue<.11||(typeof document!=='undefined'&&document.hidden))return;
      const t=ctx.currentTime+.004;lastCue=t;
      const pitches=success?[69,76,81]:[49,44];
      pitches.forEach((m,i)=>note(t+i*.061,m,.23+i*.028,i===0?.072:.045,success?'glass':'shadow',.012,.09,.42,[master]));
    }
    async function open() {
      if(!init()) return null;
      if(ctx.state!=='running') await ctx.resume();
      return {ctx,master};
    }
    return Object.freeze({start,pause:halt,stop:halt,setMuted,hit,open});
  }
  const catalog=root.OrbitCatalog;
  root.OrbitAudio=Object.freeze({create,scoreIds:Object.freeze(Object.keys(tracks)),
    trackName:id=>catalog.courses[catalog.has(id)?id:'pulse'].track});
})(typeof window!=='undefined'?window:globalThis);
