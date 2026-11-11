// The crop field: tile state → visuals, growth, watering, sprinklers and plots.

import * as THREE from 'three';
import { Builder } from './geo.js';
import { M } from './materials.js';
import { cropGeometry, sprinklerBaseGeometry, sprinklerHeadGeometry, P } from './models.js';
import { plotSignGeo } from './buildings.js';
import { textPlane, around } from './world.js';
import { FIELD, TILE, PLOT, PLOTS, PLOT_COSTS, CROPS, WET_TIME } from './config.js';
import { G, TAU, clamp, hash2, rand, mulberry32 } from './utils.js';
import { t, fmtSecs, fmtNum, itemName, seedsName } from './i18n.js';
import { growthRate } from './seasons.js';

export const NT = FIELD.cols * FIELD.rows;
const DRY = new THREE.Color(0xb07a4c), WET = new THREE.Color(0x6a452d);
const _c = new THREE.Color(), _d = new THREE.Object3D();
const HOVER = { till: 0xffffff, plant: 0x9dff7a, water: 0x7fd6ff, harvest: 0xffdc55, dig: 0xff8a66, sprinkler: 0xa8ecff, none: 0xffffff };
const FONT = '"Fredoka", "Trebuchet MS", sans-serif';

export class Farm {
  constructor(scene) {
    this.scene = scene;
    this.cx = new Float32Array(NT); this.cz = new Float32Array(NT); this.plotOf = new Int8Array(NT);
    for (let i = 0; i < NT; i++) {
      const c = i % FIELD.cols, r = (i / FIELD.cols) | 0;
      this.cx[i] = FIELD.x0 + (c + 0.5) * TILE; this.cz[i] = FIELD.z0 + (r + 0.5) * TILE;
      this.plotOf[i] = PLOTS.findIndex((p) => p.px === ((c / PLOT) | 0) && p.pz === ((r / PLOT) | 0));
    }
    const inst = (geo, mat, shadow) => {
      const m = new THREE.InstancedMesh(geo, mat, NT);
      m.receiveShadow = true; m.castShadow = shadow; m.frustumCulled = false;
      _d.scale.setScalar(0); _d.updateMatrix();
      for (let i = 0; i < NT; i++) { m.setMatrixAt(i, _d.matrix); m.setColorAt(i, _c.setHex(0xffffff)); }
      scene.add(m); return m;
    };
    // soft grass pads mark the tiles you can till
    let b = new Builder(1); b.jit = 0; b.box(1.36, 0.03, 1.36, 0xffffff, 0, 0.004, 0);
    this.pads = inst(b.build(), M.pad, false);
    for (let i = 0; i < NT; i++) this.pads.setColorAt(i, _c.setHex(0x9bd957).multiplyScalar(0.94 + hash2(i, 7) * 0.12));
    // tilled soil with furrows
    b = new Builder(2); b.jit = 0; b.box(1.4, 0.1, 1.4, 0xe4e4e4, 0, 0, 0);
    for (let k = 0; k < 4; k++) b.box(1.3, 0.07, 0.17, 0xffffff, 0, 0.1, -0.5 + k * 0.335);
    this.soil = inst(b.build(), M.soil, false);
    this.crops = new Array(NT).fill(null);
    this.sprinklers = new Array(NT).fill(null);
    this.sparkT = new Float32Array(NT);
    this.colorT = 0; this.sprT = 0;

    // hover ring
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.84, 1.0, 4, 1).rotateZ(Math.PI / 4).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, depthTest: false, toneMapped: false, fog: false }));
    ring.renderOrder = 20; ring.visible = false; scene.add(ring); this.ring = ring;
    // queued-task markers
    this.queueMesh = new THREE.InstancedMesh(new THREE.RingGeometry(0.14, 0.26, 12).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false, depthTest: false, toneMapped: false, fog: false }), 48);
    this.queueMesh.count = 0; this.queueMesh.renderOrder = 19; this.queueMesh.frustumCulled = false; scene.add(this.queueMesh);

    this.buildPlots();
  }

  // ── plots ──────────────────────────────────────────────────────────────────
  plotCenter(p) { return { x: FIELD.x0 + (PLOTS[p].px + 0.5) * PLOT * TILE, z: FIELD.z0 + (PLOTS[p].pz + 0.5) * PLOT * TILE }; }
  ownedCount() { return G.state.plots.filter(Boolean).length; }
  nextPlotCost() { return PLOT_COSTS[Math.min(this.ownedCount() - 1, PLOT_COSTS.length - 1)]; }
  owned(i) { return !!G.state.plots[this.plotOf[i]]; }

  buildPlots() {
    const S = PLOT * TILE;
    this.plots = PLOTS.map((pl, p) => {
      const c = this.plotCenter(p), rng = mulberry32(500 + p);
      // border of low timber beams (owned)
      let b = new Builder(600 + p);
      for (const s of [-1, 1]) {
        b.box(S, 0.14, 0.1, P.wood, c.x, 0, c.z + s * (S / 2 - 0.05));
        b.box(0.1, 0.14, S - 0.2, P.wood, c.x + s * (S / 2 - 0.05), 0, c.z);
        for (const t of [-1, 1]) b.box(0.18, 0.2, 0.18, P.woodDark, c.x + s * (S / 2 - 0.06), 0, c.z + t * (S / 2 - 0.06));
      }
      const border = new THREE.Mesh(b.build(), M.solid); border.castShadow = border.receiveShadow = true; this.scene.add(border);
      // overgrown look + "for sale" sign (locked)
      b = new Builder(700 + p);
      for (let k = 0; k < 46; k++) {
        const x = c.x + (rng() - 0.5) * (S - 0.8), z = c.z + (rng() - 0.5) * (S - 0.8);
        if (Math.hypot(x - c.x, z - c.z) < 1.0) continue;
        const kind = rng();
        if (kind < 0.72) for (let j = 0; j < 3; j++) b.cone(0.05, 0.3 + rng() * 0.3, 4, j % 2 ? 0x5fae3c : 0x4d9a36, x + (rng() - 0.5) * 0.2, 0, z + (rng() - 0.5) * 0.2, { rz: (rng() - 0.5) * 0.6, rx: (rng() - 0.5) * 0.6 });
        else if (kind < 0.86) b.ico(0.2 + rng() * 0.16, 0, 0x9d9a94, x, 0.08, z, { sy: 0.7, noise: 0.06, face: 0.08 });
        else { b.ico(0.34 + rng() * 0.2, 0, 0x4f9f3a, x, 0.22, z, { sy: 0.75, noise: 0.06, face: 0.08 }); if (rng() < 0.6) b.ico(0.08, 0, 0xffd23f, x + 0.1, 0.5, z + 0.1); }
      }
      b.geo(plotSignGeo(), c.x, 0, c.z);
      const wild = new THREE.Mesh(b.build(), M.solid); wild.castShadow = wild.receiveShadow = true; this.scene.add(wild);
      const text = textPlane(1.24, 0.72, () => {}, 200); text.position.set(c.x, 1.15, c.z + 0.052); this.scene.add(text);
      const proxy = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.8, 0.6)); proxy.position.set(c.x, 0.9, c.z); proxy.visible = false; this.scene.add(proxy);
      const it = {
        id: 'plot' + p, kind: 'plot', off: true, label: () => t('it.plot'), hint: () => t('it.plot.hint', { cost: fmtNum(this.nextPlotCost()) }), verb: () => t('it.plot.verb', { cost: fmtNum(this.nextPlotCost()) }),
        pos: { x: c.x, z: c.z + 0.3 }, reach: 2.3, stand: (px, pz) => around(c.x, c.z, 1.25, px, pz < c.z ? c.z + 1 : pz), proxy, ringR: 0.9,
        act: () => G.game.buyPlot(p),
      };
      proxy.userData.it = it; G.interactables.push(it);
      return { border, wild, text, it, collider: { x: c.x, z: c.z, r: 0.32 } };
    });
  }
  drawSign(mesh, cost) {
    const tex = mesh.userData.tex, cv = tex.image, c = cv.getContext('2d'), w = cv.width, h = cv.height;
    c.clearRect(0, 0, w, h); c.textAlign = 'center'; c.textBaseline = 'middle';
    const head = t('sign.forSale'); let fs = h * 0.33;
    c.fillStyle = '#b3402e'; do { c.font = `700 ${fs}px ${FONT}`; fs -= 2; } while (c.measureText(head).width > w * 0.94 && fs > 10);
    c.fillText(head, w / 2, h * 0.27);
    const txt = fmtNum(cost); c.font = `700 ${h * 0.42}px ${FONT}`;
    const tw = c.measureText(txt).width, r = h * 0.15, x0 = w / 2 - (tw + r * 2.6) / 2;
    c.fillStyle = '#f5b921'; c.beginPath(); c.arc(x0 + r, h * 0.7, r, 0, TAU); c.fill();
    c.strokeStyle = '#c98a0c'; c.lineWidth = h * 0.035; c.stroke();
    c.fillStyle = '#5a3418'; c.textAlign = 'left'; c.fillText(txt, x0 + r * 2.6, h * 0.72);
    tex.needsUpdate = true;
  }
  /** Show/hide borders, signs and colliders to match plot ownership. */
  refreshPlots() {
    const cost = this.nextPlotCost();
    this.plots.forEach((pl, p) => {
      const own = !!G.state.plots[p];
      pl.border.visible = own; pl.wild.visible = !own; pl.text.visible = !own; pl.it.off = own;
      if (!own) this.drawSign(pl.text, cost);
      const k = G.colliders.indexOf(pl.collider);
      if (own && k >= 0) G.colliders.splice(k, 1);
      if (!own && k < 0) G.colliders.push(pl.collider);
    });
    G.world.buildNav();
  }

  // ── tiles ──────────────────────────────────────────────────────────────────
  tileAt(x, z) {
    const c = Math.floor((x - FIELD.x0) / TILE), r = Math.floor((z - FIELD.z0) / TILE);
    return c < 0 || r < 0 || c >= FIELD.cols || r >= FIELD.rows ? -1 : r * FIELD.cols + c;
  }
  stageOf(T) {
    const p = T.g / CROPS[T.c].grow;
    if (p >= 1) return 3;
    if (T.h > 0) return 2;
    return p < 0.2 ? 0 : p < 0.58 ? 1 : 2;
  }
  ripe(T) { return !!T.c && T.g >= CROPS[T.c].grow; }

  /** What would the farmer do on tile i right now? → { kind, label, why } */
  actionFor(i) {
    const s = G.state, T = s.tiles[i], sel = s.sel;
    if (!this.owned(i)) return { kind: null, label: t('tile.forSale'), why: t('tile.forSaleWhy') };
    if (sel === 'shovel') {
      if (T.s) return { kind: 'dig', label: t('tile.pickSprinkler') };
      if (T.c) return { kind: 'dig', label: t('tile.digUp', { name: itemName(T.c) }) };
      if (T.t) return { kind: 'dig', label: t('tile.flatten') };
      return { kind: null, label: t('tile.grass'), why: t('tile.nothingDig') };
    }
    if (T.s) return { kind: null, label: t('tile.sprinkler'), why: t('tile.sprinklerWhy') };
    if (T.c) {
      const info = CROPS[T.c], name = itemName(T.c);
      if (T.g >= info.grow) return { kind: 'harvest', label: t('tile.harvest', { name }) };
      if (T.w <= 0) return s.water > 0 ? { kind: 'water', label: t('tile.water', { name }) } : { kind: null, label: t('tile.thirsty', { name }), why: t('tile.canEmpty') };
      const left = fmtSecs((info.grow - T.g) / growthRate(T.c, G.season, s.frames));
      return { kind: null, label: t('tile.left', { name, t: left }), why: t('tile.growing', { name, t: left }), quiet: true };
    }
    if (sel === 'sprinkler') return s.sprinklers > 0 ? { kind: 'sprinkler', label: t('tile.placeSprinkler') } : { kind: null, label: t('tile.soil'), why: t('tile.noSprinklers') };
    if (!T.t) return { kind: 'till', label: t('tile.till') };
    if ((s.seeds[sel] || 0) > 0) return { kind: 'plant', label: t('tile.plant', { name: itemName(sel) }) };
    return { kind: null, label: t('tile.tilled'), why: t('tile.noSeeds', { seeds: seedsName(sel) }) };
  }

  /** Apply an action to tile i. Returns true when something happened. */
  perform(i, kind) {
    const s = G.state, T = s.tiles[i], x = this.cx[i], z = this.cz[i], fx = G.fx, au = G.audio, game = G.game;
    if (this.actionFor(i).kind !== kind) return false;
    const wetNow = Math.max(G.rainF || 0, G.snowF || 0) > 0.5 ? WET_TIME : 0;
    switch (kind) {
      case 'till': T.t = 1; T.w = wetNow; fx.dirt(x, 0.1, z, 10); au.play('till'); game.emit('till'); break;
      case 'plant': {
        const id = s.sel; s.seeds[id]--; T.c = id; T.g = 0; T.h = 0;
        fx.dirt(x, 0.15, z, 4); fx.leaves(x, 0.15, z, 3); au.play('plant'); game.emit('plant', 1, id);
        if (s.seeds[id] <= 0) game.autoSelectSeed();
        break;
      }
      case 'water': s.water--; T.w = WET_TIME; fx.splash(x, 0.16, z, 9); game.emit('water'); break;
      case 'harvest': this.harvestTile(i); return true;
      case 'dig':
        if (T.s) { T.s = 0; s.sprinklers++; fx.poof(x, 0.3, z, 8, 0xd9f2ff); }
        else if (T.c) { T.c = 0; T.g = 0; T.h = 0; fx.leaves(x, 0.3, z, 8); }
        else { T.t = 0; T.w = 0; }
        fx.dirt(x, 0.1, z, 8); au.play('dig'); break;
      case 'sprinkler': s.sprinklers--; T.s = 1; fx.poof(x, 0.3, z, 10, 0xd9f2ff); au.play('pop'); game.emit('sprinkler'); if (s.sprinklers <= 0) game.autoSelectSeed(); break;
      default: return false;
    }
    this.refreshTile(i);
    G.ui.dirty = true;
    return true;
  }

  /** Pick the ripe crop on tile i (the farmer's harvest and the farmhand's are the same thing). Returns the crop id. */
  harvestTile(i) {
    const T = G.state.tiles[i], x = this.cx[i], z = this.cz[i], game = G.game; if (!this.ripe(T)) return null;
    const id = T.c, info = CROPS[id], n = Math.random() < 0.08 ? 2 : 1, pos = { x, y: 0.9, z };
    game.addItem(id, n, pos); game.addXP(info.xp, pos);
    G.fx.leaves(x, 0.3, z, 7); G.fx.sparkle(x, 0.6, z, 6); G.audio.play('harvest', 0.06);
    if (n > 1) G.ui.floatText(pos, t('float.double'), 'gold');
    if (info.regrow) { T.g = info.grow - info.regrow; T.h++; } else { T.c = 0; T.g = 0; T.h = 0; }
    game.emit('harvest', n, id); if (G.season === 'winter') game.emit('winterharvest');
    this.refreshTile(i); G.ui.dirty = true;
    return id;
  }
  /** What a helper could do on tile i, whatever the player has selected: 'harvest', 'water' or null. */
  helperJob(i) {
    const T = G.state.tiles[i];
    if (!this.owned(i) || T.s || !T.c) return null;
    if (this.ripe(T)) return 'harvest';
    return T.w <= 0 ? 'water' : null;
  }
  /** A helper waters tile i from their own can / plants a seed from the shared bag. */
  helperWater(i) { const T = G.state.tiles[i]; if (!T.c || T.w > 0) return false; T.w = WET_TIME; G.fx.splash(this.cx[i], 0.16, this.cz[i], 9); this.refreshTile(i); return true; }
  helperPlant(i, id) {
    const s = G.state, T = s.tiles[i]; if (T.c || T.s || !T.t || !(s.seeds[id] > 0)) return false;
    s.seeds[id]--; T.c = id; T.g = 0; T.h = 0; G.fx.dirt(this.cx[i], 0.15, this.cz[i], 4); G.fx.leaves(this.cx[i], 0.15, this.cz[i], 3);
    if (s.seeds[id] <= 0) G.game.autoSelectSeed();
    this.refreshTile(i); G.ui.dirty = true; return true;
  }

  setCrop(i, pop = true) {
    const T = G.state.tiles[i]; let m = this.crops[i];
    if (!T.c) { if (m) { this.scene.remove(m); this.crops[i] = null; } return; }
    const st = this.stageOf(T), geo = cropGeometry(T.c, st);
    if (!m) {
      m = new THREE.Mesh(geo, M.plant); m.castShadow = true; m.receiveShadow = true;
      m.position.set(this.cx[i], 0.1, this.cz[i]); m.rotation.y = ((hash2(i, 3) * 4) | 0) * (Math.PI / 2);
      m.userData = { stage: -1, pop: 0, id: null };
      this.scene.add(m); this.crops[i] = m;
    }
    if (m.userData.stage !== st || m.userData.id !== T.c) {
      m.geometry = geo; m.userData.stage = st; m.userData.id = T.c;
      if (pop) m.userData.pop = 0.4;
    }
  }
  refreshTile(i) {
    const T = G.state.tiles[i], own = this.owned(i), x = this.cx[i], z = this.cz[i];
    _d.position.set(x, 0, z); _d.rotation.set(0, 0, 0);
    _d.scale.setScalar(own && !T.t ? 1 : 0); _d.updateMatrix(); this.pads.setMatrixAt(i, _d.matrix);
    _d.scale.setScalar(T.t ? 1 : 0); _d.updateMatrix(); this.soil.setMatrixAt(i, _d.matrix);
    this.pads.instanceMatrix.needsUpdate = this.soil.instanceMatrix.needsUpdate = true;
    this.colorTile(i);
    this.setCrop(i);
    let sp = this.sprinklers[i];
    if (T.s && !sp) {
      sp = new THREE.Group(); sp.position.set(x, T.t ? 0.1 : 0.02, z);
      const base = new THREE.Mesh(sprinklerBaseGeometry(), M.solid), head = new THREE.Mesh(sprinklerHeadGeometry(), M.solid);
      base.castShadow = head.castShadow = true; head.position.y = 0.42; sp.add(base, head); sp.userData.head = head;
      this.scene.add(sp); this.sprinklers[i] = sp;
    } else if (!T.s && sp) { this.scene.remove(sp); this.sprinklers[i] = null; }
  }
  colorTile(i) {
    const T = G.state.tiles[i];
    _c.copy(DRY).lerp(WET, clamp(T.w / 5)).multiplyScalar(0.95 + hash2(i, 11) * 0.1);
    this.soil.setColorAt(i, _c);
  }
  /** Rebuild every visual from G.state (new game / load). */
  sync() {
    for (let i = 0; i < NT; i++) { const m = this.crops[i]; if (m) { this.scene.remove(m); this.crops[i] = null; } const sp = this.sprinklers[i]; if (sp) { this.scene.remove(sp); this.sprinklers[i] = null; } }
    for (let i = 0; i < NT; i++) { this.refreshTile(i); const m = this.crops[i]; if (m) m.userData.pop = 0; }
    this.soil.instanceColor.needsUpdate = true; this.pads.instanceColor.needsUpdate = true;
    this.refreshPlots();
    this.setHover(-1); this.setQueue([]);
  }

  setHover(i, kind) {
    if (i < 0) { this.ring.visible = false; return; }
    this.ring.visible = true; this.ring.position.set(this.cx[i], 0.2, this.cz[i]);
    this.ring.material.color.setHex(HOVER[kind || 'none']);
    this.ring.material.opacity = kind ? 0.95 : 0.4;
  }
  setQueue(list) {
    const n = Math.min(list.length, 48);
    for (let k = 0; k < n; k++) { _d.position.set(this.cx[list[k]], 0.22, this.cz[list[k]]); _d.rotation.set(0, 0, 0); _d.scale.setScalar(1); _d.updateMatrix(); this.queueMesh.setMatrixAt(k, _d.matrix); }
    this.queueMesh.count = n; this.queueMesh.instanceMatrix.needsUpdate = true;
  }

  /** Advance growth by `sec` seconds on every watered crop (used when sleeping). */
  boost(sec) {
    const tiles = G.state.tiles;
    for (let i = 0; i < NT; i++) { const T = tiles[i]; if (T.c && T.w > 0 && T.g < CROPS[T.c].grow) { T.g = Math.min(CROPS[T.c].grow, T.g + sec * growthRate(T.c, G.season, G.state.frames)); this.setCrop(i, false); } }
  }
  counts() {
    let ripe = 0, thirsty = 0, growing = 0; const tiles = G.state.tiles;
    for (let i = 0; i < NT; i++) { const T = tiles[i]; if (!T.c) continue; if (this.ripe(T)) ripe++; else if (T.w <= 0) thirsty++; else growing++; }
    return { ripe, thirsty, growing };
  }

  update(dt, t) {
    const s = G.state, tiles = s.tiles, raining = Math.max(G.rainF || 0, G.snowF || 0) > 0.5, season = G.season;
    this.colorT -= dt; const recolor = this.colorT <= 0; if (recolor) this.colorT = 0.2;
    let ripened = false;
    for (let i = 0; i < NT; i++) {
      const T = tiles[i];
      if (!T.t) continue;
      if (raining) T.w = WET_TIME; else if (T.w > 0) T.w = Math.max(0, T.w - dt);
      if (T.c) {
        const info = CROPS[T.c], m = this.crops[i];
        if (T.g < info.grow && T.w > 0) {
          T.g = Math.min(info.grow, T.g + dt * growthRate(T.c, season, s.frames));
          if (m && this.stageOf(T) !== m.userData.stage) {
            this.setCrop(i);
            if (T.g >= info.grow) { ripened = true; G.fx.sparkle(this.cx[i], 0.7, this.cz[i], 7); G.game.emit('ripe'); }
          }
        }
        if (m) {
          const u = m.userData;
          if (u.pop > 0) { u.pop = Math.max(0, u.pop - dt); const k = 1 - u.pop / 0.4; m.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.28 * (1 - k * 0.5)); m.scale.y = 1 + Math.sin(k * Math.PI) * 0.45 * (1 - k * 0.3); }
          else if (u.stage === 3) { const w = 1 + Math.sin(t * 3 + i) * 0.035; m.scale.set(w, 2 - w, w); } else m.scale.setScalar(1);
          if (u.stage === 3) { this.sparkT[i] -= dt; if (this.sparkT[i] <= 0) { this.sparkT[i] = rand(0.9, 2.2); G.fx.sparkle(this.cx[i], 0.5, this.cz[i], 1, 0xfff3a0, 0.45); } }
        }
      }
      if (recolor) this.colorTile(i);
    }
    if (recolor) this.soil.instanceColor.needsUpdate = true;
    if (ripened) G.audio.play('ripe', 0.5);

    // sprinklers keep their eight neighbours watered
    this.sprT -= dt; const pulse = this.sprT <= 0; if (pulse) this.sprT = 1;
    for (let i = 0; i < NT; i++) {
      const sp = this.sprinklers[i]; if (!sp) continue;
      const head = sp.userData.head; head.rotation.y += dt * 5.5;
      if (Math.random() < dt * 16) {
        const a = head.rotation.y + (Math.random() < 0.5 ? 0 : Math.PI), v = rand(2.2, 3.6);
        G.fx.lit.spawn({ x: sp.position.x, y: sp.position.y + 0.46, z: sp.position.z, vx: Math.sin(a) * v, vy: rand(2.4, 3.4), vz: Math.cos(a) * v, size: rand(0.05, 0.08), life: 0.6, color: Math.random() < 0.5 ? 0x8fd3f7 : 0xd4efff, g: 11, floor: 0.12 });
      }
      if (pulse) {
        const c = i % FIELD.cols, r = (i / FIELD.cols) | 0;
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
          const cc = c + dc, rr = r + dr; if (cc < 0 || rr < 0 || cc >= FIELD.cols || rr >= FIELD.rows) continue;
          const T = tiles[rr * FIELD.cols + cc]; if (T.t) T.w = WET_TIME;
        }
      }
    }
    // hover ring pulse
    if (this.ring.visible) { const k = 1.0 + Math.sin(t * 6) * 0.03; this.ring.scale.set(k, 1, k); }
  }
}
