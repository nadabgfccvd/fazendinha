// Grid navigation: collision queries + A* path-finding for click-to-move.

import { G } from './utils.js';

const CELL = 0.5;

export class Nav {
  constructor(minX, minZ, maxX, maxZ) {
    this.minX = minX; this.minZ = minZ;
    this.cols = Math.ceil((maxX - minX) / CELL); this.rows = Math.ceil((maxZ - minZ) / CELL);
    const n = this.cols * this.rows;
    this.blocked = new Uint8Array(n);
    this.g = new Float32Array(n); this.parent = new Int32Array(n); this.state = new Uint8Array(n);
    this.heap = [];
  }
  /**
   * Rebuild the grid. `isBlocked(x, z)` decides each cell on its own — that means one call per cell,
   * so it must be cheap. For world geometry use `buildFrom()` below, which rasterises the colliders.
   */
  build(isBlocked) {
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
      this.blocked[r * this.cols + c] = isBlocked(this.minX + (c + 0.5) * CELL, this.minZ + (r + 0.5) * CELL) ? 1 : 0;
    }
  }
  /**
   * The same grid, built by painting: start free, block what is off the island, then stamp every
   * collider into the cells it covers. Cells directly next to an obstacle are blocked as well, so
   * the farmer (who is wider than a cell) never clips a corner. About twenty times faster than
   * calling a predicate per cell with every collider in the world.
   */
  buildFrom(offIsland, colliders, keepFree, inflate = 0.36) {
    const { blocked, cols, rows, minX, minZ } = this;
    blocked.fill(0);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (offIsland(minX + (c + 0.5) * CELL, minZ + (r + 0.5) * CELL)) blocked[r * cols + c] = 1;
    }
    const paint = (x0, z0, x1, z1) => {
      const c0 = Math.max(0, Math.floor((x0 - minX) / CELL)), c1 = Math.min(cols - 1, Math.floor((x1 - minX) / CELL));
      const r0 = Math.max(0, Math.floor((z0 - minZ) / CELL)), r1 = Math.min(rows - 1, Math.floor((z1 - minZ) / CELL));
      for (let r = r0; r <= r1; r++) blocked.fill(1, r * cols + c0, r * cols + c1 + 1);
    };
    for (const cl of colliders) {
      if (cl.dyn) continue;                       // people come and go; they must not leave holes
      if (cl.r !== undefined) {                   // round obstacles: test the cells round them, not their bounding square
        const R = cl.r + inflate;
        const c0 = Math.max(0, Math.floor((cl.x - R - minX) / CELL)), c1 = Math.min(cols - 1, Math.floor((cl.x + R - minX) / CELL));
        const r0 = Math.max(0, Math.floor((cl.z - R - minZ) / CELL)), r1 = Math.min(rows - 1, Math.floor((cl.z + R - minZ) / CELL));
        for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
          const px = minX + (c + 0.5) * CELL - cl.x, pz = minZ + (r + 0.5) * CELL - cl.z;
          if (px * px + pz * pz <= R * R) blocked[r * cols + c] = 1;
        }
      } else paint(cl.x0 - inflate, cl.z0 - inflate, cl.x1 + inflate, cl.z1 + inflate);
    }
    // areas painted free last: the dock deck and the pen gates must stay walkable
    if (keepFree) for (const k of keepFree) {
      const c0 = Math.max(0, Math.floor((k.x0 - minX) / CELL)), c1 = Math.min(cols - 1, Math.floor((k.x1 - minX) / CELL));
      const r0 = Math.max(0, Math.floor((k.z0 - minZ) / CELL)), r1 = Math.min(rows - 1, Math.floor((k.z1 - minZ) / CELL));
      for (let r = r0; r <= r1; r++) blocked.fill(0, r * cols + c0, r * cols + c1 + 1);
    }
  }
  col(x) { return Math.floor((x - this.minX) / CELL); }
  row(z) { return Math.floor((z - this.minZ) / CELL); }
  free(x, z) {
    const c = this.col(x), r = this.row(z);
    return c >= 0 && r >= 0 && c < this.cols && r < this.rows && !this.blocked[r * this.cols + c];
  }
  lineClear(x0, z0, x1, z1) {
    const d = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(d / (CELL * 0.5)));
    for (let i = 0; i <= n; i++) { const t = i / n; if (!this.free(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t)) return false; }
    return true;
  }
  /** Nearest free point to (x, z), or null. */
  nearestFree(x, z, maxR = 6) {
    if (this.free(x, z)) return { x, z };
    for (let rad = CELL; rad <= maxR; rad += CELL) {
      const steps = Math.ceil((Math.PI * 2 * rad) / CELL);
      let best = null, bd = 1e9;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2, px = x + Math.cos(a) * rad, pz = z + Math.sin(a) * rad;
        if (this.free(px, pz)) { const d = Math.hypot(px - x, pz - z); if (d < bd) { bd = d; best = { x: px, z: pz }; } }
      }
      if (best) return best;
    }
    return null;
  }

  /** A* → array of {x, z} way-points (already smoothed) or null. */
  findPath(x0, z0, x1, z1) {
    const s = this.nearestFree(x0, z0, 3), e = this.nearestFree(x1, z1, 6);
    if (!s || !e) return null;
    if (this.lineClear(s.x, s.z, e.x, e.z)) return [{ x: e.x, z: e.z }];
    const cols = this.cols, rows = this.rows;
    const sc = this.col(s.x), sr = this.row(s.z), ec = this.col(e.x), er = this.row(e.z);
    const start = sr * cols + sc, goal = er * cols + ec;
    this.state.fill(0);
    const heap = this.heap; heap.length = 0;
    const g = this.g, parent = this.parent, state = this.state, blocked = this.blocked;
    const h = (i) => { const dc = Math.abs((i % cols) - ec), dr = Math.abs(((i / cols) | 0) - er); return Math.max(dc, dr) + 0.4142 * Math.min(dc, dr); };
    const push = (i, f) => { heap.push([f, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = k * 2 + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } }
      return top[1];
    };
    g[start] = 0; parent[start] = -1; state[start] = 1; push(start, h(start));
    let found = false, guard = 0;
    while (heap.length && guard++ < 60000) {
      const cur = pop();
      if (state[cur] === 2) continue;
      state[cur] = 2;
      if (cur === goal) { found = true; break; }
      const cc = cur % cols, cr = (cur / cols) | 0;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nc = cc + dc, nr = cr + dr;
        if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
        const ni = nr * cols + nc;
        if (blocked[ni] || state[ni] === 2) continue;
        if (dr && dc && (blocked[cr * cols + nc] || blocked[nr * cols + cc])) continue; // no corner cutting
        const ng = g[cur] + (dr && dc ? 1.4142 : 1);
        if (state[ni] === 0 || ng < g[ni]) { g[ni] = ng; parent[ni] = cur; state[ni] = 1; push(ni, ng + h(ni)); }
      }
    }
    if (!found) return null;
    const pts = [];
    for (let i = goal; i !== -1; i = parent[i]) pts.push({ x: this.minX + ((i % cols) + 0.5) * CELL, z: this.minZ + (((i / cols) | 0) + 0.5) * CELL });
    pts.reverse();
    pts[pts.length - 1] = { x: e.x, z: e.z };
    // string-pulling: skip way-points we can walk straight past
    const out = [];
    let ax = s.x, az = s.z, i = 0;
    while (i < pts.length) {
      let j = pts.length - 1;
      while (j > i && !this.lineClear(ax, az, pts[j].x, pts[j].z)) j--;
      out.push(pts[j]); ax = pts[j].x; az = pts[j].z; i = j + 1;
    }
    return out;
  }
}

/** Push a circle (x, z, r) out of every collider. Mutates and returns p. */
export function resolveCollisions(p, r) {
  for (const c of G.colliders) {
    if (c.r !== undefined) {
      const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), min = c.r + r;
      if (d < min) { if (d < 1e-4) { p.x += min; } else { p.x = c.x + (dx / d) * min; p.z = c.z + (dz / d) * min; } }
    } else {
      const nx = Math.max(c.x0, Math.min(p.x, c.x1)), nz = Math.max(c.z0, Math.min(p.z, c.z1));
      const dx = p.x - nx, dz = p.z - nz, d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        if (d2 > 1e-8) { const d = Math.sqrt(d2); p.x = nx + (dx / d) * r; p.z = nz + (dz / d) * r; }
        else { // centre is inside the box → leave through the nearest face
          const l = p.x - c.x0, rr = c.x1 - p.x, t = p.z - c.z0, b = c.z1 - p.z, m = Math.min(l, rr, t, b);
          if (m === l) p.x = c.x0 - r; else if (m === rr) p.x = c.x1 + r; else if (m === t) p.z = c.z0 - r; else p.z = c.z1 + r;
        }
      }
    }
  }
  return p;
}
