// Photo mode: the game holds its breath while you fly the camera around, change the hour,
// the season and the weather, pick a filter and save the picture.

import { G, clamp, damp } from './utils.js';
import { t } from './i18n.js';
import { prefs, setPref } from './prefs.js';
import { seasonOf, SEASONS } from './seasons.js';

const FILTERS = {
  none: '',
  warm: 'sepia(.22) saturate(1.3) contrast(1.04)',
  cool: 'saturate(.88) hue-rotate(12deg) brightness(1.05)',
  mono: 'grayscale(1) contrast(1.1)',
  retro: 'sepia(.55) saturate(.85) contrast(.94) brightness(1.06)',
};

export class Photo {
  constructor(root, canvas, render) {
    this.canvas = canvas; this.render = render; this.on = false;
    this.el = document.createElement('div'); this.el.id = 'photo'; this.el.className = 'hidden';
    root.appendChild(this.el);
    this.el.addEventListener('click', (e) => this.click(e));
    this.el.addEventListener('input', (e) => this.input(e));
    this.el.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  }
  seg(key, cur, opts) { return `<div class="seg">${opts.map(([id, label]) => `<button class="${cur === id ? 'on' : ''}" data-set="${key}" data-id="${id}">${label}</button>`).join('')}</div>`; }
  build() {
    const o = this.o;
    this.el.innerHTML = `
      <div class="ph-row"><label>${t('photo.time')}<input type="range" min="0" max="24" step="0.1" value="${o.hour}" data-range="hour"></label><label>${t('photo.lens')}<input type="range" min="14" max="75" step="1" value="${89 - o.fov}" data-range="fov"></label></div>
      <div class="ph-row">${this.seg('season', o.season, SEASONS.map((s) => [s, t('season.' + s)]))}${this.seg('weather', o.weather, ['clear', 'rain', 'snow'].map((w) => [w, t('photo.w.' + w)]))}</div>
      <div class="ph-row">${this.seg('filter', o.filter, Object.keys(FILTERS).map((f) => [f, t('photo.f.' + f)]))}${this.seg('farmer', o.farmer ? '1' : '0', [['1', t('photo.farmer')], ['0', '—']])}</div>
      <div class="ph-row"><button class="btn gold" data-act="take">${t('photo.take')}</button><button class="btn alt" data-act="exit">${t('photo.exit')}</button></div>
      <p class="ph-hint">${t('photo.hint')}</p>${this.last ? `<div class="ph-last"><img src="${this.last}" alt=""><span>${t('photo.last')}</span></div>` : ''}<div class="ph-count">${t('album.count', { n: (prefs.photos || []).length })}</div>`;
  }

  enter() {
    if (this.on || G.mode !== 'play') return;
    const s = G.state, cam = G.cam;
    this.on = true; G.mode = 'photo'; G.controls.reset();
    this.keep = { time: s.time, rainF: G.rainF || 0, snowF: G.snowF || 0, fov: G.camera.fov, yaw: cam.tYaw, pitch: cam.tPitch, dist: cam.tDist, hud: G.ui.hudOff };
    this.o = { hour: +(s.time * 24).toFixed(1), fov: Math.round(G.camera.fov), season: G.season, weather: this.keep.snowF > 0.5 ? 'snow' : this.keep.rainF > 0.5 ? 'rain' : 'clear', filter: 'none', farmer: true };
    this.time = s.time; cam.free = true; this.last = '';
    G.ui.root.classList.add('photomode'); this.el.className = ''; this.build(); G.audio.play('whoosh');
  }
  exit() {
    if (!this.on) return;
    const k = this.keep, cam = G.cam;
    this.on = false; G.mode = 'play';
    G.rainF = k.rainF; G.snowF = k.snowF; G.camera.fov = k.fov; G.camera.updateProjectionMatrix();
    cam.free = false; cam.tYaw = k.yaw; cam.tPitch = k.pitch; cam.tDist = k.dist;
    G.game.setSeason(seasonOf(G.state.day), true);
    G.player.root.visible = true; this.canvas.style.filter = '';
    G.ui.root.classList.remove('photomode'); this.el.className = 'hidden'; G.controls.reset(); G.audio.play('click');
  }
  apply() {
    const o = this.o;
    this.time = (o.hour % 24) / 24;
    G.camera.fov = o.fov; G.camera.updateProjectionMatrix();
    if (G.season !== o.season) { G.season = o.season; G.world.setSeason(o.season, true); }
    G.rainF = o.weather === 'rain' ? 1 : 0; G.snowF = o.weather === 'snow' ? 1 : 0;
    G.player.root.visible = o.farmer; this.canvas.style.filter = FILTERS[o.filter];
  }
  input(e) {
    const k = e.target.dataset.range; if (!k) return;
    this.o[k] = k === 'fov' ? 89 - +e.target.value : +e.target.value; this.apply();   // the lens slider zooms in towards the right
  }
  click(e) {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.act === 'take') { this.take(); return; }
    if (b.dataset.act === 'exit') { this.exit(); return; }
    const k = b.dataset.set; if (!k) return;
    this.o[k] = k === 'farmer' ? b.dataset.id === '1' : b.dataset.id;
    G.audio.play('tab'); this.apply(); this.build();
  }
  /** Render one clean frame and save it as a PNG (with the filter baked in). */
  take() {
    this.render();
    let url = '';
    try {
      const out = document.createElement('canvas'); out.width = this.canvas.width; out.height = this.canvas.height;
      const c = out.getContext('2d'); if (FILTERS[this.o.filter] && 'filter' in c) c.filter = FILTERS[this.o.filter];
      c.drawImage(this.canvas, 0, 0); url = out.toDataURL('image/png');
      // keep a small JPEG in the photo album (shared across farm slots, not part of the save code)
      const thumb = document.createElement('canvas'); thumb.width = 320; thumb.height = 180;
      const tc = thumb.getContext('2d'), scale = Math.max(thumb.width / out.width, thumb.height / out.height);
      const dw = out.width * scale, dh = out.height * scale;
      tc.drawImage(out, (thumb.width - dw) / 2, (thumb.height - dh) / 2, dw, dh);
      setPref('photos', [...(prefs.photos || []), thumb.toDataURL('image/jpeg', 0.72)].slice(-8));
      const a = document.createElement('a'); a.href = url; a.download = `meadowlark-farm-day-${G.state.day}.png`; document.body.appendChild(a); a.click(); a.remove();
    } catch (err) { /* downloads can be blocked in embedded frames */ }
    this.last = url; this.build();
    G.audio.play('pop'); G.ui.fade(true); setTimeout(() => G.ui.fade(false), 90);
    G.ui.toast(t('photo.saved'), 'good', 3);
    return url;
  }
  key(code) {
    if (code === 'Escape' || code === 'KeyC') { this.exit(); return true; }
    if (code === 'Enter' || code === 'Space') { this.take(); return true; }
    if (code === 'KeyH') { this.el.classList.toggle('hidden'); return true; }
    return false;
  }
  /** Fly the camera target with the movement keys. */
  update(dt, keys) {
    const cam = G.cam, b = cam.basis(), sp = (8 + cam.dist * 0.45) * dt;
    const f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0), r = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    const up = (keys.has('KeyR') ? 1 : 0) - (keys.has('KeyF') ? 1 : 0), rot = (keys.has('KeyQ') ? 1 : 0) - (keys.has('KeyE') ? 1 : 0);
    cam.target.x = clamp(cam.target.x + (b.fx * f + b.rx * r) * sp, -60, 60); cam.target.z = clamp(cam.target.z + (b.fz * f + b.rz * r) * sp, -55, 55);
    cam.target.y = clamp(cam.target.y + up * sp * 0.6, 0.3, 30);
    if (rot) cam.rotate(-rot * dt * 1.6, 0);
    this.shown = damp(this.shown || 0, 1, 6, dt);
  }
}
