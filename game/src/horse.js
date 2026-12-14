// horse.js — a horse with weight, will and stamina (doc 10). Not a vehicle:
// gaits must be entered, terrain governs speed, fatigue caps effort.
import * as THREE from '../vendor/three.module.js';
import { clamp, lerp, damp, TAU, angleDelta, groundHeight, surfaceAt, SURFACE, Input, Weather, AudioHooks, bus, rand } from './core.js';
import { resolveCollision, colliders } from './world.js';

const GAITS = [
  { name: 'halt',   speed: 0,    cost: -6,  turn: 2.2 },
  { name: 'walk',   speed: 1.9,  cost: 0,   turn: 2.4 },
  { name: 'trot',   speed: 3.7,  cost: 1.2, turn: 3.0 },
  { name: 'canter', speed: 6.2,  cost: 3.5, turn: 4.4 },
  { name: 'gallop', speed: 10.8, cost: 8.5, turn: 7.2 },
];
const TERRAIN = {
  sand:  { speed: 0.78, stam: 1.5 },
  stone: { speed: 1.0,  stam: 1.0 },
  dirt:  { speed: 1.0,  stam: 0.95 },
  rock:  { speed: 0.72, stam: 1.5 },
};

export class Horse {
  constructor(scene, x, z, breed = 'desert') {
    this.scene = scene;
    this.breed = breed;
    this.root = new THREE.Group();
    this.pos = new THREE.Vector3(x, groundHeight(x, z), z);
    this.facing = rand(0, TAU);
    this.gaitIdx = 0;
    this.gaitTarget = 0;
    this.speed = 0;
    this.stamina = 100;
    this.fatigue = 0;
    this.calm = 78;
    this.mounted = false;
    this.animT = rand(0, 6);
    this.build();
    this.root.position.copy(this.pos);
    scene.add(this.root);
  }

  build() {
    const coat = new THREE.MeshStandardMaterial({ color: this.breed === 'desert' ? 0x8a6a45 : 0x4a3a2c, roughness: 0.85 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x33281f, roughness: 0.9 });
    const tack = new THREE.MeshStandardMaterial({ color: 0x6b2f26, roughness: 0.9 });
    const g = this.root;
    // body
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 1.05, 6, 10), coat);
    body.rotation.z = Math.PI / 2; body.position.y = 1.28; g.add(body);
    // chest / hindquarters
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), coat);
    chest.position.set(0.62, 1.3, 0); chest.scale.set(1, 1.05, 0.95); g.add(chest);
    const rump = new THREE.Mesh(new THREE.SphereGeometry(0.44, 10, 8), coat);
    rump.position.set(-0.6, 1.3, 0); rump.scale.set(1, 1.02, 1); g.add(rump);
    // neck + head
    this.neck = new THREE.Group(); this.neck.position.set(0.85, 1.42, 0); g.add(this.neck);
    const neckM = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.6, 5, 8), coat);
    neckM.rotation.z = -0.6; neckM.position.set(0.24, 0.22, 0); this.neck.add(neckM);
    const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.42, 5, 8), coat);
    head.rotation.z = -1.15; head.position.set(0.62, 0.42, 0); this.neck.add(head);
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), dark);
    muzzle.position.set(0.82, 0.34, 0); muzzle.scale.set(1.2, 0.9, 0.9); this.neck.add(muzzle);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.17, 5), coat);
      ear.position.set(0.5, 0.6, s * 0.1); this.neck.add(ear);
    }
    // mane
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.05), dark);
      m.position.set(0.32 - i * 0.1, 0.5 - i * 0.04, 0); this.neck.add(m);
    }
    // legs (4), each with an upper + lower group for a real gait cycle
    this.legs = [];
    const legPos = [[0.55, 0.22], [0.55, -0.22], [-0.5, 0.22], [-0.5, -0.22]];
    for (const [lx, lz] of legPos) {
      const upper = new THREE.Group(); upper.position.set(lx, 1.05, lz); g.add(upper);
      const u = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.42, 4, 6), coat);
      u.position.y = -0.24; upper.add(u);
      const lower = new THREE.Group(); lower.position.y = -0.48; upper.add(lower);
      const lo = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.4, 4, 6), dark);
      lo.position.y = -0.22; lower.add(lo);
      const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.07, 7), dark);
      hoof.position.y = -0.45; lower.add(hoof);
      this.legs.push({ upper, lower, hoof, front: lx > 0, side: lz > 0 });
    }
    // tail
    this.tail = new THREE.Group(); this.tail.position.set(-0.98, 1.45, 0); g.add(this.tail);
    const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.5, 4, 6), dark);
    t.position.y = -0.28; this.tail.add(t);
    // saddle
    if (true) {
      const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.5), tack);
      saddle.position.set(-0.05, 1.66, 0); g.add(saddle);
      for (const s of [-1, 1]) {
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.55, 0.03), tack);
        strap.position.set(-0.05, 1.42, s * 0.2); g.add(strap);
      }
    }
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  }

  mount(player) {
    if (this.mounted) return;
    if (this.fatigue > 85) { bus.emit('toast', { text: 'The horse is blown. Rest it first.', kind: 'bad' }); return; }
    this.mounted = true;
    player.horse = this;
    AudioHooks.fire('Horse', 'mount');
    bus.emit('toast', { text: 'Mounted. Walk, then trot — the horse decides how fast it can go.' });
    this.gaitIdx = 0; this.gaitTarget = 0;
  }
  dismount(player) {
    if (!this.mounted) return;
    this.mounted = false;
    player.horse = this;
    // place the player beside the horse
    const side = this.facing + Math.PI / 2;
    player.pos.set(this.pos.x + Math.sin(side) * 1.6, groundHeight(this.pos.x + Math.sin(side) * 1.6, this.pos.z + Math.cos(side) * 1.6), this.pos.z + Math.cos(side) * 1.6);
    player.vel.set(0, 0, 0);
    AudioHooks.fire('Horse', 'dismount');
    this.gaitIdx = 0; this.gaitTarget = 0; this.speed = 0;
  }

  update(dt, player, npcs) {
    const surf = surfaceAt(this.pos.x, this.pos.z);
    const T = TERRAIN[surf] || TERRAIN.dirt;
    this.fatigue = clamp(this.fatigue, 0, 100);
    const maxStam = 100 - this.fatigue * 0.6;

    if (this.mounted) {
      // rider input sets a *requested* gait; the horse refuses some transitions
      const fwd = Input.down('KeyW', 'ArrowUp');
      const back = Input.down('KeyS', 'ArrowDown');
      const sprint = Input.down('ShiftLeft', 'ShiftRight');
      if (fwd) this.gaitTarget = clamp(this.gaitTarget + (sprint ? 2 : 1) * dt * 1.4, 0, 4);
      if (back) this.gaitTarget = clamp(this.gaitTarget - dt * 2.4, 0, 4);
      if (!fwd && !back) this.gaitTarget = Math.max(0, this.gaitTarget - dt * 1.6);   // drifts down naturally
      // fatigue & terrain gate the gait
      let maxGait = 4;
      if (this.fatigue > 70) maxGait = 2;
      else if (this.fatigue > 45) maxGait = 3;
      if (this.stamina < 12) maxGait = Math.min(maxGait, 2);
      if (T.speed < 0.8) maxGait = Math.min(maxGait, 3);
      const graded = this.gaitTarget > maxGait;
      this.gaitTarget = Math.min(this.gaitTarget, maxGait);

      // steering: a curve, not a stick (doc 10 §4)
      const turn = (Input.down('KeyA', 'ArrowLeft') ? 1 : 0) - (Input.down('KeyD', 'ArrowRight') ? 1 : 0);
      const turnRate = 1.15 / (1 + this.speed * 0.22);
      this.facing += turn * turnRate * dt;
      const camYaw = player.camYaw;
      if (this.gaitTarget > 0.2) {
        // gentle auto-align to camera with a lag, so the horse leads the turn
        const want = camYaw;
        this.facing += angleDelta(this.facing, want) * Math.min(1, dt * 0.55);
      }

      const targetSpeed = GAITS[Math.round(this.gaitTarget)].speed * T.speed;
      const prev = this.speed;
      this.speed = damp(this.speed, targetSpeed, 2.6, dt);

      // stamina drain from gait + terrain
      const gait = Math.round(this.gaitTarget);
      const cost = GAITS[gait].cost;
      if (cost > 0) {
        this.stamina -= cost * T.stam * dt;
        if (this.stamina < 0) { this.stamina = 0; this.fatigue = clamp(this.fatigue + 2 * dt, 0, 100); }
      } else {
        this.stamina = Math.min(maxStam, this.stamina + Math.abs(cost) * dt);
        if (this.stamina > maxStam) this.stamina = maxStam;
      }
      // fatigue accrues slowly when blown
      if (this.stamina <= 0) this.fatigue = clamp(this.fatigue + 3.2 * dt, 0, 100);

      // integrate
      const nx = this.pos.x + Math.sin(this.facing) * this.speed * dt;
      const nz = this.pos.z + Math.cos(this.facing) * this.speed * dt;
      const r = resolveCollision(nx, nz, 0.7);
      const blocked = Math.hypot(r.x - nx, r.z - nz) > 0.05;
      if (blocked) {
        // a horse does not phase through walls: refuse and lose speed
        this.speed *= 0.25;
        if (this.speed > 3) this.calm = clamp(this.calm - 6, 0, 100);
      }
      this.pos.x = r.x; this.pos.z = r.z;
      this.pos.y = groundHeight(this.pos.x, this.pos.z);
      // slope check: refuse steep grades (doc 10 §3)
      const ahead = groundHeight(this.pos.x + Math.sin(this.facing) * 2, this.pos.z + Math.cos(this.facing) * 2);
      const grade = (ahead - this.pos.y) / 2;
      if (grade > 0.34 && this.gaitTarget > 2) {
        this.gaitTarget = 2; this.speed *= 0.7;
        if (!this.refusalShown) { this.refusalShown = true; bus.emit('toast', { text: 'The horse refuses the slope. Take the path, or go on foot.', kind: 'bad' }); setTimeout(() => this.refusalShown = false, 8000); }
      }
      if (graded && !this.gaitRefused) {
        this.gaitRefused = true;
        bus.emit('toast', { text: 'The horse will not go faster. It is blown.', kind: 'bad' });
        setTimeout(() => this.gaitRefused = false, 6000);
      }

      if (Math.random() < dt * (this.speed > 1 ? 1.4 : 0.2)) {
        AudioHooks.fire('Horse', this.speed > 7 ? 'hoof_gallop' : this.speed > 4 ? 'hoof_canter' : 'hoof_trot', { surface: surf });
        bus.emit('hoof', { x: this.pos.x, z: this.pos.z, surface: surf, speed: this.speed });
      }
    } else {
      // riderless: settle, recover
      this.speed = damp(this.speed, 0, 3, dt);
      this.stamina = Math.min(100 - this.fatigue * 0.3, this.stamina + 5 * dt);
      this.fatigue = Math.max(0, this.fatigue - dt * 0.7);
      this.pos.y = groundHeight(this.pos.x, this.pos.z);
    }

    this.root.position.copy(this.pos);
    this.root.rotation.y = this.facing;
    this.animate(dt);
  }

  animate(dt) {
    this.animT += dt * (0.6 + this.speed * 0.75);
    const speed = this.speed;
    const gait = speed < 0.3 ? 0 : speed < 2.6 ? 1 : speed < 4.6 ? 2 : speed < 7.5 ? 3 : 4;
    const freq = [0, 2.0, 3.6, 5.2, 7.4][gait];
    const amp = [0, 0.32, 0.55, 0.72, 0.86][gait];
    const p = this.animT * freq;
    // diagonal pairs for trot, four-beat for walk/gallop
    const phases = gait === 2 ? [0, Math.PI, Math.PI, 0] : [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];
    this.legs.forEach((leg, i) => {
      const ph = p + phases[i];
      leg.upper.rotation.z = Math.sin(ph) * amp * 0.9;
      leg.lower.rotation.z = Math.max(0, -Math.cos(ph)) * amp * 1.3;
    });
    // body bob + head nod
    const bob = Math.abs(Math.sin(p * 2)) * (gait >= 3 ? 0.07 : 0.03);
    this.root.position.y = this.pos.y + bob;
    this.neck.rotation.z = Math.sin(p + 0.4) * 0.09 * Math.min(1, amp * 1.5) + (this.calm < 35 ? 0.12 : 0);
    this.tail.rotation.z = Math.sin(this.animT * 1.5) * 0.16 + 0.1;
    // temper cues: a tired horse carries its head low, a frightened one high
    if (this.fatigue > 60) this.neck.rotation.z += 0.1;
    if (this.calm < 35) this.neck.rotation.z -= 0.12;
  }

  // hoof dust emission point for the particle system
  hoofPositions() {
    const out = [];
    for (const leg of this.legs) {
      const v = new THREE.Vector3();
      leg.hoof.getWorldPosition(v);
      out.push(v);
    }
    return out;
  }
}
