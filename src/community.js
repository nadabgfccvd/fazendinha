// The town square.
//
// Meadowlark Island has one, on the west side of the field: a paved circle with a dry old fountain,
// a bench and a notice board. Everyone chips in to fix it up in three stages (the board, then the
// fountain, then lanterns and bunting), and every stage gives the whole island something.

import * as THREE from 'three';
import { Builder } from './geo.js';
import { M } from './materials.js';
import { P } from './models.js';
import * as BD from './buildings.js';
import { L } from './config.js';
import { G, rand } from './utils.js';
import { t, fmtNum } from './i18n.js';
import { groundHeight } from './terrain.js';
import { around } from './world.js';
import { stageOf, nextNeed } from './community-rules.js';

const SPOT = L.square;

function squareGeometry(stage) {
  const b = new Builder(901 + stage), rr0 = SPOT.r;
  // the paving: a ring of stones, a few flower beds, and the old fountain in the middle
  for (let k = 0; k < 22; k++) {
    const a = (k / 22) * Math.PI * 2, rr = rr0 * (0.55 + (k % 3) * 0.16);
    b.cyl(0.55, 0.6, 0.06, 7, k % 2 ? 0xbdb6a8 : 0xa9a294, Math.cos(a) * rr, 0, Math.sin(a) * rr, { ry: a, jit: 0.03 });
  }
  // fountain: basin, plinth, and (from stage 2) water
  b.cyl(1.35, 1.5, 0.55, 12, 0xb9b2a4, 0, 0, 0, { face: 0.04 }); b.cyl(1.25, 1.25, 0.1, 12, 0x8f8a80, 0, 0.5, 0, { jit: 0 });
  b.cyl(0.28, 0.34, 1.1, 8, 0xc4bdb0, 0, 0.5, 0); b.cyl(0.62, 0.42, 0.24, 10, 0xc4bdb0, 0, 1.55, 0);
  if (stage >= 2) { b.cyl(1.18, 1.18, 0.06, 12, 0x4fb4e6, 0, 0.58, 0, { jit: 0 }); b.ico(0.16, 1, 0x9fd8f5, 0, 1.8, 0, { sy: 0.7, jit: 0 }); }
  else b.cyl(1.0, 1.0, 0.04, 12, 0x6b7a5a, 0, 0.56, 0, { jit: 0 });   // dry, mossy basin
  // notice board (stage 1)
  if (stage >= 1) {
    b.box(0.14, 2.2, 0.14, P.woodDark, -1.1, 0, 1.9); b.box(0.14, 2.2, 0.14, P.woodDark, 1.1, 0, 1.9);
    b.box(2.3, 1.1, 0.1, P.woodLight, 0, 1.0, 1.9, { face: 0.03 });
    b.gable(2.5, 0.4, 0.24, P.roofRed, 0, 2.1, 1.9);
    for (let k = 0; k < 5; k++) b.box(0.34, 0.44, 0.02, [0xfff6dc, 0xe9f3ff, 0xffe6e6][k % 3], -0.8 + k * 0.4, 1.2 + (k % 2) * 0.2, 1.96, { jit: 0 });
  }
  // benches around the circle
  const nBench = stage >= 1 ? 2 : 1;
  for (let k = 0; k < nBench; k++) { const a = Math.PI * (0.15 + k * 0.55); b.geo(BD.benchGeo(), Math.cos(a) * (rr0 - 1.6), 0, Math.sin(a) * (rr0 - 1.6), { ry: -a + Math.PI / 2 }); }
  // stage 3: lanterns and bunting
  if (stage >= 3) {
    const lamp = BD.lampGeo();
    for (const a of [0.6, 2.2, 3.9, 5.3]) b.geo(lamp.solid, Math.cos(a) * (rr0 - 1), 0, Math.sin(a) * (rr0 - 1), { ry: -a });
    for (let k = 0; k < 9; k++) {
      const a1 = (k / 9) * Math.PI * 2, a2 = ((k + 1) / 9) * Math.PI * 2, y = 2.6 - Math.cos((k + 0.5) / 9 * Math.PI * 2) * 0.3;
      b.prism([[-0.16, 0], [0.16, 0], [0, -0.34]], 0.02, [0xe2463a, 0xffd23f, 0x3f93a8][k % 3], Math.cos((a1 + a2) / 2) * (rr0 - 0.6), y, Math.sin((a1 + a2) / 2) * (rr0 - 0.6), { ry: (a1 + a2) / 2 });
    }
  }
  return b.build();
}

export class Community {
  constructor(scene) {
    this.scene = scene; this.stage = -1; this.mesh = null; this.water = null;
    const y = groundHeight(SPOT.x, SPOT.z);
    this.group = new THREE.Group(); this.group.position.set(SPOT.x, y, SPOT.z); scene.add(this.group);
    // the board's rectangle in the world, for the UI
    this.board = { x: SPOT.x + 1.1, z: SPOT.z + 1.9 };
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.6, 1)); proxy.position.set(SPOT.x + 1.1, y + 1.2, SPOT.z + 1.9); proxy.visible = false; scene.add(proxy);
    this.it = {
      id: 'community', kind: 'community', label: () => t('community.name'),
      hint: () => t('community.hint', { need: fmtNum(nextNeed(G.state.community.given || 0)), stage: Math.min(3, stageOf(G.state.community.given || 0) + 1) }),
      verb: () => t('community.verb'),
      pos: { x: SPOT.x + 1.1, z: SPOT.z + 1.9 }, reach: 2.4, stand: (px, pz) => around(SPOT.x + 1.1, SPOT.z + 1.9, 1.7, px, pz), proxy, ringR: 0.9,
      act: () => G.ui.openCommunity(),
    };
    proxy.userData.it = this.it; G.interactables.push(this.it);
    // the fountain is solid
    G.colliders.push({ x: SPOT.x, z: SPOT.z, r: 1.55 });
  }
  /** Rebuild the visual for the current stage. */
  sync() {
    const s = G.state, stage = stageOf(s.community.given || 0);
    if (stage === this.stage) return;
    this.stage = stage;
    if (this.mesh) { this.group.remove(this.mesh); this.mesh.geometry.dispose(); }
    this.mesh = new THREE.Mesh(squareGeometry(stage), M.solid); this.mesh.castShadow = this.mesh.receiveShadow = true; this.group.add(this.mesh);
    G.world.buildNav();
    G.ui.dirty = true;
  }
  update(dt, time) {
    if (this.stage >= 2 && Math.random() < dt * 3) {
      const a = rand(Math.PI * 2);
      G.fx.lit.spawn({ x: SPOT.x + Math.cos(a) * 1.2, y: groundHeight(SPOT.x, SPOT.z) + 1.9, z: SPOT.z + Math.sin(a) * 1.2, vx: Math.cos(a) * 0.5, vy: rand(0.2, 0.6), vz: Math.sin(a) * 0.5, size: 0.05, life: 0.7, color: 0x9fd8f5, g: 6, floor: groundHeight(SPOT.x, SPOT.z) + 0.56 });
    }
  }
}
