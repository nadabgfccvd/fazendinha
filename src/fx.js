// Particles and ambient life: dirt, water, sparkles, hearts, smoke, rain,
// fireflies, butterflies and gulls.

import * as THREE from 'three';
import { groundHeight } from './terrain.js';
import { G, TAU, rand, clamp, pick, mulberry32 } from './utils.js';
import { reduceMotion } from './prefs.js';

const _d = new THREE.Object3D();
const _c = new THREE.Color();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

class Pool {
  constructor(scene, geo, mat, max) {
    this.max = max;
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.p = [];
    for (let i = 0; i < max; i++) {
      this.p.push({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 1, g: 0, drag: 0, rx: 0, ry: 0, rz: 0, spin: 0, floor: -99, grow: 0, sx: 1, sy: 1, sz: 1 });
      this.mesh.setMatrixAt(i, ZERO); this.mesh.setColorAt(i, _c.setHex(0xffffff));
    }
    this.cursor = 0; this.live = 0;
    scene.add(this.mesh);
  }
  spawn(o) {
    const i = this.cursor; this.cursor = (this.cursor + 1) % this.max;
    const p = this.p[i];
    p.on = true; p.x = o.x; p.y = o.y; p.z = o.z; p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0;
    p.life = p.max = o.life ?? 0.6; p.size = o.size ?? 0.1; p.g = o.g ?? 12; p.drag = o.drag ?? 0; p.spin = o.spin ?? 6;
    p.rx = Math.random() * 6; p.ry = Math.random() * 6; p.rz = Math.random() * 6; p.floor = o.floor ?? -99; p.grow = o.grow ?? 0;
    p.sx = o.sx ?? 1; p.sy = o.sy ?? 1; p.sz = o.sz ?? 1;
    this.mesh.setColorAt(i, _c.set(o.color ?? 0xffffff)); this.mesh.instanceColor.needsUpdate = true;
    return p;
  }
  update(dt) {
    let any = false;
    for (let i = 0; i < this.max; i++) {
      const p = this.p[i];
      if (!p.on) continue;
      any = true;
      p.life -= dt;
      if (p.life <= 0) { p.on = false; this.mesh.setMatrixAt(i, ZERO); continue; }
      p.vy -= p.g * dt;
      if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; p.vz *= k; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < p.floor) { p.y = p.floor; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; }
      p.rx += p.spin * dt; p.rz += p.spin * 0.7 * dt;
      const k = p.life / p.max;
      // pop in fast, shrink out; "grow" particles (smoke) swell first
      const s = p.size * (p.grow ? Math.min(1, (1 - k) * 4 + 0.3) * (1 + (1 - k) * p.grow) * Math.min(1, k * 3) : Math.min(1, k * 2.2));
      _d.position.set(p.x, p.y, p.z); _d.rotation.set(p.rx, p.ry, p.rz); _d.scale.set(s * p.sx, s * p.sy, s * p.sz); _d.updateMatrix();
      this.mesh.setMatrixAt(i, _d.matrix);
    }
    if (any || this.wasAny) this.mesh.instanceMatrix.needsUpdate = true;
    this.wasAny = any;
  }
}

function heartGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.5); s.bezierCurveTo(-0.9, 0.1, -0.5, 0.75, 0, 0.3); s.bezierCurveTo(0.5, 0.75, 0.9, 0.1, 0, -0.5);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: false, curveSegments: 5 });
  g.center();
  return g;
}

export class FX {
  constructor(scene) {
    this.scene = scene;
    const cube = new THREE.BoxGeometry(1, 1, 1);
    this.lit = new Pool(scene, cube, new THREE.MeshLambertMaterial({ flatShading: true }), 520);
    this.lit.mesh.castShadow = false;
    this.glow = new Pool(scene, cube, new THREE.MeshBasicMaterial({ toneMapped: false }), 420);
    this.heartPool = new Pool(scene, heartGeometry(), new THREE.MeshBasicMaterial({ toneMapped: false }), 48);
    this.smoke = new Pool(scene, new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ flatShading: true, transparent: true, opacity: 0.86 }), 40);
    this.smokeT = 0; this.petalT = 0; this.splashT = 0; this.leafT = 0;

    // rain
    const N = 900, rp = new Float32Array(N * 6);
    this.rainN = N; this.rainSeed = [];
    for (let i = 0; i < N; i++) this.rainSeed.push([rand(-24, 24), rand(0, 26), rand(-24, 24), rand(0.7, 1.3)]);
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3).setUsage(THREE.DynamicDrawUsage));
    this.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xd4e8ff, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    this.rain.frustumCulled = false; this.rain.visible = false; this.rain.renderOrder = 6;
    scene.add(this.rain);

    // snow: soft flakes that drift down around the farmer
    const softDot = (mid, edge) => {
      const cv = document.createElement('canvas'); cv.width = cv.height = 64;
      const dc = cv.getContext('2d'), gr = dc.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, mid); gr.addColorStop(1, edge);
      dc.fillStyle = gr; dc.fillRect(0, 0, 64, 64); return cv;
    };
    const SN = 850, sp = new Float32Array(SN * 3);
    this.snowN = SN; this.snowSeed = [];
    for (let i = 0; i < SN; i++) this.snowSeed.push([rand(-26, 26), rand(0, 22), rand(-26, 26), rand(0.7, 1.4), rand(TAU)]);
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3).setUsage(THREE.DynamicDrawUsage));
    this.snow = new THREE.Points(sg, new THREE.PointsMaterial({ size: 0.3, map: new THREE.CanvasTexture(softDot('rgba(255,255,255,0.85)', 'rgba(255,255,255,0)')), transparent: true, opacity: 0, depthWrite: false, fog: false }));
    this.snow.frustumCulled = false; this.snow.visible = false; this.snow.renderOrder = 6;
    scene.add(this.snow);

    // fireflies
    const dot = softDot('rgba(255,255,210,0.75)', 'rgba(255,255,160,0)');
    const FN = 70, fp = new Float32Array(FN * 3), fc = new Float32Array(FN * 3);
    this.flies = []; const rng = mulberry32(77);
    for (let i = 0; i < FN; i++) {
      let x = 0, z = 0;
      for (let k = 0; k < 20; k++) { x = (rng() * 2 - 1) * 34; z = (rng() * 2 - 1) * 26; if (groundHeight(x, z) > -0.2 && G.nav.free(x, z)) break; }
      this.flies.push({ x, z, y: groundHeight(x, z) + 0.5 + rng() * 1.6, ph: rng() * 20, sp: 0.4 + rng() * 0.6 });
    }
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(fp, 3).setUsage(THREE.DynamicDrawUsage));
    fg.setAttribute('color', new THREE.BufferAttribute(fc, 3).setUsage(THREE.DynamicDrawUsage));
    this.flyPts = new THREE.Points(fg, new THREE.PointsMaterial({ size: 0.55, map: new THREE.CanvasTexture(dot), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }));
    this.flyPts.frustumCulled = false; this.flyPts.visible = false;
    scene.add(this.flyPts);

    // butterflies
    this.butterflies = [];
    const wing = new THREE.BufferGeometry();
    wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.07, 0.17, 0, -0.12, 0.15, 0, 0.1, 0, 0, -0.07, 0.15, 0, 0.1, 0, 0, 0.08], 3));
    wing.computeVertexNormals();
    const spots = G.flowerSpots && G.flowerSpots.length ? G.flowerSpots : [{ x: 0, z: -4 }];
    for (let i = 0; i < 9; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: pick([0xffd23f, 0xff8fc7, 0x7ec8ff, 0xffffff, 0xff9a3c, 0xc79bff]), side: THREE.DoubleSide });
      const g = new THREE.Group(), l = new THREE.Mesh(wing, mat), r = new THREE.Mesh(wing, mat);
      r.scale.x = -1; g.add(l, r);
      const s = spots[(i * 5) % spots.length];
      g.userData = { l, r, spot: s, a: rand(TAU), rad: rand(0.6, 1.8), ph: rand(10), t: rand(4, 9) };
      scene.add(g); this.butterflies.push(g);
    }

    // gulls
    this.gulls = [];
    const gw = new THREE.BufferGeometry();
    gw.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.16, 1.1, 0, -0.05, 0.55, 0, 0.22, 0, 0, -0.16, 0.55, 0, 0.22, 0, 0, 0.2], 3));
    gw.computeVertexNormals();
    const gmat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide, flatShading: true, emissive: 0x666666 });
    const body = new THREE.ConeGeometry(0.12, 0.7, 5).rotateX(Math.PI / 2);
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group(), l = new THREE.Mesh(gw, gmat), r = new THREE.Mesh(gw, gmat); r.scale.x = -1;
      g.add(l, r, new THREE.Mesh(body, gmat));
      g.userData = { l, r, a: rand(TAU), rad: 30 + i * 6, y: 15 + i * 2.2, sp: (0.1 + i * 0.012) * (i % 2 ? -1 : 1), ph: rand(10) };
      scene.add(g); this.gulls.push(g);
    }
  }

  // ── emitters ───────────────────────────────────────────────────────────────
  dirt(x, y, z, n = 9, color = 0x8a5a3a) {
    for (let i = 0; i < n; i++) { const a = rand(TAU), s = rand(1, 3); this.lit.spawn({ x: x + rand(-0.3, 0.3), y: y + 0.1, z: z + rand(-0.3, 0.3), vx: Math.cos(a) * s, vy: rand(2.5, 5), vz: Math.sin(a) * s, size: rand(0.07, 0.15), life: rand(0.4, 0.7), color: i % 3 ? color : 0x6e4428, floor: y, g: 16 }); }
  }
  splash(x, y, z, n = 10) {
    for (let i = 0; i < n; i++) { const a = rand(TAU), s = rand(0.8, 2.6); this.lit.spawn({ x: x + rand(-0.25, 0.25), y: y + 0.12, z: z + rand(-0.25, 0.25), vx: Math.cos(a) * s, vy: rand(2, 4.2), vz: Math.sin(a) * s, size: rand(0.06, 0.12), life: rand(0.35, 0.6), color: i % 2 ? 0x6fc3f2 : 0xbfe6ff, g: 14, floor: y }); }
  }
  /** Water arcing from (x0,y0,z0) to the ground at (x1,z1). */
  pour(x0, y0, z0, x1, z1, y1 = 0.15) {
    const t = 0.32, vx = (x1 - x0) / t, vz = (z1 - z0) / t, vy = (y1 - y0 + 0.5 * 14 * t * t) / t;
    for (let i = 0; i < 2; i++) this.lit.spawn({ x: x0 + rand(-0.04, 0.04), y: y0, z: z0 + rand(-0.04, 0.04), vx: vx + rand(-0.5, 0.5), vy: vy + rand(-0.3, 0.3), vz: vz + rand(-0.5, 0.5), size: rand(0.05, 0.09), life: t + 0.08, color: i ? 0x6fc3f2 : 0xbfe6ff, g: 14 });
  }
  leaves(x, y, z, n = 8, color = 0x58b046) {
    for (let i = 0; i < n; i++) this.lit.spawn({ x: x + rand(-0.4, 0.4), y: y + rand(0, 0.5), z: z + rand(-0.4, 0.4), vx: rand(-1.6, 1.6), vy: rand(1, 3.2), vz: rand(-1.6, 1.6), size: rand(0.08, 0.15), sy: 0.25, life: rand(0.6, 1.1), color: i % 2 ? color : 0x7cc44a, g: 6, drag: 1.5, spin: 9 });
  }
  sparkle(x, y, z, n = 8, color = 0xfff3a0, spread = 0.5) {
    for (let i = 0; i < n; i++) this.glow.spawn({ x: x + rand(-spread, spread), y: y + rand(-0.1, 0.5), z: z + rand(-spread, spread), vx: rand(-0.8, 0.8), vy: rand(1.2, 2.8), vz: rand(-0.8, 0.8), size: rand(0.05, 0.11), life: rand(0.45, 0.9), color: i % 3 ? color : 0xffffff, g: 1.5, drag: 1.2, spin: 10 });
  }
  poof(x, y, z, n = 14, color = 0xffffff) {
    for (let i = 0; i < n; i++) { const a = rand(TAU), s = rand(1.5, 3.5); this.glow.spawn({ x, y: y + rand(0, 0.6), z, vx: Math.cos(a) * s, vy: rand(0.5, 2.5), vz: Math.sin(a) * s, size: rand(0.1, 0.2), life: rand(0.35, 0.6), color, g: 0, drag: 4 }); }
  }
  coins(x, y, z, n = 6) {
    for (let i = 0; i < n; i++) { const a = rand(TAU), s = rand(0.6, 2); this.glow.spawn({ x, y, z, vx: Math.cos(a) * s, vy: rand(3.5, 6), vz: Math.sin(a) * s, size: 0.16, sz: 0.3, life: rand(0.6, 0.95), color: i % 2 ? 0xffc93c : 0xffe58a, g: 13, spin: 14 }); }
  }
  hearts(x, y, z, n = 4) {
    for (let i = 0; i < n; i++) this.heartPool.spawn({ x: x + rand(-0.35, 0.35), y: y + rand(0, 0.3), z: z + rand(-0.35, 0.35), vx: rand(-0.4, 0.4), vy: rand(1.2, 2.1), vz: rand(-0.4, 0.4), size: rand(0.2, 0.32), life: rand(0.8, 1.3), color: i % 2 ? 0xff5a7a : 0xff8fa8, g: 0, drag: 1.2, spin: 0 }).rx = 0;
    for (const p of this.heartPool.p) if (p.on && p.spin === 0) { p.rx = 0; p.rz = rand(-0.3, 0.3); p.ry = G.cam ? G.cam.yaw : 0; }
  }
  confetti(x, y, z, n = 70) { if (reduceMotion) return;
    const cols = [0xff5a7a, 0xffd23f, 0x62d96b, 0x4cb6ff, 0xc79bff, 0xff9a3c, 0xffffff];
    for (let i = 0; i < n; i++) { const a = rand(TAU), s = rand(1.5, 5.5); this.glow.spawn({ x, y, z, vx: Math.cos(a) * s, vy: rand(5, 10.5), vz: Math.sin(a) * s, size: rand(0.09, 0.17), sy: 0.3, life: rand(1.1, 2.1), color: pick(cols), g: 9, drag: 1.1, spin: 13 }); }
  }
  firework(x, y, z, color) { if (reduceMotion) return;
    for (let i = 0; i < 46; i++) {
      const a = rand(TAU), e = Math.acos(rand(-1, 1)), s = rand(5, 8);
      this.glow.spawn({ x, y, z, vx: Math.sin(e) * Math.cos(a) * s, vy: Math.cos(e) * s, vz: Math.sin(e) * Math.sin(a) * s, size: rand(0.16, 0.3), life: rand(0.9, 1.5), color: i % 4 ? color : 0xffffff, g: 3, drag: 1.6, spin: 8 });
    }
  }
  dust(x, y, z) { this.lit.spawn({ x: x + rand(-0.1, 0.1), y: y + 0.05, z: z + rand(-0.1, 0.1), vx: rand(-0.4, 0.4), vy: rand(0.5, 1.1), vz: rand(-0.4, 0.4), size: rand(0.07, 0.12), life: rand(0.25, 0.45), color: 0xd9cfa8, g: 1, drag: 3 }); }

  update(dt, t) {
    const sky = G.sky, rainF = G.rainF || 0;
    this.lit.update(dt); this.glow.update(dt); this.heartPool.update(dt); this.smoke.update(dt);

    // chimney smoke
    this.smokeT -= dt;
    if (this.smokeT <= 0) {
      this.smokeT = G.state && G.game.shopBusy('kitchen') ? 0.2 : 0.55; const c = G.world.chimney;
      this.smoke.spawn({ x: c.x + rand(-0.1, 0.1), y: c.y, z: c.z + rand(-0.1, 0.1), vx: rand(0.25, 0.55), vy: rand(0.9, 1.3), vz: rand(-0.15, 0.15), size: rand(0.22, 0.32), life: rand(3.6, 4.8), color: 0xf2f2f2, g: 0, spin: 0.6, grow: 2.2 });
    }
    // cherry petals
    this.petalT -= dt;
    if (this.petalT <= 0 && G.world.blossoms && G.season === 'spring') {
      this.petalT = 0.28; const b = pick(G.world.blossoms);
      this.lit.spawn({ x: b.x + rand(-1.5, 1.5), y: rand(1.8, 3.8), z: b.z + rand(-1.5, 1.5), vx: rand(0.2, 0.9), vy: rand(-0.2, 0.3), vz: rand(-0.4, 0.4), size: rand(0.07, 0.11), sy: 0.2, life: rand(2.2, 3.4), color: Math.random() < 0.5 ? 0xffc4d8 : 0xf7a8c6, g: 0.9, drag: 1.2, spin: 5 });
    }

    // autumn leaves let go of the trees near the camera
    if (G.season === 'autumn') {
      this.leafT -= dt;
      if (this.leafT <= 0) {
        this.leafT = 0.07; const tr = pick(G.world.leafTrees), f = G.cam.target;
        if (Math.hypot(tr.x - f.x, tr.z - f.z) < 34) this.lit.spawn({ x: tr.x + rand(-1.4, 1.4) * tr.s, y: rand(2.2, 4.2) * tr.s, z: tr.z + rand(-1.4, 1.4) * tr.s, vx: rand(0.3, 1.2), vy: rand(-0.4, 0.1), vz: rand(-0.5, 0.5), size: rand(0.1, 0.16), sy: 0.16, life: rand(3.2, 4.8), color: pick([0xf0c63a, 0xe98a2b, 0xc8472d, 0xd9a02f]), g: 1.0, drag: 1.5, spin: 3.4, floor: 0.06 });
      }
    }
    // snowfall
    const snowF = G.snowF || 0;
    if (snowF > 0.01) {
      this.snow.visible = true; this.snow.material.opacity = snowF * 0.95;
      const pos = this.snow.geometry.attributes.position.array, f = G.mode === 'title' ? G.cam.target : G.player.pos;
      for (let i = 0; i < this.snowN; i++) {
        const s = this.snowSeed[i]; s[1] -= 2.3 * s[3] * dt; if (s[1] < -0.5) { s[1] += 22; s[0] = rand(-26, 26); s[2] = rand(-26, 26); }
        pos[i * 3] = f.x + s[0] + Math.sin(t * 0.9 + s[4]) * 0.7; pos[i * 3 + 1] = s[1]; pos[i * 3 + 2] = f.z + s[2] + Math.cos(t * 0.7 + s[4]) * 0.5;
      }
      this.snow.geometry.attributes.position.needsUpdate = true;
    } else this.snow.visible = false;

    // rain
    if (rainF > 0.01) {
      this.rain.visible = true; this.rain.material.opacity = rainF * 0.55;
      const pos = this.rain.geometry.attributes.position.array, f = G.player ? G.player.pos : { x: 0, z: 0 };
      for (let i = 0; i < this.rainN; i++) {
        const s = this.rainSeed[i]; s[1] -= 30 * s[3] * dt; if (s[1] < -1) { s[1] += 27; s[0] = rand(-24, 24); s[2] = rand(-24, 24); }
        const x = f.x + s[0], z = f.z + s[2], k = i * 6;
        pos[k] = x; pos[k + 1] = s[1]; pos[k + 2] = z; pos[k + 3] = x + 0.22; pos[k + 4] = s[1] + 1.0 * s[3]; pos[k + 5] = z + 0.05;
      }
      this.rain.geometry.attributes.position.needsUpdate = true;
      this.splashT -= dt;
      if (this.splashT <= 0) {
        this.splashT = 0.03;
        for (let i = 0; i < 2; i++) { const x = f.x + rand(-16, 16), z = f.z + rand(-13, 13), y = groundHeight(x, z); if (y > -0.5) this.glow.spawn({ x, y: y + 0.06, z, vy: rand(0.6, 1.2), vx: rand(-0.5, 0.5), vz: rand(-0.5, 0.5), size: 0.06, life: 0.22, color: 0xdff0ff, g: 6 }); }
      }
    } else this.rain.visible = false;

    // fireflies
    const night = sky.night * (1 - rainF) * (G.season === 'winter' ? 0 : 1);
    this.flyPts.visible = night > 0.03;
    if (this.flyPts.visible) {
      const p = this.flyPts.geometry.attributes.position.array, c = this.flyPts.geometry.attributes.color.array;
      this.flies.forEach((f, i) => {
        const a = t * f.sp + f.ph;
        p[i * 3] = f.x + Math.sin(a) * 1.4 + Math.sin(a * 2.3) * 0.5; p[i * 3 + 1] = f.y + Math.sin(a * 1.7) * 0.45; p[i * 3 + 2] = f.z + Math.cos(a * 0.9) * 1.4;
        const b = Math.pow(clamp(Math.sin(t * 1.6 * f.sp + f.ph * 3) * 0.5 + 0.5), 2.5) * night;
        c[i * 3] = 0.85 * b; c[i * 3 + 1] = 1.0 * b; c[i * 3 + 2] = 0.35 * b;
      });
      this.flyPts.geometry.attributes.position.needsUpdate = true; this.flyPts.geometry.attributes.color.needsUpdate = true;
    }

    // butterflies
    const dayVis = sky.day > 0.55 && rainF < 0.3 && (G.season === 'spring' || G.season === 'summer');
    for (const b of this.butterflies) {
      b.visible = dayVis; if (!dayVis) continue;
      const u = b.userData; u.t -= dt;
      if (u.t <= 0) { u.t = rand(5, 11); u.spot = pick(G.flowerSpots.length ? G.flowerSpots : [u.spot]); u.rad = rand(0.5, 1.9); }
      u.a += dt * (1.1 + Math.sin(t + u.ph) * 0.6);
      const tx = u.spot.x + Math.cos(u.a) * u.rad, tz = u.spot.z + Math.sin(u.a * 1.3) * u.rad;
      const px = b.position.x, pz = b.position.z;
      b.position.x += (tx - px) * Math.min(1, dt * 1.6); b.position.z += (tz - pz) * Math.min(1, dt * 1.6);
      b.position.y = groundHeight(b.position.x, b.position.z) + 0.75 + Math.sin(t * 2.3 + u.ph) * 0.3 + Math.sin(t * 9 + u.ph) * 0.05;
      if (Math.abs(b.position.x - px) + Math.abs(b.position.z - pz) > 1e-4) b.rotation.y = Math.atan2(b.position.x - px, b.position.z - pz);
      const fl = Math.sin(t * 22 + u.ph) * 0.9 + 0.2;
      u.l.rotation.z = fl; u.r.rotation.z = -fl;
    }

    // gulls
    for (const g of this.gulls) {
      const u = g.userData; g.visible = sky.day > 0.3 && rainF < 0.5; if (!g.visible) continue;
      u.a += u.sp * dt;
      g.position.set(Math.cos(u.a) * u.rad, u.y + Math.sin(t * 0.4 + u.ph) * 1.5, Math.sin(u.a) * u.rad * 0.85);
      g.rotation.y = Math.atan2(-Math.sin(u.a) * u.sp, Math.cos(u.a) * u.sp * 0.85);
      g.rotation.z = -Math.sign(u.sp) * 0.25;
      const glide = Math.sin(t * 0.5 + u.ph) > 0.3, fl = glide ? 0.12 : Math.sin(t * 7 + u.ph) * 0.55;
      u.l.rotation.z = fl; u.r.rotation.z = -fl;
    }
  }
}
