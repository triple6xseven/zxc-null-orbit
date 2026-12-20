const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');
const catalog=require('./orbit-catalog.js');
(async()=>{
  const base=path.resolve(process.argv[2]||'.');
  const server=http.createServer(async(req,res)=>{
    try{
      const url=new URL(req.url,'http://127.0.0.1');
      const file=path.resolve(base,'.'+(url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname)));
      if(!file.startsWith(base+path.sep))throw Error('outside test root');
      const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.m4a':'audio/mp4','.json':'application/json','.png':'image/png','.svg':'image/svg+xml'};
      res.setHeader('content-type',mime[path.extname(file)]||'application/octet-stream');
      res.end(await fs.readFile(file));
    }catch{res.writeHead(404);res.end();}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined});
    for(const [id,asset] of Object.entries(catalog.masters)){
      const page=await browser.newPage({viewport:{width:414,height:896},isMobile:true,hasTouch:true});
      const requests=[],errors=[];
      page.on('request',req=>{if(new URL(req.url()).pathname.endsWith('.m4a'))requests.push(new URL(req.url()).pathname);});
      page.on('pageerror',error=>errors.push(String(error)));
      await page.addInitScript(()=>{
        const original=AudioBufferSourceNode.prototype.start;
        window.masterStarts=[];window.masterEnds=0;
        AudioBufferSourceNode.prototype.start=function(...args){
          if(this.loop){
            window.masterStarts.push({seconds:this.buffer.duration,loopEnd:this.loopEnd,offset:args[1],channels:this.buffer.numberOfChannels});
            this.addEventListener('ended',()=>window.masterEnds++);
          }
          return original.apply(this,args);
        };
      });
      await page.goto('http://127.0.0.1:'+server.address().port+'/?mode='+id);
      assert.deepEqual(requests,[],'no masters are loaded on menu entry');
      await page.locator('#previewTrack').click();
      await page.waitForFunction(()=>window.masterStarts.length===1,null,{timeout:6000});
      const [master]=await page.evaluate(()=>window.masterStarts);
      assert.equal(master.channels,2);
      assert.ok(Math.abs(master.loopEnd-60/catalog.courses[id].bpm*asset.beats)<.08);
      assert.ok(master.offset>4,'preview has a nonzero offset');
      await page.locator('#start').click();
      await page.waitForFunction(()=>window.masterStarts.length===2&&window.masterEnds>=1,null,{timeout:6000});
      await page.locator('#pause').click();
      await page.waitForFunction(()=>window.masterEnds===2);
      assert.deepEqual(requests,['/'+asset.path],'same selection does not fetch again on start');
      assert.deepEqual(errors,[]);
      console.log(id,JSON.stringify(master));
      await page.close();
    }
  }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exit(1);});
