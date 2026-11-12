// Input: mouse / touch / keyboard → camera moves, hover highlights and the
// farmer's task queue (click-to-do, drag-to-paint, hold-Space farming).

import * as THREE from 'three';
import { groundHeight } from './terrain.js';
import { ISLAND, REACH, CROP_IDS, CROPS } from './config.js';
import { G, clamp } from './utils.js';
import { t, seedsName } from './i18n.js';

const TILE_REACH = 1.3;
const MOVE = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const ACT = new Set(['Space', 'Enter', 'KeyF']);

export class Controls {
  constructor(canvas, scene) {
    this.canvas = canvas; this.keys = new Set(); this.tasks = []; this.pointers = new Map();
    this.ray = new THREE.Raycaster(); this.ndc = new THREE.Vector2();
    this.mouse = { x: 0, y: 0, on: false }; this.lastInput = 'mouse'; this.hot = null; this.drag = null; this.pinch = null; this.warnT = 0; this.actHeld = false;
    // ring under the hovered animal / landmark
    this.itRing = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff3a0, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false, fog: false }));
    this.itRing.visible = false; this.itRing.renderOrder = 18; scene.add(this.itRing);
    // click "ping"
    this.ping = new THREE.Mesh(new THREE.RingGeometry(0.7, 1, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false }));
    this.ping.visible = false; this.ping.renderOrder = 18; scene.add(this.ping); this.pingT = 0;

    const c = canvas;
    c.addEventListener('pointerdown', (e) => this.down(e));
    c.addEventListener('pointermove', (e) => this.move(e));
    c.addEventListener('pointerup', (e) => this.up(e));
    c.addEventListener('pointercancel', (e) => this.up(e, true));
    c.addEventListener('pointerleave', () => { this.mouse.on = false; });
    c.addEventListener('wheel', (e) => { e.preventDefault(); if (G.mode === 'play' || G.mode === 'photo' || G.mode === 'place' || G.mode === 'transit') G.cam.zoom(Math.exp(clamp(e.deltaY, -200, 200) * 0.0012)); }, { passive: false });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => this.keydown(e));
    window.addEventListener('keyup', (e) => { this.keys.delete(e.code); if (ACT.has(e.code)) { this.actHeld = false; if (G.mode === 'fish') G.fishing.press(false); } });
    window.addEventListener('blur', () => { this.keys.clear(); this.actHeld = false; if (G.mode === 'fish') G.fishing.press(false); });
  }
  reset() {
    this.tasks = []; this.drag = null; this.keys.clear(); this.actHeld = false; this.setHot(null); this.itRing.visible = false;
    if (G.farm) { G.farm.setHover(-1); G.farm.setQueue([]); }
    if (G.ui) G.ui.setHot(null, false, null);
  }

  // ── picking ────────────────────────────────────────────────────────────────
  groundPoint(ray) {
    const o = ray.origin, d = ray.direction; let prev = 0;
    for (let t = 0.5; t < 320; t += 0.6) {
      const x = o.x + d.x * t, z = o.z + d.z * t;
      if (o.y + d.y * t <= Math.max(groundHeight(x, z), ISLAND.water)) {
        let a = prev, b = t;
        for (let k = 0; k < 9; k++) { const m = (a + b) / 2, mx = o.x + d.x * m, mz = o.z + d.z * m; if (o.y + d.y * m <= Math.max(groundHeight(mx, mz), ISLAND.water)) b = m; else a = m; }
        return { x: o.x + d.x * b, z: o.z + d.z * b, dist: b };
      }
      prev = t;
    }
    return null;
  }
  pick(cx, cy) {
    const r = this.canvas.getBoundingClientRect();
    this.ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this.ndc, G.camera);
    const proxies = []; for (const it of G.interactables) if (!it.off) proxies.push(it.proxy);
    const hits = this.ray.intersectObjects(proxies, false), gp = this.groundPoint(this.ray.ray);
    if (hits.length && (!gp || hits[0].distance < gp.dist + 0.6)) return { it: hits[0].object.userData.it };
    if (!gp) return null;
    return { tile: G.farm.tileAt(gp.x, gp.z), x: gp.x, z: gp.z };
  }

  // ── pointer ────────────────────────────────────────────────────────────────
  down(e) {
    if (G.mode === 'fish') { G.audio.init(); if (e.button === 0 || e.pointerType !== 'mouse') G.fishing.press(true); return; }
    const photo = G.mode === 'photo', placing = G.mode === 'place', transit = G.mode === 'transit';
    if (G.mode !== 'play' && !photo && !placing && !transit) return;
    if (placing && e.button === 2) { G.decor.end(); return; }
    if (transit && e.button === 2) { G.transit.end(); return; }
    G.audio.init();
    this.canvas.focus({ preventScroll: true });
    try { this.canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.lastInput = 'mouse'; this.mouse.x = e.clientX; this.mouse.y = e.clientY; this.mouse.on = true;
    if (this.pointers.size === 2) { const [a, b] = [...this.pointers.values()]; this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2 }; this.drag = null; return; }
    const rotateOnly = photo || e.button === 2 || e.button === 1;
    this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, mode: rotateOnly ? 'rotate' : 'click', last: -1 };
    if (!rotateOnly) {
      const p = this.pick(e.clientX, e.clientY);
      this.drag.pick = p;
      if (!placing && !transit && p && !p.it && p.tile >= 0 && G.farm.owned(p.tile) && G.farm.actionFor(p.tile).kind) { this.drag.mode = 'paint'; this.drag.last = p.tile; this.queueTile(p.tile, true); }
    }
  }
  move(e) {
    this.mouse.x = e.clientX; this.mouse.y = e.clientY; this.mouse.on = true;
    if (G.mode === 'place' && !(this.drag && this.drag.mode === 'rotate')) G.decor.hover(e.clientX, e.clientY);
    if (G.mode === 'transit' && !(this.drag && this.drag.mode === 'rotate')) G.transit.hover(e.clientX, e.clientY);
    if (e.pointerType === 'mouse') this.lastInput = 'mouse';
    const pt = this.pointers.get(e.pointerId); if (pt) { pt.x = e.clientX; pt.y = e.clientY; }
    if (this.pinch && this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y), cx = (a.x + b.x) / 2;
      if (d > 10 && this.pinch.d > 10) G.cam.zoom(this.pinch.d / d);
      G.cam.rotate((cx - this.pinch.cx) * 0.006, 0);
      this.pinch.d = d; this.pinch.cx = cx; return;
    }
    const dr = this.drag; if (!dr || dr.id !== e.pointerId) return;
    const dx = e.clientX - dr.lx, dy = e.clientY - dr.ly; dr.lx = e.clientX; dr.ly = e.clientY;
    if (dr.mode === 'click' && Math.hypot(e.clientX - dr.x, e.clientY - dr.y) > 7) dr.mode = 'rotate';
    if (dr.mode === 'rotate') G.cam.rotate(dx * 0.006, dy * 0.004);
    else if (dr.mode === 'paint') {
      const p = this.pick(e.clientX, e.clientY);
      if (p && !p.it && p.tile >= 0 && p.tile !== dr.last && G.farm.owned(p.tile)) { dr.last = p.tile; this.queueTile(p.tile, false); }
    }
  }
  up(e, cancel) {
    if (G.mode === 'fish') G.fishing.press(false);
    this.pointers.delete(e.pointerId);
    if (this.pointers.size < 2) this.pinch = null;
    const dr = this.drag; if (!dr || dr.id !== e.pointerId) return;
    this.drag = null;
    if (!cancel && dr.mode === 'click' && G.mode === 'play') this.click(dr.pick);
    else if (!cancel && dr.mode === 'click' && G.mode === 'place') G.decor.click(e.clientX, e.clientY);
    else if (!cancel && dr.mode === 'click' && G.mode === 'transit') G.transit.click(e.clientX, e.clientY);
  }
  click(p) {
    if (!p) return;
    if (p.it) { this.tasks = [{ kind: 'it', it: p.it }]; G.audio.play('click'); return; }
    if (p.tile >= 0 && G.farm.owned(p.tile)) {
      const a = G.farm.actionFor(p.tile);
      if (a.kind) { this.queueTile(p.tile, true); return; }
      if (a.why && !a.quiet) this.warn(a.why);
    }
    const f = G.nav.nearestFree(p.x, p.z, 7); if (!f) return;
    this.tasks = [{ kind: 'move', x: f.x, z: f.z }];
    this.ping.position.set(f.x, groundHeight(f.x, f.z) + 0.12, f.z); this.pingT = 0.45;
  }
  warn(msg) { if (this.warnT > 0) return; this.warnT = 2.2; G.ui.toast(msg, 'info', 2.6); G.audio.play('error'); }
  /** Queue every tile that needs the same job (harvest or water), nearest first. */
  queueAll(kind) {
    if (G.mode !== 'play' || (kind !== 'harvest' && kind !== 'water')) return 0;
    const s = G.state, farm = G.farm, p = G.player.pos, list = [];
    for (let i = 0; i < s.tiles.length; i++) {
      if (!farm.owned(i) || farm.actionFor(i).kind !== kind) continue;
      list.push({ i, d: Math.hypot(farm.cx[i] - p.x, farm.cz[i] - p.z) });
    }
    list.sort((a, b) => a.d - b.d);
    this.tasks = [];
    const n = Math.min(list.length, 48, kind === 'water' ? Math.max(0, s.water) : 48);
    for (let k = 0; k < n; k++) this.queueTile(list[k].i, false);
    if (n) { G.audio.play('pop'); G.ui.toast(t(kind === 'harvest' ? 'bulk.queuedHarvest' : 'bulk.queuedWater', { n }), 'info', 2.5); }
    return n;
  }

  queueTile(i, replace) {
    if (!G.farm.actionFor(i).kind) return;
    const onlyTiles = this.tasks.length > 0 && this.tasks.every((t) => t.kind === 'tile');
    if (!onlyTiles) this.tasks = [];
    if (this.tasks.length < 48 && !this.tasks.some((t) => t.i === i)) { this.tasks.push({ kind: 'tile', i }); if (replace) G.audio.play('click'); }
  }

  // ── keyboard ───────────────────────────────────────────────────────────────
  keydown(e) {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    const k = e.code;
    if ((e.ctrlKey || e.metaKey) && k === 'KeyS') { e.preventDefault(); if (!e.repeat && G.state && G.mode !== 'title') G.ui.saveNow(); return; }
    if (G.mode === 'place') { e.preventDefault(); if (e.repeat) return; if (k === 'Escape' || k === 'Enter') G.decor.end(); else if (k === 'KeyR' || k === 'KeyE') G.decor.turn(1); else if (k === 'KeyQ') G.decor.turn(-1); return; }
    if (G.mode === 'transit') { e.preventDefault(); if (!e.repeat && (k === 'Escape' || k === 'Enter')) G.transit.end(); return; }
    if (G.mode === 'photo') { if (!e.repeat && G.photo.key(k)) { e.preventDefault(); return; } this.keys.add(k); if (MOVE[k] || k === 'Space') e.preventDefault(); return; }
    if (G.mode === 'fish' && !G.ui.modal) {   // one button fishes; moving or Esc packs up
      if (ACT.has(k)) { e.preventDefault(); if (!e.repeat) G.fishing.press(true); return; }
      if (k === 'Escape') { e.preventDefault(); G.fishing.end(); return; }
      if (MOVE[k] || k === 'KeyB') G.fishing.end(); else if (k !== 'KeyM' && k !== 'KeyH') return;
    }
    if (G.ui.key(k, e)) { e.preventDefault(); return; }
    if (G.mode !== 'play') return;
    if (MOVE[k] || ACT.has(k) || k === 'Tab') e.preventDefault();
    if (e.repeat) return;
    G.audio.init();
    this.keys.add(k);
    if (MOVE[k] || ACT.has(k)) this.lastInput = 'keys';
    if (ACT.has(k)) { this.actHeld = true; this.actPress = true; }
    const s = G.state;
    if (/^Digit[1-8]$/.test(k)) { const id = CROP_IDS[+k.slice(5) - 1]; if (s.level >= CROPS[id].level) G.game.select(id); else G.ui.toast(t('hud.unlockAt', { name: seedsName(id), n: CROPS[id].level }), 'info', 2); }
    else if (k === 'Digit9') G.game.select('sprinkler');
    else if (k === 'Digit0' || k === 'KeyX') G.game.select(s.sel === 'shovel' ? CROP_IDS.find((id) => s.seeds[id] > 0) || 'wheat' : 'shovel');
  }
  /** Camera-relative movement vector from the held keys, or null. */
  moveVector() {
    let x = 0, y = 0;
    for (const k of this.keys) { const m = MOVE[k]; if (m) { x += m[0]; y += m[1]; } }
    if (!x && !y) return null;
    const l = Math.hypot(x, y), b = G.cam.basis();
    return { x: (b.rx * x + b.fx * y) / l, z: (b.rz * x + b.fz * y) / l };
  }

  /** What Space would act on: the best thing within reach. */
  focus() {
    const pl = G.player, p = pl.pos, farm = G.farm;
    const tileAct = (i) => (i >= 0 && farm.owned(i) ? farm.actionFor(i) : null);
    const ahead = farm.tileAt(p.x + Math.sin(pl.yaw) * 0.85, p.z + Math.cos(pl.yaw) * 0.85), here = farm.tileAt(p.x, p.z);
    const a1 = tileAct(ahead), a2 = tileAct(here);
    if (a1 && a1.kind) return { tile: ahead, a: a1 };
    if (a2 && a2.kind) return { tile: here, a: a2 };
    let best = null, bs = -1e9;
    for (const it of G.interactables) {
      if (it.off) continue;
      const d = Math.hypot(p.x - it.pos.x, p.z - it.pos.z); if (d > it.reach) continue;
      const score = (it.kind === 'dog' ? -100 : 0) - d;
      if (score > bs) { bs = score; best = it; }
    }
    if (best) return { it: best };
    if (a1) return { tile: ahead, a: a1 };
    return null;
  }

  setHot(h) {
    const prev = this.hot;
    if (prev && prev.it && (!h || h.it !== prev.it) && prev.it.hover) prev.it.hover(false);
    if (h && h.it && (!prev || prev.it !== h.it) && h.it.hover) h.it.hover(true);
    this.hot = h;
  }

  update(dt, time) {
    const pl = G.player, farm = G.farm;
    this.warnT = Math.max(0, this.warnT - dt);
    // camera keys
    const rot = (this.keys.has('KeyQ') ? 1 : 0) - (this.keys.has('KeyE') ? 1 : 0);
    if (rot) G.cam.rotate(rot * dt * 1.9 * -1, 0);
    const mv = this.moveVector();
    if (mv && this.tasks.length) this.tasks = [];

    // hover (mouse) or focus (keyboard)
    let hot = null;
    if (this.lastInput === 'mouse' && this.mouse.on && !this.drag) {
      const p = this.pick(this.mouse.x, this.mouse.y);
      if (p && p.it) hot = { it: p.it, mouse: true };
      else if (p && p.tile >= 0 && farm.owned(p.tile)) hot = { tile: p.tile, a: farm.actionFor(p.tile), mouse: true };
    } else if (this.lastInput === 'keys') hot = this.focus();
    this.setHot(hot);
    if (hot && hot.tile !== undefined) farm.setHover(hot.tile, hot.a.kind); else farm.setHover(-1);
    if (hot && hot.it && hot.it.ring !== 0) {
      const it = hot.it, r = it.ringR || 0;
      this.itRing.visible = r > 0;
      if (r > 0) { this.itRing.position.set(it.pos.x, groundHeight(it.pos.x, it.pos.z) + 0.08, it.pos.z); const k = r * (1 + Math.sin(time * 6) * 0.05); this.itRing.scale.set(k, 1, k); }
    } else this.itRing.visible = false;
    this.canvas.style.cursor = hot && hot.mouse && (hot.it || hot.a.kind) ? 'pointer' : 'default';
    G.ui.setHot(hot, this.lastInput === 'keys', this.mouse);

    // Space / Enter / F: act on the focus (hold to keep going)
    if ((this.actPress || this.actHeld) && !pl.busy && !this.tasks.length) {
      const f = this.focus();
      if (f && f.it && this.actPress) this.tasks = [{ kind: 'it', it: f.it }];
      else if (f && f.tile !== undefined) { if (f.a.kind) this.tasks = [{ kind: 'tile', i: f.tile, near: true }]; else if (this.actPress && f.a.why && !f.a.quiet) this.warn(f.a.why); }
    }
    this.actPress = false;

    // run the task queue
    const task = this.tasks[0];
    if (task && !pl.busy) {
      if (task.kind === 'move') {
        if (!task.go) { task.go = true; if (!pl.walkTo(task.x, task.z)) this.tasks.shift(); }
        else if (!pl.path) this.tasks.shift();
      } else if (task.kind === 'tile') {
        const a = farm.actionFor(task.i), x = farm.cx[task.i], z = farm.cz[task.i];
        if (!a.kind) { if (a.why && !a.quiet) this.warn(a.why); this.tasks.shift(); }
        else if (Math.hypot(pl.pos.x - x, pl.pos.z - z) <= (task.near ? REACH : TILE_REACH)) {
          const kind = a.kind, i = task.i; this.tasks.shift(); pl.stop();
          pl.startAction(kind, { x, z }, () => farm.perform(i, kind));
        } else if (!pl.path || task.go !== 1) {
          task.go = 1; task.tries = (task.tries || 0) + 1;
          if (task.tries > 6) { this.tasks.shift(); return mv; }
          const d = Math.hypot(pl.pos.x - x, pl.pos.z - z), k = 0.95 / d;
          if (!pl.walkTo(x + (pl.pos.x - x) * k, z + (pl.pos.z - z) * k) && !pl.walkTo(x, z)) this.tasks.shift();
        }
      } else if (task.kind === 'it') {
        const it = task.it, d = Math.hypot(pl.pos.x - it.pos.x, pl.pos.z - it.pos.z);
        if (it.off) this.tasks.shift();
        else if (d <= it.reach) { this.tasks.shift(); pl.stop(); it.act(); }
        else {
          task.t = (task.t || 0) - dt;
          if (!pl.path || task.t <= 0) {
            task.t = 0.8; const s = it.stand(pl.pos.x, pl.pos.z);
            if (!pl.walkTo(s.x, s.z)) { task.fail = (task.fail || 0) + 1; if (task.fail > 2) { this.tasks.shift(); this.warn(t('toast.noPath')); } }
          }
        }
      }
    }
    const q = []; for (const tk of this.tasks) if (tk.kind === 'tile') q.push(tk.i);
    farm.setQueue(q);

    if (this.pingT > 0) {
      this.pingT -= dt; const k = 1 - this.pingT / 0.45;
      this.ping.visible = true; this.ping.scale.setScalar(0.25 + k * 0.6); this.ping.material.opacity = (1 - k) * 0.9;
    } else this.ping.visible = false;
    return mv;
  }
}
