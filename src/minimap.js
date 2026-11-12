// A small map of the island in the corner: land, paths, the field, the pond and the buildings,
// with the farmer and the current goal drawn on top. Press N (or use the settings) to toggle it.

import { L, PATHS, FIELD, TILE, HILLS } from './config.js';
import { islandSDF } from './terrain.js';
import { G, clamp } from './utils.js';
import { prefs, setPref } from './prefs.js';
import { t } from './i18n.js';

const W = 192, H = 160, X0 = -58, X1 = 58, Z0 = -48, Z1 = 48;
const mx = (x) => ((x - X0) / (X1 - X0)) * W, mz = (z) => ((z - Z0) / (Z1 - Z0)) * H;

const PLACES = [
  [L.market.x, L.market.z, '#e9604a', 5], [L.house.x, L.house.z, '#fff3d6', 5],
  [L.barn.x, L.barn.z, '#b93b32', 5], [L.silo.x, L.silo.z, '#9aa3ad', 3],
  [L.windmill.x, L.windmill.z, '#faf4e6', 4], [L.coop.x, L.coop.z, '#3f93a8', 4],
  [L.well.x, L.well.z, '#7fb2cf', 3], [L.pond.x, L.pond.z, '#4fb4e6', 5],
  [L.statue.x, L.statue.z, '#f5c12e', 3], [L.sign.x, L.sign.z, '#b5814e', 3],
  ...Object.values(L.fishing).map((s) => [s.x, s.z, '#ffd23f', 3]),
  [L.lighthouse.x, L.lighthouse.z, '#f5c12e', 3],
];

export class Minimap {
  constructor(root) {
    this.canvas = document.createElement('canvas'); this.canvas.id = 'minimap';
    this.canvas.width = W; this.canvas.height = H; root.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    this.bg = document.createElement('canvas'); this.bg.width = W; this.bg.height = H;
    this.on = !!prefs.map && innerWidth > 700; this.t = 0; this.visible = false;
    this.paint(); this.apply();
  }
  paint() {
    const c = this.bg.getContext('2d'), img = c.createImageData(W, H), d = img.data;
    for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
      const x = X0 + (px / W) * (X1 - X0), z = Z0 + (py / H) * (Z1 - Z0), v = islandSDF(x, z), i = (py * W + px) * 4;
      let col;
      if (v > 2.2) col = [32, 116, 179];
      else if (v > 0.3) col = [74, 170, 209];
      else if (v > -1.2) col = [239, 220, 164];
      else col = [104 + Math.round((py % 5) * 2), 184, 68];
      // hills a touch lighter
      for (const h of HILLS) if (Math.hypot(x - h.x, z - h.z) < h.r * 0.8) col = [col[0] + 12, col[1] + 12, col[2] + 6];
      d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
    }
    c.putImageData(img, 0, 0);
    // paths
    c.strokeStyle = 'rgba(197, 157, 99, .85)'; c.lineWidth = 2; c.lineCap = 'round';
    for (const p of PATHS) { c.beginPath(); p.forEach(([x, z], i) => i ? c.lineTo(mx(x), mz(z)) : c.moveTo(mx(x), mz(z))); c.stroke(); }
    // the field
    c.fillStyle = 'rgba(122, 76, 44, .55)'; c.strokeStyle = '#7d5230'; c.lineWidth = 1;
    c.fillRect(mx(FIELD.x0), mz(FIELD.z0), FIELD.cols * TILE * (W / (X1 - X0)), FIELD.rows * TILE * (H / (Z1 - Z0)));
    c.strokeRect(mx(FIELD.x0), mz(FIELD.z0), FIELD.cols * TILE * (W / (X1 - X0)), FIELD.rows * TILE * (H / (Z1 - Z0)));
    // the dock
    c.strokeStyle = '#b5814e'; c.lineWidth = 3; c.beginPath(); c.moveTo(mx(L.dock.x), mz(L.dock.z0)); c.lineTo(mx(L.dock.x), mz(L.dock.z1)); c.stroke();
    // places
    for (const [x, z, col, r] of PLACES) { c.fillStyle = col; c.strokeStyle = 'rgba(60, 40, 20, .6)'; c.lineWidth = 1; c.beginPath(); c.arc(mx(x), mz(z), r, 0, Math.PI * 2); c.fill(); c.stroke(); }
    // a compass rose
    c.fillStyle = '#fff'; c.font = 'bold 12px system-ui'; c.textAlign = 'center'; c.fillText('N', W - 10, 14);
    c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(W - 10, 18); c.lineTo(W - 10, 30); c.stroke();
  }
  apply() {
    const show = this.on && G.mode !== 'title' && !G.ui.hudOff;
    if (show !== this.visible) { this.visible = show; this.canvas.classList.toggle('hidden', !show); }
    if (show) this.draw();
  }
  toggle() { this.on = !this.on; setPref('map', this.on); this.apply(); return this.on; }
  draw() {
    const c = this.ctx;
    c.clearRect(0, 0, W, H); c.drawImage(this.bg, 0, 0);
    // current goal
    if (prefs.hints && G.guide) {
      const g = G.guide.target();
      if (g) { const x = mx(clamp(g.x, X0, X1)), y = mz(clamp(g.z, Z0, Z1)); c.fillStyle = '#ffc93c'; c.strokeStyle = '#7a4c10'; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, 4.5, 0, Math.PI * 2); c.fill(); c.stroke(); }
    }
    // the farmer, with a little direction arrow
    const p = G.player.pos, x = mx(p.x), y = mz(p.z), a = G.player.yaw;
    c.save(); c.translate(x, y); c.rotate(-a);
    c.fillStyle = '#e2553d'; c.strokeStyle = '#fff'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(0, -6); c.lineTo(4.5, 5); c.lineTo(0, 2.5); c.lineTo(-4.5, 5); c.closePath(); c.fill(); c.stroke(); c.restore();
    // a tiny caption
    c.fillStyle = 'rgba(255, 255, 255, .9)'; c.font = '9px system-ui'; c.textAlign = 'left'; c.fillText(t('map.title'), 6, H - 6);
  }
  update(dt) {
    this.t -= dt; if (this.t <= 0) { this.t = 0.2; this.apply(); }
  }
}
