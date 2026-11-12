// The Fishing Derby: on the second day of summer a stand appears by the dock.
// Talk to it to start ninety seconds of fishing; every fish caught scores points,
// and at the end you are ranked against three neighbours and paid a prize.

import * as THREE from 'three';
import { Builder } from './geo.js';
import { M } from './materials.js';
import { itemGeometry } from './models.js';

import { G } from './utils.js';
import { t, fmtNum, itemName } from './i18n.js';
import { groundHeight } from './terrain.js';
import { around } from './world.js';
import { DERBY_SECONDS, RIVALS, derbyScore, derbyPlace, derbyPrize } from './derby-rules.js';

const SPOT = { x: 5.5, z: 24.5 };

function standGeometry() {
  const b = new Builder(710);
  // table
  b.box(1.7, 0.12, 0.9, 0xc99a62, 0, 0.72, 0); b.box(1.76, 0.06, 0.96, 0x7d5230, 0, 0.68, 0);
  for (const x of [-0.72, 0.72]) for (const z of [-0.32, 0.32]) b.box(0.1, 0.7, 0.1, 0x7d5230, x, 0, z);
  // bunting over the table
  b.box(0.07, 1.5, 0.07, 0x7d5230, -0.82, 0.8, -0.38); b.box(0.07, 1.5, 0.07, 0x7d5230, 0.82, 0.8, -0.38);
  for (let k = 0; k < 7; k++) { const x = -0.75 + k * 0.25; b.prism([[-0.1, 0], [0.1, 0], [0, -0.22]], 0.02, [0xe2463a, 0xffd23f, 0x3f93a8, 0x6cba4a][k % 4], x, 2.24, -0.38); }
  // the cup, with a fish leaping out of it
  b.cyl(0.12, 0.07, 0.12, 8, P_GOLD, 0, 0.84, 0); b.cyl(0.07, 0.07, 0.26, 8, P_GOLD, 0, 0.96, 0);
  b.cyl(0.22, 0.12, 0.32, 10, P_GOLD, 0, 1.22, 0); b.cyl(0.23, 0.23, 0.04, 10, 0xffe58a, 0, 1.54, 0);
  for (const s of [-1, 1]) b.cyl(0.045, 0.045, 0.24, 6, P_GOLD, s * 0.26, 1.28, 0, { rz: s * 0.5 });
  b.geo(itemGeometry('seabass'), 0, 1.68, 0, { rx: -0.5, ry: 0.7, s: 0.7 });
  // a bucket of bait
  b.cyl(0.2, 0.17, 0.28, 8, 0x8fa3b5, 0.62, 0.78, 0.16); b.cyl(0.21, 0.21, 0.04, 8, 0x6f8294, 0.62, 1.04, 0.16);
  return b.build();
}
const P_GOLD = 0xf5c12e;

export class Derby {
  constructor(scene, root) {
    this.scene = scene; this.active = false; this.left = 0; this.score = 0; this.caught = 0; this.bestFish = null;
    const y = groundHeight(SPOT.x, SPOT.z);
    const g = new THREE.Group(); g.position.set(SPOT.x, y, SPOT.z); g.rotation.y = -0.4;
    const m = new THREE.Mesh(standGeometry(), M.solid); m.castShadow = m.receiveShadow = true; g.add(m);
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.4, 1.1)); proxy.position.y = 1.2; proxy.visible = false; g.add(proxy);
    g.visible = false; scene.add(g); this.group = g;
    this.col = { x: SPOT.x, z: SPOT.z, r: 0.75, dyn: true };
    this.it = {
      id: 'derby', kind: 'derby', off: true, label: () => t('derby.stand'),
      hint: () => (this.active ? t('derby.running', { pts: fmtNum(this.score), sec: Math.ceil(this.left) }) : t('derby.hint', { best: fmtNum(G.state.derbyBest || 0) })),
      verb: () => (this.active ? t('derby.status') : t('derby.start')),
      pos: { x: SPOT.x, z: SPOT.z }, reach: 2.1, stand: (px, pz) => around(SPOT.x, SPOT.z, 1.5, px, pz), proxy, ringR: 0.9,
      act: () => this.enter(),
    };
    proxy.userData.it = this.it; G.interactables.push(this.it);
    this.panel = document.createElement('div'); this.panel.id = 'derby-panel'; this.panel.className = 'hidden'; root.appendChild(this.panel);
  }

  isDay() { const f = G.game.festival(); return !!f && f.id === 'derby'; }
  enter() {
    const s = G.state;
    if (!this.isDay()) { G.ui.toast(t('derby.notToday'), 'info', 4); G.audio.play('error'); return; }
    if (!s.rod) { G.ui.toast(t('fish.needRod'), 'info', 4); G.audio.play('error'); return; }
    if (this.active) { G.ui.toast(t('derby.running', { pts: fmtNum(this.score), sec: Math.ceil(this.left) }), 'info', 3); return; }
    this.start();
  }
  start(seconds = DERBY_SECONDS) {
    this.active = true; this.day = G.state.day; this.left = seconds; this.score = 0; this.caught = 0; this.bestFish = null;
    G.state.derbyPlays = (G.state.derbyPlays || 0) + 1;
    G.audio.play('order'); G.ui.toast(t('derby.go', { sec: Math.round(seconds) }), 'good', 5);
    G.fx.confetti(SPOT.x, 2.4, SPOT.z, 40); G.world.keeperWave = 1.6;
    this.render();
  }
  catchFish(id, cm, pos) {
    if (!this.active) return 0;
    const pts = derbyScore(id, cm);
    this.score += pts; this.caught++;
    if (!this.bestFish || cm > this.bestFish.cm) this.bestFish = { id, cm };
    G.ui.floatText(pos || { x: G.player.pos.x, y: 2, z: G.player.pos.z }, `+${pts} ${t('derby.pts')}`, 'gold');
    this.render();
    return pts;
  }
  finish() {
    if (!this.active) return;
    this.active = false;
    const s = G.state, place = derbyPlace(this.score), prize = derbyPrize(this.score);
    s.derbyBest = Math.max(s.derbyBest || 0, this.score);
    s.derbyPlace = Math.min(s.derbyPlace || 9, place);
    G.game.addCoins(prize.coins, { x: SPOT.x, y: 2, z: SPOT.z }); G.game.addXP(prize.xp);
    G.game.emit('derby'); if (place === 1) G.game.emit('derbywin'); G.game.checkAchievements();
    G.audio.play(place === 1 ? 'win' : 'quest'); G.fx.confetti(SPOT.x, 2.8, SPOT.z, place === 1 ? 90 : 35);
    G.ui.banner(t('derby.place.' + place), t('derby.result', { pts: fmtNum(this.score), n: this.caught, coins: fmtNum(prize.coins) }));
    if (this.bestFish) G.ui.toast(t('derby.best', { name: itemName(this.bestFish.id), cm: this.bestFish.cm }), 'info', 5);
    G.game.save(); this.render();
  }
  render() {
    const el = this.panel;
    el.classList.toggle('hidden', !this.active);
    if (!this.active) { el.innerHTML = ''; return; }
    const next = RIVALS.filter((r) => r.score > this.score).sort((a, b) => a.score - b.score)[0];
    el.innerHTML = `<div class="d-head">${t('derby.title')}</div><div class="d-time">${Math.max(0, Math.ceil(this.left))}s</div>
      <div class="d-score">${fmtNum(this.score)} <small>${t('derby.pts')}</small></div>
      <div class="d-bar"><i style="width:${Math.min(100, (this.score / (next ? next.score : 200)) * 100)}%"></i></div>
      <div class="d-next">${next ? t('derby.next', { who: t('who.' + next.who), pts: fmtNum(next.score) }) : t('derby.leading')}</div>`;
  }
  update(dt, time) {
    const show = this.isDay();
    if (this.group.visible !== show) {
      this.group.visible = show; this.it.off = !show;
      const k = G.colliders.indexOf(this.col); if (show && k < 0) G.colliders.push(this.col); else if (!show && k >= 0) G.colliders.splice(k, 1);
    }
    if (show) { // the little fish on the cup turns, so the stand is easy to spot
      this.group.rotation.z = Math.sin(time * 2) * 0.01;
      if (Math.random() < dt * 0.6) G.fx.sparkle(SPOT.x, 2.1, SPOT.z, 1, 0xffe58a, 0.3);
    }
    if (!this.active) return;
    if (!show || G.state.day !== this.day) { this.finish(); return; }
    const before = Math.ceil(this.left);
    this.left -= dt;
    if (Math.ceil(this.left) !== before) this.render();
    if (this.left <= 0) this.finish();
  }
}
