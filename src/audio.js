// Bruitages synthétisés, sans fichier audio
let ctx, noise;

// Renvoie faux si le navigateur interdit encore le son : une manette seule ne suffit pas toujours à l'autoriser
export function initAudio() {
  if (ctx) { ctx.resume(); return true; }
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return false;
  ctx = new AudioContext();
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return true;
}

function envelope(volume, duration) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(volume, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
  g.connect(ctx.destination);
  return g;
}

function tone(type, from, to, duration, volume) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(from, ctx.currentTime);
  o.frequency.exponentialRampToValueAtTime(to, ctx.currentTime + duration);
  o.connect(envelope(volume, duration));
  o.start();
  o.stop(ctx.currentTime + duration);
}

function hiss(from, to, duration, volume) {
  if (!ctx) return;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
  s.buffer = noise;
  f.type = 'lowpass';
  f.frequency.setValueAtTime(from, ctx.currentTime);
  f.frequency.exponentialRampToValueAtTime(to, ctx.currentTime + duration);
  s.connect(f).connect(envelope(volume, duration));
  s.start();
  s.stop(ctx.currentTime + duration);
}

export const sounds = {
  jump: () => tone('sine', 260, 620, 0.16, 0.15),
  throw: () => hiss(3000, 600, 0.15, 0.15),
  explode: () => { hiss(2400, 80, 0.55, 0.5); tone('sine', 130, 35, 0.4, 0.4); },
  squash: (combo) => { tone('square', 240 + 70 * combo, 70, 0.14, 0.09); hiss(1400, 300, 0.12, 0.3); },
  pound: () => { tone('sine', 110, 28, 0.45, 0.6); hiss(700, 60, 0.35, 0.4); },
  wave: () => [392, 523, 659].forEach((f, i) => setTimeout(() => tone('triangle', f, f, 0.22, 0.2), i * 110)),
  eat: () => { hiss(900, 200, 0.1, 0.35); tone('sine', 300, 90, 0.12, 0.35); setTimeout(() => tone('sine', 140, 330, 0.12, 0.3), 110); },
  miss: () => tone('sine', 240, 140, 0.09, 0.15),
  posto: () => { tone('triangle', 330, 494, 0.3, 0.2); tone('sine', 165, 247, 0.4, 0.2); },
  bump: () => tone('sine', 190, 110, 0.12, 0.25),
  heart: () => [659, 988].forEach((f, i) => setTimeout(() => tone('triangle', f, f, 0.22, 0.22), i * 110)),
  super: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone('triangle', f, f, 0.2, 0.2), i * 70)),
  spark: (level) => tone('triangle', [0, 620, 830, 1110][level], [0, 780, 1040, 1390][level], 0.16, 0.16),
  trick: () => { hiss(900, 4200, 0.28, 0.16); tone('sine', 420, 900, 0.25, 0.12); },
  skid: () => hiss(2600, 500, 0.7, 0.22),
  honey: () => { tone('sine', 240, 70, 0.32, 0.3); hiss(700, 160, 0.3, 0.2); },
  buzz: (near = 1) => { tone('sawtooth', 215, 180, 0.26, 0.09 * near); tone('square', 221, 190, 0.26, 0.05 * near); },
  shout: () => { tone('sawtooth', 190, 330, 0.5, 0.2); tone('square', 143, 247, 0.5, 0.12); hiss(1800, 500, 0.5, 0.2); },
  thunder: () => { hiss(5000, 90, 1.3, 0.5); tone('sine', 85, 26, 1.1, 0.4); },
  beep: () => tone('square', 440, 440, 0.16, 0.08),
  go: () => tone('square', 880, 880, 0.5, 0.09),
  boost: () => { hiss(600, 5000, 0.45, 0.22); tone('sawtooth', 160, 520, 0.35, 0.06); },
  box: () => [784, 988, 1175].forEach((f, i) => setTimeout(() => tone('triangle', f, f, 0.14, 0.16), i * 60)),
  finish: (place) => (place <= 3 ? [523, 659, 784, 1047, 784, 1047] : [440, 392, 349, 330]).forEach((f, i) => setTimeout(() => tone('triangle', f, f, 0.3, 0.22), i * 130)),
  hurt: () => tone('sawtooth', 420, 130, 0.25, 0.09),
};

// Muet pendant l'avance et le retour rapides du replay
let muted = false;
export const mute = (on) => { muted = on; };
for (const [name, play] of Object.entries(sounds)) sounds[name] = (...a) => { if (!muted) play(...a); };

// Moteur : un ronflement qui monte avec la vitesse. on = faux le coupe.
let motor;
export function engine(on, speed = 0, boost = false, drift = false) {
  if (!ctx) return;
  if (!motor) {
    const gain = ctx.createGain(), filter = ctx.createBiquadFilter(), oscillators = ['sawtooth', 'square'].map((type) => { const o = ctx.createOscillator(); o.type = type; o.connect(filter); o.start(); return o; });
    const skid = ctx.createBufferSource(), skidGain = ctx.createGain(), band = ctx.createBiquadFilter();
    gain.gain.value = skidGain.gain.value = 0;
    filter.type = 'lowpass';
    filter.connect(gain).connect(ctx.destination);
    skid.buffer = noise; skid.loop = true; band.type = 'bandpass'; band.frequency.value = 1500; band.Q.value = 2;
    skid.connect(band).connect(skidGain).connect(ctx.destination); skid.start();
    motor = { gain, filter, oscillators, skidGain };
  }
  const t = ctx.currentTime, v = Math.abs(speed), f = 46 + v * 3.6 + (boost ? 30 : 0);
  motor.oscillators[0].frequency.setTargetAtTime(f, t, 0.06);
  motor.oscillators[1].frequency.setTargetAtTime(f * 0.502, t, 0.06);
  motor.filter.frequency.setTargetAtTime(220 + v * 26 + (boost ? 500 : 0), t, 0.08);
  motor.gain.gain.setTargetAtTime(on ? 0.035 + v * 0.0006 : 0, t, 0.05);
  motor.skidGain.gain.setTargetAtTime(on && drift ? 0.07 : 0, t, 0.05);
}
