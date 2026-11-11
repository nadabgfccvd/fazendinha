// Models for the goods made in the workshops (they double as icons, like every other item).

import { TAU } from './utils.js';

const jar = (b, glass, lid, label) => {
  b.cyl(0.24, 0.24, 0.5, 10, glass, 0, 0, 0, { jit: 0 });
  b.cyl(0.2, 0.24, 0.07, 10, glass, 0, 0.5, 0, { jit: 0 });
  b.cyl(0.215, 0.215, 0.1, 10, lid, 0, 0.56, 0);
  b.cyl(0.245, 0.245, 0.22, 10, label, 0, 0.13, 0, { jit: 0 });
};
const bottle = (b, glass, cap, label, r = 0.19, h = 0.48) => {
  b.cyl(r, r, h, 10, glass, 0, 0, 0, { jit: 0 });
  b.cyl(0.075, r, 0.15, 10, glass, 0, h, 0, { jit: 0 });
  b.cyl(0.07, 0.075, 0.13, 8, glass, 0, h + 0.15, 0, { jit: 0 });
  b.cyl(0.085, 0.085, 0.07, 8, cap, 0, h + 0.28, 0);
  b.cyl(r + 0.006, r + 0.006, h * 0.42, 10, label, 0, h * 0.2, 0, { jit: 0 });
};

export const goodsBuilders = {
  // things found on the beach
  shell(b) {
    b.ico(0.34, 1, 0xfbe3d2, 0, 0.14, 0, { sy: 0.42, jit: 0, face: 0.03 });
    for (let k = -3; k <= 3; k++) b.box(0.05, 0.05, 0.56, k % 2 ? 0xf2a9a0 : 0xf7c6b6, k * 0.085, 0.2 - Math.abs(k) * 0.016, 0.02, { ry: -k * 0.2, rx: -0.18 });
    b.ico(0.1, 0, 0xf7c6b6, 0, 0.13, -0.3, { sy: 0.7 });
  },
  starfish(b) {
    b.ico(0.17, 0, 0xf2863a, 0, 0.09, 0, { sy: 0.5, jit: 0 });
    for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; b.cone(0.11, 0.42, 5, 0xf2863a, Math.sin(a) * 0.24, 0.085 - 0.21, Math.cos(a) * 0.24, { rx: Math.PI / 2, ry: a, order: 'YXZ', sz: 0.5, jit: 0.03 }); b.ico(0.03, 0, 0xffd08a, Math.sin(a) * 0.2, 0.15, Math.cos(a) * 0.2); }
    b.ico(0.04, 0, 0xffd08a, 0, 0.17, 0);
  },
  bottle(b) {
    b.cyl(0.17, 0.17, 0.46, 10, 0x6fbf8f, 0, 0, 0, { jit: 0 }); b.cyl(0.07, 0.17, 0.14, 10, 0x6fbf8f, 0, 0.46, 0, { jit: 0 }); b.cyl(0.065, 0.07, 0.14, 8, 0x6fbf8f, 0, 0.6, 0, { jit: 0 });
    b.cyl(0.075, 0.075, 0.08, 8, 0x9a6a44, 0, 0.73, 0); b.cyl(0.09, 0.09, 0.3, 8, 0xfbf3e2, 0, 0.08, 0, { jit: 0 }); b.cyl(0.095, 0.095, 0.04, 8, 0xd9453a, 0, 0.2, 0);
  },
  flour(b) {
    b.ico(0.36, 1, 0xf3e8cc, 0, 0.3, 0, { sy: 1.02, jit: 0 });
    b.cyl(0.11, 0.2, 0.12, 8, 0xeadcb8, 0, 0.58, 0);
    b.cyl(0.115, 0.115, 0.045, 8, 0xb5814e, 0, 0.66, 0);
    b.cyl(0.2, 0.1, 0.11, 8, 0xf3e8cc, 0, 0.7, 0);
    for (let k = -1; k <= 1; k++) b.box(0.06, 0.2, 0.03, 0xdba624, k * 0.085, 0.2, 0.345, { rz: -k * 0.3 });
  },
  oil(b) {
    bottle(b, 0xf4c535, 0x9a6a44, 0xfff3d6, 0.2, 0.5);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; b.box(0.05, 0.05, 0.02, 0xf5a81c, Math.sin(a) * 0.055, 0.205 + Math.cos(a) * 0.055, 0.2); }
    b.box(0.05, 0.05, 0.03, 0x6b4226, 0, 0.205, 0.2);
  },
  cheese(b) {
    b.prism([[-0.42, -0.3], [0.46, 0], [-0.42, 0.3]], 0.36, 0xf9cf4a, 0, 0.18, 0, { rx: -Math.PI / 2, jit: 0 });
    b.box(0.05, 0.37, 0.61, 0xe89a2a, -0.43, 0, 0);
    for (const [x, y, z, r] of [[-0.1, 0.36, 0.05, 0.07], [0.12, 0.36, -0.02, 0.05], [-0.25, 0.36, -0.12, 0.05], [0.02, 0.2, 0.16, 0.06], [-0.2, 0.12, 0.23, 0.045], [0.2, 0.25, 0.09, 0.04]]) b.ico(r, 0, 0xe0a52e, x, y, z, { sy: 0.5 });
  },
  cloth(b) {
    b.cyl(0.22, 0.22, 0.72, 12, 0x4d8fd6, 0, 0.22, 0, { rz: Math.PI / 2, jit: 0 });
    for (const x of [-0.24, 0, 0.24]) b.cyl(0.225, 0.225, 0.07, 12, 0xf4f1e6, x, 0.22, 0, { rz: Math.PI / 2, jit: 0 });
    b.box(0.72, 0.035, 0.34, 0x4d8fd6, 0, 0, 0.3);
    for (const x of [-0.24, 0, 0.24]) b.box(0.07, 0.04, 0.34, 0xf4f1e6, x, 0, 0.3);
    b.cyl(0.05, 0.05, 0.8, 6, 0xb5814e, 0, 0.22, 0, { rz: Math.PI / 2 });
  },
  mayo(b) {
    jar(b, 0xfbf4d8, 0x3f78c9, 0xffffff);
    b.ico(0.075, 1, 0xfff3dc, 0, 0.245, 0.235, { sy: 1.25, jit: 0 });
  },
  bread(b) {
    b.ico(0.3, 1, 0xd08a35, 0, 0.27, 0, { sx: 1.55, sy: 0.82, jit: 0, face: 0.04 });
    for (const x of [-0.24, 0, 0.24]) b.box(0.05, 0.05, 0.36, 0xf0c27a, x, 0.47 - Math.abs(x) * 0.12, 0, { ry: 0.5 });
  },
  cake(b) {
    b.box(0.74, 0.3, 0.52, 0xf0932b, 0, 0, 0, { jit: 0, face: 0.03 });
    b.box(0.78, 0.08, 0.56, 0x5a3418, 0, 0.3, 0);
    for (const [x, z] of [[-0.3, 0.28], [0.1, 0.28], [0.39, 0.1]]) b.box(0.1, 0.12, 0.03, 0x5a3418, x, 0.2, z, { ry: z > 0.2 ? 0 : Math.PI / 2 });
    b.cone(0.05, 0.16, 5, 0xf5811f, 0, 0.42, 0, { rz: Math.PI / 2 });
    b.box(0.07, 0.03, 0.05, 0x4fa83d, -0.1, 0.4, 0);
  },
  juice(b) {
    bottle(b, 0xe9c95a, 0xd84a3a, 0xfff7e0, 0.17, 0.46);
    b.ico(0.07, 1, 0xdf2f2f, 0, 0.19, 0.17, { jit: 0 });
  },
  ketchup(b) {
    bottle(b, 0xd9372c, 0xffffff, 0xfff1dc, 0.16, 0.5);
    b.ico(0.065, 1, 0xe5352b, 0, 0.21, 0.16, { jit: 0 }); b.box(0.06, 0.02, 0.03, 0x3f9a3a, 0, 0.27, 0.17);
  },
  popcorn(b) {
    for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU + TAU / 20; b.box(0.165, 0.5, 0.03, k % 2 ? 0xe2463a : 0xfdf6ea, Math.sin(a) * 0.245, 0, Math.cos(a) * 0.245, { ry: a, rx: -0.18, order: 'YXZ', jit: 0 }); }
    b.cyl(0.2, 0.2, 0.04, 10, 0xc8382e, 0, 0, 0);
    let s = 7;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let k = 0; k < 16; k++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * 0.24; b.ico(0.085 + rnd() * 0.04, 0, k % 4 ? 0xfff6d8 : 0xf7dc8a, Math.cos(a) * r, 0.5 + rnd() * 0.14 - r * 0.2, Math.sin(a) * r, { jit: 0.02 }); }
  },
  jam(b) {
    jar(b, 0xc72c3c, 0xffffff, 0xfff3d6);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; b.box(0.075, 0.105, 0.03, 0xe2463a, Math.sin(a) * 0.218, 0.56, Math.cos(a) * 0.218, { ry: a }); }
    b.cone(0.06, 0.1, 6, 0xe8312f, 0, 0.19, 0.25, { rx: Math.PI }); b.box(0.07, 0.02, 0.03, 0x4fa83d, 0, 0.29, 0.25);
  },
  moqueca(b) {   // a clay pot of Brazilian fish stew
    b.cyl(0.46, 0.34, 0.34, 12, 0x8a4a2e, 0, 0, 0, { jit: 0, face: 0.03 });
    b.cyl(0.5, 0.5, 0.07, 12, 0x73391f, 0, 0.32, 0, { jit: 0 });
    b.cyl(0.43, 0.43, 0.04, 12, 0xf0a030, 0, 0.36, 0, { jit: 0 });
    for (const s of [-1, 1]) b.box(0.16, 0.07, 0.2, 0x73391f, s * 0.54, 0.24, 0);
    b.box(0.3, 0.09, 0.16, 0xfbf3e2, -0.08, 0.37, 0.06, { ry: 0.5 }); b.box(0.24, 0.09, 0.14, 0xfbf3e2, 0.14, 0.37, -0.14, { ry: -0.4 });
    for (const [x, z, col] of [[0.2, 0.16, 0xe2463a], [-0.24, -0.12, 0xe2463a], [0.02, -0.26, 0xf5c12e], [-0.2, 0.22, 0x4fa83d], [0.28, -0.02, 0x4fa83d], [0.0, 0.2, 0x4fa83d]]) b.cyl(0.06, 0.06, 0.03, 6, col, x, 0.4, z);
  },
  pie(b) {
    b.cyl(0.46, 0.36, 0.16, 12, 0xe0b06a, 0, 0, 0, { jit: 0 });
    b.cyl(0.4, 0.4, 0.05, 12, 0xe8862a, 0, 0.14, 0, { jit: 0 });
    for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; b.ico(0.065, 0, 0xd09a4f, Math.sin(a) * 0.43, 0.17, Math.cos(a) * 0.43); }
    b.ico(0.11, 1, 0xfffaf0, 0, 0.22, 0, { sy: 0.7, jit: 0 }); b.cone(0.05, 0.08, 5, 0xfffaf0, 0, 0.27, 0);
  },
};
