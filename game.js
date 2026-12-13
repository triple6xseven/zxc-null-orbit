'use strict';

const $ = (selector) => document.querySelector(selector);
const canvas = $('#field');
const ctx = canvas.getContext('2d');
const controls = new Map();
const modes = [...document.querySelectorAll('[data-mode]')];
const settings = [
  { speed: .74, interval: 1.13, gap: 3.25, drift: 1.2, bpm: 132, hue: 15 },
  { speed: .91, interval: .98, gap: 2.85, drift: 1.6, bpm: 154, hue: 314 },
  { speed: 1.05, interval: .88, gap: 2.55, drift: 1.9, bpm: 174, hue: 168 },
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
let best = settings.map((_, index) => Number(read('best-' + index)) || 0);
let sound = read('sound') !== 'off';
let width, height, unit, cx, cy;
let angle, camera, elapsed, nextRing, gapCenter, rings, streak, pattern;
let idle = 0;
let audio, audioOrigin, audioStep, audioBus, nextBeat;

function resize() {
  const scale = Math.min(devicePixelRatio || 1, 2.5);
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  cx = width / 2;
  cy = height / 2 + (width < height ? 24 : 0);
  unit = Math.min(width, height) * .46;
}
window.addEventListener('resize', resize);
resize();

function reset() {
  angle = -Math.PI / 2;
  camera = 0;
  elapsed = 0;
  nextRing = .62;
  gapCenter = angle;
  rings = [];
  streak = [];
  pattern = 0;
  $('#time').textContent = format(0);
  $('#best').textContent = format(best[mode]);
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
    audioBus.connect(audio.destination);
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

function syncMusic() {
  audioOrigin = null;
  nextBeat = 0;
  audioStep = 0;
}

function music() {
  if (!audio || !sound || audio.state !== 'running') return;
  audioOrigin ??= audio.currentTime + .025;
  const step = 30 / settings[mode].bpm;
  if (audioOrigin + nextBeat < audio.currentTime) {
    audioStep = Math.ceil((audio.currentTime - audioOrigin) / step);
    nextBeat = audioStep * step;
  }
  while (audioOrigin + nextBeat < audio.currentTime + .09) {
    const at = audioOrigin + nextBeat;
    const note = [55, 55, 65.4, 49, 55, 82.4, 65.4, 49][audioStep % 8];
    if (audioStep % 2 === 0) tone(at, 128, 42, .16, .63);
    tone(at + .025, note, note * .98, .15, .16, 'triangle');
    if (audioStep % 4 === 3) tone(at, note * 18, note * 12, .047, .035, 'square');
    nextBeat = ++audioStep * step;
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
  document.querySelector('.modes').hidden = next === 'paused';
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

function crash() {
  const record = elapsed >= best[mode] + .005;
  if (record) {
    best[mode] = Number(elapsed.toFixed(2));
    save('best-' + mode, best[mode]);
    $('#best').textContent = format(best[mode]);
  }
  if (audio) tone(audio.currentTime, 160, 29, .32, .36, 'triangle');
  show('lost', record ? 'НОВЫЙ РЕКОРД · ' + format(elapsed) : 'СИГНАЛ ПОТЕРЯН · ' + format(elapsed));
}

function spawn(ramp) {
  const level = settings[mode];
  const sequence = [0, 1, 1, -2, -1, 2, 0, -2, -2, 2, 1, -1];
  const offset = pattern % sequence.length;
  if (offset === 0) spawn.mirror = Math.random() < .5 ? -1 : 1;
  gapCenter = wrap(gapCenter + sequence[offset] * spawn.mirror * sector);
  rings.push({
    r: 1.38,
    opening: gapCenter,
    half: (level.gap - ramp * .53 - (offset === 5 ? .18 : 0)) * sector / 2,
    shade: pattern % 4,
  });
  pattern++;
  nextRing += level.interval * (1 - ramp * .32);
}

function advance(dt) {
  const level = settings[mode];
  const ramp = Math.min(1, elapsed / 63);
  elapsed += dt;
  const left = [...controls.values()].includes(-1);
  const right = [...controls.values()].includes(1);
  angle = wrap(angle + (Number(right) - Number(left)) * (4.25 + mode * .23) * dt);
  const reversal = Math.floor(elapsed / 11) % 2 ? -1 : 1;
  camera += (Math.sin(elapsed * .34) * .46 + reversal * level.drift * (.28 + ramp * .33)) * dt;
  streak.push(angle);
  if (streak.length > 12) streak.shift();
  if (elapsed >= nextRing) spawn(ramp);
  for (const ring of rings) {
    ring.r -= level.speed * (1 + ramp * .52) * dt;
    if (ring.r < orbit + .029 && ring.r + thickness > orbit - .024 &&
        Math.abs(wrap(angle - ring.opening)) + .074 > ring.half) {
      $('#time').textContent = format(elapsed);
      crash();
      return;
    }
  }
  rings = rings.filter((ring) => ring.r + thickness > .12);
  $('#time').textContent = format(elapsed);
  music();
}

function annulus(inner, outer, startAngle, endAngle) {
  ctx.beginPath();
  ctx.arc(0, 0, outer * unit, startAngle, endAngle);
  ctx.arc(0, 0, inner * unit, endAngle, startAngle, true);
  ctx.closePath();
}

function paint() {
  const live = phase === 'live';
  const displayAngle = phase === 'ready' ? idle * -.42 : camera;
  const hue = settings[mode].hue + Math.floor(elapsed / 15) * 28;
  ctx.fillStyle = '#100e17';
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(displayAngle);
  for (let i = 0; i < 10; i++) {
    annulus(.15, 5, i * sector, (i + 1) * sector);
    ctx.fillStyle = i % 2 ? '#171321' : '#1c1625';
    ctx.fill();
    ctx.strokeStyle = '#302336';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  for (let i = 0; i < 5; i++) {
    const radius = orbit + i * .235;
    annulus(radius, radius + .001, 0, tau);
    ctx.strokeStyle = i === 0 ? '#826272' : '#403044';
    ctx.stroke();
  }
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
    for (let i = 0; i < streak.length; i++) {
      const trail = streak[i];
      ctx.beginPath();
      ctx.arc(Math.cos(trail) * unit * orbit, Math.sin(trail) * unit * orbit, 1 + i * .21, 0, tau);
      ctx.fillStyle = 'rgba(255,235,210,' + (i / 33) + ')';
      ctx.fill();
    }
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
    const veil = ctx.createRadialGradient(cx, cy, unit * .12, cx, cy, unit * 1.7);
    veil.addColorStop(0, 'rgba(16,14,23,.91)');
    veil.addColorStop(.58, 'rgba(16,14,23,.57)');
    veil.addColorStop(1, 'rgba(16,14,23,.19)');
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, width, height);
  }
}

let previous = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - previous) / 1000);
  previous = now;
  if (phase === 'live') {
    const steps = Math.max(1, Math.ceil(dt * 120));
    for (let i = 0; i < steps && phase === 'live'; i++) advance(dt / steps);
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
