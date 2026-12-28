// Jouer à deux en ligne. Les deux appareils calculent la même course et ne s'échangent que les commandes (voir maths.js).
//   createSync : échange des commandes, pas à pas ; ne sait rien de la connexion.
//   connect : mise en relation par PeerJS (service public gratuit), puis deux canaux entre les appareils, directs si possible.
// Rien ici ne s'exécute en solo, et PeerJS n'est chargé qu'à la création d'une partie.

export const VERSION = typeof __VERSION__ === 'undefined' ? 'dev' : __VERSION__;
export const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ', CODE = 5; // sans I, L ni O, qu'on confond
const PREFIX = 'super-pom-kart-';
// Notre serveur (coturn, réglages dans serveur/) indique à chaque appareil son adresse vue d'internet, et relaie les
// échanges quand la connexion directe est bloquée : en UDP, sinon en TLS sur 8443, qui passe presque partout.
// Cet accès est forcément public ; il ne permet que de relayer, avec des limites fixées sur le serveur.
const RELAY = { username: 'superpom', credential: '64f1f7ee62db6f8df911d79114812279' };
const NETWORK = { config: { iceServers: [
  { urls: 'stun:super-pom.goelff.be:3478' },
  { urls: ['turn:super-pom.goelff.be:3478?transport=udp', 'turns:super-pom.goelff.be:8443?transport=tcp'], ...RELAY },
] } };

// --- Une commande tient sur 16 bits : volant de -127 à 127, puis les boutons
const FLAGS = ['gas', 'brake', 'jump', 'hold', 'fire', 'power', 'drop', 'item'];
export function encode(c) {
  let v = Math.round(Math.max(-1, Math.min(1, c.steer || 0)) * 127) + 128;
  FLAGS.forEach((f, i) => { if (c[f]) v |= 256 << i; });
  return v;
}
export function decode(v) {
  const c = { steer: Math.max(-1, ((v & 255) - 128) / 127) };
  FLAGS.forEach((f, i) => { c[f] = !!(v & (256 << i)); });
  c.back = c.brake;
  return c;
}
const REST = 128, HOLD = 0xff | 256 | 512 | 2048; // ce qui reste vrai quand on répète une commande : volant, gaz, frein, touche gardée

// --- Échange des commandes. race : numéro de la course ; send(octets) ; now() en millisecondes
const HEAD = 40, STEP_MS = 1000 / 60, MARK = 60;
export function createSync({ race, send, now = () => performance.now() }) {
  const mine = [], theirs = [], myMarks = new Map(), theirMarks = new Map();
  const s = { delay: 3, rtt: 0, jitter: 0, stalls: 0, step: 0, peerStep: 0, heard: now(), broken: -1, mine, theirs };
  let acked = 0, echo = 0, echoAt = 0, sentAt = -1e9, tuneAt = now() + 2000, mark = [0, 0], heardStepAt = now();
  for (let i = 0; i < s.delay; i++) mine.push(REST);

  // Mes commandes, à partir de la première que l'autre n'a pas confirmée : un paquet perdu ne bloque rien
  s.flush = () => {
    const t = now(), from = Math.min(acked, mine.length), count = Math.min(200, mine.length - from), v = new DataView(new ArrayBuffer(HEAD + count * 2));
    [1, race, theirs.length, s.step, from, count, t >>> 0, echo ? (echo + (t - echoAt)) >>> 0 : 0, ...mark].forEach((x, i) => v.setUint32(i * 4, x));
    for (let i = 0; i < count; i++) v.setUint16(HEAD + i * 2, mine[from + i]);
    sentAt = t;
    send(v.buffer);
  };
  s.receive = (data) => {
    if (!(data instanceof ArrayBuffer) || data.byteLength < HEAD) return;
    const v = new DataView(data), [kind, id, ack, step, from, count, time, back, markStep, markValue] = Array.from({ length: 10 }, (_, i) => v.getUint32(i * 4));
    if (kind !== 1 || id !== race || count > 200 || data.byteLength !== HEAD + count * 2 || from > theirs.length || ack > mine.length) return;
    const t = now();
    s.heard = t;
    acked = Math.max(acked, ack);
    if (step >= s.peerStep) { s.peerStep = step; heardStepAt = t; }
    for (let i = theirs.length - from; i < count; i++) if (i >= 0) theirs.push(v.getUint16(HEAD + i * 2));
    echo = time || 1; echoAt = t;
    if (back) {
      const r = (t >>> 0) - back;
      if (r >= 0 && r < 5000) { s.jitter += (Math.abs(r - (s.rtt || r)) - s.jitter) * 0.05; s.rtt = s.rtt ? s.rtt + (r - s.rtt) * 0.08 : r; }
    }
    if (markStep) { theirMarks.set(markStep, markValue); check(markStep); }
  };
  const check = (n) => { if (myMarks.has(n) && theirMarks.has(n) && myMarks.get(n) !== theirMarks.get(n) && s.broken < 0) s.broken = n; };

  // À appeler avant chaque pas. sample() lit la commande du joueur ; missing : l'autre est arrivé ou parti, on ne l'attend plus.
  // Renvoie [la mienne, la sienne], ou null s'il faut attendre.
  s.take = (sample, missing) => {
    const n = s.step;
    while (mine.length <= n + s.delay) {
      // Le retard vient d'augmenter : on prolonge la commande précédente, sans répéter les appuis
      mine.push(mine.length < n + s.delay ? (mine.at(-1) ?? REST) & HOLD : encode(sample()));
    }
    if (theirs.length <= n && !missing) { s.stalls++; return null; }
    s.step++;
    return [decode(mine[n]), theirs.length > n ? decode(theirs[n]) : missing];
  };
  // Après chaque pas : empreinte de la course de temps en temps, pour vérifier que les deux restent identiques
  s.stepped = (digest) => { if (s.step % MARK === 0) { const h = digest(); mark = [s.step, h]; myMarks.set(s.step, h); check(s.step); } };
  // Une fois par image, et régulièrement pendant les attentes
  s.pump = () => {
    const t = now();
    if (t - sentAt >= 15) s.flush();
    if (t < tuneAt) return;
    tuneAt = t + 1000;
    const need = Math.max(2, Math.min(12, Math.ceil((s.rtt / 2 + 2 * s.jitter) / STEP_MS) + 1));
    if (s.stalls > 3 || need > s.delay) s.delay = Math.min(12, s.delay + 1); else if (need < s.delay - 1) s.delay--;
    s.stalls = 0;
  };
  // Celui qui est en avance ralentit un peu, celui qui est loin derrière accélère
  s.pace = () => {
    const peer = s.peerStep + (now() - heardStepAt + s.rtt / 2) / STEP_MS, ahead = s.step - peer, ready = theirs.length - s.step;
    return ready > 40 ? 3 : ahead > 1 ? 1 - Math.min(0.02, ahead * 0.005) : 1;
  };
  return s;
}

// --- Mise en relation
export const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(CODE)), (v) => LETTERS[v % LETTERS.length]).join('');
export const cleanCode = (text) => [...String(text).toUpperCase()].filter((c) => LETTERS.includes(c)).join('').slice(0, CODE);
export const cleanName = (text) => [...String(text ?? '').slice(0, 80).normalize('NFC').replace(/[\p{C}\p{Z}\s]+/gu, ' ').trim()].slice(0, 12).join('').trim();

// code vide : crée une partie. on : { code(c), open(), message(m), data(octets), closed(), error(texte) }
export async function connect(code, on, options = NETWORK) {
  const { Peer } = await import('peerjs');
  let peer, conn = null, fast = null, opened = false, over = false, timer = 0;
  const host = !code;
  const link = {
    host,
    get direct() { return fast?.readyState === 'open'; },
    say(m) { if (conn?.open) conn.send(m); },
    send(bytes) { if (fast?.readyState === 'open' && fast.bufferedAmount < 20000) fast.send(bytes); },
    close() { over = true; clearTimeout(timer); setTimeout(() => peer?.destroy(), 200); }, // laisse partir le dernier message
  };
  const fail = (text) => { if (over) return; link.close(); on.error(text); };
  const blocked = () => fail('Vos deux appareils n’arrivent pas à se joindre, même en passant par notre serveur. Essayez un autre réseau, par exemple le même wifi.');
  const gone = () => { if (over) return; if (!link.direct && !opened) return blocked(); link.close(); on.closed(); };
  function adopt(c) {
    conn = c;
    c.on('open', () => {
      // Deuxième canal, rapide : ni ordre ni renvoi, les commandes sont répétées de toute façon
      fast = c.peerConnection.createDataChannel('course', { negotiated: true, id: 100, ordered: false, maxRetransmits: 0 });
      fast.binaryType = 'arraybuffer';
      fast.onmessage = (e) => { if (!over) on.data(e.data); };
      const ready = () => { opened = true; clearTimeout(timer); if (!over) on.open(); };
      if (fast.readyState === 'open') ready(); else fast.onopen = ready;
    });
    c.on('data', (m) => { if (!over && m && typeof m === 'object') on.message(m); });
    c.on('close', gone);
    c.on('iceStateChanged', (s) => { if (s === 'failed' || s === 'closed') gone(); });
  }
  const ERRORS = { 'peer-unavailable': 'Aucune partie avec ce code. Vérifie les lettres.', 'browser-incompatible': 'Ce navigateur ne permet pas de jouer en ligne.' };
  const start = () => {
    const id = host ? newCode() : null;
    peer = host ? new Peer(PREFIX + id, options) : new Peer(options);
    peer.on('open', () => {
      if (over) return;
      if (host) return on.code(id);
      adopt(peer.connect(PREFIX + code, { reliable: true, serialization: 'json' }));
      timer = setTimeout(blocked, 20000);
    });
    peer.on('connection', (c) => {
      if (!host) return c.close();
      if (conn) return c.on('open', () => { c.send({ t: 'plein' }); setTimeout(() => c.close(), 1000); });
      adopt(c);
    });
    peer.on('error', (e) => {
      if (e.type === 'unavailable-id' && host) { peer.destroy(); start(); return; } // code déjà pris : on en tire un autre
      if (conn?.open) return; // une fois reliés, on n'a plus besoin du service
      fail(ERRORS[e.type] ?? 'Le service de mise en relation ne répond pas. Réessaie plus tard.');
    });
  };
  start();
  return link;
}
