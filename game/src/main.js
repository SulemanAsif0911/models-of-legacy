// main.js — boot, loop, wiring. This is the playable build.
import * as THREE from '../vendor/three.module.js';
import {
  Input, TOD, Weather, State, bus, clamp, AudioHooks, groundHeight, surfaceAt,
  saveGame, readSave, applySave, gainSkill, rep, repRegard, addCodex, addJournal, rand, angleDelta, TAU, CITY, regionAt,
} from './core.js';
import { buildWorld, anchors, landmarks } from './world.js';
import { Player } from './player.js';
import { NPC, populate, ARCHETYPES } from './npc.js';
import { Horse } from './horse.js';
import { Atmosphere } from './atmosphere.js';
import { UI } from './ui.js';
import { dialogueFor, startQuest, advanceQuest, QUESTS, has, F } from './quests.js';

const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(66, innerWidth / innerHeight, 0.1, 2400);

// ---------------------------------------------------------------- boot
let world, player, npcs, horse, atmosphere, ui;
let started = false, paused = false;

function build() {
  world = buildWorld(scene);
  world.scene = scene;
  atmosphere = new Atmosphere(scene, world.lights);
  player = new Player(scene, camera, world);
  player.health = 100;

  const specs = [
    { kind: 'civilian', x: anchors.clinic.x + 1.2, z: anchors.clinic.z, name: 'Abū Sulaymān ✦', role: 'medic', dialogueId: 'abu', hours: [6, 22], home: { x: anchors.clinic.x, z: anchors.clinic.z }, work: { x: anchors.clinic.x + 1.2, z: anchors.clinic.z }, dialogue: { greeting: '' } },
    { kind: 'merchant', x: 4, z: 108, name: 'Rāshid ✦', role: 'broker', dialogueId: 'rashid', hours: [6, 21], home: { x: 4, z: 108 }, work: { x: 4, z: 108 }, dialogue: { greeting: '' } },
    { kind: 'civilian', x: anchors.hospice.x, z: anchors.hospice.z, name: 'Sister Yolande ✦', role: 'keeper', dialogueId: 'yolande', hours: [5, 23], home: { x: anchors.hospice.x, z: anchors.hospice.z }, work: { x: anchors.hospice.x + 1, z: anchors.hospice.z }, dialogue: { greeting: '' } },
    { kind: 'merchant', x: anchors.workshop.x, z: anchors.workshop.z + 2, name: 'Umm Ilyās ✦', role: 'mason', dialogueId: 'umm', hours: [6, 20], home: { x: anchors.workshop.x, z: anchors.workshop.z }, work: { x: anchors.workshop.x + 1, z: anchors.workshop.z }, dialogue: { greeting: '' } },
    { kind: 'civilian', x: anchors.well.x + 2.6, z: anchors.well.z + 1.2, name: 'the water carrier ✦', role: 'carrier', dialogueId: 'well', hours: [5, 20], home: { x: anchors.well.x, z: anchors.well.z }, work: { x: anchors.well.x + 2.6, z: anchors.well.z + 1.2 }, dialogue: { greeting: '' } },
    { kind: 'child', x: 26, z: 96, name: 'the boy ✦', role: 'child', dialogueId: 'boy', hours: [7, 20], home: { x: 26, z: 96 }, work: { x: 30, z: 92 }, dialogue: { greeting: '' } },
  ].filter(Boolean);
  npcs = populate(scene, anchors, specs);
  // keep a handle to the named cast for interaction
  world.named = npcs.filter((n) => n.dialogueId);

  horse = new Horse(scene, anchors.stable.x + 3, anchors.stable.z + 1, 'desert');
  player.horse = horse;
  player.world.anchorPoints = [
    { kind: 'clinic', x: anchors.clinic.x + 2.4, z: anchors.clinic.z, label: 'the clinic' },
    { kind: 'home', x: anchors.home.x + 2.4, z: anchors.home.z, label: 'your door' },
    { kind: 'hospice', x: anchors.hospice.x + 2.4, z: anchors.hospice.z, label: 'the hospice' },
    { kind: 'workshop', x: anchors.workshop.x + 2.4, z: anchors.workshop.z, label: 'the mason\u2019s workshop' },
    { kind: 'stable', x: anchors.stable.x + 2.4, z: anchors.stable.z, label: 'the stables' },
    { kind: 'well', x: anchors.well.x + 1.9, z: anchors.well.z + 1.9, label: 'the well' },
    { kind: 'cistern', x: anchors.cistern.x, z: anchors.cistern.z + 3, label: 'the cistern mouth' },
  ];
  ui = new UI();
  ui.playerX = player.pos.x; ui.playerZ = player.pos.z;
  bus.on('footstep', ({ x, z, y, surface, mode }) => {
    const rate = surface === 'stone' ? 1 : surface === 'sand' ? 0.8 : 0.4;
    if (Math.random() < rate * (mode === 'crouch' ? 0.35 : 1)) {
      atmosphere.burst(x, y, z, surface === 'sand' ? 0.5 : 0.3, surface === 'sand' ? 0.3 : 0.16, 0.8);
    }
  });
  bus.on('hoof', ({ x, z, surface, speed }) => {
    if (surface === 'stone' && speed > 4) return;
    atmosphere.burst(x, groundHeight(x, z), z, 1.0 + speed * 0.12, 0.22 + speed * 0.03, 1.4);
  });
  // the world's own clock: weather fronts roll in through the day
  scheduleWeather();
  bus.on('revive', () => {
    player.dead = false; player.health = 100; State.player.health = 100;
    player.pos.set(anchors.clinic.x + 3, groundHeight(anchors.clinic.x + 3, anchors.clinic.z + 3), anchors.clinic.z + 3);
    player.stamina = 100; player.debris = [];
    ui.toast('You wake in the clinic. Someone left water by the mat.');
  });
  bus.on('npc-died', ({ npc }) => {
    if (npc.name) ui.toast(`${npc.name} is dead. The city closes around the gap.`, 'bad');
  });
  bus.on('open-shop', ({ npc }) => ui.toast('He shows you salted fish, indigo, and a rope of doubtful age. You buy nothing.'));
  window.__AOT = { scene, player, npcs, horse, atmosphere, ui, world, THREE, State, TOD, Weather };
}

// weather fronts: a Markov chain biased by region and time (doc 12)
function scheduleWeather() {
  const roll = () => {
    const r = Math.random();
    if (r < 0.05) return 'sandstorm';
    if (r < 0.28) return 'dusty';
    if (r < 0.42) return 'strongwind';
    if (r < 0.62) return 'lightwind';
    if (r < 0.78) return 'clear';
    return 'cloudy';
  };
  const tick = () => {
    Weather.set(roll(), false);
    bus.emit('toast', { text: `The wind changes — ${Weather.target.label}.` });
    setTimeout(tick, rand(90000, 210000));
  };
  setTimeout(tick, 75000);
}

// ---------------------------------------------------------------- interaction
function interact() {
  const t = player.interactTarget;
  if (!t) return;
  if (t.type === 'npc') {
    const n = t.ref;
    const id = n.dialogueId || 'default';
    const node = dialogueFor(id, { npc: n });
    ui.openDialogue(node, n.name || n.arch.label);
    AudioHooks.fire('VO', 'dialogue_open');
    paused = false;
    TOD.paused = true;
    return;
  }
  if (t.type === 'anchor') {
    handleAnchor(t.ref);
    return;
  }
  if (t.type === 'horse') { t.ref.mount(player); return; }
  if (t.type === 'prop') {
    const p = t.ref;
    if (p.loot) { ui.toast('You take what is inside.'); p.loot = null; }
    else ui.toast('Nothing but dust and someone else\u2019s work.');
    return;
  }
}

function handleAnchor(a) {
  const P = State.player;
  switch (a.kind) {
    case 'clinic':
      ui.toast('The clinic smells of myrrh and old paper. Abū Sulaymān is grinding something.');
      break;
    case 'home':
      ui.toast('Your mother\u2019s house. The shutters are open; she is not in.');
      break;
    case 'hospice':
      if (!State.flags.seenHospice) {
        F('seenHospice');
        addCodex('hospice', 'The leper hospice ✦', 'Forty patients, three nuns, and no money. Outside the north wall, where the wind carries the smell away from the city — a piece of practical mercy disguised as architecture.', 'Fiction');
        repRegard('hospice', 2, 'You walked to the hospice by choice.');
      }
      ui.toast('The hospice courtyard. Someone is singing badly, and it helps.');
      break;
    case 'workshop':
      ui.toast('Stone dust, a crane, and three apprentices who stop talking when you come in.');
      break;
    case 'stable':
      ui.toast('The stables. A boy is mucking out and pretending not to watch you.');
      break;
    case 'well':
      P.health = Math.min(100, P.health + 4);
      ui.toast('You drink. The water tastes of iron.');
      AudioHooks.fire('Object', 'water_drink');
      break;
    case 'cistern':
      if (State.quests.m3 && State.quests.m3.state === 'active') {
        // the M3 discovery: Samir in the cistern
        F('m3_rescued');
        advanceQuest('m3', 3);
        gainSkill('exploration', 'You went into the cistern after a stranger.');
        addCodex('tunnel', 'The junction beneath the dyers\u2019 lane', 'A vaulted junction, three ways. The boy was wedged at the second turn with a broken tibia and a sack of stolen lime. The way east is passable. The way north is not.', 'Fiction');
        ui.toast('You find Samīr wedged at the junction, leg broken, breathing. You splint it and carry him out.');
        P.health = Math.max(12, P.health - 8);
      } else {
        ui.toast('The cistern mouth. Cold air, and the sound of water a long way down.');
      }
      break;
    default: ui.toast(a.label || 'Nothing here.');
  }
}

// ---------------------------------------------------------------- save / load
function doSave() {
  const ok = saveGame({
    playerPos: [player.pos.x, player.pos.z],
    navYaw: player.camYaw,
  });
  ui.toast(ok ? 'Saved.' : 'Could not save in this browser.', ok ? 'good' : 'bad');
}
function doLoad() {
  const d = readSave();
  if (!d) { ui.toast('No save found.', 'bad'); return; }
  applySave(d);
  if (d.playerPos) {
    player.pos.set(d.playerPos[0], groundHeight(d.playerPos[0], d.playerPos[1]), d.playerPos[1]);
    player.health = State.player.health;
    player.stamina = State.player.stamina;
  }
  player.camYaw = d.navYaw ?? player.camYaw;
  ui.refreshObjective();
  ui.toast('Loaded.');
}

// ---------------------------------------------------------------- loop
let last = performance.now(), acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!started) return;

  if (!paused && !ui.el.dlgOpen) {
    TOD.advance(dt);
    State.playtime += dt;
  }
  Weather.update(dt);

  if (!ui.el.dlgOpen && !paused) {
    player.update(dt, Input, npcs, world.props);
    player.updateDebris(dt);
    for (const n of npcs) n.update(dt, player, npcs);
    if (player.horse) player.horse.update(dt, player, npcs);
  }

  atmosphere.update(dt, camera, player);
  ui.update(dt, player, npcs);
  ui.playerX = player.pos.x; ui.playerZ = player.pos.z;

  // prompt
  if (player.interactTarget && !ui.el.dlgOpen) {
    const t = player.interactTarget;
    let label = 'Interact';
    if (t.type === 'npc') label = `Speak with ${t.ref.name || t.ref.arch.label}`;
    else if (t.type === 'horse') label = 'Mount the horse';
    else if (t.type === 'prop') label = t.ref.loot ? 'Search' : 'Examine';
    else if (t.type === 'anchor') label = t.ref.label ? `Use ${t.ref.label}` : 'Use';
    ui.setPrompt(label);
    if (Input.hit('KeyE')) interact();
  } else ui.setPrompt(null);

  // global keys
  if (Input.hit('Escape')) {
    if (ui.el.dlgOpen) { ui.closeDialogue(); TOD.paused = false; }
    else if (ui.el.panel) ui.togglePanel(ui.el.panel);
    else paused = !paused;
  }
  if (Input.hit('KeyJ') || Input.hit('Tab')) ui.togglePanel('journal');
  if (Input.hit('KeyI')) ui.togglePanel('inv');
  if (Input.hit('KeyM')) ui.togglePanel('map');
  if (Input.hit('KeyC')) ui.togglePanel('codex');
  if (Input.hit('F5')) doSave();
  if (Input.hit('F9')) doLoad();
  if (Input.hit('KeyT')) {
    TOD.set(TOD.hours + 2);
    if (TOD.hours > 18.4 || TOD.hours < 5.5) bus.emit('toast', { text: 'Two hours pass. The lanterns come up.' });
    else bus.emit('toast', { text: 'Two hours pass.' });
  }
  if (Input.hit('KeyP')) AudioHooks.debug = !AudioHooks.debug;
  if (Input.hit('KeyG')) Weather.set(Weather.preset === 'sandstorm' ? 'clear' : 'sandstorm');

  // a closed conversation releases the clock
  if (!ui.el.dlgOpen && TOD.paused) TOD.paused = false;

  Input.endFrame();
  renderer.render(scene, camera);
}

// ---------------------------------------------------------------- start
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

document.getElementById('btn-play').onclick = () => {
  const btn = document.getElementById('btn-play');
  btn.disabled = true;
  btn.textContent = 'BUILDING…';
  document.getElementById('loading').classList.remove('hidden');
  setTimeout(() => {
    try {
      build();
      started = true;
      document.getElementById('start').classList.add('hidden');
      document.getElementById('hud').classList.remove('hidden');
      document.getElementById('loading').classList.add('hidden');
      canvas.requestPointerLock?.();
      canvas.addEventListener('click', () => canvas.requestPointerLock?.());
      ui.toast('06:10. The gate opens. Karim has a fever to carry and a master to answer to.');
      ui.refreshObjective();
      ui.toast('Press J for the journal. Speak to Abū Sulaymān at the clinic.');
    } catch (err) {
      console.error(err);
      document.getElementById('loading').classList.add('hidden');
      btn.disabled = false;
      btn.textContent = 'ERROR — SEE CONSOLE';
      document.getElementById('load-note').textContent = String(err?.message || err);
    }
  }, 30);
};

// keyboard: allow starting with Enter
addEventListener('keydown', (e) => {
  if (e.code === 'Enter' && !started) document.getElementById('btn-play')?.click();
});

Input.init(canvas);
requestAnimationFrame(frame);

// expose for automated smoke-testing
window.__AOT_TEST = { build, frame, get started() { return started; }, set started(v) { started = v; } };
