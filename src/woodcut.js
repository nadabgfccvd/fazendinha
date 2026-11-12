// The woodsman: hired at the Market, he spends the working day on the pine hill, felling the odd
// branch and stacking logs by the barn. Each pile of ten is worth coins; walk up to him to collect.

import * as THREE from 'three';
import { Builder } from './geo.js';
import { makeHumanoid } from './models.js';
import { M } from './materials.js';
import { L, WOODCUT } from './config.js';
import { G, angleDamp, rand } from './utils.js';
import { t } from './i18n.js';
import { groundHeight } from './terrain.js';
import { around } from './world.js';

const LOOK = { hair: 0x6b4226, shirt: 0xb93b32, pants: 0x3b3f4a, bib: null, hat: 'cap', hatBand: 0x8f2b26, mustache: true, skin: 0xe8b48c };
export const woodcutLook = LOOK;
const HOME = { x: L.barn.x - 3.4, z: L.barn.z + 4.6 };          // by the barn doors
const WORK = { x: 25.6, z: -19.8 };                              // a clearing under the pines, clear of the silo
const LOGS_PER_PILE = 10;

function pileGeometry() {
  const b = new Builder(950);
  for (let k = 0; k < 6; k++) {
    const row = Math.floor(k / 3), x = ((k % 3) - 1) * 0.36 + (row ? 0.18 : 0), y = row * 0.32 + 0.16;
    b.cyl(0.16, 0.16, 1.0, 7, k % 2 ? 0xb5814e : 0x9a6a3c, x, y, 0, { rx: Math.PI / 2, face: 0.04 });
    b.cyl(0.165, 0.165, 0.03, 7, 0xd8ab72, x, y, 0.51, { rx: Math.PI / 2, jit: 0 });
    b.cyl(0.165, 0.165, 0.03, 7, 0xd8ab72, x, y, -0.51, { rx: Math.PI / 2, jit: 0 });
  }
  b.box(1.1, 0.06, 1.1, 0x7d5230, 0, 0, 0);
  return b.build();
}

export class Woodcut {
  constructor(scene) {
    this.scene = scene;
    this.h = makeHumanoid(LOOK); this.root = this.h.root; this.root.visible = false; scene.add(this.root);
    this.root.position.set(HOME.x, 0, HOME.z);
    this.pileGeo = pileGeometry(); this.piles = []; this.logT = 0; this.phase = 0; this.swing = 0;
    this.group = new THREE.Group(); scene.add(this.group);
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2, 0.9)); proxy.position.y = 1; proxy.visible = false; this.root.add(proxy);
    this.it = {
      id: 'woodcut', kind: 'woodcut', off: true, label: () => t('wood.name'),
      hint: () => t('wood.work.' + (G.game.woodPiles() > 0 ? 'ready' : this.root.visible ? 'busy' : 'home')),
      verb: () => (G.game.woodPiles() > 0 ? t('wood.collect') : t('wood.verb')),
      pos: this.root.position, reach: 2.2, stand: (px, pz) => around(this.root.position.x, this.root.position.z, 1.3, px, pz), proxy, ringR: 0.6,
      act: () => this.talk(),
    };
    proxy.userData.it = this.it; G.interactables.push(this.it);
  }
  /** Collect the stacks (or chat, when there is nothing to collect). */
  talk() {
    if (G.game.woodPiles() > 0) { G.game.collectWood({ x: this.root.position.x, y: 1, z: this.root.position.z }); this.rebuild(); return; }
    G.audio.play('click'); G.ui.toast(t(this.root.visible ? 'wood.hello.busy' : 'wood.hello.home'), 'info', 4);
  }
  /** One stack of logs per ten logs he has cut, up to six of them. */
  rebuild() {
    const want = Math.min(6, G.game.woodPiles());
    while (this.piles.length > want) { const m = this.piles.pop(); this.group.remove(m); }
    while (this.piles.length < want) {
      const m = new THREE.Mesh(this.pileGeo, M.solid), k = this.piles.length;
      m.position.set(HOME.x + 1.7 + (k % 3) * 1.35, groundHeight(HOME.x, HOME.z), HOME.z + 1.2 + Math.floor(k / 3) * 1.35);
      m.rotation.y = rand(0.6) - 0.3; m.castShadow = m.receiveShadow = true;
      this.group.add(m); this.piles.push(m);
    }
  }
  /** After loading, hiring, or a change of working hours. */
  sync() {
    const s = G.state, h = G.game.hour(), day = s.woodcut && h >= WOODCUT.from && h < WOODCUT.to;
    const p = day ? WORK : HOME;
    this.root.position.set(p.x, groundHeight(p.x, p.z), p.z);
    this.root.visible = !!day; this.it.off = !day; this.logT = 0;
    this.rebuild();
  }
  /** Called every frame; only counts logs while he is at work. */
  tick(dt) {
    const s = G.state; if (!s.woodcut) { if (this.root.visible) { this.root.visible = false; this.it.off = true; } return; }
    const h = G.game.hour(), day = h >= WOODCUT.from && h < WOODCUT.to;
    if (day !== this.root.visible) { this.sync(); G.game.save(); }
    if (!day) return;
    // one log every (day length / 24 / WOODCUT.hourly) real seconds — 14 an hour by default
    const perLog = G.game.dayLength() / 24 / WOODCUT.hourly;
    this.logT += dt;
    if (this.logT >= perLog) {
      this.logT = 0; s.logs = (s.logs || 0) + 1; G.game.emit('log');
      if (s.logs % LOGS_PER_PILE === 0) { this.rebuild(); G.game.save(); G.ui.toast(t('wood.pile', { n: G.game.woodPiles() }), 'good', 3.5); G.audio.play('pop'); }
    }
    // the body: chop, pause, chop
    this.phase += dt; this.swing = Math.max(0, Math.sin(this.phase * 2.2));
    const w = this.swing;
    this.h.armR.rotation.x = -0.4 - w * 1.5; this.h.armL.rotation.x = -0.3 - w * 1.2;
    this.h.hips.rotation.x = 0.1 + w * 0.18; this.h.hips.position.y = 0.62 + Math.abs(Math.sin(this.phase * 2.2)) * 0.02;
    this.h.head.rotation.x = -0.1 - w * 0.1;
    this.root.rotation.y = angleDamp(this.root.rotation.y, 0.6, 2, dt);
  }
}
