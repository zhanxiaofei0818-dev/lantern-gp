// Tiny WebAudio blips: engine hum, nitro whoosh, drift screech, countdown and finish jingles.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let engineOsc = null;
  let engineGain = null;
  function ensure() {
    if (ctx) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 700;
      engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
      engineOsc.start();
      return true;
    } catch { return false; }
  }
  function tone(freq, dur, type = 'square', vol = 0.12, slide = 0) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + dur);
  }
  return {
    unlock() { if (ensure() && ctx.state === 'suspended') ctx.resume(); },
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    get muted() { return muted; },
    engine(speed01, nitroOn, racing) {
      if (!ctx || !engineOsc) return;
      const target = muted || !racing ? 0 : 0.028 + speed01 * 0.03;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      engineOsc.frequency.setTargetAtTime(55 + speed01 * 160 + (nitroOn ? 40 : 0), ctx.currentTime, 0.06);
    },
    beep(final) { tone(final ? 880 : 440, final ? 0.35 : 0.16, 'square', 0.14); },
    nitro() { tone(300, 0.35, 'sawtooth', 0.1, 700); },
    bump() { tone(120, 0.12, 'triangle', 0.16, -60); },
    drift() { tone(900, 0.08, 'sawtooth', 0.03, -300); },
    coin() { tone(990, 0.09, 'square', 0.08); setTimeout(() => tone(1320, 0.12, 'square', 0.08), 60); },
    click() { tone(660, 0.06, 'square', 0.07); },
    fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'square', 0.11), i * 110)); },
    lap() { tone(740, 0.12, 'square', 0.1); setTimeout(() => tone(988, 0.16, 'square', 0.1), 90); },
  };
}
