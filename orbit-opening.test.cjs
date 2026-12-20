// Dev-only: drive actual browser frames through the first gate on every endless course.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const {courses}=require('./orbit-catalog.js');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined});
  try {
    const page=await browser.newPage({viewport:{width:414,height:896},isMobile:true,hasTouch:true});
    const errors=[];
    page.on('pageerror',error=>errors.push(String(error)));
    await page.addInitScript(()=>{
      let pending=[];
      window.requestAnimationFrame=callback=>pending.push(callback);
      window.driveFrame=time=>{
        const batch=pending;pending=[];
        for(const callback of batch)callback(time);
      };
      // The collision and controller are real; sample paint to avoid queuing
      // hundreds of full-canvas frames faster than the virtual clock.
      Object.defineProperty(window,'OrbitRender',{configurable:true,set(renderer){
        const create=renderer.create;
        renderer.create=(...args)=>{
          const r=create(...args), draw=r.draw;
          r.draw=state=>{ if(Math.round(state.elapsed*60)%30===0)draw(state); };
          return r;
        };
        Object.defineProperty(window,'OrbitRender',{value:renderer});
      }});
    });
    for(const [id,p] of Object.entries(courses)){
      if(Number.isFinite(p.goal))continue;
      const url=pathToFileURL(path.resolve(process.argv[2]||'.','index.html'));
      url.searchParams.set('mode',id);
      await page.goto(url.href);
      const outcome=await page.evaluate(id=>{
        if(document.querySelector('#sound').getAttribute('aria-pressed')==='true')document.querySelector('#sound').click();
        document.querySelector('#start').click();
        const gate=window.OrbitEngine.create(id,42).next();
        const clearedAt=gate.time+window.OrbitEngine.halfWindow(gate)+.12;
        for(let i=0;i<Math.ceil(clearedAt*60)+2;i++)window.driveFrame(1000+i*1000/60);
        return {state:document.body.dataset.state,score:Number(document.querySelector('#elapsed').textContent),hint:!document.querySelector('#runHint').hidden,clearedAt};
      },id);
      assert.equal(outcome.state,'playing',id+' failed before the first gate cleared');
      assert.ok(outcome.score>=outcome.clearedAt-.02,id+' did not advance beyond the first gate');
      assert.ok(outcome.hint,id+' lost its opening hint');
      console.log(id,outcome.score.toFixed(2));
    }
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
