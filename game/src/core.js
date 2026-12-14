// core.js — shared state, math, events, save/load, audio hooks (no audio produced).
import * as THREE from '../vendor/three.module.js';

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, l, dt) => lerp(a, b, 1 - Math.exp(-l * dt));
export const rand = (a, b) => a + Math.random() * (b - a);
export const randi = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const smoothstep = (t) => t * t * (3 - 2 * t);
export const TAU = Math.PI * 2;
export function angleDelta(a, b) { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }

// ---------------------------------------------------------------- event bus
class Bus {
  constructor() { this.m = new Map(); }
  on(k, f) { (this.m.get(k) || this.m.set(k, []).get(k)).push(f); return () => this.off(k, f); }
  off(k, f) { const a = this.m.get(k); if (a) { const i = a.indexOf(f); if (i >= 0) a.splice(i, 1); } }
  emit(k, p) { const a = this.m.get(k); if (a) for (const f of a.slice()) f(p); }
}
export const bus = new Bus();

// ------------------------------------------------------- audio hook layer
// Per the design: event ids only, NO audio assets are produced at this stage.
export const AudioHooks = (() => {
  const CATS = ['Env','Weather','Move','Combat','Horse','VO','Cine','Object','UI'];
  const log = [];
  let enabled = false;
  return {
    CATS,
    fire(category, id, opts = {}) {
      if (!CATS.includes(category)) console.warn('bad audio category', category);
      const ev = { category, id, t: performance.now(), ...opts };
      log.push(ev);
      if (log.length > 400) log.shift();
      if (enabled) console.debug('[audio-hook]', category, id);
      bus.emit('audio', ev);
    },
    get log() { return log; },
    set debug(v) { enabled = v; },
    catalogue() {
      const m = {};
      for (const e of log) (m[e.category] ||= new Set()).add(e.id);
      const out = {};
      for (const k in m) out[k] = [...m[k]].sort();
      return out;
    },
  };
})();

// ---------------------------------------------------------------- time of day
export const TOD = {
  // 1 real second = 1.2 in-game minutes at default (day = 48 real min), per doc 11
  minutesPerSecond: 1.2,
  hours: 6.1,          // start at 06:10
  day: 1,              // campaign day counter
  paused: false,
  advance(dt) {
    if (this.paused) return;
    this.hours += (dt * this.minutesPerSecond) / 60;
    while (this.hours >= 24) { this.hours -= 24; this.day++; bus.emit('newday', this.day); }
  },
  get t() { return this.hours / 24; },              // 0..1, 0 = midnight
  get hhmm() {
    const h = Math.floor(this.hours), m = Math.floor((this.hours - h) * 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  },
  set(h) { this.hours = ((h % 24) + 24) % 24; },
};

// ---------------------------------------------------------------- game state
export const State = {
  player: {
    name: 'Karim ibn Yūsuf',
    health: 100, healthMax: 100,
    stamina: 100, staminaMax: 100,
    winded: false,
    wounds: [false, false, false],       // per doc 15: three wound states
    dirham: 34, dinars: 2,
    skills: { swordsmanship: 0, defense: 0, archery: 0, stealth: 0, horsemanship: 0, exploration: 0, negotiation: 0 },
    skillEvidence: {},                    // skill -> [strings]
    skillGainsToday: {},
  },
  flags: {},
  quests: {},          // id -> {state:'active'|'done'|'failed', step:number, title, note}
  journal: [],         // {title, text, meta}
  codex: [],           // {id, title, text, kind:'Attested'|'Reconstructed'|'Fiction'}
  reputation: {        // doc 04: five axes + per-locality regard
    reliability: 0, standing: 0, trust: 0, credit: 0,
    regard: {},        // locality -> value
  },
  repReasons: [],      // {axis, delta, reason, t}
  discovered: new Set(),
  visitedRegions: new Set(),
  kills: 0, innocents: 0,
  playtime: 0,
};

export function rep(axis, delta, reason) {
  const R = State.reputation;
  if (axis === 'regard') { /* handled via repRegard */ }
  R[axis] = clamp((R[axis] || 0) + delta, -100, 100);
  State.repReasons.unshift({ axis, delta, reason });
  if (State.repReasons.length > 12) State.repReasons.pop();
  bus.emit('rep', { axis, delta, reason });
}
export function repRegard(locality, delta, reason) {
  const R = State.reputation.regard;
  R[locality] = clamp((R[locality] || 0) + delta, -100, 100);
  State.repReasons.unshift({ axis: 'regard:' + locality, delta, reason });
  if (State.repReasons.length > 12) State.repReasons.pop();
  bus.emit('rep', { axis: 'regard', locality, delta, reason });
}

// skill gain with the anti-grind daily cap from doc 14
export function gainSkill(skill, evidence, amount = 1) {
  const S = State.player;
  if (!(skill in S.skills)) return;
  const today = TOD.day;
  S.skillGainsToday[skill] = S.skillGainsToday[skill] || {};
  const key = skill + ':' + today;
  S.skillGainsToday[key] = (S.skillGainsToday[key] || 0) + amount;
  if (S.skillGainsToday[key] > 30) return;          // daily cap
  const before = S.skills[skill];
  S.skills[skill] = clamp(before + 0.14 * amount, 0, 10);
  if (Math.floor(S.skills[skill]) > Math.floor(before)) {
    bus.emit('skillup', { skill, level: Math.floor(S.skills[skill]) });
  }
  (S.skillEvidence[skill] ||= []).unshift(evidence);
  if (S.skillEvidence[skill].length > 6) S.skillEvidence[skill].pop();
}

export function addJournal(title, text, meta = '') {
  State.journal.unshift({ title, text, meta, t: TOD.hhmm });
  bus.emit('journal', { title });
}
export function addCodex(id, title, text, kind) {
  if (State.codex.some((c) => c.id === id)) return;
  State.codex.push({ id, title, text, kind });
  bus.emit('codex', { title, kind });
}

// ---------------------------------------------------------------- save / load
const SAVE_KEY = 'aot.save.v1';
export function saveGame(extra) {
  const data = {
    v: 1,
    tod: { hours: TOD.hours, day: TOD.day },
    player: { ...State.player },
    flags: State.flags,
    quests: State.quests,
    journal: State.journal.slice(0, 40),
    codex: State.codex,
    reputation: State.reputation,
    repReasons: State.repReasons,
    discovered: [...State.discovered],
    visitedRegions: [...State.visitedRegions],
    kills: State.kills, innocents: State.innocents,
    playtime: State.playtime,
    ...extra,
  };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); return true; } catch (e) { console.warn(e); return false; }
}
export function readSave() {
  try { const s = localStorage.getItem(SAVE_KEY); return s ? JSON.parse(s) : null; } catch { return null; }
}
export function applySave(data) {
  if (!data || data.v !== 1) return false;
  TOD.hours = data.tod.hours; TOD.day = data.tod.day;
  Object.assign(State.player, data.player);
  State.flags = data.flags || {};
  State.quests = data.quests || {};
  State.journal = data.journal || [];
  State.codex = data.codex || [];
  State.reputation = data.reputation || State.reputation;
  State.repReasons = data.repReasons || [];
  State.discovered = new Set(data.discovered || []);
  State.visitedRegions = new Set(data.visitedRegions || []);
  State.kills = data.kills || 0; State.innocents = data.innocents || 0;
  State.playtime = data.playtime || 0;
  return true;
}
export function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch {} }

// ---------------------------------------------------------------- terrain
// One analytic heightfield shared by the world builder, the player, NPCs, horses
// and the physics props — so nothing ever floats or sinks.
export const WORLD = { size: 1400, cell: 1400 / 180, half: 700 };

function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = smoothstep(xf), v = smoothstep(yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
export function fbm(x, y, oct = 4) {
  let s = 0, amp = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { s += amp * vnoise(x * f, y * f); amp *= 0.5; f *= 2.03; }
  return s;
}

// --- city footprint (from doc 07): walls form a rough rectangle straddling the ridge
export const CITY = {
  x0: -192, x1: 192, z0: -212, z1: 172,       // wall rectangle
  gateNorth: { x: 0, z: 172 },                 // Bab al-Amur (Damascus Gate)
  gateSouth: { x: 34, z: -212 },               // Bab al-Maghariba (Dung Gate)
  gateEast: { x: 192, z: -64 },                // Bab al-Asbat (Lions' Gate)
  gateWest: { x: -192, z: 26 },                // Bab al-Khalil (Jaffa Gate)
  plaza: { x: 0, z: 122 },
};

// Region helper: 0 = city, 1 = desert (east), 2 = mountains (north-east), 3 = coast (west)
export function regionAt(x, z) {
  if (x > CITY.x0 - 18 && x < CITY.x1 + 18 && z > CITY.z0 - 18 && z < CITY.z1 + 18) return 0;
  if (z > 250) return 2;
  if (x > 250) return 1;
  if (x < -320) return 3;
  return 1;
}
export const REGION_NAME = ['Jerusalem', 'the desert road', 'the mountain frontier', 'the coastal road'];

export function groundHeight(x, z) {
  // broad ridge running N–S under the city, terraces down to the valleys
  let h = 4.0
    + 10.0 * Math.exp(-((x * x) / (2 * 7800)))            // city ridge
    + 1.9 * Math.sin(z * 0.0072) * Math.cos(x * 0.0061)
    + 22.0 * fbm(x * 0.0021 + 11.3, z * 0.0021 + 4.7, 4)
    - 9.0;
  // desert basin east: dunes
  const de = Math.max(0, (x - 300) / 420);
  if (de > 0) {
    const dune = Math.sin(x * 0.031 + z * 0.012) * 0.5 + 0.5;
    h += de * (6.5 * dune * (0.4 + fbm(x * 0.01, z * 0.01, 3)) - 3.2);
  }
  // mountain frontier north-east: ridged
  const mt = Math.max(0, (z - 240) / 320);
  if (mt > 0) {
    const r = 1 - Math.abs(fbm(x * 0.0055 + 3.1, z * 0.0055 - 1.7, 4) * 2 - 1);
    h += mt * mt * (52 * r + 12);
  }
  // coastal plain west: flatten
  const co = Math.max(0, (-x - 380) / 300);
  if (co > 0) h = lerp(h, 2.2 - co * 2.0, Math.min(1, co));
  // carve the city plateau flat (doc 07: a defended ridge)
  if (x > CITY.x0 - 70 && x < CITY.x1 + 70 && z > CITY.z0 - 70 && z < CITY.z1 + 70) {
    const inn = 1 - Math.min(1, Math.max(
      Math.abs(x - (CITY.x0 + CITY.x1) / 2) / ((CITY.x1 - CITY.x0) / 2 + 70),
      Math.abs(z - (CITY.z0 + CITY.z1) / 2) / ((CITY.z1 - CITY.z0) / 2 + 70)));
    const plateau = 13.6 + 0.9 * Math.sin(z * 0.02) * 0.4;
    h = lerp(h, plateau, clamp(inn * 1.5, 0, 1) * 0.94);
  }
  return h;
}

// surface type at a point, used by movement, dust, noise and stealth
export function surfaceAt(x, z) {
  const inCity = x > CITY.x0 && x < CITY.x1 && z > CITY.z0 && z < CITY.z1;
  if (inCity) return 'stone';
  const reg = regionAt(x, z);
  if (reg === 1) return 'sand';
  if (reg === 2) return 'rock';
  if (reg === 3) return 'dirt';
  return 'dirt';
}
export const SURFACE = {
  stone: { friction: 0.90, speed: 1.02, noise: 1.4, dust: 0.15, label: 'limestone paving' },
  sand: { friction: 0.55, speed: 0.92, noise: 0.6, dust: 1.0, label: 'sand' },
  dirt: { friction: 0.75, speed: 1.00, noise: 1.0, dust: 0.55, label: 'packed earth' },
  rock: { friction: 0.60, speed: 0.80, noise: 1.15, dust: 0.35, label: 'rock and scree' },
};

// ---------------------------------------------------------------- weather
export const Weather = {
  preset: 'clear', wind: 3, windDir: 0.6, dust: 0.08, turbidity: 0.12, humidity: 0.2,
  visibility: 6000, target: null, transition: 0, settling: 0,
  PRESETS: {
    clear:     { wind: 3,  dust: 0.08, turbidity: 0.12, humidity: 0.18, visibility: 6000, label: 'clear' },
    lightwind: { wind: 8,  dust: 0.16, turbidity: 0.18, humidity: 0.2,  visibility: 5500, label: 'light wind' },
    strongwind:{ wind: 17, dust: 0.3,  turbidity: 0.28, humidity: 0.22, visibility: 4000, label: 'strong wind' },
    dusty:     { wind: 10, dust: 0.5,  turbidity: 0.55, humidity: 0.25, visibility: 1600, label: 'dust haze' },
    sandstorm: { wind: 26, dust: 1.0,  turbidity: 0.92, humidity: 0.3,  visibility: 90,   label: 'sandstorm' },
    cloudy:    { wind: 6,  dust: 0.1,  turbidity: 0.32, humidity: 0.5,  visibility: 5000, label: 'overcast' },
    rain:      { wind: 9,  dust: 0.06, turbidity: 0.45, humidity: 0.85, visibility: 2200, label: 'rain' },
  },
  set(preset, instant = false) {
    this.target = this.PRESETS[preset]; this.preset = preset;
    this.transition = instant ? 0.001 : (preset === 'sandstorm' ? 360 : 600);
    if (instant) this.apply(this.target);
    bus.emit('weather', { preset });
  },
  apply(p) { Object.assign(this, { wind: p.wind, dust: p.dust, turbidity: p.turbidity, humidity: p.humidity, visibility: p.visibility }); },
  update(dt) {
    if (this.target) {
      this.transition -= dt;
      const k = clamp(dt / Math.max(0.5, this.transition), 0, 1);
      for (const key of ['wind', 'dust', 'turbidity', 'humidity', 'visibility']) {
        this[key] = lerp(this[key], this.target[key], k * 0.9);
      }
      if (this.transition <= 0) { this.apply(this.target); this.target = null; this.settling = 1; }
    }
    if (this.settling > 0) this.settling = Math.max(0, this.settling - dt / 180);
    this.windDir += Math.sin(performance.now() * 0.00004) * dt * 0.02;
  },
  get isStorm() { return this.dust > 0.75; },
  get windVec() { return new THREE.Vector2(Math.cos(this.windDir), Math.sin(this.windDir)); },
};

// ---------------------------------------------------------------- input
export const Input = {
  keys: new Set(), pressed: new Set(),
  mouse: { dx: 0, dy: 0, down: false, rdown: false, wheel: 0 },
  init(canvas) {
    addEventListener('keydown', (e) => {
      if (['Tab','Space','KeyQ','KeyE','KeyF','KeyH','KeyJ','KeyI','KeyM','KeyC','KeyT','F5','F9'].includes(e.code)) e.preventDefault();
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) this.mouse.down = true;
      if (e.button === 2) this.mouse.rdown = true;
    });
    addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouse.down = false;
      if (e.button === 2) this.mouse.rdown = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === canvas) { this.mouse.dx += e.movementX; this.mouse.dy += e.movementY; }
    });
    canvas.addEventListener('wheel', (e) => { this.mouse.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
  },
  down(...codes) { return codes.some((c) => this.keys.has(c)); },
  hit(code) { return this.pressed.has(code); },
  endFrame() { this.pressed.clear(); this.mouse.dx = 0; this.mouse.dy = 0; this.mouse.wheel = 0; },
};
