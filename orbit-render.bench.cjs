const {readFileSync,existsSync}=require('node:fs');const path=require('node:path');
const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined});
 try{
  const args=process.argv.slice(2);
  if(!args.length)throw Error('Provide baseline and/or candidate directories');
  const results=[];
  for(const [w,h,dpr] of [[414,896,2],[1280,800,1]]){
   for(let repeat=0;repeat<3;repeat++){
    for(const dir of repeat%2?[...args].reverse():args){
     const page=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:dpr});
     await page.setContent('<canvas style="width:'+w+'px;height:'+h+'px"></canvas>');
     for(const f of ['orbit-catalog.js','orbit-engine.js','orbit-render.js']){
       if(f==='orbit-catalog.js' && !existsSync(path.join(dir,f)))continue; // Compat with pre-catalog baselines.
       await page.addScriptTag({content:readFileSync(path.join(dir,f),'utf8')});
     }
     const data=await page.evaluate(()=>{
      const canvas=document.querySelector('canvas'), ctx=canvas.getContext('2d',{alpha:false});
      const draw=OrbitRender.create(canvas).draw, g=OrbitEngine.create('collapse',42);
      const rings=Array.from({length:350},()=>g.next()),frames=360;
      const quant=(a,p)=>[...a].sort((a,b)=>a-b)[Math.floor((a.length-1)*p)];
      let trig=0, lines=0; const sin=Math.sin,cos=Math.cos, line=ctx.lineTo.bind(ctx);
      Math.sin=(x)=>{trig++;return sin(x)};Math.cos=(x)=>{trig++;return cos(x)};
      ctx.lineTo=(...args)=>{lines++;return line(...args)};
      const states=Array.from({length:frames},(_,i)=>{
       const elapsed=38+i/30;
       return {elapsed,rings:rings.filter(r=>r.time>=elapsed-1.6&&r.time<=elapsed+9),angle:i/38,
        camera:OrbitEngine.camera('collapse',elapsed),playerRadius:1,beat:elapsed*184/60,modeId:'collapse',status:'playing',reducedMotion:false};
      });
      for(let i=0;i<60;i++)draw(states[i]);
      trig=lines=0;
      const timing=states.map(s=>{const t=performance.now();draw(s);return performance.now()-t});
      return {p50:quant(timing,.5),p95:quant(timing,.95),trig,lines,frames};
     });
     results.push({dir,view:w+'x'+h,dpr,repeat,...data});await page.close();
    }
   }
  }
  console.log(JSON.stringify(results,null,2));
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
