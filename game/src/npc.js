// npc.js — the living city: schedule-driven civilians, patrolling guards, and
// combat archetypes with distinct behaviours (doc 08 §5, doc 13).
import * as THREE from '../vendor/three.module.js';
import { clamp, lerp, damp, TAU, angleDelta, groundHeight, surfaceAt, SURFACE, State, TOD, Weather, rand, randi, pick, bus, AudioHooks, gainSkill, regionAt } from './core.js';
import { resolveCollision, colliders } from './world.js';

const BODY_M = {};
function matsFor(kind) {
  if (!BODY_M[kind]) {
    BODY_M[kind] = {
      skin: new THREE.MeshStandardMaterial({ color: pick([0x9a7351, 0x8d6646, 0xa8805c]), roughness: 0.7 }),
      cloth: new THREE.MeshStandardMaterial({ color: pick([0xd8cdb6, 0xb9ac92, 0xa8b0a0, 0xc9b48a, 0x9aa0a8]), roughness: 0.95 }),
      cloth2: new THREE.MeshStandardMaterial({ color: pick([0x7d2f26, 0x3f4d63, 0x6b5a3a, 0x4a5a4a]), roughness: 0.95 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x2b241d, roughness: 0.95 }),
      metal: new THREE.MeshStandardMaterial({ color: 0x8f939a, roughness: 0.42, metalness: 0.65 }),
      leather: new THREE.MeshStandardMaterial({ color: 0x5a4432, roughness: 0.88 }),
    };
  }
  return BODY_M[kind];
}

// --- archetype table (doc 08 §5). Distinct health, reach, cadence, temperament.
export const ARCHETYPES = {
  civilian:  { hp: 40,  speed: 1.9, reach: 0,   dmg: 0,  cd: 99,  aggro: 0,  armour: 1.0,  label: 'townsman' },
  merchant:  { hp: 45,  speed: 1.6, reach: 0,   dmg: 0,  cd: 99,  aggro: 0,  armour: 1.0,  label: 'merchant' },
  child:     { hp: 25,  speed: 2.4, reach: 0,   dmg: 0,  cd: 99,  aggro: 0,  armour: 1.0,  label: 'child' },
  guard:     { hp: 120, speed: 2.6, reach: 2.0, dmg: 12, cd: 1.6, aggro: 9,  armour: 0.85, label: 'watchman' },
  infantry:  { hp: 100, speed: 2.9, reach: 2.1, dmg: 13, cd: 1.5, aggro: 26, armour: 0.95, label: 'footman' },
  armored:   { hp: 165, speed: 2.2, reach: 2.2, dmg: 21, cd: 2.1, aggro: 24, armour: 0.55, label: 'armoured footman' },
  shield:    { hp: 140, speed: 2.0, reach: 1.9, dmg: 16, cd: 1.8, aggro: 22, armour: 0.6,  label: 'shieldbearer' },
  archer:    { hp: 70,  speed: 2.7, reach: 26,  dmg: 11, cd: 2.6, aggro: 34, armour: 1.0,  label: 'archer' },
  elite:     { hp: 215, speed: 2.8, reach: 2.3, dmg: 27, cd: 1.5, aggro: 28, armour: 0.5,  label: 'elite guard' },
  commander: { hp: 195, speed: 2.4, reach: 2.2, dmg: 22, cd: 1.8, aggro: 30, armour: 0.6,  label: 'commander' },
  bandit:    { hp: 85,  speed: 3.0, reach: 2.0, dmg: 12, cd: 1.6, aggro: 30, armour: 1.0,  label: 'bandit' },
  officer:   { hp: 255, speed: 2.6, reach: 2.3, dmg: 30, cd: 1.4, aggro: 30, armour: 0.45, label: 'the watch officer' },
};

let NPC_ID = 0;

export class NPC {
  constructor(scene, kind, x, z, opts = {}) {
    this.id = ++NPC_ID;
    this.kind = kind;
    this.arch = ARCHETYPES[kind] || ARCHETYPES.civilian;
    this.faction = opts.faction || (['guard', 'infantry', 'armored', 'shield', 'archer', 'elite', 'commander', 'officer'].includes(kind) ? 'authority' : (['bandit'].includes(kind) ? 'outlaw' : 'civilian'));
    this.name = opts.name || null;
    this.hostile = !!opts.hostile;
    this.dialogue = opts.dialogue || null;
    this.scene = scene;
    this.pos = new THREE.Vector3(x, groundHeight(x, z), z);
    this.home = opts.home || { x, z };
    this.work = opts.work || { x: x + rand(-6, 6), z: z + rand(-6, 6) };
    this.hours = opts.hours || [7, 19];
    this.role = opts.role || 'idle';
    this.facing = rand(0, TAU);
    this.hp = this.arch.hp;
    this.maxHp = this.arch.hp;
    this.state = 'schedule';        // schedule | alert | combat | flee | dead
    this.targetPos = new THREE.Vector3(x, 0, z);
    this.alert = 0;                  // 0..1 awareness of the player
    this.alertState = 'unaware';     // unaware | suspicious | searching | alarmed | combat
    this.lastSeen = null;
    this.searchT = 0;
    this.attackCd = 0;
    this.windup = 0;
    this.staggerT = 0;
    this.dead = false;
    this.animT = rand(0, 10);
    this.speedNow = 0;
    this.talkCooldown = 0;
    this.build(scene);
    this.pickScheduleTarget();
  }

  build(scene) {
    const kindBucket = this.kind === 'child' ? 'child' : 'adult';
    const M = matsFor(kindBucket);
    const g = (this.root = new THREE.Group());
    const scale = this.kind === 'child' ? 0.62 : rand(0.94, 1.06);
    g.scale.setScalar(scale);
    const hips = (this.hips = new THREE.Group());
    hips.position.y = 0.94; g.add(hips);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.34, 4, 8), M.cloth);
    torso.position.y = 0.3; torso.scale.set(1.05, 1, 0.8); hips.add(torso);
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.34, 0.76, 8, 1, true), M.cloth);
    skirt.position.y = -0.32; hips.add(skirt);
    const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.22, 0.12, 8), M.cloth2);
    sash.position.y = 0.02; hips.add(sash);
    const chest = (this.chest = new THREE.Group()); chest.position.y = 0.2; hips.add(chest);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), M.skin);
    head.position.y = 0.4; chest.add(head);
    const wrap = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 6, 0, TAU, 0, 1.6), M.cloth2);
    wrap.position.y = 0.41; chest.add(wrap);

    // arms & legs
    this.arms = [this.limb(M.cloth, 0.05, 0.46), this.limb(M.cloth, 0.05, 0.46)];
    this.arms[0].root.position.set(0.19, 0.36, 0); this.arms[1].root.position.set(-0.19, 0.36, 0);
    chest.add(this.arms[0].root, this.arms[1].root);
    this.legs = [this.limb(M.cloth, 0.065, 0.44), this.limb(M.cloth, 0.065, 0.44)];
    this.legs[0].root.position.set(0.1, 0, 0); this.legs[1].root.position.set(-0.1, 0, 0);
    hips.add(this.legs[0].root, this.legs[1].root);

    // archetype dressing
    if (['guard', 'infantry', 'armored', 'elite', 'commander', 'officer'].includes(this.kind)) {
      const helm = new THREE.Mesh(new THREE.SphereGeometry(0.125, 8, 6, 0, TAU, 0, 1.2), M.metal);
      helm.position.y = 0.415; chest.add(helm);
      if (['armored', 'elite', 'officer'].includes(this.kind)) {
        const mail = new THREE.Mesh(new THREE.CapsuleGeometry(0.215, 0.42, 4, 8), M.metal);
        mail.position.y = 0.28; hips.add(mail);
      }
    }
    if (this.kind === 'shield') {
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 14), M.leather);
      sh.rotation.z = Math.PI / 2; sh.position.set(-0.32, 0.3, 0.16); chest.add(sh);
      this.shield = sh;
    }
    if (this.kind === 'archer') {
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.016, 4, 12, Math.PI * 1.25), M.leather);
      bow.rotation.y = Math.PI / 2; bow.position.set(-0.3, 0.25, 0.2); chest.add(bow);
    }
    // blunt weapon for hostile types
    if (this.arch.reach > 0.5) {
      const w = new THREE.Group();
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.7, 0.012), M.metal);
      blade.position.y = 0.35; w.add(blade);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 0.03), M.leather);
      w.add(guard);
      w.position.set(0, -0.3, 0.03); w.rotation.x = Math.PI;
      this.arms[1].lower.add(w);
      this.weapon = w;
    }

    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    g.position.copy(this.pos);
    scene.add(g);
  }

  limb(mat, r, len) {
    const root = new THREE.Group();
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 3, 6), mat);
    upper.position.y = -len / 2 - r * 0.5; root.add(upper);
    const lower = new THREE.Group(); lower.position.y = -len - r; root.add(lower);
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(r * 0.85, len * 0.85, 3, 6), mat);
    fore.position.y = -len * 0.42; lower.add(fore);
    return { root, upper, lower };
  }

  // ---------------------------------------------------------- schedule
  pickScheduleTarget(atHour = TOD.hours) {
    const h = atHour;
    const working = h >= this.hours[0] && h < this.hours[1];
    // weather reaction (doc 12/13): shelter in a storm
    if (Weather.dust > 0.7 && this.faction === 'civilian') {
      this.targetPos.set(this.home.x, 0, this.home.z);
      this.sheltering = true;
      return;
    }
    this.sheltering = false;
    const anchor = working ? this.work : this.home;
    this.phase = working ? 'work' : 'home';
    // a little wandering around the anchor so crowds do not stand in a grid
    this.targetPos.set(anchor.x + rand(-2.4, 2.4), 0, anchor.z + rand(-2.4, 2.4));
  }

  update(dt, player, npcs) {
    if (this.dead) { this.updateRagdoll(dt); return; }
    this.animT += dt;
    this.attackCd -= dt;
    this.talkCooldown -= dt;
    if (this.staggerT > 0) { this.staggerT -= dt; }

    const distToPlayer = Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z);

    if (this.hostile) this.combatUpdate(dt, player, npcs, distToPlayer);
    else if (this.kind === 'guard') this.guardUpdate(dt, player, distToPlayer);
    else this.scheduleUpdate(dt, player, distToPlayer);

    // movement integration
    if (this.state !== 'dead' && this.moveTarget) {
      const dx = this.moveTarget.x - this.pos.x, dz = this.moveTarget.z - this.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.4 && this.staggerT <= 0) {
        const sp = this.currentSpeed || 1.5;
        const step = Math.min(sp * dt, d);
        const nx = this.pos.x + (dx / d) * step;
        const nz = this.pos.z + (dz / d) * step;
        const r = resolveCollision(nx, nz, 0.36);
        const moved = Math.hypot(r.x - this.pos.x, r.z - this.pos.z);
        this.pos.x = r.x; this.pos.z = r.z;
        this.speedNow = moved / Math.max(dt, 1e-4);
        const want = Math.atan2(dx, dz);
        this.facing += angleDelta(this.facing, want) * Math.min(1, dt * 6);
      } else this.speedNow = 0;
    } else this.speedNow = 0;

    this.pos.y = groundHeight(this.pos.x, this.pos.z);
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.facing;
    this.animate(dt);
  }

  scheduleUpdate(dt, player, distToPlayer) {
    this.currentSpeed = this.arch.speed * (this.sheltering ? 1.4 : 0.75);
    // re-pick targets every so often or on arrival
    if (!this.moveTarget || Math.hypot(this.moveTarget.x - this.pos.x, this.moveTarget.z - this.pos.z) < 0.6) {
      this.arriveT = (this.arriveT || 0) + dt;
      if (this.arriveT > 3.5) { this.arriveT = 0; this.pickScheduleTarget(); }
      this.moveTarget = this.arriveT > 1.2 ? this.targetPos : null;
      if (this.arriveT < 1.2) this.idleFacing = true;
    } else this.moveTarget = this.targetPos;
    // react to the player crowding them
    if (distToPlayer < 1.3 && this.talkCooldown <= 0) {
      this.talkCooldown = 9;
      if (this.dialogue) bus.emit('npc-bark', { npc: this, kind: 'greet' });
    }
    // flee from combat noise / drawn blade nearby
    if (distToPlayer < 7 && player.sword?.visible && this.faction === 'civilian' && Math.random() < dt * 0.8) {
      this.state = 'flee';
      this.moveTarget = { x: this.pos.x + (this.pos.x - player.pos.x) * 2, z: this.pos.z + (this.pos.z - player.pos.z) * 2 };
      this.currentSpeed = 3.2;
      setTimeout(() => { if (!this.dead) { this.state = 'schedule'; this.moveTarget = this.targetPos; } }, 2600);
    }
  }

  guardUpdate(dt, player, distToPlayer) {
    // patrol between two points, challenge suspicious behaviour
    this.currentSpeed = this.arch.speed * 0.55;
    this.patrolPhase = (this.patrolPhase || 0) + dt * 0.06;
    const a = this.home, b = this.work;
    const t = (Math.sin(this.patrolPhase) + 1) / 2;
    this.moveTarget = { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t) };
    // perception
    const seen = distToPlayer < 11 && player.visibility > 0.35;
    if (seen) {
      this.alert = Math.min(1, this.alert + dt * (0.9 * player.visibility));
    } else {
      this.alert = Math.max(0, this.alert - dt * 0.32);
    }
    if (this.alert > 0.75 && player.sword?.visible && distToPlayer < 7) {
      this.hostile = true;
      bus.emit('toast', { text: 'The watch draws steel.', kind: 'bad' });
      AudioHooks.fire('VO', 'guard_challenge');
    }
  }

  combatUpdate(dt, player, npcs, distToPlayer) {
    if (!this.hostile) return;
    const A = this.arch;
    // perception for aggro start
    const canSee = distToPlayer < A.aggro && player.visibility > 0.2;
    if (this.alertState === 'unaware' && !canSee) { this.moveTarget = null; return; }

    if (this.alertState === 'unaware' || this.alertState === 'suspicious') {
      if (canSee) {
        this.alert = Math.min(1, (this.alert || 0) + dt * 1.4 * player.visibility);
        if (this.alert > 0.9) { this.alertState = 'combat'; AudioHooks.fire('VO', 'enemy_alarm'); }
        else this.alertState = 'suspicious';
      }
      this.currentSpeed = A.speed * 0.5;
      this.moveTarget = canSee ? { x: player.pos.x, z: player.pos.z } : null;
      return;
    }

    if (this.alertState === 'combat') {
      this.lastSeen = { x: player.pos.x, z: player.pos.z };
      if (A.reach > 12) {
        // archer: keep distance
        const want = 18;
        const d = distToPlayer;
        if (d < want - 4) {
          this.currentSpeed = A.speed;
          this.moveTarget = { x: this.pos.x + (this.pos.x - player.pos.x), z: this.pos.z + (this.pos.z - player.pos.z) };
        } else if (d > want + 5) {
          this.currentSpeed = A.speed * 0.8;
          this.moveTarget = { x: player.pos.x, z: player.pos.z };
        } else {
          this.currentSpeed = 0; this.moveTarget = null;
          if (this.attackCd <= 0 && canSee) this.rangedAttack(player);
        }
      } else {
        const d = distToPlayer;
        // attack tokens: max 2 attackers (doc 08 §5)
        const attackers = npcs.filter((n) => n !== this && n.hostile && !n.dead && n.alertState === 'combat').length;
        const token = attackers <= 2;
        if (d > A.reach * 0.82) {
          this.currentSpeed = A.speed;
          // circle instead of a straight line
          const ang = Math.atan2(this.pos.z - player.pos.z, this.pos.x - player.pos.x) + (this.circleDir || 0.5) * 0.5;
          this.moveTarget = token ? { x: player.pos.x, z: player.pos.z }
            : { x: player.pos.x + Math.cos(ang) * 4, z: player.pos.z + Math.sin(ang) * 4 };
        } else {
          this.moveTarget = null; this.currentSpeed = 0;
          this.facing += angleDelta(this.facing, Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z)) * Math.min(1, dt * 8);
          if (token && this.attackCd <= 0 && this.windup <= 0) this.beginAttack(player);
        }
      }
      // disengage if the player is far away
      if (distToPlayer > 40) { this.alertState = 'searching'; this.searchT = 22; }
    } else if (this.alertState === 'searching') {
      this.searchT -= dt;
      this.currentSpeed = A.speed * 0.6;
      this.moveTarget = this.lastSeen || null;
      if (this.searchT <= 0) { this.alertState = 'unaware'; this.alert = 0; this.hostile = this.kind === 'bandit'; }
      if (distToPlayer < 9 && player.visibility > 0.4) { this.alertState = 'combat'; }
    }

    // attack windup -> strike
    if (this.windup > 0) {
      this.windup -= dt;
      this.currentSpeed = 0;
      if (this.windup <= 0) {
        const d = Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
        const facingOk = Math.abs(angleDelta(this.facing, Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z))) < 1.1;
        if (d < A.reach && facingOk) {
          player.takeDamage(A.dmg * (this.kind === 'officer' ? 1.1 : 1), this, 0.35);
        }
        this.attackCd = A.cd * rand(0.85, 1.2);
      }
    }
  }

  beginAttack() {
    this.windup = this.kind === 'elite' ? 0.38 : 0.52;   // readable tell (doc 08 §6)
    this.attackCd = this.arch.cd + this.windup;
    AudioHooks.fire('Combat', 'enemy_windup');
  }

  rangedAttack(player) {
    this.attackCd = this.arch.cd;
    // travel time + line of sight check; simpler and honest than hitscan
    const src = new THREE.Vector3(this.pos.x, this.pos.y + 1.4, this.pos.z);
    const dst = new THREE.Vector3(player.pos.x, player.pos.y + 1.1, player.pos.z);
    const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.6, 4), new THREE.MeshStandardMaterial({ color: 0x6b5238 }));
    arrow.position.copy(src);
    arrow.lookAt(dst);
    arrow.rotateX(Math.PI / 2);
    this.scene.add(arrow);
    const t = src.distanceTo(dst) / 26;
    setTimeout(() => {
      arrow.removeFromParent();
      if (!player.dead) player.takeDamage(this.arch.dmg, this, 0.3);
    }, Math.max(120, t * 1000));
    AudioHooks.fire('Combat', 'arrow_loose');
  }

  onParried() {
    this.staggerT = 1.1;
    this.attackCd = 1.6;
    this.alertState = 'combat';
  }

  takeDamage(amount, source, stagger = 0.4) {
    if (this.dead) return;
    const dmg = amount * this.arch.armour;
    this.hp -= dmg;
    this.alertState = 'combat';
    this.hostile = true;
    this.staggerT = Math.max(this.staggerT, stagger * (this.kind === 'elite' ? 0.5 : 1));
    AudioHooks.fire('Combat', 'flesh_hit');
    // morale: flee at low health for bandits/civilians
    if (this.hp <= 0) {
      this.die(source);
    } else if (this.hp / this.maxHp < 0.22 && (this.kind === 'bandit' || this.kind === 'infantry')) {
      this.alertState = 'flee';
      this.state = 'flee';
      this.currentSpeed = 3.6;
      this.moveTarget = { x: this.pos.x + (this.pos.x - source.pos.x) * 3, z: this.pos.z + (this.pos.z - source.pos.z) * 3 };
      bus.emit('toast', { text: `${this.name || 'The man'} breaks and runs.`, kind: 'good' });
    } else {
      bus.emit('hitmark', { x: this.pos.x, y: this.pos.y + 1.6, z: this.pos.z });
    }
  }

  die(source) {
    this.dead = true;
    this.state = 'dead';
    this.hp = 0;
    State.kills++;
    AudioHooks.fire('Combat', 'enemy_death');
    // ragdoll-ish: tip over and settle (no skinned ragdoll assets available)
    this.fallT = 0;
    this.ragdollVel = new THREE.Vector3(rand(-1.6, 1.6), 0, rand(-1.6, 1.6));
    bus.emit('npc-died', { npc: this });
    if (this.faction === 'civilian') { State.innocents++; }
  }

  updateRagdoll(dt) {
    this.fallT = Math.min(1, (this.fallT || 0) + dt * 2.2);
    const t = this.fallT;
    this.root.rotation.x = lerp(0, -Math.PI / 2 + 0.08, t) ;
    this.root.rotation.z = Math.sin(t * 3) * 0.12 * (1 - t);
    this.pos.x += this.ragdollVel.x * dt * (1 - t);
    this.pos.z += this.ragdollVel.z * dt * (1 - t);
    this.ragdollVel.multiplyScalar(1 - dt * 4);
    this.pos.y = groundHeight(this.pos.x, this.pos.z) + 0.12 * t;
    this.root.position.set(this.pos.x, this.pos.y, this.pos.z);
    // limbs settle
    for (const a of this.arms) a.root.rotation.x = lerp(a.root.rotation.x, rand(-0.3, 0.3), dt * 3);
    for (const l of this.legs) l.root.rotation.x = lerp(l.root.rotation.x, rand(-0.2, 0.2), dt * 3);
  }

  animate(dt) {
    const sp = this.speedNow || 0;
    const stride = clamp(sp / 2.6, 0, 1.6);
    const phase = this.animT * (8 + stride * 4) * Math.max(0.3, stride);
    const sw = Math.sin(phase) * stride * 0.8;
    this.legs[0].root.rotation.x = sw;
    this.legs[1].root.rotation.x = -sw;
    this.legs[0].lower.rotation.x = Math.max(0, -Math.cos(phase)) * 0.5 * stride;
    this.legs[1].lower.rotation.x = Math.max(0, Math.cos(phase)) * 0.5 * stride;
    this.hips.position.y = 0.94 + Math.abs(Math.sin(phase)) * 0.03 * stride;

    // arms: work animation if artisan/merchant, otherwise swing
    if (this.windup > 0) {
      this.arms[1].root.rotation.x = -1.9;
      this.chest.rotation.x = -0.12;
    } else if (this.armsBusy && this.state === 'schedule') {
      this.arms[0].root.rotation.x = -1.1 + Math.sin(this.animT * 3.4) * 0.5;
      this.arms[1].root.rotation.x = -1.0 + Math.sin(this.animT * 3.4 + 1) * 0.5;
    } else {
      this.arms[0].root.rotation.x = -sw * 0.7;
      this.arms[1].root.rotation.x = sw * 0.7;
      this.chest.rotation.x = damp(this.chest.rotation.x, 0, 8, dt);
    }
    if (this.staggerT > 0) this.chest.rotation.x = -0.3 * Math.min(1, this.staggerT * 2);
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.facing;
  }
}

// ---------------------------------------------------------------- population
export const NPC_NAMES = ['Rāshid', 'Dāwūd', 'Ḥasan', 'Sitt Ruqayya', 'Umm Ilyās', 'Qāḍī Ṭāhir', 'Samīr', 'Yūsuf', 'Mariam'];
export const GREETINGS = [
  'The water is low today. Mind your step at the cistern.',
  'You are the physician\u2019s boy, are you not?',
  'If you are buying, buy. If you are standing, stand elsewhere.',
  'They say the road east is not safe past the second well.',
  'Peace be upon you. The market closes at the fourth hour.',
  'My brother has a fever. Do you still carry the poppy?',
  'The watch has been asking after a man in a grey cloak.',
  'Salt is dear this month. Everything is dear this month.',
];

export function populate(scene, anchors, specs) {
  const npcs = [];
  // market vendors + shoppers (doc 13 archetypes)
  for (let i = 0; i < 16; i++) {
    const a = pick(anchors.market);
    const n = new NPC(scene, Math.random() < 0.7 ? 'merchant' : 'civilian', a.x + rand(-1.4, 1.4), a.z + rand(-2.2, 2.2), {
      work: { x: a.x, z: a.z }, home: { x: rand(-60, 60), z: rand(70, 150) },
      hours: [6, 20], role: 'vendor', dialogue: { greeting: pick(GREETINGS) },
    });
    n.armsBusy = true;
    npcs.push(n);
  }
  // children near the residential lanes
  for (let i = 0; i < 6; i++) {
    const n = new NPC(scene, 'child', rand(-120, 120), rand(-40, 100), {
      home: { x: rand(-90, 90), z: rand(30, 120) }, hours: [8, 19], dialogue: { greeting: 'She says you are to come quickly.' },
    });
    n.armsBusy = false;
    npcs.push(n);
  }
  // water carriers on a route to the well
  for (let i = 0; i < 4; i++) {
    npcs.push(new NPC(scene, 'civilian', anchors.well.x + rand(-8, 8), anchors.well.z + rand(-8, 8), {
      work: { x: anchors.well.x, z: anchors.well.z }, home: { x: rand(-100, 100), z: rand(20, 140) }, hours: [5, 19], dialogue: { greeting: 'Two jars a day. That is what they allow us.' },
    }));
  }
  // city watch (two patrols)
  for (let i = 0; i < 6; i++) {
    npcs.push(new NPC(scene, 'guard', -60 + i * 26, 120, {
      home: { x: -120 + i * 40, z: 150 }, work: { x: -120 + i * 40, z: -150 }, hours: [0, 24],
      dialogue: { greeting: 'Move along. The gate is closing.' },
    }));
  }
  // named cast, placed at their anchors with real dialogue from quests.js
  if (specs) for (const s of specs) npcs.push(new NPC(scene, s.kind, s.x, s.z, s));
  // hostiles: bandits on the east road, a patrol in the desert, a garrison at the tower
  for (let i = 0; i < 5; i++) {
    npcs.push(new NPC(scene, 'bandit', 240 + i * 12, -30 + rand(-18, 18), { hostile: true, home: { x: 250, z: -30 }, work: { x: 300, z: -20 }, hours: [0, 24], name: null }));
  }
  for (let i = 0; i < 3; i++) {
    npcs.push(new NPC(scene, 'infantry', 480 + rand(-10, 10), 460 + rand(-10, 10), { hostile: false, home: { x: 470, z: 470 }, work: { x: 500, z: 440 }, hours: [0, 24] }));
  }
  return npcs;
}
