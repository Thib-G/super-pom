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

// at : retard en secondes ; level : volume du moment, plus faible quand ça se passe loin
let level = 1;
export const near = (v) => { level = v; };
function envelope(volume, duration, at) {
  const g = ctx.createGain(), t = ctx.currentTime + at;
  g.gain.setValueAtTime(0.0001, ctx.currentTime);
  g.gain.setValueAtTime(Math.max(0.0002, volume * level), t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  g.connect(ctx.destination);
  return g;
}
function tone(type, from, to, duration, volume, at = 0) {
  if (!ctx) return;
  const o = ctx.createOscillator(), t = ctx.currentTime + at;
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + duration);
  o.connect(envelope(volume, duration, at));
  o.start(t);
  o.stop(t + duration);
}
function hiss(from, to, duration, volume, at = 0, type = 'lowpass', q = 1) {
  if (!ctx) return;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), t = ctx.currentTime + at;
  s.buffer = noise; s.loop = true;
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + duration);
  s.connect(f).connect(envelope(volume, duration, at));
  s.start(t);
  s.stop(t + duration);
}
const notes = (list, step, duration, volume, type = 'triangle') => list.forEach((f, i) => tone(type, f, f, duration, volume, i * step));

export const sounds = {
  jump: () => tone('sine', 260, 620, 0.16, 0.15),
  // Chaque attaque a son bruit
  throw: () => { tone('sine', 480, 1250, 0.16, 0.16); tone('sine', 1250, 700, 0.2, 0.12, 0.16); hiss(3000, 900, 0.18, 0.14); }, // banane : « fiou »
  nut: () => { tone('square', 900, 620, 0.05, 0.1); tone('triangle', 1300, 850, 0.06, 0.2, 0.05); hiss(2500, 900, 0.16, 0.14, 0.05); }, // noisette : « toc »
  cap: () => { tone('sine', 300, 1100, 0.05, 0.3); hiss(7000, 2600, 0.28, 0.26, 0.03, 'highpass'); tone('triangle', 1900, 2300, 0.18, 0.08, 0.05); }, // capsule : « pop, pchhh »
  pop: () => { tone('sine', 190, 760, 0.09, 0.5); hiss(4200, 300, 0.45, 0.4, 0.04); tone('sine', 150, 40, 0.35, 0.4, 0.05); for (let i = 0; i < 3; i++) tone('triangle', 2300 - i * 260, 2000 - i * 260, 0.09, 0.09, 0.16 + i * 0.09); }, // elle éclate et tinte
  pour: () => { for (let i = 0; i < 5; i++) tone('sine', 230 + i * 45, 420 + i * 60, 0.07, 0.26, i * 0.075); hiss(900, 3200, 0.5, 0.2, 0.05); }, // glou glou
  splash: () => { hiss(3000, 350, 0.45, 0.45); tone('sine', 260, 90, 0.2, 0.3); hiss(6500, 4500, 0.9, 0.09, 0.15, 'highpass'); }, // la bière gicle, puis pétille
  missile: () => { hiss(500, 4200, 0.75, 0.42); tone('sawtooth', 120, 620, 0.6, 0.12); tone('sine', 700, 1500, 0.5, 0.08, 0.1); }, // la fusée part
  atome: () => { hiss(3200, 50, 1.7, 0.7); tone('sine', 130, 22, 1.5, 0.7); tone('square', 70, 26, 0.6, 0.16); hiss(400, 60, 1.4, 0.35, 0.35); }, // gros boum qui roule
  sabre: () => { hiss(900, 5200, 0.17, 0.4, 0, 'bandpass', 2); hiss(5200, 1100, 0.15, 0.3, 0.15, 'bandpass', 2); }, // l'épée fend l'air
  tchac: () => { tone('square', 1900, 1300, 0.06, 0.14); tone('triangle', 2600, 2500, 0.3, 0.16, 0.02); hiss(3000, 500, 0.12, 0.35); tone('sine', 210, 70, 0.18, 0.4); },
  drop: () => { tone('sine', 520, 160, 0.12, 0.28); tone('sine', 300, 420, 0.07, 0.16, 0.12); }, // posée derrière : « plop »
  explode: () => { hiss(2400, 80, 0.7, 0.55); tone('sine', 150, 32, 0.55, 0.5); tone('square', 90, 40, 0.18, 0.12); },
  crack: () => { for (let i = 0; i < 4; i++) hiss(5200 - i * 700, 1800, 0.045, 0.4, i * 0.045, 'bandpass', 2.5); hiss(1800, 90, 0.5, 0.45, 0.05); tone('sine', 190, 45, 0.35, 0.4, 0.05); }, // coque qui éclate
  squash: (combo) => { tone('square', 240 + 70 * combo, 70, 0.14, 0.09); hiss(1400, 300, 0.12, 0.3); tone('sine', 180, 520, 0.16, 0.18, 0.1); },
  stomp: () => { tone('sine', 150, 40, 0.28, 0.6); hiss(900, 90, 0.22, 0.4); tone('sine', 110, 34, 0.3, 0.45, 0.09); tone('triangle', 130, 300, 0.2, 0.16, 0.14); }, // deux gros pieds, puis rebond
  whistle: () => tone('sine', 1500, 380, 0.3, 0.14), // il tombe du ciel
  pound: () => { tone('sine', 120, 24, 0.7, 0.7); hiss(1100, 50, 0.55, 0.5); tone('square', 62, 30, 0.3, 0.16); },
  wave: () => notes([392, 523, 659], 0.11, 0.22, 0.2),
  suck: () => hiss(500, 3200, 0.2, 0.2, 0, 'bandpass', 3),
  eat: () => { for (let i = 0; i < 3; i++) { hiss(1500, 350, 0.06, 0.45, i * 0.11); tone('sine', 260 - i * 40, 120, 0.07, 0.3, i * 0.11); } tone('sawtooth', 95, 62, 0.28, 0.13, 0.42); tone('sine', 140, 330, 0.12, 0.25, 0.34); }, // miam miam, puis un rot
  miss: () => { hiss(2600, 1200, 0.04, 0.22); tone('sine', 240, 140, 0.09, 0.15); },
  posto: () => { notes([330, 415, 494, 659], 0.07, 0.5, 0.15); tone('sine', 165, 247, 0.6, 0.22); hiss(2500, 7000, 0.5, 0.06, 0.1, 'bandpass', 4); },
  ward: () => { tone('sine', 880, 1320, 0.2, 0.2); tone('triangle', 1760, 2200, 0.25, 0.08); }, // le posto repousse
  bump: () => tone('sine', 190, 110, 0.12, 0.25),
  heart: () => notes([659, 988], 0.11, 0.22, 0.22),
  super: () => notes([523, 659, 784, 1047], 0.07, 0.2, 0.2),
  spark: (level) => tone('triangle', [0, 620, 830, 1110][level], [0, 780, 1040, 1390][level], 0.16, 0.16),
  trick: () => { hiss(900, 4200, 0.28, 0.16); tone('sine', 420, 900, 0.25, 0.12); },
  honey: () => { for (let i = 0; i < 3; i++) tone('sine', 250 - i * 45, 85, 0.14, 0.32, i * 0.1); hiss(700, 160, 0.4, 0.2); },
  buzz: (near = 1) => { tone('sawtooth', 215, 180, 0.26, 0.09 * near); tone('square', 221, 190, 0.26, 0.05 * near); },
  release: () => { tone('sawtooth', 150, 330, 0.5, 0.12); tone('square', 156, 322, 0.5, 0.06); }, // l'abeille s'envole
  sting: () => { tone('sawtooth', 380, 900, 0.09, 0.16); tone('square', 1500, 300, 0.16, 0.12, 0.08); },
  shout: () => { tone('sawtooth', 230, 175, 0.28, 0.24); tone('sawtooth', 300, 420, 0.55, 0.24, 0.26); hiss(1100, 1700, 0.75, 0.3, 0, 'bandpass', 5); },
  fire: () => { hiss(300, 2600, 0.9, 0.4); tone('sawtooth', 110, 420, 0.7, 0.1); },
  thunder: () => { hiss(9000, 2500, 0.09, 0.5, 0, 'highpass'); hiss(5000, 70, 1.6, 0.55, 0.05); tone('sine', 85, 24, 1.3, 0.45, 0.05); },
  burst: () => { hiss(2200, 90, 0.6, 0.5); tone('sine', 140, 34, 0.45, 0.45); for (let i = 0; i < 5; i++) tone('square', 120 - i * 14, 50, 0.08, 0.13, 0.35 + i * 0.2); }, // le moteur explose, puis tousse
  hit: () => { tone('triangle', 988, 988, 0.08, 0.2); tone('triangle', 1480, 1480, 0.22, 0.2, 0.07); }, // ton attaque a touché quelqu'un
  beep: () => tone('square', 440, 440, 0.16, 0.08),
  go: () => tone('square', 880, 880, 0.5, 0.09),
  boost: () => { hiss(600, 5000, 0.45, 0.22); tone('sawtooth', 160, 520, 0.35, 0.06); },
  box: () => notes([784, 988, 1175], 0.06, 0.14, 0.16),
  finish: (place) => notes(place <= 3 ? [523, 659, 784, 1047, 784, 1047] : [440, 392, 349, 330], 0.13, 0.3, 0.22),
  hurt: () => { tone('sawtooth', 420, 130, 0.25, 0.09); notes([740, 622, 523], 0.12, 0.13, 0.09, 'sine'); },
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
