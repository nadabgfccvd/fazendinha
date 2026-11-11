// Procedural low-poly models: crops, produce, tools, people, animals, trees.
// No external assets — everything is built from coloured primitives.

import * as THREE from 'three';
import { Builder } from './geo.js';
import { M } from './materials.js';
import { TAU, mulberry32 } from './utils.js';
import { goodsBuilders } from './models-goods.js';
import { fishBuilders } from './models-fish.js';

export const P = {
  leaf: 0x4fa83d, leafDark: 0x35873a, leafLight: 0x7cc44a, pine: 0x2f8058, pineDark: 0x256a4b,
  wood: 0xb5814e, woodDark: 0x7d5230, woodLight: 0xd8ab72, plank: 0xc99a62,
  stone: 0xaaa69d, stoneDark: 0x817e78, white: 0xf7f2e8, cream: 0xf4e6c8,
  roofRed: 0xc5523c, barnRed: 0xb93b32, barnDark: 0x8f2b26, slate: 0x57525f, teal: 0x3f93a8,
  skin: 0xf3c9a3, hair: 0x6b4226, denim: 0x3f62b5, shirt: 0xe2553d, straw: 0xecc66a, boot: 0x5c3d2a,
  metal: 0x9aa3ad, metalDark: 0x5d646d, gold: 0xf5c12e, red: 0xe23d32, soil: 0x8a5a3a,
};

// ─────────────────────────────────────────────────────────────────────────────
//  Crops — four growth stages each (0 sprout … 3 ripe)
// ─────────────────────────────────────────────────────────────────────────────
function sprout(b, x, z, h = 0.14) {
  b.box(0.035, h, 0.035, P.leafLight, x, 0, z);
  b.box(0.13, 0.025, 0.07, P.leaf, x - 0.055, h - 0.01, z, { rz: 0.55 });
  b.box(0.13, 0.025, 0.07, P.leafLight, x + 0.055, h - 0.01, z, { rz: -0.55 });
}

/** A leaf/blade leaning outward from (x, z) in direction a. */
function blade(b, x, y, z, a, len, width, tilt, color) {
  const off = Math.sin(tilt) * len * 0.5;
  b.cone(width, len, 4, color, x + Math.sin(a) * off, y - (1 - Math.cos(tilt)) * len * 0.5, z + Math.cos(a) * off, { rx: tilt, ry: a, order: 'YXZ', sz: 0.35 });
}

const cropBuilders = {
  wheat(b, st, r) {
    const H = [0, 0.4, 0.68, 0.8][st];
    const stalk = [0, 0x86c440, 0xa9c53e, 0xdba624][st], ear = st === 3 ? 0xf4c535 : 0xbfcf4d;
    for (let ix = -1; ix <= 1; ix++) for (let iz = -1; iz <= 1; iz++) {
      const x = ix * 0.4 + (r() - 0.5) * 0.14, z = iz * 0.4 + (r() - 0.5) * 0.14;
      if (st === 0) { sprout(b, x, z, 0.09 + r() * 0.06); continue; }
      for (let k = 0; k < 2; k++) {
        const h = H * (0.82 + r() * 0.36), lx = (r() - 0.5) * 0.34, lz = (r() - 0.5) * 0.34;
        const ox = x + (k ? 0.08 : -0.06), oz = z + (k ? -0.05 : 0.06);
        b.box(0.04, h, 0.04, stalk, ox + lx * h * 0.5, 0, oz + lz * h * 0.5, { rz: -lx, rx: lz });
        if (st >= 2) b.box(0.09, 0.22, 0.09, ear, ox + lx * (h + 0.06), h - 0.05, oz + lz * (h + 0.06), { rz: -lx, rx: lz });
      }
    }
  },
  carrot(b, st, r) {
    for (const [px, pz] of [[-0.3, -0.3], [0.32, -0.27], [-0.28, 0.32], [0.3, 0.3]]) {
      const x = px + (r() - 0.5) * 0.1, z = pz + (r() - 0.5) * 0.1;
      if (st === 0) { sprout(b, x, z, 0.1 + r() * 0.05); continue; }
      const h = [0, 0.24, 0.38, 0.44][st], n = st + 3;
      for (let k = 0; k < n; k++) blade(b, x, 0.03, z, (k / n) * TAU + r(), h * (0.8 + r() * 0.4), 0.055, 0.3 + r() * 0.4, k % 2 ? P.leaf : 0x5cba48);
      if (st === 3) b.cyl(0.1, 0.115, 0.11, 6, 0xf5811f, x, 0, z);
      else if (st === 2) b.cyl(0.06, 0.07, 0.06, 6, 0xf59a3f, x, 0, z);
    }
  },
  tomato(b, st, r) {
    if (st === 0) { sprout(b, 0, 0, 0.16); return; }
    const s = [0, 0.5, 0.85, 1][st];
    b.box(0.05, 0.95 * s + 0.2, 0.05, P.woodLight, 0.16, 0, -0.14);
    b.cyl(0.035, 0.05, 0.5 * s, 5, P.leafDark, 0, 0, 0);
    b.ico(0.36 * s, 0, P.leaf, 0, 0.42 * s, 0, { face: 0.08, sy: 0.9, ry: r() * 3 });
    b.ico(0.28 * s, 0, P.leafLight, 0.13 * s, 0.74 * s, 0.05 * s, { face: 0.08, ry: r() * 3 });
    b.ico(0.24 * s, 0, P.leafDark, -0.16 * s, 0.62 * s, -0.1 * s, { face: 0.08, ry: r() * 3 });
    if (st >= 2) for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + r() * 0.5, rad = (0.3 + r() * 0.08) * s, y = (0.22 + (k % 3) * 0.24 + r() * 0.06) * s;
      b.ico(st === 3 ? 0.105 : 0.065, 0, st === 3 ? 0xe5352b : 0xa5cf5a, Math.sin(a) * rad, y, Math.cos(a) * rad, { jit: 0.05 });
    }
  },
  corn(b, st, r) {
    for (const [px, pz] of [[-0.27, 0.22], [0.27, -0.22]]) {
      const x = px, z = pz;
      if (st === 0) { sprout(b, x, z, 0.15); continue; }
      const h = [0, 0.6, 1.15, 1.45][st] * (0.92 + r() * 0.16);
      b.cyl(0.035, 0.055, h, 5, 0x79b441, x, 0, z);
      const nl = [0, 3, 5, 6][st];
      for (let k = 0; k < nl; k++) {
        const a = k * 2.4 + r(), y = h * (0.18 + (0.7 * k) / nl), len = 0.42 + r() * 0.22;
        b.box(0.1, 0.02, len, k % 2 ? 0x8cc63f : 0x7ab83a, x + Math.sin(a) * len * 0.42, y + 0.05, z + Math.cos(a) * len * 0.42, { ry: a, rx: 0.55, order: 'YXZ' });
      }
      if (st >= 2) b.cone(0.05, 0.24, 5, 0xe8d58a, x, h - 0.02, z);
      if (st === 3) for (let k = 0; k < 2; k++) {
        const a = k * 3.3 + px * 4, y = h * (0.42 + k * 0.2);
        b.cyl(0.055, 0.08, 0.3, 6, 0xf8d030, x + Math.sin(a) * 0.1, y, z + Math.cos(a) * 0.1, { ry: a, rx: 0.4, order: 'YXZ' });
        b.box(0.11, 0.2, 0.03, 0x8cc63f, x + Math.sin(a) * 0.16, y - 0.03, z + Math.cos(a) * 0.16, { ry: a, rx: 0.55, order: 'YXZ' });
      }
    }
  },
  strawberry(b, st, r) {
    if (st === 0) { sprout(b, -0.1, 0, 0.1); sprout(b, 0.18, 0.12, 0.08); return; }
    const s = [0, 0.55, 0.9, 1][st];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + r() * 0.4, rad = 0.26 * s;
      b.ico(0.21 * s, 0, k % 2 ? P.leaf : P.leafDark, Math.sin(a) * rad, 0.12 * s, Math.cos(a) * rad, { sy: 0.45, face: 0.07, ry: a });
    }
    b.ico(0.23 * s, 0, P.leafLight, 0, 0.21 * s, 0, { sy: 0.55, face: 0.06 });
    if (st === 2) for (let k = 0; k < 4; k++) {
      const a = k * 1.7 + 0.4;
      b.box(0.09, 0.03, 0.09, 0xffffff, Math.sin(a) * 0.22, 0.27, Math.cos(a) * 0.22, { ry: a });
      b.box(0.04, 0.045, 0.04, 0xf7d23a, Math.sin(a) * 0.22, 0.275, Math.cos(a) * 0.22);
    }
    if (st === 3) for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + 0.5, rad = 0.43 + (k % 2) * 0.06;
      b.cone(0.085, 0.15, 6, 0xe8312f, Math.sin(a) * rad, 0.03, Math.cos(a) * rad, { rx: Math.PI, jit: 0.05 });
      b.box(0.1, 0.03, 0.1, 0x4fa83d, Math.sin(a) * rad, 0.17, Math.cos(a) * rad, { ry: a });
    }
  },
  eggplant(b, st, r) {
    if (st === 0) { sprout(b, 0, 0, 0.16); return; }
    const s = [0, 0.5, 0.85, 1][st];
    b.cyl(0.035, 0.05, 0.55 * s, 5, 0x5a8f3c, 0, 0, 0);
    b.ico(0.34 * s, 0, 0x5aa648, 0, 0.5 * s, 0, { face: 0.08, sy: 0.75, ry: r() * 3 });
    b.ico(0.26 * s, 0, 0x74b955, 0.14 * s, 0.76 * s, -0.04 * s, { face: 0.08, sy: 0.8, ry: r() * 3 });
    b.ico(0.24 * s, 0, 0x4c9a45, -0.16 * s, 0.68 * s, 0.1 * s, { face: 0.08, sy: 0.8, ry: r() * 3 });
    if (st === 2) for (let k = 0; k < 3; k++) { const a = k * 2.1 + 0.3; b.box(0.09, 0.03, 0.09, 0xc59be8, Math.sin(a) * 0.3, 0.55 + k * 0.08, Math.cos(a) * 0.3, { ry: a }); }
    if (st === 3) for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + 0.6, rad = 0.36;
      b.ico(0.095, 1, 0x6b2a96, Math.sin(a) * rad, 0.3 + (k % 2) * 0.12, Math.cos(a) * rad, { sy: 1.9, jit: 0.05 });
      b.box(0.1, 0.045, 0.1, 0x4c9a45, Math.sin(a) * rad, 0.455 + (k % 2) * 0.12, Math.cos(a) * rad, { ry: a });
    }
  },
  pumpkin(b, st, r) {
    if (st === 0) { sprout(b, 0, 0, 0.13); return; }
    const s = [0, 0.55, 0.85, 1][st];
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU + 0.3 + r() * 0.3, rad = 0.46 * s;
      b.box(0.035, 0.035, rad, P.leafDark, Math.sin(a) * rad * 0.5, 0.01, Math.cos(a) * rad * 0.5, { ry: a });
      b.ico(0.2 * s, 0, k % 2 ? P.leafDark : P.leaf, Math.sin(a) * rad, 0.08, Math.cos(a) * rad, { sy: 0.3, face: 0.07, ry: a });
    }
    const R = [0, 0.1, 0.23, 0.36][st], c = [0, 0x93b34c, 0xdfa232, 0xf5861f][st];
    b.ball(R, 8, 5, c, 0, R * 0.74, 0, { sy: 0.8, face: 0.05 });
    b.cyl(0.03, 0.05, 0.12, 5, 0x6d8b3a, 0.01, R * 1.48, 0, { rz: 0.3 });
  },
  sunflower(b, st, r) {
    if (st === 0) { sprout(b, 0, 0, 0.16); return; }
    const h = [0, 0.55, 1.1, 1.5][st];
    b.cyl(0.035, 0.055, h, 5, 0x5d9e3a, 0, 0, 0);
    const nl = st + 1;
    for (let k = 0; k < nl; k++) {
      const a = k * 2.6 + 0.5, y = h * (0.25 + (0.5 * k) / nl);
      b.ico(0.17, 0, k % 2 ? P.leaf : 0x5cb244, Math.sin(a) * 0.17, y, Math.cos(a) * 0.17, { sy: 0.22, sx: 0.8, ry: a, rx: 0.3, order: 'YXZ', face: 0.06 });
    }
    if (st === 2) b.ico(0.11, 0, 0x86b53e, 0, h + 0.05, 0.03);
    if (st === 3) b.geo(sunflowerHead(), 0, h + 0.03, 0.07, { rx: -0.3 });
  },
};

function sunflowerHead() {
  const hb = new Builder(5);
  hb.cyl(0.17, 0.17, 0.07, 10, 0x5a3a20, 0, -0.035, 0.035, { rx: Math.PI / 2 });
  hb.cyl(0.11, 0.11, 0.03, 8, 0x7a5230, 0, -0.015, 0.085, { rx: Math.PI / 2 });
  for (let k = 0; k < 13; k++) {
    const a = (k / 13) * TAU;
    hb.box(0.1, 0.21, 0.025, k % 2 ? 0xfdd231 : 0xf9be1e, Math.sin(a) * 0.255, Math.cos(a) * 0.255 - 0.105, 0.01, { rz: -a });
  }
  hb.box(0.2, 0.05, 0.05, 0x5d9e3a, 0, -0.03, -0.05);
  return hb.build();
}

const cropCache = new Map();
/** Shared geometry for a crop at a growth stage (0..3). */
export function cropGeometry(id, stage) {
  const key = id + stage;
  if (!cropCache.has(key)) {
    const b = new Builder(id.length * 31 + stage * 7 + 3);
    cropBuilders[id](b, stage, mulberry32(id.charCodeAt(0) * 17 + stage));
    cropCache.set(key, b.build());
  }
  return cropCache.get(key);
}

// ─────────────────────────────────────────────────────────────────────────────
//  Produce & item models (used for icons and the fly-to-backpack effect)
// ─────────────────────────────────────────────────────────────────────────────
const itemBuilders = {
  wheat(b) {
    for (let k = -3; k <= 3; k++) {
      b.box(0.045, 0.8, 0.045, 0xdba624, k * 0.07, 0, (k % 2) * 0.03, { rz: -k * 0.12 });
      b.box(0.11, 0.3, 0.11, 0xf4c535, k * 0.13, 0.62, (k % 2) * 0.03, { rz: -k * 0.12 });
    }
    b.box(0.34, 0.09, 0.14, 0xc0563f, 0, 0.26, 0);
  },
  carrot(b) {
    b.cone(0.19, 0.78, 7, 0xf5811f, 0, 0, 0, { rx: Math.PI });
    b.cyl(0.19, 0.19, 0.04, 7, 0xe06f12, 0, 0.78, 0);
    for (let k = 0; k < 5; k++) blade(b, 0, 0.8, 0, k * 1.3, 0.42, 0.07, 0.35, k % 2 ? P.leaf : 0x5cba48);
  },
  tomato(b) {
    b.ico(0.36, 1, 0xe5352b, 0, 0.34, 0, { sy: 0.9 });
    for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; b.box(0.07, 0.03, 0.2, 0x3f9a3a, Math.sin(a) * 0.1, 0.65, Math.cos(a) * 0.1, { ry: a, rx: 0.25, order: 'YXZ' }); }
    b.cyl(0.03, 0.035, 0.11, 5, 0x3f9a3a, 0, 0.66, 0);
  },
  corn(b) {
    b.cyl(0.1, 0.17, 0.7, 7, 0xf8d030, 0, 0.1, 0);
    b.cone(0.1, 0.12, 7, 0xf8d030, 0, 0.8, 0);
    for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU + 0.4; b.box(0.22, 0.5, 0.04, k % 2 ? 0x8cc63f : 0x79b441, Math.sin(a) * 0.17, 0.0, Math.cos(a) * 0.17, { ry: a, rx: 0.3, order: 'YXZ' }); }
    b.cyl(0.06, 0.06, 0.12, 6, 0x79b441, 0, 0, 0);
  },
  strawberry(b) {
    b.cone(0.3, 0.52, 7, 0xe8312f, 0, 0, 0, { rx: Math.PI });
    b.ico(0.3, 1, 0xe8312f, 0, 0.5, 0, { sy: 0.45 });
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; b.box(0.08, 0.03, 0.2, 0x4fa83d, Math.sin(a) * 0.12, 0.62, Math.cos(a) * 0.12, { ry: a, rx: 0.3, order: 'YXZ' }); }
    b.cyl(0.025, 0.03, 0.1, 5, 0x3f9a3a, 0, 0.63, 0);
    for (let k = 0; k < 9; k++) { const a = k * 2.4, y = 0.16 + (k % 3) * 0.13, rr = y * 0.55 + 0.012; b.box(0.03, 0.04, 0.03, 0xffe08a, Math.sin(a) * rr, y, Math.cos(a) * rr); }
  },
  eggplant(b) {
    b.ico(0.24, 1, 0x6b2a96, 0, 0.3, 0, { sy: 1.25 });
    b.ico(0.19, 1, 0x7a35a8, 0, 0.56, 0, { sy: 1.1 });
    for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; b.box(0.09, 0.035, 0.2, 0x4c9a45, Math.sin(a) * 0.1, 0.74, Math.cos(a) * 0.1, { ry: a, rx: 0.5, order: 'YXZ' }); }
    b.cyl(0.035, 0.045, 0.14, 5, 0x4c9a45, 0, 0.76, 0, { rz: 0.2 });
  },
  pumpkin(b) {
    b.ball(0.42, 8, 6, 0xf5861f, 0, 0.32, 0, { sy: 0.78, face: 0.05 });
    b.cyl(0.04, 0.07, 0.16, 5, 0x6d8b3a, 0.01, 0.62, 0, { rz: 0.3 });
  },
  sunflower(b) { b.geo(sunflowerHead(), 0, 0.4, 0, { s: 1.5 }); },
  apple(b) {
    b.ico(0.34, 1, 0xdf2f2f, 0, 0.34, 0, { sy: 0.92 });
    b.cyl(0.025, 0.03, 0.15, 5, P.woodDark, 0, 0.6, 0, { rz: 0.2 });
    b.ico(0.11, 0, P.leaf, 0.12, 0.7, 0, { sy: 0.3, rz: -0.5 });
  },
  egg(b) { b.ico(0.3, 2, 0xfff3dc, 0, 0.38, 0, { sy: 1.28, jit: 0 }); },
  milk(b) {
    b.cyl(0.2, 0.2, 0.46, 10, 0xffffff, 0, 0, 0, { jit: 0 });
    b.cyl(0.11, 0.2, 0.14, 10, 0xf4f4f4, 0, 0.46, 0, { jit: 0 });
    b.cyl(0.11, 0.11, 0.1, 10, 0xf4f4f4, 0, 0.6, 0, { jit: 0 });
    b.cyl(0.125, 0.125, 0.06, 10, 0x4a90e2, 0, 0.7, 0);
    b.cyl(0.205, 0.205, 0.18, 10, 0x6fb1f2, 0, 0.14, 0);
  },
  wool(b) {
    const r = mulberry32(8);
    b.ico(0.3, 1, 0xfbf7ee, 0, 0.32, 0, { jit: 0 });
    for (let k = 0; k < 9; k++) { const a = k * 2.4, y = 0.16 + r() * 0.4; b.ico(0.17, 0, k % 2 ? 0xfbf7ee : 0xeee7d8, Math.sin(a) * 0.22, y, Math.cos(a) * 0.22, { jit: 0 }); }
  },
  sprinkler(b) { sprinklerBase(b); b.geo(sprinklerHeadGeometry(), 0, 0.42, 0); },
  shovel(b) { b.geo(toolGeometry('shovel'), 0, 1.25, 0, { rx: Math.PI / 2, rz: 0.4, order: 'ZXY' }); },
  rod(b) {
    b.box(0.11, 0.5, 0.11, 0x8a4b2a, -0.42, 0, 0, { rz: -0.62 });
    b.box(0.07, 1.75, 0.07, P.woodLight, 0.2, 0.2, 0, { rz: -0.62 });
    b.cyl(0.12, 0.12, 0.1, 8, P.metalDark, -0.3, 0.42, 0.08, { rx: Math.PI / 2 });
    b.box(0.025, 0.95, 0.025, 0xcfe0ee, 0.72, 0.62, 0);
    b.ico(0.13, 1, 0xe2463a, 0.72, 0.56, 0, { jit: 0 }); b.ico(0.13, 1, 0xffffff, 0.72, 0.66, 0, { sy: 0.62, jit: 0 });
  },
  boots(b) {
    for (const s of [-1, 1]) {
      b.box(0.24, 0.5, 0.28, 0x8a4b2a, s * 0.2, 0.1, -0.06);
      b.box(0.24, 0.2, 0.5, 0x8a4b2a, s * 0.2, 0, 0.04);
      b.box(0.26, 0.06, 0.52, 0x4a2c1a, s * 0.2, -0.04, 0.04);
      b.box(0.26, 0.08, 0.3, 0xf5c12e, s * 0.2, 0.52, -0.06);
      b.box(0.04, 0.2, 0.3, 0xffffff, s * 0.33, 0.2, -0.1, { rx: 0.5 });
    }
  },
  plot(b) {
    b.box(1, 0.12, 1, 0x9a6a44, 0, 0, 0);
    for (let i = -1; i <= 1; i++) b.box(0.9, 0.06, 0.16, 0x7d5234, 0, 0.12, i * 0.3);
    sprout(b, -0.2, 0.0, 0.3); sprout(b, 0.25, 0.3, 0.24); sprout(b, 0.2, -0.3, 0.26);
  },
  slots(b) {   // "workshop tools": a toolbox with a hammer
    b.box(0.9, 0.42, 0.5, 0xd9453a, 0, 0, 0); b.box(0.94, 0.1, 0.54, 0xb5362c, 0, 0.42, 0);
    b.box(0.5, 0.06, 0.08, 0x3b3d46, 0, 0.66, 0); for (const x of [-0.24, 0.24]) b.box(0.06, 0.16, 0.08, 0x3b3d46, x, 0.52, 0);
    b.box(0.12, 0.1, 0.03, P.gold, 0, 0.22, 0.26);
    b.box(0.07, 0.7, 0.07, P.woodLight, 0.62, 0.02, 0.1, { rz: -0.5 }); b.box(0.3, 0.14, 0.14, 0x8f98a3, 0.8, 0.6, 0.1, { rz: -0.5 });
  },
  statue(b) { statueParts(b); },
  lighthouse(b) {
    b.ico(0.5, 0, 0x8f8c87, 0, 0.1, 0, { sx: 1.7, sy: 0.5, sz: 1.5, noise: 0.08, face: 0.08 });
    b.cyl(0.2, 0.32, 1.25, 8, 0xfaf4e6, 0, 0.25, 0, { jit: 0 });
    b.cyl(0.275, 0.3, 0.22, 8, 0xd9453a, 0, 0.45, 0, { jit: 0 }); b.cyl(0.235, 0.255, 0.22, 8, 0xd9453a, 0, 0.95, 0, { jit: 0 });
    b.cyl(0.3, 0.3, 0.05, 8, 0x55595f, 0, 1.5, 0); b.cyl(0.16, 0.16, 0.24, 8, 0xffe58a, 0, 1.55, 0, { jit: 0 }); b.cone(0.24, 0.24, 8, 0xd9453a, 0, 1.79, 0);
  },
  frames(b) {
    b.box(1, 0.1, 0.8, 0x9a6a44, 0, 0, 0);
    sprout(b, -0.22, 0.05, 0.3); sprout(b, 0.22, -0.05, 0.28);
    for (const z of [-0.4, 0.4]) b.box(1.04, 0.5, 0.04, 0xbfe6f7, 0, 0.1, z, { jit: 0 });
    for (const x of [-0.5, 0.5]) b.box(0.04, 0.5, 0.8, 0xbfe6f7, x, 0.1, 0, { jit: 0 });
    b.gable(0.84, 0.3, 1.04, 0xd6f0fb, 0, 0.6, 0, { ry: Math.PI / 2, jit: 0 });
    for (const x of [-0.5, 0, 0.5]) b.box(0.05, 0.52, 0.86, 0xf4f1e6, x, 0.1, 0);
  },
  can0(b) { b.geo(canGeometry(0x7fb2cf), 0, 0.2, 0, { s: 2.2, ry: 0.5 }); },
  can1(b) { b.geo(canGeometry(0xd07a3c), 0, 0.2, 0, { s: 2.2, ry: 0.5 }); },
  can2(b) { b.geo(canGeometry(0xf6c535), 0, 0.2, 0, { s: 2.2, ry: 0.5 }); },
};

Object.assign(itemBuilders, goodsBuilders, fishBuilders);
export const FISH_MODEL_IDS = Object.keys(fishBuilders);

const itemCache = new Map();
export function itemGeometry(id) {
  if (!itemCache.has(id)) { const b = new Builder(id.length * 13 + 5); itemBuilders[id](b); itemCache.set(id, b.build()); }
  return itemCache.get(id);
}
export const ICON_IDS = Object.keys(itemBuilders);

// ── Sprinkler ────────────────────────────────────────────────────────────────
function sprinklerBase(b) {
  b.cyl(0.2, 0.26, 0.08, 8, P.metalDark, 0, 0, 0);
  b.cyl(0.05, 0.05, 0.36, 6, P.metal, 0, 0.08, 0);
}
export function sprinklerBaseGeometry() { const b = new Builder(3); sprinklerBase(b); return b.build(); }
let _sprHead;
export function sprinklerHeadGeometry() {
  if (!_sprHead) {
    const b = new Builder(4);
    b.cyl(0.09, 0.09, 0.07, 8, 0x3f93c8, 0, 0, 0);
    b.box(0.5, 0.045, 0.045, P.metal, 0, 0.012, 0);
    b.box(0.06, 0.06, 0.06, 0x3f93c8, 0.25, 0.005, 0); b.box(0.06, 0.06, 0.06, 0x3f93c8, -0.25, 0.005, 0);
    _sprHead = b.build();
  }
  return _sprHead;
}

// ── Tools (origin = grip, tool points along +Z) ──────────────────────────────
export function canGeometry(color = 0x7fb2cf) {
  const b = new Builder(11);
  b.cyl(0.13, 0.13, 0.24, 8, color, 0, -0.12, 0);
  b.cyl(0.135, 0.135, 0.03, 8, 0xffffff, 0, 0.1, 0, { jit: 0 });
  b.cyl(0.03, 0.04, 0.3, 5, color, 0, -0.05, 0.22, { rx: 0.95 });
  b.cyl(0.07, 0.03, 0.05, 6, 0xf0f0f0, 0, 0.065, 0.35, { rx: 0.95 });
  b.box(0.035, 0.035, 0.2, color, 0, 0.14, -0.02);   // top handle
  b.box(0.035, 0.12, 0.035, color, 0, 0.04, -0.1);
  b.box(0.035, 0.12, 0.035, color, 0, 0.04, 0.07);
  return b.build();
}
const toolCache = new Map();
export function toolGeometry(kind) {
  if (toolCache.has(kind)) return toolCache.get(kind);
  const b = new Builder(21);
  if (kind === 'hoe') {
    b.box(0.05, 0.05, 1.15, P.woodLight, 0, -0.025, 0.4);
    b.box(0.24, 0.2, 0.045, P.metal, 0, -0.2, 0.96, { rx: 0.25 });
    b.box(0.07, 0.07, 0.1, P.metalDark, 0, -0.035, 0.95);
  } else if (kind === 'shovel') {
    b.box(0.05, 0.05, 1.0, P.woodLight, 0, -0.025, 0.35);
    b.box(0.2, 0.035, 0.28, P.metal, 0, -0.018, 0.97);
    b.box(0.13, 0.035, 0.1, P.metal, 0, -0.018, 1.14);
    b.box(0.16, 0.05, 0.05, P.woodDark, 0, -0.025, -0.16);
  } else if (kind === 'seeds') {
    b.box(0.2, 0.24, 0.14, 0xcdb07a, 0, -0.2, 0.08);
    b.box(0.22, 0.05, 0.16, 0xb8985f, 0, 0.02, 0.08);
    b.box(0.1, 0.1, 0.02, P.leaf, 0, -0.14, 0.16);
  } else if (kind === 'rod') {
    b.box(0.05, 0.05, 0.5, 0x8a4b2a, 0, -0.025, 0.12);
    b.box(0.035, 0.035, 1.9, P.woodLight, 0, -0.018, 1.3);
    b.cyl(0.07, 0.07, 0.06, 8, P.metalDark, 0.05, -0.03, 0.32, { rz: Math.PI / 2 });
    b.box(0.03, 0.03, 0.04, P.metal, 0, 0.02, 2.24);
  } else if (kind === 'basket') {
    b.cyl(0.2, 0.15, 0.18, 8, 0xc99a62, 0, -0.26, 0.1);
    b.cyl(0.21, 0.21, 0.035, 8, 0xa87945, 0, -0.09, 0.1);
  }
  const g = b.build(); toolCache.set(kind, g); return g;
}

// ─────────────────────────────────────────────────────────────────────────────
//  People
// ─────────────────────────────────────────────────────────────────────────────
/** Build a chunky humanoid. Returns { root, hips, head, armL, armR, legL, legR, hand }. Faces +Z. */
export function makeHumanoid(o = {}) {
  const c = { skin: P.skin, hair: P.hair, shirt: P.shirt, pants: P.denim, bib: P.denim, boot: P.boot, hat: 'straw', hatBand: 0xd9453a, ...o };
  const mesh = (b, parent, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(b.build(), M.char);
    m.castShadow = true; m.position.set(x, y, z); parent.add(m); return m;
  };
  const root = new THREE.Group();
  const hips = new THREE.Group(); hips.position.y = 0.62; root.add(hips);

  // torso
  let b = new Builder(1);
  b.box(0.56, 0.36, 0.34, c.pants, 0, -0.04, 0);
  b.box(0.58, 0.32, 0.36, c.shirt, 0, 0.3, 0);
  if (c.bib) {
    b.box(0.34, 0.26, 0.04, c.bib, 0, 0.28, 0.17);
    b.box(0.07, 0.34, 0.38, c.bib, -0.15, 0.3, 0, { jit: 0 }); b.box(0.07, 0.34, 0.38, c.bib, 0.15, 0.3, 0, { jit: 0 });
    b.box(0.05, 0.05, 0.02, P.gold, -0.13, 0.46, 0.2); b.box(0.05, 0.05, 0.02, P.gold, 0.13, 0.46, 0.2);
  }
  if (c.apron) b.box(0.5, 0.52, 0.04, c.apron, 0, -0.02, 0.18);
  if (c.scarf) b.box(0.4, 0.1, 0.4, c.scarf, 0, 0.56, 0);
  mesh(b, hips);

  // head (+ hat)
  const head = new THREE.Group(); head.position.y = 0.64; hips.add(head);
  b = new Builder(2);
  b.box(0.46, 0.42, 0.42, c.skin, 0, 0, 0);
  b.box(0.5, 0.16, 0.46, c.hair, 0, 0.32, -0.01);
  b.box(0.5, 0.34, 0.12, c.hair, 0, 0.06, -0.19);
  b.box(0.06, 0.22, 0.2, c.hair, -0.225, 0.14, -0.06); b.box(0.06, 0.22, 0.2, c.hair, 0.225, 0.14, -0.06);
  if (c.hairStyle === 'long') { b.box(0.5, 0.44, 0.1, c.hair, 0, -0.3, -0.2); b.box(0.07, 0.4, 0.16, c.hair, -0.235, -0.18, -0.1); b.box(0.07, 0.4, 0.16, c.hair, 0.235, -0.18, -0.1); }
  else if (c.hairStyle === 'tail') { b.box(0.16, 0.14, 0.14, c.hair, 0, 0.2, -0.29); b.box(0.13, 0.42, 0.12, c.hair, 0, -0.2, -0.34, { rx: 0.22 }); b.box(0.17, 0.05, 0.15, c.hatBand, 0, 0.2, -0.29); }
  b.box(0.065, 0.085, 0.02, 0x2a2018, -0.11, 0.17, 0.212, { jit: 0 }); b.box(0.065, 0.085, 0.02, 0x2a2018, 0.11, 0.17, 0.212, { jit: 0 });
  b.box(0.08, 0.04, 0.02, 0xf29a8a, -0.165, 0.09, 0.212, { jit: 0 }); b.box(0.08, 0.04, 0.02, 0xf29a8a, 0.165, 0.09, 0.212, { jit: 0 });
  b.box(0.13, 0.03, 0.02, 0xa8443a, 0, 0.065, 0.212, { jit: 0 });
  if (c.mustache) b.box(0.26, 0.06, 0.04, c.hair, 0, 0.1, 0.22);
  if (c.hat === 'straw') {
    b.cyl(0.46, 0.46, 0.04, 10, P.straw, 0, 0.43, 0);
    b.cyl(0.23, 0.27, 0.2, 10, 0xf2d27e, 0, 0.47, 0);
    b.cyl(0.275, 0.275, 0.07, 10, c.hatBand, 0, 0.47, 0);
  } else if (c.hat === 'cap') {
    b.box(0.5, 0.12, 0.48, c.hatBand, 0, 0.44, 0);
    b.box(0.4, 0.04, 0.2, c.hatBand, 0, 0.44, 0.3);
  } else b.box(0.5, 0.08, 0.46, c.hair, 0, 0.44, -0.01);   // bare-headed: a little more hair on top
  mesh(b, head);

  const limb = (isArm, side) => {
    const g = new THREE.Group();
    b = new Builder(3 + side);
    if (isArm) {
      b.box(0.17, 0.3, 0.18, c.shirt, 0, -0.3, 0);
      b.box(0.14, 0.2, 0.15, c.skin, 0, -0.5, 0);
      b.box(0.16, 0.11, 0.17, c.skin, 0, -0.6, 0);
      g.position.set(side * 0.375, 0.56, 0); hips.add(g);
    } else {
      b.box(0.23, 0.46, 0.25, c.pants, 0, -0.46, 0);
      b.box(0.25, 0.18, 0.34, c.boot, 0, -0.62, 0.035);
      g.position.set(side * 0.145, 0.62, 0); root.add(g);
    }
    mesh(b, g);
    return g;
  };
  const armL = limb(true, -1), armR = limb(true, 1), legL = limb(false, -1), legR = limb(false, 1);
  const hand = new THREE.Group(); hand.position.set(0, -0.56, 0.02); armR.add(hand);
  return { root, hips, head, armL, armR, legL, legR, hand };
}

// ─────────────────────────────────────────────────────────────────────────────
//  Animals — { root, body, head, legs[], tail, extra }
// ─────────────────────────────────────────────────────────────────────────────
const part = (b, parent, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(b.build(), M.char);
  m.castShadow = true; m.position.set(x, y, z); parent.add(m); return m;
};

export function makeChicken(variant = 0) {
  const body = [0xfbf6ea, 0xb9703a, 0x4a4650, 0xf2d9a0][variant % 4], wing = [0xe9e2d2, 0x99562a, 0x35323a, 0xdcbf80][variant % 4];
  const root = new THREE.Group(), bodyG = new THREE.Group(); bodyG.position.y = 0.2; root.add(bodyG);
  let b = new Builder(40 + variant);
  b.box(0.36, 0.34, 0.46, body, 0, 0, 0);
  b.box(0.3, 0.22, 0.14, body, 0, 0.2, -0.26, { rx: -0.5 });
  b.box(0.05, 0.24, 0.3, wing, -0.2, 0.06, -0.02); b.box(0.05, 0.24, 0.3, wing, 0.2, 0.06, -0.02);
  part(b, bodyG);
  const head = new THREE.Group(); head.position.set(0, 0.32, 0.2); bodyG.add(head);
  b = new Builder(41);
  b.box(0.24, 0.26, 0.24, body, 0, 0, 0);
  b.box(0.1, 0.07, 0.12, 0xf59a23, 0, 0.09, 0.16);
  b.box(0.07, 0.1, 0.16, 0xe23d32, 0, 0.26, 0.0); b.box(0.07, 0.06, 0.07, 0xe23d32, 0, 0.26, 0.1);
  b.box(0.07, 0.09, 0.05, 0xe23d32, 0, 0.0, 0.14);
  b.box(0.02, 0.05, 0.05, 0x1d1a18, -0.125, 0.15, 0.05, { jit: 0 }); b.box(0.02, 0.05, 0.05, 0x1d1a18, 0.125, 0.15, 0.05, { jit: 0 });
  part(b, head);
  const legs = [];
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(s * 0.09, 0.22, 0); root.add(g);
    b = new Builder(42); b.box(0.04, 0.2, 0.04, 0xf59a23, 0, -0.22, 0); b.box(0.1, 0.03, 0.14, 0xf59a23, 0, -0.22, 0.04);
    part(b, g); legs.push(g);
  }
  return { root, body: bodyG, head, legs, h: 0.85 };
}

export function makeCow(variant = 0) {
  const r = mulberry32(60 + variant * 7);
  const base = variant % 3 === 1 ? 0xa86a3c : 0xfaf6ee, patch = variant % 3 === 1 ? 0xf3e6d0 : (variant % 3 === 2 ? 0x6b4a34 : 0x2f2b2b);
  const root = new THREE.Group(), bodyG = new THREE.Group(); bodyG.position.y = 0.62; root.add(bodyG);
  let b = new Builder(61 + variant);
  b.box(0.82, 0.74, 1.5, base, 0, 0, 0);
  for (let k = 0; k < 6; k++) {
    const side = k % 2 ? 1 : -1, z = (r() - 0.5) * 1.1, y = 0.15 + r() * 0.35, w = 0.3 + r() * 0.3, h = 0.22 + r() * 0.26;
    b.box(0.03, h, w, patch, side * 0.415, y, z, { jit: 0 });
    if (k < 3) b.box(0.3 + r() * 0.3, 0.03, 0.3 + r() * 0.3, patch, (r() - 0.5) * 0.4, 0.74, (r() - 0.5) * 1.0, { jit: 0 });
  }
  b.box(0.34, 0.14, 0.34, 0xf5a9b0, 0, -0.13, -0.3);
  part(b, bodyG);
  const tail = new THREE.Group(); tail.position.set(0, 0.66, -0.75); bodyG.add(tail);
  b = new Builder(62); b.box(0.06, 0.5, 0.06, base, 0, -0.5, -0.03); b.box(0.1, 0.14, 0.1, patch, 0, -0.62, -0.03);
  part(b, tail);
  const head = new THREE.Group(); head.position.set(0, 0.62, 0.78); bodyG.add(head);
  b = new Builder(63);
  b.box(0.52, 0.5, 0.5, base, 0, -0.2, 0);
  b.box(0.42, 0.24, 0.2, 0xf5b5b0, 0, -0.2, 0.3);
  b.box(0.05, 0.05, 0.03, 0x8a5a5a, -0.09, -0.1, 0.4, { jit: 0 }); b.box(0.05, 0.05, 0.03, 0x8a5a5a, 0.09, -0.1, 0.4, { jit: 0 });
  b.box(0.03, 0.08, 0.08, 0x1d1a18, -0.265, 0.1, 0.1, { jit: 0 }); b.box(0.03, 0.08, 0.08, 0x1d1a18, 0.265, 0.1, 0.1, { jit: 0 });
  b.box(0.18, 0.1, 0.06, patch, -0.34, 0.14, -0.1, { rz: 0.3 }); b.box(0.18, 0.1, 0.06, patch, 0.34, 0.14, -0.1, { rz: -0.3 });
  b.cone(0.05, 0.16, 5, 0xefe4c8, -0.2, 0.3, -0.05, { rz: 0.35 }); b.cone(0.05, 0.16, 5, 0xefe4c8, 0.2, 0.3, -0.05, { rz: -0.35 });
  b.box(0.2, 0.16, 0.03, patch, 0.1, 0.1, 0.255, { jit: 0 });
  part(b, head);
  const legs = [];
  for (const [x, z] of [[-0.27, 0.55], [0.27, 0.55], [-0.27, -0.55], [0.27, -0.55]]) {
    const g = new THREE.Group(); g.position.set(x, 0.66, z); root.add(g);
    b = new Builder(64); b.box(0.2, 0.56, 0.2, base, 0, -0.56, 0); b.box(0.22, 0.12, 0.22, 0x3a3230, 0, -0.66, 0);
    part(b, g); legs.push(g);
  }
  return { root, body: bodyG, head, legs, tail, h: 1.75 };
}

export function makeSheep(variant = 0) {
  const face = variant % 2 ? 0x4a4038 : 0x2f2b2e;
  const root = new THREE.Group(), bodyG = new THREE.Group(); bodyG.position.y = 0.5; root.add(bodyG);
  let b = new Builder(80 + variant);
  b.box(0.62, 0.5, 0.98, 0xe9e0cf, 0, 0.03, 0);
  part(b, bodyG);
  // the fleece is a separate mesh so it can shrink after shearing
  const wool = new THREE.Group(); wool.position.set(0, 0.3, 0); bodyG.add(wool);
  b = new Builder(81 + variant);
  const r = mulberry32(81 + variant);
  b.box(0.82, 0.66, 1.14, 0xfbf7ee, 0, -0.33, 0, { jit: 0 });
  for (let k = 0; k < 14; k++) {
    const x = (r() - 0.5) * 0.7, y = (r() - 0.3) * 0.5, z = (r() - 0.5) * 1.0;
    b.ico(0.2 + r() * 0.08, 0, k % 3 ? 0xfbf7ee : 0xf0eadc, Math.sign(x || 1) * (0.26 + Math.abs(x) * 0.3), y, z, { jit: 0 });
  }
  for (let k = 0; k < 5; k++) b.ico(0.22, 0, 0xfbf7ee, (r() - 0.5) * 0.5, 0.3, (r() - 0.5) * 0.9, { jit: 0 });
  part(b, wool);
  const head = new THREE.Group(); head.position.set(0, 0.5, 0.56); bodyG.add(head);
  b = new Builder(82);
  b.box(0.34, 0.36, 0.4, face, 0, -0.16, 0);
  b.box(0.4, 0.16, 0.26, 0xfbf7ee, 0, 0.14, -0.08, { jit: 0 });
  b.box(0.16, 0.08, 0.05, face, -0.24, 0.02, -0.06, { rz: 0.4 }); b.box(0.16, 0.08, 0.05, face, 0.24, 0.02, -0.06, { rz: -0.4 });
  b.box(0.03, 0.06, 0.06, 0xfdfdfd, -0.175, 0.04, 0.1, { jit: 0 }); b.box(0.03, 0.06, 0.06, 0xfdfdfd, 0.175, 0.04, 0.1, { jit: 0 });
  part(b, head);
  const legs = [];
  for (const [x, z] of [[-0.2, 0.36], [0.2, 0.36], [-0.2, -0.36], [0.2, -0.36]]) {
    const g = new THREE.Group(); g.position.set(x, 0.52, z); root.add(g);
    b = new Builder(83); b.box(0.13, 0.52, 0.13, face, 0, -0.52, 0);
    part(b, g); legs.push(g);
  }
  return { root, body: bodyG, head, legs, wool, h: 1.45 };
}

export function makeDog() {
  const fur = 0xd9964a, dark = 0x8a5a2c, light = 0xfbefd8;
  const root = new THREE.Group(), bodyG = new THREE.Group(); bodyG.position.y = 0.34; root.add(bodyG);
  let b = new Builder(100);
  b.box(0.36, 0.34, 0.78, fur, 0, 0, 0);
  b.box(0.3, 0.2, 0.3, light, 0, -0.01, 0.26);
  b.box(0.38, 0.08, 0.14, 0xd9453a, 0, 0.3, 0.36);
  part(b, bodyG);
  const tail = new THREE.Group(); tail.position.set(0, 0.3, -0.38); bodyG.add(tail);
  b = new Builder(101); b.box(0.08, 0.08, 0.32, fur, 0, 0, -0.14, { rx: 0.7 }); b.box(0.09, 0.09, 0.1, light, 0, 0.13, -0.3, { rx: 0.7 });
  part(b, tail);
  const head = new THREE.Group(); head.position.set(0, 0.42, 0.42); bodyG.add(head);
  b = new Builder(102);
  b.box(0.36, 0.32, 0.34, fur, 0, -0.1, 0);
  b.box(0.22, 0.17, 0.2, light, 0, -0.1, 0.24);
  b.box(0.09, 0.07, 0.05, 0x2a2018, 0, 0.02, 0.35, { jit: 0 });
  b.box(0.03, 0.07, 0.07, 0x2a2018, -0.185, 0.07, 0.08, { jit: 0 }); b.box(0.03, 0.07, 0.07, 0x2a2018, 0.185, 0.07, 0.08, { jit: 0 });
  b.box(0.08, 0.22, 0.16, dark, -0.2, 0.0, -0.08, { rz: -0.25 }); b.box(0.08, 0.22, 0.16, dark, 0.2, 0.0, -0.08, { rz: 0.25 });
  b.box(0.08, 0.03, 0.08, 0xf2798a, 0, -0.12, 0.3, { jit: 0 });
  part(b, head);
  const legs = [];
  for (const [x, z] of [[-0.12, 0.28], [0.12, 0.28], [-0.12, -0.28], [0.12, -0.28]]) {
    const g = new THREE.Group(); g.position.set(x, 0.36, z); root.add(g);
    b = new Builder(103); b.box(0.11, 0.38, 0.11, fur, 0, -0.36, 0); b.box(0.12, 0.08, 0.13, light, 0, -0.36, 0.01);
    part(b, g); legs.push(g);
  }
  return { root, body: bodyG, head, legs, tail, h: 1.0 };
}

export function duckGeometry(color = 0xfdfaf0) {
  const b = new Builder(120);
  b.box(0.3, 0.2, 0.44, color, 0, 0, 0);
  b.box(0.24, 0.14, 0.14, color, 0, 0.12, -0.24, { rx: -0.5 });
  b.box(0.18, 0.2, 0.18, color, 0, 0.2, 0.16);
  b.box(0.12, 0.05, 0.12, 0xf59a23, 0, 0.26, 0.3);
  b.box(0.02, 0.04, 0.04, 0x1d1a18, -0.095, 0.32, 0.2, { jit: 0 }); b.box(0.02, 0.04, 0.04, 0x1d1a18, 0.095, 0.32, 0.2, { jit: 0 });
  return b.build();
}

// ─────────────────────────────────────────────────────────────────────────────
//  Trees, bushes, rocks
// ─────────────────────────────────────────────────────────────────────────────
export function oakGeometry(seed = 1, cols = [P.leaf, P.leafLight, P.leafDark]) {
  const b = new Builder(seed, { tags: true }), r = mulberry32(seed), tag = 'leaf';
  b.cyl(0.2, 0.34, 1.9, 6, P.woodDark, 0, 0, 0);
  b.box(0.12, 0.7, 0.12, P.woodDark, 0.3, 1.2, 0, { rz: -0.8 });
  b.ico(1.35, 1, cols[0], 0, 2.9, 0, { noise: 0.16, face: 0.07, sy: 0.92, tag });
  b.ico(0.95, 1, cols[1], 0.85 + r() * 0.2, 2.4, 0.3, { noise: 0.12, face: 0.07, tag });
  b.ico(0.9, 1, cols[2], -0.8, 2.3 + r() * 0.2, -0.3, { noise: 0.12, face: 0.07, tag });
  b.ico(0.8, 1, cols[1], 0.1, 3.7, -0.15, { noise: 0.1, face: 0.07, tag });
  b.ico(0.7, 1, cols[0], -0.1, 2.5, 0.85, { noise: 0.1, face: 0.07, tag });
  return b.build();
}
export function pineGeometry(seed = 2) {
  const b = new Builder(seed, { tags: true }), tag = 'ever';
  b.cyl(0.16, 0.26, 1.2, 6, P.woodDark, 0, 0, 0);
  b.cone(1.35, 1.7, 7, P.pineDark, 0, 0.9, 0, { face: 0.06, tag });
  b.cone(1.08, 1.5, 7, P.pine, 0, 1.9, 0, { face: 0.06, ry: 0.4, tag });
  b.cone(0.78, 1.3, 7, 0x3a9163, 0, 2.8, 0, { face: 0.06, ry: 0.8, tag });
  b.cone(0.46, 1.0, 7, 0x45a06e, 0, 3.6, 0, { face: 0.06, ry: 1.2, tag });
  return b.build();
}
export function palmGeometry(seed = 3) {
  const b = new Builder(seed, { tags: true });
  let x = 0;
  for (let k = 0; k < 6; k++) { b.cyl(0.15 - k * 0.012, 0.17 - k * 0.012, 0.62, 6, k % 2 ? 0xa9824f : 0x97703f, x, k * 0.58, 0, { rz: -0.12 }); x += 0.075; }
  const top = 3.5;
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU;
    b.box(0.34, 0.04, 1.5, k % 2 ? 0x4fae4a : 0x3f9a43, x + Math.sin(a) * 0.68, top - 0.2, Math.cos(a) * 0.68, { ry: a, rx: 0.5, order: 'YXZ', tag: 'ever' });
    b.box(0.22, 0.04, 0.8, k % 2 ? 0x4fae4a : 0x3f9a43, x + Math.sin(a) * 1.5, top - 0.82, Math.cos(a) * 1.5, { ry: a, rx: 1.05, order: 'YXZ', tag: 'ever' });
  }
  b.ico(0.13, 0, 0x6b4a2a, x + 0.12, top - 0.08, 0.1); b.ico(0.13, 0, 0x6b4a2a, x - 0.12, top - 0.1, -0.06);
  return b.build();
}
export function appleTreeGeometry(seed = 4) {
  const b = new Builder(seed, { tags: true }), tag = 'leaf';
  b.cyl(0.22, 0.36, 1.6, 6, P.woodDark, 0, 0, 0);
  b.ico(1.45, 1, 0x58b046, 0, 2.7, 0, { noise: 0.14, face: 0.07, sy: 0.9, tag });
  b.ico(0.95, 1, 0x6cc050, 0.9, 2.35, 0.2, { noise: 0.1, face: 0.07, tag });
  b.ico(0.95, 1, 0x4a9e40, -0.85, 2.4, -0.2, { noise: 0.1, face: 0.07, tag });
  b.ico(0.85, 1, 0x6cc050, 0, 3.45, 0, { noise: 0.1, face: 0.07, tag });
  return b.build();
}
export const APPLE_SPOTS = [[1.25, 2.3, 0.75], [-1.2, 2.5, 0.6], [0.3, 2.0, 1.4], [-0.45, 3.2, 1.05], [0.85, 3.3, 0.6], [1.6, 2.8, -0.3], [-1.55, 2.1, -0.5], [0.1, 2.6, -1.45], [-0.7, 1.9, 1.15]];
export function applesGeometry() {
  const b = new Builder(5);
  for (const [x, y, z] of APPLE_SPOTS) { b.ico(0.17, 1, 0xe22d2d, x, y, z, { jit: 0.06 }); b.box(0.03, 0.08, 0.03, P.woodDark, x, y + 0.15, z); }
  return b.build();
}
export function bushGeometry(seed = 6, berry = 0) {
  const b = new Builder(seed, { tags: true }), tag = 'leaf';
  b.ico(0.6, 1, P.leaf, 0, 0.42, 0, { noise: 0.1, face: 0.08, sy: 0.8, tag });
  b.ico(0.45, 0, P.leafLight, 0.45, 0.34, 0.1, { face: 0.08, tag });
  b.ico(0.42, 0, P.leafDark, -0.4, 0.3, -0.15, { face: 0.08, tag });
  if (berry) for (let k = 0; k < 7; k++) { const a = k * 2.4; b.ico(0.07, 0, berry, Math.sin(a) * 0.5, 0.35 + (k % 3) * 0.16, Math.cos(a) * 0.48); }
  return b.build();
}
export function rockGeometry(seed = 7) {
  const b = new Builder(seed);
  b.ico(0.6, 0, 0xa3a09a, 0, 0.26, 0, { noise: 0.2, face: 0.1, sy: 0.7 });
  b.ico(0.34, 0, 0x8f8c87, 0.5, 0.14, 0.2, { noise: 0.12, face: 0.1, sy: 0.7 });
  return b.build();
}
export function tuftGeometry() {
  const b = new Builder(8); b.jit = 0;
  for (let k = 0; k < 4; k++) {
    const a = k * 1.7 + 0.3, h = 0.24 + (k % 3) * 0.08;
    blade(b, Math.sin(a) * 0.07, 0, Math.cos(a) * 0.07, a, h, 0.045, 0.3 + (k % 2) * 0.2, 0xffffff);
  }
  return b.build();
}
export function flowerStemGeometry() {
  const b = new Builder(9);
  b.box(0.03, 0.32, 0.03, 0x4c9a3a, 0, 0, 0);
  b.box(0.12, 0.02, 0.06, 0x5cb244, 0.05, 0.12, 0, { rz: -0.5 });
  return b.build();
}
export function flowerHeadGeometry() {
  const b = new Builder(10); b.jit = 0;
  for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; b.box(0.09, 0.03, 0.09, 0xffffff, Math.sin(a) * 0.075, 0.32, Math.cos(a) * 0.075, { ry: a }); }
  b.box(0.07, 0.05, 0.07, 0xffe89a, 0, 0.32, 0);
  return b.build();
}

// ── Golden Meadowlark statue (end-game trophy) ───────────────────────────────
function statueParts(b) {
  b.cyl(0.62, 0.7, 0.3, 8, 0xbab5aa, 0, 0, 0);
  b.cyl(0.45, 0.5, 0.5, 8, 0xd6d1c5, 0, 0.3, 0);
  const g = 0xf7c531, d = 0xe2a21a;
  b.box(0.06, 0.2, 0.06, d, -0.1, 0.8, 0); b.box(0.06, 0.2, 0.06, d, 0.1, 0.8, 0);
  b.ico(0.34, 1, g, 0, 1.25, 0, { sz: 1.25, sy: 0.95 });
  b.ico(0.22, 1, g, 0, 1.6, 0.26);
  b.cone(0.06, 0.2, 5, d, 0, 1.6, 0.52, { rx: Math.PI / 2 });
  b.box(0.3, 0.06, 0.4, d, 0, 1.3, -0.5, { rx: -0.5 });
  b.box(0.06, 0.3, 0.5, d, -0.32, 1.2, -0.05, { rx: -0.2 }); b.box(0.06, 0.3, 0.5, d, 0.32, 1.2, -0.05, { rx: -0.2 });
  b.box(0.03, 0.05, 0.05, 0x3a2a10, -0.2, 1.66, 0.34, { jit: 0 }); b.box(0.03, 0.05, 0.05, 0x3a2a10, 0.2, 1.66, 0.34, { jit: 0 });
}
export function statueGeometry() { const b = new Builder(200); statueParts(b); return b.build(); }
