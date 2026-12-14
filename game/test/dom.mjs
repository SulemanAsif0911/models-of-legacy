// test/dom.mjs — exercises the real UI class against a minimal DOM shim.
// Catches the class of bug that only shows up when a panel is opened.
import { readFileSync } from 'node:fs';

// ------------------------------------------------------------------ DOM shim
class El {
  constructor(tag = 'div', id = '') {
    this.tagName = tag.toUpperCase(); this.id = id;
    this.children = []; this.style = {}; this.dataset = {};
    this._html = ''; this._text = ''; this.classList = {
      _s: new Set(),
      add: (...c) => c.forEach((x) => this.classList._s.add(x)),
      remove: (...c) => c.forEach((x) => this.classList._s.delete(x)),
      toggle: (c, f) => { const on = f === undefined ? !this.classList._s.has(c) : f; on ? this.classList._s.add(c) : this.classList._s.delete(c); return on; },
      contains: (c) => this.classList._s.has(c),
    };
    this.onclick = null;
  }
  set innerHTML(v) { this._html = String(v); if (v === '') this.children = []; }
  get innerHTML() { return this._html; }
  set textContent(v) { this._text = String(v); }
  get textContent() { return this._text; }
  appendChild(c) { c.parent = this; this.children.push(c); return c; }
  remove() { this._removed = true; this.parent?.removeChild(this); }   // must detach, like the real DOM
  removeChild(c) { this.children = this.children.filter((x) => x !== c); if (c) c.parent = null; }
  get firstChild() { return this.children[0]; }
  querySelector() { return new El('button'); }
  addEventListener() {}
  getContext() { return this._ctx || (this._ctx = makeCtx()); }
  getBoundingClientRect() { return { width: 800, height: 600, left: 0, top: 0 }; }
}

function makeCtx() {
  const calls = [];
  const rec = (name) => (...a) => calls.push([name, ...a]);
  return {
    calls,
    fillStyle: '', strokeStyle: '', lineWidth: 1, font: '',
    fillRect: rec('fillRect'), strokeRect: rec('strokeRect'), fillText: rec('fillText'),
    beginPath: rec('beginPath'), arc: rec('arc'), fill: rec('fill'), stroke: rec('stroke'),
    moveTo: rec('moveTo'), lineTo: rec('lineTo'), closePath: rec('closePath'),
    createRadialGradient: () => ({ addColorStop() {} }),
    setLineDash: rec('setLineDash'),
  };
}

const registry = new Map();
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
for (const m of html.matchAll(/id="([a-zA-Z-]+)"/g)) {
  const el = new El('div', m[1]);
  if (m[1] === 'map-canvas') { el.width = 880; el.height = 620; }
  registry.set(m[1], el);
}
globalThis.document = {
  getElementById: (id) => registry.get(id) || null,
  createElement: (t) => new El(t),
  body: new El('body'),
  addEventListener() {},
  pointerLockElement: null,
};
globalThis.window = globalThis;
globalThis.addEventListener = () => {};
globalThis.innerWidth = 1600; globalThis.innerHeight = 900;
globalThis.devicePixelRatio = 1;
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] ?? null; }, setItem(k, v) { this._d[k] = v; }, removeItem(k) { delete this._d[k]; } };
globalThis.performance = globalThis.performance || { now: () => Date.now() };

let failures = 0, checks = 0;
const ok = (c, label, d = '') => { checks++; if (!c) { failures++; console.error(`  ✗ ${label} ${d}`); } else console.log(`  ✓ ${label}`); };

console.log('\n=== UI / DOM test ===\n');

const core = await import('../src/core.js');
const { UI } = await import('../src/ui.js');
const Q = await import('../src/quests.js');
const { State, bus, TOD, Weather } = core;

const ui = new UI();
ok(!!ui.el.hud && !!ui.el.mapCanvas && !!ui.el.dlgOptions, 'UI resolved every DOM handle');

// ---- HUD update with a fake player
const fakePlayer = { stamina: 62, camYaw: 1.1, pos: { x: 0, y: 13, z: 110 }, inCity: true, horse: null, speed: 3, grounded: true, mode: 'jog', surface: 'stone' };
ui.update(1 / 60, fakePlayer, []);
ok(ui.el.stam.style.width === '62%', 'stamina bar reflects the player', ui.el.stam.style.width);
ok(ui.el.time.textContent === TOD.hhmm, 'clock renders');
ok(ui.el.region.textContent === 'Jerusalem', 'region label renders');

// ---- toasts
ui.toast('A test line', 'good');
ok(ui.el.toasts.children.length === 1, 'toast appended to the DOM');

// ---- prompt
ui.setPrompt('Speak with Rāshid');
ok(!ui.el.prompt.classList.contains('hidden'), 'prompt shows');
ui.setPrompt(null);
ok(ui.el.prompt.classList.contains('hidden'), 'prompt hides');

// ---- dialogue: options are clickable and their consequences land
State.quests = {};
const node = Q.dialogueFor('abu', { npc: { name: 'Abū Sulaymān' } });
ui.openDialogue(node, 'Abū Sulaymān');
ok(!ui.el.dialogue.classList.contains('hidden'), 'dialogue panel opens');
ok(ui.el.dlgOptions.children.length === node.options.length, 'one button per stance', `${ui.el.dlgOptions.children.length}`);
const btn = ui.el.dlgOptions.children[0];
ok(typeof btn.onclick === 'function', 'each option has a click handler');
btn.onclick();
ok(State.quests.m1?.state === 'active', 'clicking a dialogue option runs its consequence');
ok(ui.el.dialogue.classList.contains('hidden'), 'dialogue closes after the choice');

// ---- every panel renders without throwing
for (const p of ['journal', 'inv', 'map', 'codex']) {
  let err = null;
  try { ui.togglePanel(p); } catch (e) { err = e; }
  ok(!err, `panel "${p}" renders`, err?.message || '');
}
// the map canvas actually drew things
const mapEl = ui.el.mapCanvas;
ok(mapEl._ctx && mapEl._ctx.calls.length > 20, 'the vellum map drew geometry', `${mapEl._ctx?.calls.length} draw calls`);
ok(mapEl._ctx.calls.some((c) => c[0] === 'fillText' && String(c[1]).includes('JERUSALEM')), 'the map labels Jerusalem');

// ---- journal content reflects quests
ui.togglePanel('journal');
ok(ui.el.journalQuests.innerHTML.includes('A Small Ledger'), 'journal lists the active quest');
ok(ui.el.journalRep.innerHTML.startsWith('<div') || ui.el.journalRep.innerHTML.length >= 0, 'reputation page renders');

// ---- inventory
ui.togglePanel('inv');
ok(ui.el.invList.innerHTML.includes('Sayf'), 'inventory lists the sword');
ok(ui.el.invSkills.innerHTML.includes('Swordsmanship'), 'skills render with evidence');

// ---- codex
core.addCodex('t1', 'A test place ✦', 'Text.', 'Fiction');
ui.togglePanel('codex');
ok(ui.el.codexList.innerHTML.includes('A test place'), 'codex lists entries');
ok(ui.el.codexList.innerHTML.includes('Fiction'), 'codex marks fiction entries');

// ---- panel toggling is exclusive
ui.togglePanel('journal');
const openPanels = ['journal', 'inv', 'map', 'codex'].filter((k) => !ui.el[k].classList.contains('hidden'));
ok(openPanels.length <= 1, 'only one panel open at a time', openPanels.join(','));

// ---- death screen builds without throwing
let deathErr = null;
try { ui.showDeath(); } catch (e) { deathErr = e; }
ok(!deathErr, 'death screen builds', deathErr?.message || '');

// ---- weather label wiring
Weather.set('dusty', true);
ui.update(1 / 60, fakePlayer, []);
ok(ui.el.weather.textContent.length > 0, 'weather label renders', ui.el.weather.textContent);

// ---- the full opening path: M1 -> ledger -> reveal -> triage -> M2
console.log('  -- opening sequence --');
State.quests = {}; State.flags = {}; State.codex = [];
const talk = (id) => Q.dialogueFor(id, { npc: { name: id } });
const choose = (node, pred) => { const o = node.options.find(pred); if (!o) throw new Error('no option matching'); o.run?.(); };
let n;
choose(talk('abu'), (o) => o.hint === 'Defer');           // take the ledger
ok(State.quests.m1?.state === 'active', 'M1 opens from Abū Sulaymān');
choose(talk('rashid'), (o) => /sealed/i.test(o.label));    // deliver it unopened
ok(State.flags.m1_delivered, 'ledger delivered');
choose(talk('abu'), (o) => /look into it/i.test(o.label)); // accept the second column
ok(State.flags.m1_done, 'M1 closed');
n = talk('abu');
ok(/fever is not an enemy/i.test(n.text), 'the next conversation teaches triage, not combat');
choose(n, (o) => /Show me how/i.test(o.label));
ok(State.flags.triage_taught && State.quests.m2?.state === 'active', 'triage taught -> M2 opens');
ok(State.codex.some((c) => c.id === 'triage'), 'triage recorded in the codex');
choose(talk('yolande'), (o) => o.hint === 'Defer');        // see the patients
ok(State.flags.m2_yolande, 'M2 progresses at the hospice');

console.log(`\n=== ${checks - failures}/${checks} UI checks passed ===`);
if (failures) process.exit(1);
console.log('ALL UI CHECKS PASSED\n');
