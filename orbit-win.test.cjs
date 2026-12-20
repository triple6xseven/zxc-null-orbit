// End-to-end finite challenges in the shipped app, using deterministic virtual raf and keyboard DOM input.
// Requires Playwright for Node. Optional CHROMIUM_EXECUTABLE for a preinstalled Chromium.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined});
try{for(const id of ['daily','minute']){
 const p=await b.newPage({viewport:{width:414,height:896},deviceScaleFactor:1});
 try{
 const errors=[];p.on('pageerror',e=>errors.push(String(e)));
 await p.addInitScript(()=>{Math.random=()=>.375;const q=[];window.requestAnimationFrame=fn=>q.push(fn);window.driveRaf=t=>{const batch=q.splice(0);for(const cb of batch)cb(t)};});
 await p.goto(pathToFileURL(path.resolve(process.argv[2]||'.','index.html')).href);
 const outcome=await p.evaluate(id=>{
 const click=s=>document.querySelector(s).click();click('[data-mode="'+id+'"]');
 if(document.querySelector('#sound').getAttribute('aria-pressed')==='true')click('#sound');click('#start');
 const E=window.OrbitEngine,g=E.create(id,id==='daily'?Number(new Date().toISOString().slice(0,10).replaceAll('-','')):Math.floor(.375*2**32));
 let ring=g.next(),angle=ring.angle,held=0,count=0,commands=0,rad=0; const dt=1/60;
 const key=(dir,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{bubbles:true,code:dir<0?'ArrowLeft':'ArrowRight'}));
 let first=1000; window.driveRaf(first);
 for(let i=0;i<3700&&document.body.dataset.state==='playing';i++){
  const t=i*dt;
  while(t>ring.time+(.5*ring.thickness+E.radialRadius)/ring.speed+.03){ring=g.next();count++}
  const error=Math.atan2(Math.sin(ring.angle-angle),Math.cos(ring.angle-angle));
  const move=Math.abs(error)>.05?Math.sign(error):0;
  if(move!==held){if(held)key(held,false);if(move)key(move,true);held=move;commands++}
  window.driveRaf(first+(i+1)*dt*1000);angle+=held*dt*E.turnSpeed;rad+=Math.abs(held*dt*E.turnSpeed);
 }
 return {id,state:document.body.dataset.state,score:document.querySelector('#elapsed').textContent,wavesPassed:count,commands,rotation:rad};
 },id);
 assert.deepEqual(errors,[]); console.log(JSON.stringify(outcome));assert.equal(outcome.state,'won');assert.equal(Number(outcome.score),id==='daily'?45:60);
 }finally{await p.close()}
}}finally{await b.close()}})().catch(e=>{console.error(e.message);process.exitCode=1});
