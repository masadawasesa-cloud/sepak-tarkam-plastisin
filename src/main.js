// main.js — boot and frame loop. One job: wire the systems together and
// run the match state machine (title -> play -> goal -> fulltime).
import { VIEW_W, VIEW_H, PITCH_W, PITCH_H, TRICKS } from './config.js';
import { mulberry32, clamp, dist } from './random.js';
import { createWorld, tickWorld, scoreGoal, jurusReady } from './world.js';
import { createPlayers, updatePlayers, updateFacingAll, resetPositions, controlledPlayer, keeperOf } from './players.js';
import { createBall, updateBall, passBall, shootBall } from './ball.js';
import { createInput, attachInput } from './input.js';
import { createAudio } from './audio.js';
import { render, createCamera, screenToWorld } from './render.js';
import { drawHud, drawTitle, drawFulltime, drawPaused } from './hud.js';
import { tryTrick, trickByKey, updateTrickCooldowns } from './tricks.js';
import { tryIronHeadPass, updateJurus } from './jurus.js';
import { applyShot, stateText } from './shots.js';

const params = new URLSearchParams(location.search);
const FREEZE_AT = parseFloat(params.get('freezeat') || '0');
const seed = parseInt(params.get('seed') || '90', 10) || 90;

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

const g = {
  ctx, canvas,
  rng: mulberry32(seed),
  world: createWorld(seed),
  players: null,
  ball: createBall(),
  input: createInput(),
  audio: createAudio(),
  camera: createCamera(),
  effects: [],
  controlled: null,
  shotCharge: 0,
  paused: false,
  shotName: params.get('shot') || null,
};
g.players = createPlayers(g.rng);
resetPositions(g);
g.controlled = controlledPlayer(g);

// The ball actions need the game object; players.js calls them through g.
g.passBall = (from, target, viaFence) => passBall(g, from, target, viaFence);
g.shootBall = (from, tx, ty, power, curve) => shootBall(g, from, tx, ty, power, curve);

function bestPassTarget(p) {
  const inp = g.input;
  let dx = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
  let dy = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
  if (dx === 0 && dy === 0) { dx = Math.cos(p.facing); dy = Math.sin(p.facing); }
  const mag = Math.hypot(dx, dy) || 1;
  dx /= mag; dy /= mag;
  let best = null, bestScore = -Infinity;
  for (const q of g.players) {
    if (q.team !== 'home' || q === p || q.pos === 'keeper') continue;
    const vx = q.x - p.x, vy = q.y - p.y;
    const d = Math.hypot(vx, vy) || 1;
    const align = (vx * dx + vy * dy) / d;
    const score = align * 2 - d / 500;
    if (score > bestScore) { bestScore = score; best = q; }
  }
  return best;
}

function doPass(p) {
  const target = bestPassTarget(p);
  if (!target) return;
  // Kepala Besi launching it long plays his signature instead (dossier §10).
  if (tryIronHeadPass(g, p, target)) return;
  passBall(g, p, target, false);
}

function doShoot(p, power) {
  // Aim at the far goal, biased by movement direction and mouse when used.
  const goalY = 320 + clamp((p.y - 320) * 0.4, -60, 60);
  const curve = clamp(Math.sin(p.facing) * 0.8, -1, 1);
  shootBall(g, p, PITCH_W - 10, goalY, power, curve);
}

function doMouseShoot(p) {
  // Click: shoot toward the pointer in world space.
  const wpt = screenToWorld(g, g.input.mouseX, g.input.mouseY);
  const power = jurusReady(g.world) ? 1 : 0.8;
  shootBall(g, p, wpt.x, wpt.y, power, clamp((wpt.y - p.y) / 200, -1, 1));
}

function kickOff() {
  const w = g.world;
  resetPositions(g);
  w.phase = 'play';
  w.phaseT = 0;
  w.clock = 89 * 60;
  w.stoppage = 0;
  w.chain = 0;
  w.maxChain = 0;
  w.score = { home: 0, away: 1 };
  w.goalChain = [];
  w.stats = { passes: 0, passesDone: 0, shots: 0, tricks: 0, tricksDone: 0, tackles: 0 };
  w.style = 0;
  w.banner = null;
  w.events = [];
  w.endKind = null;
  w.frozen = false;
  g.camera.wide = false;
  g.audio.unlock();
  g.audio.whistle(false);
}

function onKey(code) {
  const w = g.world;
  g.audio.unlock();
  if (code === 'Enter' || code === 'MouseClick') {
    if (w.phase === 'title') { kickOff(); return; }
  }
  if (code === 'KeyR') {
    if (w.phase === 'fulltime' || w.phase === 'play' || w.phase === 'goal') { kickOff(); return; }
  }
  if (code === 'KeyP') {
    if (w.phase === 'play') g.paused = !g.paused;
    return;
  }
  if (w.phase !== 'play' || g.paused) return;
  const p = g.controlled;
  if (!p) return;
  const trick = trickByKey(code.replace('Digit', ''));
  if (trick && p.hasBall) tryTrick(g, trick);
  if (code === 'MouseClick' && p.hasBall) doMouseShoot(p);
}

attachInput(g.input, canvas, onKey);

function handleSpace(dt) {
  const inp = g.input;
  const w = g.world;
  if (w.phase !== 'play' || g.paused) { g.shotCharge = 0; return; }
  const p = g.controlled;
  if (inp.spaceDown) {
    inp.spaceT += dt;
    g.shotCharge = clamp(inp.spaceT / 0.9, 0, 1);
  } else if (inp.spaceT > 0) {
    // Release: a tap passes, a hold shoots.
    if (p && p.hasBall) {
      if (inp.spaceT < 0.28) doPass(p);
      else doShoot(p, clamp(inp.spaceT / 0.9, 0.2, 1));
    }
    inp.spaceT = 0;
    g.shotCharge = 0;
  }
}

function update(dt) {
  const w = g.world;
  w.time += 0; // time advances in tickWorld
  handleSpace(dt);
  updateTrickCooldowns(g, dt);
  updateJurus(g, dt);
  if (w.phase === 'play' && !g.paused) {
    updatePlayers(g, dt);
    updateBall(g, dt);
    if (!w.frozen) updateFacingAll(g);
    g.audio.crowd(w.chain);
  }
  if (w.phase === 'goal' && w.phaseT > 2.6) {
    // After the celebration, kick off again from the centre.
    const scoredHome = w.lastScorer === 'home';
    resetPositions(g);
    if (!scoredHome) {
      // Conceded: KaliGesing restarts with the ball.
      const cap = g.players.find((p) => p.team === 'home' && p.captain);
      cap.hasBall = true;
      g.ball.owner = cap;
    }
    w.phase = 'play';
    w.phaseT = 0;
  }
  for (const e of g.effects) e.t += dt;
  g.effects = g.effects.filter((e) => e.t < e.dur);
  tickWorld(w, dt);
  // Dev hook: ?freezeat=<world seconds> halts the world mid-play so
  // a headless capture can inspect a genuine live frame.
  if (FREEZE_AT > 0 && w.time >= FREEZE_AT) w.frozen = true;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render(g, dt);
  const w = g.world;
  if (w.phase === 'title') drawTitle(g);
  else if (w.phase === 'fulltime') { drawHud(g); drawFulltime(g); }
  else {
    drawHud(g);
    if (g.paused) drawPaused(g);
  }
  requestAnimationFrame(frame);
}

// Staged screenshot? Apply the preset before the first frame.
if (g.shotName) {
  g.world.phase = 'play';
  applyShot(g, g.shotName);
  updateFacingAll(g); // fixtures: facing state is computed once, up front
  g.world.phase = g.shotName === 'end' ? 'fulltime' : 'play';
}

// Dev hooks: scripted playthroughs and state reports.
window.__tarkam = {
  state: () => stateText(g),
  kickOff,
  step(dt) { update(dt || 0.016); },
  pass() { const p = g.controlled; if (p && p.hasBall) doPass(p); },
  shoot(power) { const p = g.controlled; if (p && p.hasBall) doShoot(p, power || 0.9); },
  trick(n) { const t = TRICKS[n || 0]; if (t) tryTrick(g, t); },
  holdRight(v) { g.input.right = !!v; },
  holdUp(v) { g.input.up = !!v; },
  game: g,
};

// ?selftest=1 — play a scripted stretch in-page and report the result as
// text, so a headless run can prove the match can be played to full time.
if (params.get('selftest')) {
  const report = [];
  const log = (s) => report.push(s);
  kickOff();
  // Drive right toward the away goal, passing and shooting on the way.
  // Synchronous: up to 300s of game time stepped at 60fps, so a headless
  // dump can read the result without waiting on the animation loop.
  // (The budget grew when Magnet Touch landed: a passing bot banks
  // more stoppage now, so a full match runs longer than 150s.)
  const dt = 1 / 60;
  g.input.right = true;
  for (let frame = 0; frame < 300 * 60; frame++) {
    if (frame % 90 === 0) window.__tarkam.pass();
    if (frame === 300) window.__tarkam.shoot(1);
    if (frame === 420) window.__tarkam.trick(0);
    if (frame === 900) window.__tarkam.shoot(1);
    if (frame === 1500) window.__tarkam.shoot(1);
    update(dt);
    if (g.world.phase === 'fulltime') break;
  }
  log('SELFTEST DONE');
  log(stateText(g));
  log('phase=' + g.world.phase + ' score=' + g.world.score.home + '-' + g.world.score.away);
  const pre = document.createElement('pre');
  pre.id = 'selftest';
  pre.textContent = report.join('\n');
  document.body.appendChild(pre);
}

// ?shottest=1 — 20 normal shots from close range: how many beat the keeper?
if (params.get('shottest')) {
  let goals = 0;
  const dt = 1 / 60;
  for (let trial = 0; trial < 20; trial++) {
    kickOff();
    const w = g.world;
    const cap = g.players.find((p) => p.team === 'home' && p.captain);
    cap.x = 950; cap.y = 320 + (trial % 3 - 1) * 70; cap.hasBall = true;
    g.ball.owner = cap; g.ball.x = cap.x + 16; g.ball.y = cap.y;
    doShoot(cap, 0.9);
    for (let frame = 0; frame < 180; frame++) update(dt);
    if (w.score.home > 0) goals += 1;
  }
  const pre = document.createElement('pre');
  pre.id = 'shottest';
  pre.textContent = 'SHOTTEST normal goals=' + goals + '/20';
  document.body.appendChild(pre);
}
if (params.get('jurustest')) {
  kickOff();
  const w = g.world;
  w.chain = 5;
  const cap = g.players.find((p) => p.team === 'home' && p.captain);
  cap.x = 900; cap.y = 320; cap.hasBall = true;
  g.ball.owner = cap; g.ball.x = 916; g.ball.y = 320;
  doShoot(cap, 1);
  const dt = 1 / 60;
  for (let frame = 0; frame < 300; frame++) update(dt);
  const pre = document.createElement('pre');
  pre.id = 'jurustest';
  pre.textContent = [
    'JURUSTEST score=' + w.score.home + '-' + w.score.away,
    'phase=' + w.phase,
    'ball=' + g.ball.x.toFixed(0) + ',' + g.ball.y.toFixed(0),
  ].join('\n');
  document.body.appendChild(pre);
}

requestAnimationFrame(frame);
