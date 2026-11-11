// Third-person orbit camera that follows the farmer (and a slow cinematic
// orbit for the title screen).

import * as THREE from 'three';
import { groundHeight } from './terrain.js';
import { ISLAND } from './config.js';
import { G, clamp, damp } from './utils.js';
import { prefs } from './prefs.js';

export class CamRig {
  constructor(camera) {
    this.camera = camera;
    this.yaw = 0.6; this.pitch = 0.42; this.dist = 66;
    this.tYaw = this.yaw; this.tPitch = this.pitch; this.tDist = this.dist;
    this.target = new THREE.Vector3(0, 1, 2);
    this.shake = 0; this.userDist = 18; this.userPitch = 0.84;
    this.focus = null;   // optional {x, y, z} the camera looks at instead of the farmer (cut-scenes)
    this.free = false;   // photo mode: the target is flown by hand and the limits are wider
  }
  /** Swoop down from the title orbit to the farmer. */
  enterPlay() {
    this.tYaw = Math.round(this.yaw / (Math.PI * 2)) * Math.PI * 2;   // nearest "north-up" turn
    this.tPitch = this.userPitch; this.tDist = this.userDist;
  }
  rotate(dx, dy) { this.tYaw -= dx; this.tPitch = clamp(this.tPitch + dy, this.free ? 0.03 : 0.3, this.free ? 1.5 : 1.35); if (!this.free) this.userPitch = this.tPitch; }
  zoom(f) { this.tDist = clamp(this.tDist * f, this.free ? 3 : 7, this.free ? 110 : 38); if (!this.free) this.userDist = this.tDist; }
  /** Unit vectors on the ground: forward (away from camera) and right. */
  basis() { return { fx: -Math.sin(this.yaw), fz: -Math.cos(this.yaw), rx: Math.cos(this.yaw), rz: -Math.sin(this.yaw) }; }

  update(dt, mode) {
    const title = mode === 'title';
    if (title) { this.tYaw += dt * 0.055; this.tPitch = 0.42; this.tDist = 66; }
    const k = title ? 3 : 7;
    this.yaw = damp(this.yaw, this.tYaw, k, dt);
    this.pitch = damp(this.pitch, this.tPitch, k * 0.8, dt);
    this.dist = damp(this.dist, this.tDist, k * 0.7, dt);
    const p = G.player ? G.player.pos : null;
    const f = this.focus;
    if (this.free) { /* the target stays where photo mode put it */ }
    else if (f && !title) { this.target.x = damp(this.target.x, f.x, 3, dt); this.target.y = damp(this.target.y, f.y, 3, dt); this.target.z = damp(this.target.z, f.z, 3, dt); }
    else if (title || !p) { this.target.x = damp(this.target.x, 0, 2, dt); this.target.y = damp(this.target.y, 1, 2, dt); this.target.z = damp(this.target.z, 0, 2, dt); }
    else {
      // look slightly in front of the farmer (towards the camera) so the HUD at the bottom hides less of the scene
      const k = this.dist * 0.07;
      this.target.x = damp(this.target.x, p.x + Math.sin(this.yaw) * k, 7, dt); this.target.y = damp(this.target.y, p.y + 1.15, 5, dt); this.target.z = damp(this.target.z, p.z + Math.cos(this.yaw) * k, 7, dt);
    }
    const c = this.camera, cp = Math.cos(this.pitch);
    let x = this.target.x + Math.sin(this.yaw) * cp * this.dist, y = this.target.y + Math.sin(this.pitch) * this.dist, z = this.target.z + Math.cos(this.yaw) * cp * this.dist;
    y = Math.max(y, groundHeight(x, z) + 1.1, ISLAND.water + 0.9);
    if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 2.4); const s = prefs.shake ? this.shake * this.shake * 0.5 : 0; x += (Math.random() - 0.5) * s; y += (Math.random() - 0.5) * s; }
    c.position.set(x, y, z);
    c.lookAt(this.target);
  }
}
