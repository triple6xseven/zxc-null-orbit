'use strict';

const $ = (selector) => document.querySelector(selector);
const canvas = $('#field');
const surface = $('#surface');
const ctx = canvas.getContext('2d');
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
let width, height, unit, cx, cy, drawWidth, drawHeight;
let angle, camera, elapsed, nextHit, previousHit, gapCenter, rings, pattern, seed, shownTime;
let idle = 0;

function resize() {
  const scale = Math.min(devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  unit = Math.min(width, height) * .46;
  const radius = Math.ceil(unit * 1.68);
  const midY = height / 2 + (width < height ? 24 : 0);
  const left = Math.max(0, Math.floor(width / 2 - radius));
  const top = Math.max(0, Math.floor(midY - radius));
  drawWidth = Math.min(width - left, radius * 2);
  drawHeight = Math.min(height - top, radius * 2);
  canvas.style.left = left + 'px';
  canvas.style.top = top + 'px';
  canvas.style.width = drawWidth + 'px';
  canvas.style.height = drawHeight + 'px';
  canvas.width = Math.round(drawWidth * scale);
  canvas.height = Math.round(drawHeight * scale);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  cx = width / 2 - left;
  cy = midY - top;
  surface.style.setProperty('--center-y', midY + 'px');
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

function show(next, status = '') {
  phase = next;
  surface.classList.toggle('dimmed', next !== 'live');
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
  show('live');
}

function pause() {
  if (phase !== 'live') return;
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
  const status = cleared ? 'ЧЕЛЛЕНДЖ ПРОЙДЕН' : record ? 'НОВЫЙ РЕКОРД' : 'СИГНАЛ ПОТЕРЯН';
  show('lost', status + ' · ' + format(score));
}

const formations = [
  { facets: 10, relief: 0, skew: 0, spin: 0, fork: false },
  { facets: 6, relief: .075, skew: .42, spin: 0, fork: false },
  { facets: 4, relief: .09, skew: -.54, spin: 0, fork: false },
  { facets: 8, relief: .045, skew: .16, spin: .87, fork: true },
  { facets: 6, relief: .064, skew: -.32, spin: -1.32, fork: false },
  { facets: 5, relief: .064, skew: .48, spin: 1.05, fork: true },
];
const phrases = [
  [0, 1, 0, 2, 1, 3, 0, 4],
  [1, 2, 3, 1, 4, 2, 5, 0],
  [2, 4, 5, 1, 3, 4, 2, 5],
];

function gapAt(ring, layer) {
  return ring.opening + ring.spin * (elapsed - ring.hit) + ring.skew * (layer - .5);
}

function reliefAt(ring, theta) {
  const turn = (theta - ring.opening) * ring.facets / tau;
  const triangle = 2 * Math.abs(turn - Math.floor(turn + .5));
  return ring.relief * (triangle - .5);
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
    const phrase = phrases[Math.min(2, mode)];
    const form = formations[phrase[pattern % phrase.length]];
    const mirror = turn < 0 ? -1 : 1;
    rings.push({
      ...form,
      skew: form.skew * mirror,
      spin: form.spin * mirror,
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
    const distance = orbit - ring.r - reliefAt(ring, angle);
    if (distance < -.029 || distance > thickness + .024) continue;
    const edge = Math.min(1, Math.max(0, distance / thickness));
    const offset = wrap(angle - gapAt(ring, edge));
    const clearance = ring.half - .083;
    if (Math.abs(offset) > clearance && (!ring.fork || Math.abs(wrap(offset - Math.PI)) > clearance)) {
      finish(false);
      return;
    }
  }
  while (rings.length && rings[0].r + thickness + .045 < .12) rings.shift();
}

function edgePath(ring, radius, from, to, move) {
  const steps = Math.ceil(Math.abs(to - from) * ring.facets * 5 / tau);
  for (let i = 0; i <= steps; i++) {
    const theta = from + (to - from) * i / steps;
    const r = Math.max(.02, radius + reliefAt(ring, theta)) * unit;
    const x = Math.cos(theta) * r;
    const y = Math.sin(theta) * r;
    if (i === 0 && move) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
}

function barrier(ring, offset, span, hue) {
  const from = gapAt(ring, 0) + ring.half + offset;
  const outside = gapAt(ring, 1) + ring.half + offset;
  ctx.beginPath();
  edgePath(ring, ring.r + thickness, outside, outside + span, true);
  edgePath(ring, ring.r, from + span, from, false);
  ctx.closePath();
  ctx.fillStyle = 'hsl(' + hue + ', 90%, 54%)';
  ctx.fill();
  ctx.beginPath();
  edgePath(ring, ring.r + thickness, outside, outside + span, true);
  ctx.strokeStyle = 'hsl(' + hue + ', 100%, 83%)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function paint() {
  const live = phase === 'live';
  const displayAngle = phase === 'ready' ? idle * -.42 : camera;
  const hue = settings[mode].hue + Math.floor(elapsed / 15) * 28;
  ctx.clearRect(0, 0, drawWidth, drawHeight);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(displayAngle);
  ctx.beginPath();
  ctx.arc(0, 0, orbit * unit, 0, tau);
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#826272';
  ctx.stroke();
  const visibleRings = phase === 'ready' ? [
    { ...formations[1], r: .44, opening: 1, half: 1.1, shade: 0, hit: 0 },
    { ...formations[3], r: .77, opening: -.5, half: .65, shade: 2, hit: 0 },
    { ...formations[2], r: 1.10, opening: -2, half: .87, shade: 1, hit: 0 },
    { ...formations[5], r: 1.43, opening: 2.2, half: .92, shade: 0, hit: 0 },
  ] : rings;
  for (const ring of visibleRings) {
    const color = hue + ring.shade * 13 + (ring.fork ? 28 : 0);
    const span = (ring.fork ? Math.PI : tau) - ring.half * 2;
    barrier(ring, 0, span, color);
    if (ring.fork) barrier(ring, Math.PI, span, color);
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
  } else if (!reducedMotion) {
    idle += dt;
  }
  paint();
  requestAnimationFrame(frame);
}

function side(event) {
  return event.clientX < width / 2 ? -1 : 1;
}

surface.addEventListener('pointerdown', (event) => {
  if (phase !== 'live' || event.button !== 0) return;
  surface.setPointerCapture(event.pointerId);
  controls.set(event.pointerId, side(event));
});
surface.addEventListener('pointermove', (event) => {
  if (controls.has(event.pointerId)) controls.set(event.pointerId, side(event));
});
for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  surface.addEventListener(name, (event) => controls.delete(event.pointerId));
}
surface.addEventListener('contextmenu', (event) => event.preventDefault());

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

for (const button of modes) {
  button.addEventListener('click', () => {
    mode = Number(button.dataset.mode);
    for (const item of modes) item.setAttribute('aria-pressed', String(item === button));
    reset();
    show('ready');
  });
}
reset();
show('ready', 'ДЕРЖИСЬ В ПРОСВЕТЕ');
requestAnimationFrame(frame);
