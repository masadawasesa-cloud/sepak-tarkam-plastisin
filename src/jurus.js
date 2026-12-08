// SPDX-License-Identifier: MIT
// jurus.js — dossier §10: the signature abilities. One job: the named
// Shaolin moves that belong to specific players and open with the chain.
// These sit ON TOP of the 8 basic tricks — the chain/meter rules do not
// change; a signature move is simply what happens when its owner, with
// the chain already burning, does the thing only he can do.
//
//   Kaki Kilat  (KaliGesing wing, #7)    — WHIRLWIND LEGS
//   Kepala Besi (KaliGesing defender #4) — IRON HEAD
//   Kapten      (KaliGesing striker #9) — TIGER CURVE (in ball.js)
//   Lonceng Besi (KaliUrang keeper #1)   — IRON BELL (in ball.js)
//   Tembok (GK #1) BRICK WALL · Si Pengatur (#8) MAGNET TOUCH ·
//   Sikut (#3) BRASS ELBOW · Licik (#5) GHOST PANNA ·
//   Pelari (#11) LIGHTNING HEEL · Pamer (#10) GOLDEN BICYCLE
//   — all ten players own one (Ndoro's ruling, Shaolin Soccer style).
//
// Every firing prints its NAME — banner, event feed and a float — so the
// move reads in a screenshot, not just in the code.
import { PASS_STOPPAGE } from './config.js';
import { dist, clamp } from './random.js';
import { addEvent, addFloat, showBanner } from './world.js';
import { passBall } from './ball.js';

export const JURUS_UNLOCK_CHAIN = 2; // the chain must be burning first
const WHIRLWIND_CD = 6;
const IRON_HEAD_CD = 8;
const IRON_HEAD_MIN_DIST = 260; // it is a LONG pass or it is just a pass

export function isKakiKilat(p) { return p.team === 'home' && p.num === 7; }
export function isKepalaBesi(p) { return p.team === 'home' && p.num === 4; }
export function isPengatur(p) { return p.team === 'home' && p.num === 8; }
export function isTembok(p) { return p.team === 'home' && p.num === 1; }
export function isSikut(p) { return p.team === 'away' && p.num === 3; }
export function isLicik(p) { return p.team === 'away' && p.num === 5; }
export function isPelari(p) { return p.team === 'away' && p.num === 11; }
export function isPamer(p) { return p.team === 'away' && p.num === 10; }

export function updateJurus(g, dt) {
  for (const p of g.players) {
    p.jurusCd = Math.max(0, (p.jurusCd || 0) - dt);
    p.spinT = Math.max(0, (p.spinT || 0) - dt);
    p.burstT = Math.max(0, (p.burstT || 0) - dt);
    p.burstCd = Math.max(0, (p.burstCd || 0) - dt);
  }
  updateLightningHeel(g, dt);
}

// LIGHTNING HEEL — Si Pelari, carrying the ball with a defender close
// ahead, detonates into a straight-line burst and leaves lightning
// behind him. The burst itself is applied in players.js (burstT speed).
function updateLightningHeel(g, dt) {
  const w = g.world;
  const pelari = g.players.find((p) => isPelari(p));
  if (!pelari) return;
  if ((pelari.burstT || 0) > 0) {
    pelari.burstFx = (pelari.burstFx || 0) - dt;
    if (pelari.burstFx <= 0) {
      pelari.burstFx = 0.13;
      addFloat(w, pelari.x - Math.cos(pelari.facing) * 26, pelari.y - Math.sin(pelari.facing) * 26, '⚡', '#aee7ff');
    }
    return;
  }
  if (!pelari.hasBall || (pelari.burstCd || 0) > 0 || w.phase !== 'play') return;
  const presser = g.players.some((q) => q.team === 'home' && q.pos !== 'keeper' && dist(pelari.x, pelari.y, q.x, q.y) < 150);
  if (!presser) return;
  pelari.burstT = 0.8;
  pelari.burstCd = 5;
  pelari.burstFx = 0;
  showBanner(w, 'LIGHTNING HEEL!', 'Si Pelari detonates down the line', 'jurus', 1.5);
  addFloat(w, pelari.x, pelari.y - 52, 'LIGHTNING HEEL!', '#aee7ff');
  addEvent(w, 'LIGHTNING HEEL — SI PELARI BURNS PAST');
}

// BRICK WALL — Tembok, once per full meter: a shot on his goal is
// CAUGHT, clean, no matter its pace, and he launches the counter at
// once. Called from ball.js before the ordinary home-keeper save roll.
export function brickWallCatch(g, b) {
  const w = g.world;
  if (!w.brickWall) return false;
  const keeper = g.players.find((p) => isTembok(p));
  if (!keeper || Math.abs(keeper.y - b.y) > 82 || b.x > 380) return false;
  w.brickWall = false;
  w.brickWallUsed = true;
  b.flying = false; b.jurus = false; b.ironHead = false; b.target = null;
  b.vx = 0; b.vy = 0; b.vz = 0; b.z = 0;
  keeper.hasBall = true; b.owner = keeper;
  showBanner(w, 'BRICK WALL!', 'Tembok swallows a full shot whole — one per fill', 'save', 1.9);
  addFloat(w, keeper.x, keeper.y - 56, 'BRICK WALL!', '#ffd94a');
  addEvent(w, 'BRICK WALL — TEMBOK CATCHES IT CLEAN');
  g.audio.save();
  // The wall starts the counter immediately: launch to the furthest
  // home outfielder.
  const mates = g.players.filter((p) => p.team === 'home' && p.pos !== 'keeper');
  const target = mates.reduce((a2, q) => (q.x > a2.x ? q : a2), mates[0]);
  passBall(g, keeper, target, false);
  return true;
}

// GHOST PANNA — Si Licik steals (interception or tackle): the ball goes
// through the legs, the home chain is cut AND the stoppage bank drains.
// loseBall (chain burn) is applied by the caller as usual.
export function ghostPanna(g, x, y, big) {
  const w = g.world;
  const drained = Math.min(3, w.stoppage);
  w.stoppage -= drained;
  if (big) showBanner(w, 'GHOST PANNA!', `Si Licik ghosts through — chain cut, ${drained}s drained`, 'bad', 1.8);
  addFloat(w, x, y - 52, 'GHOST PANNA!', '#c9a7ff');
  addEvent(w, `GHOST PANNA — CHAIN CUT, -${drained}s`);
}

// MAGNET TOUCH — Si Pengatur's first touch never breaks the chain:
// passes to him cannot be cut out (ball.js checks his number), loose
// balls near him snap to his feet however fast they arrive, and a
// pressured reception announces itself.
export function magnetTrap(g, pengatur) {
  const w = g.world;
  addFloat(w, pengatur.x, pengatur.y - 52, 'MAGNET TOUCH!', '#7ee7ff');
  addEvent(w, 'MAGNET TOUCH — THE BALL STICKS TO SI PENGATUR');
}

export function magnetReception(g, pengatur) {
  if ((pengatur.jurusCd || 0) > 0) return;
  const pressed = g.players.some((q) => q.team === 'away' && q.pos !== 'keeper' && dist(pengatur.x, pengatur.y, q.x, q.y) < 75);
  if (!pressed) return;
  pengatur.jurusCd = 4;
  magnetTrap(g, pengatur);
}

function nearestFoe(g, p, maxD) {
  let best = null, bd = maxD;
  for (const q of g.players) {
    if (q.team === p.team || q.pos === 'keeper') continue;
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < bd) { bd = d; best = q; }
  }
  return best;
}

// WHIRLWIND LEGS — Kaki Kilat, with the ball and a man to beat, spins
// through him instead of playing a basic trick: the defender is left
// stunned, the carrier bursts past, +2 chain. Never read, never missed —
// it is a signature, rationed by its cooldown and the chain unlock.
export function tryWhirlwind(g) {
  const w = g.world;
  const p = g.controlled;
  if (!p || !p.hasBall || !isKakiKilat(p)) return false;
  if (w.chain < JURUS_UNLOCK_CHAIN || (p.jurusCd || 0) > 0) return false;
  const foe = nearestFoe(g, p, 120);
  if (!foe) return false;
  foe.stun = 1.2;
  // Burst past the man, along the line through him.
  const dx = foe.x - p.x, dy = foe.y - p.y;
  const d = Math.hypot(dx, dy) || 1;
  p.x = clamp(p.x + (dx / d) * 88, 30, 1170);
  p.y = clamp(p.y + (dy / d) * 88, 30, 610);
  p.facing = Math.atan2(dy, dx);
  p.spinT = 0.55;
  p.trickT = 0.7;
  p.trickName = 'WHIRLWIND LEGS';
  p.trickCd = 2.2;
  p.jurusCd = WHIRLWIND_CD;
  w.chain += 2;
  w.maxChain = Math.max(w.maxChain, w.chain);
  w.style += 2;
  w.stats.tricksDone += 1;
  showBanner(w, 'WHIRLWIND LEGS!', 'Kaki Kilat spins past his man — +2 CHAIN', 'jurus', 1.8);
  addFloat(w, p.x, p.y - 52, 'WHIRLWIND LEGS +2', '#ffd94a');
  addEvent(w, 'WHIRLWIND LEGS +2 CHAIN — KAKI KILAT');
  g.audio.trick();
  return true;
}

// IRON HEAD — Kepala Besi, launching a long pass: the header rides a
// shockwave arc that no opponent can cut out, and it lands for +2 chain.
// Returns true when the pass went out as an Iron Head.
export function tryIronHeadPass(g, from, target) {
  const w = g.world;
  if (!isKepalaBesi(from)) return false;
  if (w.chain < JURUS_UNLOCK_CHAIN || (from.jurusCd || 0) > 0) return false;
  if (dist(from.x, from.y, target.x, target.y) < IRON_HEAD_MIN_DIST) return false;
  passBall(g, from, target, false);
  const b = g.ball;
  b.ironHead = true;
  b.vz = 380; // the shockwave arc — it travels ABOVE the cut-out lanes
  b.vx *= 1.22; b.vy *= 1.22;
  from.jurusCd = IRON_HEAD_CD;
  from.kickFlash = 0.35;
  showBanner(w, 'IRON HEAD!', 'Kepala Besi launches it — no one cuts this out', 'jurus', 1.6);
  addFloat(w, from.x, from.y - 52, 'IRON HEAD!', '#ffd94a');
  addEvent(w, 'IRON HEAD — KEPALA BESI LAUNCHES IT');
  return true;
}
