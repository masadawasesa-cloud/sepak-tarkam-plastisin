// audio.js — every sound synthesised with WebAudio, no audio files.
// One job: whistle, kick, bounce, save, steal, trick, goal roar, tiger roar.
export function createAudio() {
  let ctx = null;
  let master = null;
  let crowdGain = null;
  let crowdSrc = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch { return false; }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol || 0.3, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noise(dur, vol, filterFreq, type) {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = type || 'bandpass';
    f.frequency.value = filterFreq || 800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol || 0.3, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t);
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    kick(power) { tone(120, 0.09, 'sine', 0.5 * (power || 1), 55); noise(0.06, 0.25, 500, 'lowpass'); },
    bounce() { tone(180, 0.05, 'sine', 0.12, 90); },
    whistle(long) {
      tone(2350, long ? 0.7 : 0.22, 'square', 0.12);
      tone(2480, long ? 0.7 : 0.22, 'square', 0.08);
    },
    save() { noise(0.25, 0.4, 1200); tone(300, 0.15, 'triangle', 0.25, 140); },
    steal() { noise(0.12, 0.3, 300, 'lowpass'); },
    trick() { tone(880, 0.12, 'triangle', 0.2, 1760); tone(1320, 0.1, 'sine', 0.12, 1980); },
    goal() {
      // Crowd roar: a long swell of filtered noise, then the whistle.
      noise(2.2, 0.55, 900);
      tone(523, 0.3, 'triangle', 0.2);
      tone(659, 0.3, 'triangle', 0.2);
      tone(784, 0.5, 'triangle', 0.22);
      setTimeout(() => this.whistle(true), 700);
    },
    tiger() {
      tone(90, 0.9, 'sawtooth', 0.4, 45);
      noise(0.8, 0.35, 400, 'lowpass');
      tone(1200, 0.4, 'sine', 0.15, 2400);
    },
    // The crowd bed: looped noise whose gain follows the chain.
    crowd(level) {
      if (!ensure()) return;
      if (!crowdSrc) {
        const len = ctx.sampleRate * 2;
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        crowdSrc = ctx.createBufferSource();
        crowdSrc.buffer = buf; crowdSrc.loop = true;
        const f = ctx.createBiquadFilter();
        f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.6;
        crowdGain = ctx.createGain();
        crowdGain.gain.value = 0.0;
        crowdSrc.connect(f); f.connect(crowdGain); crowdGain.connect(master);
        crowdSrc.start();
      }
      const target = 0.02 + Math.min(0.12, (level || 0) * 0.02);
      crowdGain.gain.setTargetAtTime(target, ctx.currentTime, 0.4);
    },
  };
}
