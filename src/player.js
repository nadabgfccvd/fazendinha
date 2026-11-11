// The farmer: movement (keyboard or path following), procedural animation and
// tool actions.

import * as THREE from 'three';
import { makeHumanoid, toolGeometry, canGeometry } from './models.js';
import { M } from './materials.js';
import { groundHeight, islandSDF } from './terrain.js';
import { resolveCollisions } from './nav.js';
import { L, BOOTS, CAN_TIERS, LOOKS, DEFAULT_LOOK } from './config.js';
import { G, clamp, damp, angleDamp, smoothstep } from './utils.js';

const ACTIONS = {
  till:      { dur: 0.5,  hit: 0.52, tool: 'hoe' },
  dig:       { dur: 0.5,  hit: 0.52, tool: 'shovel' },
  plant:     { dur: 0.34, hit: 0.5,  tool: 'seeds' },
  water:     { dur: 0.6,  hit: 0.45, tool: 'can' },
  harvest:   { dur: 0.34, hit: 0.5,  tool: 'basket' },
  sprinkler: { dur: 0.4,  hit: 0.5,  tool: null },
  refill:    { dur: 0.95, hit: 0.6,  tool: 'can' },
  pet:       { dur: 0.6,  hit: 0.4,  tool: null },
  collect:   { dur: 0.5,  hit: 0.5,  tool: 'basket' },
  shake:     { dur: 0.7,  hit: 0.45, tool: null },
};
/** Piece-wise smooth key-frames: kf(k, [t0, v0, t1, v1, …]). */
function kf(k, a) {
  if (k <= a[0]) return a[1];
  for (let i = 2; i < a.length; i += 2) if (k <= a[i]) return a[i - 1] + (a[i + 1] - a[i - 1]) * smoothstep(a[i - 2], a[i], k);
  return a[a.length - 1];
}
const _p = { x: 0, z: 0 }, _v = new THREE.Vector3();
const dk = L.dock;
export const walkable = (x, z) => islandSDF(x, z) < 0.45 || (Math.abs(x - dk.x) < dk.w / 2 - 0.2 && z > dk.z0 - 1.5 && z < dk.z1 - 0.3);

export class Player {
  constructor(scene) {
    this.h = makeHumanoid();
    this.root = this.h.root; scene.add(this.root);
    this.pos = this.root.position; this.pos.set(L.spawn.x, 0, L.spawn.z);
    this.yaw = 0; this.faceYaw = 0; this.vx = 0; this.vz = 0; this.speed = 0;
    this.path = null; this.action = null; this.phase = 0; this.stuckT = 0; this.repaths = 0;
    this.toolT = 0; this.cheerT = 0; this.pose = { hipsY: 0, lean: 0, aR: 0, aL: 0, aRz: 0, aLz: 0, lL: 0, lR: 0, tool: 0 };
    this.tools = {};
    for (const k of ['hoe', 'shovel', 'seeds', 'basket', 'rod']) this.tools[k] = this.addTool(toolGeometry(k));
    this.fishing = false;
    this.tools.can = this.addTool(canGeometry(CAN_TIERS[0].color));
    this.tool = null; this.canTier = 0;
    // a small warm lantern glow so the farmer stays readable at night
    const lantern = new THREE.PointLight(0xffd9a0, 0, 8.5, 1.6); lantern.position.set(0, 1.9, 0.5); this.root.add(lantern); G.sky.lantern = lantern;
  }
  /** Rebuild the farmer's body for a look (see LOOKS). The root group stays, so nothing else notices. */
  setLook(look) {
    const k = { ...DEFAULT_LOOK, ...(look || {}) }, pick = (key) => LOOKS[key][Math.min(LOOKS[key].length - 1, Math.max(0, k[key] | 0))];
    const tools = Object.values(this.tools), keep = this.root.children.filter((c) => c.isLight);
    for (const m of tools) this.h.hand.remove(m);
    const h = makeHumanoid({ skin: pick('skin'), hair: pick('hair'), shirt: pick('shirt'), pants: pick('pants'), bib: pick('pants'), hat: pick('hat'), hairStyle: pick('style'), hatBand: pick('shirt') });
    for (const c of [...this.root.children]) if (!keep.includes(c)) this.root.remove(c);
    for (const c of [...h.root.children]) this.root.add(c);
    h.root = this.root; this.h = h;
    for (const m of tools) h.hand.add(m);
    this.look = k;
  }
  addTool(geo) { const m = new THREE.Mesh(geo, M.char); m.castShadow = true; m.visible = false; this.h.hand.add(m); return m; }
  setTool(k) { this.tool = k; for (const n in this.tools) this.tools[n].visible = n === k; if (k) this.toolT = 1.4; }
  refreshCan() { const tier = G.state.can; if (tier !== this.canTier) { this.canTier = tier; this.tools.can.geometry = canGeometry(CAN_TIERS[tier].color); } }
  get busy() { return !!this.action; }
  get moving() { return this.speed > 0.5; }

  place(x, z, yaw = 0) { this.pos.set(x, groundHeight(x, z), z); this.yaw = this.faceYaw = yaw; this.vx = this.vz = 0; this.path = null; this.action = null; this.setTool(null); }
  stop() { this.path = null; }
  /** Walk to (x, z) around obstacles. Returns false when there is no way. */
  walkTo(x, z) {
    const path = G.nav.findPath(this.pos.x, this.pos.z, x, z);
    this.path = path && path.length ? path : null; this.dest = { x, z }; this.stuckT = 0; this.repaths = 0;
    return !!path;
  }
  startAction(kind, target, onHit) {
    if (this.action) return false;
    const def = ACTIONS[kind] || ACTIONS.pet;
    this.action = { kind, def, t: 0, hit: false, onHit, target };
    if (target) this.faceYaw = Math.atan2(target.x - this.pos.x, target.z - this.pos.z);
    this.path = null; this.setTool(def.tool);
    if (kind === 'water') G.audio.play('water'); else if (kind === 'refill') G.audio.play('refill');
    return true;
  }
  cheer(sec = 1.6) { this.cheerT = sec; }

  update(dt, mv, t) {
    const pos = this.pos, max = 5.2 * (G.state && G.state.boots ? BOOTS.bonus : 1);
    let dx = 0, dz = 0;
    const a = this.action;
    if (a) {
      a.t += dt; const k = a.t / a.def.dur;
      if (!a.hit && k >= a.def.hit) { a.hit = true; if (a.onHit) a.onHit(); }
      if (a.kind === 'water' && k > 0.2 && k < 0.82 && a.target) {
        this.tools.can.getWorldPosition(_v);
        const f = 0.42; G.fx.pour(_v.x + Math.sin(this.yaw) * f, _v.y + 0.02, _v.z + Math.cos(this.yaw) * f, a.target.x, a.target.z);
      }
      if (k >= 1) this.action = null;
    } else if (mv) { dx = mv.x; dz = mv.z; this.path = null; }
    else if (this.path) {
      const w = this.path[0], tx = w.x - pos.x, tz = w.z - pos.z, d = Math.hypot(tx, tz);
      if (d < 0.2) { this.path.shift(); if (!this.path.length) this.path = null; }
      else { let k = 1; if (this.path.length === 1 && d < 0.9) k = Math.max(0.3, d / 0.9); dx = (tx / d) * k; dz = (tz / d) * k; }
    }
    this.vx = damp(this.vx, dx * max, 16, dt); this.vz = damp(this.vz, dz * max, 16, dt);
    const ox = pos.x, oz = pos.z;
    _p.x = pos.x + this.vx * dt; _p.z = pos.z + this.vz * dt;
    resolveCollisions(_p, 0.36);
    if (walkable(_p.x, _p.z)) { pos.x = _p.x; pos.z = _p.z; } else if (walkable(_p.x, pos.z)) pos.x = _p.x; else if (walkable(pos.x, _p.z)) pos.z = _p.z;
    this.speed = Math.hypot(pos.x - ox, pos.z - oz) / Math.max(dt, 1e-4);
    pos.y = damp(pos.y, groundHeight(pos.x, pos.z), 18, dt);
    // path following that goes nowhere → re-plan once, then give up
    if (this.path && this.speed < 0.5) {
      this.stuckT += dt;
      if (this.stuckT > 0.6) { this.stuckT = 0; if (this.repaths++ < 2 && this.dest) { const p = G.nav.findPath(pos.x, pos.z, this.dest.x, this.dest.z); this.path = p && p.length ? p : null; } else this.path = null; }
    } else this.stuckT = 0;

    if (a) this.yaw = angleDamp(this.yaw, this.faceYaw, 18, dt);
    else if (Math.hypot(this.vx, this.vz) > 0.6) this.yaw = angleDamp(this.yaw, Math.atan2(this.vx, this.vz), 13, dt);
    this.root.rotation.y = this.yaw;
    this.animate(dt, t, max);
  }

  animate(dt, t, max) {
    const h = this.h, P = this.pose, a = this.action, m = clamp(this.speed / max);
    let hipsY = 0, lean = 0, aR = 0, aL = 0, aRz = 0, aLz = 0, lL = 0, lR = 0, tool = -0.3, jump = 0;
    if (m > 0.08 && !a) {
      const prev = Math.floor(this.phase / Math.PI);
      this.phase += dt * (6.5 + m * 6.5);
      if (Math.floor(this.phase / Math.PI) !== prev) { G.audio.play('step', 0.12); if (m > 0.6) G.fx.dust(this.pos.x, this.pos.y, this.pos.z); }
      const s = Math.sin(this.phase);
      lL = s * 0.85 * m; lR = -s * 0.85 * m; aR = s * 0.6 * m; aL = -s * 0.6 * m;
      hipsY = Math.abs(Math.cos(this.phase)) * 0.06 * m; lean = 0.13 * m;
      if (this.tool) aR *= 0.35;
    } else if (!a) {
      hipsY = Math.sin(t * 2.2) * 0.012; aR = Math.sin(t * 1.4) * 0.05; aL = -aR; aRz = 0.04; aLz = -0.04;
    }
    if (a) {
      const k = clamp(a.t / a.def.dur);
      switch (a.kind) {
        case 'till': case 'dig':
          aR = kf(k, [0, 0, 0.42, -2.35, 0.54, -0.8, 0.72, -0.8, 1, 0]); aL = aR * 0.75; aLz = 0.35 * Math.sin(k * Math.PI);
          lean = kf(k, [0, 0, 0.42, -0.16, 0.54, 0.42, 0.72, 0.36, 1, 0]);
          tool = kf(k, [0, -0.3, 0.42, 0.35, 0.54, 1.25, 0.72, 1.25, 1, -0.3]);
          hipsY = kf(k, [0, 0, 0.42, 0.04, 0.54, -0.12, 1, 0]); lL = -0.25 * Math.sin(k * Math.PI); lR = 0.3 * Math.sin(k * Math.PI);
          break;
        case 'water':
          aR = kf(k, [0, 0, 0.22, -1.0, 0.82, -1.0, 1, 0]); tool = kf(k, [0, 0, 0.22, 1.45, 0.82, 1.45, 1, 0]); lean = 0.16 * Math.sin(k * Math.PI); aL = 0.2; break;
        case 'refill':
          aR = kf(k, [0, 0, 0.3, -0.75, 0.75, -0.75, 1, 0]); tool = kf(k, [0, 0, 0.3, 1.0, 0.75, 0.6, 1, 0]);
          lean = kf(k, [0, 0, 0.3, 0.55, 0.75, 0.55, 1, 0]); hipsY = kf(k, [0, 0, 0.3, -0.22, 0.75, -0.22, 1, 0]); lL = -0.6 * Math.sin(k * Math.PI); lR = 0.45 * Math.sin(k * Math.PI);
          break;
        case 'plant': case 'harvest': case 'sprinkler': case 'collect': {
          const c = Math.sin(k * Math.PI);
          hipsY = -0.3 * c; lean = 0.62 * c; lL = -0.75 * c; lR = 0.5 * c; tool = 0.3;
          aR = a.kind === 'harvest' ? kf(k, [0, 0, 0.45, -1.15, 0.8, -2.2, 1, 0]) : -1.15 * c; aL = a.kind === 'harvest' || a.kind === 'collect' ? aR : -0.3 * c;
          break;
        }
        case 'shake': aR = aL = -1.45 * Math.sin(Math.min(1, k * 4) * Math.PI / 2) * (k > 0.85 ? (1 - k) / 0.15 : 1) + Math.sin(k * 44) * 0.13; lean = 0.12 + Math.sin(k * 44) * 0.05; aRz = -0.2; aLz = 0.2; break;
        default: { // pet
          const c = Math.sin(k * Math.PI);
          hipsY = -0.2 * c; lean = 0.42 * c; lL = -0.5 * c; lR = 0.35 * c; aR = -1.2 * c + Math.sin(k * 26) * 0.16 * c;
        }
      }
    }
    if (this.fishing && !a) {   // holding the rod out over the water
      const f = G.fishing, pull = f.pull, sw = f.swing;
      aR = -1.25 - pull * 0.4 + Math.sin(t * 1.8) * 0.03; aL = -0.95 - pull * 0.35; aRz = -0.1; aLz = 0.34;
      lean = -0.05 - pull * 0.16 + sw * 0.2; tool = -0.5 - pull * 0.4 + sw * 1.5 * Math.sin(sw * Math.PI); hipsY = Math.sin(t * 2) * 0.01;
      lL = 0.12; lR = -0.12;
    }
    if (this.cheerT > 0 && !a && !this.fishing) {
      this.cheerT -= dt;
      const c = clamp(this.cheerT * 4) * 1;
      aR = -2.9 * c; aL = -2.9 * c; aRz = -0.35 * c; aLz = 0.35 * c; jump = Math.abs(Math.sin(t * 9.5)) * 0.32 * c; lean = -0.08 * c;
    }
    const L1 = 24;
    P.hipsY = damp(P.hipsY, hipsY, L1, dt); P.lean = damp(P.lean, lean, L1, dt);
    P.aR = damp(P.aR, aR, 30, dt); P.aL = damp(P.aL, aL, 30, dt); P.aRz = damp(P.aRz, aRz, L1, dt); P.aLz = damp(P.aLz, aLz, L1, dt);
    P.lL = damp(P.lL, lL, 30, dt); P.lR = damp(P.lR, lR, 30, dt); P.tool = damp(P.tool, tool, 30, dt);
    h.hips.position.y = 0.62 + P.hipsY; h.hips.rotation.x = P.lean;
    h.armR.rotation.x = P.aR; h.armL.rotation.x = P.aL; h.armR.rotation.z = P.aRz; h.armL.rotation.z = P.aLz;
    h.legL.rotation.x = P.lL; h.legR.rotation.x = P.lR;
    h.legL.position.y = h.legR.position.y = 0.62 + Math.min(0, P.hipsY) * 0.5;
    h.head.rotation.x = -P.lean * 0.5; h.head.rotation.y = a || m > 0.1 ? 0 : Math.sin(t * 0.5) * 0.25;
    h.hips.position.y += jump; h.legL.position.y += jump; h.legR.position.y += jump;
    if (this.tool) { this.tools[this.tool].rotation.x = P.tool; if (!a) { this.toolT -= dt; if (this.toolT <= 0) this.setTool(null); } }
  }
}
