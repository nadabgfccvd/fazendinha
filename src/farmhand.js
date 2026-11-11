// Lino the farmhand: hired late in the game, he walks the field from seven to seven,
// picks what is ripe, waters what is thirsty and replants with the seeds in your bag.
// What he picks goes straight into the backpack.

import * as THREE from 'three';
import { makeHumanoid } from './models.js';
import { L, HAND, CROPS } from './config.js';
import { G, clamp, angleDamp } from './utils.js';
import { t } from './i18n.js';
import { groundHeight } from './terrain.js';
import { around } from './world.js';

const LOOK = { hair: 0x2a2018, shirt: 0x5fb85a, pants: 0x8a5a34, bib: 0x8a5a34, hat: 'cap', hatBand: 0x3f8f52, skin: 0xc98f62 };
export const farmhandLook = LOOK;
const HOME = { x: L.barn.x, z: L.barn.z + 4.9 };

export class Farmhand {
  constructor(scene) {
    this.h = makeHumanoid(LOOK); this.root = this.h.root; this.root.visible = false; scene.add(this.root);
    this.root.position.set(HOME.x, 0, HOME.z);
    this.state = 'home'; this.job = null; this.path = null; this.yaw = 0; this.phase = 0; this.act = 0; this.wave = 0; this.idle = 0; this.skip = new Map();
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2, 0.9)); proxy.position.y = 1; proxy.visible = false; this.root.add(proxy);
    this.it = {
      id: 'hand', kind: 'hand', off: true, label: () => t('hand.name'), hint: () => t('hand.work.' + (this.job ? this.job.kind : this.state === 'home' ? 'home' : 'idle')), verb: () => t('hand.verb'),
      pos: this.root.position, reach: 2.1, stand: (px, pz) => around(this.root.position.x, this.root.position.z, 1.25, px, pz), proxy, ringR: 0.55,
      act: () => { this.wave = 1.5; G.audio.play('pet'); G.ui.toast(t('hand.hello', { n: G.state.stats.hand || 0 }), 'info', 4); },
    };
    proxy.userData.it = this.it; G.interactables.push(this.it);
  }
  /** After loading or hiring: at work if it is daytime, otherwise at home. */
  sync() {
    const s = G.state, h = G.game.hour(), day = s.hand && h >= HAND.from && h < HAND.to;
    this.job = null; this.path = null; this.act = 0;
    this.root.position.set(HOME.x, groundHeight(HOME.x, HOME.z), HOME.z);
    this.state = day ? 'work' : 'home'; this.root.visible = !!day; this.it.off = !day;
  }
  /** The nearest thing to do: ripe crops first, then thirsty ones. */
  findJob() {
    const farm = G.farm, p = this.root.position, now = G.t; let best = null, bd = 1e9;
    for (let i = 0; i < G.state.tiles.length; i++) {
      const kind = farm.helperJob(i); if (!kind || (this.skip.get(i) || 0) > now) continue;
      const d = Math.hypot(farm.cx[i] - p.x, farm.cz[i] - p.z) + (kind === 'water' ? 40 : 0);
      if (d < bd) { bd = d; best = { i, kind }; }
    }
    return best;
  }
  goto(x, z) { const p = this.root.position; this.path = G.nav.findPath(p.x, p.z, x, z); return !!this.path; }

  update(dt, time) {
    const s = G.state; if (!s.hand) { if (this.root.visible) { this.root.visible = false; this.it.off = true; } return; }
    const farm = G.farm, p = this.root.position, h = this.h, hour = G.game.hour(), day = hour >= HAND.from && hour < HAND.to;
    let moving = 0;
    if (this.state === 'home') { if (day) { this.state = 'work'; this.root.visible = true; this.it.off = false; p.set(HOME.x, groundHeight(HOME.x, HOME.z), HOME.z); } else return; }
    if (this.state === 'work' && !day && !this.job) { this.state = 'leave'; if (!this.goto(HOME.x, HOME.z)) this.path = [{ x: HOME.x, z: HOME.z }]; }
    // walking
    if (this.path && this.act <= 0) {
      const w = this.path[0], dx = w.x - p.x, dz = w.z - p.z, d = Math.hypot(dx, dz);
      if (d < 0.18) { this.path.shift(); if (!this.path.length) this.path = null; }
      else { const st = Math.min(d, HAND.speed * dt); p.x += (dx / d) * st; p.z += (dz / d) * st; this.yaw = angleDamp(this.yaw, Math.atan2(dx, dz), 11, dt); moving = 1; }
    } else if (this.state === 'leave' && !this.path) { this.state = 'home'; this.root.visible = false; this.it.off = true; return; }
    else if (this.state === 'work') {
      const job = this.job;
      if (!job) {
        this.idle -= dt;
        if (this.idle <= 0) {
          const next = this.findJob();
          if (next) {
            const x = farm.cx[next.i], z = farm.cz[next.i], d = Math.hypot(p.x - x, p.z - z) || 1, k = Math.min(1, 0.95 / d);
            if (this.goto(x + (p.x - x) * k, z + (p.z - z) * k)) this.job = next; else this.skip.set(next.i, G.t + 8);
          } else this.idle = 1.2;
        }
      } else if (this.act > 0) {
        this.act -= dt;
        if (this.act <= 0) {
          // the moment the hands reach the plant
          if (job.kind === 'harvest') {
            const id = farm.helperJob(job.i) === 'harvest' ? farm.harvestTile(job.i) : null;
            if (id) { G.game.emit('hand'); if (!CROPS[id].regrow && s.seeds[id] > 0) { this.job = { i: job.i, kind: 'plant', id }; this.act = 0.45; return; } }
          } else if (job.kind === 'water') { if (farm.helperWater(job.i)) G.audio.play('water', 0.4); }
          else if (job.kind === 'plant') { if (farm.helperPlant(job.i, job.id)) G.audio.play('plant', 0.1); }
          this.job = null; this.idle = 0.25;
        }
      } else {
        // arrived next to the tile (or as near as the path came)
        const x = farm.cx[job.i], z = farm.cz[job.i];
        if (farm.helperJob(job.i) !== job.kind || Math.hypot(p.x - x, p.z - z) > 2.4) { if (farm.helperJob(job.i) === job.kind) this.skip.set(job.i, G.t + 6); this.job = null; }
        else { this.yaw = Math.atan2(x - p.x, z - p.z); this.act = job.kind === 'water' ? 0.7 : 0.5; }
      }
    }
    p.y = groundHeight(p.x, p.z);
    // body language
    this.root.rotation.y = this.yaw; if (moving) this.phase += dt * 10;
    this.wave = Math.max(0, this.wave - dt);
    const sw = Math.sin(this.phase) * moving, busy = this.act > 0 && this.job ? Math.sin(clamp(1 - this.act / 0.6) * Math.PI) : 0, wv = clamp(this.wave * 3) * clamp((1.5 - this.wave) * 5 + 0.2);
    const bend = busy && this.job.kind !== 'water' ? busy : 0, pour = busy && this.job.kind === 'water' ? busy : 0;
    h.legL.rotation.x = sw * 0.85 - bend * 0.6; h.legR.rotation.x = -sw * 0.85 + bend * 0.45;
    h.armL.rotation.x = -sw * 0.6 - bend * 1.1; h.armR.rotation.x = wv ? -2.7 * wv : sw * 0.6 - bend * 1.1 - pour * 1.0; h.armR.rotation.z = wv * (0.25 + Math.sin(time * 13) * 0.3);
    h.hips.rotation.x = bend * 0.6 + pour * 0.15 + moving * 0.1;
    h.hips.position.y = 0.62 - bend * 0.26 + (moving ? Math.abs(Math.cos(this.phase)) * 0.05 : Math.sin(time * 2.2) * 0.012);
    h.legL.position.y = h.legR.position.y = 0.62 - bend * 0.13;
    h.head.rotation.x = -bend * 0.3;
  }
}
