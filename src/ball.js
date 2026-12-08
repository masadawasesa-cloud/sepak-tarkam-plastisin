// ball.js — the ball: wet-asphalt skid, passes, shots, the Tiger Curve,
// fence rebounds and goal detection. One job: where the ball goes.
import { PITCH_W, PITCH_H, GOAL_HALF } from './config.js';
import { clamp, dist } from './random.js';
import { completePass, completeIronPass, loseBall, scoreGoal, addEvent, addFloat } from './world.js';
import { brickWallCatch, ghostPanna, magnetTrap, magnetReception } from './jurus.js';

export function createBall() {
  return {
    x: 600, y: 320, z: 0, vx: 0, vy: 0, vz: 0,
    owner: null, flying: false, jurus: false,
    target: null, // pass receiver
    trail: [], // gold trail points for the Tiger Curve / tricks
    spin: 0, curve: 0,
  };
}

function goalLineCrossed(g, prevX) {
  const b = g.ball, w = g.world;
  const inMouth = Math.abs(b.y - 320) < GOAL_HALF - 6;
  if (b.x <= 8 && prevX > 8 && inMouth && b.vx < 0) {
    scoreGoal(w, 'away', 0);
    return true;
  }
  if (b.x >= PITCH_W - 8 && prevX < PITCH_W - 8 && inMouth && b.vx > 0) {
    scoreGoal(w, 'home', w.chain);
    return true;
  }
  return false;
}

// Pass to a teammate: the ball travels, the receiver traps it, chain grows.
export function passBall(g, from, target, viaFence) {
  const b = g.ball;
  from.hasBall = false;
  b.owner = null;
  b.target = target;
  b.flying = true;
  b.jurus = false;
  const tx = target.x, ty = target.y;
  let dx = tx - b.x, dy = ty - b.y;
  if (viaFence) {
    // Pantulan Pagar: bounce off the far fence first, then to the teammate.
    const wallY = target.y < 320 ? 40 : PITCH_H - 40;
    dx = (b.x + (tx - b.x) * 0.4) - b.x;
    dy = wallY - b.y;
    b.fenceBounce = { x: b.x + dx * 1.6, y: wallY, target };
  }
  const d = Math.hypot(dx, dy) || 1;
  const speed = 620;
  b.vx = (dx / d) * speed; b.vy = (dy / d) * speed;
  b.vz = 0; b.z = 0;
  from.kickFlash = 0.25;
  g.world.stats.passes += 1;
  g.audio.kick(0.6);
}

// Shoot at (tx, ty). power 0..1, curve -1..1. Full power + full meter = Tiger Curve.
export function shootBall(g, from, tx, ty, power, curve) {
  const b = g.ball, w = g.world;
  const jurus = w.chain >= 5 && power >= 0.85;
  from.hasBall = false;
  b.owner = null;
  b.target = null;
  b.flying = true;
  b.jurus = jurus;
  const dx = tx - b.x, dy = ty - b.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = jurus ? 980 : 520 + power * 420;
  b.vx = (dx / d) * speed; b.vy = (dy / d) * speed;
  b.vz = 260 + power * 260;
  b.curve = jurus ? (ty < 320 ? -1 : 1) * 100 : curve * 120;
  b.trail = [];
  w.stats.shots += 1;
  from.kickFlash = 0.3;
  if (jurus) {
    g.audio.tiger();
    w.chain = 0; // the meter is spent on the jurus
    addTigerFloat(w, b.x, b.y);
  } else {
    g.audio.kick(1);
  }
}

function addTigerFloat(w, x, y) {
  w.banner = { text: 'TIGER CURVE!', sub: 'The ball becomes a fireball — no keeper stops it', kind: 'jurus', t: 0, dur: 1.6 };
}

function keeperSaveCheck(g, b) {
  // Lonceng Besi's IRON BELL: a normal shot can be saved; a jurus shot cannot.
  // The same read applies to Tembok in the home goal — but the bell is the
  // away keeper's alone: jurus breaks it, nothing else is guaranteed.
  if (b.jurus) return false;
  const keeper = g.players.find((p) => p.team === 'away' && p.pos === 'keeper');
  if (!keeper) return false;
  const reach = 44 + (b.vx > 800 ? -14 : 0);
  return Math.abs(keeper.y - b.y) < reach && b.x > PITCH_W - 320 && g.rng() < 0.6;
}

function homeKeeperSaveCheck(g, b) {
  if (b.vx > -200 || b.x > 340) return false;
  const keeper = g.players.find((p) => p.team === 'home' && p.pos === 'keeper');
  if (!keeper) return false;
  return Math.abs(keeper.y - b.y) < 52 && g.rng() < 0.65;
}

function parryBall(g, b, dir) {
  b.vx = dir * Math.abs(b.vx) * 0.45;
  b.vy += (g.rng() - 0.5) * 420;
  b.vz = 200;
  b.flying = false;
  b.jurus = false;
  b.ironHead = false;
  b.target = null;
  g.world.banner = { text: 'SAVED!', sub: 'The keeper got a glove to it.', kind: 'save', t: 0, dur: 1.8 };
  g.audio.save();
}

export function updateBall(g, dt) {
  const b = g.ball, w = g.world;
  if (w.phase !== 'play' || w.frozen) return;
  const prevX = b.x;

  if (b.owner) {
    // Dribble: the ball rides at the carrier's feet, a little ahead.
    const c = b.owner;
    b.x = c.x + Math.cos(c.facing) * 20;
    b.y = c.y + Math.sin(c.facing) * 20;
    b.z = 0; b.vx = 0; b.vy = 0; b.flying = false;
    return;
  }

  // Flight: curve bends the shot, gravity pulls the rise back down.
  if (b.flying) {
    const speed = Math.hypot(b.vx, b.vy) || 1;
    const px = -b.vy / speed, py = b.vx / speed;
    b.vx += px * b.curve * dt;
    b.vy += py * b.curve * dt;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;
  b.vz -= 900 * dt;
  if (b.z < 0) { b.z = 0; b.vz = Math.abs(b.vz) * 0.32; if (Math.abs(b.vz) < 40) b.vz = 0; }
  // Wet asphalt: the ball skids far and fast.
  const drag = b.z > 2 ? 0.12 : 0.55;
  b.vx *= (1 - drag * dt);
  b.vy *= (1 - drag * dt);
  b.spin += dt * 9;

  if (b.jurus) {
    b.trail.push({ x: b.x, y: b.y, t: 0 });
    if (b.trail.length > 26) b.trail.shift();
  }
  for (const t of b.trail) t.t += dt;
  b.trail = b.trail.filter((t) => t.t < 0.5);

  // Fence rebound for Pantulan Pagar.
  if (b.fenceBounce) {
    const fb = b.fenceBounce;
    if ((fb.y < 320 && b.y <= fb.y + 6) || (fb.y >= 320 && b.y >= fb.y - 6)) {
      b.fenceBounce = null;
      const dx = fb.target.x - b.x, dy = fb.target.y - b.y;
      const d = Math.hypot(dx, dy) || 1;
      b.vx = (dx / d) * 620; b.vy = (dy / d) * 620;
      g.audio.kick(0.5);
    }
  }

  // Cage walls: the ball bounces, except through the goal mouths.
  const inMouth = Math.abs(b.y - 320) < GOAL_HALF;
  if (b.y < 18) { b.y = 18; b.vy = Math.abs(b.vy) * 0.72; g.audio.bounce(); }
  if (b.y > PITCH_H - 18) { b.y = PITCH_H - 18; b.vy = -Math.abs(b.vy) * 0.72; g.audio.bounce(); }
  if (b.x < 18 && !inMouth) { b.x = 18; b.vx = Math.abs(b.vx) * 0.72; g.audio.bounce(); }
  if (b.x > PITCH_W - 18 && !inMouth) { b.x = PITCH_W - 18; b.vx = -Math.abs(b.vx) * 0.72; g.audio.bounce(); }

  if (goalLineCrossed(g, prevX)) {
    b.vx = 0; b.vy = 0; b.flying = false; b.jurus = false; b.target = null;
    g.audio.goal();
    return;
  }

  // BRICK WALL: with a full meter banked, Tembok catches one shot
  // clean — no roll, no rebound — and launches the counter.
  if (b.flying && b.vx < -200 && brickWallCatch(g, b)) return;

  // Tembok parries a shot on the home goal.
  if (b.flying && homeKeeperSaveCheck(g, b)) {
    parryBall(g, b, 1);
    return;
  }

  // Keeper save: the ball is parried away, the chain survives the shot.
  // A normal shot stopped by Lonceng Besi is stopped by the IRON BELL —
  // and the game says so. Only a full-meter jurus breaks it (above).
  if (b.flying && b.vx > 200 && keeperSaveCheck(g, b)) {
    parryBall(g, b, -1);
    const keeper = g.players.find((p) => p.team === 'away' && p.pos === 'keeper');
    g.world.banner = { text: 'IRON BELL!', sub: 'Lonceng Besi holds — only a full jurus breaks the bell', kind: 'save', t: 0, dur: 1.8 };
    addFloat(g.world, keeper.x, keeper.y - 52, 'IRON BELL!', '#ffd94a');
    addEvent(g.world, 'IRON BELL — LONCENG BESI HOLDS!');
    return;
  }

  // Pass arrival: the receiver traps it.
  if (b.target) {
    const t = b.target;
    if (dist(b.x, b.y, t.x, t.y) < 44) {
      const iron = !!b.ironHead;
      b.target = null;
      b.ironHead = false;
      b.flying = false;
      b.vx = 0; b.vy = 0; b.vz = 0; b.z = 0;
      b.owner = t; t.hasBall = true;
      if (t.team === 'home') {
        if (iron) completeIronPass(w, t.x, t.y);
        else completePass(w, t.x, t.y);
        // MAGNET TOUCH: a pressured reception by Si Pengatur announces
        // itself — his first touch never breaks the chain.
        if (t.team === 'home' && t.num === 8) magnetReception(g, t);
      }
      else g.audio.kick(0.4);
    }
  }

  // Loose ball pickup: nearest player within reach traps it.
  if (!b.owner && !b.target && Math.hypot(b.vx, b.vy) < 260) {
    // MAGNET TOUCH: a loose ball near Si Pengatur snaps to his feet
    // first — however it arrived, his touch never breaks the chain.
    const pengatur = g.players.find((p) => p.team === 'home' && p.num === 8);
    if (pengatur && pengatur.stun <= 0 && dist(pengatur.x, pengatur.y, b.x, b.y) < 80) {
      const awayNear = Math.min(...g.players.filter((p) => p.team === 'away').map((p) => dist(p.x, p.y, b.x, b.y)));
      if (dist(pengatur.x, pengatur.y, b.x, b.y) <= awayNear) {
        const prev = g.players.find((p) => p.hasBall);
        if (prev && prev !== pengatur) prev.hasBall = false;
        b.owner = pengatur; pengatur.hasBall = true;
        b.vx = 0; b.vy = 0; b.vz = 0; b.z = 0; b.flying = false;
        // The name fires when the trap actually saved the ball from
        // an opponent; an uncontested pickup stays quiet.
        if (awayNear < 120) magnetTrap(g, pengatur);
        return;
      }
    }
    let best = null, bd = 44;
    for (const p of g.players) {
      if (p.stun > 0) continue;
      const d = dist(p.x, p.y, b.x, b.y);
      if (d < bd) { bd = d; best = p; }
    }
    if (best) {
      // A steal off the other team burns the chain.
      const prev = g.players.find((p) => p.hasBall);
      if (best.team === 'away') loseBall(w, 'possession lost');
      b.owner = best; best.hasBall = true;
      b.vx = 0; b.vy = 0; b.vz = 0; b.z = 0; b.flying = false;
      if (prev && prev !== best) prev.hasBall = false;
    }
  }

  // Interception: a defender stepping into a pass lane steals it mid-flight.
  // An IRON HEAD pass rides above the lanes — it cannot be cut out.
  // A pass to Si Pengatur cannot be cut out either: MAGNET TOUCH.
  if (b.target && b.target.team === 'home' && !b.ironHead && !(b.target.num === 8)) {
    for (const p of g.players) {
      if (p.team !== 'away' || p.pos === 'keeper') continue;
      if (dist(p.x, p.y, b.x, b.y) < 30 && g.rng() < 0.22) {
        b.target = null; b.flying = false;
        b.owner = p; p.hasBall = true;
        b.vx = 0; b.vy = 0; b.vz = 0; b.z = 0;
        loseBall(w, 'pass cut out by ' + p.name);
        // GHOST PANNA: a steal by Si Licik also drains the bank.
        if (p.num === 5) ghostPanna(g, p.x, p.y, true);
        break;
      }
    }
  }

  // Ball out the back of a goal mouth but wide: bounce it back in play.
  if (b.x < 4 || b.x > PITCH_W - 4) {
    if (!inMouth) { b.x = clamp(b.x, 18, PITCH_W - 18); }
    else if (b.x < -30 || b.x > PITCH_W + 30) {
      b.x = clamp(b.x, 60, PITCH_W - 60);
      b.vx = -b.vx * 0.4;
    }
  }
}
