// The goal pointer: a golden arrow that hovers over the place the current goal is about,
// plus a small pointer at the edge of the screen when that place is out of view.
// Can be switched off in the settings.

import * as THREE from 'three';
import { L, CROPS, ANIMALS, TREE_TIME } from './config.js';
import { G, clamp, damp } from './utils.js';
import { prefs } from './prefs.js';
import { groundHeight } from './terrain.js';

const _v = new THREE.Vector3();
const at = (x, z, h = 0) => ({ x, z, y: groundHeight(x, z) + h });

export class Guide {
  constructor(scene, root) {
    // a hand-drawn arrow on a sprite, so it reads as an arrow from every camera angle
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const c = cv.getContext('2d');
    c.beginPath(); c.moveTo(64, 118); c.lineTo(20, 62); c.lineTo(46, 62); c.lineTo(46, 12); c.lineTo(82, 12); c.lineTo(82, 62); c.lineTo(108, 62); c.closePath();
    c.lineJoin = 'round'; c.lineWidth = 12; c.strokeStyle = '#7a4c10'; c.stroke(); c.fillStyle = '#ffc93c'; c.fill();
    c.beginPath(); c.moveTo(56, 20); c.lineTo(56, 68); c.lineWidth = 7; c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineCap = 'round'; c.stroke();
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, toneMapped: false, fog: false, transparent: true }));
    g.center.set(0.5, 0); g.visible = false; g.renderOrder = 30; scene.add(g); this.arrow = g;
    this.edge = document.createElement('div'); this.edge.id = 'guide';
    this.edge.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 3l7 9h-4.200v8H9.200v-8H5z" fill="#ffc93c" stroke="#8a5a14" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    root.appendChild(this.edge);
    this.pos = new THREE.Vector3(); this.show = 0; this.has = false;
  }

  /** Where the current goal wants the farmer to go: { x, y, z } or null. */
  target() {
    const s = G.state, q = G.game.quest(), farm = G.farm; if (!q) return null;
    const market = () => at(L.market.x, L.market.z + 1.2, 4.6), house = () => at(L.house.x, L.house.z + 3, 5.2), barn = () => at(L.barn.x, L.barn.z + 3.6, 6), mill = () => at(L.windmill.x - 1.9, L.windmill.z + 2.6, 4.2);
    const tile = (test) => {   // the nearest field tile that passes the test
      const p = G.player.pos; let best = -1, bd = 1e9;
      for (let i = 0; i < s.tiles.length; i++) { if (!farm.owned(i) || !test(s.tiles[i], i)) continue; const d = Math.hypot(farm.cx[i] - p.x, farm.cz[i] - p.z); if (d < bd) { bd = d; best = i; } }
      return best < 0 ? null : { x: farm.cx[best], z: farm.cz[best], y: 1.5 };
    };
    const inv = (id) => s.inv[id] || 0, hasSeed = Object.keys(CROPS).some((id) => s.seeds[id] > 0);
    const grow = (id) => tile((T) => T.c === id && T.g >= CROPS[id].grow) || (s.seeds[id] > 0 ? tile((T) => !T.c && !T.s) : s.tiles.some((T) => T.c === id) ? null : market());
    switch (q.id) {
      case 'till': return tile((T) => !T.t && !T.s);
      case 'plant': return hasSeed ? tile((T) => T.t && !T.c && !T.s) || tile((T) => !T.t && !T.s) : market();
      case 'water': return s.water > 0 ? tile((T) => T.c && T.w <= 0 && T.g < CROPS[T.c].grow) : at(L.well.x, L.well.z, 3.4);
      case 'harvest': return tile((T) => T.c && T.g >= CROPS[T.c].grow) || tile((T) => T.c && T.w <= 0);
      case 'sell': case 'buyseed': case 'chicken': case 'order': case 'orders5': case 'rod': case 'can': case 'cow': case 'sheep': case 'statue': return market();
      case 'apple': { const i = s.trees.findIndex((v) => v >= TREE_TIME), tr = L.orchard[i < 0 ? 0 : i]; return at(tr[0], tr[1], 5.3); }
      case 'eggs': { const e = G.animals.list.find((a) => a.type === 'chicken' && a.rec.t >= ANIMALS.chicken.every); return e ? { x: e.root.position.x, z: e.root.position.z, y: 1.9 } : at(L.coop.x + 3, L.coop.z + 2, 2.6); }
      case 'flour': return inv('wheat') >= 2 || s.shops.mill.length ? mill() : grow('wheat');
      case 'oil': return inv('sunflower') >= 1 || s.shops.mill.some((j) => j.r === 'oil') ? mill() : grow('sunflower');
      case 'bread': return inv('flour') < 1 && !s.shops.kitchen.some((j) => j.r === 'bread') ? (inv('wheat') >= 2 || s.shops.mill.length ? mill() : grow('wheat')) : house();
      case 'pie': return inv('pumpkin') < 1 && !s.shops.kitchen.some((j) => j.r === 'pie') ? grow('pumpkin') : house();
      case 'pumpkins': return grow('pumpkin');
      case 'cheese': case 'cloth': return barn();
      case 'fish3': return s.rod ? at(L.fishing.sea.x, L.fishing.sea.z, 2.6) : market();
      case 'sprinkler': return s.sprinklers > 0 ? tile((T) => !T.c && !T.s) : market();
      case 'plot2': case 'plots': {
        const p = G.player.pos; let best = null, bd = 1e9;
        s.plots.forEach((own, k) => { if (own) return; const c = farm.plotCenter(k), d = Math.hypot(c.x - p.x, c.z - p.z); if (d < bd) { bd = d; best = c; } });
        return best ? { x: best.x, z: best.z, y: 2.6 } : null;
      }
      default: return null;
    }
  }

  update(dt, time) {
    const on = prefs.hints && G.mode === 'play' && !G.ui.hudOff && G.state && !G.ui.modal;
    this.acc = (this.acc || 0) - dt;
    if (on && this.acc <= 0) { this.acc = 0.3; const tg = this.target(); this.has = !!tg; if (tg) this.pos.set(tg.x, tg.y, tg.z); }
    const p = G.player.pos, near = this.has ? Math.hypot(this.pos.x - p.x, this.pos.z - p.z) : 0;
    this.show = damp(this.show, on && this.has ? 1 : 0, 8, dt);
    const a = this.arrow;
    a.visible = this.show > 0.02;
    if (a.visible) {
      const s = this.show * (near < 2.2 ? 0.75 : 1);
      a.position.set(this.pos.x, this.pos.y + 0.15 + Math.abs(Math.sin(time * 3.2)) * 0.34, this.pos.z); a.scale.setScalar(1.25 * s); a.material.opacity = Math.min(1, this.show * 1.2) * (near < 1.6 ? 0.55 : 1);
    }
    // the pointer at the edge of the screen appears when the place is out of view
    let edge = false;
    if (on && this.has) {
      _v.copy(this.pos).project(G.camera);
      const behind = _v.z > 1, off = behind || Math.abs(_v.x) > 0.93 || _v.y > 0.8 || _v.y < -0.72;
      if (off) {
        let dx = _v.x, dy = _v.y; if (behind) { dx = -dx; dy = -dy; }
        const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
        const w = innerWidth, h = innerHeight, mx = w / 2 - 54, my = h / 2 - 92, k = Math.min(mx / Math.abs(dx || 1e-6), my / Math.abs(dy || 1e-6));
        this.edge.style.transform = `translate(${(w / 2 + dx * k).toFixed(1)}px, ${(h / 2 - dy * k).toFixed(1)}px) translate(-50%, -50%) rotate(${Math.atan2(dx, dy).toFixed(3)}rad)`;
        edge = true;
      }
    }
    this.edge.classList.toggle('show', edge);
    this.edge.style.setProperty('--p', clamp(0.75 + Math.sin(time * 5) * 0.25).toFixed(2));
  }
}
