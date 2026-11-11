// Little things that make the island feel alive: dolphins out at sea, a lightning bolt in a
// storm, and — on fair days — bunting over the market and a hot-air balloon drifting past.

import * as THREE from 'three';
import { Builder } from './geo.js';
import { M } from './materials.js';
import { L, ISLAND } from './config.js';
import { islandSDF } from './terrain.js';
import { G, TAU, clamp, rand } from './utils.js';

function dolphinGeometry() {
  const b = new Builder(410);
  b.ico(0.5, 1, 0x6f8fb3, 0, 0, 0, { sx: 1.7, sy: 0.46, sz: 0.44, jit: 0, face: 0.03 });
  b.ico(0.5, 1, 0xd9e4ee, 0.05, -0.07, 0, { sx: 1.45, sy: 0.34, sz: 0.4, jit: 0 });
  b.cone(0.1, 0.42, 6, 0x6f8fb3, 0.86, -0.25, 0, { rz: -Math.PI / 2, jit: 0 });
  b.prism([[-0.16, 0], [0.16, 0], [-0.2, 0.32]], 0.04, 0x55759a, -0.05, 0.2, 0);
  b.prism([[0, 0], [-0.3, 0.26], [-0.2, 0], [-0.3, -0.26]], 0.05, 0x55759a, -0.8, 0, 0, { rx: Math.PI / 2 });
  for (const s of [-1, 1]) b.prism([[0, 0], [-0.26, -0.18], [-0.06, -0.2]], 0.03, 0x55759a, 0.28, -0.1, s * 0.2, { rx: s * 0.6 });
  return b.build();
}
function balloonGeometry() {
  const b = new Builder(420), cols = [0xe2463a, 0xffd23f, 0xfaf4e6, 0x3f93a8];
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; b.ico(1, 1, cols[k % 4], Math.cos(a) * 0.62, 5.2, Math.sin(a) * 0.62, { sx: 1.75, sy: 2.5, sz: 1.75, jit: 0, face: 0.02 }); }
  b.cone(1.5, 2.1, 8, 0xe2463a, 0, 0.9, 0, { rx: Math.PI, jit: 0 });
  b.box(0.9, 0.62, 0.9, 0xb5814e, 0, 0, 0); b.box(1.0, 0.1, 1.0, 0x7d5230, 0, 0.6, 0);
  for (const [x, z] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) b.box(0.04, 1.3, 0.04, 0x7d5230, x, 0.6, z);
  return b.build();
}
function buntingGeometry() {
  const b = new Builder(430), cols = [0xe2463a, 0xffd23f, 0x3f93a8, 0x6cba4a, 0xfaf4e6], x0 = -4.4, x1 = 4.4, n = 13;
  for (const x of [x0, x1]) b.box(0.12, 4.3, 0.12, 0x7d5230, x, 0, 0);
  for (let k = 0; k < n; k++) {
    const u = (k + 0.5) / n, x = x0 + (x1 - x0) * u, y = 4.15 - Math.sin(u * Math.PI) * 0.75;
    b.prism([[-0.26, 0], [0.26, 0], [0, -0.52]], 0.03, cols[k % cols.length], x, y, 0);
    if (k < n - 1) { const u2 = (k + 1.5) / n, y2 = 4.15 - Math.sin(u2 * Math.PI) * 0.75; b.box((x1 - x0) / n + 0.05, 0.035, 0.035, 0x5a3418, x + (x1 - x0) / n / 2, (y + y2) / 2, 0, { rz: Math.atan2(y2 - y, (x1 - x0) / n) }); }
  }
  return b.build();
}

export class Ambient {
  constructor(scene) {
    this.scene = scene;
    // dolphins
    const dg = dolphinGeometry();
    this.dolphins = [0, 1].map((i) => { const m = new THREE.Mesh(dg, M.char); m.visible = false; scene.add(m); return { m, wait: 12 + i * 9, t: 0, on: false }; });
    // fair days: bunting over the market, a balloon in the sky
    this.bunting = new THREE.Mesh(buntingGeometry(), M.solid); this.bunting.position.set(L.market.x, 0, L.market.z + 2.2); this.bunting.castShadow = true; this.bunting.visible = false; scene.add(this.bunting);
    this.balloon = new THREE.Mesh(balloonGeometry(), M.char); this.balloon.visible = false; scene.add(this.balloon);
    // the bolt: a jagged ribbon that shows for a blink
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(10 * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const idx = []; for (let k = 0; k < 9; k++) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } bg.setIndex(idx);
    this.bolt = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, fog: false, toneMapped: false }));
    this.bolt.frustumCulled = false; this.bolt.visible = false; scene.add(this.bolt); this.boltT = 0; this.wasFlash = 0;
  }

  strike() {
    const cam = G.cam, b = cam.basis(), side = rand(-55, 55), far = rand(70, 110), arr = this.bolt.geometry.attributes.position.array;
    let x = cam.target.x + b.fx * far + b.rx * side, z = cam.target.z + b.fz * far + b.rz * side;
    for (let k = 0; k < 10; k++) {
      const y = 75 - k * 8, w = 0.9 - k * 0.06; if (k) { x += rand(-5, 5); z += rand(-2, 2); }
      arr[k * 6] = x - b.rx * w; arr[k * 6 + 1] = y; arr[k * 6 + 2] = z - b.rz * w; arr[k * 6 + 3] = x + b.rx * w; arr[k * 6 + 4] = y; arr[k * 6 + 5] = z + b.rz * w;
    }
    this.bolt.geometry.attributes.position.needsUpdate = true; this.bolt.visible = true; this.boltT = 0.22;
  }

  update(dt, time) {
    const sky = G.sky, s = G.state, fest = s ? G.game.festival() : null, hour = s ? G.game.hour() : 12, wet = Math.max(G.rainF || 0, G.snowF || 0);
    // dolphins leap now and then, on calm days
    for (const d of this.dolphins) {
      if (!d.on) {
        d.wait -= dt;
        if (d.wait <= 0 && sky.day > 0.5 && wet < 0.3) {
          let x = 0, z = 0;
          for (let k = 0; k < 12; k++) { const a = rand(TAU), r = rand(40, 52); x = Math.cos(a) * r; z = Math.sin(a) * r * 0.85; if (islandSDF(x, z) > 7) break; }
          d.yaw = Math.atan2(-x, z) + rand(-0.5, 0.5) + Math.PI / 2; d.x = x; d.z = z; d.t = 0; d.on = true; d.m.visible = true;
          G.fx.splash(x, ISLAND.water, z, 12);
        } else if (d.wait <= 0) d.wait = 8;
      } else {
        d.t += dt; const k = d.t / 1.5, f = k * 5.5;
        d.m.position.set(d.x + Math.cos(d.yaw) * f, ISLAND.water - 0.35 + Math.sin(clamp(k) * Math.PI) * 1.9, d.z - Math.sin(d.yaw) * f);
        d.m.rotation.set(0, d.yaw, Math.cos(clamp(k) * Math.PI) * 0.95, 'YXZ');
        if (k >= 1) { d.on = false; d.m.visible = false; d.wait = rand(14, 40); G.fx.splash(d.m.position.x, ISLAND.water, d.m.position.z, 14); }
      }
    }
    // fair days
    this.bunting.visible = !!fest;
    const fly = !!fest && hour > 7.5 && hour < 19.5 && wet < 0.5;
    this.balloon.visible = fly;
    if (fly) { const a = time * 0.035 + 1.2; this.balloon.position.set(Math.cos(a) * 58, 21 + Math.sin(time * 0.35) * 1.2, Math.sin(a) * 46); this.balloon.rotation.y = time * 0.08; }
    // lightning: a bolt whenever the sky flashes
    if (sky.flash > 0.9 && this.wasFlash <= 0.9) this.strike();
    this.wasFlash = sky.flash;
    if (this.boltT > 0) { this.boltT -= dt; this.bolt.material.opacity = clamp(this.boltT / 0.12); if (this.boltT <= 0) this.bolt.visible = false; }
  }
}
