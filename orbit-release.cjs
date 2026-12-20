// Synchronize the static entry point and version endpoint. No build needed to play.
const fs=require('node:fs');
const path=require('node:path');
const catalog=require('./orbit-catalog.js');
const webAssets=Object.freeze(['icon.svg','apple-touch-icon.png','orbit.webmanifest','orbit.css','orbit-catalog.js','orbit-engine.js','orbit-render.js','orbit-audio.js','orbit-music.js','orbit-menu.js','orbit-app.js']);
function render(html,build=catalog.build){
  if(catalog.numberOf(build)===null)throw new Error('Invalid build number');
  const escaped=asset=>asset.replaceAll('.','\\.');
  for(const asset of webAssets){
    const target=new RegExp('(["\'])'+escaped(asset)+'(?:\\?v=[0-9.]+)?\\1','g');
    if([...html.matchAll(target)].length!==1)throw new Error('Expected exactly one asset link: '+asset);
    html=html.replace(target,(_all,quote)=>quote+asset+'?v='+build+quote);
  }
  if(!/id="buildStatus"[^>]*>Build [\d.]+/.test(html))throw new Error('Missing build label');
  return {
    'index.html':html.replace(/(id="buildStatus"[^>]*>Build )[\d.]+/,(_all,prefix)=>prefix+build),
    'orbit-version.json':JSON.stringify({build})+'\n'
  };
}
module.exports={render,webAssets};
if(require.main===module){
  const check=process.argv.includes('--check'), files=render(fs.readFileSync(path.join(__dirname,'index.html'),'utf8'));
  for(const [file,expected] of Object.entries(files)){
    const abs=path.join(__dirname,file);
    if(check&&(!fs.existsSync(abs)||fs.readFileSync(abs,'utf8')!==expected)){
      console.error(file+' is stale; run node orbit-release.cjs');process.exitCode=1;
    }else if(!check)fs.writeFileSync(abs,expected);
  }
}
