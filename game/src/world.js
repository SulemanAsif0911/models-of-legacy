// world.js — the Levant: terrain, Jerusalem, desert, frontier, coast, props, landmarks.
// Everything is generated from the analytic heightfield in core.js so nothing floats.
import * as THREE from '../vendor/three.module.js';
import { groundHeight, surfaceAt, regionAt, CITY, WORLD, fbm, rand, randi, pick, clamp, lerp, TAU, Weather } from './core.js';

export const colliders = [];     // {x,z,r} cylinders + {x0,z0,x1,z1} boxes
export const props = [];         // physics-ish props (crates, pots)
export const lanterns = [];
export const landmarks = [];
export const anchors = { home: null, clinic: null, market: [], well: null, hospice: null, workshop: null, gateN: null, stable: null };

const MAT = {};
function mats() {
  MAT.sand = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0, flatShading: false });
  MAT.stone = new THREE.MeshStandardMaterial({ color: 0xcbb894, roughness: 0.88, metalness: 0.02 });
  MAT.stoneDark = new THREE.MeshStandardMaterial({ color: 0x9c8b6d, roughness: 0.92 });
  MAT.plaster = new THREE.MeshStandardMaterial({ color: 0xd9cbb0, roughness: 0.93 });
  MAT.roof = new THREE.MeshStandardMaterial({ color: 0xb0a184, roughness: 0.95 });
  MAT.wood = new THREE.MeshStandardMaterial({ color: 0x6b5238, roughness: 0.82 });
  MAT.clothA = new THREE.MeshStandardMaterial({ color: 0xa8563f, roughness: 0.95, side: THREE.DoubleSide });
  MAT.clothB = new THREE.MeshStandardMaterial({ color: 0x3f4d63, roughness: 0.95, side: THREE.DoubleSide });
  MAT.clothC = new THREE.MeshStandardMaterial({ color: 0xb99a5e, roughness: 0.95, side: THREE.DoubleSide });
  MAT.palmLeaf = new THREE.MeshStandardMaterial({ color: 0x5d6b3a, roughness: 0.9, side: THREE.DoubleSide });
  MAT.trunk = new THREE.MeshStandardMaterial({ color: 0x6d5b42, roughness: 0.95 });
  MAT.rock = new THREE.MeshStandardMaterial({ color: 0x9e8f74, roughness: 0.97, flatShading: true });
  MAT.terracotta = new THREE.MeshStandardMaterial({ color: 0x9c5b3c, roughness: 0.9 });
  MAT.iron = new THREE.MeshStandardMaterial({ color: 0x4a4a4a, roughness: 0.6, metalness: 0.5 });
  MAT.water = new THREE.MeshStandardMaterial({ color: 0x2f4a52, roughness: 0.15, metalness: 0.4, transparent: true, opacity: 0.85 });
  MAT.flame = new THREE.MeshBasicMaterial({ color: 0xffb463, transparent: true, opacity: 0.95 });
  MAT.mud = new THREE.MeshStandardMaterial({ color: 0xb59772, roughness: 0.97 });
}

// ------------------------------------------------------------------ terrain
function buildTerrain(scene) {
  const N = 180;
  const geo = new THREE.PlaneGeometry(WORLD.size, WORLD.size, N, N);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = groundHeight(x, z);
    pos.setY(i, y);
    // slope for colouring
    const dx = groundHeight(x + 3, z) - groundHeight(x - 3, z);
    const dz = groundHeight(x, z + 3) - groundHeight(x, z - 3);
    const slope = Math.min(1, Math.hypot(dx, dz) / 6.5);
    const reg = regionAt(x, z);
    if (reg === 0) c.setHex(0xc9b895);                         // city plateau: pale limestone dust
    else if (reg === 1) c.setHex(0xd7bd8b);                    // desert sand
    else if (reg === 2) c.setHex(0xa89a80);                    // mountain rock
    else c.setHex(0x9a8f6d);                                   // coastal earth
    // rock outcrops on slope, dry vegetation patches
    c.lerp(new THREE.Color(0x8f8168), clamp(slope * 1.5, 0, 0.85));
    const veg = fbm(x * 0.02 + 5, z * 0.02 - 3, 3);
    if (veg > 0.62 && reg !== 0) c.lerp(new THREE.Color(0x7c7f4c), (veg - 0.62) * 0.9);
    c.multiplyScalar(0.94 + fbm(x * 0.09, z * 0.09, 2) * 0.12);
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, MAT.sand);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  scene.add(mesh);

  // distant horizon ridges so the world does not end in a void
  const ridgeMat = new THREE.MeshStandardMaterial({ color: 0x8b7f68, roughness: 1, flatShading: true, fog: true });
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU + rand(-0.08, 0.08);
    const d = rand(760, 980);
    const h = rand(45, 105);
    const g = new THREE.ConeGeometry(rand(90, 200), h, 5, 1);
    const m = new THREE.Mesh(g, ridgeMat);
    m.position.set(Math.cos(a) * d, h / 2 - 20, Math.sin(a) * d);
    m.rotation.y = rand(0, TAU);
    scene.add(m);
  }
  return mesh;
}

// ------------------------------------------------------------------ helpers
function box(w, h, d, mat, x, y, z, ry = 0, collide = false, pad = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y, z); m.rotation.y = ry;
  m.castShadow = true; m.receiveShadow = true;
  if (collide) colliders.push({ x, z, hw: w / 2 + pad, hd: d / 2 + pad, ry });
  return m;
}
function cyl(rt, rb, h, mat, x, y, z, seg = 10) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}

// ------------------------------------------------------------------ city walls
function buildWalls(scene) {
  const g = new THREE.Group(); g.name = 'city-walls';
  const H = 11, T = 4.2;
  const gh = (x, z) => groundHeight(x, z);

  function wallRun(x0, z0, x1, z1, skip = []) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const segs = Math.max(2, Math.round(len / 12));
    const ang = Math.atan2(z1 - z0, x1 - x0);
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs, t1 = (i + 1) / segs, tm = (t0 + t1) / 2;
      const mx = lerp(x0, x1, tm), mz = lerp(z0, z1, tm);
      if (skip.some((s) => Math.hypot(mx - s.x, mz - s.z) < s.r)) continue;
      const y = gh(mx, mz);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(len / segs + 0.4, H, T), i % 2 ? MAT.stone : MAT.stoneDark);
      seg.position.set(mx, y + H / 2 - 1.2, mz);
      seg.rotation.y = -ang + Math.PI / 2;
      seg.castShadow = true; seg.receiveShadow = true;
      g.add(seg);
      colliders.push({ x: mx, z: mz, hw: len / segs / 2 + 0.3, hd: T / 2, ry: -ang + Math.PI / 2 });
      // crenellations
      if (i % 2 === 0) {
        const c = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.5, T + 0.5), MAT.stone);
        c.position.set(mx, y + H - 0.4, mz); c.rotation.y = -ang + Math.PI / 2; c.castShadow = true;
        g.add(c);
      }
    }
  }
  // four sides with gate gaps
  const N = CITY.gateNorth, S = CITY.gateSouth, E = CITY.gateEast, W = CITY.gateWest;
  wallRun(CITY.x0, CITY.z1, CITY.x1, CITY.z1, [{ x: N.x, z: N.z, r: 9 }]);
  wallRun(CITY.x0, CITY.z0, CITY.x1, CITY.z0, [{ x: S.x, z: S.z, r: 8 }]);
  wallRun(CITY.x1, CITY.z0, CITY.x1, CITY.z1, [{ x: E.x, z: E.z, r: 8 }]);
  wallRun(CITY.x0, CITY.z0, CITY.x0, CITY.z1, [{ x: W.x, z: W.z, r: 8 }]);

  // corner towers + gatehouses
  const corners = [[CITY.x0, CITY.z0], [CITY.x0, CITY.z1], [CITY.x1, CITY.z0], [CITY.x1, CITY.z1]];
  for (const [x, z] of corners) {
    const y = gh(x, z);
    const t = cyl(6.4, 7.2, H + 5, MAT.stone, x, y + (H + 5) / 2 - 1.2, z, 8);
    g.add(t);
    const cap = cyl(7.4, 7.4, 0.9, MAT.stoneDark, x, y + H + 4.0, z, 8); g.add(cap);
    colliders.push({ x, z, hw: 6.6, hd: 6.6, ry: 0 });
  }

  function gatehouse(gx, gz, ang, label, fiction = false) {
    const y = gh(gx, gz);
    const grp = new THREE.Group();
    grp.position.set(gx, y, gz); grp.rotation.y = ang;
    // two towers flanking a 7 m opening
    for (const s of [-1, 1]) {
      const t = cyl(3.6, 4.2, H + 3.5, MAT.stone, s * 6.4, (H + 3.5) / 2 - 1, 0, 8);
      grp.add(t);
      colliders.push({ x: gx + Math.cos(ang) * (s * 6.4), z: gz - Math.sin(ang) * (s * 6.4), hw: 3.8, hd: 3.8, ry: ang });
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(9.6, 2.4, T + 1.2), MAT.stoneDark);
    lintel.position.set(0, 8.2, 0); lintel.castShadow = true; grp.add(lintel);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.55, 6, 16, Math.PI), MAT.stone);
    arch.position.set(0, 7.1, 0); arch.rotation.z = 0; arc_hold(arch);
    grp.add(arch);
    scene.add(grp);
    landmarks.push({ id: label, x: gx, z: gz, kind: 'gate', fiction });

    // torch posts either side (lit at night by the lantern system)
    for (const s of [-1, 1]) addLantern(gx + Math.cos(ang) * s * 4.3, y + 3.1, gz - Math.sin(ang) * s * 4.3, 0.55);
    // the gate's physical note: a wooden door left ajar
    const door = box(0.35, 5.4, 3.2, MAT.wood, gx + Math.cos(ang) * 2.6, y + 2.2, gz - Math.sin(ang) * 2.6, ang + 0.5, false);
    scene.add(door);
  }
  function arc_hold(_a) { /* keeps the arch mesh from being culled oddly */ }

  gatehouse(N.x, N.z, Math.PI / 2, 'Bāb al-ʿAmūd');
  gatehouse(S.x, S.z, Math.PI / 2, 'Bāb al-Maghāriba');
  gatehouse(E.x, E.z, 0, 'Bāb al-Asbāṭ');
  gatehouse(W.x, W.z, 0, 'Bāb al-Khalīl');

  // a minaret and a bell tower — exterior silhouettes only (doc 07 §7)
  const cy = gh(CITY.x0 + 96, CITY.z0 + 96);
  g.add(cyl(1.9, 2.6, 26, MAT.plaster, CITY.x0 + 96, cy + 13, CITY.z0 + 96, 10));
  g.add(cyl(0.7, 1.9, 7, MAT.plaster, CITY.x0 + 96, cy + 28, CITY.z0 + 96, 10));
  const bt = gh(CITY.x0 + 40, CITY.z0 + 150);
  g.add(box(7, 22, 7, MAT.plaster, CITY.x0 + 40, bt + 11, CITY.z0 + 150, 0.3, true));
  g.add(cyl(0.2, 4.2, 6, MAT.stoneDark, CITY.x0 + 40, bt + 24.5, CITY.z0 + 150, 4));

  scene.add(g);
}

// ------------------------------------------------------------------ buildings
function buildCity(scene) {
  const g = new THREE.Group(); g.name = 'jerusalem';
  const gh = (x, z) => groundHeight(x, z);

  // --- street plan: two main roads crossing at the plaza, plus lanes
  const roads = [
    { x0: 0, z0: CITY.z0 + 4, x1: 0, z1: CITY.z1 - 4, w: 11 },        // north–south
    { x0: CITY.x0 + 4, z0: 0, x1: CITY.x1 - 4, z1: 0, w: 9 },         // west–east
    { x0: CITY.x0 + 30, z0: CITY.z0 + 40, x1: CITY.x1 - 40, z1: CITY.z0 + 82, w: 6 },
    { x0: CITY.x0 + 60, z0: CITY.z1 - 90, x1: CITY.x1 - 30, z1: CITY.z1 - 44, w: 6 },
  ];
  const onRoad = (x, z, pad = 0) => roads.some((r) => {
    // distance to segment
    const dx = r.x1 - r.x0, dz = r.z1 - r.z0;
    const t = clamp(((x - r.x0) * dx + (z - r.z0) * dz) / (dx * dx + dz * dz), 0, 1);
    const px = r.x0 + dx * t, pz = r.z0 + dz * t;
    return Math.hypot(x - px, z - pz) < r.w / 2 + pad;
  });

  // paved streets as thin plates
  for (const r of roads) {
    const len = Math.hypot(r.x1 - r.x0, r.z1 - r.z0);
    const ang = Math.atan2(r.z1 - r.z0, r.x1 - r.x0);
    const plates = Math.ceil(len / 26);
    for (let i = 0; i < plates; i++) {
      const t = (i + 0.5) / plates;
      const px = lerp(r.x0, r.x1, t), pz = lerp(r.z0, r.z1, t);
      const p = new THREE.Mesh(new THREE.BoxGeometry(len / plates + 0.6, 0.16, r.w), MAT.stoneDark);
      p.position.set(px, gh(px, pz) + 0.09, pz); p.rotation.y = -ang + Math.PI / 2;
      p.receiveShadow = true; g.add(p);
    }
  }

  // --- the plaza (market) at the crossing
  const pz0 = 96, pz1 = 134;
  const plaza = new THREE.Mesh(new THREE.BoxGeometry(34, 0.2, pz1 - pz0), MAT.stoneDark);
  plaza.position.set(0, gh(0, 112) + 0.1, 112); plaza.receiveShadow = true; g.add(plaza);
  landmarks.push({ id: 'Sūq al-Qaṭṭānīn ✦', x: 0, z: 112, kind: 'market', fiction: true });

  // --- courtyard houses in a grid, avoiding roads
  const houses = [];
  for (let gx = CITY.x0 + 14; gx < CITY.x1 - 14; gx += 21) {
    for (let gz = CITY.z0 + 14; gz < CITY.z1 - 14; gz += 21) {
      const x = gx + rand(-2.5, 2.5), z = gz + rand(-2.5, 2.5);
      if (onRoad(x, z, 8)) continue;
      if (Math.hypot(x, z - 112) < 26) continue;            // keep the plaza clear
      if (Math.hypot(x - CITY.x1 + 40, z - CITY.z0 + 30) < 22) continue;
      const w = rand(7.5, 12), d = rand(7.5, 12), h = rand(4.2, 8.4);
      const wealth = fbm(x * 0.01, z * 0.01, 2);
      const y = gh(x, z);
      const wallMat = wealth > 0.55 ? MAT.plaster : MAT.stoneDark;
      const b = box(w, h, d, wallMat, x, y + h / 2, z, rand(-0.06, 0.06), true, 0.1);
      g.add(b);
      // flat roof + parapet
      const roof = box(w + 0.8, 0.5, d + 0.8, MAT.roof, x, y + h + 0.2, z, b.rotation.y, false);
      g.add(roof);
      if (Math.random() < 0.45) {
        const par = box(w * 0.9, 0.9, 0.5, MAT.stone, x, y + h + 0.9, z + d / 2, b.rotation.y, false); g.add(par);
      }
      houses.push({ x, z, w, d, h });
      // a small courtyard wall
      if (Math.random() < 0.5) {
        const cx = x + w / 2 + 3.5;
        g.add(box(0.55, 2.3, d * 0.8, MAT.stoneDark, cx, y + 1.15, z, 0, true));
      }
    }
  }

  // --- market stalls on the plaza
  for (let i = 0; i < 9; i++) {
    const x = rand(-14, 14), z = rand(pz0 + 4, pz1 - 4);
    const y = gh(x, z);
    const stall = new THREE.Group(); stall.position.set(x, y, z); stall.rotation.y = rand(-0.3, 0.3);
    for (const s of [-1, 1]) {
      stall.add(box(0.18, 2.4, 0.18, MAT.wood, s * 1.7, 1.2, 1.4));
      stall.add(box(0.18, 2.4, 0.18, MAT.wood, s * 1.7, 1.2, -1.4));
    }
    stall.add(box(3.8, 0.16, 3.0, MAT.wood, 0, 2.4, 0));
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 3.6), pick([MAT.clothA, MAT.clothB, MAT.clothC]));
    cloth.rotation.x = -Math.PI / 2 + 0.18; cloth.position.set(0, 2.62, 0);
    stall.add(cloth);
    stall.add(box(3.4, 0.9, 1.4, MAT.wood, 0, 0.45, 0.4, 0, true));
    // goods
    for (let k = 0; k < 4; k++) {
      const sack = new THREE.Mesh(new THREE.SphereGeometry(rand(0.24, 0.36), 6, 4), MAT.mud);
      sack.position.set(rand(-1.4, 1.4), 1.05, rand(-0.6, 0.8));
      stall.add(sack);
    }
    g.add(stall);
    anchors.market.push({ x, z });
  }

  // --- the well (public well, an interaction point)
  const wx = 8, wz = 104, wy = gh(wx, wz);
  const well = new THREE.Group(); well.position.set(wx, wy, wz);
  well.add(cyl(1.5, 1.7, 1.5, MAT.stoneDark, 0, 0.75, 0, 12));
  const wellWater = new THREE.Mesh(new THREE.CircleGeometry(1.35, 14).rotateX(-Math.PI / 2), MAT.water);
  wellWater.position.y = 1.35;
  well.add(wellWater);
  for (const s of [-1, 1]) well.add(box(0.16, 2.4, 0.16, MAT.wood, s * 1.3, 1.9, 0));
  well.add(box(2.9, 0.14, 0.14, MAT.wood, 0, 3.0, 0));
  g.add(well);
  anchors.well = { x: wx, z: wz };
  colliders.push({ x: wx, z: wz, hw: 1.7, hd: 1.7, ry: 0 });
  landmarks.push({ id: 'Public well ✦', x: wx, z: wz, kind: 'well', fiction: true });

  // --- clinic, home, hospice, workshop, stable (named interiors as façades + doors)
  const spots = [
    { key: 'clinic',   x: -26, z: 58,  w: 11, d: 9,  h: 6.2, label: 'Abū Sulaymān\u2019s clinic ✦' },
    { key: 'home',     x: -34, z: 132, w: 9,  d: 8,  h: 5.4, label: 'Karim\u2019s house ✦' },
    { key: 'hospice',  x: 116, z: 214, w: 16, d: 11, h: 6.8, label: 'Leper hospice ✦', outside: true },
    { key: 'workshop', x: 62,  z: 40,  w: 12, d: 10, h: 5.8, label: 'Mason\u2019s workshop ✦' },
    { key: 'stable',   x: -70, z: 150, w: 13, d: 9,  h: 5.2, label: 'Stables ✦' },
  ];
  for (const s of spots) {
    const y = gh(s.x, s.z);
    g.add(box(s.w, s.h, s.d, MAT.plaster, s.x, y + s.h / 2, s.z, 0, true));
    g.add(box(s.w + 0.7, 0.45, s.d + 0.7, MAT.roof, s.x, y + s.h + 0.15, s.z));
    // door frame (interaction anchor sits just outside)
    const doorX = s.x + s.w / 2 + 0.4;
    g.add(box(0.28, 2.6, 1.7, MAT.wood, doorX, y + 1.3, s.z, 0));
    // lintel + sign of use
    g.add(box(0.4, 0.35, 2.4, MAT.stoneDark, doorX, y + 2.85, s.z));
    anchors[s.key] = { x: doorX + 1.5, z: s.z, facade: { x: s.x, z: s.z, w: s.w, h: s.h, d: s.d } };
    landmarks.push({ id: s.label, x: s.x, z: s.z, kind: s.key, fiction: true });
    if (s.outside) {
      // small garden
      for (let i = 0; i < 5; i++) g.add(palm(s.x + rand(-12, 12), s.z + rand(-9, 9)));
    }
    if (s.key === 'clinic') addLantern(doorX + 0.6, y + 2.9, s.z, 0.5);
    if (s.key === 'home') addLantern(doorX + 0.6, y + 2.9, s.z, 0.45);
  }

  // --- cistern / tunnel mouth (M3's entrance) near the east side
  const cx = 96, cz = -120, cy2 = gh(cx, cz);
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.5, 6, 14), MAT.stoneDark);
  mouth.position.set(cx, cy2 + 1.9, cz); g.add(mouth);
  g.add(box(5.2, 0.5, 5.2, MAT.stoneDark, cx, cy2 + 0.22, cz));
  anchors.cistern = { x: cx, z: cz };
  landmarks.push({ id: 'The Old Pool cistern ✦', x: cx, z: cz, kind: 'cistern', fiction: true });

  // --- city trees & clutter
  for (let i = 0; i < 26; i++) {
    const x = rand(CITY.x0 + 8, CITY.x1 - 8), z = rand(CITY.z0 + 8, CITY.z1 - 8);
    if (onRoad(x, z, 6)) continue;
    g.add(palm(x, z, rand(0.8, 1.25)));
  }
  // market clutter: pots and crates line the lanes, the plaza and the doorways
  let placed = 0;
  for (let i = 0; i < 900 && placed < 90; i++) {
    const x = rand(CITY.x0 + 6, CITY.x1 - 6), z = rand(CITY.z0 + 6, CITY.z1 - 6);
    const nearRoad = onRoad(x, z, 3);
    const nearPlaza = Math.hypot(x, z - 112) < 24;
    const nearDoor = Math.abs(Math.abs(x) - 0) < 8 && z > 60;
    if (!nearRoad && !nearPlaza && !nearDoor) continue;
    if (Math.abs(x - anchors.well.x) < 3 && Math.abs(z - anchors.well.z) < 3) continue;
    if (Math.random() < 0.5) addPot(x + rand(-2, 2), z + rand(-2, 2));
    else addCrate(x + rand(-2, 2), z + rand(-2, 2));
    placed++;
  }
  // a few in the workshop yard and by the hospice, where work happens
  for (let i = 0; i < 10; i++) addPot(rand(46, 76), rand(24, 56));
  for (let i = 0; i < 8; i++) addCrate(rand(96, 132), rand(196, 230));

  scene.add(g);
}

function palm(x, z, s = 1) {
  const grp = new THREE.Group();
  const y = groundHeight(x, z);
  grp.position.set(x, y, z);
  const trunkH = rand(4.5, 7) * s;
  const trunk = cyl(0.16 * s, 0.28 * s, trunkH, MAT.trunk, 0, trunkH / 2, 0, 6);
  grp.add(trunk);
  const n = randi(6, 9);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rand(-0.2, 0.2);
    const frond = new THREE.Mesh(new THREE.PlaneGeometry(3.4 * s, 0.75 * s, 4, 1), MAT.palmLeaf);
    frond.position.set(Math.cos(a) * 1.5 * s, trunkH - 0.2, Math.sin(a) * 1.5 * s);
    frond.rotation.set(-Math.PI / 2 + rand(-0.35, -0.05), -a, 0);
    grp.add(frond);
  }
  // date cluster
  grp.add(new THREE.Mesh(new THREE.SphereGeometry(0.3 * s, 6, 5), MAT.terracotta));
  grp.children[grp.children.length - 1].position.set(0.3, trunkH - 0.7, 0.2);
  colliders.push({ x, z, hw: 0.35, hd: 0.35, ry: 0 });
  return grp;
}

// --- breakable/movable props
export function addCrate(x, z, ry = rand(0, TAU)) {
  const y = groundHeight(x, z);
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.7, 0.75), MAT.wood);
  m.position.set(x, y + 0.36, z); m.rotation.y = ry;
  m.castShadow = true; m.receiveShadow = true;
  props.push({ mesh: m, kind: 'crate', hp: 30, mass: 22, x, z, r: 0.5, alive: true, loot: Math.random() < 0.35 ? 'dates' : null });
  return m;
}
export function addPot(x, z) {
  const y = groundHeight(x, z);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.55, 9), MAT.terracotta);
  m.position.set(x, y + 0.28, z);
  m.castShadow = true; m.receiveShadow = true;
  props.push({ mesh: m, kind: 'pot', hp: 8, mass: 6, x, z, r: 0.35, alive: true, loot: Math.random() < 0.25 ? 'water' : null });
  return m;
}
export function addLantern(x, y, z, intensity = 0.5) {
  const light = new THREE.PointLight(0xffb066, 0, 14, 1.8);
  light.position.set(x, y, z);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 5), MAT.flame);
  bulb.position.copy(light.position);
  const l = { light, bulb, intensity, lit: 0 };
  lanterns.push(l);
  return l;
}

// ------------------------------------------------------------------ wilderness
function buildWilderness(scene) {
  const g = new THREE.Group(); g.name = 'wilderness';
  const gh = (x, z) => groundHeight(x, z);

  // --- desert: dunes are terrain; add rock outcrops, dry shrubs, a caravanserai, ruins
  for (let i = 0; i < 150; i++) {
    const x = rand(230, 690), z = rand(-680, 680);
    if (regionAt(x, z) !== 1) continue;
    const s = rand(0.6, 3.4);
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), MAT.rock);
    r.position.set(x, gh(x, z) + s * 0.35, z);
    r.rotation.set(rand(0, TAU), rand(0, TAU), rand(0, TAU));
    r.castShadow = true; r.receiveShadow = true;
    g.add(r);
    if (s > 2.2) colliders.push({ x, z, hw: s * 0.7, hd: s * 0.7, ry: 0 });
  }
  for (let i = 0; i < 90; i++) {
    const x = rand(200, 690), z = rand(-680, 680);
    if (regionAt(x, z) !== 1) continue;
    const sh = new THREE.Mesh(new THREE.ConeGeometry(rand(0.4, 1.1), rand(0.5, 1.3), 5), MAT.palmLeaf);
    sh.position.set(x, gh(x, z) + 0.3, z); sh.rotation.y = rand(0, TAU); g.add(sh);
  }

  // caravanserai (Rāshid's) — a square fort with a courtyard, east of the city
  const cx = 300, cz = 60, cy = gh(cx, cz);
  const cs = new THREE.Group(); cs.position.set(cx, cy, cz);
  const S = 34;
  // four walls with openings
  const walls = [
    { x: 0, z: S / 2, w: S, d: 2.4, gap: 7 },
    { x: 0, z: -S / 2, w: S, d: 2.4, gap: 0 },
    { x: S / 2, z: 0, w: 2.4, d: S, gap: 0 },
    { x: -S / 2, z: 0, w: 2.4, d: S, gap: 0 },
  ];
  for (const w of walls) {
    if (w.gap) {
      cs.add(box((w.w - w.gap) / 2, 6, w.d, MAT.stoneDark, -(w.w + w.gap) / 4, 3, w.z, 0, true));
      cs.add(box((w.w - w.gap) / 2, 6, w.d, MAT.stoneDark, (w.w + w.gap) / 4, 3, w.z, 0, true));
    } else cs.add(box(w.w, 6, w.d, MAT.stoneDark, w.x, 3, w.z, 0, true));
  }
  for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]])
    cs.add(cyl(2.4, 2.8, 9, MAT.stone, sx * S / 2, 4.5, sz * S / 2, 8));
  // inner arcade rooms
  for (let i = -1; i <= 1; i++) cs.add(box(7, 3.4, 4, MAT.plaster, i * 9, 1.7, -S / 2 + 5, 0, true));
  // well in the courtyard
  cs.add(cyl(1.2, 1.4, 1.2, MAT.stoneDark, 6, 0.6, 4, 10));
  const csWater = new THREE.Mesh(new THREE.CircleGeometry(1.05, 12).rotateX(-Math.PI / 2), MAT.water);
  csWater.position.y = 1.1;
  cs.add(csWater);
  scene.add(cs);
  anchors.caravanserai = { x: cx + 20, z: cz };
  landmarks.push({ id: 'Caravanserai of Rāshid ✦', x: cx, z: cz, kind: 'caravanserai', fiction: true });
  for (let i = 0; i < 4; i++) { const c = addCrate(cx + rand(-12, 12), cz + rand(-12, 12)); scene.add(c); }
  addLantern(cx, cy + 4, cz, 0.7);

  // ancient ruin (T2 candidate content, art-directed as dry stone)
  buildRuin(scene, 420, -320, 1.0);
  buildRuin(scene, 210, -430, 0.7);
  landmarks.push({ id: 'Rock-cut cistern ruin ✦', x: 420, z: -320, kind: 'ruin', fiction: true });

  // --- mountain frontier: watchtower + a pass marker
  const tx = 470, tz = 470, ty = gh(tx, tz);
  const tower = new THREE.Group(); tower.position.set(tx, ty, tz);
  tower.add(cyl(4.6, 5.4, 13, MAT.stoneDark, 0, 6.5, 0, 10));
  tower.add(cyl(5.6, 5.6, 1.1, MAT.stone, 0, 13.4, 0, 10));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    tower.add(box(1.1, 1.3, 1.1, MAT.stone, Math.cos(a) * 4.8, 14.2, Math.sin(a) * 4.8));
  }
  tower.add(box(1.3, 3.2, 1.3, MAT.wood, 0, 1.6, 5.4));
  scene.add(tower);
  colliders.push({ x: tx, z: tz, hw: 5.2, hd: 5.2, ry: 0 });
  landmarks.push({ id: 'Burj al-Nisr ✦', x: tx, z: tz, kind: 'tower', fiction: true });
  anchors.tower = { x: tx + 7, z: tz };
  addLantern(tx, ty + 13.5, tz, 0.9);

  // mountain rocks
  for (let i = 0; i < 130; i++) {
    const x = rand(-520, 690), z = rand(240, 690);
    if (regionAt(x, z) !== 2) continue;
    const s = rand(1.2, 5.5);
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), MAT.rock);
    r.position.set(x, gh(x, z) + s * 0.3, z);
    r.rotation.set(rand(0, TAU), rand(0, TAU), rand(0, TAU));
    r.castShadow = true; r.receiveShadow = true; g.add(r);
    if (s > 2.5) colliders.push({ x, z, hw: s * 0.7, hd: s * 0.7, ry: 0 });
  }

  // --- coastal road: orchards and a small port marker (west)
  for (let i = 0; i < 70; i++) {
    const x = rand(-680, -360), z = rand(-500, 500);
    if (regionAt(x, z) !== 3) continue;
    if (Math.random() < 0.55) {
      const ol = new THREE.Group(); const y = gh(x, z); ol.position.set(x, y, z);
      ol.add(cyl(0.14, 0.22, 2.2, MAT.trunk, 0, 1.1, 0, 5));
      const cn = new THREE.Mesh(new THREE.IcosahedronGeometry(rand(1.1, 1.7), 0), new THREE.MeshStandardMaterial({ color: 0x6d7748, roughness: 0.95, flatShading: true }));
      cn.position.y = 2.6; ol.add(cn); g.add(ol);
    } else {
      const r = new THREE.Mesh(new THREE.DodecahedronGeometry(rand(0.7, 1.8), 0), MAT.rock);
      r.position.set(x, gh(x, z) + 0.4, z); g.add(r);
    }
  }
  // a village in the hinterland (Bayt Samīn)
  buildVillage(scene, 210, 210);
  landmarks.push({ id: 'Bayt Samīn ✦', x: 210, z: 210, kind: 'village', fiction: true });
  anchors.village = { x: 210, z: 210 };

  // desert wells along the caravan road
  for (const [wx, wz] of [[250, -80], [430, 140], [520, -430]]) {
    const y = gh(wx, wz);
    const w = new THREE.Group(); w.position.set(wx, y, wz);
    w.add(cyl(1.3, 1.5, 1.1, MAT.stoneDark, 0, 0.55, 0, 10));
    const wat = new THREE.Mesh(new THREE.CircleGeometry(1.1, 12).rotateX(-Math.PI / 2), MAT.water);
    wat.position.y = 0.95; w.add(wat);
    for (const s of [-1, 1]) w.add(box(0.14, 2.1, 0.14, MAT.wood, s * 1.2, 1.6, 0));
    w.add(box(2.6, 0.12, 0.12, MAT.wood, 0, 2.6, 0));
    scene.add(w);
    colliders.push({ x: wx, z: wz, hw: 1.5, hd: 1.5, ry: 0 });
    landmarks.push({ id: 'Desert well ✦', x: wx, z: wz, kind: 'well', fiction: true });
  }

  scene.add(g);
}

function buildRuin(scene, x, z, scale = 1) {
  const y = groundHeight(x, z);
  const grp = new THREE.Group(); grp.position.set(x, y, z);
  // broken walls
  for (let i = 0; i < 7; i++) {
    const w = rand(3, 7) * scale, h = rand(1.2, 4.2) * scale, d = rand(0.7, 1.3) * scale;
    const a = rand(0, TAU), r = rand(0, 9) * scale;
    const m = box(w, h, d, Math.random() < 0.5 ? MAT.stoneDark : MAT.stone, Math.cos(a) * r, h / 2, Math.sin(a) * r, a, false);
    m.rotation.z = rand(-0.12, 0.12);
    grp.add(m);
  }
  // fallen column drums
  for (let i = 0; i < 5; i++) {
    const dr = cyl(0.55 * scale, 0.55 * scale, 1.5 * scale, MAT.stone, rand(-8, 8) * scale, 0.55 * scale, rand(-8, 8) * scale, 10);
    dr.rotation.z = Math.PI / 2; dr.rotation.y = rand(0, TAU);
    grp.add(dr);
  }
  // an arch
  const arch = new THREE.Mesh(new THREE.TorusGeometry(2.2 * scale, 0.42 * scale, 5, 12, Math.PI), MAT.stoneDark);
  arch.position.set(3 * scale, 2.2 * scale, -4 * scale); grp.add(arch);
  for (const s of [-1, 1]) grp.add(box(0.84 * scale, 2.2 * scale, 0.84 * scale, MAT.stoneDark, 3 * scale + s * 2.2 * scale, 1.1 * scale, -4 * scale));
  scene.add(grp);
  addPot(x + 2, z + 3); addPot(x - 3, z + 1);
}

function buildVillage(scene, x, z) {
  const gh = (a, b) => groundHeight(a, b);
  for (let i = 0; i < 9; i++) {
    const vx = x + rand(-38, 38), vz = z + rand(-32, 32);
    const y = gh(vx, vz);
    const w = rand(6, 9), d = rand(6, 9), h = rand(3.2, 5);
    const b = box(w, h, d, Math.random() < 0.6 ? MAT.mud : MAT.stoneDark, vx, y + h / 2, vz, rand(-0.1, 0.1), true);
    scene.add(b);
    scene.add(box(w + 0.6, 0.4, d + 0.6, MAT.roof, vx, y + h + 0.2, vz, b.rotation.y));
    if (Math.random() < 0.5) scene.add(palm(vx + rand(-10, 10), vz + rand(-10, 10), 0.9));
  }
  // threshing floor + well
  const y = gh(x, z);
  const th = new THREE.Mesh(new THREE.CircleGeometry(6, 18).rotateX(-Math.PI / 2), MAT.stoneDark);
  th.position.set(x + 14, y + 0.06, z - 12); scene.add(th);
  const w = new THREE.Group(); w.position.set(x - 12, y, z + 8);
  w.add(cyl(1.1, 1.3, 1.0, MAT.stoneDark, 0, 0.5, 0, 10));
  scene.add(w);
  // terrace walls
  for (let i = 0; i < 6; i++) {
    const tx = x + rand(-52, 52), tz = z + rand(-46, 46);
    scene.add(box(rand(8, 18), 0.9, 0.6, MAT.stoneDark, tx, gh(tx, tz) + 0.45, tz, rand(-0.3, 0.3), true));
  }
}

// ------------------------------------------------------------------ sky & light
export function buildSky(scene) {
  const sky = new THREE.Group();
  const sun = new THREE.DirectionalLight(0xfff0d0, 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const d = 130;
  sun.shadow.camera.left = -d; sun.shadow.camera.right = d;
  sun.shadow.camera.top = d; sun.shadow.camera.bottom = -d;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 600;
  sun.shadow.bias = -0.0008;
  scene.add(sun); scene.add(sun.target);

  const moon = new THREE.DirectionalLight(0x9fb4d8, 0);
  scene.add(moon);

  const hemi = new THREE.HemisphereLight(0xbcd0e8, 0xc9a97a, 0.55);
  scene.add(hemi);

  // stars
  const starGeo = new THREE.BufferGeometry();
  const N = 900, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const th = Math.random() * TAU, ph = Math.acos(rand(-0.15, 1));
    const r = 900;
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = r * Math.cos(ph) + 40;
    pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xdfe6f2, size: 2.4, sizeAttenuation: false, transparent: true, opacity: 0 }));
  scene.add(stars);

  return { sky, sun, moon, hemi, stars };
}

// ------------------------------------------------------------------ main build
export function buildWorld(scene) {
  mats();
  const terrain = buildTerrain(scene);
  buildWalls(scene);
  buildCity(scene);
  buildWilderness(scene);
  const lights = buildSky(scene);
  return { terrain, lights, colliders, props, lanterns, landmarks, anchors };
}

// ------------------------------------------------------------------ collision
// returns corrected position; resolves against cylinders/boxes in XZ
export function resolveCollision(x, z, radius = 0.42) {
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (c.hw !== undefined) {
      // rotated box: transform point into box space
      const dx = x - c.x, dz = z - c.z;
      const cos = Math.cos(-c.ry), sin = Math.sin(-c.ry);
      let lx = dx * cos - dz * sin;
      let lz = dx * sin + dz * cos;
      const ex = c.hw + radius, ez = c.hd + radius;
      if (Math.abs(lx) < ex && Math.abs(lz) < ez) {
        // push out along the smaller penetration axis
        const px = ex - Math.abs(lx), pz = ez - Math.abs(lz);
        if (px < pz) lx = Math.sign(lx || 1) * ex; else lz = Math.sign(lz || 1) * ez;
        const c2 = Math.cos(c.ry), s2 = Math.sin(c.ry);
        x = c.x + (lx * c2 - lz * s2);
        z = c.z + (lx * s2 + lz * c2);
      }
    }
  }
  return { x, z };
}
