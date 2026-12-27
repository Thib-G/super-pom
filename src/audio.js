// Bruitages synthétisés, sans fichier audio
let ctx, noise;

export function initAudio() {
  if (ctx) return ctx.resume();
  ctx = new AudioContext();
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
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
  over: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone('triangle', f, f * 0.97, 0.35, 0.22), i * 200)),
  hurt: () => tone('sawtooth', 420, 130, 0.25, 0.09),
};
