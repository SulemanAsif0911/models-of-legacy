// atmosphere.js — the 24-hour lighting spine (doc 11) and the six dust layers (doc 12).
// Everything is driven by the single TOD value; nothing is a preset swap.
import * as THREE from '../vendor/three.module.js';
import { TOD, Weather, clamp, lerp, rand, TAU, groundHeight, bus, State } from './core.js';
import { lanterns } from './world.js';

const KEYS = [
  // hour, sun elevation deg, sun colour, sun intensity, ambient sky, ambient ground, fog colour, fog density
  [0.0,  -38, 0x2a3550, 0.00, 0x111c30, 0x0d1018, 0x0b1220, 0.0022],
  [4.5,  -14, 0x3a4258, 0.00, 0x2a3550, 0x1a1c20, 0x1d2432, 0.0024],
  [5.4,   -4, 0x8a6a52, 0.12, 0x5c6478, 0x3a3228, 0x6b5f52, 0.0028],
  [6.2,    4, 0xffb877, 1.10, 0x8fa6c4, 0x7a6248, 0xc09a72, 0.0022],
  [8.0,   26, 0xffe0b0, 2.30, 0xa8c2dc, 0xa08a6a, 0xcbb896, 0.0014],
  [12.0,  78, 0xfff6e2, 3.40, 0xbcd4e8, 0xc4ae8a, 0xd6c4a4, 0.0009],
  [15.0,  48, 0xfff0cc, 2.70, 0xb4cade, 0xbea582, 0xd2bd98, 0.0011],
  [17.5,  14, 0xffc07a, 1.70, 0x9fb0c8, 0x9a7f5c, 0xc8a274, 0.0016],
  [18.6,   1, 0xff8a4a, 0.85, 0x7a7f96, 0x6a4b34, 0xa3703f, 0.0022],
  [19.4,  -8, 0x6a5a6a, 0.00, 0x3f4a66, 0x2c2620, 0x40466a, 0.0026],
  [21.0, -26, 0x2a3550, 0.00, 0x1c2740, 0x141620, 0x141c30, 0.0022],
  [24.0, -38, 0x2a3550, 0.00, 0x111c30, 0x0d1018, 0x0b1220, 0.0022],
];

function lerpColor(a, b, t) { return new THREE.Color(a).lerp(new THREE.Color(b), t); }

export class Atmosphere {
  constructor(scene, lights) {
    this.lights = lights;
    this.scene = scene;
    this.fog = new THREE.FogExp2(0xcbb896, 0.0012);
    scene.fog = this.fog;
    // sky dome (gradient shader — cheap, and responds to the same keys)
    const skyGeo = new THREE.SphereGeometry(1500, 24, 16);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: {
        top: { value: new THREE.Color(0x3d6fa8) }, bottom: { value: new THREE.Color(0xe6d3ae) },
        horizon: { value: new THREE.Color(0xffd9a0) }, sunDir: { value: new THREE.Vector3(0, 1, 0) },
        sunColor: { value: new THREE.Color(0xffffff) }, dust: { value: 0 },
      },
      vertexShader: `varying vec3 vW; void main(){ vW = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 top, bottom, horizon, sunColor; uniform vec3 sunDir; uniform float dust;
        varying vec3 vW;
        void main(){
          float h = clamp(vW.y*1.15+0.05, 0.0, 1.0);
          vec3 c = mix(bottom, top, pow(h, 0.75));
          float glow = pow(max(dot(normalize(vW), normalize(sunDir)), 0.0), 6.0);
          c += horizon * glow * 0.55;
          c += sunColor * pow(max(dot(normalize(vW), normalize(sunDir)),0.0), 300.0) * 2.2;
          c = mix(c, vec3(0.72,0.62,0.48), dust*0.55);
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.sky = new THREE.Mesh(skyGeo, this.skyMat);
    scene.add(this.sky);

    // ---- six dust layers (doc 12). Layer 1,2,5,6 as points; 3,4 are burst pools.
    this.dustUniforms = { wind: { value: new THREE.Vector2(1, 0) }, windSpeed: { value: 0 }, time: { value: 0 }, light: { value: 1 } };
    const dustMat = (size, opacity, color = 0xd8c39c) => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.NormalBlending,
      uniforms: {
        ...this.dustUniforms,
        size: { value: size }, opacity: { value: opacity }, color: { value: new THREE.Color(color) },
      },
      vertexShader: `
        attribute vec3 seed; uniform float size; uniform vec2 wind; uniform float windSpeed;
        uniform float time; varying float vA;
        void main(){
          vec3 p = position;
          p.xz += wind * windSpeed * time * (0.4 + seed.x*0.7);
          p.y += sin(time*0.7 + seed.y*6.28) * 0.7;
          vec4 mv = modelViewMatrix * vec4(p,1.0);
          gl_PointSize = size * (260.0 / -mv.z) * (0.6 + seed.z*0.8);
          vA = 1.0;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform float opacity; uniform vec3 color; uniform float light; varying float vA;
        void main(){
          vec2 d = gl_PointCoord - 0.5;
          float a = smoothstep(0.5, 0.06, length(d));
          if(a < 0.01) discard;
          gl_FragColor = vec4(color * (0.55 + light*0.7), a * opacity * vA);
        }`,
    });

    // Layer 1 — fine atmospheric particles (camera-attached cloud)
    this.layer1 = this.makeCloud(1600, dustMat(1.9, 0.10), 70, 26, true);
    // Layer 2 — ground-level drifting dust
    this.layer2 = this.makeCloud(700, dustMat(4.2, 0.16), 90, 4, false);
    // Layer 5 — large environmental dust banks (near ruins and wadis)
    this.layer5 = this.makeCloud(320, dustMat(20, 0.09, 0xd0b98f), 160, 9, false);
    // Layer 6 — sandstorm (only shown during a storm)
    this.layer6 = this.makeCloud(2600, dustMat(2.6, 0.5, 0xc9b48c), 46, 22, true);
    this.layer6.visible = false;

    // Layers 3 & 4 — burst pools for footsteps and hoof contacts
    this.burstPool = [];
    const burstGeo = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < 26; i++) {
      const m = new THREE.Mesh(burstGeo, new THREE.MeshBasicMaterial({ color: 0xd9c7a4, transparent: true, opacity: 0, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      scene.add(m);
      this.burstPool.push({ mesh: m, t: 0, size: 1 });
    }
    this.burstIdx = 0;

    // rain (coastal / scripted) — 2 layers, streaks only, no fluid sim
    const rainGeo = new THREE.BufferGeometry();
    const N = 1400, rp = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { rp[i*3] = rand(-40, 40); rp[i*3+1] = rand(0, 40); rp[i*3+2] = rand(-40, 40); }
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rp, 3));
    this.rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: 0xaebccc, size: 0.09, transparent: true, opacity: 0 }));
    this.rain.visible = false;
    scene.add(this.rain);

    this.lanternRamp = 0;
    this.lastKeyIdx = -1;
  }

  makeCloud(count, mat, radius, height, cameraRelative) {
    const geo = new THREE.BufferGeometry();
    const p = new Float32Array(count * 3), seed = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU, r = Math.pow(Math.random(), 0.6) * radius;
      p[i*3] = Math.cos(a) * r;
      p[i*3+1] = Math.random() * height;
      p[i*3+2] = Math.sin(a) * r;
      seed[i*3] = Math.random(); seed[i*3+1] = Math.random(); seed[i*3+2] = Math.random();
    }
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    geo.setAttribute('seed', new THREE.BufferAttribute(seed, 3));
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    if (cameraRelative) pts.userData.follow = true;
    this.scene.add(pts);
    return pts;
  }

  // sample the lighting keys with a smooth blend
  sampleKeys(h) {
    let i = 0;
    for (let k = 0; k < KEYS.length - 1; k++) if (h >= KEYS[k][0] && h < KEYS[k+1][0]) { i = k; break; }
    const a = KEYS[i], b = KEYS[i + 1];
    const t = clamp((h - a[0]) / (b[0] - a[0]), 0, 1);
    const s = t * t * (3 - 2 * t);
    return {
      elev: lerp(a[1], b[1], s),
      sunCol: lerpColor(a[2], b[2], s),
      sunInt: lerp(a[3], b[3], s),
      sky: lerpColor(a[4], b[4], s),
      ground: lerpColor(a[5], b[5], s),
      fog: lerpColor(a[6], b[6], s),
      fogD: lerp(a[7], b[7], s),
    };
  }

  update(dt, camera, player) {
    const h = TOD.hours;
    const K = this.sampleKeys(h);
    const L = this.lights;

    // --- sun direction from elevation + an east→west arc
    const elev = K.elev * Math.PI / 180;
    const azim = ((h - 6) / 12) * Math.PI;     // rises east, sets west
    const sd = new THREE.Vector3(Math.cos(elev) * Math.sin(azim), Math.sin(elev), Math.cos(elev) * Math.cos(azim) * -1).normalize();
    L.sun.position.copy(sd).multiplyScalar(120).add(player.root.position);
    L.sun.target.position.copy(player.root.position);
    L.sun.color.copy(K.sunCol);
    // storm dims the sun without changing its colour temperature (doc 12)
    const stormDim = lerp(1, 0.28, clamp(Weather.dust, 0, 1));
    L.sun.intensity = K.sunInt * stormDim;
    L.sun.castShadow = K.sunInt > 0.25;

    // --- moon (opposite), only meaningful at night
    const night = K.sunInt < 0.15;
    L.moon.position.set(-sd.x, Math.abs(sd.y) * 0.7 + 0.35, -sd.z).multiplyScalar(120).add(player.root.position);
    L.moon.intensity = night ? 0.34 : 0;
    L.moon.castShadow = false;

    // --- ambient
    L.hemi.color.copy(K.sky);
    L.hemi.groundColor.copy(K.ground);
    L.hemi.intensity = lerp(0.22, 0.72, clamp(K.sunInt / 2.6, 0, 1)) * lerp(1, 1.25, Weather.dust);

    // --- fog & sky
    this.fog.color.copy(K.fog);
    // sandstorm: fog density rises so visibility really does collapse
    const vis = Weather.visibility;
    const baseDensity = K.fogD;
    const stormDensity = vis < 600 ? 1 / Math.max(30, vis) * 0.9 : 0;
    this.fog.density = lerp(baseDensity, stormDensity, clamp(1 - vis / 3000, 0, 1));

    this.skyMat.uniforms.top.value.copy(K.sky);
    this.skyMat.uniforms.bottom.value.copy(K.fog);
    this.skyMat.uniforms.horizon.value.copy(K.fog).lerp(new THREE.Color(0xffd9a0), 0.35);
    this.skyMat.uniforms.sunDir.value.copy(sd);
    this.skyMat.uniforms.sunColor.value.copy(K.sunCol);
    this.skyMat.uniforms.dust.value = clamp(Weather.dust, 0, 1);
    this.sky.position.copy(camera.position);

    // --- stars
    const starOpacity = clamp(1 - K.sunInt * 1.4, 0, 1) * (1 - clamp(Weather.dust, 0, 1) * 0.9);
    L.stars.material.opacity = starOpacity * 0.9;
    L.stars.visible = starOpacity > 0.02;

    // --- lanterns (lit at dusk, staged ramp; doc 11 §4)
    const wantLit = (h > 18.4 || h < 5.6) ? 1 : 0;
    this.lanternRamp = lerp(this.lanternRamp, wantLit, dt * 0.45);
    for (let i = 0; i < lanterns.length; i++) {
      const l = lanterns[i];
      const wob = 0.86 + Math.sin(performance.now() * 0.004 + i * 1.7) * 0.09 + Math.sin(performance.now() * 0.013 + i) * 0.05;
      l.light.intensity = l.intensity * 9 * this.lanternRamp * wob;
      l.bulb.material.opacity = 0.25 + this.lanternRamp * 0.7;
      l.light.visible = this.lanternRamp > 0.02;
    }

    // --- dust layers
    const wv = Weather.windVec;
    this.dustUniforms.wind.value.copy(wv);
    this.dustUniforms.windSpeed.value = Weather.wind * 0.42;
    this.dustUniforms.time.value += dt;
    this.dustUniforms.light.value = clamp(K.sunInt / 2.5, 0.05, 1);

    const d = Weather.dust;
    this.layer1.visible = d > 0.03;
    this.layer1.material.uniforms.opacity.value = lerp(0.05, 0.2, d);
    this.layer2.visible = d > 0.12;
    this.layer2.material.uniforms.opacity.value = lerp(0.1, 0.3, d);
    this.layer5.visible = d > 0.2;
    this.layer5.material.uniforms.opacity.value = lerp(0.05, 0.16, d);
    this.layer6.visible = d > 0.72;
    this.layer6.material.uniforms.opacity.value = lerp(0.0, 0.5, clamp((d - 0.7) * 3, 0, 1));

    // follow the camera for the camera-relative layers
    for (const lyr of [this.layer1, this.layer2, this.layer5, this.layer6]) {
      if (lyr.userData.follow) lyr.position.set(camera.position.x, camera.position.y - 6, camera.position.z);
      else lyr.position.set(Math.round(camera.position.x / 40) * 40, Math.min(player.root.position.y, camera.position.y) - 2, Math.round(camera.position.z / 40) * 40);
    }

    // rain
    const rainOn = Weather.preset === 'rain';
    this.rain.visible = rainOn;
    if (rainOn) {
      this.rain.position.set(camera.position.x, camera.position.y - 8, camera.position.z);
      const rp = this.rain.geometry.attributes.position;
      for (let i = 0; i < rp.count; i++) {
        let y = rp.getY(i) - dt * 26;
        if (y < 0) y += 40;
        rp.setY(i, y);
      }
      rp.needsUpdate = true;
      this.rain.material.opacity = 0.55;
    }

    // update burst pool
    for (const b of this.burstPool) {
      if (b.t > 0) {
        b.t -= dt;
        const k = clamp(b.t / b.dur, 0, 1);
        b.mesh.material.opacity = k * b.alpha;
        b.mesh.scale.setScalar(b.size * (1.6 - k * 0.6));
        b.mesh.position.y = b.y + (1 - k) * 0.35;
        if (b.t <= 0) b.mesh.visible = false;
      }
    }
  }

  // bursts for footsteps / hooves (layers 3 and 4)
  burst(x, y, z, size, alpha, dur = 0.9) {
    const b = this.burstPool[this.burstIdx++ % this.burstPool.length];
    b.mesh.position.set(x, y + 0.05, z);
    b.mesh.visible = true;
    b.size = size; b.alpha = alpha; b.dur = dur; b.t = dur; b.y = y;
    b.mesh.material.opacity = alpha;
    b.mesh.scale.setScalar(size);
    b.mesh.rotation.z = rand(0, TAU);
  }
}
