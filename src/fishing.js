// Fishing: two spots (the end of the dock and the bank of the pond), a float, a bite
// and a little tug-of-war. The rules live in fish.js; this file is the staging.

import * as THREE from 'three';
import { Builder } from './geo.js';
import { M } from './materials.js';
import { itemGeometry, P } from './models.js';
import { L, ISLAND, FISH } from './config.js';
import { G, clamp, damp, rand, lerp } from './utils.js';
import { t } from './i18n.js';
import { groundHeight } from './terrain.js';
import { pickFish, fishSize, reelParams, stepZone } from './fish.js';

const _tip = new THREE.Vector3(), _a = new THREE.Vector3();
const PROP = { sea: { dx: 1.02, dz: -0.15, ry: -0.5 }, pond: { dx: 0.35, dz: -1.15, ry: 0.9 } };   // where the bucket and the sign stand, relative to the spot

export class Fishing {
  constructor(scene) {
    this.scene = scene; this.on = false; this.state = 'off'; this.held = false; this.pull = 0; this.swing = 0; this.T = 0;
    // the float and the line
    const fb = new Builder(77);
    fb.ico(0.12, 1, 0xe2463a, 0, 0, 0, { jit: 0 }); fb.ico(0.12, 1, 0xffffff, 0, 0.07, 0, { sy: 0.62, jit: 0 }); fb.box(0.025, 0.2, 0.025, 0x5b3a1e, 0, 0.1, 0);
    this.float = new THREE.Mesh(fb.build(), M.char); this.float.visible = false; scene.add(this.float);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(8 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xf5f8fc, transparent: true, opacity: 0.9, fog: false }));
    this.line.frustumCulled = false; this.line.visible = false; this.line.renderOrder = 7; scene.add(this.line);   // drawn after the sea
    // the catch, jumping out of the water
    this.prize = new THREE.Mesh(new THREE.BufferGeometry(), M.char); this.prize.visible = false; this.prize.castShadow = true; scene.add(this.prize);

    for (const id of Object.keys(L.fishing)) this.addSpot(id);
  }

  /** A bucket and a little sign mark each fishing spot. */
  addSpot(id) {
    const sp = L.fishing[id], pr = PROP[id], x = sp.x + pr.dx, z = sp.z + pr.dz, y = groundHeight(x, z);
    const b = new Builder(90);
    b.cyl(0.21, 0.17, 0.3, 8, 0x8fa3b5, -0.42, 0, 0.1); b.cyl(0.22, 0.22, 0.04, 8, 0x6f8294, -0.42, 0.28, 0.1);
    b.box(0.08, 1.3, 0.08, P.woodDark, 0, 0, 0);
    b.box(0.66, 0.44, 0.06, 0x3f93a8, 0, 0.9, 0.03); b.box(0.7, 0.05, 0.08, P.woodDark, 0, 1.34, 0.03);
    b.ico(0.5, 1, 0xffffff, 0.04, 1.12, 0.07, { sx: 0.36, sy: 0.17, sz: 0.03, jit: 0 });
    b.prism([[0, 0], [-0.13, 0.1], [-0.13, -0.1]], 0.02, 0xffffff, -0.12, 1.12, 0.07);
    const m = new THREE.Mesh(b.build(), M.solid); m.position.set(x, y, z); m.rotation.y = pr.ry; m.castShadow = m.receiveShadow = true; this.scene.add(m);
    G.colliders.push({ x, z, r: 0.22 });
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.6, 0.9)); proxy.position.set(x, y + 0.8, z); proxy.rotation.y = pr.ry; proxy.visible = false; this.scene.add(proxy);
    const it = {
      id: 'fish_' + id, kind: 'fishing', label: () => t('fish.spot.' + id),
      hint: () => (!G.state.rod ? t('fish.needRod') : id === 'pond' && G.season === 'winter' ? t('fish.frozen') : t('fish.hint.' + id)), verb: () => t('fish.verb'),
      pos: { x: sp.x, z: sp.z }, reach: 1.25, stand: () => ({ x: sp.x, z: sp.z }), proxy, ringR: 0.55,
      act: () => this.begin(id),
    };
    proxy.userData.it = it; G.interactables.push(it);
  }

  conditions() { return { spot: this.spot, hour: G.game.hour(), season: G.season, wet: Math.max(G.rainF || 0, G.snowF || 0) > 0.5 }; }

  begin(id) {
    const s = G.state, sp = L.fishing[id];
    if (!s.rod) { G.ui.toast(t('fish.needRod'), 'info', 3.5); G.audio.play('error'); return; }
    if (id === 'pond' && G.season === 'winter') { G.ui.toast(t('fish.frozen'), 'info', 3.5); G.audio.play('error'); return; }
    this.spot = id; this.sp = sp; this.on = true; this.held = false; G.mode = 'fish';
    G.controls.reset(); G.player.place(sp.x, sp.z, sp.yaw); G.player.fishing = true; G.player.setTool('rod');
    const dx = Math.sin(sp.yaw), dz = Math.cos(sp.yaw);
    this.dir = { x: dx, z: dz };
    this.target = new THREE.Vector3(sp.x + dx * sp.cast, (id === 'sea' ? ISLAND.water : L.pond.level) + 0.02, sp.z + dz * sp.cast);
    G.cam.focus = { x: sp.x + dx * sp.cast * 0.5, y: 0.9, z: sp.z + dz * sp.cast * 0.5 };
    this.float.visible = this.line.visible = true;
    G.ui.fishPanel(true); this.cast();
  }
  end() {
    if (!this.on) return;
    this.on = false; this.state = 'off'; this.held = false; this.pull = 0;
    this.float.visible = this.line.visible = this.prize.visible = false;
    G.player.fishing = false; G.player.setTool(null); G.cam.focus = null;
    if (G.mode === 'fish') G.mode = 'play';
    G.ui.fishPanel(false); G.controls.reset();
  }

  go(state, msg) { this.state = state; this.T = 0; if (msg !== undefined) G.ui.fishMsg(msg, state); }
  cast() {
    this.go('cast', t('fish.wait')); this.swing = 1; this.pull = 0; this.fish = null; G.ui.fishReel(false);
    G.player.tools.rod.updateWorldMatrix(true, false); this.from = G.player.tools.rod.localToWorld(new THREE.Vector3(0, 0, 2.2));
    G.audio.play('whoosh');
  }
  wait() { const wet = this.conditions().wet; this.go('wait'); this.waitFor = rand(1.7, 5.2) * (wet ? 0.7 : 1); this.nib = rand(0.6, 1.6); }

  /** The one button: click / tap / Space. */
  press(down) {
    if (!this.on) return;
    if (this.state === 'reel') { this.held = down; return; }
    if (!down) return;
    if (this.state === 'bite') {
      this.par = reelParams(FISH[this.fish].hard); this.zone = { x: 0.3, v: 0 }; this.fx = 0.5; this.ft = 0.5; this.ret = 0.4; this.prog = 0.34; this.held = true;
      this.go('reel', t('fish.reel')); G.ui.fishReel(true); G.audio.play('pop');
    } else if (this.state === 'wait' && this.T > 0.35) { G.ui.fishMsg(t('fish.early'), 'miss'); this.go('pause'); this.next = 0.7; }
  }

  land(ok) {
    const s = G.state, id = this.fish;
    G.ui.fishReel(false); this.held = false; this.pull = 0;
    if (!ok) { G.ui.fishMsg(t('fish.escaped'), 'miss'); G.audio.play('error'); G.fx.splash(this.float.position.x, this.target.y, this.float.position.z, 10); this.go('pause'); this.next = 1.1; return; }
    const cm = fishSize(id, Math.random()), rec = s.fish[id] || (s.fish[id] = { n: 0, max: 0 }), first = rec.n === 0, record = !first && cm > rec.max;
    rec.n++; rec.max = Math.max(rec.max, cm);
    const pos = { x: this.float.position.x, y: 1.2, z: this.float.position.z };
    G.game.addItem(id, 1, pos); G.game.addXP(FISH[id].xp * (first ? 2 : 1), pos); G.game.emit('fish', 1, id);
    G.derby.catchFish(id, cm, pos);
    G.ui.fishCatch(id, cm, first, record); G.audio.play(first ? 'quest' : 'harvest'); G.fx.splash(pos.x, this.target.y, pos.z, 18);
    this.prize.geometry = itemGeometry(id); this.prize.visible = true; this.prizeFrom = this.float.position.clone();
    G.player.cheer(0.9);
    this.go('caught'); this.next = 1.7;
  }

  update(dt, time) {
    if (!this.on) return;
    if (G.mode !== 'fish') { this.end(); return; }
    this.T += dt; const T = this.T, tg = this.target, fl = this.float, pl = G.player;
    this.swing = Math.max(0, this.swing - dt * 2.4); pl.toolT = 1;
    let fy = tg.y + Math.sin(time * 2.3) * 0.03, fxo = 0;   // float height and sideways offset
    switch (this.state) {
      case 'cast': {
        const k = clamp(T / 0.6); fl.position.lerpVectors(this.from, tg, k); fl.position.y += Math.sin(k * Math.PI) * 1.6;
        if (k >= 1) { G.fx.splash(tg.x, tg.y, tg.z, 9); G.audio.play('splash'); this.wait(); }
        break;
      }
      case 'wait':
        this.nib -= dt; if (this.nib <= 0) { this.nib = rand(0.9, 2.2); this.dip = 0.25; }
        if (T >= this.waitFor) {
          this.fish = pickFish(this.conditions(), Math.random());
          if (!this.fish) { this.wait(); break; }
          this.go('bite', t('fish.bite')); G.audio.play('pop'); G.audio.play('splash'); G.fx.splash(tg.x, tg.y, tg.z, 14);
          G.ui.floatText({ x: tg.x, y: tg.y + 0.9, z: tg.z }, '!', 'gold');
        }
        break;
      case 'bite':
        fy = tg.y - 0.2 + Math.sin(time * 34) * 0.035; this.pull = 0.5;
        if (T > 1.25) { G.ui.fishMsg(t('fish.missed'), 'miss'); this.pull = 0; this.go('pause'); this.next = 0.9; }
        break;
      case 'reel': {
        const p = this.par;
        this.ret -= dt; if (this.ret <= 0) { this.ret = rand(0.45, 1) * p.restless; this.ft = clamp(this.fx + rand(-0.55, 0.55), 0.05, 0.95); }
        this.fx += clamp(this.ft - this.fx, -p.speed * dt, p.speed * dt);
        stepZone(this.zone, this.held, dt, p.half);
        const inside = Math.abs(this.fx - this.zone.x) <= p.half + 0.015;
        this.prog = clamp(this.prog + (inside ? p.gain : -p.loss) * dt);
        this.pull = damp(this.pull, inside ? 0.55 : 1, 6, dt);
        fy = tg.y - 0.12 + Math.sin(time * 22) * 0.04; fxo = (this.fx - 0.5) * 2.4;
        if (Math.random() < dt * 9) G.fx.splash(fl.position.x, tg.y, fl.position.z, 2);
        G.ui.fishBar(this.zone.x, p.half, this.fx, this.prog, inside);
        if (this.prog >= 1) this.land(true); else if (this.prog <= 0) this.land(false);
        break;
      }
      case 'caught': {
        const k = clamp(T / 0.75), pr = this.prize;
        _a.set(pl.pos.x, pl.pos.y + 2.5, pl.pos.z); pr.position.lerpVectors(this.prizeFrom, _a, k); pr.position.y += Math.sin(k * Math.PI) * 1.3;
        pr.rotation.set(0, time * 7, Math.sin(time * 9) * 0.5); pr.scale.setScalar(0.75 * Math.min(1, k * 3) * (T > 1.35 ? Math.max(0, 1 - (T - 1.35) / 0.3) : 1));
        fy = tg.y + Math.sin(time * 2.3) * 0.03;
        if (T >= this.next) { pr.visible = false; this.cast(); }
        break;
      }
      case 'pause': if (T >= this.next) this.cast(); break;
      default: break;
    }
    if (this.state !== 'cast') {
      this.dip = Math.max(0, (this.dip || 0) - dt);
      fl.position.set(tg.x + this.dir.z * fxo, fy - Math.sin(clamp(this.dip / 0.25) * Math.PI) * 0.07, tg.z - this.dir.x * fxo);
      fl.rotation.z = Math.sin(time * 1.7) * 0.12 + fxo * 0.2;
    }
    // the line hangs from the tip of the rod to the float
    pl.tools.rod.updateWorldMatrix(true, false); _tip.set(0, 0, 2.2); pl.tools.rod.localToWorld(_tip);
    const arr = this.line.geometry.attributes.position.array, sag = this.state === 'reel' || this.state === 'bite' ? 0.08 : 0.55, n = 8;
    for (let i = 0; i < n; i++) { const k = i / (n - 1); arr[i * 3] = lerp(_tip.x, fl.position.x, k); arr[i * 3 + 1] = lerp(_tip.y, fl.position.y + 0.12, k) - Math.sin(k * Math.PI) * sag; arr[i * 3 + 2] = lerp(_tip.z, fl.position.z, k); }
    this.line.geometry.attributes.position.needsUpdate = true;
  }
}
