// tricks.js — the 8 locked tricks. One job: a trick key either beats the
// defender in front of you (chain up, defender stunned, crowd erupts) or
// whiffs (nothing gained, a beat lost). Values are the dossier's, verbatim.
import { TRICKS } from './config.js';
import { dist } from './random.js';
import { completeTrick } from './world.js';
import { tryWhirlwind } from './jurus.js';

export function trickByKey(key) { return TRICKS.find((t) => t.key === key) || null; }

// The nearest defender the trick has to beat.
function nearestDefender(g, p) {
  let best = null, bd = 100;
  for (const q of g.players) {
    if (q.team === p.team || q.pos === 'keeper') continue;
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < bd) { bd = d; best = q; }
  }
  return best;
}

export function tryTrick(g, trick) {
  const w = g.world;
  const p = g.controlled;
  if (!p || !p.hasBall) return;
  if (p.trickCd > 0) return;
  // A signature owner with the chain burning does his named jurus
  // instead of a basic trick (dossier §10).
  if (tryWhirlwind(g)) return;
  p.trickCd = 2.2;
  w.stats.tricks += 1;
  const foe = nearestDefender(g, p);
  if (!foe) {
    // No defender to beat: the move is showboating, the chain does not move.
    p.trickT = 0.6; p.trickName = trick.name;
    w.events.unshift({ text: `${trick.name} — no defender to beat`, t: w.time });
    return;
  }
  // A defender read it: the ball is gone and the chain burns.
  const read = g.rng() < 0.18;
  if (read) {
    p.hasBall = false;
    g.ball.owner = foe; foe.hasBall = true;
    g.ball.x = foe.x; g.ball.y = foe.y;
    w.chain = 0;
    w.banner = { text: 'READ!', sub: `${foe.name} saw the ${trick.name} coming — chain lost`, kind: 'bad', t: 0, dur: 1.6 };
    g.audio.steal();
    return;
  }
  // It worked: the defender is beaten and left standing.
  foe.stun = 1.5;
  foe.x += (foe.x - p.x) * 0.12;
  foe.y += (foe.y - p.y) * 0.12;
  p.trickT = 0.7; p.trickName = trick.name;
  p.dashX = (foe.x - p.x); p.dashY = (foe.y - p.y);
  completeTrick(w, trick, p.x, p.y);
  g.effects.push({
    kind: trick.fx, x: p.x, y: p.y, t: 0, dur: trick.fx === 'rainbow' ? 0.9 : 0.6,
  });
  if (trick.name === 'PANNA') {
    w.banner = { text: 'PANNA!', sub: 'Through the legs — the fence goes wild', kind: 'goal', t: 0, dur: 1.4 };
  }
  g.audio.trick();
}

export function updateTrickCooldowns(g, dt) {
  for (const p of g.players) p.trickCd = Math.max(0, (p.trickCd || 0) - dt);
}
