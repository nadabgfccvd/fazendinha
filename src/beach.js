// Beachcombing: every morning the sea leaves a few things on the sand — shells, starfish and,
// now and then, a bottle with a note in it. Walk the shore and pick them up.

import * as THREE from 'three';
import { M } from './materials.js';
import { itemGeometry } from './models.js';
import { BEACH, BEACH_MAX, CROPS, CROP_IDS, L } from './config.js';
import { islandSDF, groundHeight } from './terrain.js';
import { G, TAU, rand, pick } from './utils.js';
import { t, itemName, seedsName } from './i18n.js';
import { around } from './world.js';
import { rollFind } from './beach-rules.js';

const NOTES = 6;

export class Beach {
  constructor(scene) { this.scene = scene; this.items = []; this.glintT = 1; }

  sync() {
    for (const it of [...this.items]) this.remove(it);
    for (const rec of G.state.beach) this.add(rec);
  }
  add(rec) {
    const y = groundHeight(rec.x, rec.z), m = new THREE.Mesh(itemGeometry(rec.k), M.char);
    m.position.set(rec.x, y + 0.02, rec.z); m.rotation.set(rec.k === 'bottle' ? 1.2 : rec.k === 'starfish' ? 0 : 0.5, rec.a || 0, 0.15); m.scale.setScalar(rec.k === 'bottle' ? 0.75 : 0.95); m.castShadow = true;
    this.scene.add(m);
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 1.1)); proxy.position.set(rec.x, y + 0.4, rec.z); proxy.visible = false; this.scene.add(proxy);
    const item = { rec, m, proxy };
    item.it = {
      id: 'find', kind: 'find', label: () => (rec.k === 'bottle' ? t('beach.bottle') : itemName(rec.k)), hint: () => t('beach.hint'), verb: () => t(rec.k === 'bottle' ? 'beach.open' : 'beach.take'),
      pos: { x: rec.x, z: rec.z }, reach: 1.7, stand: (px, pz) => around(rec.x, rec.z, 0.8, px, pz), proxy, ringR: 0.5,
      act: () => G.player.startAction('collect', { x: rec.x, z: rec.z }, () => this.collect(item)),
    };
    proxy.userData.it = item.it; G.interactables.push(item.it);
    this.items.push(item);
  }
  remove(item) {
    this.scene.remove(item.m); this.scene.remove(item.proxy);
    for (const [list, x] of [[G.interactables, item.it], [this.items, item]]) { const k = list.indexOf(x); if (k >= 0) list.splice(k, 1); }
  }
  collect(item) {
    const s = G.state, rec = item.rec, k = s.beach.indexOf(rec); if (k < 0) return;
    s.beach.splice(k, 1); this.remove(item);
    const pos = { x: rec.x, y: 0.8, z: rec.z }, game = G.game;
    G.fx.sparkle(rec.x, 0.5, rec.z, 8); game.emit('find', 1, rec.k);
    if (rec.k !== 'bottle') { game.addItem(rec.k, 1, pos); game.addXP(BEACH[rec.k].xp, pos); G.audio.play('harvest'); return; }
    // a bottle: a few coins or seeds, and a note
    const note = t('beach.note.' + (1 + Math.floor(Math.random() * NOTES)));
    if (Math.random() < 0.6) { const n = 30 + s.level * 8 + Math.floor(Math.random() * 30); game.addCoins(n, pos); G.audio.play('coin'); G.ui.toast(t('beach.coins', { n, note }), 'good', 7); }
    else {
      const id = pick(CROP_IDS.filter((c) => CROPS[c].level <= s.level)), n = 3 + Math.floor(Math.random() * 3);
      s.seeds[id] += n; G.audio.play('pop'); G.ui.toast(t('beach.seeds', { n, name: seedsName(id), note }), 'good', 7); G.ui.dirty = true;
    }
    game.addXP(4, pos);
  }
  /** The tide brings up to `n` new things (never more than BEACH_MAX on the sand). */
  wash(n) {
    const s = G.state; let added = 0;
    for (let tries = 0; tries < 400 && added < n && s.beach.length < BEACH_MAX; tries++) {
      const x = rand(-40, 40), z = rand(-32, 32), d = islandSDF(x, z);
      if (d > -0.55 || d < -1.9 || !G.nav.free(x, z)) continue;
      if (Math.abs(x - L.dock.x) < 3.5 && z > 20) continue;                          // not under the dock
      if (s.beach.some((b) => Math.hypot(b.x - x, b.z - z) < 5)) continue;           // spread them out
      const rec = { k: rollFind(Math.random()), x: +x.toFixed(2), z: +z.toFixed(2), a: +rand(TAU).toFixed(2) };
      s.beach.push(rec); this.add(rec); added++;
    }
    return added;
  }
  update(dt) {
    // a glint now and then, so they catch the eye
    this.glintT -= dt;
    if (this.glintT <= 0 && this.items.length) { this.glintT = rand(0.5, 1.4); const it = pick(this.items); G.fx.sparkle(it.rec.x, 0.35, it.rec.z, 1, 0xffffff, 0.3); }
  }
}
