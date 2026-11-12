// Travel stops: one bush-with-a-signpost per pen. Walk up to a stop and press the action to be
// carried to the other one, so getting from the coop to the pasture is a moment instead of a walk.

import * as THREE from 'three';
import { Builder } from './geo.js';
import { M } from './materials.js';
import { P } from './models.js';
import { TRANSIT } from './config.js';
import { G, TAU, rand } from './utils.js';
import { t } from './i18n.js';
import { groundHeight } from './terrain.js';
import { around } from './world.js';
import { zoneAt, placeBlock } from './transit-rules.js';

function stopGeometry() {
  const b = new Builder(801);
  // a trimmed hedge arch with a signpost in front
  for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 1.5 + Math.PI * 1.25; b.ico(0.34, 1, k % 2 ? 0x4fae3c : 0x3f9a36, Math.cos(a) * 0.62, 0.62 + Math.sin(a) * 0.55 + 0.2, 0, { noise: 0.1, face: 0.06 }); }
  for (const s of [-1, 1]) b.cyl(0.11, 0.14, 0.62, 6, P.woodDark, s * 0.6, 0, 0.12);
  b.box(0.1, 1.1, 0.1, P.woodDark, 0.95, 0, 0.3);
  b.box(0.68, 0.34, 0.06, 0x3f93a8, 0.95, 0.86, 0.33);
  b.prism([[0, 0], [-0.16, 0.12], [-0.16, -0.12]], 0.04, 0xffd23f, 0.6, 0.86, 0.33);
  // a little beacon that glimmers
  b.ico(0.13, 1, 0xffe58a, 0, 1.46, 0, { jit: 0 });
  b.box(0.05, 0.3, 0.05, P.woodDark, 0, 1.18, 0);
  return b.build();
}

export class Transit {
  constructor(scene) {
    this.scene = scene; this.stops = []; this.on = false; this.pos = { x: 0, z: 0 }; this.ok = false; this.rot = 0;
    this.geo = stopGeometry();
    this.ghost = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ color: 0x8dff7a, transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false }));
    this.ghost.visible = false; this.ghost.renderOrder = 9; scene.add(this.ghost);
  }
  sync() {
    for (const s of [...this.stops]) this.remove(s, true);
    for (const rec of G.state.transit) this.add(rec);
    G.world.buildNav();
  }
  add(rec) {
    const grp = new THREE.Group();
    const m = new THREE.Mesh(this.geo, M.solid); m.castShadow = m.receiveShadow = true; grp.add(m);
    const light = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 1), M.glow); light.position.y = 1.46; grp.add(light);
    grp.position.set(rec.x, groundHeight(rec.x, rec.z), rec.z); grp.rotation.y = rec.r || 0; this.scene.add(grp);
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.8, 1.2)); proxy.position.y = 0.9; proxy.visible = false; grp.add(proxy);
    const stop = { rec, grp, col: { x: rec.x, z: rec.z, r: 0.5 } };
    const other = () => this.stops.find((s) => s !== stop);
    stop.it = {
      id: 'transit', kind: 'transit', label: () => t('transit.stop', { zone: t('zone.' + rec.zone) }),
      hint: () => (other() ? t('transit.hint', { zone: t('zone.' + other().rec.zone) }) : t('transit.alone')),
      verb: () => (other() ? t('transit.verb') : t('transit.aloneShort')),
      pos: { x: rec.x, z: rec.z }, reach: 2.2, stand: (px, pz) => around(rec.x, rec.z, 1.5, px, pz), proxy, ringR: 0.8,
      act: () => { const o = other(); if (!o) { G.ui.toast(t('transit.alone'), 'info', 4); G.audio.play('error'); return; } G.game.travel(o.rec); },
    };
    proxy.userData.it = stop.it; G.interactables.push(stop.it); G.colliders.push(stop.col);
    this.stops.push(stop);
    return stop;
  }
  remove(stop, keep = false) {
    this.scene.remove(stop.grp);
    for (const [list, x] of [[G.interactables, stop.it], [G.colliders, stop.col], [this.stops, stop]]) { const k = list.indexOf(x); if (k >= 0) list.splice(k, 1); }
    if (!keep) { const k = G.state.transit.indexOf(stop.rec); if (k >= 0) G.state.transit.splice(k, 1); }
  }

  /** Start placing a stop (called from the market's Decor tab). */
  begin() {
    if (G.mode !== 'play') return;
    if (G.state.level < TRANSIT.level) { G.ui.toast(t('transit.locked', { n: TRANSIT.level }), 'info', 3.5); return; }
    this.on = true; G.mode = 'transit'; G.controls.reset(); G.ui.placeBar('transit');
  }
  end() {
    if (!this.on) return;
    this.on = false; this.ghost.visible = false; if (G.mode === 'transit') G.mode = 'play';
    G.ui.placeBar(null); G.controls.reset(); G.game.save();
  }
  fits(x, z) {
    return placeBlock(x, z, G.state.transit) === null && G.nav.free(x, z) && G.state.coins >= TRANSIT.cost;
  }
  hover(cx, cy) {
    const p = G.controls.pick(cx, cy); if (!p || p.x === undefined) { this.ghost.visible = false; return; }
    const x = Math.round(p.x * 2) / 2, z = Math.round(p.z * 2) / 2;
    this.pos.x = x; this.pos.z = z; this.ok = this.fits(x, z);
    this.ghost.visible = true; this.ghost.position.set(x, groundHeight(x, z) + 0.02, z);
    this.ghost.material.color.setHex(this.ok ? 0x8dff7a : 0xff6b5a);
  }
  click(cx, cy) {
    this.hover(cx, cy); if (!this.ghost.visible) return;
    const why = this.place(this.pos.x, this.pos.z);
    if (why) { G.audio.play('error'); G.ui.toast(t('transit.no.' + why), 'bad', 3); } else { G.ui.placeBar('transit'); this.hover(cx, cy); }
  }
  /** Add a stop. Returns null on success, or 'zone' / 'full' / 'near' / 'coins' / 'spot'. */
  place(x, z) {
    const s = G.state;
    if (s.level < TRANSIT.level) return 'locked';
    if (!this.fits(x, z)) {
      const why = placeBlock(x, z, s.transit);
      if (why) return why;
      if (s.coins < TRANSIT.cost) return 'coins';
      return 'spot';
    }
    const rec = { zone: zoneAt(x, z), x: +x.toFixed(2), z: +z.toFixed(2), r: +(rand(TAU)).toFixed(2) };
    this.add(rec); s.transit.push(rec); s.coins -= TRANSIT.cost;
    G.game.emit('transit', 1); G.world.buildNav();
    G.fx.poof(x, 0.5, z, 12, 0xe9ffdc); G.audio.play('pop'); G.ui.dirty = true;
    if (s.transit.length === 2) G.ui.toast(t('transit.pair'), 'good', 5);
    return null;
  }
  update(dt, time) {
    for (const st of this.stops) {
      const glow = st.grp.children[1];
      if (glow) glow.scale.setScalar(1 + Math.sin(time * 3 + st.rec.x) * 0.12);
      st.grp.rotation.y = (st.rec.r || 0) + Math.sin(time * 0.7 + st.rec.z) * 0.03;
    }
    if (this.on && Math.random() < dt * 2 && this.ghost.visible) G.fx.sparkle(this.pos.x, 1.2, this.pos.z, 1, this.ok ? 0xd4ffc4 : 0xffb3a8, 0.3);
  }
}
