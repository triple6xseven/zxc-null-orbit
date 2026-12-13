'use strict';

const $ = (selector) => document.querySelector(selector);
const canvas = $('#field');
const ctx = canvas.getContext('2d', { alpha: false });
const grid = document.createElement('canvas');
const gridCtx = grid.getContext('2d', { alpha: false });
const controls = new Map();
const modes = [...document.querySelectorAll('[data-mode]')];
const settings = [
  { speed: .82, beats: [3, 3, 2, 2], gap: 2.9, drift: 1.4, bpm: 142, hue: 15, turns: 2, goal: Infinity, note: 'Два кольца подряд на сильную долю' },
  { speed: 1.04, beats: [3, 2, 2, 1.5], gap: 2.4, drift: 2.2, bpm: 163, hue: 314, turns: 3, goal: Infinity, note: 'Узкие окна и резкие развороты' },
  { speed: 1.25, beats: [2, 1.5, 1.5, 2], gap: 2.03, drift: 3, bpm: 184, hue: 168, turns: 4, goal: Infinity, note: 'Быстрые связки и развороты на пол-оборота' },
  { speed: 1.04, beats: [3, 2, 2, 1.5], gap: 2.43, drift: 2.6, bpm: 172, hue: 42, turns: 3, goal: 60, note: 'Выживи 60 секунд до финального удара' },
  { speed: 1.09, beats: [2, 2, 1.5, 2.5], gap: 2.25, drift: 2.3, bpm: 166, hue: 205, turns: 3, goal: 45, note: 'Одна трасса на всех · 45 секунд' },
];
const tau = Math.PI * 2;
const sector = tau / 10;
const orbit = .31;
const thickness = .094;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wrap = (angle) => ((angle + Math.PI) % tau + tau) % tau - Math.PI;
const format = (seconds) => seconds.toFixed(2).padStart(5, '0');

function read(key) {
  try { return localStorage.getItem('null-orbit/' + key); } catch { return null; }
}

function save(key, value) {
  try { localStorage.setItem('null-orbit/' + key, value); } catch {}
}

let mode = 0;
let phase = 'ready';
const day = new Date().toISOString().slice(0, 10);
const recordKey = (index) => index === 4 ? 'daily-v2-' + day : 'best-v2-' + index;
const best = settings.map((_, index) => Number(read(recordKey(index))) || 0);
const timeOutput = $('#time');
const bestOutput = $('#best');
const modeNote = $('#mode-note');
let sound = read('sound') !== 'off';
let width, height, unit, cx, cy, gridSize, veil;
let angle, camera, elapsed, nextHit, previousHit, gapCenter, rings, pattern, seed, shownTime;
let idle = 0;
let audio, audioOrigin, audioStep, audioBus, noise;

function resize() {
  const scale = Math.min(devicePixelRatio || 1, 2);
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  cx = width / 2;
  cy = height / 2 + (width < height ? 24 : 0);
  unit = Math.min(width, height) * .46;
  gridSize = Math.ceil(Math.hypot(width, height)) + 4;
  grid.width = grid.height = Math.ceil(gridSize * scale);
  gridCtx.setTransform(grid.width / gridSize, 0, 0, grid.height / gridSize, grid.width / 2, grid.height / 2);
  drawGrid();
  veil = ctx.createRadialGradient(cx, cy, unit * .12, cx, cy, unit * 1.7);
  veil.addColorStop(0, 'rgba(16,14,23,.91)');
  veil.addColorStop(.58, 'rgba(16,14,23,.57)');
  veil.addColorStop(1, 'rgba(16,14,23,.19)');
}
window.addEventListener('resize', resize);
resize();

function reset() {
  angle = -Math.PI / 2;
  camera = 0;
  elapsed = 0;
  nextHit = 5 * 60 / settings[mode].bpm;
  previousHit = 0;
  gapCenter = angle;
  rings = [];
  pattern = 0;
  seed = mode === 4 ? Number(day.replaceAll('-', '')) : Math.floor(Math.random() * 2 ** 32);
  shownTime = 0;
  timeOutput.textContent = format(0);
  bestOutput.textContent = format(best[mode]);
  modeNote.textContent = settings[mode].note;
}

function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2 ** 32;
}

function updateTime() {
  const centiseconds = Math.floor(elapsed * 100 + 1e-6);
  if (centiseconds === shownTime) return;
  shownTime = centiseconds;
  timeOutput.textContent = format(centiseconds / 100);
}

function activateAudio() {
  if (!sound) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  audio ??= new Audio();
  audio.resume().catch(() => {});
  if (!audioBus) {
    audioBus = audio.createGain();
    audioBus.gain.value = .6;
    const limiter = audio.createDynamicsCompressor();
    limiter.threshold.value = -13;
    limiter.ratio.value = 6;
    audioBus.connect(limiter).connect(audio.destination);
    noise = audio.createBuffer(1, Math.ceil(audio.sampleRate * .19), audio.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }
  audioBus.gain.setTargetAtTime(.6, audio.currentTime, .02);
}

function tone(start, from, to, duration, volume, type = 'sine') {
  if (!audio || !audioBus || !sound || audio.state !== 'running') return;
  const oscillator = audio.createOscillator();
  const envelope = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);
  envelope.gain.setValueAtTime(.001, start);
  envelope.gain.exponentialRampToValueAtTime(volume, start + .008);
  envelope.gain.exponentialRampToValueAtTime(.001, start + duration);
  oscillator.connect(envelope).connect(audioBus);
  oscillator.start(start);
  oscillator.stop(start + duration);
  oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
}

function percussion(at, duration, highpass, volume) {
  const source = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  const envelope = audio.createGain();
  source.buffer = noise;
  filter.type = 'highpass';
  filter.frequency.value = highpass;
  envelope.gain.setValueAtTime(volume, at);
  envelope.gain.exponentialRampToValueAtTime(.001, at + duration);
  source.connect(filter).connect(envelope).connect(audioBus);
  source.start(at);
  source.stop(at + duration);
  source.onended = () => { source.disconnect(); filter.disconnect(); envelope.disconnect(); };
}

function syncMusic() {
  audioOrigin = null;
  audioStep = 0;
}

const bassline = [41.2, 41.2, 49, 41.2, 36.7, 36.7, 55, 36.7];
const melody = [0, 7, 12, 3, 10, 7, 15, 12, 0, 7, 14, 3, 10, 5, 12, 7];

function music() {
  if (!audio || !sound || audio.state !== 'running') return;
  const now = audio.currentTime;
  const step = 15 / settings[mode].bpm;
  audioOrigin ??= now - elapsed + .025;
  audioStep = Math.max(audioStep, Math.ceil((now - audioOrigin) / step));
  while (audioOrigin + audioStep * step < now + .11) {
    const at = audioOrigin + audioStep * step;
    const slot = audioStep % 16;
    const bar = Math.floor(audioStep / 16);
    const bass = bassline[Math.floor(audioStep / 8) % bassline.length];
    if (slot % 4 === 0) tone(at, 151, 42, .16, .6);
    if (slot === 4 || slot === 12) {
      percussion(at, .12, 1450, .26);
      tone(at, 193, 91, .073, .12, 'triangle');
    }
    if (slot % 2 === 0 || elapsed > 16) {
      percussion(at, slot % 4 === 2 ? .095 : .033, 6900, slot % 4 === 2 ? .13 : .055);
    }
    if ([1, 3, 6, 9, 11, 14].includes(slot)) {
      tone(at, bass, bass * .99, step * 1.45, .29, 'triangle');
      tone(at, bass * 2, bass * 1.98, step * .87, .065, 'sawtooth');
    }
    if ((bar >= 1 && slot % 2 === 1) || bar >= 5) {
      const lead = bass * 8 * 2 ** (melody[(slot + (bar % 4) * 2) % 16] / 12);
      tone(at, lead, lead * .998, step * 1.7, .07, 'triangle');
      tone(at + step * 3, lead, lead, step * 1.45, .027, 'sine');
    }
    audioStep++;
  }
}

function show(next, status = '') {
  phase = next;
  controls.clear();
  $('#panel').hidden = next === 'live';
  $('#pause').hidden = next !== 'live';
  $('#state').textContent = status;
  $('#start').firstChild.textContent = ({
    ready: 'В ОРБИТУ ', paused: 'ПРОДОЛЖИТЬ ', lost: 'ЕЩЁ РАЗ ',
  })[next] || 'В ОРБИТУ ';
  for (const group of document.querySelectorAll('.modes')) group.hidden = next === 'paused';
  modeNote.hidden = next === 'paused';
}

function start() {
  if (phase !== 'paused') reset();
  activateAudio();
  syncMusic();
  show('live');
}

function pause() {
  if (phase !== 'live') return;
  if (audioBus) audioBus.gain.setTargetAtTime(0, audio.currentTime, .02);
  show('paused', 'ПАУЗА');
}

function finish(cleared) {
  updateTime();
  const score = shownTime / 100;
  const record = score > best[mode];
  if (record) {
    best[mode] = score;
    save(recordKey(mode), score);
    bestOutput.textContent = format(score);
  }
  if (audio) {
    const now = audio.currentTime;
    if (cleared) {
      [220, 330, 440].forEach((note, i) => tone(now + i * .105, note, note, .36, .19, 'triangle'));
    } else {
      tone(now, 160, 29, .32, .36, 'triangle');
    }
  }
  const status = cleared ? 'ЧЕЛЛЕНДЖ ПРОЙДЕН' : record ? 'НОВЫЙ РЕКОРД' : 'СИГНАЛ ПОТЕРЯН';
  show('lost', status + ' · ' + format(score));
}

function spawn(ramp) {
  const level = settings[mode];
  const beat = 60 / level.bpm;
  const lead = 2.5 * beat;
  while (elapsed + lead >= nextHit) {
    const spacing = level.beats[pattern % level.beats.length];
    const speed = level.speed * (1 + ramp * .45);
    const openTravel = Math.max(.12, nextHit - previousHit - (thickness + .053) / speed);
    const availableAngle = openTravel * (4.65 + level.turns * .16) + (level.gap - ramp * .44) * sector - .3;
    const maxTurn = Math.max(1, Math.min(level.turns + (ramp > .55 ? 1 : 0), Math.floor(availableAngle / sector)));
    const turn = pattern === 0 ? 0 : (1 + Math.floor(random() * maxTurn)) * (random() < .5 ? -1 : 1);
    gapCenter = wrap(gapCenter + turn * sector);
    rings.push({
      hit: nextHit,
      speed,
      r: 0,
      opening: gapCenter,
      half: (level.gap - ramp * .44) * sector / 2,
      shade: pattern % 4,
    });
    previousHit = nextHit;
    pattern++;
    const accent = ramp > .38 && pattern % 4 === 0 ? .5 : 0;
    nextHit += beat * (spacing - accent);
  }
}

function advance(dt, steering) {
  const level = settings[mode];
  const ramp = Math.min(1, elapsed / (mode >= 3 ? 35 : 52));
  elapsed = Math.min(level.goal, elapsed + dt);
  angle = wrap(angle + steering * (4.65 + level.turns * .16) * dt);
  const reversal = Math.floor(elapsed / 8) % 2 ? -1 : 1;
  camera += (Math.sin(elapsed * .34) * .46 + reversal * level.drift * (.29 + ramp * .48)) * dt;
  if (elapsed >= level.goal) {
    finish(true);
    return;
  }
  spawn(ramp);
  for (const ring of rings) {
    ring.r = orbit - thickness / 2 + (ring.hit - elapsed) * ring.speed;
    if (ring.r < orbit + .029 && ring.r + thickness > orbit - .024 &&
        Math.abs(wrap(angle - ring.opening)) + .074 > ring.half) {
      finish(false);
      return;
    }
  }
  while (rings.length && rings[0].r + thickness < .12) rings.shift();
}

function annulus(inner, outer, startAngle, endAngle, target = ctx) {
  target.beginPath();
  target.arc(0, 0, outer * unit, startAngle, endAngle);
  target.arc(0, 0, inner * unit, endAngle, startAngle, true);
  target.closePath();
}

function drawGrid() {
  for (let i = 0; i < 10; i++) {
    annulus(0, gridSize / unit, i * sector, (i + 1) * sector, gridCtx);
    gridCtx.fillStyle = i % 2 ? '#171321' : '#1c1625';
    gridCtx.fill();
    gridCtx.strokeStyle = '#302336';
    gridCtx.lineWidth = 1;
    gridCtx.stroke();
  }
  for (let i = 0; i < 5; i++) {
    const radius = orbit + i * .235;
    annulus(radius, radius + .001, 0, tau, gridCtx);
    gridCtx.strokeStyle = i === 0 ? '#826272' : '#403044';
    gridCtx.stroke();
  }
}

function paint() {
  const live = phase === 'live';
  const displayAngle = phase === 'ready' ? idle * -.42 : camera;
  const hue = settings[mode].hue + Math.floor(elapsed / 15) * 28;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(displayAngle);
  ctx.drawImage(grid, -gridSize / 2, -gridSize / 2, gridSize, gridSize);
  const visibleRings = phase === 'ready' ? [
    { r: .44, opening: 1, half: 1.1, shade: 0 },
    { r: .77, opening: -.5, half: .65, shade: 2 },
    { r: 1.10, opening: -2, half: .87, shade: 1 },
    { r: 1.43, opening: 2.2, half: .92, shade: 0 },
  ] : rings;
  for (const ring of visibleRings) {
    const from = ring.opening + ring.half;
    const to = ring.opening + tau - ring.half;
    const color = hue + ring.shade * 9;
    annulus(Math.max(.02, ring.r), ring.r + thickness, from, to);
    ctx.fillStyle = 'hsl(' + color + ', 92%, 60%)';
    ctx.fill();
    if (ring.r > .02) {
      ctx.beginPath();
      ctx.arc(0, 0, ring.r * unit, from, to);
      ctx.strokeStyle = 'hsl(' + color + ', 100%, 83%)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.beginPath();
  const pulse = reducedMotion ? 1 : 1 + .071 * Math.cos((live ? elapsed * settings[mode].bpm / 60 : idle) * tau);
  for (let i = 0; i < 10; i++) {
    const radius = unit * .16 * pulse;
    ctx.lineTo(Math.cos(i * sector) * radius, Math.sin(i * sector) * radius);
  }
  ctx.closePath();
  ctx.fillStyle = '#100e17';
  ctx.fill();
  ctx.strokeStyle = '#ffae91';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (phase !== 'ready') {
    ctx.rotate(angle);
    const x = unit * orbit;
    ctx.beginPath();
    ctx.moveTo(x + 8, 0);
    ctx.lineTo(x - 6, 6);
    ctx.lineTo(x - 4, 0);
    ctx.lineTo(x - 6, -6);
    ctx.closePath();
    ctx.fillStyle = '#fff6db';
    ctx.fill();
  }
  ctx.restore();
  if (!live) {
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, width, height);
  }
}

let previous = performance.now();
function frame(now) {
  const dt = Math.max(0, Math.min(.1, (now - previous) / 1000));
  previous = now;
  if (phase === 'live') {
    const steps = Math.max(1, Math.ceil(dt * 120));
    let left = false;
    let right = false;
    for (const direction of controls.values()) {
      if (direction < 0) left = true; else right = true;
    }
    const steering = Number(right) - Number(left);
    for (let i = 0; i < steps && phase === 'live'; i++) advance(dt / steps, steering);
    updateTime();
    if (phase === 'live') music();
  } else if (!reducedMotion) {
    idle += dt;
  }
  paint();
  requestAnimationFrame(frame);
}

function side(event) {
  return event.clientX < width / 2 ? -1 : 1;
}

canvas.addEventListener('pointerdown', (event) => {
  if (phase !== 'live' || event.button !== 0) return;
  canvas.setPointerCapture(event.pointerId);
  controls.set(event.pointerId, side(event));
});
canvas.addEventListener('pointermove', (event) => {
  if (controls.has(event.pointerId)) controls.set(event.pointerId, side(event));
});
for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(name, (event) => controls.delete(event.pointerId));
}
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

const keys = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };
window.addEventListener('keydown', (event) => {
  if (event.code === 'Escape' && !event.repeat) {
    if (phase === 'paused') start(); else pause();
  }
  if (keys[event.code] && phase === 'live') {
    event.preventDefault();
    controls.set(event.code, keys[event.code]);
  }
  if (event.code === 'Space' && !event.repeat && phase !== 'live' && event.target === document.body) {
    event.preventDefault();
    start();
  }
});
window.addEventListener('keyup', (event) => controls.delete(event.code));
window.addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
$('#start').addEventListener('click', start);
$('#pause').addEventListener('click', pause);

function showSound() {
  $('#sound').setAttribute('aria-pressed', String(sound));
}
$('#sound').addEventListener('click', () => {
  sound = !sound;
  showSound();
  save('sound', sound ? 'on' : 'off');
  if (sound) {
    activateAudio();
    syncMusic();
  } else if (audioBus) {
    audioBus.gain.setTargetAtTime(0, audio.currentTime, .02);
  }
});
for (const button of modes) {
  button.addEventListener('click', () => {
    mode = Number(button.dataset.mode);
    for (const item of modes) item.setAttribute('aria-pressed', String(item === button));
    reset();
    show('ready');
  });
}
showSound();
reset();
show('ready', 'ДЕРЖИСЬ В ПРОСВЕТЕ');
requestAnimationFrame(frame);
