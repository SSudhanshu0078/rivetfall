// Synthesised sound, no audio files: filtered noise and oscillators shaped by envelopes for
// snapping timber, pinging steel, thuds, blasts, balloon pops and the UI; a motor drone and a
// thruster roar that follow the throttle. Audio starts on the player's first click or key.

/** A sound engine, silent until unlock() is called from a user gesture. */
export function createSound() {
  const sound = { ctx: null, master: null, noise: null, muted: false, motor: null, thrust: null, lastPlayed: new Map() };
  return sound;
}

/** Start the audio context (browsers allow it only after a gesture). */
export function unlockSound(sound) {
  if (sound.ctx) {
    if (sound.ctx.state === 'suspended') sound.ctx.resume();
    return;
  }
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  const ctx = new AudioCtx();
  sound.ctx = ctx;
  sound.master = ctx.createGain();
  sound.master.gain.value = sound.muted ? 0 : 0.5;
  sound.master.connect(ctx.destination);
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 12345;
  for (let i = 0; i < data.length; i += 1) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    data[i] = (seed / 0x7fffffff) * 2 - 1;
  }
  sound.noise = buffer;
  sound.motor = loopVoice(sound, 'sawtooth', 55, 0);
  sound.thrust = noiseLoop(sound, 900);
}

/** Mute or unmute everything. */
export function setMuted(sound, muted) {
  sound.muted = muted;
  if (sound.master) sound.master.gain.value = muted ? 0 : 0.5;
}

function loopVoice(sound, type, frequency) {
  const { ctx } = sound;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = frequency;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 400;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  osc.connect(filter).connect(gain).connect(sound.master);
  osc.start();
  return { osc, gain, filter };
}

function noiseLoop(sound, cutoff) {
  const { ctx } = sound;
  const src = ctx.createBufferSource();
  src.buffer = sound.noise;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = cutoff;
  filter.Q.value = 0.6;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  src.connect(filter).connect(gain).connect(sound.master);
  src.start();
  return { src, gain, filter };
}

/** A burst of filtered noise. */
function noiseHit(sound, { cutoff = 1200, q = 1, type = 'bandpass', attack = 0.003, decay = 0.2, volume = 0.5, sweep = null }) {
  const { ctx } = sound;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = sound.noise;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(cutoff, t);
  if (sweep) filter.frequency.exponentialRampToValueAtTime(sweep, t + decay);
  filter.Q.value = q;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.001, t + attack + decay);
  src.connect(filter).connect(gain).connect(sound.master);
  src.start(t, Math.random() * 0.5, attack + decay + 0.05);
}

/** A pitched blip that slides from `from` to `to` Hz. */
function tone(sound, { type = 'sine', from = 440, to = 440, attack = 0.005, decay = 0.15, volume = 0.3, delay = 0 }) {
  const { ctx } = sound;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + attack + decay);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.001, t + attack + decay);
  osc.connect(gain).connect(sound.master);
  osc.start(t);
  osc.stop(t + attack + decay + 0.05);
}

/** Play a named sound; repeats of the same name are thinned so a collapse does not clip. */
export function playSound(sound, name, strength = 1) {
  if (!sound.ctx || sound.muted) return;
  const now = sound.ctx.currentTime;
  const last = sound.lastPlayed.get(name) ?? 0;
  if (now - last < 0.035) return;
  sound.lastPlayed.set(name, now);
  const s = Math.min(1.5, strength);
  switch (name) {
    case 'snap-wood':
      noiseHit(sound, { cutoff: 2400, q: 2, decay: 0.12, volume: 0.5 * s });
      tone(sound, { type: 'triangle', from: 320, to: 120, decay: 0.1, volume: 0.25 * s });
      break;
    case 'snap-steel':
      tone(sound, { type: 'square', from: 1800, to: 900, decay: 0.25, volume: 0.12 * s });
      tone(sound, { type: 'sine', from: 2600, to: 2400, decay: 0.5, volume: 0.1 * s });
      noiseHit(sound, { cutoff: 4000, q: 4, decay: 0.08, volume: 0.25 * s });
      break;
    case 'boom':
      noiseHit(sound, { cutoff: 900, type: 'lowpass', decay: 1.4, volume: 0.9 * s, sweep: 120 });
      tone(sound, { type: 'sine', from: 120, to: 32, decay: 0.9, volume: 0.7 * s });
      break;
    case 'thud':
      tone(sound, { type: 'sine', from: 140, to: 50, decay: 0.16, volume: 0.35 * s });
      noiseHit(sound, { cutoff: 500, type: 'lowpass', decay: 0.12, volume: 0.25 * s });
      break;
    case 'clack':
      noiseHit(sound, { cutoff: 1800, q: 3, decay: 0.05, volume: 0.22 * s });
      break;
    case 'pop':
      noiseHit(sound, { cutoff: 3000, q: 1, decay: 0.06, volume: 0.5 });
      tone(sound, { type: 'sine', from: 600, to: 180, decay: 0.08, volume: 0.2 });
      break;
    case 'place':
      tone(sound, { type: 'triangle', from: 520, to: 700, decay: 0.07, volume: 0.15 });
      noiseHit(sound, { cutoff: 2500, q: 5, decay: 0.03, volume: 0.15 });
      break;
    case 'erase':
      tone(sound, { type: 'triangle', from: 500, to: 260, decay: 0.1, volume: 0.15 });
      break;
    case 'deny':
      tone(sound, { type: 'square', from: 180, to: 150, decay: 0.12, volume: 0.08 });
      break;
    case 'run':
      tone(sound, { type: 'triangle', from: 300, to: 600, decay: 0.18, volume: 0.15 });
      break;
    case 'win':
      [523, 659, 784, 1047].forEach((f, i) => tone(sound, { type: 'triangle', from: f, to: f, decay: 0.3, volume: 0.2, delay: i * 0.11 }));
      break;
    case 'lose':
      [392, 330, 262].forEach((f, i) => tone(sound, { type: 'sawtooth', from: f, to: f * 0.97, decay: 0.3, volume: 0.08, delay: i * 0.15 }));
      break;
    default:
      break;
  }
}

/** Follow the throttle with the motor drone and thruster roar. */
export function updateLoops(sound, run, running) {
  if (!sound.ctx || !sound.motor) return;
  const t = sound.ctx.currentTime;
  let spin = 0;
  let motors = 0;
  if (running && run) {
    for (const wheel of run.wheels) {
      if (!wheel.motor) continue;
      motors += 1;
      spin += Math.abs(wheel.spin);
    }
  }
  const drive = running && run && (run.controls.drive !== 0 || run.controls.autoDrive !== 0) && motors > 0;
  const avg = motors ? spin / motors : 0;
  sound.motor.gain.gain.setTargetAtTime(drive ? 0.12 : 0, t, 0.08);
  sound.motor.osc.frequency.setTargetAtTime(45 + avg * 9, t, 0.1);
  const firing = running && run && run.thrusters.some((l) => l.firing);
  sound.thrust.gain.gain.setTargetAtTime(firing ? 0.35 : 0, t, 0.06);
}

/** Sounds for a frame's world events. */
export function soundEvents(sound, events) {
  for (const e of events) {
    if (e.type === 'snap') {
      if (e.link.kind === 'mortar') playSound(sound, 'clack', 0.6);
      else playSound(sound, e.material === 'steel' || e.material === 'spring' ? 'snap-steel' : 'snap-wood');
    } else if (e.type === 'boom') playSound(sound, 'boom');
    else if (e.type === 'pop') playSound(sound, 'pop');
    else if (e.type === 'impact') playSound(sound, e.mass > 1.5 || e.kind === 'boulder' ? 'thud' : 'clack', Math.min(1.4, e.speed / 700));
  }
}
