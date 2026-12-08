// players.js — the ten kampung players: movement, stamina, AI brains,
// tackles and the keepers. One job: who moves where, and who has the ball.
import { PITCH_W, PITCH_H, ROSTER, GOAL_HALF } from './config.js';
import { clamp, dist, range } from './random.js';
import { loseBall, addEvent, addFloat, showBanner } from './world.js';
import { isSikut, isLicik, isPamer, ghostPanna } from './jurus.js';

const HOME_ZONES = [
  { x: 70, y: 320 }, { x: 330, y: 320 }, { x: 620, y: 190 },
  { x: 620, y: 450 }, { x: 860, y: 320 },
];
const AWAY_ZONES = [
  { x: 1105, y: 320 }, { x: 880, y: 180 }, { x: 880, y: 460 },
  { x: 600, y: 320 }, { x: 340, y: 320 },
];

export function createPlayers(rng) {
  const list = [];
  for (const team of ['home', 'away']) {
    const zones = team === 'home' ? HOME_ZONES : AWAY_ZONES;
    ROSTER[team].forEach((r, i) => {
      list.push({
        team, idx: i, name: r.name, role: r.role, num: r.num,
        pos: r.pos, captain: !!r.captain,
        x: zones[i].x, y: zones[i].y, zoneX: zones[i].x, zoneY: zones[i].y,
        vx: 0, vy: 0, facing: team === 'home' ? 0 : Math.PI,
        speed: r.pos === 'keeper' ? 165 : 205,
        stamina: 100, sprinting: false,
        stun: 0, trickT: 0, trickName: '', runPhase: rng() * 6,
        tackleCd: 0, shootCd: 0, passCd: 0, dive: 0, diveDir: 0,
        hasBall: false, kickFlash: 0,
      });
    });
  }
  return list;
}

export function teamOf(list, team) { return list.filter((p) => p.team === team); }
export function keeperOf(list, team) { return list.find((p) => p.team === team && p.pos === 'keeper'); }
export function ballCarrier(list) { return list.find((p) => p.hasBall) || null; }

function moveToward(p, tx, ty, speed, dt) {
  const d = dist(p.x, p.y, tx, ty);
  if (d < 4) { p.vx *= 0.8; p.vy *= 0.8; return; }
  const s = Math.min(speed, d * 4);
  p.vx = ((tx - p.x) / d) * s;
  p.vy = ((ty - p.y) / d) * s;
  // Sticky facing (same rule as the render): only a real movement
  // direction (>20 units/s) may turn the player; sub-threshold drift
  // keeps the previous facing instead of jittering it every frame.
  if (Math.hypot(p.vx, p.vy) > 20) p.facing = Math.atan2(p.vy, p.vx);
}

function clampPitch(p) {
  p.x = clamp(p.x, 26, PITCH_W - 26);
  p.y = clamp(p.y, 26, PITCH_H - 26);
}

function separate(list) {
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      const d = dist(a.x, a.y, b.x, b.y);
      if (d > 0.01 && d < 44) {
        const push = (44 - d) / 2;
        const nx = (b.x - a.x) / d, ny = (b.y - a.y) / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }
}

// The player the human drives: nearest home player to the ball.
export function controlledPlayer(g) {
  const home = teamOf(g.players, 'home').filter((p) => p.pos !== 'keeper');
  let best = home[0], bd = Infinity;
  for (const p of home) {
    const d = dist(p.x, p.y, g.ball.x, g.ball.y);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

function updateHuman(g, p, dt) {
  const inp = g.input;
  let mx = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
  let my = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
  const mag = Math.hypot(mx, my);
  if (mag > 0) { mx /= mag; my /= mag; }
  p.sprinting = inp.sprint && p.stamina > 5 && mag > 0;
  const speed = p.speed * (p.sprinting ? 1.38 : 1) * (p.stun > 0 ? 0.3 : 1);
  p.vx = mx * speed; p.vy = my * speed;
  if (mag > 0) p.facing = Math.atan2(my, mx);
  if (p.sprinting) p.stamina = Math.max(0, p.stamina - 30 * dt);
  else p.stamina = Math.min(100, p.stamina + 16 * dt);
  p.x += p.vx * dt; p.y += p.vy * dt;
  clampPitch(p);
}

function updateTeammate(g, p, dt) {
  const ball = g.ball;
  const carrier = ballCarrier(g.players);
  // Drift the zone toward the ball so support lanes stay alive.
  const zx = p.zoneX + (ball.x - 600) * 0.28;
  const zy = p.zoneY + (ball.y - 320) * 0.30;
  let tx = zx, ty = zy, speed = p.speed * 0.72;
  if (carrier && carrier.team === 'home' && p.hasBall === false) {
    // Spread out: push away from the carrier a little, stay goal-side open.
    const d = dist(p.x, p.y, carrier.x, carrier.y);
    if (d < 130) { tx = p.x + (p.x - carrier.x) * 0.4; ty = p.y + (p.y - carrier.y) * 0.4; }
  }
  if (ball.owner === null && !carrier) {
    // Loose ball: nearest outfielder chases it.
    const home = teamOf(g.players, 'home').filter((q) => q.pos !== 'keeper' && q !== g.controlled);
    const nearest = home.reduce((a, q) => (dist(q.x, q.y, ball.x, ball.y) < dist(a.x, a.y, ball.x, ball.y) ? q : a), home[0]);
    if (nearest === p) { tx = ball.x; ty = ball.y; speed = p.speed; }
  }
  moveToward(p, tx, ty, speed, dt);
  p.x += p.vx * dt; p.y += p.vy * dt;
  clampPitch(p);
}

function updateOpponent(g, p, dt) {
  const ball = g.ball;
  const carrier = ballCarrier(g.players);
  const isKeeper = p.pos === 'keeper';
  if (isKeeper) { updateKeeper(g, p, dt, 'away'); return; }
  if (carrier && carrier.team === 'away') {
    // Away has it: support the carrier, push up the pitch.
    const zx = p.zoneX + (ball.x - 600) * 0.3;
    const zy = p.zoneY + (ball.y - 320) * 0.3;
    moveToward(p, zx, zy, p.speed * 0.7, dt);
  } else if (carrier && carrier.team === 'home') {
    // Press! The two nearest outfielders hunt the carrier.
    const foes = teamOf(g.players, 'away').filter((q) => q.pos !== 'keeper')
      .sort((a, b) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b.x, b.y, carrier.x, carrier.y));
    if (foes[0] === p || foes[1] === p) {
      moveToward(p, carrier.x, carrier.y, p.speed * 0.98, dt);
    } else {
      moveToward(p, p.zoneX + (ball.x - 600) * 0.25, p.zoneY, p.speed * 0.7, dt);
    }
  } else {
    moveToward(p, ball.x, ball.y, p.speed * 0.9, dt);
  }
  p.x += p.vx * dt; p.y += p.vy * dt;
  clampPitch(p);
  // Tackle: close in on the carrier and the ball can change hands.
  // BRASS ELBOW: Si Tukang Sikut's shoulder duel NEVER loses — his
  // tackles always win and leave the carrier stunned.
  // GHOST PANNA: a steal by Si Licik also drains the stoppage bank.
  if (carrier && carrier.team === 'home' && p.tackleCd <= 0) {
    if (dist(p.x, p.y, carrier.x, carrier.y) < 40) {
      p.tackleCd = 1.4;
      const elbow = isSikut(p);
      if (elbow || g.rng() < 0.5) {
        carrier.hasBall = false;
        g.ball.owner = p;
        p.hasBall = true;
        g.ball.x = p.x; g.ball.y = p.y;
        loseBall(g.world, 'tackled by ' + p.name);
        g.world.stats.tackles += 1;
        if (elbow) {
          carrier.stun = 0.9;
          showBanner(g.world, 'BRASS ELBOW!', 'Si Tukang Sikut wins the shoulder duel — every time', 'bad', 1.6);
          addFloat(g.world, p.x, p.y - 52, 'BRASS ELBOW!', '#ffd94a');
          addEvent(g.world, 'BRASS ELBOW — SIKUT TAKES THE BALL');
        } else if (isLicik(p)) {
          ghostPanna(g, p.x, p.y, false);
        }
      } else {
        carrier.stun = 0.35;
      }
    }
  }
}

function updateKeeper(g, p, dt, team) {
  const ball = g.ball;
  const gx = team === 'home' ? 46 : PITCH_W - 46;
  const diving = ball.flying && ((team === 'home' && ball.vx < -260) || (team === 'away' && ball.vx > 260));
  let ty = 320 + (ball.y - 320) * 0.25;
  let tx = gx + (team === 'home' ? 14 : -14);
  if (diving) {
    // Dive toward the ball's line — but a dive is a guess, with real error.
    if (p.dive <= 0) p.diveErr = (g.rng() - 0.5) * 150;
    ty = clamp(ball.y + ball.vy * 0.12 + (p.diveErr || 0), 320 - GOAL_HALF, 320 + GOAL_HALF);
    tx = gx + (team === 'home' ? -6 : 6);
    p.dive = Math.max(p.dive, 0.5);
    p.diveDir = ball.y > p.y ? 1 : -1;
  }
  moveToward(p, tx, ty, p.speed, dt);
  p.x += p.vx * dt; p.y += p.vy * dt;
  p.x = clamp(p.x, 20, PITCH_W - 20);
  p.y = clamp(p.y, 320 - GOAL_HALF - 30, 320 + GOAL_HALF + 30);
}

export function updatePlayers(g, dt) {
  const w = g.world;
  if (w.phase !== 'play' || w.frozen) {
    for (const p of g.players) { p.runPhase += dt * 2; }
    return;
  }
  g.controlled = controlledPlayer(g);
  for (const p of g.players) {
    p.tackleCd = Math.max(0, p.tackleCd - dt);
    p.shootCd = Math.max(0, p.shootCd - dt);
    p.passCd = Math.max(0, p.passCd - dt);
    p.stun = Math.max(0, p.stun - dt);
    p.dive = Math.max(0, p.dive - dt);
    p.trickT = Math.max(0, p.trickT - dt);
    p.kickFlash = Math.max(0, p.kickFlash - dt);
    p.runPhase += dt * (Math.hypot(p.vx, p.vy) > 20 ? 11 : 2);
    if (p.stun > 0) { p.x += p.vx * dt * 0.2; p.y += p.vy * dt * 0.2; continue; }
    if (p === g.controlled) updateHuman(g, p, dt);
    else if (p.team === 'home') {
      if (p.pos === 'keeper') updateKeeper(g, p, dt, 'home');
      else updateTeammate(g, p, dt);
    } else updateOpponent(g, p, dt);
  }
  separate(g.players);
  // Away carrier brains: dribble, pass under pressure, shoot in range.
  const carrier = ballCarrier(g.players);
  if (carrier && carrier.team === 'away' && carrier.pos !== 'keeper') {
    awayCarrierBrain(g, carrier, dt);
  }
}

function awayCarrierBrain(g, carrier, dt) {
  const ball = g.ball;
  const goalX = 0, goalY = 320;
  const dGoal = dist(carrier.x, carrier.y, goalX, goalY);
  const pressers = teamOf(g.players, 'home').filter((p) => p.pos !== 'keeper' && dist(p.x, p.y, carrier.x, carrier.y) < 90);
  carrier.passCd -= dt;
  // GOLDEN BICYCLE — Si Pamer shoots from anywhere in the final third:
  // a full bicycle kick, huge style, wilder aim than an honest shot.
  if (isPamer(carrier) && dGoal < 430 && carrier.shootCd <= 0) {
    carrier.shootCd = 3.8;
    carrier.kickFlash = 0.35;
    g.world.style += 4;
    showBanner(g.world, 'GOLDEN BICYCLE!', 'Si Pamer attempts the impossible — from anywhere', 'jurus', 1.7);
    addFloat(g.world, carrier.x, carrier.y - 52, 'GOLDEN BICYCLE!', '#ffd94a');
    addEvent(g.world, 'GOLDEN BICYCLE — SI PAMER FLIES!');
    g.shootBall(carrier, goalX, goalY + range(g.rng, -175, 175), 0.72, 0);
    return;
  }
  if (dGoal < 260 && carrier.shootCd <= 0) {
    carrier.shootCd = 3.4;
    g.shootBall(carrier, goalX, goalY + range(g.rng, -85, 85), 0.55, 0);
    return;
  }
  if (pressers.length >= 2 && carrier.passCd <= 0) {
    carrier.passCd = 1.6;
    const mates = teamOf(g.players, 'away').filter((p) => p !== carrier && p.pos !== 'keeper');
    const target = mates.reduce((a, q) => (q.x < a.x ? q : a), mates[0]);
    g.passBall(carrier, target);
    return;
  }
  // Dribble up the pitch, weaving a little.
  // LIGHTNING HEEL: while Si Pelari's burst burns he runs one straight
  // line at nearly double pace — no weave, no mercy.
  const bursting = (carrier.burstT || 0) > 0;
  const weave = bursting ? 0 : Math.sin(g.world.time * 1.7 + carrier.idx) * 40;
  moveToward(carrier, goalX + 40, clamp(goalY + weave, 120, 520), carrier.speed * (bursting ? 1.75 : 0.85), dt);
  carrier.x += carrier.vx * dt; carrier.y += carrier.vy * dt;
  clampPitch(carrier);
}

export function resetPositions(g) {
  const zones = { home: HOME_ZONES, away: AWAY_ZONES };
  for (const p of g.players) {
    const z = zones[p.team][p.idx];
    p.x = z.x; p.y = z.y; p.zoneX = z.x; p.zoneY = z.y;
    p.vx = 0; p.vy = 0; p.stun = 0; p.dive = 0; p.hasBall = false;
    p.facing = p.team === 'home' ? 0 : Math.PI;
  }
  // Kick-off: captain has the ball at centre.
  const cap = g.players.find((p) => p.team === 'home' && p.captain);
  cap.x = 560; cap.y = 320;
  const striker = g.players.find((p) => p.team === 'away' && p.pos === 'striker');
  striker.x = 660; striker.y = 320;
  cap.hasBall = true;
  g.ball.owner = cap;
  g.ball.x = cap.x + 16; g.ball.y = cap.y;
  g.ball.vx = 0; g.ball.vy = 0; g.ball.flying = false; g.ball.z = 0;
}

// FACING — decided here, in the update phase (Master Prompt v3 §5 code
// contract), never in the renderer. Targets follow the locked role
// semantics (v2 §5, Ndoro's orders of 8 Dec): a keeper facing a shot
// reads its trajectory; defenders and near-ball players read the
// carrier/ball (loose ball: its intercept); the carrier and his
// support read the goal they attack; everyone else follows movement.
// Mechanics: a 24-world-unit dead zone on the target plus a 0.25 s
// lock after every turn — a sprite can never flip-flop per frame.
// render.js only reads p.faceRight.
export function updateFacingAll(g) {
  const w = g.world, b = g.ball, t = w.time;
  for (const p of g.players) {
    if (p.faceRight === undefined) p.faceRight = p.team === 'home';
    let tx;
    if (p.pos === 'keeper') {
      if (!b.owner && b.flying) {
        const goalX = p.team === 'home' ? 0 : PITCH_W;
        const toward = (goalX - b.x) * (b.vx || 0) > 0;
        tx = toward ? clamp(b.x + (b.vx || 0) * 0.35, 0, PITCH_W) : b.x;
      } else tx = b.owner ? b.owner.x : b.x;
    } else if (b.owner === p) tx = p.team === 'home' ? PITCH_W : 0;
    else if (b.owner) tx = b.owner.team !== p.team ? b.owner.x : (p.team === 'home' ? PITCH_W : 0);
    else if (Math.abs(b.x - p.x) < 300 && Math.abs(b.y - p.y) < 300) {
      const sp = Math.hypot(b.vx || 0, b.vy || 0);
      if (b.flying && sp > 1) {
        const tLead = clamp(dist(p.x, p.y, b.x, b.y) / sp, 0, 0.35);
        tx = b.x + (b.vx || 0) * tLead;
      } else tx = b.x;
    } else tx = p.x + (Math.abs(p.vx || 0) > 5 ? p.vx : (p.team === 'home' ? 60 : -60));
    const dx = tx - p.x;
    if (Math.abs(dx) <= 24) continue;           // dead zone
    if (t < (p.faceLockUntil || 0)) continue;   // hysteresis lock
    const want = dx > 0;
    if (want !== p.faceRight) {
      p.faceRight = want;
      p.faceLockUntil = t + 0.25;
    }
  }
}
