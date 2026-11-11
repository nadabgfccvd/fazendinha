// Sky dome, sun & moon, stars, clouds and the whole day/night lighting rig.

import * as THREE from 'three';
import { Builder } from './geo.js';
import { M } from './materials.js';
import { G, TAU, clamp, lerp, smoothstep, mulberry32 } from './utils.js';

const C = (hex) => new THREE.Color(hex);
const K = {
  dayTop: C(0x2e86e8), dayHor: C(0xbfe4ff),
  duskTop: C(0x4b5fb8), duskHor: C(0xffa066),
  nightTop: C(0x060a1c), nightHor: C(0x1c2a52),
  rainTop: C(0x6e7f92), rainHor: C(0xa9b6c2),
  sun: C(0xfff1d8), sunLow: C(0xff9a52), moon: C(0x9ab4ff),
  hemiDay: C(0xd6ecff), hemiNight: C(0x6a80c4), hemiDusk: C(0xffc8a8), hemiRain: C(0xaebccb),
  gndDay: C(0x86a860), gndNight: C(0x2a3350),
  waterDay: C(0xffffff), waterDusk: C(0xffb38a), waterNight: C(0x2a3f78),
};

export class Sky {
  constructor(scene) {
    this.scene = scene;
    this.sunDir = new THREE.Vector3(0.5, 0.7, 0.5);
    this.moonDir = new THREE.Vector3(-0.5, 0.7, 0.3);
    this.lightDir = new THREE.Vector3();
    this.night = 0; this.day = 1; this.dusk = 0; this.elev = 1;
    this.top = new THREE.Color(); this.hor = new THREE.Color();

    // dome
    this.domeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
      uniforms: {
        uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() },
        uSunDir: { value: this.sunDir }, uSunCol: { value: new THREE.Color() }, uGlow: { value: 1 },
        uMoonDir: { value: this.moonDir }, uMoon: { value: 0 },
      },
      vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uTop, uHor, uSunDir, uSunCol, uMoonDir; uniform float uGlow, uMoon; varying vec3 vDir;
        void main(){
          vec3 d = normalize(vDir);
          float t = 1.0 - exp(-max(d.y, 0.0) * 3.6);
          vec3 c = mix(uHor, uTop, t);
          float sd = max(dot(d, uSunDir), 0.0);
          c += uSunCol * (smoothstep(0.9988, 0.9993, sd) + pow(sd, 90.0) * 0.5 + pow(sd, 7.0) * 0.2) * uGlow;
          float md = max(dot(d, uMoonDir), 0.0);
          c += vec3(0.86, 0.91, 1.0) * (smoothstep(0.9990, 0.9994, md) * 0.95 + pow(md, 260.0) * 0.22) * uMoon;
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), this.domeMat);
    this.dome.renderOrder = -100; this.dome.frustumCulled = false;
    scene.add(this.dome);

    // stars
    const rng = mulberry32(42), sp = [];
    for (let i = 0; i < 700; i++) {
      const a = rng() * TAU, y = 0.04 + rng() * 0.96, r = Math.sqrt(1 - y * y);
      sp.push(Math.cos(a) * r * 850, y * 850, Math.sin(a) * r * 850);
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    this.starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.8, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false });
    this.stars = new THREE.Points(sg, this.starMat);
    this.stars.frustumCulled = false; this.stars.renderOrder = -99;
    scene.add(this.stars);

    // lights
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x88aa66, 1.5);
    scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = true;
    const s = this.sun.shadow;
    s.mapSize.set(2048, 2048);
    s.camera.left = -34; s.camera.right = 34; s.camera.top = 34; s.camera.bottom = -34;
    s.camera.near = 1; s.camera.far = 220;
    s.bias = -0.0006; s.normalBias = 0.045;
    scene.add(this.sun, this.sun.target);

    scene.fog = new THREE.Fog(0xbfe4ff, 90, 420);
    this.seasonLight = new THREE.Color(1, 1, 1); this.seasonSun = 1;   // set by World.easeSeason
    this.flash = 0;                                                    // lightning: set to 1, decays by itself

    // clouds
    this.clouds = [];
    const cm = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true, emissive: 0x8fa3c0, emissiveIntensity: 0.35 });
    this.cloudMat = cm;
    for (let i = 0; i < 13; i++) {
      const b = new Builder(900 + i);
      const n = 3 + Math.floor(rng() * 4);
      for (let k = 0; k < n; k++) {
        const r = 4 + rng() * 5;
        b.ico(r, 1, 0xffffff, (k - n / 2) * 6 + rng() * 3, rng() * 2, (rng() - 0.5) * 6, { sy: 0.55, noise: 0.8, jit: 0 });
      }
      const m = new THREE.Mesh(b.build(), cm);
      const a = rng() * TAU, r = 110 + rng() * 240;
      m.position.set(Math.cos(a) * r, 46 + rng() * 34, Math.sin(a) * r);
      m.scale.setScalar(0.8 + rng() * 1.3);
      m.userData.speed = 1.2 + rng() * 1.6;
      scene.add(m); this.clouds.push(m);
    }

    // rainbow (appears after rain)
    const rg = new THREE.RingGeometry(150, 172, 48, 7, 0, Math.PI);
    const bands = [0xff5a5a, 0xff9d3c, 0xffe24a, 0x62d96b, 0x4cb6ff, 0x6a6cff, 0xb46bff].map(C);
    const rc = [], rp = rg.attributes.position;
    for (let i = 0; i < rp.count; i++) {
      const rad = Math.hypot(rp.getX(i), rp.getY(i));
      const k = clamp(Math.round(((172 - rad) / 22) * 7 - 0.5), 0, 6);
      rc.push(bands[k].r, bands[k].g, bands[k].b);
    }
    rg.setAttribute('color', new THREE.Float32BufferAttribute(rc, 3));
    this.rainbow = new THREE.Mesh(rg.toNonIndexed(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, fog: false, side: THREE.DoubleSide, toneMapped: false }));
    this.rainbow.position.set(-40, -22, -330);
    this.rainbow.visible = false;
    scene.add(this.rainbow);
    this.rainbowT = 0;

    this.rain = 0;      // 0..1 smoothed
    this.lampLights = [];
  }

  showRainbow(seconds = 45) { this.rainbowT = seconds; this.rainbowMax = seconds; }

  /** @param time 0..1 (0 = midnight, 0.5 = noon)  @param rain 0..1 */
  update(time, rain, dt, focus, camera) {
    this.rain = rain;
    // long summer days: the sun is up from 5:30 to 20:00, the night arc covers the rest
    const hr = time * 24, RISE = 5.5, SET = 20;
    const ang = hr >= RISE && hr < SET ? (Math.PI * (hr - RISE)) / (SET - RISE) : Math.PI + (Math.PI * ((hr - SET + 24) % 24)) / (24 - SET + RISE);
    const tilt = 0.62, yaw = -0.7;
    const sx = Math.cos(ang), sy = Math.sin(ang) * Math.cos(tilt), sz = Math.sin(ang) * Math.sin(tilt);
    this.sunDir.set(sx * Math.cos(yaw) + sz * Math.sin(yaw), sy, -sx * Math.sin(yaw) + sz * Math.cos(yaw)).normalize();
    this.moonDir.set(-this.sunDir.x * 0.8, -this.sunDir.y, 0.45).normalize();
    const e = this.sunDir.y;
    this.elev = e;
    const day = smoothstep(-0.12, 0.28, e);
    const dusk = Math.exp(-(e * e) / 0.045) * (1 - rain * 0.7);
    const night = 1 - smoothstep(-0.22, 0.1, e);
    this.day = day; this.dusk = dusk; this.night = night;

    // sky colours
    this.top.copy(K.nightTop).lerp(K.dayTop, day).lerp(K.duskTop, dusk * 0.55).lerp(K.rainTop, rain * 0.75 * (0.25 + day * 0.75));
    this.hor.copy(K.nightHor).lerp(K.dayHor, day).lerp(K.duskHor, dusk * 0.9).lerp(K.rainHor, rain * 0.8 * (0.25 + day * 0.75));
    if (this.flash > 0) { this.top.lerp(_white, this.flash * 0.5); this.hor.lerp(_white, this.flash * 0.65); }
    const u = this.domeMat.uniforms;
    u.uTop.value.copy(this.top); u.uHor.value.copy(this.hor);
    u.uSunCol.value.copy(K.sun).lerp(K.sunLow, dusk);
    u.uGlow.value = smoothstep(-0.1, 0.05, e) * (1 - rain * 0.85);
    u.uMoon.value = night * (1 - rain * 0.8);
    this.starMat.opacity = night * (1 - rain) * 0.95;
    this.stars.visible = this.starMat.opacity > 0.01;
    this.scene.fog.color.copy(this.hor);
    this.scene.fog.near = lerp(90, 45, rain);
    this.scene.fog.far = lerp(420, 230, rain);

    // key light: sun by day, moon by night (cross-faded through zero at the horizon)
    const sunI = 3.1 * smoothstep(0.0, 0.3, e) * (1 - rain * 0.68) * this.seasonSun;
    const moonI = 1.15 * smoothstep(0.02, 0.3, -e) * (1 - rain * 0.4);
    if (e > 0.01) {
      this.lightDir.copy(this.sunDir);
      this.sun.color.copy(K.sun).lerp(K.sunLow, clamp(dusk * 1.1)).multiply(this.seasonLight);
      this.sun.intensity = sunI;
    } else {
      this.lightDir.copy(this.moonDir);
      this.sun.color.copy(K.moon);
      this.sun.intensity = moonI;
    }
    this.lightDir.y = Math.max(this.lightDir.y, 0.3); this.lightDir.normalize();
    const fx = Math.round(focus.x), fz = Math.round(focus.z);
    this.sun.target.position.set(fx, 0, fz);
    this.sun.position.set(fx + this.lightDir.x * 90, this.lightDir.y * 90, fz + this.lightDir.z * 90);

    this.hemi.color.copy(K.hemiNight).lerp(K.hemiDay, day).lerp(K.hemiDusk, dusk * 0.45).lerp(K.hemiRain, rain * 0.6 * day);
    this.hemi.groundColor.copy(K.gndNight).lerp(K.gndDay, day);
    this.hemi.color.multiply(this.seasonLight);
    this.hemi.intensity = lerp(1.3, 1.65, day) * (1 - rain * 0.2) + this.flash * 3.4;
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 4.5);

    // lamps & windows
    const glow = 1 - smoothstep(-0.02, 0.22, e - rain * 0.12);
    M.glow.emissiveIntensity = glow * 1.6;
    M.glow.color.setHex(0x9cc9ee).lerp(_warm, glow);
    for (const l of this.lampLights) l.intensity = glow * 26;
    if (this.lantern) this.lantern.intensity = glow * 9;
    this.glow = glow;

    // ocean tint
    if (G.ocean) {
      const w = G.ocean.material.uniforms;
      w.uTint.value.copy(K.waterNight).lerp(K.waterDay, day).lerp(K.waterDusk, dusk * 0.5).multiplyScalar(1 - rain * 0.25);
      w.uSparkle.value = day * (1 - rain);
    }
    this.cloudMat.emissiveIntensity = lerp(0.08, 0.35, day);
    this.cloudMat.color.setHex(0xffffff).lerp(K.duskHor, dusk * 0.5).lerp(K.rainTop, rain * 0.6);

    // clouds drift, dome follows the camera
    for (const c of this.clouds) { c.position.x += c.userData.speed * dt; if (c.position.x > 380) c.position.x = -380; }
    this.dome.position.copy(camera.position);
    this.stars.position.copy(camera.position);

    if (this.rainbowT > 0) {
      this.rainbowT -= dt;
      const k = Math.min(1, this.rainbowT / 6, (this.rainbowMax - this.rainbowT) / 5);
      this.rainbow.visible = true;
      this.rainbow.material.opacity = clamp(k) * 0.5 * day;
    } else this.rainbow.visible = false;
  }
}
const _warm = new THREE.Color(0xffe2a8), _white = new THREE.Color(0xffffff);
