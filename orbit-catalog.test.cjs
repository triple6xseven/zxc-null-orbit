const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const test=require('node:test');
const catalog=require('./orbit-catalog.js');
const engine=require('./orbit-engine.js');
const release=require('./orbit-release.cjs');
const source=file=>fs.readFileSync(path.join(__dirname,file),'utf8');

test('catalog, engine and soundtrack cover the same course IDs',()=>{
  const ids=Object.keys(catalog.courses).sort();
  const audio=vm.createContext({OrbitCatalog:catalog});
  vm.runInContext(source('orbit-audio.js'),audio);
  assert.deepEqual(Object.keys(engine.modes).sort(),ids);
  assert.deepEqual(Array.from(audio.OrbitAudio.scoreIds).sort(),ids);
  assert.deepEqual(catalog.collections.flatMap(group=>group.ids).sort(),ids);
  assert.ok(catalog.has(catalog.defaultMode));
  assert.ok(!catalog.has('toString'));
  assert.equal(new Set(ids.map(id=>catalog.courses[id].track)).size,ids.length);
  for(const id of ids){
    const c=catalog.courses[id], e=engine.modes[id];
    assert.equal(c.bpm,e.bpm);
    assert.equal(c.goal,e.goal);
    assert.equal(audio.OrbitAudio.trackName(id),c.track);
    assert.equal(catalog.collections.filter(group=>group.id===c.group&&group.ids.includes(id)).length,1);
  }
});
test('release entry point, asset versions and version endpoint agree',()=>{
  assert.equal(catalog.numberOf('04.10'),4010);
  assert.ok(catalog.numberOf('04.10')>catalog.numberOf('04.9'));
  assert.equal(catalog.numberOf('next'),null);
  const html=source('index.html');
  for(const [file,body] of Object.entries(release.render(html)))assert.equal(source(file),body);
  const scripts=[...html.matchAll(/<script defer src="([^"?]+)\?v=[\d.]+"><\/script>/g)].map(m=>m[1]);
  assert.deepEqual(scripts,release.webAssets.filter(p=>p.endsWith('.js')));
  for(const asset of release.webAssets)assert.ok(fs.existsSync(path.join(__dirname,asset)),asset);
  assert.throws(()=>release.render(html.replace('orbit-menu.js','unknown.js')),/orbit-menu/);
  const bumped=release.render(html,'05.10');
  assert.match(bumped['index.html'],/orbit-catalog\.js\?v=05\.10/);
  assert.match(bumped['index.html'],/Build 05\.10/);
  assert.deepEqual(JSON.parse(bumped['orbit-version.json']),{build:'05.10'});
});

test('public files are English and launcher images have the declared sizes',()=>{
  const textFiles=['index.html','README.md','orbit-app.js','orbit-catalog.js','orbit-menu.js','orbit.webmanifest'];
  for(const name of textFiles)assert.doesNotMatch(source(name),/[\u0400-\u04ff]/,name);
  assert.match(source('index.html'),/<html lang="en">/);
  const manifest=JSON.parse(source('orbit.webmanifest'));
  assert.equal(manifest.lang,'en');
  for(const {src,sizes} of [{src:'apple-touch-icon.png',sizes:'180x180'},...manifest.icons]){
    const image=fs.readFileSync(path.join(__dirname,src));
    assert.equal(image.subarray(1,4).toString(),'PNG');
    assert.equal(image.readUInt32BE(16)+'x'+image.readUInt32BE(20),sizes);
  }
});
