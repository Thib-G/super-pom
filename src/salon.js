// Le salon d'une partie en ligne : qui est là, qui est prêt, départ, pause, départs imprévus.
// N'affiche rien lui-même : prévient main.js, qui tient les menus et la course.
import { HEROS, PREMIER, existe } from './heros.js';
import { VERSION, cleanName, connect, createSync } from './reseau.js';

const QUIET = 15000, QUIET_PAUSE = 60000; // sans nouvelles pendant ce temps, l'autre est considéré comme parti

// on : { change() l'écran est à refaire, circuit(id), load(circuit, players), launch({ seed, players, me }), pause(), resume(), left(), broken() }
export function createSalon(mine, circuits, on, options) {
  let link = null, clock = 0, plan = null, loaded = [false, false];
  const salon = {
    stage: 'entree', // entree, appel (on compose), attente (code affiché), salon (à deux)
    code: '', host: false, note: '', other: null, ready: false, paused: false, lost: false, sync: null, live: false, // paused : 'autre' si c'est l'autre qui l'a demandé
    get me() { return salon.host ? 0 : 1; },
  };
  const hero = (h) => (existe(h) ? h : PREMIER);
  const read = (m) => ({ name: cleanName(m.name), hero: hero(m.hero), ready: m.ready === true });
  const card = () => { const m = mine(); return { name: cleanName(m.name), hero: m.hero, ready: salon.ready, ...(salon.host && { circuit: m.circuit }) }; };
  const title = (p) => p.name || HEROS[p.hero].name;
  salon.otherName = () => (salon.other ? title(salon.other) : 'l’autre joueur');

  function stop(note = '') {
    const old = link;
    link = null; clearInterval(clock);
    old?.close();
    Object.assign(salon, { note, stage: 'entree', code: '', other: null, ready: false, paused: false, sync: null });
    plan = null;
  }
  function closed(note) { // l'autre n'est plus là
    if (salon.live) {
      const old = link;
      link = null; clearInterval(clock); old?.close();
      salon.lost = true; salon.ready = false;
      const wasPaused = salon.paused;
      salon.paused = false;
      on.left(wasPaused);
    } else if (salon.sync) { // au classement : on garde l'écran, sans revanche possible
      const name = salon.otherName();
      const old = link;
      link = null; clearInterval(clock); old?.close();
      salon.lost = true; salon.ready = false; salon.note = `${name} est parti.`;
      on.change();
    } else { stop(note); on.change(); }
  }

  async function begin(m) {
    if (plan) return;
    plan = m; loaded = [false, false];
    on.change();
    try { await on.load(m.circuit, m.players); } catch (e) { console.error(e); link?.say({ t: 'adieu' }); stop('Le chargement a échoué, réessaie.'); on.change(); return; }
    if (plan !== m || !link) return;
    link.say({ t: 'charge', race: m.race });
    arrive(salon.me);
  }
  function arrive(who) {
    loaded[who] = true;
    if (!loaded[0] || !loaded[1]) return;
    const { race, seed, players } = plan;
    plan = null;
    salon.sync = createSync({ race, send: (b) => link?.send(b) });
    Object.assign(salon, { ready: false, paused: false, lost: false, live: true, note: '' });
    salon.other.ready = false;
    on.launch({ seed, players, me: salon.me });
  }
  function maybeStart() {
    if (!salon.host || plan || !salon.ready || !salon.other?.ready) return;
    const [race, seed] = crypto.getRandomValues(new Uint32Array(2)), me = card(), m = { t: 'depart', race, seed, circuit: me.circuit, players: [me, salon.other].map((p) => ({ hero: p.hero, name: p.name })) };
    link.say(m);
    begin(m);
  }

  const uint = (v) => Number.isInteger(v) && v >= 0 && v < 2 ** 32;
  function message(m) {
    if (m.t === 'plein') { stop('Cette partie est déjà complète.'); return on.change(); }
    if (m.t === 'salut') {
      if (m.v !== VERSION) {
        link.say({ t: 'salut', v: VERSION, ...card() }); // au cas où le premier ne serait pas parti
        stop('Vous n’avez pas la même version du jeu : rechargez la page tous les deux.');
        return on.change();
      }
      salon.other = read(m); salon.stage = 'salon'; salon.note = '';
      if (!salon.host && circuits.includes(m.circuit)) on.circuit(m.circuit);
      return on.change();
    }
    if (!salon.other) return;
    if (m.t === 'adieu') closed(`${salon.otherName()} est parti.`);
    else if (m.t === 'choix') {
      salon.other = read(m);
      if (salon.host && plan && !salon.other.ready) { plan = null; salon.ready = false; link.say({ t: 'choix', ...card() }); } // a changé d'avis au moment du départ
      if (!salon.host && circuits.includes(m.circuit)) on.circuit(m.circuit);
      maybeStart();
      on.change();
    } else if (m.t === 'depart' && !salon.host && salon.ready && !salon.live && uint(m.race) && uint(m.seed) && circuits.includes(m.circuit) && Array.isArray(m.players) && m.players.length === 2) {
      begin({ race: m.race, seed: m.seed, circuit: m.circuit, players: m.players.map((p) => ({ hero: hero(p?.hero), name: cleanName(p?.name) })) });
    } else if (m.t === 'charge' && plan && m.race === plan.race) arrive(1 - salon.me);
    else if (m.t === 'pause' && salon.live) { salon.paused = 'autre'; on.pause(); }
    else if (m.t === 'reprise' && salon.live) { salon.paused = false; on.resume(); }
    else if (m.t === 'ecart' && salon.live) broken();
  }
  function broken() {
    salon.live = false; salon.sync = null; salon.ready = salon.paused = false;
    salon.note = 'Vos deux appareils ne montraient plus la même course : recommencez.';
    on.broken();
  }

  async function dial(code) {
    stop();
    salon.host = !code; salon.stage = 'appel';
    on.change();
    let mineLink = null;
    const live = () => link === mineLink;
    try {
      mineLink = await connect(code, {
        code(c) { salon.code = c; salon.stage = 'attente'; on.change(); },
        open() { link.say({ t: 'salut', v: VERSION, ...card() }); },
        message(m) { if (live()) message(m); },
        data(b) { if (live()) salon.sync?.receive(b); },
        closed() { if (live()) closed(salon.other ? `${salon.otherName()} est parti.` : 'La connexion a été coupée.'); },
        error(text) { if (live()) { stop(text); on.change(); } },
      }, options);
      if (salon.stage !== 'appel') return mineLink.close(); // on a renoncé entre-temps
      link = mineLink;
    } catch (e) { console.error(e); stop('Le service de mise en relation ne se charge pas. Vérifie ta connexion.'); return on.change(); }
    // Continue aussi quand l'onglet est caché : l'autre sait qu'on est encore là
    clock = setInterval(() => {
      const { sync } = salon;
      if (!sync) return;
      sync.flush();
      if (performance.now() - sync.heard > (salon.paused ? QUIET_PAUSE : QUIET)) closed();
    }, 500);
  }

  return Object.assign(salon, {
    create: () => dial(''),
    join: (code) => dial(code),
    changed() { salon.ready = false; link?.say({ t: 'choix', ...card() }); on.change(); }, // héros, prénom ou circuit
    toggle(ready = !salon.ready) { if (!salon.other || plan || salon.live || salon.lost) return; salon.ready = ready; link?.say({ t: 'choix', ...card() }); maybeStart(); on.change(); },
    pause() { salon.paused = true; link?.say({ t: 'pause' }); },
    resume() { salon.paused = false; link?.say({ t: 'reprise' }); },
    leave() { link?.say({ t: 'adieu' }); salon.live = false; stop(); },
    get starting() { return !!plan; },
    // Une fois par image pendant la course
    pump() {
      const { sync } = salon;
      if (!sync || !link) return;
      sync.pump();
      if (sync.broken >= 0 && salon.live) { console.error(`Courses différentes dès le pas ${sync.broken}`); link.say({ t: 'ecart' }); broken(); }
    },
  });
}
