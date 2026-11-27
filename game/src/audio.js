// Ridgewind — every sound is synthesised with WebAudio at run time:
// an engine hum that follows the throttle, wind that follows speed,
// a chime for a ring, a thud for a touchdown and noise for a crash.
// No audio files, no network, and nothing starts before a gesture.

export function createAudio() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let windSource = null;
  let windGain = null;
  let windFilter = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      return false;
    }
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);

    // Engine: two detuned saws through a low-pass, pitch follows throttle.
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 55;
    engineOsc2 = ctx.createOscillator();
    engineOsc2.type = 'sawtooth';
    engineOsc2.frequency.value = 55 * 1.5;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter);
    engineOsc2.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(master);
    engineOsc.start();
    engineOsc2.start();

    // Wind: looped noise through a band-pass, louder the faster you fly.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    windSource = ctx.createBufferSource();
    windSource.buffer = buffer;
    windSource.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 700;
    windFilter.Q.value = 0.6;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    windSource.start();
    return true;
  }

  function tone(freq, dur, type, gain, when = 0) {
    if (!ctx || !master) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  return {
    /** Call from any user gesture; safe to call repeatedly. */
    unlock() {
      ensure();
    },
    setMuted(m) {
      muted = m;
      if (master) master.gain.value = m ? 0 : 0.5;
    },
    isMuted() {
      return muted;
    },
    /** Continuous engine and wind, called every frame. */
    update(throttle, speed, airborne) {
      if (!ctx) return;
      const t = ctx.currentTime;
      const hum = 52 + throttle * 95;
      engineOsc.frequency.setTargetAtTime(hum, t, 0.08);
      engineOsc2.frequency.setTargetAtTime(hum * 1.494, t, 0.08);
      const target = airborne || throttle > 0.05 ? 0.05 + throttle * 0.11 : 0;
      engineGain.gain.setTargetAtTime(target, t, 0.1);
      const wind = Math.min(1, speed / 70) * (airborne ? 0.16 : 0.03);
      windGain.gain.setTargetAtTime(wind, t, 0.15);
      windFilter.frequency.setTargetAtTime(500 + speed * 9, t, 0.15);
    },
    ring() {
      tone(880, 0.35, 'sine', 0.25);
      tone(1318, 0.5, 'sine', 0.2, 0.09);
    },
    touchdown() {
      tone(196, 0.3, 'sine', 0.3);
      tone(294, 0.4, 'sine', 0.2, 0.08);
    },
    click() {
      tone(1200, 0.06, 'square', 0.08);
    },
    win() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, 'sine', 0.22, i * 0.12));
    },
    crash() {
      if (!ctx || !master) return;
      const t0 = ctx.currentTime;
      const len = ctx.sampleRate * 0.7;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      const g = ctx.createGain();
      g.gain.value = 0.5;
      src.connect(filter);
      filter.connect(g);
      g.connect(master);
      src.start(t0);
      tone(55, 0.6, 'sine', 0.4);
    },
  };
}
