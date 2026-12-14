// test/sim.mjs — headless integration test of the playable build's simulation.
// Runs the real modules (world, player, NPCs, horse, atmosphere, quests) with a
// stubbed DOM for N frames and asserts on observable state. No renderer needed.
import * as THREE from '../vendor/three.module.js';

// ---- minimal DOM stubs used by core.js
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] ?? null; }, setItem(k, v) { this._d[k] = v; }, removeItem(k) { delete this._d[k]; } };
globalThis.performance = globalThis.performance || { now: () => Date.now() };

const core = await import('../src/core.js');
const worldMod = await import('../src/world.js');
const { Player } = await import('../src/player.js');
const { populate, NPC, ARCHETYPES } = await import('../src/npc.js');
const { Horse } = await import('../src/horse.js');
const { Atmosphere } = await import('../src/atmosphere.js');
const Q = await import('../src/quests.js');
const { State, TOD, Weather, Input, groundHeight, surfaceAt, regionAt, bus, WORLD, CITY } = core;

let failures = 0, checks = 0;
const ok = (cond, label, detail = '') => {
  checks++;
  if (!cond) { failures++; console.error(`  ✗ ${label} ${detail}`); }
  else if (process.env.VERBOSE) console.log(`  ✓ ${label}`);
};
const near = (a, b, eps) => Math.abs(a - b) <= eps;
const finite = (v) => Number.isFinite(v);

console.log('\n=== THE AGE OF THE EAGLE — headless simulation test ===\n');

// ---------------------------------------------------------------- 1. terrain
console.log('[1] terrain + regions');
let nan = 0, minH = 1e9, maxH = -1e9;
for (let x = -680; x <= 680; x += 17) {
  for (let z = -680; z <= 680; z += 17) {
    const h = groundHeight(x, z);
    if (!finite(h)) nan++;
    minH = Math.min(minH, h); maxH = Math.max(maxH, h);
  }
}
ok(nan === 0, 'groundHeight has no NaN', `(${nan} bad samples)`);
ok(maxH - minH > 30, 'terrain has real relief', `${minH.toFixed(1)}..${maxH.toFixed(1)} m`);
// city plateau should be flat-ish under the walls
let flat = 0;
for (let x = CITY.x0 + 10; x < CITY.x1 - 10; x += 12)
  for (let z = CITY.z0 + 10; z < CITY.z1 - 10; z += 12) if (Math.abs(groundHeight(x, z) - 13.6) < 2.2) flat++;
ok(flat > 300, 'city sits on a level plateau', `${flat} flat samples`);
ok(surfaceAt(0, 0) === 'stone', 'inside the walls the surface is stone');
ok(surfaceAt(500, 0) === 'sand', 'the east is sand');
ok(surfaceAt(470, 470) === 'rock', 'the frontier is rock');
ok(surfaceAt(-500, 0) === 'dirt', 'the coast is packed earth');

// ---------------------------------------------------------------- 2. world build
console.log('[2] world build');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(66, 16 / 9, 0.1, 2400);
let t0 = Date.now();
const world = worldMod.buildWorld(scene);
const buildMs = Date.now() - t0;
world.scene = scene;
const atmo = new Atmosphere(scene, world.lights);
ok(world.colliders.length > 150, 'colliders generated', `${world.colliders.length}`);
ok(world.props.length > 40, 'props generated', `${world.props.length}`);
ok(world.lanterns.length >= 8, 'lanterns placed', `${world.lanterns.length}`);
ok(worldMod.landmarks.length >= 12, 'landmarks registered', `${worldMod.landmarks.length}`);
ok(!!worldMod.anchors.clinic && !!worldMod.anchors.well && !!worldMod.anchors.cistern, 'key anchors exist');
ok(scene.children.length > 10, 'scene populated', `${scene.children.length} objects`);
console.log(`    build took ${buildMs} ms; ${scene.children.length} roots`);

// ---------------------------------------------------------------- 3. player
console.log('[3] player movement, collision, stamina');
const player = new Player(scene, camera, world);
player.health = 100;
const startPos = player.pos.clone();
const fakeInput = { down: (...c) => c.includes('KeyW'), hit: () => false, mouse: { dx: 0, dy: 0, down: false, rdown: false, wheel: 0 } };

// walk forward for 2 s
for (let i = 0; i < 120; i++) player.update(1 / 60, fakeInput, [], world.props);
const moved = player.pos.distanceTo(startPos);
ok(moved > 3, 'player walks when W is held', `${moved.toFixed(2)} m in 2 s`);
ok(finite(player.pos.x) && finite(player.pos.y) && finite(player.pos.z), 'position stays finite');
ok(near(player.pos.y, groundHeight(player.pos.x, player.pos.z), 0.35), 'player is on the ground');

// sprint should cost stamina
player.stamina = 100;
const sprintInput = { down: (...c) => c.includes('KeyW') || c.includes('ShiftLeft'), hit: () => false, mouse: { dx: 0, dy: 0, down: false, rdown: false, wheel: 0 } };
for (let i = 0; i < 120; i++) player.update(1 / 60, sprintInput, [], world.props);
ok(player.stamina < 92, 'sprinting drains stamina', `${player.stamina.toFixed(1)}`);

// collision: aim the player at a building and confirm we do not enter it
const building = world.colliders.find((c) => c.hw > 3 && c.hd > 3);
player.pos.set(building.x, groundHeight(building.x, building.z), building.z + 14);
player.facing = Math.PI;   // -Z, toward the box
const pushInput = { down: (...c) => c.includes('KeyW'), hit: () => false, mouse: { dx: 0, dy: 0, down: false, rdown: false, wheel: 0 } };
player.camYaw = 0;
for (let i = 0; i < 240; i++) player.update(1 / 60, pushInput, [], world.props);
const insideX = Math.abs(player.pos.x - building.x) < building.hw - 0.1;
const insideZ = Math.abs(player.pos.z - building.z) < building.hd - 0.1;
ok(!(insideX && insideZ), 'player cannot walk into a building', `pos ${player.pos.x.toFixed(1)},${player.pos.z.toFixed(1)} box ${building.x.toFixed(1)},${building.z.toFixed(1)}`);

// ---------------------------------------------------------------- 4. NPCs
console.log('[4] NPC life simulation');
const npcs = populate(scene, worldMod.anchors, []);
ok(npcs.length > 25, 'city populated', `${npcs.length} NPCs`);
const start = npcs.map((n) => ({ x: n.pos.x, z: n.pos.z }));
let nanNpc = 0;
for (let i = 0; i < 600; i++) {
  player.update(1 / 60, { down: () => false, hit: () => false, mouse: { dx: 0, dy: 0, down: false, rdown: false, wheel: 0 } }, npcs, world.props);
  for (const n of npcs) n.update(1 / 60, player, npcs);
  for (const n of npcs) if (!finite(n.pos.x) || !finite(n.pos.z)) nanNpc++;
}
ok(nanNpc === 0, 'no NPC produced NaN over 10 s', `${nanNpc}`);
const walkers = npcs.filter((n, i) => Math.hypot(n.pos.x - start[i].x, n.pos.z - start[i].z) > 0.4).length;
ok(walkers > 8, 'NPCs move on their schedules', `${walkers}/${npcs.length} moved`);
const onGround = npcs.every((n) => near(n.pos.y, groundHeight(n.pos.x, n.pos.z), 0.5));
ok(onGround, 'every NPC stands on the terrain');
// schedules respond to time of day
Weather.set('clear', true);
for (const n of npcs) n.pickScheduleTarget(3.0);
const nightHome = npcs.filter((n) => n.phase === 'home').length;
for (const n of npcs) n.pickScheduleTarget(11.0);
const dayWork = npcs.filter((n) => n.phase === 'work').length;
// guards patrol around the clock by design (doc 13); everyone else is abed
const roundClock = npcs.filter((n) => n.hours[0] === 0 && n.hours[1] === 24).length;
const nightExpected = npcs.filter((n) => !(n.hours[0] === 0 && n.hours[1] === 24)).length;
ok(nightHome >= nightExpected - 4, 'at 03:00 the city is abed except the watch',
   `${nightHome}/${nightExpected} closed (${roundClock} on duty)`);
ok(roundClock >= 4, 'the watch is on duty through the night', `${roundClock} guards`);
ok(dayWork >= 12, 'at 11:00 the working population is out', `${dayWork}/${npcs.length} at work`);
ok(Math.abs(npcs[0].targetPos.x - (npcs[0].phase === 'work' ? npcs[0].work.x : npcs[0].home.x)) < 3.2,
   'the schedule target matches the resolved phase');

// ---------------------------------------------------------------- 5. combat
console.log('[5] combat, stamina, death, morale');
player.pos.set(0, groundHeight(0, 60), 60);
player.facing = 0;                       // +Z
const enemy = new NPC(scene, 'infantry', player.pos.x, player.pos.z + 1.6, { hostile: true });
enemy.alertState = 'combat'; enemy.alert = 1;
npcs.push(enemy);
const hpBefore = enemy.hp;
player.stamina = 100;
player.startAttack('light');
player.resolveAttackHit(npcs, []);
ok(enemy.hp < hpBefore, 'a light attack damages an enemy', `${hpBefore} -> ${enemy.hp}`);
// armour resists: armoured takes less than cloth for the same hit
const armoured = new NPC(scene, 'armored', 100, 100, { hostile: true });
const cloth = new NPC(scene, 'bandit', 100, 100, { hostile: true });
armoured.hp = 200; cloth.hp = 200;
const src = { pos: new THREE.Vector3(100, 0, 90) };
armoured.takeDamage(50, src); cloth.takeDamage(50, src);
ok((200 - armoured.hp) < (200 - cloth.hp), 'mail absorbs more than cloth', `${(200 - armoured.hp).toFixed(1)} vs ${(200 - cloth.hp).toFixed(1)}`);
// killing blows kill
let guard = 0;
while (!enemy.dead && guard++ < 40) enemy.takeDamage(40, src);
ok(enemy.dead, 'enemy dies when health is exhausted');
ok(State.kills > 0, 'kill recorded in state');
// player damage + block reduces it
player.health = 100; player.blocking = true; player.stamina = 100; player.facing = 0;
const attacker = { pos: new THREE.Vector3(player.pos.x, player.pos.y, player.pos.z + 1.5) };
player.takeDamage(30, attacker);
const blockedDamage = 100 - player.health;
player.health = 100; player.blocking = false; player.iframe = 0;
player.takeDamage(30, attacker);
const openDamage = 100 - player.health;
ok(blockedDamage < openDamage, 'blocking reduces damage', `${blockedDamage.toFixed(1)} vs ${openDamage.toFixed(1)}`);
ok(openDamage > 0, 'unblocked damage applies');

// ---------------------------------------------------------------- 6. horse
console.log('[6] horse gaits, stamina, fatigue');
player.pos.set(320, groundHeight(320, -200), -200);
const horse = new Horse(scene, 320, -200, 'desert');
horse.facing = 0;
player.camYaw = 0;
horse.mount(player);
ok(horse.mounted, 'horse can be mounted');
const hStart = horse.pos.clone();
const rideInput = { down: (...c) => c.includes('KeyW') || c.includes('ShiftLeft'), hit: () => false, mouse: { dx: 0, dy: 0, down: false, rdown: false, wheel: 0 } };
const realInput = Input;
// the horse reads the Input singleton; patch it for the test
const origDown = Input.down.bind(Input);
Input.down = (...c) => c.includes('KeyW') || c.includes('ShiftLeft');
for (let i = 0; i < 420; i++) horse.update(1 / 60, player, npcs);
Input.down = origDown;
const ridden = horse.pos.distanceTo(hStart);
ok(ridden > 6, 'horse covers ground under a rider', `${ridden.toFixed(1)} m in 7 s`);
ok(horse.stamina < 100, 'galloping drains horse stamina', `${horse.stamina.toFixed(1)}`);
ok(horse.gaitTarget <= 4, 'gait stays within range');
// fatigue caps the gait
horse.fatigue = 90;
const capBefore = horse.gaitTarget;
Input.down = (...c) => c.includes('KeyW') || c.includes('ShiftLeft');
for (let i = 0; i < 60; i++) horse.update(1 / 60, player, npcs);
Input.down = origDown;
ok(horse.gaitTarget <= 2, 'a blown horse refuses to gallop', `gait ${horse.gaitTarget.toFixed(2)}`);
horse.dismount(player);
ok(!horse.mounted, 'horse can be dismounted');
ok(player.pos.distanceTo(horse.pos) < 3, 'rider is placed beside the horse on dismount');

// ---------------------------------------------------------------- 7. atmosphere / time
console.log('[7] time of day + weather');
TOD.set(12);
const noon = atmo.sampleKeys(12);
TOD.set(23);
const night = atmo.sampleKeys(23);
ok(noon.sunInt > night.sunInt, 'the sun is brighter at noon than at night', `${noon.sunInt} vs ${night.sunInt}`);
ok(noon.fogD < night.fogD, 'night fog is denser than noon fog');
let pops = 0, prevY = null;
for (let h = 0; h < 24; h += 0.05) {
  const k = atmo.sampleKeys(h);
  if (prevY !== null && Math.abs(k.sunInt - prevY) > 0.12) pops++;
  prevY = k.sunInt;
}
ok(pops === 0, 'no abrupt jumps in the sun curve', `${pops} discontinuities`);
Weather.set('sandstorm', true);
ok(Weather.visibility <= 120, 'sandstorm collapses visibility', `${Weather.visibility} m`);
const clear = Weather.PRESETS.clear;
ok(Weather.dust > 0.9, 'sandstorm dust load is high');
Weather.set('clear', true);
ok(Weather.visibility > 1000, 'clear preset restores visibility');
// weather interpolation never teleports (doc 12)
Weather.set('sandstorm', false);
const samples = [];
for (let i = 0; i < 400; i++) { Weather.update(1 / 60); samples.push(Weather.dust); }
const maxStep = samples.reduce((m, v, i) => (i ? Math.max(m, Math.abs(v - samples[i - 1])) : m), 0);
ok(maxStep < 0.05, 'weather transitions gradually', `max step ${maxStep.toFixed(4)}`);

// ---------------------------------------------------------------- 8. quests + reputation
console.log('[8] quests, dialogue, reputation, skills');
State.quests = {}; State.reputation = { reliability: 0, standing: 0, trust: 0, credit: 0, regard: {} };
const abu = { name: 'Abū Sulaymān ✦' };
let n1 = Q.dialogueFor('abu', { npc: abu });
ok(n1.options.length >= 2, 'dialogue offers real stances', `${n1.options.length}`);
ok(n1.options.some((o) => o.hint === 'Defer') && n1.options.some((o) => o.hint === 'Refuse'), 'stances include Defer and Refuse');
n1.options[0].run();
ok(State.quests.m1?.state === 'active', 'M1 starts from dialogue');
const repBefore = State.reputation.standing;
n1 = null;
const n2 = Q.dialogueFor('abu', { npc: abu });
// advance the quest by walking its steps
Q.advanceQuest('m1', 1);
State.flags.m1_ledgerTaken = true;
const r = Q.dialogueFor('rashid', { npc: { name: 'Rāshid ✦' } });
ok(r.options.some((o) => /sealed/i.test(o.label)), 'Rāshid tests the seal choice');
r.options[0].run();
ok(State.flags.m1_delivered, 'delivering the ledger sets a flag');
ok(State.reputation.credit > 0, 'honouring the seal raises Credit');
Q.advanceQuest('m1', 2);
const abu2 = Q.dialogueFor('abu', { npc: abu });
ok(abu2.text.includes('second column'), 'the master reveals the ledger lie');
abu2.options[0].run();
ok(State.flags.m1_done && State.quests.m1.step === 3, 'M1 can be completed');
ok(State.journal.length > 0, 'journal entries written');
ok(State.codex.length > 0, 'codex entry written');
// skill progression is behavioural and capped
State.player.skills.swordsmanship = 0;
for (let i = 0; i < 40; i++) core.gainSkill('swordsmanship', 'test hit');
ok(State.player.skills.swordsmanship > 0 && State.player.skills.swordsmanship < 10, 'skill grows but is capped', `${State.player.skills.swordsmanship.toFixed(2)}`);
const cappedAt = State.player.skills.swordsmanship;
for (let i = 0; i < 400; i++) core.gainSkill('swordsmanship', 'grind');
ok(State.player.skills.swordsmanship - cappedAt < 2.5, 'anti-grind daily cap holds', `+${(State.player.skills.swordsmanship - cappedAt).toFixed(2)}`);

// ---------------------------------------------------------------- 9. save / load
console.log('[9] save / load round trip');
State.flags.testFlag = 42;
State.player.dirham = 77;
core.saveGame({ playerPos: [12, -9], navYaw: 1.2 });
State.flags.testFlag = 0; State.player.dirham = 0;
const loaded = core.readSave();
ok(!!loaded, 'save exists in storage');
core.applySave(loaded);
ok(State.flags.testFlag === 42, 'flags survive a save/load');
ok(State.player.dirham === 77, 'inventory state survives');
ok(loaded.playerPos[0] === 12, 'player position stored');

// ---------------------------------------------------------------- 10. long run
console.log('[10] 60-second stability run');
let errors = 0, nanCount = 0;
const idleInput = { down: () => false, hit: () => false, mouse: { dx: 0, dy: 0, down: false, rdown: false, wheel: 0 } };
for (let f = 0; f < 3600; f++) {
  try {
    TOD.advance(1 / 60);
    Weather.update(1 / 60);
    player.update(1 / 60, idleInput, npcs, world.props);
    player.updateDebris(1 / 60);
    for (const n of npcs) n.update(1 / 60, player, npcs);
    horse.update(1 / 60, player, npcs);
    atmo.update(1 / 60, camera, player);
    if (!finite(player.pos.x) || !finite(player.pos.y) || !finite(player.pos.z)) nanCount++;
  } catch (e) { errors++; if (errors < 4) console.error('   runtime error:', e.message); }
}
ok(errors === 0, 'no runtime errors over 3600 frames', `${errors}`);
ok(nanCount === 0, 'player never NaN over 60 s');
ok(TOD.day >= 1, 'time advanced a full day or more', `day ${TOD.day} at ${TOD.hhmm}`);

// ---------------------------------------------------------------- 11. audio hooks
console.log('[11] audio hook catalogue (no audio produced)');
const cat = core.AudioHooks.catalogue();
const cats = Object.keys(cat);
ok(cats.length >= 3, 'audio events fired across categories', cats.join(', '));
ok(cats.includes('Move') || cats.includes('Combat'), 'movement or combat hooks fired');
ok(cats.every((c) => core.AudioHooks.CATS.includes(c)), 'all events use declared categories');
console.log('    catalogue:', JSON.stringify(cat).slice(0, 220));

// ---------------------------------------------------------------- summary
console.log(`\n=== ${checks - failures}/${checks} checks passed ===`);
if (failures) { console.error(`${failures} FAILURE(S)`); process.exit(1); }
console.log('ALL SIMULATION CHECKS PASSED\n');
