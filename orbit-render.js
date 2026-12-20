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
  const offset = {pulse:0,rift:1,collapse:3,daily:2,minute:4};
  function colorAt(t, mode) {
    const pos = t / 15 + (offset[mode] || 0), i = Math.floor(pos);
    const mix = smooth(.64, 1, pos-i), a=palettes[(i%5+5)%5], b=palettes[((i+1)%5+5)%5];
    return a.map((c,k)=>c.map((v,j)=>Math.round(v+(b[k][j]-v)*mix)).join(','));
  }
  const rgba=(c,a)=>'rgba('+c+','+a+')';
  // A softened hexagon with exact radial-ray intersection; no sprites or layers jump at vertices.
  function hexRay(a) {
    const wave=((a+Math.PI*24+SIDE/2)%SIDE+SIDE)%SIDE-SIDE/2;
    return .24+.76*APOTHEM/Math.cos(wave);
  }
  function create(canvas) {
    const c=canvas.getContext('2d',{alpha:false});
    if(!c) throw new Error('Canvas 2D unavailable');
    let W=1,H=1,dpr=1,R=1,cx=0,cy=0,viewportDirty=true;
    const mark=()=>{viewportDirty=true;};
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
    let grad=null,haze=null,gradKey='';
    function draw(s) {
      if(viewportDirty)size();
      c.setTransform(dpr,0,0,dpr,0,0);
      const time=Math.max(0,+s.elapsed||0), camera=+s.camera||0, angle=+s.angle||0;
      const [ink,primary,secondary,ship]=colorAt(time,s.modeId);
      const phaseBeat=Number.isFinite(s.beat)?((s.beat%1)+1)%1:0;
      const breath=s.reducedMotion?0:(1-smooth(0,.66,phaseBeat));
      const key=[ink,primary,W,H].join('|');
      if(gradKey!==key || !grad){
        grad=c.createRadialGradient(cx,cy,0,cx,cy,Math.max(R*3.7,Math.hypot(W,H)*.52));
        grad.addColorStop(0,'rgb('+ink+')');grad.addColorStop(.58,'rgb('+ink+')');
        grad.addColorStop(1,'#060912');
        haze=c.createLinearGradient(0,H,W,0);
        haze.addColorStop(0,rgba(secondary,.15)); haze.addColorStop(.33,rgba(secondary,.045));
        haze.addColorStop(.63,rgba(primary,.008)); haze.addColorStop(1,rgba(primary,.14));
        gradKey=key;
      }
      c.fillStyle=grad;c.fillRect(0,0,W,H); c.fillStyle=haze;c.fillRect(0,0,W,H);
      // Fixed star plate. Sub-pixel static dither, not moving particle noise around the gap.
      c.fillStyle=rgba(primary,.24);
      for(const [x,y,z] of stars){if(z<.42)continue;const d=z>.86?1.4:.8;c.fillRect(x*W,y*H,d,d);}
      c.save();c.translate(cx,cy);c.rotate(camera);
      // Append a warped orbit segment. Explicit samples at every hex vertex keep large edges planar.
      function arc(radius,a,b,move){
        const n=Math.max(1,Math.ceil(Math.abs(b-a)/.10)), dir=b>a?1:-1;
        const put=(q,first)=>{const r=radius*hexRay(q)*R; const x=Math.cos(q)*r,y=Math.sin(q)*r;
          if(first)c.moveTo(x,y);else c.lineTo(x,y);};
        put(a,move);
        for(let i=1;i<=n;i++){
          const prev=a+(b-a)*(i-1)/n, next=a+(b-a)*i/n;
          const j=dir>0?Math.floor((prev-SIDE/2)/SIDE)+1:Math.ceil((prev-SIDE/2)/SIDE)-1;
          const corner=j*SIDE+SIDE/2;
          if(dir>0?corner<next && corner>prev:corner>next && corner<prev)put(corner,false);
          put(next,false);
        }
      }
      function line(radius,a,b,color,width){c.beginPath();arc(radius,a,b,true);c.strokeStyle=color;c.lineWidth=width;c.stroke();}
      function dotAt(radius,a,len,w,color) {
        const d=radius*R*hexRay(a), x=Math.cos(a),y=Math.sin(a);
        c.beginPath();c.moveTo(d*x,d*y);c.lineTo((d+len)*x,(d+len)*y);
        c.lineWidth=w;c.strokeStyle=color;c.stroke();
      }
      // Stationary instrument grid; low contrast keeps openings legible regardless of skin.
      const outerD=Math.hypot(W,H);
      // A low-contrast off-axis silk-screen iris, never mistaken for a wall.
      for(let i=0;i<6;i++){const a=SIDE*(i+.5),b=a+SIDE;
        if(i%2===0){c.beginPath();c.moveTo(0,0);c.lineTo(outerD*Math.cos(a),outerD*Math.sin(a));
          c.lineTo(outerD*Math.cos(b),outerD*Math.sin(b));c.closePath();c.fillStyle=rgba(primary,.022);c.fill();}
        dotAt(.52,a,outerD,.7,rgba(primary,.11));}
      for(const radius of [1.73,2.48,3.38,4.52])line(radius,0,TAU,rgba(secondary,.089),.8);
      line(1,0,TAU,rgba(primary,.39),1.1);
      for(let i=0;i<36;i++)dotAt(1.035,i*TAU/36,i%3===0?3.5:1.6,.9,rgba(primary,i%3===0?.37:.16));
      const rings=s.rings||[],maxR=(Math.hypot(W,H)/2+R*.8)/(R*APOTHEM);
      // Draw far to near (the generator is ordered by encounter time).
      for(let i=rings.length-1;i>=0;i--){
        const ring=rings[i],until=ring.time-time,mid=1+until*ring.speed;
        if(!Number.isFinite(mid)||mid<=0||mid>maxR)continue;
        const half=ring.thickness*.5,inner=Math.max(.006,mid-half),outer=mid+half;
        const fade=smooth(.08,.51,mid)*(1-smooth(1.7,2.5,until));
        if(fade<=.002)continue;
        const near=1-smooth(.25,1.75,until), strength=fade*(.41+.48*near);
        const a=ring.angle+ring.gap*.5,b=ring.angle+TAU-ring.gap*.5;
        c.beginPath();arc(outer,a,b,true);arc(inner,b,a,false);c.closePath();
        const film=c.createLinearGradient(-outer*R,-outer*R,outer*R,outer*R);
        film.addColorStop(0,rgba(primary,strength*.81));film.addColorStop(.58,rgba(secondary,strength*.77));
        film.addColorStop(1,rgba(primary,strength*.43));c.fillStyle=film;c.fill();
        line(inner,a,b,rgba(primary,strength),Math.max(1,R*.019));
        line(outer,a,b,rgba(secondary,strength*.85),1.05);
        // Foil glints close to the two rim terminals, confined to the solid band.
        const endDetail=Math.min(.18,(b-a)*.04);
        line(inner+half*.27,a+.035,a+endDetail,rgba('255,246,211',strength*.78),1.05);
        line(inner+half*.27,b-endDetail,b-.035,rgba('255,246,211',strength*.78),1.05);
        // Flat, brighter terminal bars make it unambiguous which segment is the opening.
        for(const tip of [a,b])dotAt(inner,tip,(outer-inner)*R*hexRay(tip),Math.max(1.4,R*.036),rgba(primary,fade*.95));
      }
      // Central record spindle, cut-outs and asymmetric logo form a stable fixation point.
      c.beginPath();arc(.53,0,TAU,true);c.closePath();c.fillStyle='rgb('+ink+')';c.fill();
      line(.53,0,TAU,rgba(primary,.39),1.1);
      const groove=.42+(s.reducedMotion?0:.012*breath);
      for(let i=0;i<6;i++)line(groove,i*SIDE+.08,(i+1)*SIDE-.16,rgba(secondary,.62),1.2);
      c.save();c.rotate(-camera-.24);
      c.strokeStyle=rgba(primary,.87);c.lineWidth=Math.max(1.1,R*.024);c.lineJoin='round';
      c.beginPath();c.moveTo(-.19*R,.1*R);c.lineTo(-.085*R,-.105*R);c.lineTo(.015*R,.098*R);
      c.lineTo(.119*R,-.106*R);c.moveTo(.132*R,.094*R);c.lineTo(.195*R,-.036*R);c.stroke();c.restore();
      // Player: bright hull spans the same radial and angular sizes as its contact envelope.
      const orbit=(Number.isFinite(s.playerRadius)?s.playerRadius:1)*R*hexRay(angle);
      c.save();c.rotate(angle);c.translate(orbit,0);
      const phy=root.OrbitEngine || {}, length=(phy.radialRadius||.067)*R*hexRay(angle);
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
