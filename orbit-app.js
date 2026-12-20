(() => {
  'use strict';
  const E = window.OrbitEngine;
  const $ = (s) => document.querySelector(s);
  const arena = $('#arena'), start = $('#start'), pauseButton = $('#pause'), restart = $('#restart'), sound = $('#sound');
  const elapsedOut = $('#elapsed'), bestOut = $('#best'), phaseOut = $('#phase'), statusOut = $('#status');
  const modeTitle = $('#modeTitle');
  const buildStatus = $('#buildStatus'), buildUpdate = $('#buildUpdate'), build='04.3';
  const trackTitle=$('#trackTitle'), modeInfo=$('#modeInfo'), previewButton=$('#previewTrack');
  const collections=[...document.querySelectorAll('[data-collection]')];
  const groups=[...document.querySelectorAll('[data-mode-set]')];
  const courses={
    signal:['undertow','breakline','prism','vapor'],arcade:['pulse','rift','collapse','overdrive','singularity'],
    trial:['minute','daily']
  };
  const lastCourse=Object.create(null);
  const tabs = [...document.querySelectorAll('[data-mode]')];
  const pads = [...document.querySelectorAll('[data-turn]')];
  const render = window.OrbitRender.create(arena, scheduleFrame);
  const synth = window.OrbitAudio.create();
  const labels = {pulse:'Импульс',rift:'Разлом',collapse:'Коллапс',minute:'60 секунд',daily:'Забег дня',overdrive:'Форсаж',singularity:'Сингулярность',undertow:'Глубина',breakline:'Сбой',prism:'Призма',vapor:'Vaporwave'};
  const stageLabels = ['Вход', 'Разгон', 'Перехват', 'Предел', 'Резонанс'];
  const stateText = {menu:'Выбери режим',playing:'На орбите',paused:'Пауза',over:'Сигнал потерян',won:'Орбита пройдена'};
  const step = 1 / 240, tau = Math.PI * 2;
  const attract = [0.34, 0.72, 1.12, 1.46].map((time, i) => ({
    time, angle: -0.5 + i * 0.92, gap: 1.24, speed: 2.23, thickness: 0.18
  }));
  const wrap = (value) => ((value + Math.PI) % tau + tau) % tau - Math.PI;
  const seconds = (value) => Number(value || 0).toFixed(2).padStart(5, '0');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const read = (key) => { try { return localStorage.getItem('null-orbit/v3/' + key); } catch { return null; } };
  const write = (key, value) => { try { localStorage.setItem('null-orbit/v3/' + key, String(value)); } catch {} };
  const dayNow = () => new Date().toISOString().slice(0, 10);
  const randomSeed = () => Math.floor(Math.random() * 4294967296) >>> 0;
  const notes={
    undertow:'Длинные дуги, паузы и мягкие развороты.',
    breakline:'Синкопы, короткие серии и смена направления.',
    prism:'Акценты 3+3+2 и асимметричная камера.',
    vapor:'Закат, 96 BPM и широкие проходы.',
    pulse:'Мягкий разгон.',rift:'Быстрые смены проходов.',collapse:'Плотные серии.',
    overdrive:'Узкие проходы и жёсткий темп.',singularity:'Быстрее всех.',minute:'Держись 60 секунд.',daily:'Общая трасса на день по UTC.'
  };
  const savedMode=read('selected');
  const linkedMode=new URLSearchParams(location.search).get('mode');
  let modeId = Object.hasOwn(E.modes, linkedMode) ? linkedMode : Object.hasOwn(E.modes, savedMode) ? savedMode : 'undertow';
  let previewing=false, previewToken=0;
  let muted = read('muted') === 'true';
  let status = 'menu', elapsed = 0, angle = -Math.PI / 2, accumulator = 0, last = null, day = dayNow(), seed = randomSeed();
  let generator, pending, rings = [], hudClock = -1;
  let lastDir = 0, scheduled = false, playedBuild = read('last-played-build') === build;
  let latestBuild = null, versionCheck = 0;
  function checkBuild() {
    if (!/^https?:$/.test(location.protocol) || Date.now()-versionCheck<15000) return;
    versionCheck=Date.now();
    fetch('orbit-version.json',{cache:'no-store'}).then(response => response.ok ? response.json() : null).then(info => {
      if (!info || typeof info.build!=='string' || !/^\d{1,3}\.\d{1,3}$/.test(info.build)) return;
      const rank=value=>value.split('.').reduce((n,part)=>n*1000+Number(part),0);
      latestBuild=rank(info.build)>rank(build)?info.build:null;
      updateBuildStatus();
    }).catch(()=>{});
  }
  const keys = new Map(), pointers = new Map();
  const mode = () => E.modes[modeId];
  const bestKey = () => modeId === 'daily' ? 'best/daily/' + day : 'best/' + modeId;
  const bestTime = () => Number(read(bestKey())) || 0;
  const getPhase = () => E.phase(modeId, elapsed);
  const phaseLabel = (phase) => typeof phase === 'number' ? stageLabels[Math.min(stageLabels.length - 1, Math.max(0, Math.floor(phase * stageLabels.length)))] : (phase?.label || phase?.name || 'Вход');
  function prepareRings() {
    while (pending && pending.time <= elapsed + 9) {
      rings.push(pending);
      pending = generator.next();
    }
    while (rings[0] && (rings[0].time - elapsed) * rings[0].speed + 1 < -.5) rings.shift();
  }
  function reset(newSeed) {
    day = dayNow();
    if (modeId === 'daily') seed = Number(day.replaceAll('-', ''));
    else if (newSeed) seed = randomSeed();
    generator = E.create(modeId, seed);
    pending = generator.next();
    rings = [];
    angle = Number.isFinite(E.startAngle) ? E.startAngle : Number.isFinite(pending?.angle) ? pending.angle : -Math.PI / 2;
    elapsed = 0; accumulator = 0; last = null; hudClock = -1;
    prepareRings();
    updateHud(true);
  }
  function updateHud(force = false) {
    const clock = Math.floor(elapsed * 100 + 1e-6);
    if (!force && clock === hudClock) return;
    hudClock = clock;
    elapsedOut.textContent = seconds(clock / 100);
    const label = phaseLabel(getPhase());
    if (phaseOut.textContent !== label) phaseOut.textContent = label;
    if (force) bestOut.textContent = seconds(bestTime());
  }
  function clearInput() {
    keys.clear(); pointers.clear();
    showSteering(0);
  }
  function showSteering(dir) {
    if (dir === lastDir) return;
    lastDir = dir;
    for (const pad of pads) pad.classList.toggle('is-held', dir === Number(pad.dataset.turn));
  }
  function steer() {
    const held = [...keys.values(), ...pointers.values()];
    return Number(held.includes(1)) - Number(held.includes(-1));
  }
  function updateBuildStatus() {
    buildStatus.textContent='Сборка '+build+' · '+(playedBuild?'Уже играл на этой версии':'Ещё не запускал');
    buildStatus.dataset.played=String(playedBuild);
    buildUpdate.hidden=!latestBuild;
    if(latestBuild){
      const url=new URL(location.href);
      url.searchParams.set('v',latestBuild);
      buildUpdate.href=url.href;
      buildUpdate.textContent='Обновить до '+latestBuild;
    }
  }
  function show(next, detail) {
    status = next;
    document.body.dataset.state = next;
    clearInput(); accumulator = 0; last = null;
    statusOut.textContent = detail || stateText[next];
    const startLabel = start.querySelector('[data-start-label], .start-label');
    const label = next === 'paused' ? 'Продолжить' : 'В орбиту';
    if (startLabel) startLabel.textContent = label;
    else if (start.childElementCount === 0) start.textContent = label;
    start.setAttribute('aria-label', label);
    scheduleFrame();
  }
  function soundUI() {
    sound.setAttribute('aria-pressed', String(!muted));
    sound.setAttribute('aria-label', muted ? 'Включить звук' : 'Выключить звук');
    const soundLabel = sound.querySelector('[data-sound-label], .sound-label');
    if (soundLabel) soundLabel.textContent = muted ? 'Звук выкл.' : 'Звук вкл.';
    synth.setMuted(muted);
  }
  function updatePreview() {
    previewButton.setAttribute('aria-pressed',String(previewing));
    previewButton.setAttribute('aria-label',previewing?'Остановить музыку':'Послушать музыку');
    previewButton.querySelector('span').textContent=previewing?'Стоп':'Трек';
  }
  function stopPreview() {
    ++previewToken;
    if(previewing) synth.stop();
    previewing=false;
    updatePreview();
  }
  function listen() {
    if(status!=='menu')return;
    if(previewing){stopPreview();return;}
    if(muted){muted=false;write('muted',false);soundUI();}
    const token=++previewToken;
    previewing=true;updatePreview();
    // Four bars in, so preview exposes the groove rather than only the intro.
    synth.start(modeId,mode().bpm,16*60/mode().bpm).then(ok=>{
      if(!ok && token===previewToken)stopPreview();
    }).catch(()=>{if(token===previewToken)stopPreview();});
  }
  function requestMusic() {
    if (!muted) synth.start(modeId, mode().bpm, elapsed).catch(() => {});
  }
  function launch(retry = false) {
    stopPreview();
    const resume = status === 'paused' && !retry;
    if (!resume) {
      synth.stop();
      reset(status === 'menu' && !retry);
    }
    show('playing');
    requestMusic();
    arena.focus({preventScroll:true});
  }
  function pause() {
    if (status !== 'playing') return;
    synth.pause();
    show('paused');
    start.focus({preventScroll:true});
  }
  function finish(won) {
    const score = Math.floor(elapsed * 100 + 1e-6) / 100;
    const record = score > bestTime();
    if (record) write(bestKey(), score);
    synth.stop();
    if (!muted) synth.hit(won);
    updateHud(true);
    show(won ? 'won' : 'over', (won ? 'Цель выполнена' : record ? 'Новый рекорд' : 'Сигнал потерян') + ' · ' + seconds(score) + ' с');
    restart.focus({preventScroll:true});
  }
  function select(id) {
    if (!Object.hasOwn(E.modes, id) || status === 'playing') return;
    stopPreview();
    modeId = id;
    const group=Object.keys(courses).find(key=>courses[key].includes(id));
    lastCourse[group]=id;
    for(const node of groups) node.hidden=node.dataset.modeSet!==group;
    for(const button of collections) button.setAttribute('aria-pressed',String(button.dataset.collection===group));
    trackTitle.textContent=window.OrbitAudio.trackName(id);
    modeInfo.textContent=notes[id];
    write('selected', id);
    if(/^https?:$/.test(location.protocol)){
      const url=new URL(location.href);
      if(url.searchParams.get('mode')!==id){
        url.searchParams.set('mode',id);
        try{history.replaceState(history.state,'',url);}catch{}
      }
    }
    synth.stop();
    for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.mode === id));
    if (modeTitle) modeTitle.textContent = labels[id];
    sound.title = 'Музыка: ' + window.OrbitAudio.trackName(id);
    reset(true);
    show('menu');
  }
  function tick(dt, dir) {
    if (!playedBuild) {
      playedBuild=true;
      write('last-played-build',build);
      updateBuildStatus();
    }
    elapsed = Math.min(mode().goal, elapsed + dt);
    angle = wrap(angle + dir * E.turnSpeed * dt);
    prepareRings();
    for (const ring of rings) {
      if (E.hit(ring, elapsed, angle)) { finish(false); return; }
    }
    if (elapsed >= mode().goal) finish(true);
  }
  function scheduleFrame() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(frame);
  }
  function frame(now) {
    scheduled = false;
    if (status === 'playing') {
      if (last !== null) {
        const amount = (now - last) / 1000;
        if (amount > .25) pause();
        else {
          accumulator += amount;
          const dir = steer();
          showSteering(dir);
          while (accumulator >= step && status === 'playing') {
            accumulator -= step;
            tick(step, dir);
          }
          updateHud();
        }
      }
      if (status === 'playing') last = now;
    }
    const beat = elapsed * mode().bpm / 60;
    render.draw({rings:status === 'menu' ? attract : rings,elapsed,angle,camera:motion.matches ? 0 : E.camera(modeId,elapsed),playerRadius:1,phase:getPhase(),beat,modeId,status,reducedMotion:motion.matches});
    if (status === 'playing') scheduleFrame();
  }
  start.addEventListener('click', () => launch());
  restart.addEventListener('click', () => launch(true));
  pauseButton.addEventListener('click', pause);
  sound.addEventListener('click', () => {
    muted = !muted; write('muted', muted); soundUI();
    if (status === 'playing') { if (muted) synth.pause(); else requestMusic(); }
    else if(muted) stopPreview();
  });
  previewButton.addEventListener('click',listen);
  collections.forEach(button=>button.addEventListener('click',()=>{
    const group=button.dataset.collection;
    if(button.getAttribute('aria-pressed')!=='true')select(lastCourse[group]||courses[group][0]);
  }));
  tabs.forEach((tab) => tab.addEventListener('click', () => select(tab.dataset.mode)));
  const actionKeys = new Map([['ArrowLeft',-1],['ArrowRight',1],['KeyA',-1],['KeyD',1]]);
  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const dir = actionKeys.get(event.code);
    if (dir && status === 'playing') { event.preventDefault(); keys.set(event.code,dir); return; }
    if (event.repeat) return;
    if (event.code === 'Escape' && status === 'playing') { event.preventDefault(); pause(); }
    if (event.code === 'Space' && !event.target.closest?.('button,a,input,select,textarea')) {
      event.preventDefault();
      if (status === 'playing') pause(); else launch(status === 'over' || status === 'won');
    }
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  function bindPointer(node, direction) {
    node.addEventListener('pointerdown', (event) => {
      if (status !== 'playing' || event.button > 0) return;
      event.preventDefault();
      pointers.set(event.pointerId, direction(event));
      try { node.setPointerCapture(event.pointerId); } catch {}
    });
    node.addEventListener('pointermove', (event) => {
      if (pointers.has(event.pointerId)) pointers.set(event.pointerId, direction(event));
    });
    for (const type of ['pointerup','pointercancel','lostpointercapture']) {
      node.addEventListener(type, (event) => pointers.delete(event.pointerId));
    }
  }
  for (const node of pads) bindPointer(node, () => Number(node.dataset.turn));
  bindPointer(arena, (event) => {
    const box = arena.getBoundingClientRect();
    return event.clientX < box.left + box.width / 2 ? -1 : 1;
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if(status==='playing')pause(); else stopPreview(); } else checkBuild(); });
  window.addEventListener('blur', () => { if (status === 'playing') pause(); else { clearInput(); stopPreview(); } });
  if (motion.addEventListener) motion.addEventListener('change', scheduleFrame);
  else motion.addListener?.(scheduleFrame);
  soundUI();
  updateBuildStatus();
  select(modeId);
  checkBuild();
})();
