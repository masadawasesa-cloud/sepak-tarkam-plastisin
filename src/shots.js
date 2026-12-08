// shots.js — the staged, reproducible screenshot scenes behind ?shot=.
// One job: put the real game into a composed late-game state and freeze it,
// so every screenshot is a render of the game's own code, never a mockup.
import { CLOCK_START } from './config.js';
import { resetPositions } from './players.js';

function setClock(w, mmss) {
  const [m, s] = mmss.split(':').map(Number);
  w.clock = m * 60 + s;
}

// Cover: the Tiger Curve is loose, chain high, stoppage running, crowd
// roaring — the composition family of the approved plate-v2 proof frame
// (Ndoro, 8 Dec 10:21): all ten on the diagonal pitch, fireball arcing
// to the painted away goal.
function stageCover(g) {
  g.camSnap = { x: 700, y: 400, z: 1.08 };
  const w = g.world;
  resetPositions(g);
  w.phase = 'play';
  setClock(w, '89:52');
  w.chain = 7; w.maxChain = 7; w.stoppage = 12;
  w.stats.passesDone = 14; w.stats.shots = 3; w.stats.tricksDone = 4;
  const at = (team, num, x, y) => {
    const p = g.players.find((q) => q.team === team && q.num === num);
    p.x = x; p.y = y;
    return p;
  };
  at('home', 1, 24, 320); // Tembok — in his painted goal mouth
  at('home', 4, 300, 265);
  at('home', 8, 375, 460);
  at('home', 7, 450, 140);
  const cap = at('home', 9, 620, 300);
  cap.facing = 0; cap.pose = 'kick';
  at('away', 11, 770, 150);
  at('away', 5, 845, 420);
  at('away', 3, 1050, 215);
  at('away', 10, 1020, 445);
  const bell = at('away', 1, 1108, 330);
  bell.dive = 0.5; bell.diveDir = 1;
  // Facing discipline for staged frames: a sprite flipped by facing
  // also flips its painted jersey number (a mirrored 5 reads as 2).
  // Every player faces the play to the right, so all numbers read as
  // painted: home 1-4-7-8-9, away 1-3-5-11-10.
  for (const p of g.players) p.facing = 0;
  // Si Pelari turns to face the play: 11 is mirror-safe.
  const b = g.ball;
  b.owner = null; b.flying = true; b.jurus = true;
  b.x = 995; b.y = 305; b.z = 30; b.vx = 900; b.vy = -40; b.vz = 110; b.curve = -160;
  b.trail = [];
  for (let i = 0; i < 26; i++) {
    const f = i / 25;
    b.trail.push({ x: 995 - f * 355, y: 305 - Math.sin(f * Math.PI) * 105 * (1 - f * 0.2) + f * 6, t: f * 0.45 });
  }
  // The popup steps left of the ball-keeper axis and out of TIME
  // LEFT's column: one dominant element per column (Ndoro's note).
  w.banner = { text: 'TIGER CURVE!', sub: 'The ball becomes a fireball — no keeper stops it', kind: 'jurus', t: 0.2, dur: 99, dx: -215, dy: 6 };
  w.events.unshift({ text: 'PASS +2s — CHAIN x7', t: 0 });
  w.events.unshift({ text: 'RAINBOW FLICK +2 CHAIN', t: 0 });
  w.events.unshift({ text: 'JURUS READY — TIGER CURVE!', t: 0 });
  w.frozen = true;
}

// Signature jurus: Kaki Kilat mid-WHIRLWIND LEGS, spinning past a
// stunned Si Licik — the named move must read in the frame (Ndoro
// 04:09: one shot is a signature jurus moment, name in HUD/log).
function stageTrick(g) {
  g.camSnap = { x: 580, y: 330, z: 1.3 };
  const w = g.world;
  resetPositions(g);
  w.phase = 'play';
  setClock(w, '89:41');
  w.chain = 5; w.maxChain = 5; w.stoppage = 8;
  w.stats.passesDone = 9; w.stats.tricksDone = 3;
  const at = (team, num, x, y) => {
    const p = g.players.find((q) => q.team === team && q.num === num);
    p.x = x; p.y = y;
    return p;
  };
  at('home', 1, 24, 320);
  at('home', 4, 300, 300);
  at('home', 8, 215, 380);
  const kilat = at('home', 7, 560, 240);
  kilat.hasBall = true; kilat.spinT = 0.4; kilat.trickT = 0.6; kilat.trickName = 'WHIRLWIND LEGS';
  at('home', 9, 385, 485);
  at('away', 11, 715, 205);
  const foe = at('away', 5, 430, 300);
  foe.stun = 1.5;
  at('away', 3, 880, 300);
  at('away', 10, 980, 420);
  at('away', 1, 1108, 330);
  for (const p of g.players) p.facing = 0;
  // Si Pelari turns to face the play: 11 is mirror-safe.
  const b = g.ball;
  b.owner = kilat; b.x = kilat.x + 16; b.y = kilat.y; b.z = 0;
  w.banner = { text: 'WHIRLWIND LEGS!', sub: 'Kaki Kilat spins past his man — +2 CHAIN', kind: 'jurus', t: 0.2, dur: 99 };
  w.floats.push({ x: kilat.x, y: kilat.y - 52, text: 'WHIRLWIND LEGS +2', color: '#ffd94a', t: 0.1, dur: 99 });
  w.events.unshift({ text: 'PASS +2s — CHAIN x3', t: 0 });
  w.events.unshift({ text: 'WHIRLWIND LEGS +2 CHAIN — KAKI KILAT', t: 0 });
  w.frozen = true;
}

// Wide: match flow in one frame — both painted goals, both teams,
// ball in play, scoreboard and clock readable.
function stageWide(g) {
  g.camSnap = { x: 690, y: 395, z: 1.12 };
  const w = g.world;
  resetPositions(g);
  w.phase = 'play';
  setClock(w, '89:31');
  w.chain = 3; w.maxChain = 4; w.stoppage = 6;
  w.stats.passesDone = 6;
  const at = (team, num, x, y) => {
    const p = g.players.find((q) => q.team === team && q.num === num);
    p.x = x; p.y = y;
    return p;
  };
  at('home', 1, 24, 320); // Tembok — in his painted goal mouth
  at('home', 4, 280, 240);
  at('home', 8, 330, 470);
  at('home', 7, 520, 170);
  const cap = at('home', 9, 620, 300);
  cap.hasBall = true;
  at('away', 11, 760, 140);
  at('away', 5, 545, 330);
  at('away', 3, 845, 215);
  at('away', 10, 700, 470);
  at('away', 1, 1108, 330);
  for (const p of g.players) p.facing = 0;
  // Si Pelari turns to face the play: 11 is mirror-safe.
  const b = g.ball;
  b.owner = cap; b.x = cap.x + 16; b.y = cap.y;
  w.events.unshift({ text: 'PASS +2s — CHAIN x3', t: 0 });
  g.camera.wide = true;
  w.frozen = true;
}

// End: the full-time screen after the comeback, 2-1, with the stats.
function stageEnd(g) {
  g.camSnap = { x: 640, y: 360, z: 1 };
  const w = g.world;
  w.phase = 'fulltime';
  w.endKind = 'comeback';
  w.score = { home: 2, away: 1 };
  w.clock = 90 * 60;
  w.stoppage = 0;
  w.chain = 0; w.maxChain = 8;
  w.stats = { passes: 18, passesDone: 18, shots: 6, tricks: 5, tricksDone: 5, tackles: 3 };
  w.style = 23;
  w.goalChain = [{ team: 'home', chain: 6 }, { team: 'home', chain: 8 }];
  for (const p of g.players) p.facing = 0;
  w.frozen = true;
}

export const SHOTS = { cover: stageCover, trick: stageTrick, wide: stageWide, end: stageEnd, proof: stageCover };

export function applyShot(g, name) {
  const fn = SHOTS[name];
  if (!fn) return false;
  fn(g);
  return true;
}

// Dev hook for scripted playthroughs: current state as plain text.
export function stateText(g) {
  const w = g.world;
  const carrier = g.players.find((p) => p.hasBall);
  return [
    `phase=${w.phase}`,
    `clock=${w.clock.toFixed(1)}`,
    `score=${w.score.home}-${w.score.away}`,
    `chain=${w.chain} stoppage=${w.stoppage}`,
    `ball=${g.ball.x.toFixed(0)},${g.ball.y.toFixed(0)} owner=${carrier ? carrier.name : 'loose'}`,
    `players=${g.players.map((p) => `${p.name}@${p.x.toFixed(0)},${p.y.toFixed(0)}`).join(' ')}`,
  ].join('\n');
}
