// Dev-only browser acceptance test. npm i --no-save playwright && npx playwright install chromium
// node orbit-browser.test.cjs path/to/game [optional-screenshot-directory]
// CHROMIUM_EXECUTABLE=/path/to/chromium is supported. Game does not load test dependencies.
const {chromium}=require('playwright'), assert=require('node:assert/strict');
const fs=require('node:fs/promises'), path=require('node:path'), http=require('node:http');
const catalog=require('./orbit-catalog.js');
const nextBuild=catalog.build.split('.').map((part,i)=>i===1?String(Number(part)+1):part).join('.');
const builtStatus=(text,state)=>assert.ok(text.includes('Сборка '+catalog.build+' · '+state),text);

(async()=>{
 const root=path.resolve(process.argv[2]||'.'), out=process.argv[3], failures=[];
 if(out) await fs.mkdir(out,{recursive:true});
 const server=http.createServer(async(req,res)=>{
   try {const route=new URL(req.url,'http://localhost').pathname; const file=path.resolve(root,'.'+ (route==='/'?'/index.html':decodeURIComponent(route)));
    if(!file.startsWith(root+path.sep))throw 0;
    const type={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'}[path.extname(file)]||'application/octet-stream';
    const b=await fs.readFile(file); res.writeHead(200,{'Content-Type':type});res.end(b);
   }catch{res.writeHead(404);res.end()}
 });
 let browser;try {
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
 const url='http://127.0.0.1:'+server.address().port+'/';
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--disable-dev-shm-usage']});
 console.log('Browser:',browser.version());
 for(const dev of [{name:'desktop',w:1280,h:800,touch:false},{name:'portrait',w:414,h:896,touch:true},{name:'compact-landscape',w:812,h:375,touch:true}]){
 const c=await browser.newContext({viewport:{width:dev.w,height:dev.h},hasTouch:dev.touch,isMobile:dev.touch, deviceScaleFactor:1});
 try {const p=await c.newPage();p.setDefaultTimeout(4000);
 await p.addInitScript(()=>{
   const raf=window.requestAnimationFrame.bind(window);
   window.orbitFrames=0;
   window.requestAnimationFrame=callback=>raf(now=>{window.orbitFrames++;callback(now);});
 });
 const frames=()=>p.evaluate(()=>window.orbitFrames);
 const assertIdle=async ()=>{
   await p.waitForTimeout(100);
   const count=await frames();
   assert(count>0,'initial canvas frame');
   await p.waitForTimeout(160);
   assert.equal(await frames(),count,'static state must not repaint');
 };
 const errors=[];p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 p.on('response',r=>{if(r.status()>=400)errors.push('HTTP '+r.status()+' '+r.url())});
 const state=async()=> p.getAttribute('body','data-state');
 const t=async()=>parseFloat(await p.innerText('#elapsed'));
 await p.goto(url);assert.equal(await state(),'menu');
 builtStatus(await p.innerText('#buildStatus'),'Ещё не запускал');await assertIdle();
 const beforeResize=await frames();
 await p.setViewportSize({width:dev.w-4,height:dev.h});
 await p.waitForFunction(count=>window.orbitFrames>count,beforeResize);
 await p.setViewportSize({width:dev.w,height:dev.h});
 await assertIdle();
 const menuRect=await p.evaluate(()=>{const s=document.querySelector('#start').getBoundingClientRect();return [document.documentElement.scrollWidth,innerWidth,s.width,s.height,s.top,s.bottom,innerHeight]});
 assert(menuRect[0]<=menuRect[1]+1,'no horizontal overflow '+menuRect);
 const modes=p.locator('[data-mode]');assert.equal(await modes.count(),Object.keys(catalog.courses).length);
 for(const {id:group,ids} of catalog.collections){
  await p.locator('[data-collection="'+group+'"]').click();
  for(const id of ids){const b=p.locator('[data-mode="'+id+'"]');await b.click();
   assert.equal(await b.getAttribute('aria-pressed'),'true');
   assert.equal(await p.innerText('#trackTitle'),catalog.courses[id].track);
  }
 }
 await p.locator('[data-collection="arcade"]').click();
 await p.locator('[data-mode="collapse"]').click();
 const preview=p.locator('#previewTrack');
 await preview.click();assert.equal(await preview.getAttribute('aria-pressed'),'true');
 builtStatus(await p.innerText('#buildStatus'),'Ещё не запускал');
 await preview.click();assert.equal(await preview.getAttribute('aria-pressed'),'false');
 if(out)await p.screenshot({path:path.join(out,'menu-'+dev.name+'.png')});
 const mute=p.locator('#sound'), initial=await mute.getAttribute('aria-pressed');await mute.click();assert.notEqual(await mute.getAttribute('aria-pressed'),initial);await mute.click();assert.equal(await mute.getAttribute('aria-pressed'),initial);
 await p.locator('#start').click();await p.waitForFunction(()=>document.body.dataset.state==='playing'&&parseFloat(document.querySelector('#elapsed').textContent)>0.1);
 if(dev.touch){const s=await c.newCDPSession(p), pad=p.locator('[data-turn="1"]'), box=await pad.boundingBox(); assert(box&&box.width>0,'right touch target');
  await s.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2}]});
  await p.waitForFunction(()=>document.querySelector('[data-turn="1"]').classList.contains('is-held'));
  await s.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await p.waitForFunction(()=>!document.querySelector('[data-turn="1"]').classList.contains('is-held'));await s.detach();
 }else {await p.keyboard.down('ArrowLeft');await p.waitForFunction(()=>document.querySelector('[data-turn="-1"]').classList.contains('is-held'));await p.keyboard.up('ArrowLeft');await p.waitForFunction(()=>!document.querySelector('[data-turn="-1"]').classList.contains('is-held'));}
 await p.locator('#pause').click();assert.equal(await state(),'paused');const frozen=await t();await assertIdle();assert.equal(await t(),frozen);
 if(out)await p.screenshot({path:path.join(out,'paused-'+dev.name+'.png')});
 await p.locator('#start').click();await p.waitForFunction(v=>document.body.dataset.state==='playing'&&parseFloat(document.querySelector('#elapsed').textContent)>v+.06,frozen);
 if(!dev.touch){await p.keyboard.press('Escape');assert.equal(await state(),'paused');await p.locator('#start').click();
 // An unattended run must complete as a loss; the HUD record survives refresh.
 await p.waitForFunction(()=>document.body.dataset.state==='over',null,{timeout:35000});
 const best=Number(await p.innerText('#best'));assert(best>0);
 await p.locator('#restart').click();assert.equal(await state(),'playing');
 await p.reload();assert.equal(await state(),'menu');builtStatus(await p.innerText('#buildStatus'),'Уже играл на этой версии');assert.equal(Number(await p.innerText('#best')),best);assert.equal(await p.locator('[data-mode="collapse"]').getAttribute('aria-pressed'),'true');
 await p.route('**/orbit-version.json', route=>route.fulfill({json:{build:nextBuild}}));
 await p.reload();
 await p.waitForFunction(()=>!document.querySelector('#buildUpdate').hidden);
 assert.equal(new URL(await p.getAttribute('#buildUpdate','href')).searchParams.get('v'),nextBuild);
 await p.goto(url+'?mode=vapor');
 assert.equal(await p.locator('[data-mode="vapor"]').getAttribute('aria-pressed'),'true');
 assert.equal(await p.innerText('#trackTitle'),'Sunset Mall');
 assert.equal(await state(),'menu');
 }
 assert.deepEqual(errors,[]);console.log('PASS',dev.name,'layout, idle redraw only on resize, all catalog modes, menu preview, mute, real steering press/release, pause/freeze/resume'+(!dev.touch?', loss/retry + record persisted':''));
 }catch(e){failures.push(dev.name+': '+e.message);console.error('FAIL',dev.name,e.message)}finally{await c.close()}
 }
 assert.deepEqual(failures,[]);
 }finally{if(browser)await browser.close(); await new Promise(ok=>server.close(ok))}
})().catch(e=>{console.error(e.message);process.exitCode=1});
