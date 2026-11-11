// Livestock (chickens, cows, sheep), the orchard's apple trees and Biscuit the dog.

import * as THREE from 'three';
import { makeChicken, makeCow, makeSheep, makeDog, appleTreeGeometry, applesGeometry } from './models.js';
import { M } from './materials.js';
import { groundHeight } from './terrain.js';
import { resolveCollisions } from './nav.js';
import { around } from './world.js';
import { walkable } from './player.js';
import { ANIMALS, PRODUCTS, L, TREE_TIME } from './config.js';
import { G, TAU, clamp, damp, angleDamp, smoothstep, rand } from './utils.js';
import { t, fmtSecs, itemName, animalName } from './i18n.js';

const MAKE = { chicken: makeChicken, cow: makeCow, sheep: makeSheep };
const PEN = { coop: L.coopYard, pasture: L.pasture };
const SOUND = { chicken: 'cluck', cow: 'moo', sheep: 'baa' };

export class Animals {
  constructor(scene) {
    this.scene = scene; this.list = []; this.mats = {};

    // orchard
    this.trees = L.orchard.map(([x, z], i) => {
      const g = new THREE.Group(); g.position.set(x, groundHeight(x, z) - 0.04, z); g.rotation.y = i * 1.7; g.scale.setScalar(0.95 + (i % 2) * 0.12);
      const tree = new THREE.Mesh(appleTreeGeometry(40 + i), M.tree), apples = new THREE.Mesh(applesGeometry(), M.tree);
      tree.castShadow = tree.receiveShadow = true; apples.castShadow = true; g.add(tree, apples); scene.add(g);
      G.colliders.push({ x, z, r: 0.5 });
      const proxy = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 0.6, 4.4, 6)); proxy.position.set(x, 2.2, z); proxy.visible = false; scene.add(proxy);
      const ready = () => G.state.trees[i] >= TREE_TIME;
      const it = {
        id: 'tree' + i, kind: 'tree', label: () => t('it.tree'), hint: () => (ready() ? t('it.tree.ready') : t('it.tree.wait', { t: fmtSecs(TREE_TIME - G.state.trees[i]) })), verb: () => t(ready() ? 'it.tree.shake' : 'it.tree.shake0'),
        pos: { x, z }, reach: 2.3, stand: (px, pz) => around(x, z, 1.35, px, pz), proxy, ringR: 1.1,
        act: () => G.player.startAction('shake', { x, z }, () => this.shake(i)),
      };
      proxy.userData.it = it; G.interactables.push(it);
      return { g, apples, x, z, shakeT: 0 };
    });

    // the dog
    const d = makeDog(); scene.add(d.root);
    d.root.position.set(L.spawn.x + 1.6, 0, L.spawn.z + 0.4);
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.0, 1.2)); proxy.position.y = 0.5; proxy.visible = false; d.root.add(proxy);
    this.dog = { m: d, yaw: 0, path: null, pathT: 0, follow: false, idleT: 0, hop: 0, phase: 0, speed: 0, sit: 0 };
    const it = {
      id: 'dog', kind: 'dog', label: () => t('it.dog'), hint: () => t(G.state.dogDay === G.state.day ? 'it.dog.hint' : 'it.dog.sniff'), verb: () => t('it.dog.verb'),
      pos: d.root.position, reach: 1.9, stand: (px, pz) => around(d.root.position.x, d.root.position.z, 1.1, px, pz), proxy, ringR: 0.6,
      act: () => G.player.startAction('pet', d.root.position, () => { this.dog.hop = 0.5; G.fx.hearts(d.root.position.x, 1.0, d.root.position.z, 4); G.audio.play('bark'); G.game.emit('petdog'); G.game.dogGift({ x: d.root.position.x, y: 0.9, z: d.root.position.z }); }),
    };
    proxy.userData.it = it; G.interactables.push(it);
  }

  bubbleMat(id) {
    if (!this.mats[id]) {
      const cv = document.createElement('canvas'); cv.width = cv.height = 128;
      const c = cv.getContext('2d');
      c.beginPath(); c.arc(64, 54, 46, Math.PI / 2 + 0.32, Math.PI / 2 - 0.32); c.lineTo(64, 122); c.closePath();
      c.fillStyle = '#fffdf5'; c.fill(); c.lineWidth = 7; c.strokeStyle = '#6b4226'; c.lineJoin = 'round'; c.stroke();
      if (G.iconCanvas[id]) c.drawImage(G.iconCanvas[id], 24, 14, 80, 80);
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      this.mats[id] = new THREE.SpriteMaterial({ map: tex, depthWrite: false, toneMapped: false, fog: false });
    }
    return this.mats[id];
  }

  /** Create the 3D entity for a saved animal record. */
  add(rec, poof = false) {
    const info = ANIMALS[rec.type], pen = PEN[info.pen], m = MAKE[rec.type](rec.v || 0);
    if (rec.x === undefined || !G.nav.free(rec.x, rec.z)) {
      for (let k = 0; k < 40; k++) { rec.x = rand(pen.x0 + 1.2, pen.x1 - 1.2); rec.z = rand(pen.z0 + 1.2, pen.z1 - 1.2); if (G.nav.free(rec.x, rec.z)) break; }
    }
    m.root.position.set(rec.x, groundHeight(rec.x, rec.z), rec.z);
    this.scene.add(m.root);
    const bubble = new THREE.Sprite(this.bubbleMat(info.product)); bubble.center.set(0.5, 0); bubble.scale.setScalar(0.95); bubble.position.y = m.h + 0.15; bubble.visible = false; bubble.renderOrder = 8;
    m.root.add(bubble);
    const big = rec.type !== 'chicken';
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(big ? 1.3 : 0.8, m.h, big ? 2 : 0.9)); proxy.position.y = m.h / 2; proxy.visible = false; m.root.add(proxy);
    const e = { type: rec.type, rec, m, root: m.root, bubble, state: 'idle', wait: rand(0.5, 3), tx: 0, tz: 0, yaw: rand(TAU), phase: rand(6), hop: 0, graze: 0, petted: false };
    const ready = () => rec.t >= info.every;
    e.it = {
      id: 'animal', kind: 'animal', label: () => animalName(rec.type), hint: () => (ready() ? t('it.prodReady', { name: itemName(info.product) }) : t('it.prodIn', { name: itemName(info.product), t: fmtSecs(info.every - rec.t) })), verb: () => t(`animal.${rec.type}.${ready() ? 'collect' : 'pet'}`),
      pos: m.root.position, reach: big ? 2.3 : 1.9, stand: (px, pz) => around(m.root.position.x, m.root.position.z, big ? 1.45 : 1.0, px, pz), proxy, ringR: big ? 1.1 : 0.6,
      act: () => G.player.startAction(ready() ? 'collect' : 'pet', m.root.position, () => this.interact(e)),
    };
    proxy.userData.it = e.it; G.interactables.push(e.it);
    this.list.push(e);
    if (poof) { G.fx.poof(rec.x, 0.5, rec.z, 18); e.hop = 0.5; G.audio.play(SOUND[rec.type]); }
    return e;
  }
  /** Rebuild all animals from G.state (new game / load). */
  sync() {
    for (const e of this.list) { this.scene.remove(e.root); const k = G.interactables.indexOf(e.it); if (k >= 0) G.interactables.splice(k, 1); }
    this.list = [];
    for (const rec of G.state.animals) this.add(rec);
    const p = L.spawn; this.dog.m.root.position.set(p.x + 1.6, 0, p.z + 0.4); this.dog.path = null;
  }
  /** Copy live positions back into the save records. */
  store() { for (const e of this.list) { e.rec.x = +e.root.position.x.toFixed(2); e.rec.z = +e.root.position.z.toFixed(2); } }
  count(type) { return G.state.animals.filter((a) => a.type === type).length; }

  interact(e) {
    const info = ANIMALS[e.type], rec = e.rec, p = e.root.position, pos = { x: p.x, y: e.m.h + 0.3, z: p.z };
    e.hop = 0.45; G.fx.hearts(p.x, e.m.h + 0.1, p.z, 4);
    if (rec.t >= info.every) {
      rec.t = 0; e.petted = false; e.bubble.visible = false;
      G.game.addItem(info.product, 1, pos); G.game.addXP(PRODUCTS[info.product].xp, pos);
      G.audio.play(e.type === 'sheep' ? 'shear' : 'harvest'); G.audio.play(SOUND[e.type]);
      if (e.type === 'sheep') G.fx.poof(p.x, 1.0, p.z, 12, 0xfbf7ee);
      G.game.emit('collect', 1, info.product);
    } else {
      G.audio.play(SOUND[e.type]); G.audio.play('pet');
      if (!e.petted) { e.petted = true; rec.t = Math.min(info.every, rec.t + 6); G.ui.floatText(pos, t('float.happy'), 'pink'); }
      G.game.emit('pet');
    }
    G.ui.dirty = true;
  }
  shake(i) {
    const tr = this.trees[i], s = G.state;
    tr.shakeT = 0.7; G.audio.play('rustle'); G.fx.leaves(tr.x, 2.6, tr.z, 16);
    if (s.trees[i] >= TREE_TIME) {
      s.trees[i] = 0;
      const pos = { x: tr.x, y: 2.4, z: tr.z };
      G.game.addItem('apple', 3, pos); G.game.addXP(3, pos);
      for (let k = 0; k < 6; k++) G.fx.lit.spawn({ x: tr.x + rand(-1.3, 1.3), y: rand(2, 3.2), z: tr.z + rand(-1.3, 1.3), vy: rand(0, 1.5), vx: rand(-0.6, 0.6), vz: rand(-0.6, 0.6), size: 0.24, life: 0.9, color: 0xe22d2d, g: 14, floor: 0.12 });
      G.game.emit('apple', 3);
    } else G.ui.floatText({ x: tr.x, y: 2.6, z: tr.z }, t('float.applesIn', { t: fmtSecs(TREE_TIME - s.trees[i]) }), 'white');
    G.ui.dirty = true;
  }

  update(dt, t) {
    const s = G.state, p = G.player.pos;
    // apple trees
    this.trees.forEach((tr, i) => {
      if (s.trees[i] < TREE_TIME) s.trees[i] = Math.min(TREE_TIME, s.trees[i] + dt);
      const k = smoothstep(0.45, 1, s.trees[i] / TREE_TIME);
      tr.apples.visible = k > 0.02; tr.apples.scale.setScalar(0.3 + 0.7 * k);
      if (tr.shakeT > 0) { tr.shakeT = Math.max(0, tr.shakeT - dt); tr.g.rotation.z = Math.sin(t * 38) * 0.045 * (tr.shakeT / 0.7); tr.g.rotation.x = Math.cos(t * 31) * 0.03 * (tr.shakeT / 0.7); }
      else { tr.g.rotation.z = 0; tr.g.rotation.x = 0; }
    });

    for (const e of this.list) {
      const info = ANIMALS[e.type], rec = e.rec, root = e.root, m = e.m, pen = PEN[info.pen];
      if (rec.t < info.every) { rec.t += dt; if (rec.t >= info.every) { rec.t = info.every; e.bubble.visible = true; e.hop = 0.35; G.ui.dirty = true; } }
      else if (!e.bubble.visible) e.bubble.visible = true;
      const ready = rec.t >= info.every, dp = Math.hypot(p.x - root.position.x, p.z - root.position.z);
      let walking = false;
      if (dp < 2.5) { e.state = 'idle'; e.wait = Math.max(e.wait, 0.7); e.graze = 0; e.yaw = angleDamp(e.yaw, Math.atan2(p.x - root.position.x, p.z - root.position.z), 5, dt); }
      else if (e.state === 'idle') {
        e.wait -= dt;
        if (e.wait <= 0) {
          e.wait = 1;
          for (let k = 0; k < 6; k++) {
            const x = rand(pen.x0 + 1, pen.x1 - 1), z = rand(pen.z0 + 1, pen.z1 - 1);
            if (Math.hypot(x - root.position.x, z - root.position.z) < 8 && G.nav.free(x, z) && G.nav.lineClear(root.position.x, root.position.z, x, z)) { e.tx = x; e.tz = z; e.state = 'walk'; break; }
          }
        }
      } else {
        const dx = e.tx - root.position.x, dz = e.tz - root.position.z, d = Math.hypot(dx, dz);
        if (d < 0.25) { e.state = 'idle'; e.wait = rand(2, 7); e.graze = Math.random() < 0.65 ? 1 : 0; }
        else { walking = true; root.position.x += (dx / d) * info.speed * dt; root.position.z += (dz / d) * info.speed * dt; e.yaw = angleDamp(e.yaw, Math.atan2(dx, dz), 6, dt); }
      }
      root.rotation.y = e.yaw;
      // animation
      if (walking) e.phase += dt * (e.type === 'chicken' ? 16 : 8);
      const sw = walking ? Math.sin(e.phase) * (e.type === 'chicken' ? 0.7 : 0.5) : 0;
      m.legs.forEach((l, i) => { l.rotation.x = damp(l.rotation.x, (i === 0 || i === 3 ? sw : -sw), 20, dt); });
      const grazing = e.state === 'idle' && e.graze && dp >= 2.5;
      const headX = e.type === 'chicken' ? (grazing ? Math.max(0, Math.sin(t * 7 + e.phase)) * 0.9 : (walking ? Math.sin(e.phase * 2) * 0.12 : 0)) : (grazing ? 0.75 + Math.sin(t * 3 + e.phase) * 0.06 : 0);
      m.head.rotation.x = damp(m.head.rotation.x, headX, 10, dt);
      m.head.rotation.y = damp(m.head.rotation.y, !grazing && !walking ? Math.sin(t * 0.7 + e.phase) * 0.3 : 0, 6, dt);
      if (m.tail) m.tail.rotation.z = Math.sin(t * 3 + e.phase) * 0.35;
      if (m.wool) { const w = 0.74 + 0.26 * clamp(rec.t / info.every); m.wool.scale.set(w, w, 0.9 + 0.1 * clamp(rec.t / info.every)); }
      if (e.hop > 0) e.hop = Math.max(0, e.hop - dt);
      root.position.y = groundHeight(root.position.x, root.position.z) + Math.sin(clamp(e.hop / 0.45) * Math.PI) * 0.35;
      m.body.position.y = (e.type === 'chicken' ? 0.2 : e.type === 'cow' ? 0.62 : 0.5) + (walking ? Math.abs(Math.sin(e.phase)) * 0.03 : Math.sin(t * 2 + e.phase) * 0.008);
      if (ready) { e.bubble.position.y = m.h + 0.15 + Math.sin(t * 3.2 + e.phase) * 0.08; const k = 0.95 + Math.sin(t * 6.4 + e.phase) * 0.04; e.bubble.scale.setScalar(k); }
    }
    this.updateDog(dt, t);
  }

  updateDog(dt, t) {
    const D = this.dog, m = D.m, pos = m.root.position, p = G.player.pos, d = Math.hypot(p.x - pos.x, p.z - pos.z);
    if (d > 20) { const f = G.nav.nearestFree(p.x - Math.sin(G.player.yaw) * 2.2, p.z - Math.cos(G.player.yaw) * 2.2, 5); if (f) { pos.x = f.x; pos.z = f.z; D.path = null; } }
    if (d > 3.6) D.follow = true; else if (d < 2.3) { D.follow = false; D.path = null; }
    let vx = 0, vz = 0;
    if (D.follow) {
      D.idleT = 0; D.pathT -= dt;
      if (D.pathT <= 0 || !D.path) { D.pathT = 0.5; const stand = around(p.x, p.z, 1.7, pos.x, pos.z); D.path = G.nav.findPath(pos.x, pos.z, stand.x, stand.z); }
      if (D.path && D.path.length) {
        const w = D.path[0], dx = w.x - pos.x, dz = w.z - pos.z, dd = Math.hypot(dx, dz);
        if (dd < 0.3) D.path.shift(); else { const sp = clamp(d * 1.7, 2.5, 7.6); vx = (dx / dd) * sp; vz = (dz / dd) * sp; }
      }
    } else D.idleT += dt;
    const nx = pos.x + vx * dt, nz = pos.z + vz * dt, q = resolveCollisions({ x: nx, z: nz }, 0.3);
    if (walkable(q.x, q.z)) { pos.x = q.x; pos.z = q.z; }
    D.speed = damp(D.speed, Math.hypot(vx, vz), 10, dt);
    if (D.speed > 0.6) D.yaw = angleDamp(D.yaw, Math.atan2(vx, vz), 12, dt);
    else D.yaw = angleDamp(D.yaw, Math.atan2(p.x - pos.x, p.z - pos.z), 4, dt);
    m.root.rotation.y = D.yaw;
    if (D.hop > 0) D.hop = Math.max(0, D.hop - dt);
    pos.y = groundHeight(pos.x, pos.z) + Math.sin(clamp(D.hop / 0.5) * Math.PI) * 0.45;
    const run = clamp(D.speed / 5);
    D.phase += dt * (8 + run * 12);
    const sw = Math.sin(D.phase) * 0.9 * run;
    D.sit = damp(D.sit, !D.follow && D.idleT > 1.2 ? 1 : 0, 7, dt);
    m.legs.forEach((l, i) => { l.rotation.x = (i === 0 || i === 3 ? sw : -sw) + (i >= 2 ? D.sit * 1.25 : 0); });
    m.body.rotation.x = -D.sit * 0.5; m.body.position.y = 0.34 + Math.abs(Math.sin(D.phase)) * 0.05 * run - D.sit * 0.06;
    m.tail.rotation.y = Math.sin(t * (d < 4 ? 16 : 8)) * 0.6; m.head.rotation.x = D.sit * 0.35 + Math.sin(t * 1.3) * 0.05; m.head.rotation.z = Math.sin(t * 0.7) * 0.1 * D.sit;
    if (D.idleT > 14 && Math.random() < dt * 0.05) { G.audio.play('bark'); D.hop = 0.3; D.idleT = 2; }
  }
}
