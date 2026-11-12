// The neighbours behind the orders: each open order has a customer who walks up from the dock,
// waits by the market with a bubble showing what they would like, and goes home happy when it
// is delivered (or shrugs and leaves when the order is swapped).

import * as THREE from 'three';
import { Builder } from './geo.js';
import { M } from './materials.js';
import { makeHumanoid } from './models.js';
import { L } from './config.js';
import { G, TAU, clamp, angleDamp, rand } from './utils.js';
import { t, itemName, fmtNum } from './i18n.js';
import { groundHeight } from './terrain.js';
import { around } from './world.js';

// who they are: makeHumanoid options (+ s = body scale)
const WHO = {
  mabel:   { hair: 0xd9d6cf, shirt: 0xb48ad6, pants: 0x7a5aa8, bib: null, apron: 0xf4e9d8, hat: 'none', hairStyle: 'tail', s: 0.92 },
  otto:    { hair: 0x3a2a1c, shirt: 0xfaf6ee, pants: 0x3b3f4a, bib: null, apron: 0xfaf6ee, hat: 'cap', hatBand: 0xfaf6ee, mustache: true },
  finn:    { hair: 0x8d8d8d, shirt: 0x27406e, pants: 0x1f2f52, bib: null, hat: 'cap', hatBand: 0x1f2f52, scarf: 0xd9453a, mustache: true },
  clover:  { hair: 0xb7492b, shirt: 0x5fb85a, pants: 0x3f8f52, bib: null, hat: 'none', hairStyle: 'long', s: 0.96 },
  bo:      { hair: 0x6b4226, shirt: 0xf2d27e, pants: 0x8a5a34, bib: null, apron: 0xfaf6ee, hat: 'cap', hatBand: 0xfaf6ee, skin: 0xc98f62 },
  pete:    { hair: 0xeae3d3, shirt: 0x8a5a34, pants: 0x55595f, bib: 0x55595f, hat: 'straw', hatBand: 0x5a3418, mustache: true },
  juniper: { hair: 0x2a2018, shirt: 0xfaf6ee, pants: 0x3f93a8, bib: null, hat: 'none', hairStyle: 'tail', scarf: 0x3f93a8, skin: 0x9c6842 },
  wren:    { hair: 0xd9a441, shirt: 0xf2b632, pants: 0x3f62b5, bib: 0x3f62b5, hat: 'none', hairStyle: 'long', s: 0.7 },
  plum:    { hair: 0x55595f, shirt: 0x6b3fa0, pants: 0x2f2f38, bib: null, hat: 'cap', hatBand: 0x2f2f38, scarf: 0xf5c12e, mustache: true, s: 1.04 },
  hazel:   { hair: 0x6b4226, shirt: 0xe8762c, pants: 0x4a7f4a, bib: 0x4a7f4a, hat: 'straw', hatBand: 0xe8762c, hairStyle: 'tail', skin: 0xe8b48c },
};
// where they wait (left and right of the stall, off the spot where the farmer stands) and where they come from
const SPOTS = [{ x: -3.0, z: -7.1 }, { x: 2.3, z: -7.2 }, { x: 5.4, z: -6.5 }];
const GATE = { x: L.dock.x + 0.4, z: L.dock.z0 + 4.5 };
const SPEED = 2.3;

export class Visitors {
  constructor(scene) { this.scene = scene; this.list = []; this.queue = []; }

  /** Rebuild from the save: everybody already stands at the market. */
  sync() {
    for (const v of this.list) this.remove(v);
    this.list = []; this.queue = [];
    G.state.orders.forEach((o, i) => this.spawn(o, i, true));
  }
  remove(v) {
    this.scene.remove(v.root);
    const k = G.interactables.indexOf(v.it); if (k >= 0) G.interactables.splice(k, 1);
    const c = G.colliders.indexOf(v.col); if (c >= 0) G.colliders.splice(c, 1);
  }
  spawn(order, slot, instant) {
    const o = WHO[order.who] || WHO.hazel, h = makeHumanoid(o), spot = SPOTS[slot % SPOTS.length];
    const root = h.root; root.scale.setScalar(instant ? o.s || 1 : 0.01);
    const start = instant ? spot : GATE;
    root.position.set(start.x, groundHeight(start.x, start.z), start.z);
    const bubble = new THREE.Sprite(G.animals.bubbleMat(order.item)); bubble.center.set(0.5, 0); bubble.position.y = 2.25; bubble.scale.setScalar(0.9); bubble.renderOrder = 8; bubble.visible = false; root.add(bubble);
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2, 0.9)); proxy.position.y = 1; proxy.visible = false; root.add(proxy);
    // weather clothes: an umbrella over the head on wet days, a scarf and earmuffs in winter
    const extras = new THREE.Group(); root.add(extras);
    const um = new THREE.Group();
    const ub = new Builder(730); ub.cone(0.62, 0.32, 8, o.shirt === 0xfaf6ee ? 0x3f93a8 : o.shirt, 0, 2.62, 0); ub.box(0.045, 0.75, 0.045, 0x7d5230, 0, 2.15, 0.02); ub.box(0.09, 0.12, 0.045, 0x7d5230, 0, 1.8, 0.02, { rx: 0.5 });
    um.add(new THREE.Mesh(ub.build(), M.solid)); um.visible = false; extras.add(um);
    const sc = new THREE.Group();
    const sb = new Builder(731); sb.box(0.5, 0.14, 0.46, o.hatBand === 0xfaf6ee ? 0xd9453a : o.hatBand, 0, 1.06, 0); sb.box(0.12, 0.4, 0.1, 0xd9453a, 0.2, 0.86, 0.22, { rz: 0.2 });
    for (const x of [-0.27, 0.27]) sb.ico(0.11, 0, 0xd9453a, x, 1.46, 0);
    sb.box(0.5, 0.05, 0.05, 0x8a5a34, 0, 1.46, 0);
    sc.add(new THREE.Mesh(sb.build(), M.solid)); sc.visible = false; extras.add(sc);
    this.scene.add(root);
    const v = { order, slot, h, root, bubble, umbrella: um, scarf: sc, size: o.s || 1, state: instant ? 'wait' : 'arrive', path: null, yaw: instant ? 0 : Math.PI, phase: rand(TAU), speed: 0, wave: 0, near: false, col: { x: start.x, z: start.z, r: 0.34, dyn: true }, mood: 0 };
    if (!instant) v.path = G.nav.findPath(start.x, start.z, spot.x, spot.z) || [{ x: spot.x, z: spot.z }];
    const have = () => (G.state.inv[order.item] || 0) >= order.qty;
    v.it = {
      id: 'visitor', kind: 'visitor', label: () => t('who.' + order.who),
      hint: () => (have() ? t('visitor.ready') : t('visitor.wants', { n: order.qty, name: itemName(order.item), coins: fmtNum(order.coins) })), verb: () => t('visitor.verb'),
      pos: root.position, reach: 2.1, stand: (px, pz) => around(root.position.x, root.position.z, 1.25, px, pz), proxy, ringR: 0.55,
      act: () => { v.wave = 1.4; G.game.openMarket('orders'); },
    };
    v.it.off = !instant;
    proxy.userData.it = v.it; G.interactables.push(v.it);
    if (instant) G.colliders.push(v.col);
    this.list.push(v);
    return v;
  }
  /** The order in `slot` was delivered (happy) or swapped: its customer leaves and the next one sets out. */
  replace(slot, happy) {
    const v = this.list.find((x) => x.slot === slot && x.state !== 'leave');
    if (v) {
      v.state = 'leave'; v.it.off = true; v.bubble.visible = false; v.mood = happy ? 1.5 : 0.01;
      const c = G.colliders.indexOf(v.col); if (c >= 0) G.colliders.splice(c, 1);
      if (happy) { G.fx.hearts(v.root.position.x, 2.1, v.root.position.z, 5); v.wave = 1.5; }
      v.path = G.nav.findPath(v.root.position.x, v.root.position.z, GATE.x, GATE.z) || [{ x: GATE.x, z: GATE.z }];
    }
    this.queue.push({ slot, wait: rand(2.5, 5) });
  }

  update(dt, time) {
    const s = G.state, p = G.player.pos;
    for (let i = this.queue.length - 1; i >= 0; i--) {
      const q = this.queue[i]; q.wait -= dt;
      if (q.wait <= 0) { this.queue.splice(i, 1); if (s.orders[q.slot]) this.spawn(s.orders[q.slot], q.slot, false); }
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const v = this.list[i], pos = v.root.position, h = v.h;
      let moving = 0;
      if (v.mood > 0) v.mood -= dt;
      if (v.path && !(v.state === 'leave' && v.mood > 0.6)) {   // a happy customer waves before turning to go
        const w = v.path[0], dx = w.x - pos.x, dz = w.z - pos.z, d = Math.hypot(dx, dz);
        if (d < 0.18) { v.path.shift(); if (!v.path.length) v.path = null; }
        else { const st = Math.min(d, SPEED * dt); pos.x += (dx / d) * st; pos.z += (dz / d) * st; v.yaw = angleDamp(v.yaw, Math.atan2(dx, dz), 10, dt); moving = 1; }
      } else if (v.state === 'arrive' && !v.path) {
        v.state = 'wait'; v.it.off = false; v.col.x = pos.x; v.col.z = pos.z; G.colliders.push(v.col); G.audio.play('pop', 0.3);
      } else if (v.state === 'leave' && !v.path) {
        v.size -= dt * 3; if (v.size <= 0.02) { this.remove(v); this.list.splice(i, 1); continue; }
      }
      pos.y = groundHeight(pos.x, pos.z);
      if (v.state === 'wait') {
        const d = Math.hypot(p.x - pos.x, p.z - pos.z), near = d < 5.5;
        if (near && !v.near) v.wave = 1.3;
        v.near = near;
        v.yaw = angleDamp(v.yaw, near ? Math.atan2(p.x - pos.x, p.z - pos.z) : Math.atan2(L.market.x - pos.x, L.market.z - pos.z), 5, dt);
        const have = (s.inv[v.order.item] || 0) >= v.order.qty;
        v.bubble.visible = true; v.bubble.position.y = 2.25 + Math.sin(time * (have ? 6 : 2.6) + v.phase) * (have ? 0.12 : 0.05); v.bubble.scale.setScalar(have ? 1.05 : 0.9);
      }
      // growing in when they arrive, body language
      const target = v.state === 'leave' && !v.path ? v.size : (WHO[v.order.who] || {}).s || 1;
      v.root.scale.setScalar(Math.max(0.01, v.state === 'leave' && !v.path ? v.size : Math.min(target, v.root.scale.x + dt * 3)));
      const wet = Math.max(G.rainF || 0, G.snowF || 0) > 0.4, cold = G.season === 'winter';
      v.umbrella.visible = v.state === 'wait' && wet; v.scarf.visible = v.state === 'wait' && cold;
      if (v.umbrella.visible) { v.umbrella.rotation.z = Math.sin(time * 1.3 + v.phase) * 0.05; v.umbrella.rotation.y = time * 0.12; }
      v.root.rotation.y = v.yaw;
      v.speed = moving; if (moving) v.phase += dt * 9.5;
      v.wave = Math.max(0, v.wave - dt);
      const sw = Math.sin(v.phase) * moving, wv = clamp(v.wave * 3) * clamp((1.5 - v.wave) * 5 + 0.2);
      h.legL.rotation.x = sw * 0.8; h.legR.rotation.x = -sw * 0.8; h.armL.rotation.x = -sw * 0.6;
      h.armR.rotation.x = wv ? -2.7 * wv : sw * 0.6; h.armR.rotation.z = wv * (0.25 + Math.sin(time * 13) * 0.3);
      h.hips.position.y = 0.62 + (moving ? Math.abs(Math.cos(v.phase)) * 0.05 : Math.sin(time * 2.1 + v.phase) * 0.012) + (v.mood > 0.6 ? Math.abs(Math.sin(time * 10)) * 0.16 : 0);
      h.legL.position.y = h.legR.position.y = 0.62 + (v.mood > 0.6 ? Math.abs(Math.sin(time * 10)) * 0.16 : 0);
      h.head.rotation.y = moving ? 0 : Math.sin(time * 0.6 + v.phase) * 0.2;
    }
  }
}
