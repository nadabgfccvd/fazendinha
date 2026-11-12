// Decorations: things bought at the Market and put down anywhere on the island.
// They are saved with the farm, block the way like any other object (but never the way to
// something that matters — a placement that would cut a path is refused), and can be picked
// up again for a full refund.

import * as THREE from 'three';
import { Builder } from './geo.js';
import { M } from './materials.js';
import * as BD from './buildings.js';
import { P } from './models.js';
import { DECOR, DECOR_MAX, FIELD, TILE, L } from './config.js';
import { G, TAU } from './utils.js';
import { t, fmtNum } from './i18n.js';
import { groundHeight } from './terrain.js';
import { around } from './world.js';

const geoCache = {};
/** { solid, glow? } for a decoration (also used for its icon). */
export function decorGeometry(id) {
  if (geoCache[id]) return geoCache[id];
  const b = new Builder(600 + id.length * 7);
  let glow = null;
  switch (id) {
    case 'flowerpot':
      b.cyl(0.26, 0.19, 0.3, 8, 0xb5633c, 0, 0, 0); b.cyl(0.28, 0.28, 0.06, 8, 0x9a4f2e, 0, 0.27, 0);
      for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU, r = 0.13; b.box(0.03, 0.3 + (k % 2) * 0.1, 0.03, 0x4fa83d, Math.cos(a) * r, 0.3, Math.sin(a) * r); b.ico(0.085, 0, [0xff6b8a, 0xffd23f, 0xffffff, 0xc79bff, 0xff9a3c, 0x7ec8ff][k], Math.cos(a) * r, 0.64 + (k % 2) * 0.1, Math.sin(a) * r, { sy: 0.7 }); }
      break;
    case 'haybale': BD.hayBale(b, 0, 0, 0); break;
    case 'barrel': BD.barrel(b, 0, 0, 0); break;
    case 'fence':
      for (const x of [-0.6, 0, 0.6]) { b.box(0.12, 0.85, 0.08, 0xfaf4e6, x, 0, 0); b.prism([[-0.06, 0], [0.06, 0], [0, 0.1]], 0.08, 0xfaf4e6, x, 0.85, 0); }
      for (const x of [-0.3, 0.3]) { b.box(0.1, 0.72, 0.07, 0xf1ead8, x, 0, 0); b.prism([[-0.05, 0], [0.05, 0], [0, 0.09]], 0.07, 0xf1ead8, x, 0.72, 0); }
      b.box(1.5, 0.07, 0.05, 0xe6dcc4, 0, 0.25, -0.05); b.box(1.5, 0.07, 0.05, 0xe6dcc4, 0, 0.55, -0.05);
      break;
    case 'bench': b.geo(BD.benchGeo()); break;
    case 'gnome':
      b.cyl(0.17, 0.2, 0.3, 8, 0x3f62b5, 0, 0, 0); b.ico(0.16, 1, P.skin, 0, 0.42, 0, { jit: 0 });
      b.cone(0.17, 0.42, 8, 0xd9453a, 0, 0.5, 0); b.ico(0.13, 0, 0xffffff, 0, 0.33, 0.1, { sy: 1.2, jit: 0 });
      b.ico(0.035, 0, 0xf29a8a, 0, 0.43, 0.16); b.box(0.36, 0.06, 0.2, 0x5a3418, 0, 0, 0.02);
      break;
    case 'lamp': { const g = BD.lampGeo(); b.geo(g.solid); glow = g.glow; break; }
    case 'scarecrow': b.geo(BD.scarecrowGeo()); break;
    default: b.box(0.4, 0.4, 0.4, 0xff00ff, 0, 0, 0);
  }
  return (geoCache[id] = { solid: b.build(), glow });
}

export class Decor {
  constructor(scene) {
    this.scene = scene; this.items = []; this.on = false; this.id = null; this.rot = 0; this.pos = { x: 0, z: 0 }; this.ok = false;
    this.ghost = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0x8dff7a, transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false }));
    this.ghost.visible = false; this.ghost.renderOrder = 9; scene.add(this.ghost);
  }

  /** Rebuild every decoration from the save. */
  sync() {
    for (const it of [...this.items]) this.take(it, true);
    for (const rec of G.state.decor) this.add(rec);
    G.world.buildNav();
  }
  add(rec) {
    const def = DECOR[rec.id]; if (!def) return null;
    const geo = decorGeometry(rec.id), y = groundHeight(rec.x, rec.z), grp = new THREE.Group();
    const m = new THREE.Mesh(geo.solid, M.solid); m.castShadow = m.receiveShadow = true; grp.add(m);
    if (geo.glow) grp.add(new THREE.Mesh(geo.glow, M.glow));
    grp.position.set(rec.x, y, rec.z); grp.rotation.y = rec.r || 0; this.scene.add(grp);
    const proxy = new THREE.Mesh(new THREE.CylinderGeometry(def.r + 0.15, def.r + 0.15, def.h || 1.2, 8)); proxy.position.y = (def.h || 1.2) / 2; proxy.visible = false; grp.add(proxy);
    const item = { rec, grp, col: { x: rec.x, z: rec.z, r: def.r } };
    item.it = {
      id: 'decor', kind: 'decor', label: () => t('decor.' + rec.id), hint: () => t('decor.hint', { coins: fmtNum(def.cost) }), verb: () => t('decor.take'),
      pos: { x: rec.x, z: rec.z }, reach: def.r + 1.5, stand: (px, pz) => around(rec.x, rec.z, def.r + 0.75, px, pz), proxy, ringR: def.r + 0.25,
      act: () => this.pickUp(item),
    };
    proxy.userData.it = item.it; G.interactables.push(item.it); G.colliders.push(item.col);
    this.items.push(item);
    return item;
  }
  /** Remove a decoration from the world (and, unless `keep`, from the save). */
  take(item, keep = false) {
    this.scene.remove(item.grp);
    for (const [list, x] of [[G.interactables, item.it], [G.colliders, item.col], [this.items, item]]) { const k = list.indexOf(x); if (k >= 0) list.splice(k, 1); }
    if (!keep) { const k = G.state.decor.indexOf(item.rec); if (k >= 0) G.state.decor.splice(k, 1); }
  }
  pickUp(item) {
    const def = DECOR[item.rec.id]; this.take(item); G.world.buildNav();
    G.game.addCoins(def.cost, { x: item.rec.x, y: 1, z: item.rec.z }); G.fx.poof(item.rec.x, 0.5, item.rec.z, 10); G.audio.play('pop');
    G.ui.toast(t('decor.taken', { name: t('decor.' + item.rec.id), coins: fmtNum(def.cost) }), 'info', 3);
  }

  /** Every place the farmer must always be able to walk to. */
  mustReach() {
    const sp = L.spawn, out = [];
    for (const it of G.interactables) { if (it.off || it.kind === 'animal' || it.kind === 'dog' || it.kind === 'visitor' || it.kind === 'decor') continue; out.push(it.stand(sp.x, sp.z)); }
    out.push({ x: L.dock.x + 0.4, z: L.dock.z0 + 4.5 }, { x: L.pasture.x0 + 2, z: L.pasture.gateZ }, { x: L.coopYard.x1 - 2, z: L.coopYard.gateZ });
    return out;
  }
  /** Quick test for the ghost: is this a sensible spot at all? */
  fits(id, x, z) {
    const def = DECOR[id], pad = def.r + 0.25;
    if (!G.nav.free(x, z)) return false;
    if (x > FIELD.x0 - pad && x < FIELD.x0 + FIELD.cols * TILE + pad && z > FIELD.z0 - pad && z < FIELD.z0 + FIELD.rows * TILE + pad) return false;   // not on the field
    if (Math.abs(x - L.dock.x) < L.dock.w / 2 + pad && z > L.dock.z0 - 1) return false;                                                                // not on the dock
    for (const c of G.colliders) { if (c.dyn) continue; if (c.r !== undefined ? Math.hypot(c.x - x, c.z - z) < c.r + pad : (x > c.x0 - pad && x < c.x1 + pad && z > c.z0 - pad && z < c.z1 + pad)) return false; }
    const p = G.player.pos; return Math.hypot(p.x - x, p.z - z) > def.r + 0.5;
  }
  /** Put a decoration down. Returns null on success or the reason it was refused. */
  place(id, x, z, r = 0) {
    const s = G.state, def = DECOR[id];
    if (!def) return 'unknown';
    if (s.decor.length >= DECOR_MAX) return 'full';
    if (s.coins < def.cost) return 'coins';
    if (!this.fits(id, x, z)) return 'spot';
    const rec = { id, x: +x.toFixed(2), z: +z.toFixed(2), r: +r.toFixed(3) }, item = this.add(rec);
    G.world.buildNav();   // one rebuild per placement (the reachability test below uses it)
    const sp = G.nav.nearestFree(G.player.pos.x, G.player.pos.z, 3) || L.spawn;
    if (this.mustReach().some((p) => !G.nav.findPath(sp.x, sp.z, p.x, p.z))) { this.take(item, true); G.world.buildNav(); return 'blocks'; }   // refused: put the grid back
    s.decor.push(rec); s.coins -= def.cost; G.game.emit('decor', 1, id);
    G.fx.poof(x, 0.4, z, 10); G.audio.play('pop'); G.ui.dirty = true;
    return null;
  }

  // ── placing by hand ────────────────────────────────────────────────────────
  begin(id) {
    if (!DECOR[id] || G.mode !== 'play') return;
    this.on = true; this.id = id; this.rot = 0; G.mode = 'place'; G.controls.reset();
    this.ghost.geometry = decorGeometry(id).solid; this.ghost.visible = false;
    G.ui.placeBar(id);
  }
  end() {
    if (!this.on) return;
    this.on = false; this.ghost.visible = false; if (G.mode === 'place') G.mode = 'play';
    G.ui.placeBar(null); G.controls.reset(); G.game.save();
  }
  turn(dir = 1) { this.rot = (this.rot + dir * Math.PI / 4 + TAU) % TAU; this.ghost.rotation.y = this.rot; G.audio.play('tab'); }
  hover(cx, cy) {
    const p = G.controls.pick(cx, cy); if (!p || p.x === undefined) { this.ghost.visible = false; return; }
    const x = Math.round(p.x * 2) / 2, z = Math.round(p.z * 2) / 2;
    this.pos.x = x; this.pos.z = z; this.ok = this.fits(this.id, x, z) && G.state.coins >= DECOR[this.id].cost && G.state.decor.length < DECOR_MAX;
    this.ghost.visible = true; this.ghost.position.set(x, groundHeight(x, z) + 0.02, z); this.ghost.rotation.y = this.rot;
    this.ghost.material.color.setHex(this.ok ? 0x8dff7a : 0xff6b5a);
  }
  click(cx, cy) {
    this.hover(cx, cy); if (!this.ghost.visible) return;
    const why = this.place(this.id, this.pos.x, this.pos.z, this.rot);
    if (why) { G.audio.play('error'); G.ui.toast(t('decor.no.' + why), 'bad', 2.6); }
    else { G.ui.placeBar(this.id); this.hover(cx, cy); }
  }
}
