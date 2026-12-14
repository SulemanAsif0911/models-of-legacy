// player.js — Karim: locomotion with mass/surface coupling, procedural animation,
// camera, combat (light/heavy/block/parry/dodge), stamina, stealth, interaction target.
import * as THREE from '../vendor/three.module.js';
import { Input, clamp, lerp, damp, TAU, angleDelta, groundHeight, surfaceAt, SURFACE, State, TOD, Weather, bus, gainSkill, AudioHooks, regionAt } from './core.js';
import { resolveCollision, colliders } from './world.js';

const SKIN = 0x9a7351, ROBE = 0xd8cdb6, SASH = 0x7d2f26, TROUSER = 0x5a5443, BOOT = 0x3b2f24, HAIR = 0x2b241d;

export class Player {
  constructor(scene, camera, world) {
    this.world = world;
    this.camera = camera;
    this.root = new THREE.Group();
    this.pos = new THREE.Vector3(0, groundHeight(0, 200), 200);
    this.vel = new THREE.Vector3();
    this.facing = Math.PI;                 // facing -Z initially (toward the gate)
    this.camYaw = Math.PI;
    this.camPitch = 0.22;
    this.camDist = 4.4;
    this.camDistTarget = 4.4;
    this.speed = 0;
    this.grounded = true;
    this.vy = 0;
    this.mode = 'walk';                    // walk | jog | sprint | crouch
    this.stamina = 100;
    this.maxStamina = 100;
    this.regenDelay = 0;
    this.winded = false;
    this.blocking = false;
    this.blockStart = 0;
    this.attackT = 0; this.attackKind = null; this.attackHit = false;
    this.parryT = 0; this.parryArmed = false;
    this.dodgeT = 0; this.dodgeDir = new THREE.Vector3();
    this.iframe = 0;
    this.staggerT = 0;
    this.dead = false;
    this.horse = null;
    this.armourMass = 1.0;                 // set by equipped armour (doc 08)
    this.stealth = 0;                       // 0 exposed .. 1 hidden
    this.interactTarget = null;
    this.attackCooldown = 0;
    this.buildMesh(scene);
    this.buildSword();
  }

  buildMesh(scene) {
    const g = this.root;
    const M = (c, r = 0.85) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
    this.mSkin = M(SKIN, 0.68); this.mRobe = M(ROBE, 0.95); this.mSash = M(SASH, 0.92);
    this.mTrouser = M(TROUSER, 0.94); this.mBoot = M(BOOT, 0.9); this.mHair = M(HAIR, 0.95);

    // body parts (procedural rig — real transforms, no skeleton assets available)
    this.hips = new THREE.Group(); this.hips.position.y = 0.94; g.add(this.hips);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.30, 4, 8), this.mRobe);
    torso.position.y = 0.30; torso.scale.set(1.1, 1, 0.78); this.hips.add(torso);
    // robe skirt
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 0.72, 9, 1, true), this.mRobe);
    skirt.position.y = -0.30; this.hips.add(skirt);
    // sash
    const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.215, 0.14, 9), this.mSash);
    sash.position.y = 0.03; this.hips.add(sash);

    this.chest = new THREE.Group(); this.chest.position.y = 0.18; this.hips.add(this.chest);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), this.mSkin);
    head.position.y = 0.40; head.scale.set(1, 1.12, 0.95); this.chest.add(head);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.122, 12, 8, 0, TAU, 0, 1.5), this.mHair);
    hair.position.y = 0.415; this.chest.add(hair);
    // head wrap (keffiyeh-like cloth — period-plausible, not modern)
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.035, 6, 12), this.mRobe);
    wrap.rotation.x = Math.PI / 2; wrap.position.y = 0.35; this.chest.add(wrap);
    this.head = head;

    // arms
    this.armL = this.limb(this.mRobe, 0.055, 0.52, 0.19); this.armL.root.position.set(0.20, 0.34, 0);
    this.armR = this.limb(this.mRobe, 0.055, 0.52, 0.19); this.armR.root.position.set(-0.20, 0.34, 0);
    this.chest.add(this.armL.root, this.armR.root);
    const handL = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), this.mSkin);
    handL.position.y = -0.30; this.armL.lower.add(handL);
    this.handR = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), this.mSkin);
    this.handR.position.y = -0.30; this.armR.lower.add(this.handR);

    // legs
    this.legL = this.limb(this.mTrouser, 0.068, 0.48, 0.22); this.legL.root.position.set(0.105, 0, 0);
    this.legR = this.limb(this.mTrouser, 0.068, 0.48, 0.22); this.legR.root.position.set(-0.105, 0, 0);
    this.hips.add(this.legL.root, this.legR.root);
    for (const l of [this.legL, this.legR]) {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.24), this.mBoot);
      foot.position.set(0, -0.26, 0.04); l.lower.add(foot);
    }

    this.root.position.copy(this.pos);
    this.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(this.root);
  }

  // two-segment limb with a real joint that animation can drive
  limb(mat, r, len1, len2) {
    const root = new THREE.Group();
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(r, len1, 3, 6), mat);
    upper.position.y = -len1 / 2 - r * 0.5; root.add(upper);
    const lower = new THREE.Group(); lower.position.y = -len1 - r; root.add(lower);
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(r * 0.85, len2, 3, 6), mat);
    fore.position.y = -len2 / 2; lower.add(fore);
    return { root, upper, lower };
  }

  buildSword() {
    const g = new THREE.Group();
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.78, 0.012), new THREE.MeshStandardMaterial({ color: 0xb9bcc0, roughness: 0.32, metalness: 0.8 }));
    blade.position.y = 0.42; g.add(blade);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.022, 0.03), new THREE.MeshStandardMaterial({ color: 0x8c6a3f, roughness: 0.5, metalness: 0.6 }));
    guard.position.y = 0.03; g.add(guard);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.14, 6), new THREE.MeshStandardMaterial({ color: 0x3a2c20, roughness: 0.9 }));
    grip.position.y = -0.05; g.add(grip);
    g.position.set(0, -0.31, 0.02); g.rotation.x = Math.PI;
    g.visible = false;
    this.sword = g;
    this.handR.add(g);
  }

  // -------------------------------------------------------------- update
  update(dt, input, npcs, props) {
    if (this.dead) { this.updateCamera(dt); return; }
    State.player.health = this.health ?? 100;

    const look = Input.mouse;
    this.camYaw -= look.dx * 0.0026;
    this.camPitch = clamp(this.camPitch + look.dy * 0.0019, -0.55, 0.95);
    this.camDistTarget = clamp(this.camDistTarget + look.wheel * 0.45, 2.2, 8.0);
    this.camDist = damp(this.camDist, this.camDistTarget, 8, dt);

    // grounded / gravity
    const gh = groundHeight(this.pos.x, this.pos.z);
    if (this.pos.y <= gh + 0.02) { this.pos.y = gh; this.vy = 0; this.grounded = true; }
    else { this.vy -= 22 * dt; this.pos.y += this.vy * dt; this.grounded = false; }

    // --- mount toggle
    if (input.hit('KeyH')) {
      if (this.horse?.mounted) this.horse.dismount(this);
      else if (this.horse) this.horse.mount(this);
    }
    if (this.horse?.mounted) { this.horse.update(dt, this, npcs); this.animateRiding(dt); this.updateCamera(dt); this.findInteractable(npcs, props); return; }

    // --- movement input relative to camera
    let ix = 0, iz = 0;
    if (input.down('KeyW', 'ArrowUp')) iz += 1;
    if (input.down('KeyS', 'ArrowDown')) iz -= 1;
    if (input.down('KeyA', 'ArrowLeft')) ix -= 1;
    if (input.down('KeyD', 'ArrowRight')) ix += 1;
    const mag = Math.hypot(ix, iz);
    const surf = surfaceAt(this.pos.x, this.pos.z);
    const S = SURFACE[surf];

    const crouch = input.down('KeyC', 'ControlLeft');
    const sprinting = input.down('ShiftLeft', 'ShiftRight') && !crouch && mag > 0;
    this.blocking = input.mouse.rdown && this.attackT <= 0 && this.dodgeT <= 0;

    // speed bands (doc 09)
    let base = crouch ? 90 : (sprinting ? 560 : (input.down('KeyAltLeft') ? 160 : 340));
    if (this.blocking) base *= 0.55;
    if (this.attackT > 0) base *= 0.25;
    if (this.dodgeT > 0) base = 0;
    const windedPenalty = this.stamina < 25 ? 0.78 : 1.0;
    const target = base * S.speed * this.armourMass * windedPenalty * 0.01;

    if (mag > 0.01) {
      const nx = ix / mag, nz = iz / mag;
      const cy = Math.cos(this.camYaw), sy = Math.sin(this.camYaw);
      const wx = nx * cy - nz * sy;
      const wz = nx * sy + nz * cy;
      this.moveDir = new THREE.Vector3(wx, 0, wz).normalize();
      const desired = this.moveDir.clone().multiplyScalar(target);
      const accel = this.blocking ? 900 : 1400;
      this.vel.x = damp(this.vel.x, desired.x, accel * 0.01, dt);
      this.vel.z = damp(this.vel.z, desired.z, accel * 0.01, dt);
      // face movement direction (unless attacking/blocking)
      if (this.attackT <= 0 && !this.blocking) {
        const want = Math.atan2(this.moveDir.x, this.moveDir.z);
        this.facing += angleDelta(this.facing, want) * Math.min(1, dt * 11);
      }
      this.mode = crouch ? 'crouch' : sprinting ? 'sprint' : base < 200 ? 'walk' : 'jog';
    } else {
      this.vel.x = damp(this.vel.x, 0, 9, dt);
      this.vel.z = damp(this.vel.z, 0, 9, dt);
      this.mode = crouch ? 'crouch' : 'idle';
    }

    // dodge
    if (this.dodgeT > 0) {
      this.dodgeT -= dt;
      const t = clamp(this.dodgeT / 0.45, 0, 1);
      this.vel.x = this.dodgeDir.x * 7.4 * t;
      this.vel.z = this.dodgeDir.z * 7.4 * t;
    }

    // jump
    if (input.hit('Space') && this.grounded && !crouch && this.dodgeT <= 0) {
      this.vy = 6.2 * this.armourMass;
      this.grounded = false;
      AudioHooks.fire('Move', 'player_jump');
    }

    // integrate + collide
    let nx = this.pos.x + this.vel.x * dt;
    let nz = this.pos.z + this.vel.z * dt;
    const r = resolveCollision(nx, nz, 0.42);
    const moved = Math.hypot(r.x - this.pos.x, r.z - this.pos.z);
    this.speed = moved / Math.max(dt, 1e-4);
    this.pos.x = clamp(r.x, -WORLD_HALF, WORLD_HALF);
    this.pos.z = clamp(r.z, -WORLD_HALF, WORLD_HALF);
    // keep inside city walls unless at a gate
    this.confineToCity();

    // movement audio hooks + footstep dust cadence (doc 01 §19 — ids only, no audio produced)
    this.stepT = (this.stepT || 0) + this.speed * dt;
    const stepLen = this.mode === 'crouch' ? 1.5 : this.mode === 'sprint' ? 2.6 : 2.0;
    if (this.stepT > stepLen && this.grounded && this.speed > 0.4) {
      this.stepT = 0;
      AudioHooks.fire('Move', this.mode === 'crouch' ? 'step_crouch' : this.mode === 'sprint' ? 'step_sprint' : 'step_walk', { surface: surfaceAt(this.pos.x, this.pos.z) });
      bus.emit('footstep', { x: this.pos.x, z: this.pos.z, y: this.pos.y, surface: surfaceAt(this.pos.x, this.pos.z), mode: this.mode });
    }

    // stamina: exertion blocks regeneration rather than being cancelled by it (doc 08 §2)
    const sprintCost = this.mode === 'sprint' ? 9 : (this.mode === 'crouch' ? 1.5 : 0);
    const exerting = (this.mode === 'sprint' && this.speed > 2.5) || this.blocking || this.attackT > 0;
    if (sprintCost > 0 && this.grounded) this.stamina -= sprintCost * dt;
    if (this.regenDelay > 0) this.regenDelay -= dt;
    else if (!exerting) this.stamina += (this.winded ? 8 : 15) * dt;
    else if (this.mode !== 'sprint') this.stamina += 2 * dt;
    this.stamina = clamp(this.stamina, 0, this.maxStamina);
    this.winded = this.stamina < 25;
    State.player.stamina = this.stamina;
    State.player.winded = this.winded;

    // combat input
    this.attackCooldown -= dt;
    if (Input.mouse.down && this.attackCooldown <= 0 && this.attackT <= 0 && this.dodgeT <= 0) this.startAttack('light');
    if (input.hit('KeyR') && this.attackCooldown <= 0 && this.attackT <= 0) this.startAttack('heavy');
    if (input.hit('KeyF')) this.tryParry();
    if (input.hit('KeyQ') && this.dodgeT <= 0 && this.stamina > 18) {
      const cy = Math.cos(this.camYaw), sy = Math.sin(this.camYaw);
      this.dodgeDir = new THREE.Vector3(ix * cy - iz * sy, 0, ix * sy + iz * cy);
      if (this.dodgeDir.lengthSq() < 0.01) this.dodgeDir.set(-Math.sin(this.facing), 0, -Math.cos(this.facing));
      this.dodgeDir.normalize();
      this.dodgeT = 0.45; this.iframe = 0.20;
      this.stamina -= 18; this.regenDelay = 1.2;
      AudioHooks.fire('Move', 'player_dodge');
    }
    if (this.iframe > 0) this.iframe -= dt;

    // attack progress
    if (this.attackT > 0) {
      const prev = this.attackT;
      this.attackT -= dt;
      const A = this.attackData;
      const progress = 1 - this.attackT / A.duration;
      if (!this.attackHit && progress > A.hitAt) {
        this.attackHit = true;
        this.resolveAttackHit(npcs, props);
      }
      if (this.attackT <= 0) { this.attackT = 0; this.attackKind = null; this.attackCooldown = A.recover; }
    }
    if (this.parryT > 0) this.parryT -= dt;
    if (this.staggerT > 0) this.staggerT -= dt;

    // stealth value
    const light = this.lightLevel();
    const gaitVis = this.mode === 'crouch' ? 0.35 : this.mode === 'sprint' ? 1.0 : this.mode === 'idle' ? 0.5 : 0.72;
    const dustF = Weather.dust > 0.4 ? lerp(1, 0.62, Weather.dust) : 1;
    this.visibility = clamp(gaitVis * lerp(1.25, 0.5, light) * dustF, 0.05, 1.2);

    this.root.position.set(this.pos.x, this.pos.y, this.pos.z);
    this.root.rotation.y = this.facing;
    this.animate(dt);
    this.findInteractable(npcs, props);
    this.updateCamera(dt);
  }

  confineToCity() {
    const C = CITY_IN;
    const inBox = this.pos.x > C.x0 && this.pos.x < C.x1 && this.pos.z > C.z0 && this.pos.z < C.z1;
    this.inCity = inBox;
    // Walls collide on their own. The four gates are the only ways through, so
    // a body that is still inside gets nudged out of a gate opening if it is
    // standing in the mouth of one (otherwise the wall boxes trap it).
    const gates = [
      { x: 0, z: C.z1 }, { x: 34, z: C.z0 }, { x: C.x1, z: -64 }, { x: C.x0, z: 26 },
    ];
    for (const g of gates) {
      if (Math.hypot(this.pos.x - g.x, this.pos.z - g.z) < 5.2) this.inGate = true;
    }
    if (!this.pos._clamped) this.pos._clamped = 0;
  }

  lightLevel() {
    // 1 = full sun, 0 = deep night shadow. Used by stealth + material tint.
    const h = TOD.hours;
    const day = h > 6.3 && h < 18.5;
    if (!day) return 0.12;
    const noon = Math.cos(((h - 12.5) / 6) * Math.PI * 0.5);
    return clamp(0.35 + noon * 0.6, 0.15, 1);
  }

  // -------------------------------------------------------------- combat
  startAttack(kind) {
    if (this.stamina < 8) return;
    const A = kind === 'heavy'
      ? { duration: 0.9, hitAt: 0.45, damage: 34, reach: 2.3, arc: 1.15, cost: 26, recover: 0.4, stagger: 0.55 }
      : { duration: 0.48, hitAt: 0.34, damage: 15, reach: 2.0, arc: 1.0, cost: 9, recover: 0.16, stagger: 0.25 };
    this.attackData = A;
    this.attackKind = kind;
    this.attackT = A.duration;
    this.attackHit = false;
    this.stamina -= A.cost;
    this.regenDelay = 1.2;
    AudioHooks.fire('Combat', kind === 'heavy' ? 'player_heavy_swing' : 'player_light_swing');
  }

  tryParry() {
    if (this.stamina < 12) return;
    this.parryT = 0.55; this.stamina -= 12; this.regenDelay = 1.2;
    this.blocking = true;
    AudioHooks.fire('Combat', 'player_parry_attempt');
  }

  resolveAttackHit(npcs, props) {
    const A = this.attackData;
    const fx = Math.sin(this.facing), fz = Math.cos(this.facing);
    let hitAny = false;
    for (const n of npcs) {
      if (n.dead || n.faction === 'civilian') continue;
      const dx = n.pos.x - this.pos.x, dz = n.pos.z - this.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > A.reach) continue;
      const ang = Math.abs(angleDelta(this.facing, Math.atan2(dx, dz)));
      if (ang > A.arc) continue;
      n.takeDamage(A.damage, this, A.stagger);
      hitAny = true;
    }
    // break props
    for (const p of props) {
      if (!p.alive) continue;
      const dx = p.x - this.pos.x, dz = p.z - this.pos.z;
      if (Math.hypot(dx, dz) > A.reach) continue;
      const ang = Math.abs(angleDelta(this.facing, Math.atan2(dx, dz)));
      if (ang > A.arc) continue;
      p.hp -= A.damage;
      this.breakProp(p);
      hitAny = true;
    }
    if (hitAny) gainSkill('swordsmanship', 'You landed a blow in anger.');
    AudioHooks.fire('Combat', hitAny ? 'blade_impact_flesh' : 'blade_whiff');
  }

  breakProp(p) {
    if (p.hp > 0) return;
    p.alive = false;
    p.mesh.visible = false;
    // pre-fractured debris: 6 shards, no runtime voronoi (doc 01 §17)
    const grp = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(rand(0.06, 0.16), rand(0.06, 0.16), rand(0.06, 0.16)),
        p.kind === 'pot' ? new THREE.MeshStandardMaterial({ color: 0x9c5b3c, roughness: 0.9 })
                        : new THREE.MeshStandardMaterial({ color: 0x6b5238, roughness: 0.85 }));
      s.position.copy(p.mesh.position);
      s.userData.v = new THREE.Vector3(rand(-2, 2), rand(1.5, 4), rand(-2, 2));
      grp.add(s);
    }
    this.world.scene?.add(grp);
    this.debris ||= [];
    this.debris.push({ grp, t: 1.6 });
    AudioHooks.fire('Object', p.kind === 'pot' ? 'pottery_break' : 'crate_break');
    if (p.loot) {
      State.player.dirham += 1;
      bus.emit('toast', { text: `Found ${p.loot === 'dates' ? 'a handful of dates' : 'a water skin'} (+1 dirham)`, kind: 'good' });
    }
  }

  updateDebris(dt) {
    if (!this.debris) return;
    for (const d of this.debris) {
      d.t -= dt;
      d.grp.children.forEach((s) => {
        s.userData.v.y -= 14 * dt;
        s.position.addScaledVector(s.userData.v, dt);
        const gy = groundHeight(s.position.x, s.position.z) + 0.05;
        if (s.position.y < gy) { s.position.y = gy; s.userData.v.multiplyScalar(0.35); s.userData.v.y = 0; }
      });
      d.grp.children.forEach((s) => (s.material.opacity = clamp(d.t, 0, 1)));
      if (d.t <= 0) { d.grp.parent?.remove(d.grp); d.done = true; }
    }
    this.debris = this.debris.filter((d) => !d.done);
  }

  takeDamage(amount, source, stagger = 0.3) {
    if (this.dead) return;
    // block / parry resolution
    const toSrc = Math.atan2(source.pos.x - this.pos.x, source.pos.z - this.pos.z);
    const facingSrc = Math.abs(angleDelta(this.facing, toSrc)) < 1.25;
    if (this.parryT > 0 && facingSrc) {
      if (source.onParried) source.onParried(this);
      gainSkill('defense', 'You turned a blade aside with the flat of yours.');
      bus.emit('toast', { text: 'Parried — guard open', kind: 'good' });
      AudioHooks.fire('Combat', 'parry_success');
      this.stamina = Math.min(this.maxStamina, this.stamina + 10);
      return;
    }
    if (this.blocking && facingSrc && this.stamina > 6) {
      this.stamina -= amount * 0.9;
      this.regenDelay = 1.2;
      gainSkill('defense', 'You held a guard.');
      AudioHooks.fire('Combat', 'block_impact');
      if (this.stamina <= 0) { this.winded = true; this.staggerT = 0.5; }
      return;
    }
    if (this.iframe > 0) return;
    const arm = 1.0 / this.armourMass;
    this.health = (this.health ?? 100) - amount * arm;
    State.player.health = this.health;
    this.staggerT = stagger;
    AudioHooks.fire('Combat', 'player_hurt');
    bus.emit('hurt', { amount });
    if (this.health <= 0) this.die();
  }

  die() {
    this.dead = true;
    AudioHooks.fire('Cine', 'player_death');
    bus.emit('death', {});
  }

  // -------------------------------------------------------------- animation
  animate(dt) {
    this.animT = (this.animT || 0) + dt;
    const sp = this.speed;
    const stride = clamp(sp / 3.4, 0, 2.2);
    const freq = this.mode === 'sprint' ? 13 : this.mode === 'crouch' ? 5.2 : 8.2;
    const phase = this.animT * freq * Math.max(0.25, stride);
    const sw = Math.sin(phase) * Math.min(1, stride) * 0.85;

    // legs
    this.legL.root.rotation.x = sw;
    this.legR.root.rotation.x = -sw;
    this.legL.lower.rotation.x = Math.max(0, -Math.cos(phase)) * 0.5 * stride;
    this.legR.lower.rotation.x = Math.max(0, Math.cos(phase)) * 0.5 * stride;

    // body bob and lean
    const bob = Math.abs(Math.sin(phase)) * 0.035 * Math.min(1.4, stride);
    this.hips.position.y = 0.94 + bob - (this.mode === 'crouch' ? 0.34 : 0);
    const lean = this.mode === 'sprint' ? 0.19 : this.mode === 'jog' ? 0.08 : 0;
    this.chest.rotation.x = lean - (this.staggerT > 0 ? 0.32 : 0);

    // arms counter-swing (unless attacking/blocking)
    const armBase = this.mode === 'crouch' ? -0.5 : 0;
    if (this.attackT > 0) {
      const A = this.attackData;
      const p = 1 - this.attackT / A.duration;
      const swing = Math.sin(clamp(p, 0, 1) * Math.PI);
      if (this.attackKind === 'heavy') {
        this.armR.root.rotation.x = -2.3 + swing * 3.2;
        this.chest.rotation.y = -0.55 + swing * 1.1;
      } else {
        this.armR.root.rotation.x = -1.4 + swing * 2.4;
        this.chest.rotation.y = -0.35 + swing * 0.9;
      }
      this.armL.root.rotation.x = -0.4 - swing * 0.5;
    } else if (this.blocking) {
      this.armR.root.rotation.x = -1.55; this.armR.root.rotation.z = 0.25;
      this.armL.root.rotation.x = -1.15; this.armL.root.rotation.z = -0.3;
      this.chest.rotation.y = 0.18;
    } else {
      this.armL.root.rotation.x = -sw * 0.8 + armBase;
      this.armR.root.rotation.x = sw * 0.8 + armBase;
      this.armR.root.rotation.z = 0; this.armL.root.rotation.z = 0;
      this.chest.rotation.y = damp(this.chest.rotation.y, 0, 8, dt);
    }
    // sword visible when fighting or blocking
    this.sword.visible = this.attackT > 0 || this.blocking || this.parryT > 0 || this.combatStance;
    // dodge roll
    if (this.dodgeT > 0) {
      const p = 1 - this.dodgeT / 0.45;
      this.root.rotation.x = Math.sin(p * Math.PI) * 0.5;
      this.root.position.y = this.pos.y + Math.sin(p * Math.PI) * 0.25;
    } else this.root.rotation.x = damp(this.root.rotation.x, 0, 12, dt);

    // idle breathing
    if (this.mode === 'idle') {
      this.chest.position.y = 0.18 + Math.sin(this.animT * 1.6) * 0.008;
    }
    // winded exhale
    if (this.winded) this.chest.rotation.x += Math.sin(this.animT * 7) * 0.02;
  }

  animateRiding(dt) {
    this.legL.root.rotation.x = 1.15; this.legR.root.rotation.x = 1.15;
    this.legL.root.rotation.z = 0.35; this.legR.root.rotation.z = -0.35;
    this.legL.lower.rotation.x = 1.1; this.legR.lower.rotation.x = 1.1;
    this.chest.rotation.x = 0.16 + Math.sin(performance.now() * 0.004) * 0.02;
    this.hips.position.y = 1.02;
    this.root.position.copy(this.horse.root.position);
    this.root.position.y += 1.18;
    this.root.rotation.y = this.horse.facing;
    this.sword.visible = false;
  }

  // -------------------------------------------------------------- camera
  updateCamera(dt) {
    const target = this.root.position.clone().add(new THREE.Vector3(0, 1.55, 0));
    const mounted = this.horse?.mounted;
    const dist = (mounted ? this.camDist + 2.1 : this.camDist) * (this.blocking ? 0.88 : 1);
    const cx = Math.sin(this.camYaw) * Math.cos(this.camPitch) * -dist;
    const cz = Math.cos(this.camYaw) * Math.cos(this.camPitch) * -dist;
    const cy = Math.sin(this.camPitch) * dist + 0.35;
    let camPos = target.clone().add(new THREE.Vector3(cx, cy, cz));
    // camera collision: sweep from target outward, clamp distance
    const dir = camPos.clone().sub(target);
    const len = dir.length();
    dir.normalize();
    let allowed = len;
    for (const c of colliders) {
      if (c.hw === undefined) continue;
      // sample along the ray; cheap but reliable for boxes
      for (let s = 0.5; s < len; s += 0.45) {
        const px = target.x + dir.x * s, pz = target.z + dir.z * s;
        const dx = px - c.x, dz = pz - c.z;
        const cos = Math.cos(-c.ry), sin = Math.sin(-c.ry);
        const lx = dx * cos - dz * sin, lz = dx * sin + dz * cos;
        if (Math.abs(lx) < c.hw + 0.25 && Math.abs(lz) < c.hd + 0.25) { allowed = Math.max(1.1, s - 0.5); break; }
      }
      if (allowed < len) break;
    }
    camPos = target.clone().add(dir.multiplyScalar(allowed));
    const gh = groundHeight(camPos.x, camPos.z) + 0.5;
    if (camPos.y < gh) camPos.y = gh;
    this.camera.position.lerp(camPos, 1 - Math.exp(-14 * dt));
    this.camera.lookAt(target);
    // gentle FOV push during heavy attacks only
    const targetFov = 66 + (this.attackKind === 'heavy' && this.attackT > 0 ? 2.5 : 0);
    this.camera.fov = damp(this.camera.fov, targetFov, 6, dt);
    this.camera.updateProjectionMatrix();
  }

  // -------------------------------------------------------------- interaction
  findInteractable(npcs, props) {
    // choose the best nearby interactable within 2.6 m and in front
    let best = null, bestScore = -1;
    const fx = Math.sin(this.facing), fz = Math.cos(this.facing);
    const consider = (obj, dist, dot) => {
      if (dist > 3.0) return;
      const score = dot * 2 - dist;
      if (score > bestScore) { bestScore = score; best = obj; }
    };
    for (const n of npcs) {
      if (n.dead) continue;
      const dx = n.pos.x - this.pos.x, dz = n.pos.z - this.pos.z;
      const d = Math.hypot(dx, dz);
      const dot = (dx / (d || 1)) * fx + (dz / (d || 1)) * fz;
      if (d < 2.9 && dot > 0.25) consider({ type: 'npc', ref: n }, d, dot);
    }
    if (this.world.anchorPoints) {
      for (const a of this.world.anchorPoints) {
        const d = Math.hypot(a.x - this.pos.x, a.z - this.pos.z);
        const dot = ((a.x - this.pos.x) / (d || 1)) * fx + ((a.z - this.pos.z) / (d || 1)) * fz;
        if (d < 2.9 && dot > 0.1) consider({ type: 'anchor', ref: a }, d, dot);
      }
    }
    for (const p of props) {
      if (!p.alive) continue;
      const d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
      if (d < 2.2) consider({ type: 'prop', ref: p }, d, 0.9);
    }
    if (this.horse && !this.horse.mounted) {
      const d = Math.hypot(this.horse.root.position.x - this.pos.x, this.horse.root.position.z - this.pos.z);
      if (d < 3.2) consider({ type: 'horse', ref: this.horse }, d, 0.9);
    }
    this.interactTarget = best;
  }
}

export const WORLD_HALF = 690;
export const CITY_IN = { x0: -192, x1: 192, z0: -212, z1: 172 };
const CITY = { x0: -192, x1: 192, z0: -212, z1: 172 };
