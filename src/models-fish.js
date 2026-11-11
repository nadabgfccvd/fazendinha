// Fish models (and therefore fish icons). Every fish swims along +X; y = 0.4 is the body's centre line.

import { TAU } from './utils.js';

const Y = 0.4;
/** A generic fish. o: len, h, w (body size), body, fin, tail, back (dark stripe), bars [x…], belly */
function fish(b, o) {
  const { len = 1, h = 0.36, w = 0.2, body, fin = body, tail = fin, back = null, bars = [], barColor = 0x2c2c33, belly = null, eye = 0.045, dorsal = 0.16, tailSize = 0.3 } = o;
  b.ico(0.5, 1, body, 0, Y, 0, { sx: len, sy: h, sz: w, jit: 0, face: 0.035 });
  if (belly) b.ico(0.5, 1, belly, 0.02 * len, Y - h * 0.16, 0, { sx: len * 0.86, sy: h * 0.72, sz: w * 0.94, jit: 0 });
  if (back) b.ico(0.5, 1, back, -0.02 * len, Y + h * 0.17, 0, { sx: len * 0.9, sy: h * 0.7, sz: w * 0.9, jit: 0 });
  for (const x of bars) { const k = Math.sqrt(Math.max(0.05, 1 - (2 * x) * (2 * x))); b.ico(0.5, 1, barColor, x * len, Y, 0, { sx: 0.055, sy: h * k * 1.02, sz: w * k * 1.05, jit: 0 }); }
  const tx = -len * 0.5 + 0.03;
  b.prism([[0, 0], [-tailSize * 0.95, tailSize * 0.7], [-tailSize * 0.7, 0], [-tailSize * 0.95, -tailSize * 0.7]], 0.035, tail, tx, Y, 0);
  if (dorsal) b.prism([[-0.2 * len, 0], [0.12 * len, 0], [-0.12 * len, dorsal]], 0.03, fin, 0, Y + h * 0.45, 0);
  b.prism([[0, 0], [-0.17, -0.11], [-0.03, -0.14]], 0.02, fin, 0.12 * len, Y - h * 0.3, w * 0.42, { ry: 0.5 });
  b.prism([[0, 0], [-0.17, -0.11], [-0.03, -0.14]], 0.02, fin, 0.12 * len, Y - h * 0.3, -w * 0.42, { ry: -0.5 });
  for (const s of [-1, 1]) { b.ico(eye, 1, 0xffffff, len * 0.34, Y + h * 0.1, s * w * 0.36, { jit: 0 }); b.ico(eye * 0.55, 0, 0x1d1d22, len * 0.355, Y + h * 0.1, s * (w * 0.36 + eye * 0.6), { jit: 0 }); }
}

export const fishBuilders = {
  sardine(b) { fish(b, { len: 0.95, h: 0.24, w: 0.15, body: 0xb9cad8, back: 0x4f79a8, fin: 0x7f9bb8, tailSize: 0.24, dorsal: 0.1 }); },
  seabass(b) { fish(b, { len: 1.05, h: 0.36, w: 0.2, body: 0xa9b8b0, back: 0x5d7468, fin: 0x6e867b, dorsal: 0.2 }); },
  squid(b) {
    b.cone(0.2, 0.62, 8, 0xf4a3ab, 0.18, Y - 0.31, 0, { rz: -Math.PI / 2, jit: 0, face: 0.03 });
    b.prism([[0, 0], [-0.2, 0.2], [-0.26, 0], [-0.2, -0.2]], 0.03, 0xe58a96, 0.43, Y, 0);
    b.ico(0.19, 1, 0xf7b9bf, -0.14, Y, 0, { sx: 1.1, jit: 0 });
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; b.box(0.36, 0.04, 0.04, k % 2 ? 0xf4a3ab : 0xe58a96, -0.46, Y + Math.sin(a) * 0.09, Math.cos(a) * 0.09, { rz: Math.sin(a) * 0.22, ry: -Math.cos(a) * 0.22 }); }
    for (const s of [-1, 1]) { b.ico(0.055, 1, 0xffffff, -0.12, Y + 0.05, s * 0.16, { jit: 0 }); b.ico(0.03, 0, 0x1d1d22, -0.115, Y + 0.05, s * 0.2, { jit: 0 }); }
  },
  puffer(b) {
    b.ico(0.36, 1, 0xf2d163, 0, Y, 0, { jit: 0, face: 0.03 });
    b.ico(0.345, 1, 0xfff4cf, 0.02, Y - 0.07, 0, { sy: 0.9, jit: 0 });
    for (let k = 0; k < 16; k++) { const a = k * 2.399, y = 1 - (2 * (k + 0.5)) / 16, r = Math.sqrt(1 - y * y); b.cone(0.035, 0.11, 4, 0xd9a93a, Math.cos(a) * r * 0.36, Y + y * 0.36, Math.sin(a) * r * 0.36, { rz: -Math.cos(a) * r * 1.5, rx: Math.sin(a) * r * 1.5 }); }
    b.prism([[0, 0], [-0.16, 0.1], [-0.16, -0.1]], 0.03, 0xd9a93a, -0.34, Y, 0);
    for (const s of [-1, 1]) { b.ico(0.06, 1, 0xffffff, 0.24, Y + 0.1, s * 0.2, { jit: 0 }); b.ico(0.033, 0, 0x1d1d22, 0.26, Y + 0.1, s * 0.24, { jit: 0 }); b.box(0.12, 0.02, 0.1, 0xd9a93a, 0.02, Y - 0.02, s * 0.37, { rx: s * 0.4 }); }
    b.ico(0.05, 0, 0xe98a6b, 0.36, Y - 0.03, 0, { sy: 0.6 });
  },
  tuna(b) {
    fish(b, { len: 1.2, h: 0.42, w: 0.24, body: 0xc9d3de, back: 0x2c4a86, fin: 0x2c4a86, tail: 0x24407a, dorsal: 0.22, tailSize: 0.36 });
    for (let k = 0; k < 4; k++) b.cone(0.03, 0.07, 4, 0xf5c12e, -0.22 - k * 0.09, Y + 0.17 - k * 0.022, 0);
  },
  swordfish(b) {
    fish(b, { len: 1.15, h: 0.33, w: 0.19, body: 0xc5ccd8, back: 0x3d5f9a, fin: 0x2f4d85, dorsal: 0, tailSize: 0.34 });
    b.cone(0.045, 0.62, 5, 0x55657d, 0.84, Y + 0.02 - 0.31, 0, { rz: -Math.PI / 2 });
    b.prism([[-0.02, 0], [0.26, 0], [0.02, 0.36], [-0.1, 0.3]], 0.03, 0x2f4d85, 0.05, Y + 0.13, 0);
  },
  lambari(b) { fish(b, { len: 0.8, h: 0.3, w: 0.15, body: 0xcfd6d8, back: 0x8ea3a3, fin: 0xf2c230, tail: 0xe8622f, tailSize: 0.24, dorsal: 0.12, eye: 0.05 }); },
  tilapia(b) { fish(b, { len: 0.98, h: 0.46, w: 0.2, body: 0xbfb1ad, back: 0x8d8684, fin: 0xa0948f, tail: 0xc98f8a, bars: [-0.22, -0.07, 0.08], barColor: 0x8a807c, dorsal: 0.2 }); },
  catfish(b) {
    fish(b, { len: 1.12, h: 0.3, w: 0.26, body: 0x7a6853, belly: 0xd9cbb2, fin: 0x5f4f3e, dorsal: 0.12, tailSize: 0.26 });
    for (const s of [-1, 1]) { b.box(0.3, 0.02, 0.02, 0x4a3d30, 0.6, Y - 0.04, s * 0.1, { ry: -s * 0.5, rz: -0.25 }); b.box(0.22, 0.02, 0.02, 0x4a3d30, 0.57, Y - 0.1, s * 0.06, { ry: -s * 0.3, rz: -0.6 }); }
  },
  tucunare(b) {
    fish(b, { len: 1.08, h: 0.4, w: 0.21, body: 0xc7c24a, back: 0x6f8a3a, belly: 0xf0e2a2, fin: 0xe8762c, tail: 0x8a9a3e, bars: [-0.2, -0.02, 0.15], dorsal: 0.2 });
    b.ico(0.055, 1, 0xf2c230, -0.5, Y + 0.05, 0.03, { jit: 0 }); b.ico(0.03, 0, 0x1d1d22, -0.5, Y + 0.05, 0.065, { jit: 0 });
  },
  dourado(b) { fish(b, { len: 1.15, h: 0.4, w: 0.22, body: 0xf5b82e, back: 0xd9902a, belly: 0xffe08a, fin: 0xe8622f, tail: 0xe8622f, dorsal: 0.2, tailSize: 0.34 }); },
};
