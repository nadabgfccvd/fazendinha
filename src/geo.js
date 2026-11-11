// Low-poly geometry builder: every model in the game is assembled from coloured
// primitives and merged into a single vertex-coloured BufferGeometry, so a whole
// barn (or a whole wheat plant) costs exactly one draw call.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry32, hash2 } from './utils.js';
import { TAG } from './materials.js';

const _c = new THREE.Color();
const _m = new THREE.Matrix4();
const _e = new THREE.Euler();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();

/** Push vertices in/out along their radial direction. Coincident vertices move together. */
function displace(g, amt, seed) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    _v.fromBufferAttribute(p, i);
    const k = hash2(Math.round(_v.x * 40) + seed * 13 + Math.round(_v.z * 40) * 31, Math.round(_v.y * 40) + seed * 7);
    const len = _v.length() || 1;
    _v.multiplyScalar(1 + ((k * 2 - 1) * amt) / len);
    p.setXYZ(i, _v.x, _v.y, _v.z);
  }
}

function setMatrix(x, y, z, o) {
  const s = o.s ?? 1;
  _s.set(o.sx ?? s, o.sy ?? s, o.sz ?? s);
  _e.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, o.order ?? 'XYZ');
  _q.setFromEuler(_e);
  _m.compose(_v.set(x, y, z), _q, _s);
  return _m;
}

export class Builder {
  /** opts.tags: vertex colours get an alpha channel that carries a tag (foliage) for the season shader. */
  constructor(seed = 7, opts = {}) {
    this.parts = [];
    this.rng = mulberry32(seed);
    this.jit = 0.03; // per-part lightness variation, gives a hand-painted feel
    this.comps = opts.tags ? 4 : 3;
  }

  /**
   * Add a primitive.
   * o: { rx, ry, rz, order, s, sx, sy, sz, jit (part jitter), face (per-face jitter), noise (vertex wobble),
   *      tag ('leaf' = foliage that follows the seasons, 'ever' = evergreen foliage) }
   */
  add(geo, color, x = 0, y = 0, z = 0, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
    if (o.noise) displace(g, o.noise, o.seed ?? ((this.rng() * 1e5) | 0));
    g.applyMatrix4(setMatrix(x, y, z, o));
    const n = g.attributes.position.count;
    const nc = this.comps, col = new Float32Array(n * nc), tag = TAG[o.tag] ?? TAG.none;
    _c.set(color);
    const j = o.jit ?? this.jit;
    const k = 1 + (this.rng() - 0.5) * 2 * j;
    const fj = o.face ?? 0;
    for (let i = 0; i < n; i += 3) {
      const f = k * (fj ? 1 + (this.rng() - 0.5) * 2 * fj : 1);
      for (let v = 0; v < 3; v++) {
        const k = (i + v) * nc;
        col[k] = _c.r * f; col[k + 1] = _c.g * f; col[k + 2] = _c.b * f;
        if (nc === 4) col[k + 3] = tag;
      }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, nc));
    this.parts.push(g);
    return this;
  }

  /** Box whose *base* sits at y. */
  box(w, h, d, color, x = 0, y = 0, z = 0, o) { return this.add(new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z, o); }
  /** Cylinder whose base sits at y. */
  cyl(rt, rb, h, seg, color, x = 0, y = 0, z = 0, o) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), color, x, y + h / 2, z, o); }
  cone(r, h, seg, color, x = 0, y = 0, z = 0, o) { return this.add(new THREE.ConeGeometry(r, h, seg), color, x, y + h / 2, z, o); }
  /** Icosphere centred at (x, y, z). */
  ico(r, detail, color, x = 0, y = 0, z = 0, o) { return this.add(new THREE.IcosahedronGeometry(r, detail), color, x, y, z, o); }
  ball(r, ws, hs, color, x = 0, y = 0, z = 0, o) { return this.add(new THREE.SphereGeometry(r, ws, hs), color, x, y, z, o); }

  /** Extrude a convex polygon (points CCW, in the XY plane) along Z. Centred on Z. */
  prism(pts, depth, color, x = 0, y = 0, z = 0, o) {
    const v = [];
    const f = depth / 2, b = -depth / 2;
    for (let i = 1; i < pts.length - 1; i++) {
      v.push(pts[0][0], pts[0][1], f, pts[i][0], pts[i][1], f, pts[i + 1][0], pts[i + 1][1], f);
      v.push(pts[0][0], pts[0][1], b, pts[i + 1][0], pts[i + 1][1], b, pts[i][0], pts[i][1], b);
    }
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      v.push(p[0], p[1], f, p[0], p[1], b, q[0], q[1], b);
      v.push(p[0], p[1], f, q[0], q[1], b, q[0], q[1], f);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
    return this.add(g, color, x, y, z, o);
  }
  /** Gable roof: ridge along Z, base width w, height h, length d. Base at y. */
  gable(w, h, d, color, x = 0, y = 0, z = 0, o) { return this.prism([[-w / 2, 0], [w / 2, 0], [0, h]], d, color, x, y, z, o); }

  /** Add an already-coloured geometry (e.g. the output of another Builder). */
  geo(geometry, x = 0, y = 0, z = 0, o = {}) {
    const g = geometry.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'color') g.deleteAttribute(k);
    const src = g.attributes.color;
    if (src.itemSize !== this.comps) {   // match this builder's colour layout (3 ↔ 4 components)
      const out = new Float32Array(src.count * this.comps);
      for (let i = 0; i < src.count; i++) { out[i * this.comps] = src.getX(i); out[i * this.comps + 1] = src.getY(i); out[i * this.comps + 2] = src.getZ(i); if (this.comps === 4) out[i * 4 + 3] = TAG.none; }
      g.setAttribute('color', new THREE.BufferAttribute(out, this.comps));
    }
    g.applyMatrix4(setMatrix(x, y, z, o));
    this.parts.push(g);
    return this;
  }

  build() {
    if (!this.parts.length) return new THREE.BufferGeometry();
    const g = mergeGeometries(this.parts, false);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

/** Merge the static pose of an Object3D hierarchy into one geometry (used for icons). */
export function bakeObject(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const parts = [];
  root.traverse((o) => {
    if (o.isMesh && o.visible && o.geometry.attributes.color) {
      const g = o.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'color') g.deleteAttribute(k);
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      parts.push(g);
    }
  });
  const g = mergeGeometries(parts, false);
  g.computeVertexNormals();
  g.computeBoundingBox();
  return g;
}
