// world.js — the match itself: clock, chain, stoppage, goals, endings.
// One job: the facts of the match. Physics lives in ball.js, brains in players.js.
import {
  CLOCK_START, CLOCK_END, CLOCK_RATE, PASS_STOPPAGE, JURUS_CHAIN,
} from './config.js';
import { clamp, fmtClock, fmtStoppage } from './random.js';

export function createWorld(seed) {
  return {
    seed,
    phase: 'title', // title | play | goal | fulltime
    phaseT: 0,
    clock: CLOCK_START, // game-seconds, 89:00 -> 90:00
    stoppage: 0, // earned stoppage seconds (the bank the chain builds)
    chain: 0,
    maxChain: 0,
    score: { home: 0, away: 1 }, // always down 0-1 at kick-off
    goalChain: [], // chain value each goal was scored with
    stats: { passes: 0, passesDone: 0, shots: 0, tricks: 0, tricksDone: 0, tackles: 0 },
    style: 0, // style points: trick chains + goal chain values
    banner: null, // { text, sub, t, dur, kind }
    floats: [], // floating +2s / +chain texts in world space
    events: [], // { kind, text, t } — the live event feed the HUD prints
    lastScorer: null,
    endKind: null, // comeback | draw | loss
    frozen: false, // staged shots freeze the match
    time: 0,
    brickWall: false, // Tembok's BRICK WALL armed (one guaranteed catch)
    brickWallUsed: false, // ... spent until the chain drops and refills
  };
}

// Seconds of play left, in game-seconds: clock to 90:00 plus the stoppage bank.
export function timeLeft(w) {
  return Math.max(0, (CLOCK_END - w.clock) + w.stoppage);
}

export function jurusReady(w) { return w.chain >= JURUS_CHAIN; }
export function jurusFill(w) { return clamp(w.chain / JURUS_CHAIN, 0, 1); }

export function addEvent(w, text) {
  w.events.unshift({ text, t: w.time });
  if (w.events.length > 5) w.events.pop();
}

export function addFloat(w, x, y, text, color) {
  w.floats.push({ x, y, text, color: color || '#ffd94a', t: 0, dur: 1.1 });
}

export function showBanner(w, text, sub, kind, dur) {
  w.banner = { text, sub: sub || '', kind: kind || 'info', t: 0, dur: dur || 2.2 };
}

// BRICK WALL bookkeeping (Tembok's signature): a full meter arms one
// guaranteed catch. It re-arms only after the chain has dropped below
// full and been rebuilt — one wall per fill.
function armBrickWall(w) {
  if (w.chain >= JURUS_CHAIN && !w.brickWall && !w.brickWallUsed) {
    w.brickWall = true;
    addEvent(w, 'BRICK WALL ARMED — TEMBOK WAITS');
  }
}

// A completed pass: +1 chain, +2s stoppage. The chain IS the time.
export function completePass(w, x, y) {
  w.chain += 1;
  w.maxChain = Math.max(w.maxChain, w.chain);
  w.stoppage += PASS_STOPPAGE;
  w.stats.passesDone += 1;
  addFloat(w, x, y - 46, '+2s', '#7ee7ff');
  addFloat(w, x, y - 70, 'CHAIN x' + w.chain, '#ffd94a');
  addEvent(w, `PASS +2s — CHAIN x${w.chain}`);
  armBrickWall(w);
}

// An IRON HEAD pass landing: still one pass of stoppage, but the chain
// jumps +2 — the shockwave header was never in danger of being cut out.
export function completeIronPass(w, x, y) {
  w.chain += 2;
  w.maxChain = Math.max(w.maxChain, w.chain);
  w.stoppage += PASS_STOPPAGE;
  w.stats.passesDone += 1;
  addFloat(w, x, y - 46, '+2s', '#7ee7ff');
  addFloat(w, x, y - 74, 'IRON HEAD +2 CHAIN', '#ffd94a');
  addEvent(w, `IRON HEAD +2 CHAIN — UNTOUCHABLE`);
  armBrickWall(w);
}

// A trick that beat a defender: chain by its locked value.
export function completeTrick(w, trick, x, y) {
  w.chain += trick.chain;
  w.maxChain = Math.max(w.maxChain, w.chain);
  w.stats.tricksDone += 1;
  w.style += trick.chain;
  addFloat(w, x, y - 52, `${trick.name} +${trick.chain}`, '#ffd94a');
  addEvent(w, `${trick.name} +${trick.chain} CHAIN`);
  if (jurusReady(w)) addEvent(w, 'JURUS READY — TIGER CURVE!');
  armBrickWall(w);
}

// Losing the ball burns the whole chain.
export function loseBall(w, reason) {
  if (w.chain > 0) {
    addEvent(w, `CHAIN LOST x${w.chain} — ${reason}`);
    addFloat(w, 600, 320, 'CHAIN 0', '#ff5a4a');
  }
  w.chain = 0;
}

export function scoreGoal(w, team, chainAtGoal) {
  w.score[team] += 1;
  w.goalChain.push({ team, chain: chainAtGoal });
  w.style += chainAtGoal;
  w.lastScorer = team;
  if (team === 'home') {
    showBanner(w, 'GOOOL!', `KALIGESING — scored at CHAIN x${chainAtGoal}`, 'goal', 2.6);
    addEvent(w, `GOAL! KALIGESING ${w.score.home}-${w.score.away} (CHAIN x${chainAtGoal})`);
  } else {
    showBanner(w, 'KALIURANG SCORES', `0-${w.score.away} — the mountain grows`, 'concede', 2.6);
    addEvent(w, `KALIURANG scores — ${w.score.home}-${w.score.away}`);
  }
  w.phase = 'goal';
  w.phaseT = 0;
}

export function endKindFor(w) {
  if (w.score.home > w.score.away) return 'comeback';
  if (w.score.home === w.score.away) return 'draw';
  return 'loss';
}

export function endTitle(w) {
  if (w.endKind === 'comeback') return 'COMEBACK COMPLETE!';
  if (w.endKind === 'draw') return 'FULL TIME — 1-1 DRAW';
  return 'FULL TIME — SO CLOSE';
}

export function endSub(w) {
  if (w.endKind === 'comeback') return 'From 0-1 down at 89:52 to 2-1. The cage belongs to KaliGesing.';
  if (w.endKind === 'draw') return 'The equaliser came — one more chain and it was the comeback.';
  return 'The whistle came too soon. The chain never quite caught fire.';
}

export function tickClock(w, dt) {
  if (w.phase !== 'play' || w.frozen) return;
  w.clock += dt * CLOCK_RATE;
  if (timeLeft(w) <= 0) {
    w.clock = CLOCK_END;
    w.stoppage = 0;
    w.endKind = endKindFor(w);
    w.phase = 'fulltime';
    w.phaseT = 0;
    addEvent(w, 'FULL TIME — ' + endTitle(w));
  }
}

export function tickWorld(w, dt) {
  w.time += dt;
  w.phaseT += dt;
  if (w.chain < JURUS_CHAIN) w.brickWallUsed = false; // the wall can re-arm on the next fill
  for (const f of w.floats) f.t += dt;
  w.floats = w.floats.filter((f) => f.t < f.dur);
  if (w.banner) {
    w.banner.t += dt;
    if (w.banner.t > w.banner.dur) w.banner = null;
  }
  tickClock(w, dt);
}

export function fmtTimeLeft(w) { return fmtClock(timeLeft(w)); }
export function fmtMatchClock(w) { return fmtClock(w.clock); }
export function fmtStoppageBank(w) { return fmtStoppage(w.stoppage); }
