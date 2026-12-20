/* NULL ORBIT · Canvas2D. World angles are radians; orbit radius is one.
   Projection is common to walls, rails and ship, so a rendered gap cannot
   drift relative to the game's collision angle as the camera rotates. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, SIDE = TAU / 6, APOTHEM = Math.cos(SIDE / 2);
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const smooth = (a,b,x) => {const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
  const palettes = [
    [[9,14,30],[88,225,230],[124,127,245],[251,192,109]],
    [[18,13,31],[207,135,241],[107,162,251],[248,212,133]],
    [[12,23,29],[102,217,181],[98,173,210],[255,186,131]],
    [[25,15,28],[244,156,169],[161,140,243],[254,226,169]],
    [[14,19,33],[117,189,251],[159,154,245],[255,190,115]]
  ];
  const offset = {pulse:0,rift:1,collapse:3,daily:2,minute:4,overdrive:1,singularity:4};
  const scoreLooks = {
    undertow:{bars:8,colors:[
      [[5,20,29],[91,234,216],[54,126,185],[250,223,160]],
      [[5,22,32],[114,221,233],[55,119,189],[251,211,154]],
      [[5,27,30],[137,227,191],[46,151,154],[255,224,170]]
    ]},
    breakline:{bars:4,colors:[
      [[26,16,29],[248,180,105],[160,103,236],[255,232,177]],
      [[24,16,35],[241,154,119],[160,117,249],[255,226,137]],
      [[28,18,30],[249,196,113],[194,106,223],[255,225,171]]
    ]},
    prism:{bars:4,colors:[
      [[15,19,30],[122,229,205],[140,128,250],[250,226,176]],
      [[22,15,34],[231,154,228],[110,153,252],[255,223,145]],
      [[10,21,34],[124,204,248],[117,107,242],[255,221,167]],
      [[19,13,31],[235,165,207],[161,140,251],[255,229,162]]
    ]},
    vapor:{bars:8,colors:[
      [[23,17,40],[142,243,235],[245,145,200],[255,239,190]],
      [[30,16,43],[150,232,245],[237,135,206],[255,235,192]],
      [[20,19,43],[146,239,231],[210,151,248],[255,242,196]]
    ]}
  };
  const accentSets = { breakline:[.75,2.25,3.5], prism:[0,1.5,3] };
  const horizonRows=[.027,.058,.103,.17,.266,.407,.616,.91];
  const sunsetSlices=[[-1,.05],[.13,.27],[.37,.49],[.60,.70],[.82,.91],[.99,1.01]];
  const mixPalette=(a,b,mix)=>a.map((c,k)=>c.map((v,j)=>Math.round(v+(b[k][j]-v)*mix)).join(','));
  function scoreColor(beat,mode,reduced) {
    const look=scoreLooks[mode], i=reduced?0:Math.floor(beat/(look.bars*4));
    const a=look.colors[i%look.colors.length], b=look.colors[(i+1)%look.colors.length];
    const p=reduced?0:(beat/(look.bars*4))-i;
    return mixPalette(a,b,smooth(mode==='undertow'||mode==='vapor'?0:.33,.98,p));
  }
  function rhythm(beat,mode,reduced) {
    if(reduced)return [0,0,0];
    if(mode==='undertow'){
      const swell=(1-Math.cos(beat*TAU/16))*.5;
      return [swell,1-swell,.5+(Math.sin(beat*TAU/32))*.5];
    }
    if(mode==='vapor')return [
      .5-.5*Math.cos(beat*TAU/16),
      .5-.5*Math.cos(beat*TAU/32),
      0
    ];
    const p=beat%4;
    return accentSets[mode].map(a=>{
      let d=Math.abs(p-a);d=Math.min(d,4-d);
      return 1-smooth(.03,.44,d);
    });
  }
  function colorAt(t, mode) {
    const pos = t / (mode==='singularity'?8:mode==='overdrive'?10:15) + (offset[mode] || 0), i = Math.floor(pos);
    const mix = smooth(.64, 1, pos-i), a=palettes[(i%5+5)%5], b=palettes[((i+1)%5+5)%5];
    return mixPalette(a,b,mix);
  }
  const rgba=(c,a)=>'rgba('+c+','+a+')';
  function dangerEnd(ring) {
    return ring.time+(root.OrbitEngine?.halfWindow
      ?root.OrbitEngine.halfWindow(ring)
      :(ring.thickness*.5+.067)/ring.speed);
  }
  // A softened hexagon with exact radial-ray intersection; no sprites or layers jump at vertices.
  function hexRay(a) {
    const wave=((a+Math.PI*24+SIDE/2)%SIDE+SIDE)%SIDE-SIDE/2;
    return .24+.76*APOTHEM/Math.cos(wave);
  }
  // Geometry is immutable for a given angular interval. Radius changes per
  // frame, so only scale these preprojected points at submission time.
  function projectArc(a,b) {
    const points=[], n=Math.max(1,Math.ceil(Math.abs(b-a)/.10)), dir=b>a?1:-1;
    function put(q) { const ray=hexRay(q); points.push(Math.cos(q)*ray,Math.sin(q)*ray); }
    put(a);
    for(let i=1;i<=n;i++){
      const prev=a+(b-a)*(i-1)/n,next=a+(b-a)*i/n;
      const j=dir>0?Math.floor((prev-SIDE/2)/SIDE)+1:Math.ceil((prev-SIDE/2)/SIDE)-1, corner=j*SIDE+SIDE/2;
      if(dir>0?corner<next && corner>prev:corner>next && corner<prev)put(corner);
      put(next);
    }
    return points;
  }
  const whole=projectArc(0,TAU);
  const surfaceHatch=Array.from({length:3},(_,i)=>[-.20+i*.126,1.10+i*.126]);
  const facets=[
    [[-.04,.24],[.24,-.05],[.02,.54]],
    [[-.04,.93],[.27,1.04],[.03,.64]],
    [[1.04,.10],[1.04,.57],[.88,.41],[.75,-.05]],
    [[1.04,.7],[1.04,1.02],[.68,1.02]]
  ];
  const grooves=Array.from({length:6},(_,i)=>projectArc(i*SIDE+.08,(i+1)*SIDE-.16));
  const iris=Array.from({length:6},(_,i)=>{
    const a=SIDE*(i+.5),b=a+SIDE;
    return {start:[Math.cos(a),Math.sin(a)],end:[Math.cos(b),Math.sin(b)],ray:hexRay(a)};
  });
  const marks=Array.from({length:36},(_,i)=>{
    const a=i*TAU/36;
    return {dir:[Math.cos(a),Math.sin(a)],ray:hexRay(a)};
  });
  function wallGeometry(ring) {
    const a=ring.angle+ring.gap*.5,b=ring.angle+TAU-ring.gap*.5;
    const end=Math.min(.18,(b-a)*.04);
    return {forward:projectArc(a,b),reverse:projectArc(b,a),
      glints:[projectArc(a+.035,a+end),projectArc(b-end,b-.035)],
      forecast:[projectArc(a,a+.39),projectArc(b-.39,b)],
      tips:[a,b].map(q=>({dir:[Math.cos(q),Math.sin(q)],ray:hexRay(q)}))};
  }
  function create(canvas,onInvalidate=()=>{}) {
    const c=canvas.getContext('2d',{alpha:false});
    if(!c) throw new Error('Canvas 2D unavailable');
    let W=1,H=1,dpr=1,R=1,cx=0,cy=0,viewportDirty=true;
    const mark=()=>{viewportDirty=true;onInvalidate();};
    const ro=typeof ResizeObserver==='function'?new ResizeObserver(mark):null;
    if(ro) ro.observe(canvas);
    if(root.addEventListener)root.addEventListener('resize',mark,{passive:true});
    function size() {
      const box=canvas.getBoundingClientRect();
      W=Math.max(1,box.width);H=Math.max(1,box.height);
      dpr=clamp(root.devicePixelRatio || 1,1,1.8);
      const pw=Math.max(1,Math.round(W*dpr)), ph=Math.max(1,Math.round(H*dpr));
      if(canvas.width!==pw || canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
      cx=W/2;cy=H/2;R=Math.min(W,H)*.151; viewportDirty=false;
    }
    const stars=Array.from({length:78},(_,i)=>{
      const h=(a)=>{const n=Math.sin(a*389.943+13.81)*7981.145;return n-Math.floor(n);};
      return [h(i*2),h(i*3+100),h(i+99)];
    });
    let grad=null,haze=null,clouds=[],vaporSky=null,vaporGrid=null,vaporSun=null,gradKey='';
    const geometry=new WeakMap();
    function draw(s) {
      if(viewportDirty)size();
      c.setTransform(dpr,0,0,dpr,0,0);
      const time=Math.max(0,+s.elapsed||0), angle=+s.angle||0;
      const score=scoreLooks[s.modeId], reduced=!!s.reducedMotion;
      const active=s.status==='playing'||s.status==='paused';
      const menu=s.status==='menu';
      const camera=reduced?0:(+s.camera||0);
      const beat=Number.isFinite(s.beat)?Math.max(0,s.beat):score?time*root.OrbitCatalog.courses[s.modeId].bpm/60:0;
      const [a0,a1,a2]=score?rhythm(beat,s.modeId,reduced):[0,0,0];
      const [ink,primary,secondary,ship]=score?scoreColor(beat,s.modeId,reduced):colorAt(time,s.modeId);
      const phaseBeat=Number.isFinite(s.beat)?((s.beat%1)+1)%1:0;
      const breath=s.reducedMotion?0:(1-smooth(0,.66,phaseBeat));
      const vapor=s.modeId==='vapor';
      const horizon=Math.min(H*.74,cy+R*1.42);
      const key=[ink,primary,secondary,W,H,vapor?'vapor':s.modeId==='undertow'?'clouds':'ink'].join('|');
      if(gradKey!==key || !grad){
        grad=c.createRadialGradient(cx,cy,0,cx,cy,Math.max(R*3.7,Math.hypot(W,H)*.52));
        grad.addColorStop(0,'rgb('+ink+')');grad.addColorStop(.58,'rgb('+ink+')');
        grad.addColorStop(1,'#060912');
        haze=c.createLinearGradient(0,H,W,0);
        haze.addColorStop(0,rgba(secondary,.15)); haze.addColorStop(.33,rgba(secondary,.045));
        haze.addColorStop(.63,rgba(primary,.008)); haze.addColorStop(1,rgba(primary,.14));
        if(s.modeId==='undertow'){
          // Gradients are in reusable unit coordinates. Slow position and opacity
          // changes use a transform; no animated full-canvas filter or blur.
          clouds=[primary,secondary].map(ink=>{
            const g=c.createRadialGradient(0,0,0,0,0,1);
            g.addColorStop(0,rgba(ink,.17));g.addColorStop(.52,rgba(ink,.055));
            g.addColorStop(1,rgba(ink,0));return g;
          });
        }
        if(vapor){
          // Mode-only gradients are cached until the palette changes by one byte or viewport resizes.
          vaporSky=c.createLinearGradient(0,0,0,H);
          vaporSky.addColorStop(0,'rgba(9,8,26,.42)');
          vaporSky.addColorStop(.24,'rgba(91,29,116,.05)');
          vaporSky.addColorStop(horizon/H,'rgba(214,79,148,.24)');
          vaporSky.addColorStop(Math.min(.96,horizon/H+.18),'rgba(95,57,132,.12)');
          vaporSky.addColorStop(1,'rgba(8,6,25,.72)');
          vaporGrid=c.createLinearGradient(0,horizon,0,H);
          vaporGrid.addColorStop(0,rgba(secondary,.20));
          vaporGrid.addColorStop(.25,rgba(primary,.18));
          vaporGrid.addColorStop(1,rgba(primary,.095));
          vaporSun=c.createLinearGradient(0,-1,0,1);
          vaporSun.addColorStop(0,'#ffecb7');
          vaporSun.addColorStop(.44,'#ffaec9');
          vaporSun.addColorStop(1,'#e66cbf');
        }
        gradKey=key;
      }
      // Cover the rounded backing surface exactly at fractional device scales.
      c.fillStyle=grad;c.fillRect(0,0,Math.max(W,Math.ceil(W*dpr)/dpr),Math.max(H,Math.ceil(H*dpr)/dpr));
      c.fillStyle=haze;c.fillRect(0,0,W,H);
      // Timbral companions below the playfield. Accents are local low-contrast
      // highlights; never apply brightness pulses to the scene or the walls.
      if(vapor){
        // Perspective floor is screen-space scenery, below the orbit and under all gameplay.
        c.fillStyle=vaporSky;c.fillRect(0,0,W,H);
        c.save();c.lineWidth=.85;c.globalAlpha=reduced?.88:.75+.19*a0;
        c.strokeStyle=vaporGrid;c.beginPath();
        const depth=H-horizon, reach=Math.max(W*1.44,depth*2.7), crest=.105;
        for(let j=-10;j<=10;j++){
          const dx=j*reach/10;
          c.moveTo(cx+dx*crest,horizon);c.lineTo(cx+dx,H);
        }
        for(const depth01 of horizonRows){
          const y=horizon+depth*depth01;
          c.moveTo(0,y);c.lineTo(W,y);
        }
        c.stroke();c.restore();
        c.beginPath();c.moveTo(0,horizon);c.lineTo(W,horizon);
        c.lineWidth=1;c.strokeStyle=rgba(secondary,.15+.04*a1);c.stroke();
      } else if(s.modeId==='undertow'){
        for(let i=0;i<2;i++){
          const x=W*(i?.84:.19)+(reduced?0:(i?1:-1)*W*.10*(a0-.5));
          const y=H*(i?.77:.26)+(reduced?0:H*.09*(a2-.5));
          c.save();c.translate(x,y);c.scale(W*(i?.77:.67),H*(i?.42:.43));c.rotate(i?.32:-.24);
          c.globalAlpha=reduced?.42:.35+.40*(i?a1:a0);
          c.fillStyle=clouds[i];c.fillRect(-1,-1,2,2);c.restore();
        }
      } else if(s.modeId==='breakline'){
        c.save();c.lineWidth=1;
        for(let i=0;i<surfaceHatch.length;i++){
          const [a,b]=surfaceHatch[i], alt=i===1, x=alt?b:a;
          c.strokeStyle=rgba(alt?secondary:primary,.07+.08*(i===0?a0:alt?a1:a2));
          c.beginPath();c.moveTo(x*W,0);c.lineTo(x*W+(alt?-1:1)*W*.48,H);c.stroke();
        }
        c.restore();
      } else if(s.modeId==='prism'){
        // Broad facets stay in the peripheral frame, beyond the brightest rails.
        for(let i=0;i<facets.length;i++){
          const points=facets[i];c.beginPath();c.moveTo(points[0][0]*W,points[0][1]*H);
          for(let j=1;j<points.length;j++)c.lineTo(points[j][0]*W,points[j][1]*H);
          c.closePath();c.fillStyle=rgba(i%2?secondary:primary,.026+.041*(i===0?a0:i===2?a1:a2));c.fill();
        }
      }
      // Fixed star plate. Sub-pixel static dither, not moving particle noise around the gap.
      c.fillStyle=rgba(primary,.24);
      for(const [x,y,z] of stars){if(z<.42)continue;const d=z>.86?1.4:.8;c.fillRect(x*W,y*H,d,d);}
      const rush=s.modeId==='overdrive'||s.modeId==='singularity';
      c.save();c.translate(cx,cy);c.rotate(camera);
      if(rush && !s.reducedMotion && s.status==='playing'){
        const scale=1+breath*(s.modeId==='singularity'?.043:.029);
        c.scale(scale,scale);
      }
      function arc(radius,points,move){
        const scale=radius*R,x=points[0]*scale,y=points[1]*scale;
        if(move)c.moveTo(x,y);else c.lineTo(x,y);
        for(let i=2;i<points.length;i+=2)c.lineTo(points[i]*scale,points[i+1]*scale);
      }
      function line(radius,points,color,width){
        c.beginPath();arc(radius,points,true);c.strokeStyle=color;c.lineWidth=width;c.stroke();
      }
      function dotAt(radius,dir,ray,len,w,color) {
        const d=radius*R*ray,[x,y]=dir;
        c.beginPath();c.moveTo(d*x,d*y);c.lineTo((d+len)*x,(d+len)*y);
        c.lineWidth=w;c.strokeStyle=color;c.stroke();
      }
      // Stationary instrument grid; low contrast keeps openings legible regardless of skin.
      const outerD=Math.hypot(W,H);
      // A low-contrast off-axis silk-screen iris, never mistaken for a wall.
      for(let i=0;i<iris.length;i++){
        const {start,end,ray}=iris[i];
        if(i%2===0){c.beginPath();c.moveTo(0,0);c.lineTo(outerD*start[0],outerD*start[1]);
          c.lineTo(outerD*end[0],outerD*end[1]);c.closePath();c.fillStyle=rgba(primary,.022);c.fill();}
        dotAt(.52,start,ray,outerD,.7,rgba(primary,.11));
      }
      for(const radius of [1.73,2.48,3.38,4.52])line(radius,whole,rgba(secondary,.089),.8);
      line(1,whole,rgba(primary,.39),1.1);
      for(let i=0;i<marks.length;i++){
        const {dir,ray}=marks[i];
        dotAt(1.035,dir,ray,i%3===0?3.5:1.6,.9,rgba(primary,i%3===0?.37:.16));
      }
      const rings=s.rings||[],maxR=(Math.hypot(W,H)/2+R*.8)/(R*APOTHEM);
      const nextIdx=menu?-1:rings.findIndex(ring=>dangerEnd(ring)>=time);
      // Retain only the original rush-mode lens. Standard walls keep native
      // visual size and approach rate, and every mode is exact at contact.
      const distance=radius=>rush&&radius>1.55?1.55+2.55*(-Math.expm1(-(radius-1.55)/2.55)):radius;
      if(active && nextIdx>=0){
        const gate=rings[nextIdx], until=gate.time-time;
        const inner=distance(1+until*gate.speed-gate.thickness*.5);
        // Faint dashed endcaps indicate an off-screen opening, never its
        // physical radius. Disappear as the visible gate tips take over.
        const alpha=.49*smooth(2.69,3.22,inner)*(1-smooth(3.68,4.55,until));
        if(alpha>.025){
          let shape=geometry.get(gate);
          if(!shape){shape=wallGeometry(gate);geometry.set(gate,shape);}
          c.save();c.lineCap='round';c.setLineDash([Math.max(3,R*.058),Math.max(3,R*.071)]);
          for(const points of shape.forecast)line(2.89,points,rgba(primary,alpha),Math.max(1.05,R*.025));
          c.restore();
          for(const {dir,ray} of shape.tips)dotAt(2.89,dir,ray,Math.max(2.7,R*.055),
            Math.max(1.2,R*.026),rgba(primary,alpha));
        }
      }
      // Draw far to near (the generator is ordered by encounter time).
      for(let i=rings.length-1;i>=0;i--){
        const ring=rings[i], until=ring.time-time, mid=1+until*ring.speed;
        if(!Number.isFinite(mid)||mid<=0)continue;
        const half=ring.thickness*.5, end=menu?Infinity:dangerEnd(ring);
        if(distance(mid)>maxR)continue;
        const inner=distance(Math.max(.006,mid-half)),outer=distance(mid+half);
        const focus=i===nextIdx
          ?(i===0?1:smooth(dangerEnd(rings[i-1]),dangerEnd(rings[i-1])+.18,time))
          :time>end&&time-end<.18?1-smooth(0,.18,time-end):0;
        const post=time>end?1-.83*smooth(0,.23,time-end):1;
        const fade=smooth(.08,.51,mid)*post*(1-smooth(menu?(rush?1.9:1.7):2.56,menu?(rush?2.75:2.5):3.95,until));
        if(fade<=.002)continue;
        const near=1-smooth(.25,1.75,until);
        const strength=fade*(menu?.41+.48*near:.35+.27*near+.27*focus);
        let shape=geometry.get(ring);
        if(!shape){shape=wallGeometry(ring);geometry.set(ring,shape);}
        c.beginPath();arc(outer,shape.forward,true);arc(inner,shape.reverse,false);c.closePath();
        const film=c.createLinearGradient(-outer*R,-outer*R,outer*R,outer*R);
        film.addColorStop(0,rgba(primary,strength*.81));film.addColorStop(.58,rgba(secondary,strength*.77));
        film.addColorStop(1,rgba(primary,strength*.43));c.fillStyle=film;c.fill();
        line(inner,shape.forward,rgba(primary,strength),Math.max(1,R*(.019+.004*focus)));
        line(outer,shape.forward,rgba(secondary,strength*.85),1.05);
        // Foil glints close to the two rim terminals, confined to the solid band.
        for(const glow of shape.glints)line(inner+half*.27,glow,rgba('255,246,211',strength*.78),1.05);
        // Flat, brighter terminal bars make it unambiguous which segment is the opening.
        for(const {dir,ray} of shape.tips){
          dotAt(inner,dir,ray,(outer-inner)*R*ray,Math.max(1.4,R*.036),
            rgba(primary,fade*(menu?.95:.63+.32*focus)));
          if(focus>.02&&!menu)dotAt(inner,dir,ray,Math.min((outer-inner)*R*ray,R*.15),
            Math.max(1.4,R*.022),rgba('249,255,230',fade*focus*.88));
        }
      }
      // Central record spindle, cut-outs and asymmetric logo form a stable fixation point.
      c.beginPath();arc(.53,whole,true);c.closePath();c.fillStyle='rgb('+ink+')';c.fill();
      line(.53,whole,rgba(primary,.39),1.1);
      if(s.modeId==='undertow'){
        for(let i=0;i<grooves.length;i++){
          const swell=i%2?a0:a1;
          line(.41+.018*swell,grooves[i],rgba(i%2?primary:secondary,.43+.15*swell),1.2);
        }
      } else if(s.modeId==='breakline'){
        for(let i=0;i<grooves.length;i++){
          const accent=i%3===0?a0:i%3===1?a1:a2;
          line(.42,grooves[i],rgba(i%2?secondary:primary,.39+.26*accent),1.2+.22*accent);
        }
      } else if(s.modeId==='prism'){
        for(let i=0;i<grooves.length;i++){
          // At eighth-note offsets 0, 3 and 6, this accents three segment pairs: 3+3+2.
          const accent=i<2?a0:i<4?a1:a2;
          line(.42,grooves[i],rgba(i%2?secondary:primary,.40+.27*accent),1.22+.24*accent);
        }
      } else {
        const groove=.42+(s.reducedMotion?0:.012*breath);
        for(const points of grooves)line(groove,points,rgba(secondary,.62),1.2);
      }
      if(vapor){
        // A striped sunset replaces the spindle monogram; it stays upright independent of the arena.
        c.save();c.rotate(-camera);
        const emblem=Math.max(1,R*.306);
        c.translate(0,-R*.016);c.scale(emblem,emblem);
        c.beginPath();c.arc(0,0,1,0,TAU);c.clip();c.fillStyle=vaporSun;
        c.globalAlpha=reduced?.85:.78+.12*a0;
        for(const [top,bottom] of sunsetSlices)c.fillRect(-1,top,2,bottom-top);
        c.restore();
      } else {
        c.save();c.rotate(-camera-.24);
        c.strokeStyle=rgba(primary,.87);c.lineWidth=Math.max(1.1,R*.024);c.lineJoin='round';
        c.beginPath();c.moveTo(-.19*R,.1*R);c.lineTo(-.085*R,-.105*R);c.lineTo(.015*R,.098*R);
        c.lineTo(.119*R,-.106*R);c.moveTo(.132*R,.094*R);c.lineTo(.195*R,-.036*R);c.stroke();c.restore();
      }
      // A tiny rail tick introduces the first gap, then leaves the playfield.
      if(active && nextIdx>=0 && time<1.6){
        const gate=rings[nextIdx], a=gate.angle, ray=hexRay(a), dir=[Math.cos(a),Math.sin(a)];
        const alpha=1-smooth(.84,1.60,time);
        dotAt(.84,dir,ray,Math.max(2.8,R*.057),2.65,rgba('12,21,28',alpha));
        dotAt(.84,dir,ray,Math.max(2.8,R*.057),1.25,rgba('247,255,225',alpha*.88));
      }
      // Player: bright hull spans the same radial and angular sizes as its contact envelope.
      const playerRay=hexRay(angle), orbit=(Number.isFinite(s.playerRadius)?s.playerRadius:1)*R*playerRay;
      c.save();c.rotate(angle);c.translate(orbit,0);
      const phy=root.OrbitEngine || {}, length=(phy.radialRadius||.067)*R*playerRay;
      const width=(phy.angularRadius||.074)*orbit;
      const aura=c.createRadialGradient(0,0,0,0,0,width*3.1);
      aura.addColorStop(0,rgba(ship,.36));aura.addColorStop(1,rgba(ship,0));
      c.fillStyle=aura;c.fillRect(-width*3.1,-width*3.1,width*6.2,width*6.2);
      c.beginPath();c.moveTo(length,0);c.lineTo(-length,-width);c.lineTo(-length*.47,0);c.lineTo(-length,width);
      c.closePath();c.strokeStyle='#171822';c.lineWidth=2.2;c.stroke();c.fillStyle='rgb('+ship+')';c.fill();
      c.beginPath();c.arc(length*.10,0,Math.max(.7,width*.21),0,TAU);c.fillStyle='#fffbec';c.fill();
      c.restore();c.restore();
    }
    return {draw,resize:mark,destroy(){ro?.disconnect();if(root.removeEventListener)root.removeEventListener('resize',mark);}};
  }
  root.OrbitRender={create};
})(typeof globalThis!=='undefined'?globalThis:window);
