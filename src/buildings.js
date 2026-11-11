// Buildings & props. Each function returns geometry in local space
// (origin on the ground at the footprint centre, front facing +Z).

import * as THREE from 'three';
import { Builder } from './geo.js';
import { P } from './models.js';
import { TAU, mulberry32 } from './utils.js';

/** Roof of slabs following a (z, y) profile; the ridge runs along X. */
function roofSlabs(b, profile, len, color, x, y, z, thick = 0.16, o = {}) {
  const sb = new Builder(77);
  for (let i = 0; i < profile.length - 1; i++) {
    const [z0, y0] = profile[i], [z1, y1] = profile[i + 1];
    const segLen = Math.hypot(z1 - z0, y1 - y0) + thick * 0.7;
    const phi = Math.atan2(y1 - y0, z1 - z0);
    sb.box(len, thick, segLen, color, 0, (y0 + y1) / 2 - thick / 2, (z0 + z1) / 2, { rx: -phi, face: 0.035 });
  }
  b.geo(sb.build(), x, y, z, o);
}

function windowAt(b, g, x, y, z, w = 1.1, h = 1.1, ry = 0, shutters = 0) {
  const s = new Builder(5), sg = new Builder(6);
  s.box(w + 0.2, h + 0.2, 0.1, P.white, 0, -0.1, 0, { jit: 0 });
  sg.box(w, h, 0.09, 0xffffff, 0, 0, 0.03);
  s.box(w, 0.07, 0.06, P.white, 0, h / 2 - 0.035, 0.07, { jit: 0 });
  s.box(0.07, h, 0.06, P.white, 0, 0, 0.07, { jit: 0 });
  s.box(w + 0.36, 0.1, 0.2, P.white, 0, -0.16, 0.06, { jit: 0 });
  if (shutters) for (const sx of [-1, 1]) s.box(0.3, h + 0.1, 0.07, shutters, sx * (w / 2 + 0.27), -0.05, 0.02);
  b.geo(s.build(), x, y, z, { ry }); g.geo(sg.build(), x, y, z, { ry });
}

function flowerBox(b, x, y, z, w = 1.3) {
  b.box(w, 0.22, 0.3, P.woodDark, x, y, z);
  const cols = [0xff6b8a, 0xffd23f, 0xff8c42, 0xf78fb3, 0xffffff];
  for (let k = 0; k < 6; k++) {
    const fx = x - w / 2 + 0.14 + (k * (w - 0.28)) / 5;
    b.box(0.16, 0.12, 0.2, P.leaf, fx, y + 0.2, z);
    b.box(0.12, 0.1, 0.12, cols[k % cols.length], fx, y + 0.3, z + (k % 2 ? 0.04 : -0.03));
  }
}

// ── Farmhouse ────────────────────────────────────────────────────────────────
export function houseGeo() {
  const b = new Builder(301), g = new Builder(302);
  const W = 7, D = 5.5, H = 2.7, y0 = 0.35, S = D / 2, R = 2.3, ov = 0.65;
  b.box(W + 0.4, 0.6, D + 0.4, P.stone, 0, -0.25, 0, { face: 0.04 });
  b.box(W, H, D, P.cream, 0, y0, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(0.28, H, 0.28, P.woodDark, sx * (W / 2 - 0.02), y0, sz * (D / 2 - 0.02));
  b.box(W + 0.12, 0.22, D + 0.12, P.woodDark, 0, y0 + H - 0.12, 0);
  b.box(W + 0.06, 0.16, D + 0.06, P.woodDark, 0, y0 + 0.0, 0);
  // gable walls + roof (ridge along X)
  b.gable(2 * S, R, W, P.cream, 0, y0 + H, 0, { ry: Math.PI / 2 });
  roofSlabs(b, [[-(S + ov), -(R * ov) / S], [0, R], [S + ov, -(R * ov) / S]], W + 1.1, P.roofRed, 0, y0 + H + 0.06, 0, 0.2);
  b.box(W + 1.2, 0.16, 0.34, 0xa8402e, 0, y0 + H + R + 0.02, 0);
  // attic windows on the gable ends
  for (const sx of [-1, 1]) { b.box(0.1, 0.9, 0.9, P.white, sx * (W / 2 + 0.01), y0 + H + 0.35, 0, { jit: 0 }); g.box(0.1, 0.66, 0.66, 0xffffff, sx * (W / 2 + 0.04), y0 + H + 0.47, 0); }
  // chimney
  b.box(0.85, 2.7, 0.85, 0xa85c44, 2.1, y0 + H + 0.3, -1.0, { face: 0.05 });
  b.box(1.05, 0.2, 1.05, P.stoneDark, 2.1, y0 + H + 3.0, -1.0);
  // door, porch
  const fz = D / 2;
  b.box(1.36, 2.12, 0.12, P.white, 0, y0, fz + 0.02, { jit: 0 });
  b.box(1.06, 1.94, 0.14, 0x8a4f2c, 0, y0, fz + 0.04);
  b.box(0.8, 0.5, 0.05, 0x9c5d35, 0, y0 + 0.2, fz + 0.1); b.box(0.8, 0.5, 0.05, 0x9c5d35, 0, y0 + 0.95, fz + 0.1);
  b.box(0.09, 0.09, 0.08, P.gold, 0.36, y0 + 0.95, fz + 0.13);
  g.box(0.5, 0.26, 0.05, 0xffffff, 0, y0 + 1.56, fz + 0.1);
  b.box(2.3, 0.18, 1.0, P.stone, 0, 0.0, fz + 0.6); b.box(1.7, 0.17, 0.6, P.stone, 0, 0.18, fz + 0.4);
  b.gable(2.5, 0.75, 1.5, P.roofRed, 0, y0 + 2.2, fz + 0.72);
  b.box(2.3, 0.12, 1.4, P.woodDark, 0, y0 + 2.1, fz + 0.7);
  for (const sx of [-1, 1]) b.box(0.15, 2.3, 0.15, P.white, sx * 1.0, 0.15, fz + 1.28, { jit: 0 });
  // windows
  for (const sx of [-1, 1]) {
    windowAt(b, g, sx * 2.25, y0 + 1.1, fz + 0.03, 1.1, 1.1, 0, P.teal);
    flowerBox(b, sx * 2.25, y0 + 0.62, fz + 0.2);
    windowAt(b, g, sx * (W / 2 + 0.03), y0 + 1.1, 0.6, 1.0, 1.1, (sx * Math.PI) / 2, P.teal);
    windowAt(b, g, sx * 1.9, y0 + 1.1, -(fz + 0.03), 1.0, 1.1, Math.PI);
  }
  // little extras: barrel, wood pile, mailbox
  barrel(b, 3.0, 0, fz + 0.55);
  woodpile(b, -4.3, 0, 0.6);
  b.box(0.1, 1.0, 0.1, P.woodDark, 2.9, 0, fz + 2.6);
  b.box(0.3, 0.26, 0.5, P.red, 2.9, 1.0, fz + 2.6); b.box(0.04, 0.2, 0.04, P.gold, 3.07, 1.14, fz + 2.5);
  return { solid: b.build(), glow: g.build() };
}

// ── Barn ─────────────────────────────────────────────────────────────────────
export function barnGeo() {
  const b = new Builder(311), g = new Builder(312);
  const W = 8, D = 7, H = 3.3, y0 = 0.25, top = y0 + H;
  b.box(W + 0.3, 0.6, D + 0.3, P.stone, 0, -0.35, 0, { face: 0.04 });
  b.box(W, H, D, P.barnRed, 0, y0, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(0.26, H, 0.26, P.white, sx * (W / 2), y0, sz * (D / 2), { jit: 0 });
  b.box(W + 0.14, 0.2, D + 0.14, P.white, 0, top - 0.1, 0, { jit: 0 });
  // gambrel gable + roof (ridge along Z)
  const hw = W / 2;
  b.prism([[-hw, 0], [hw, 0], [hw * 0.62, 1.75], [0, 2.75], [-hw * 0.62, 1.75]], D, P.barnRed, 0, top, 0);
  roofSlabs(b, [[-(hw + 0.55), -0.5], [-hw * 0.62, 1.8], [0, 2.85], [hw * 0.62, 1.8], [hw + 0.55, -0.5]], D + 1.0, P.slate, 0, top + 0.06, 0, 0.2, { ry: Math.PI / 2 });
  b.box(0.36, 0.16, D + 1.1, 0x45414c, 0, top + 2.9, 0);
  // big doors
  const fz = D / 2;
  b.box(3.5, 3.0, 0.12, P.white, 0, y0, fz + 0.02, { jit: 0 });
  for (const sx of [-1, 1]) {
    b.box(1.58, 2.8, 0.1, P.barnDark, sx * 0.82, y0, fz + 0.06);
    b.box(0.13, 3.1, 0.06, P.white, sx * 0.82, y0 - 0.15, fz + 0.12, { rz: 0.5, jit: 0 });
    b.box(0.13, 3.1, 0.06, P.white, sx * 0.82, y0 - 0.15, fz + 0.12, { rz: -0.5, jit: 0 });
  }
  // hayloft door
  b.box(1.5, 1.3, 0.12, P.white, 0, top + 0.45, fz + 0.02, { jit: 0 });
  b.box(1.26, 1.06, 0.1, P.barnDark, 0, top + 0.57, fz + 0.06);
  b.box(0.1, 1.55, 0.06, P.white, 0, top + 0.33, fz + 0.12, { rz: 0.86, jit: 0 }); b.box(0.1, 1.55, 0.06, P.white, 0, top + 0.33, fz + 0.12, { rz: -0.86, jit: 0 });
  b.box(0.12, 0.12, 0.9, P.woodDark, 0, top + 2.05, fz + 0.4); // hay hoist beam
  // side windows
  for (const sx of [-1, 1]) for (const z of [-1.7, 1.7]) windowAt(b, g, sx * (hw + 0.03), y0 + 2.0, z, 0.9, 0.9, (sx * Math.PI) / 2);
  g.box(0.3, 0.34, 0.2, 0xffffff, 2.2, y0 + 2.5, fz + 0.14);
  b.box(0.38, 0.08, 0.26, 0x3b3d46, 2.2, y0 + 2.84, fz + 0.14);
  // weather vane
  b.box(0.06, 0.9, 0.06, 0x3b3d46, 0, top + 3.0, fz - 0.3);
  b.box(0.7, 0.06, 0.04, 0x3b3d46, 0, top + 3.6, fz - 0.3); b.cone(0.1, 0.24, 4, 0x3b3d46, 0.42, top + 3.51, fz - 0.3, { rz: -Math.PI / 2 });
  b.box(0.3, 0.26, 0.04, P.gold, -0.1, top + 3.72, fz - 0.3);
  // hay & crates outside
  hayBale(b, -5.2, 0, 2.4, 0.3); hayBale(b, -5.3, 0, 1.2, -0.2); hayBale(b, -5.25, 0.98, 1.8, 0.1, 0.9);
  squareBale(b, 5.0, 0, 3.1, 0.2); squareBale(b, 5.1, 0, 2.2, -0.1); squareBale(b, 5.05, 0.55, 2.7, 0.5);
  crate(b, -2.9, 0, fz + 0.7, 0.2);
  return { solid: b.build(), glow: g.build() };
}

export function siloGeo() {
  const b = new Builder(321);
  b.cyl(1.5, 1.5, 5.6, 12, 0xdfe3e6, 0, 0, 0, { face: 0.025 });
  for (const y of [0.4, 1.7, 3.0, 4.3, 5.4]) b.cyl(1.54, 1.54, 0.14, 12, 0xaab3bb, 0, y, 0, { jit: 0 });
  b.ball(1.58, 12, 5, 0x7c93aa, 0, 5.6, 0, { sy: 0.75, face: 0.03 });
  b.cyl(0.14, 0.14, 0.4, 6, 0x5d6b7a, 0, 6.7, 0);
  for (let k = 0; k < 13; k++) b.box(0.5, 0.05, 0.05, 0x6d7781, 0, 0.5 + k * 0.4, 1.53);
  b.box(0.05, 5.2, 0.05, 0x6d7781, -0.25, 0.3, 1.53); b.box(0.05, 5.2, 0.05, 0x6d7781, 0.25, 0.3, 1.53);
  return b.build();
}

// ── Chicken coop ─────────────────────────────────────────────────────────────
export function coopGeo() {
  const b = new Builder(331), g = new Builder(332);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(0.16, 0.7, 0.16, P.woodDark, sx * 1.05, 0, sz * 0.85);
  b.box(2.6, 0.14, 2.2, P.wood, 0, 0.6, 0);
  b.box(2.4, 1.4, 2.0, 0xdba561, 0, 0.74, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(0.14, 1.4, 0.14, P.white, sx * 1.2, 0.74, sz * 1.0, { jit: 0 });
  b.gable(2.0, 0.9, 2.4, 0xdba561, 0, 2.14, 0, { ry: Math.PI / 2 });
  roofSlabs(b, [[-1.45, -0.4], [0, 0.95], [1.45, -0.4]], 3.0, P.teal, 0, 2.17, 0, 0.14);
  b.box(0.66, 0.78, 0.06, 0x3a2a1e, -0.5, 0.76, 1.0, { jit: 0 });
  b.box(0.82, 0.08, 0.1, P.white, -0.5, 1.54, 1.03, { jit: 0 });
  b.box(0.62, 0.07, 1.5, P.plank, -0.5, 0.36, 1.68, { rx: 0.47 });
  for (let k = 0; k < 4; k++) b.box(0.62, 0.05, 0.06, P.woodDark, -0.5, 0.62 - k * 0.15, 1.2 + k * 0.3, { rx: 0.47 });
  b.box(0.62, 0.62, 0.08, P.white, 0.55, 1.2, 1.0, { jit: 0 }); g.box(0.44, 0.44, 0.08, 0xffffff, 0.55, 1.29, 1.03);
  // nest box on the side
  b.box(0.6, 0.6, 1.5, 0xc98f4e, 1.5, 0.8, 0);
  b.box(0.72, 0.07, 1.6, P.teal, 1.52, 1.42, 0, { rz: -0.3 });
  b.box(0.16, 0.7, 0.16, P.woodDark, 1.72, 0, 0.6); b.box(0.16, 0.7, 0.16, P.woodDark, 1.72, 0, -0.6);
  // feeder
  b.cyl(0.3, 0.36, 0.18, 8, P.metal, -1.3, 0, 2.3); b.cyl(0.24, 0.24, 0.04, 8, 0xe8c968, -1.3, 0.16, 2.3);
  return { solid: b.build(), glow: g.build() };
}

// ── Market stall ─────────────────────────────────────────────────────────────
export function marketGeo() {
  const b = new Builder(341), g = new Builder(342), r = mulberry32(341);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(0.18, sz > 0 ? 2.45 : 3.05, 0.18, P.woodDark, sx * 2.35, 0, sz * 1.15);
  b.box(4.6, 0.95, 0.8, P.plank, 0, 0, 0.8, { face: 0.03 });
  for (let k = -3; k <= 3; k++) b.box(0.04, 0.95, 0.03, P.woodDark, k * 0.66, 0, 1.21);
  b.box(4.95, 0.1, 1.05, P.woodDark, 0, 0.95, 0.8);
  b.box(4.6, 1.5, 0.3, P.wood, 0, 0, -1.1); b.box(4.7, 0.08, 0.5, P.woodDark, 0, 1.5, -1.05); b.box(4.6, 0.08, 0.45, P.woodDark, 0, 2.15, -1.05);
  b.box(0.1, 0.7, 0.1, P.woodDark, -2.2, 1.5, -1.1); b.box(0.1, 0.7, 0.1, P.woodDark, 2.2, 1.5, -1.1);
  // striped awning + scalloped valance
  const n = 8, sw = 5.4 / n, tilt = 0.2;
  for (let k = 0; k < n; k++) {
    const x = -2.7 + sw * (k + 0.5), c = k % 2 ? 0xfaf4e6 : 0xe04a3c;
    b.box(sw, 0.08, 3.5, c, x, 2.74, 0.15, { rx: tilt, jit: 0.01 });
    b.box(sw, 0.3, 0.06, c, x, 2.18, 0.15 + 1.75 * Math.cos(tilt) + 0.02, { jit: 0.01 });
  }
  // produce crates on the counter and shelves
  const goods = [[0xf5811f, 0xe5352b], [0xe5352b, 0xdf2f2f], [0xf8d030, 0xf4c535], [0x6b2a96, 0x7a35a8], [0x58b046, 0x7cc44a], [0xf5861f, 0xf59a3f]];
  const produceCrate = (x, y, z, k, ry = 0) => {
    const s = new Builder(350 + k);
    s.box(0.72, 0.3, 0.5, P.woodLight, 0, 0, 0);
    s.box(0.76, 0.06, 0.54, P.woodDark, 0, 0.26, 0);
    for (let i = 0; i < 6; i++) s.ico(0.12, 0, goods[k % goods.length][i % 2], -0.24 + (i % 3) * 0.24, 0.36, -0.1 + Math.floor(i / 3) * 0.2 + r() * 0.03, { jit: 0.06 });
    b.geo(s.build(), x, y, z, { ry, rx: 0.12 });
  };
  produceCrate(-1.7, 1.06, 0.82, 0); produceCrate(-0.85, 1.06, 0.82, 1); produceCrate(1.7, 1.06, 0.82, 2);
  produceCrate(-1.5, 1.6, -1.02, 3); produceCrate(-0.5, 1.6, -1.02, 4); produceCrate(0.6, 1.6, -1.02, 5); produceCrate(1.55, 1.6, -1.02, 1);
  produceCrate(-1.0, 2.25, -1.02, 2); produceCrate(1.0, 2.25, -1.02, 0);
  // scale & cash box
  b.box(0.36, 0.14, 0.3, 0x3f93a8, 0.75, 1.05, 0.9); b.box(0.3, 0.05, 0.26, P.gold, 0.75, 1.19, 0.9);
  b.cyl(0.03, 0.03, 0.3, 5, P.metalDark, 0.1, 1.05, 0.9); b.box(0.5, 0.03, 0.05, P.metalDark, 0.1, 1.33, 0.9);
  b.cyl(0.11, 0.08, 0.04, 8, P.gold, -0.13, 1.2, 0.9); b.cyl(0.11, 0.08, 0.04, 8, P.gold, 0.33, 1.2, 0.9);
  // sign board (text plane is added by the world)
  b.box(0.1, 0.62, 0.1, P.woodDark, -1.1, 2.74, 0.5); b.box(0.1, 0.62, 0.1, P.woodDark, 1.1, 2.74, 0.5);
  b.box(2.9, 0.8, 0.12, P.woodLight, 0, 3.2, 0.5); b.box(3.02, 0.08, 0.16, P.woodDark, 0, 3.98, 0.5); b.box(3.02, 0.08, 0.16, P.woodDark, 0, 3.14, 0.5);
  // lantern
  b.box(0.05, 0.3, 0.05, 0x3b3d46, 2.35, 2.05, 1.5); g.box(0.24, 0.28, 0.24, 0xffffff, 2.35, 1.78, 1.5); b.box(0.3, 0.06, 0.3, 0x3b3d46, 2.35, 2.05, 1.5);
  b.box(0.06, 0.06, 0.4, 0x3b3d46, 2.35, 2.33, 1.33);
  // ground crates & sacks
  crate(b, -3.2, 0, 0.6, 0.3); crate(b, -3.3, 0.6, 0.55, -0.2, 0.8); barrel(b, 3.2, 0, 0.3); barrel(b, 3.35, 0, -0.55);
  b.ico(0.38, 0, 0xd8c08a, -3.2, 0.28, -0.5, { sy: 0.8 }); b.ico(0.34, 0, 0xcdb37c, -2.95, 0.26, -1.15, { sy: 0.85 });
  for (let i = 0; i < 3; i++) b.ball(0.26, 8, 5, 0xf5861f, 3.0 + (i % 2) * 0.5, 0.2, 1.1 + i * 0.36, { sy: 0.8, face: 0.05 });
  return { solid: b.build(), glow: g.build() };
}

// ── Well ─────────────────────────────────────────────────────────────────────
export function wellGeo() {
  const b = new Builder(361);
  b.cyl(1.0, 1.08, 0.78, 10, P.stone, 0, -0.05, 0, { face: 0.07 });
  b.cyl(1.1, 1.1, 0.14, 10, P.stoneDark, 0, 0.73, 0);
  b.cyl(0.8, 0.8, 0.03, 10, 0x3f9fd8, 0, 0.87, 0, { jit: 0 });
  for (const sx of [-1, 1]) b.box(0.16, 2.1, 0.16, P.woodDark, sx * 0.98, 0, 0);
  b.gable(1.6, 0.6, 2.4, P.woodDark, 0, 2.05, 0, { ry: Math.PI / 2 });
  roofSlabs(b, [[-1.05, -0.3], [0, 0.66], [1.05, -0.3]], 2.7, P.roofRed, 0, 2.08, 0, 0.12);
  b.cyl(0.06, 0.06, 2.0, 6, P.woodDark, 0, 0.78, 0, { rz: Math.PI / 2 });
  b.box(0.05, 0.3, 0.05, P.woodDark, 1.12, 1.6, 0); b.box(0.05, 0.05, 0.3, P.woodDark, 1.12, 1.56, 0.12);
  b.box(0.035, 0.66, 0.035, 0xe8dcc0, 0.15, 1.12, 0);
  b.cyl(0.17, 0.13, 0.26, 8, P.wood, 0.15, 0.9, 0); b.cyl(0.18, 0.18, 0.04, 8, P.metalDark, 0.15, 1.1, 0);
  return b.build();
}

// ── Windmill ─────────────────────────────────────────────────────────────────
export function windmillGeo() {
  const b = new Builder(371), g = new Builder(372);
  b.cyl(2.25, 2.5, 0.7, 8, P.stone, 0, -0.2, 0, { face: 0.06 });
  b.cyl(1.35, 2.05, 6.3, 8, 0xf3ebdc, 0, 0.5, 0, { face: 0.03 });
  b.cyl(1.47, 1.47, 0.26, 8, P.woodDark, 0, 6.7, 0);
  b.cone(1.8, 1.7, 8, P.roofRed, 0, 6.9, 0, { face: 0.04 });
  b.box(0.95, 1.8, 0.3, P.woodDark, 0, 0.5, 1.86, { rx: -0.11 });
  b.box(1.15, 0.14, 0.34, P.stoneDark, 0, 2.3, 1.72);
  for (const [y, z] of [[3.3, 1.63], [5.0, 1.43]]) { b.box(0.66, 0.8, 0.1, P.woodDark, 0, y, z, { rx: -0.11 }); g.box(0.46, 0.6, 0.1, 0xffffff, 0, y + 0.1, z + 0.04, { rx: -0.11 }); }
  b.cyl(0.2, 0.2, 1.3, 8, P.woodDark, 0, 5.75, 1.5, { rx: Math.PI / 2 });
  // blades (built around the hub, spin about local Z)
  const bl = new Builder(373), one = new Builder(374);
  one.box(0.14, 4.6, 0.1, P.woodDark, 0, 0.2, 0);
  one.box(1.0, 3.3, 0.04, 0xfaf3e3, 0.57, 1.3, -0.01, { face: 0.03 });
  for (let k = 0; k < 5; k++) one.box(1.0, 0.07, 0.07, P.wood, 0.57, 1.3 + k * 0.8, 0.02);
  one.box(0.07, 3.3, 0.07, P.wood, 1.07, 1.3, 0.02);
  const og = one.build();
  for (let k = 0; k < 4; k++) bl.geo(og, 0, 0, 0, { rz: (k * Math.PI) / 2 });
  bl.cyl(0.32, 0.32, 0.3, 8, P.roofRed, 0, -0.15, 0.1, { rx: Math.PI / 2 });
  return { solid: b.build(), glow: g.build(), blades: bl.build(), hub: [0, 6.4, 2.25] };
}

// ── Dock & boat ──────────────────────────────────────────────────────────────
export function dockGeo(dk) {
  const b = new Builder(381), g = new Builder(382), r = mulberry32(381);
  for (let z = dk.z0; z < dk.z1; z += 0.5) b.box(dk.w + (r() - 0.5) * 0.12, 0.1, 0.44, r() > 0.5 ? P.plank : 0xb98a58, dk.x, dk.y - 0.1, z + 0.25, { jit: 0.06 });
  for (let z = dk.z0 + 1.2; z < dk.z1; z += 2.8) for (const sx of [-1, 1]) {
    b.cyl(0.15, 0.15, 3.2, 6, P.woodDark, dk.x + sx * (dk.w / 2 + 0.05), -2.6, z);
    b.cyl(0.18, 0.18, 0.08, 6, 0xe8dcc0, dk.x + sx * (dk.w / 2 + 0.05), 0.5, z);
  }
  for (const sx of [-1, 1]) b.box(0.12, 0.12, dk.z1 - dk.z0, P.woodDark, dk.x + sx * (dk.w / 2 - 0.05), dk.y - 0.26, (dk.z0 + dk.z1) / 2);
  // lantern post at the end
  const ex = dk.x - dk.w / 2 + 0.25, ez = dk.z1 - 0.5;
  b.box(0.14, 2.3, 0.14, 0x3b3d46, ex, dk.y, ez); b.box(0.5, 0.07, 0.07, 0x3b3d46, ex + 0.2, dk.y + 2.2, ez);
  g.box(0.26, 0.3, 0.26, 0xffffff, ex + 0.4, dk.y + 1.84, ez); b.box(0.32, 0.06, 0.32, 0x3b3d46, ex + 0.4, dk.y + 2.14, ez);
  // crates & rope coil
  crate(b, dk.x + 0.75, dk.y, dk.z1 - 1.3, 0.4, 0.8);
  b.cyl(0.3, 0.3, 0.12, 8, 0xd9c79a, dk.x - 0.8, dk.y, dk.z1 - 3.2);
  b.cyl(0.18, 0.2, 0.3, 6, P.metalDark, dk.x + dk.w / 2 - 0.3, dk.y, dk.z1 - 3.6);
  return { solid: b.build(), glow: g.build(), lamp: [ex + 0.4, dk.y + 2.0, ez] };
}
export function boatGeo() {
  const b = new Builder(391);
  b.add(new THREE.SphereGeometry(1, 8, 4, 0, TAU, Math.PI / 2, Math.PI / 2), 0xfaf4e6, 0, 0.1, 0, { sx: 0.78, sy: 0.62, sz: 1.7, face: 0.03 });
  b.cyl(1, 1, 0.07, 8, 0xd0483a, 0, 0.07, 0, { sx: 0.8, sz: 1.72 });
  b.cyl(0.88, 0.88, 0.05, 8, 0xb98a58, 0, 0.12, 0, { sx: 0.74, sz: 1.62 });
  b.box(1.2, 0.09, 0.3, P.woodLight, 0, 0.17, 0.5); b.box(1.25, 0.09, 0.3, P.woodLight, 0, 0.17, -0.5);
  b.box(0.06, 0.06, 1.7, P.wood, 0.72, 0.2, 0.2, { ry: 0.5, rx: 0.2 }); b.box(0.2, 0.03, 0.4, P.wood, 1.05, 0.03, 0.82, { ry: 0.5 });
  b.box(0.06, 0.06, 1.7, P.wood, -0.72, 0.2, 0.2, { ry: -0.5, rx: 0.2 }); b.box(0.2, 0.03, 0.4, P.wood, -1.05, 0.03, 0.82, { ry: -0.5 });
  return b.build();
}
export function buoyGeo() {
  const b = new Builder(395);
  b.cyl(0.36, 0.42, 0.5, 8, 0xe04a3c, 0, -0.1, 0); b.cyl(0.37, 0.37, 0.14, 8, 0xfaf4e6, 0, 0.1, 0, { jit: 0 });
  b.cyl(0.05, 0.05, 0.7, 5, 0x3b3d46, 0, 0.4, 0); b.ico(0.11, 0, 0xffd23f, 0, 1.15, 0);
  return b.build();
}

// ── Small props ──────────────────────────────────────────────────────────────
export function crate(b, x, y, z, ry = 0, s = 1) {
  const c = new Builder(401);
  c.box(0.7, 0.6, 0.7, P.woodLight, 0, 0, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) c.box(0.09, 0.62, 0.09, P.woodDark, sx * 0.33, 0, sz * 0.33);
  c.box(0.74, 0.07, 0.74, P.woodDark, 0, 0.56, 0); c.box(0.74, 0.07, 0.74, P.woodDark, 0, 0, 0);
  b.geo(c.build(), x, y, z, { ry, s });
}
export function barrel(b, x, y, z) {
  b.cyl(0.3, 0.26, 0.4, 8, P.wood, x, y, z); b.cyl(0.26, 0.3, 0.4, 8, P.wood, x, y + 0.4, z);
  b.cyl(0.315, 0.315, 0.05, 8, P.metalDark, x, y + 0.38, z, { jit: 0 }); b.cyl(0.28, 0.28, 0.05, 8, P.metalDark, x, y + 0.08, z, { jit: 0 }); b.cyl(0.28, 0.28, 0.05, 8, P.metalDark, x, y + 0.68, z, { jit: 0 });
}
export function hayBale(b, x, y, z, ry = 0, s = 1) {
  const c = new Builder(411);
  c.cyl(0.55, 0.55, 1.0, 10, 0xe6bf57, 0, 0.05, 0, { rz: Math.PI / 2, face: 0.05 });
  for (const sx of [-0.3, 0.3]) c.cyl(0.565, 0.565, 0.07, 10, 0xc79a3c, sx, 0.515, 0, { rz: Math.PI / 2, jit: 0 });
  b.geo(c.build(), x, y, z, { ry, s });
}
export function squareBale(b, x, y, z, ry = 0) {
  const c = new Builder(421);
  c.box(1.1, 0.55, 0.62, 0xe6bf57, 0, 0, 0, { face: 0.05 });
  for (const sx of [-0.3, 0.3]) c.box(0.06, 0.57, 0.64, 0xc79a3c, sx, 0, 0, { jit: 0 });
  b.geo(c.build(), x, y, z, { ry });
}
export function woodpile(b, x, y, z) {
  const rows = [3, 2, 1];
  rows.forEach((n, row) => { for (let k = 0; k < n; k++) {
    const zz = z + (k - (n - 1) / 2) * 0.46;
    b.cyl(0.22, 0.22, 1.3, 7, P.woodDark, x, y - 0.43 + row * 0.38, zz, { rz: Math.PI / 2, face: 0.04 });
    b.cyl(0.18, 0.18, 1.32, 7, 0xe2c08c, x, y - 0.44 + row * 0.38, zz, { rz: Math.PI / 2, jit: 0.02 });
  } });
}
export function benchGeo() {
  const b = new Builder(431);
  b.box(1.5, 0.08, 0.45, P.woodLight, 0, 0.42, 0); b.box(1.5, 0.42, 0.07, P.woodLight, 0, 0.6, -0.22, { rx: -0.15 });
  for (const sx of [-1, 1]) { b.box(0.09, 0.42, 0.4, P.woodDark, sx * 0.62, 0, 0); b.box(0.09, 0.6, 0.08, P.woodDark, sx * 0.62, 0.42, -0.22, { rx: -0.15 }); }
  return b.build();
}
export function lampGeo() {
  const b = new Builder(441), g = new Builder(442);
  b.box(0.34, 0.28, 0.34, 0x3b3d46, 0, 0, 0); b.box(0.13, 2.9, 0.13, 0x3b3d46, 0, 0.2, 0);
  b.box(0.7, 0.08, 0.08, 0x3b3d46, 0.3, 3.0, 0); b.box(0.05, 0.2, 0.05, 0x3b3d46, 0.58, 2.8, 0);
  b.box(0.36, 0.07, 0.36, 0x3b3d46, 0.58, 2.76, 0); g.box(0.28, 0.34, 0.28, 0xffffff, 0.58, 2.42, 0); b.box(0.3, 0.05, 0.3, 0x3b3d46, 0.58, 2.38, 0);
  return { solid: b.build(), glow: g.build(), light: [0.58, 2.5, 0] };
}
export function scarecrowGeo() {
  const b = new Builder(451);
  b.box(0.1, 1.95, 0.1, P.woodDark, 0, 0, 0); b.box(1.5, 0.09, 0.09, P.woodDark, 0, 1.28, 0);
  b.box(0.62, 0.7, 0.3, 0x4a90c2, 0, 0.78, 0); b.box(0.64, 0.12, 0.32, 0x3b78a8, 0, 0.98, 0, { jit: 0 }); b.box(0.12, 0.7, 0.32, 0x3b78a8, 0, 0.78, 0, { jit: 0 });
  for (const sx of [-1, 1]) { b.box(0.5, 0.2, 0.22, 0x4a90c2, sx * 0.5, 1.22, 0); b.box(0.2, 0.14, 0.14, P.straw, sx * 0.82, 1.25, 0); }
  for (let k = 0; k < 5; k++) b.box(0.08, 0.22, 0.08, P.straw, -0.24 + k * 0.12, 0.6, 0.04, { rz: (k - 2) * 0.12 });
  b.box(0.4, 0.4, 0.38, 0xddc38d, 0, 1.46, 0);
  b.box(0.07, 0.07, 0.02, 0x2a2018, -0.1, 1.68, 0.195, { jit: 0 }); b.box(0.07, 0.07, 0.02, 0x2a2018, 0.1, 1.68, 0.195, { jit: 0 });
  b.box(0.18, 0.03, 0.02, 0x2a2018, 0, 1.56, 0.195, { jit: 0 }); b.cone(0.04, 0.14, 4, 0xf5811f, 0, 1.57, 0.26, { rx: Math.PI / 2 });
  b.cyl(0.42, 0.42, 0.04, 10, 0xc99a4a, 0, 1.86, 0); b.cyl(0.2, 0.25, 0.22, 10, 0xb98a3f, 0, 1.9, 0);
  return b.build();
}
export function signPostGeo(w = 2.1, h = 1.1) {
  const b = new Builder(461);
  b.box(0.14, 1.9, 0.14, P.woodDark, -w / 2 + 0.2, 0, -0.08); b.box(0.14, 1.9, 0.14, P.woodDark, w / 2 - 0.2, 0, -0.08);
  b.box(w, h, 0.1, P.woodLight, 0, 0.8, 0, { face: 0.03 });
  b.box(w + 0.1, 0.08, 0.14, P.woodDark, 0, 0.8 + h, 0); b.box(w + 0.1, 0.08, 0.14, P.woodDark, 0, 0.76, 0);
  return b.build();
}
export function plotSignGeo() {
  const b = new Builder(471);
  b.box(0.12, 1.25, 0.12, P.woodDark, 0, 0, -0.07);
  b.box(1.3, 0.8, 0.09, P.woodLight, 0, 0.75, 0, { face: 0.03 });
  b.box(1.38, 0.07, 0.12, P.woodDark, 0, 1.52, 0);
  return b.build();
}
export function wheelbarrowGeo() {
  const b = new Builder(481);
  b.prism([[-0.5, 0.35], [0.5, 0.35], [0.36, 0], [-0.36, 0]].reverse(), 0.9, 0xd0483a, 0, 0.32, 0);
  b.cyl(0.22, 0.22, 0.09, 10, 0x3b3d46, 0, 0.175, 0.68, { rz: Math.PI / 2 });
  for (const sx of [-1, 1]) { b.box(0.06, 0.06, 1.5, P.woodDark, sx * 0.3, 0.36, -0.35, { rx: -0.12 }); b.box(0.06, 0.34, 0.06, P.woodDark, sx * 0.3, 0, -0.45); }
  b.ball(0.24, 8, 5, 0xf5861f, -0.12, 0.72, 0.1, { sy: 0.8 }); b.ball(0.2, 8, 5, 0xf59a3f, 0.2, 0.7, -0.12, { sy: 0.8 }); b.ico(0.15, 0, 0xe5352b, 0.14, 0.68, 0.24);
  return b.build();
}
/** Fence rails + posts along a poly-line, merged into builder b. */
export function fenceLine(b, x0, z0, x1, z1) {
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 1.7)), ang = Math.atan2(x1 - x0, z1 - z0);
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
    b.box(0.17, 1.0, 0.17, P.woodLight, x, -0.05, z, { ry: ang });
    b.box(0.21, 0.06, 0.21, P.woodDark, x, 0.95, z, { ry: ang });
  }
  const seg = len / n;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
    b.box(0.07, 0.12, seg, 0xcfa56e, x, 0.32, z, { ry: ang });
    b.box(0.07, 0.12, seg, 0xcfa56e, x, 0.68, z, { ry: ang });
  }
}
export function gateGeo() {
  const b = new Builder(491);
  b.box(0.2, 1.3, 0.2, P.woodDark, 0, -0.05, 0); b.box(0.26, 0.08, 0.26, P.woodDark, 0, 1.25, 0);
  // open gate leaf swung out
  for (const y of [0.3, 0.6, 0.9]) b.box(0.07, 0.1, 2.0, 0xcfa56e, 0, y, 1.05);
  b.box(0.08, 0.8, 0.1, P.woodDark, 0, 0.25, 2.0); b.box(0.06, 0.1, 2.1, P.woodDark, 0, 0.56, 1.05, { rx: 0.3 });
  return b.build();
}
