// Assembles the island: terrain, ocean, buildings, scattered nature, colliders,
// the navigation grid and the interactable landmarks.

import * as THREE from 'three';
import { Builder } from './geo.js';
import { M, sceneryMaterial, seasonUniforms } from './materials.js';
import { SEASON_LOOK } from './seasons.js';
import { buildTerrain, buildOcean, islandSDF, terrainHeight, pathDist } from './terrain.js';
import * as MD from './models.js';
import * as BD from './buildings.js';
import { Nav } from './nav.js';
import { L, ISLAND, KEEP_OUT, PATHS, FIELD, TILE, TITLE, HILLS, WORKSHOPS, WORKSHOP_IDS } from './config.js';
import { G, TAU, mulberry32, clamp, lerp, damp } from './utils.js';
import { t, signature, fmtSecs } from './i18n.js';

const FONT = '"Fredoka", "Trebuchet MS", "Segoe UI", sans-serif';

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function fitText(ctx, text, maxW, size, weight = 700) {
  do { ctx.font = `${weight} ${size}px ${FONT}`; size -= 2; } while (ctx.measureText(text).width > maxW && size > 10);
}
export function textPlane(w, h, draw, pxPerUnit = 220) {
  const tex = canvasTexture(Math.round(w * pxPerUnit), Math.round(h * pxPerUnit), draw);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex, transparent: true }));
  m.userData.tex = tex;
  /** Paint the text again (after a language change). */
  m.userData.redraw = () => { const cv = tex.image, c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height); draw(c, cv.width, cv.height); tex.needsUpdate = true; };
  return m;
}

const inRect = (x, z, r, pad = 0) => x > r[0] - pad && x < r[2] + pad && z > r[1] - pad && z < r[3] + pad;

export class World {
  constructor(scene) {
    this.scene = scene;
    const rng = mulberry32(2026);
    this.rng = rng;

    scene.add(buildTerrain());
    G.ocean = buildOcean(); scene.add(G.ocean);

    const S = new Builder(1000), GL = new Builder(1001);   // merged static scenery + glowing parts
    const col = G.colliders;
    const box = (x0, z0, x1, z1) => col.push({ x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1) });
    const circle = (x, z, r) => col.push({ x, z, r });
    const own = (geo, x, z, ry = 0) => {            // a building with its own mesh/material (for hover highlight)
      const m = new THREE.Mesh(geo, sceneryMaterial());
      m.material.emissive = new THREE.Color(0xfff2c0); m.material.emissiveIntensity = 0;
      m.position.set(x, terrainHeight(x, z), z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true;
      scene.add(m); return m;
    };

    // ── House ────────────────────────────────────────────────────────────────
    const hg = BD.houseGeo();
    this.house = own(hg.solid, L.house.x, L.house.z);
    GL.geo(hg.glow, L.house.x, 0, L.house.z);
    box(L.house.x - 3.7, L.house.z - 2.95, L.house.x + 3.7, L.house.z + 2.95);
    circle(L.house.x - 4.3, L.house.z + 0.6, 0.85); circle(L.house.x + 3.0, L.house.z + 3.3, 0.42); circle(L.house.x + 2.9, L.house.z + 5.35, 0.25);
    for (const sx of [-1, 1]) circle(L.house.x + sx, L.house.z + 4.03, 0.12);
    this.chimney = new THREE.Vector3(L.house.x + 2.1, 6.3, L.house.z - 1.0);

    // ── Barn + silo ──────────────────────────────────────────────────────────
    const bg = BD.barnGeo();
    this.barn = own(bg.solid, L.barn.x, L.barn.z); this.barn.position.y = 0; GL.geo(bg.glow, L.barn.x, 0, L.barn.z);
    box(L.barn.x - 4.15, L.barn.z - 3.65, L.barn.x + 4.15, L.barn.z + 3.65);
    circle(L.barn.x - 5.25, L.barn.z + 1.8, 1.05); circle(L.barn.x + 5.05, L.barn.z + 2.65, 0.95); circle(L.barn.x - 2.9, L.barn.z + 4.2, 0.5);
    S.geo(BD.siloGeo(), L.silo.x, 0, L.silo.z, { ry: -0.5 }); circle(L.silo.x, L.silo.z, 1.7);

    // ── Chicken coop ─────────────────────────────────────────────────────────
    const cg = BD.coopGeo();
    S.geo(cg.solid, L.coop.x, 0, L.coop.z); GL.geo(cg.glow, L.coop.x, 0, L.coop.z);
    box(L.coop.x - 1.35, L.coop.z - 1.1, L.coop.x + 1.85, L.coop.z + 1.1); circle(L.coop.x - 1.3, L.coop.z + 2.3, 0.4);

    // ── Market ───────────────────────────────────────────────────────────────
    const mg = BD.marketGeo();
    this.market = own(mg.solid, L.market.x, L.market.z);
    GL.geo(mg.glow, L.market.x, 0, L.market.z);
    box(L.market.x - 2.55, L.market.z - 1.35, L.market.x + 2.55, L.market.z + 1.3);
    circle(L.market.x - 3.2, L.market.z + 0.5, 0.6); circle(L.market.x - 3.1, L.market.z - 0.8, 0.6); circle(L.market.x + 3.25, L.market.z - 0.1, 0.72); circle(L.market.x + 3.25, L.market.z + 1.45, 0.5);
    const ms = textPlane(2.8, 0.74, (c, w, h) => {
      const word = t('sign.market');
      c.textAlign = 'center'; c.textBaseline = 'middle'; fitText(c, word, w * 0.9, h * 0.86);
      c.lineJoin = 'round'; c.lineWidth = h * 0.12; c.strokeStyle = '#6b3f1d'; c.strokeText(word, w / 2, h * 0.54);
      c.fillStyle = '#fff3d6'; c.fillText(word, w / 2, h * 0.54);
    });
    ms.position.set(L.market.x, 3.6, L.market.z + 0.565); scene.add(ms); this.labels = [ms];

    // shopkeeper
    const k = MD.makeHumanoid({ shirt: 0xfaf4e6, bib: null, apron: 0x4fa86a, pants: 0x6b4a34, hat: 'cap', hatBand: 0x4fa86a, hair: 0x8a8a8a, mustache: true });
    k.root.position.set(L.market.x - 0.2, 0, L.market.z - 0.15); k.root.scale.setScalar(0.98);
    scene.add(k.root); this.keeper = k; this.keeperWave = 0;

    // ── Well ─────────────────────────────────────────────────────────────────
    this.well = own(BD.wellGeo(), L.well.x, L.well.z);
    circle(L.well.x, L.well.z, 1.2);

    // ── Windmill ─────────────────────────────────────────────────────────────
    const wg = BD.windmillGeo(), wy = terrainHeight(L.windmill.x, L.windmill.z), wr = -0.64;
    this.mill = own(wg.solid, L.windmill.x, L.windmill.z, wr); GL.geo(wg.glow, L.windmill.x, wy, L.windmill.z, { ry: wr });
    circle(L.windmill.x, L.windmill.z, 2.55);
    this.blades = new THREE.Mesh(wg.blades, M.solid); this.blades.castShadow = true;
    const hub = new THREE.Vector3(...wg.hub).applyAxisAngle(new THREE.Vector3(0, 1, 0), wr);
    const bladePivot = new THREE.Group(); bladePivot.position.set(L.windmill.x + hub.x, wy + hub.y, L.windmill.z + hub.z); bladePivot.rotation.y = wr;
    bladePivot.add(this.blades); scene.add(bladePivot);

    // ── Dock, boat, buoys ────────────────────────────────────────────────────
    const dg = BD.dockGeo(L.dock);
    S.geo(dg.solid); GL.geo(dg.glow);
    this.boat = new THREE.Mesh(BD.boatGeo(), M.solid); this.boat.castShadow = true;
    this.boat.position.set(L.dock.x + 2.6, ISLAND.water + 0.1, L.dock.z1 - 3.2); this.boat.rotation.y = 0.25;
    scene.add(this.boat);
    this.buoys = [[-13, 41], [12, 43.5], [47, 6]].map(([x, z]) => { const m = new THREE.Mesh(BD.buoyGeo(), M.solid); m.position.set(x, ISLAND.water, z); scene.add(m); return m; });

    // ── Fences ───────────────────────────────────────────────────────────────
    const fence = (x0, z0, x1, z1) => { BD.fenceLine(S, x0, z0, x1, z1); box(x0 - 0.12, z0 - 0.12, x1 + 0.12, z1 + 0.12); };
    const pa = L.pasture, gw = 1.35;
    fence(pa.x0, pa.z0, pa.x1, pa.z0); fence(pa.x1, pa.z0, pa.x1, pa.z1); fence(pa.x0, pa.z1, pa.x1, pa.z1);
    fence(pa.x0, pa.z0, pa.x0, pa.gateZ - gw); fence(pa.x0, pa.gateZ + gw, pa.x0, pa.z1);
    S.geo(BD.gateGeo(), pa.x0, 0, pa.gateZ - gw, { ry: -Math.PI + 0.22 }); box(pa.x0 - 0.55, pa.gateZ - gw - 2.1, pa.x0, pa.gateZ - gw);
    S.box(0.2, 1.3, 0.2, MD.P.woodDark, pa.x0, -0.05, pa.gateZ + gw);
    const cy = L.coopYard, cw = 1.25;
    fence(cy.x0, cy.z0, cy.x1, cy.z0); fence(cy.x0, cy.z0, cy.x0, cy.z1); fence(cy.x0, cy.z1, cy.x1, cy.z1);
    fence(cy.x1, cy.z0, cy.x1, cy.gateZ - cw); fence(cy.x1, cy.gateZ + cw, cy.x1, cy.z1);
    S.geo(BD.gateGeo(), cy.x1, 0, cy.gateZ - cw, { ry: Math.PI - 0.22 }); box(cy.x1, cy.gateZ - cw - 2.1, cy.x1 + 0.55, cy.gateZ - cw);
    S.box(0.2, 1.3, 0.2, MD.P.woodDark, cy.x1, -0.05, cy.gateZ + cw);
    // water trough & hay in the pasture
    S.box(2.2, 0.5, 0.8, MD.P.wood, pa.x1 - 2.2, 0, pa.z0 + 1.2); S.box(1.96, 0.06, 0.56, 0x4fb4e6, pa.x1 - 2.2, 0.42, pa.z0 + 1.2, { jit: 0 });
    box(pa.x1 - 3.3, pa.z0 + 0.8, pa.x1 - 1.1, pa.z0 + 1.6);
    BD.hayBale(S, pa.x0 + 1.6, 0, pa.z1 - 1.5, 0.6); circle(pa.x0 + 1.6, pa.z1 - 1.5, 0.8);

    // ── Lamps ────────────────────────────────────────────────────────────────
    const lg = BD.lampGeo();
    const lampRot = [0, Math.PI, 0, 0];
    L.lamps.forEach(([x, z], i) => {
      const ry = lampRot[i];
      S.geo(lg.solid, x, 0, z, { ry }); GL.geo(lg.glow, x, 0, z, { ry });
      circle(x, z, 0.22);
      const p = new THREE.Vector3(...lg.light).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry);
      const pl = new THREE.PointLight(0xffc67a, 0, 15, 1.7); pl.position.set(x + p.x, p.y, z + p.z);
      scene.add(pl); G.sky.lampLights.push(pl);
    });

    // ── Props ────────────────────────────────────────────────────────────────
    S.geo(BD.scarecrowGeo(), L.scarecrow.x, 0, L.scarecrow.z, { ry: -0.5 }); circle(L.scarecrow.x, L.scarecrow.z, 0.3);
    S.geo(BD.wheelbarrowGeo(), 10.5, 0, 11.9, { ry: 2.2 }); circle(10.5, 11.9, 0.6);
    S.geo(BD.benchGeo(), 13.4, 0, 20.4, { ry: Math.PI * 0.7 }); circle(13.4, 20.4, 0.7);
    const my = terrainHeight(HILLS[2].x, HILLS[2].z);
    S.geo(BD.benchGeo(), HILLS[2].x - 0.4, my, HILLS[2].z - 0.3, { ry: Math.PI * 0.3 }); circle(HILLS[2].x - 0.4, HILLS[2].z - 0.3, 0.7);
    // credits sign by the dock
    this.sign = own(BD.signPostGeo(2.3, 1.2), L.sign.x, L.sign.z, 0);
    circle(L.sign.x - 0.9, L.sign.z, 0.2); circle(L.sign.x + 0.9, L.sign.z, 0.2); circle(L.sign.x, L.sign.z, 0.2);
    const st = textPlane(2.2, 1.12, (c, w, h) => {
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = '#5a3418'; fitText(c, TITLE.toUpperCase(), w * 0.92, h * 0.25); c.fillText(TITLE.toUpperCase(), w / 2, h * 0.2);
      c.fillStyle = '#8a5a34'; fitText(c, t('sign.built'), w * 0.9, h * 0.13, 500); c.fillText(t('sign.built'), w / 2, h * 0.47);
      c.fillStyle = '#b3402e'; fitText(c, signature(), w * 0.92, h * 0.22); c.fillText(signature(), w / 2, h * 0.74);
    });
    st.position.set(L.sign.x, 1.4, L.sign.z + 0.056); scene.add(st); this.labels.push(st);
    // the farm's own name, on a board by the field
    S.geo(BD.signPostGeo(2.6, 0.78), L.nameSign.x, 0, L.nameSign.z);
    circle(L.nameSign.x - 1.1, L.nameSign.z - 0.08, 0.2); circle(L.nameSign.x + 1.1, L.nameSign.z - 0.08, 0.2);
    const fs = textPlane(2.5, 0.72, (c, w, h) => {
      const name = (G.game && G.state ? G.game.farmName() : TITLE).toUpperCase();
      c.textAlign = 'center'; c.textBaseline = 'middle'; fitText(c, name, w * 0.92, h * 0.62);
      c.fillStyle = '#5a3418'; c.fillText(name, w / 2, h * 0.54);
    });
    fs.position.set(L.nameSign.x, 1.19, L.nameSign.z + 0.056); scene.add(fs); this.labels.push(fs);

    // ── Pond ─────────────────────────────────────────────────────────────────
    const pond = new THREE.Mesh(new THREE.CircleGeometry(L.pond.r * 0.9, 22).rotateX(-Math.PI / 2), M.pondWater);
    pond.position.set(L.pond.x, L.pond.level, L.pond.z); pond.renderOrder = 2; scene.add(pond);
    this.pond = pond;
    circle(L.pond.x, L.pond.z, L.pond.r * 0.76);
    for (let i = 0; i < 7; i++) {
      const a = rng() * TAU, r = rng() * L.pond.r * 0.6, x = L.pond.x + Math.cos(a) * r, z = L.pond.z + Math.sin(a) * r, s = 0.6 + rng() * 0.6;
      S.cyl(0.36 * s, 0.36 * s, 0.03, 7, i % 2 ? 0x4fae4a : 0x3f9a43, x, L.pond.level + 0.005, z, { ry: rng() * 3, jit: 0.03 });
      if (i % 3 === 0) { S.ico(0.12 * s, 0, 0xff9ec4, x, L.pond.level + 0.1, z, { sy: 0.7 }); S.ico(0.06 * s, 0, 0xffe07a, x, L.pond.level + 0.16, z); }
    }
    for (let i = 0; i < 26; i++) {
      const a = rng() * TAU, r = L.pond.r * (0.8 + rng() * 0.16), x = L.pond.x + Math.cos(a) * r, z = L.pond.z + Math.sin(a) * r, y = terrainHeight(x, z), h = 0.7 + rng() * 0.6;
      S.box(0.04, h, 0.04, 0x5d9e3a, x, y - 0.05, z, { rz: (rng() - 0.5) * 0.3, rx: (rng() - 0.5) * 0.3 });
      if (i % 2) S.box(0.08, 0.22, 0.08, 0x6b4226, x, y + h - 0.2, z);
    }
    this.ducks = [];
    for (let i = 0; i < 3; i++) {
      const d = new THREE.Mesh(MD.duckGeometry(i === 2 ? 0xf7dc6f : 0xfdfaf0), M.char); d.castShadow = true;
      d.userData = { a: (i / 3) * TAU, r: 1.2 + i * 0.75, sp: (0.16 + i * 0.05) * (i % 2 ? -1 : 1) };
      if (i === 2) d.scale.setScalar(0.7);
      scene.add(d); this.ducks.push(d);
    }

    // ── Stepping stones along the paths ──────────────────────────────────────
    const stones = [];
    for (const p of PATHS) for (let i = 0; i < p.length - 1; i++) {
      const [ax, az] = p[i], [bx, bz] = p[i + 1], len = Math.hypot(bx - ax, bz - az), n = Math.floor(len / 0.82);
      for (let s = 0; s <= n; s++) {
        const t = (s + 0.5) / (n + 1), nx = -(bz - az) / len, nz = (bx - ax) / len, off = (s % 2 ? 0.3 : -0.3) + (rng() - 0.5) * 0.25;
        stones.push([ax + (bx - ax) * t + nx * off, az + (bz - az) * t + nz * off]);
      }
    }
    const sgeo = new Builder(50); sgeo.cyl(0.3, 0.34, 0.07, 7, 0xffffff, 0, 0, 0, { jit: 0 });
    const stoneMesh = new THREE.InstancedMesh(sgeo.build(), M.solid, stones.length);
    const dummy = new THREE.Object3D(), c = new THREE.Color();
    stones.forEach(([x, z], i) => {
      dummy.position.set(x, terrainHeight(x, z) + 0.035, z); dummy.rotation.set(0, rng() * TAU, 0);
      dummy.scale.set(0.8 + rng() * 0.5, 1, 0.7 + rng() * 0.45); dummy.updateMatrix();
      stoneMesh.setMatrixAt(i, dummy.matrix); stoneMesh.setColorAt(i, c.setHex(0xb9b5ab).multiplyScalar(0.86 + rng() * 0.22));
    });
    stoneMesh.receiveShadow = true; scene.add(stoneMesh);

    // ── Statics mesh ─────────────────────────────────────────────────────────
    const statics = new THREE.Mesh(S.build(), M.solid); statics.castShadow = statics.receiveShadow = true; scene.add(statics);
    scene.add(new THREE.Mesh(GL.build(), M.glow));

    // the lighthouse stands on its own rock off the south-east shore (hidden until bought)
    {
      const lh = L.lighthouse, b = new Builder(520), wl = ISLAND.water;
      for (const [x, z, r, h] of [[0, 0, 3.4, 1.7], [2.6, 1.2, 2.2, 1.1], [-2.4, 1.6, 2.4, 1.2], [1, -2.6, 2.0, 1.0], [-2.2, -1.8, 1.9, 0.9]]) b.ico(r, 1, 0x8f8c87, x, wl + h * 0.25, z, { sy: h / r, noise: 0.35, face: 0.09 });
      const y0 = wl + 1.5;
      b.cyl(1.05, 1.75, 8.2, 10, 0xfaf4e6, 0, y0, 0, { jit: 0, face: 0.02 });
      for (const [yy, rb, rt] of [[1.2, 1.67, 1.56], [4.4, 1.4, 1.29]]) b.cyl(rt, rb, 1.3, 10, 0xd9453a, 0, y0 + yy, 0, { jit: 0 });
      b.box(0.7, 1.4, 0.2, P_DOOR, 0, y0, 1.72);
      b.cyl(1.6, 1.6, 0.22, 10, 0x55595f, 0, y0 + 8.2, 0); for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; b.box(0.07, 0.6, 0.07, 0x55595f, Math.cos(a) * 1.5, y0 + 8.4, Math.sin(a) * 1.5); }
      b.cyl(1.55, 1.55, 0.07, 10, 0x55595f, 0, y0 + 9.0, 0);
      b.cone(1.25, 1.2, 10, 0xd9453a, 0, y0 + 9.9, 0); b.cyl(0.07, 0.07, 0.7, 5, 0x55595f, 0, y0 + 11.1, 0);
      const tower = new THREE.Mesh(b.build(), M.solid); tower.castShadow = tower.receiveShadow = true;
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 1.5, 10), M.glow); lamp.position.y = y0 + 9.15;
      // the beam: two faint cones of light sweeping round
      const cone = new THREE.ConeGeometry(2.3, 60, 12, 3, true).translate(0, -30, 0).rotateZ(Math.PI / 2);   // a narrow shaft, 60 long
      // bright at the lamp, fading to nothing: with additive blending a black vertex is an invisible one
      const cp = cone.attributes.position, cc = new Float32Array(cp.count * 3);
      for (let i = 0; i < cp.count; i++) { const k = 1 - clamp(Math.hypot(cp.getX(i), cp.getY(i), cp.getZ(i)) / 60); cc[i * 3] = cc[i * 3 + 1] = cc[i * 3 + 2] = k; }
      cone.setAttribute('color', new THREE.BufferAttribute(cc, 3));
      const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff1b8, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false });
      const beam = new THREE.Group(), b1 = new THREE.Mesh(cone, beamMat), b2 = new THREE.Mesh(cone, beamMat); b2.rotation.y = Math.PI; b1.renderOrder = b2.renderOrder = 7;   // after the (transparent) sea, or the water paints over the light
      beam.add(b1, b2); beam.position.y = y0 + 9.15; beam.rotation.z = -0.05;
      const grp = new THREE.Group(); grp.add(tower, lamp, beam); grp.position.set(lh.x, 0, lh.z); grp.visible = false; scene.add(grp);
      this.lighthouse = grp; this.beam = beam; this.beamMat = beamMat;
    }
    // golden statue (hidden until bought)
    this.statue = new THREE.Mesh(MD.statueGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0xffb300, emissiveIntensity: 0.18 }));
    this.statue.position.set(L.statue.x, 0, L.statue.z); this.statue.scale.setScalar(1.5); this.statue.castShadow = true; this.statue.visible = false;
    scene.add(this.statue);

    this.scatter(scene, rng, circle);

    this.addLandmarks();
  }

  /** (Re)build the walkability grid from the current colliders. Call after colliders change. */
  /**
   * Rebuild the walkable grid. The colliders are painted into the grid instead of being tested
   * against every cell (that is roughly twenty times faster, and this runs after every placement).
   * The dock deck and the fence gates stay free even where a collider sits on them.
   */
  buildNav() {
    const nav = G.nav || new Nav(-44, -36, 44, 40), dk = L.dock;
    const offIsland = (x, z) => islandSDF(x, z) > 0.4 || (Math.abs(x - dk.x) < dk.w / 2 - 0.25 && z > dk.z0 - 1 && z < dk.z1 - 0.4);
    const keep = [{ x0: dk.x - dk.w / 2 + 0.15, z0: dk.z0 - 1, x1: dk.x + dk.w / 2 - 0.15, z1: dk.z1 - 0.4 }];
    nav.buildFrom(offIsland, G.colliders, keep);
    G.nav = nav;
  }

  /** Trees, bushes, rocks, grass tufts, flowers. */
  scatter(scene, rng, circle) {
    const ok = (x, z, pad = 0) => {
      if (islandSDF(x, z) > -2.6 - pad) return false;
      for (const r of KEEP_OUT) if (inRect(x, z, r, pad)) return false;
      if (pathDist(x, z) < 1.5 + pad) return false;
      if (Math.hypot(x - L.pond.x, z - L.pond.z) < L.pond.r + 0.8 + pad) return false;
      if (Math.hypot(x - L.windmill.x, z - L.windmill.z) < 4.2 + pad) return false;
      if (Math.hypot(x - L.sign.x, z - L.sign.z) < 2 + pad) return false;
      for (const [ox, oz] of L.orchard) if (Math.hypot(x - ox, z - oz) < 3.4 + pad) return false;
      return true;
    };
    const dummy = new THREE.Object3D(), c = new THREE.Color();
    const placed = [];
    const far = (x, z, d) => placed.every((p) => Math.hypot(p[0] - x, p[1] - z) > d);
    const instanced = (geo, mat, list, shadow = true) => {
      const m = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((o, i) => {
        dummy.position.set(o.x, o.y ?? terrainHeight(o.x, o.z) - 0.04, o.z); dummy.rotation.set(0, o.ry ?? 0, 0); dummy.scale.setScalar(o.s ?? 1); dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix); if (o.c !== undefined) m.setColorAt(i, c.set(o.c));
      });
      m.castShadow = shadow; m.receiveShadow = true; scene.add(m); return m;
    };

    // trees
    const oaks = [], oaks2 = [], pines = [], blossoms = [{ x: -22.6, z: -9.2, s: 1.0, ry: 1 }, { x: -11.2, z: -15.4, s: 0.9, ry: 2 }, { x: 7.6, z: 17.6, s: 0.85, ry: 0.4 }];
    for (const bl of blossoms) { placed.push([bl.x, bl.z]); circle(bl.x, bl.z, 0.42); }
    for (let tries = 0; tries < 2600 && placed.length < 62; tries++) {
      const x = (rng() * 2 - 1) * 37, z = (rng() * 2 - 1) * 29;
      if (!ok(x, z, 0.6) || !far(x, z, 3.1)) continue;
      const north = z < -13 || Math.hypot(x - HILLS[1].x, z - HILLS[1].z) < 9;
      const o = { x, z, s: 0.8 + rng() * 0.5, ry: rng() * TAU };
      if (north && rng() < 0.8) pines.push(o); else (rng() < 0.5 ? oaks : oaks2).push(o);
      placed.push([x, z]); circle(x, z, 0.4 * o.s);
    }
    instanced(MD.oakGeometry(11), M.tree, oaks);
    instanced(MD.oakGeometry(12, [0x6cbc45, 0x8ccf52, 0x4c9f3c]), M.tree, oaks2);
    instanced(MD.pineGeometry(13), M.tree, pines);
    // the cherry trees wear blossom in spring and plain leaves for the rest of the year
    this.blossomPink = instanced(MD.oakGeometry(14, [0xf7a8c6, 0xfcc4d8, 0xee8fb3]), M.tree, blossoms);
    this.blossomGreen = instanced(MD.oakGeometry(14, [0x62b84a, 0x84cc58, 0x479a3c]), M.tree, blossoms);
    this.blossoms = blossoms;
    this.leafTrees = [...oaks, ...oaks2, ...blossoms];

    // palms on the beach
    const palms = [];
    for (let i = 0; i < 40 && palms.length < 9; i++) {
      const a = rng() * TAU;
      let x = Math.cos(a) * 20, z = Math.sin(a) * 16;
      for (let s = 0; s < 60 && islandSDF(x, z) < -1.3; s++) { x += Math.cos(a) * 0.5; z += Math.sin(a) * 0.5; }
      if (z < -8 || Math.abs(x - L.dock.x) < 5 || !palms.every((p) => Math.hypot(p.x - x, p.z - z) > 6)) continue;
      if (Math.hypot(x - L.windmill.x, z - L.windmill.z) < 8) continue;
      palms.push({ x, z, s: 0.85 + rng() * 0.4, ry: rng() * TAU }); circle(x, z, 0.3);
    }
    instanced(MD.palmGeometry(15), M.tree, palms);

    // bushes & rocks
    const bushes = [], bushes2 = [], rocks = [];
    for (let tries = 0; tries < 900 && bushes.length + bushes2.length < 26; tries++) {
      const x = (rng() * 2 - 1) * 36, z = (rng() * 2 - 1) * 28;
      if (!ok(x, z, 0.2) || !far(x, z, 1.9)) continue;
      (rng() < 0.6 ? bushes : bushes2).push({ x, z, s: 0.7 + rng() * 0.6, ry: rng() * TAU }); placed.push([x, z]); circle(x, z, 0.5);
    }
    instanced(MD.bushGeometry(16), M.tree, bushes); instanced(MD.bushGeometry(17, 0xe23d5a), M.tree, bushes2);
    for (let tries = 0; tries < 1500 && rocks.length < 44; tries++) {
      const x = (rng() * 2 - 1) * 42, z = (rng() * 2 - 1) * 34, d = islandSDF(x, z);
      const shore = d > -1.5 && d < 3.4;
      if (!(shore && Math.abs(x - L.dock.x) > 4 ? rng() < 0.7 : ok(x, z, 0) && rng() < 0.12) || !far(x, z, 1.6)) continue;
      const s = shore ? 0.9 + rng() * 1.5 : 0.5 + rng() * 0.6;
      rocks.push({ x, z, s, ry: rng() * TAU, y: Math.max(terrainHeight(x, z) - 0.04, ISLAND.water - 0.22 * s), c: c.setHex(0xffffff).multiplyScalar(0.85 + rng() * 0.25).getHex() }); placed.push([x, z]);
      if (d < 0.3) circle(x, z, 0.5 * s);
    }
    instanced(MD.rockGeometry(18), M.solid, rocks);
    // pond rim rocks
    const rim = [];
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + rng() * 0.4, r = L.pond.r * (0.93 + rng() * 0.1); rim.push({ x: L.pond.x + Math.cos(a) * r, z: L.pond.z + Math.sin(a) * r, s: 0.45 + rng() * 0.5, ry: rng() * TAU, c: 0xdddddd }); }
    instanced(MD.rockGeometry(19), M.solid, rim);

    // grass tufts
    const tufts = [];
    const fx0 = FIELD.x0 - 0.7, fx1 = FIELD.x0 + FIELD.cols * TILE + 0.7, fz0 = FIELD.z0 - 0.7, fz1 = FIELD.z0 + FIELD.rows * TILE + 0.7;
    // keep grass out of buildings (big boxes) and big round props (well, silo, windmill)
    const blockedByCollider = (x, z, pad) => G.colliders.some((cl) => (cl.r !== undefined
      ? cl.r > 1 && cl.r < 3 && Math.hypot(x - cl.x, z - cl.z) < cl.r + pad
      : cl.x1 - cl.x0 > 0.6 && cl.z1 - cl.z0 > 0.6 && x > cl.x0 - pad && x < cl.x1 + pad && z > cl.z0 - pad && z < cl.z1 + pad));
    for (let tries = 0; tries < 9000 && tufts.length < 1700; tries++) {
      const x = (rng() * 2 - 1) * 39, z = (rng() * 2 - 1) * 31;
      if (islandSDF(x, z) > -2.4 || (x > fx0 && x < fx1 && z > fz0 && z < fz1) || pathDist(x, z) < 1.15) continue;
      if (Math.hypot(x - L.pond.x, z - L.pond.z) < L.pond.r || blockedByCollider(x, z, 0.25)) continue;
      const g = 0.75 + rng() * 0.4;
      tufts.push({ x, z, s: 0.7 + rng() * 0.9, ry: rng() * TAU, c: c.setRGB(0.34 * g + rng() * 0.08, 0.66 * g, 0.2 * g, THREE.SRGBColorSpace).getHex() });
    }
    instanced(MD.tuftGeometry(), M.grass, tufts, false);

    // flowers in little clusters
    const stems = [], heads = [], spots = [];
    const palette = [0xff6b8a, 0xffd23f, 0xffffff, 0xff9a3c, 0xc79bff, 0xff8fc7, 0x7ec8ff];
    for (let tries = 0; tries < 600 && spots.length < 34; tries++) {
      const x = (rng() * 2 - 1) * 35, z = (rng() * 2 - 1) * 27;
      if (!ok(x, z, -0.2) || !spots.every((p) => Math.hypot(p.x - x, p.z - z) > 3.5)) continue;
      const colr = palette[Math.floor(rng() * palette.length)], col2 = palette[Math.floor(rng() * palette.length)];
      spots.push({ x, z });
      const n = 5 + Math.floor(rng() * 9);
      for (let i = 0; i < n; i++) {
        const a = rng() * TAU, r = Math.sqrt(rng()) * 1.5, fx = x + Math.cos(a) * r, fz = z + Math.sin(a) * r;
        if (islandSDF(fx, fz) > -2.3 || pathDist(fx, fz) < 1.0) continue;
        const o = { x: fx, z: fz, s: 0.8 + rng() * 0.7, ry: rng() * TAU };
        stems.push(o); heads.push({ ...o, c: rng() < 0.75 ? colr : col2 });
      }
    }
    instanced(MD.flowerStemGeometry(), M.flower, stems, false);
    instanced(MD.flowerHeadGeometry(), M.flower, heads, false);
    G.flowerSpots = spots;
  }

  /** Interactable landmarks: market, well, pond, house, credits sign. */
  addLandmarks() {
    const proxy = (w, h, d, x, y, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d)); m.position.set(x, y + h / 2, z); m.visible = false; this.scene.add(m); return m;
    };
    const glowOn = (mesh) => (on) => { mesh.userData.hover = on ? 1 : 0; };
    this.hoverMeshes = [this.house, this.market, this.well, this.sign, this.mill, this.barn];
    const add = (it) => { it.proxy.userData.it = it; G.interactables.push(it); return it; };

    add({
      id: 'market', kind: 'market', label: () => t('it.market'), hint: () => t('it.market.hint'), verb: () => t('it.market.verb'),
      pos: { x: L.market.x, z: L.market.z + 1.4 }, reach: 2.5, stand: () => ({ x: L.market.x, z: L.market.z + 2.5 }),
      proxy: proxy(5.6, 4.2, 3.6, L.market.x, 0, L.market.z + 0.2), hover: glowOn(this.market),
      act: () => G.game.openMarket(),
    });
    add({
      id: 'well', kind: 'well', label: () => t('it.well'), hint: () => t('it.well.hint', { a: G.state.water, b: G.game.canCap() }), verb: () => t('it.refill'),
      pos: { x: L.well.x, z: L.well.z }, reach: 2.4, stand: (px, pz) => around(L.well.x, L.well.z, 1.75, px, pz),
      proxy: proxy(2.6, 3, 2.6, L.well.x, 0, L.well.z), hover: glowOn(this.well),
      act: () => G.player.startAction('refill', { x: L.well.x, z: L.well.z }, () => G.game.refillCan(L.well.x, 1.2, L.well.z)),
    });
    add({
      id: 'pond', kind: 'pond', label: () => t('it.pond'), hint: () => t('it.pond.hint'), verb: () => t('it.refill'),
      pos: { x: L.pond.x, z: L.pond.z }, reach: L.pond.r + 0.9, stand: (px, pz) => around(L.pond.x, L.pond.z, L.pond.r * 0.76 + 0.55, px, pz),
      proxy: proxy(L.pond.r * 1.5, 0.3, L.pond.r * 1.5, L.pond.x, L.pond.level - 0.1, L.pond.z), ring: 0,
      act: () => { const p = G.player.pos, a = Math.atan2(L.pond.x - p.x, L.pond.z - p.z); G.player.startAction('refill', { x: L.pond.x, z: L.pond.z }, () => G.game.refillCan(p.x + Math.sin(a) * 1.1, 0, p.z + Math.cos(a) * 1.1)); },
    });
    add({
      id: 'house', kind: 'house', label: () => t('it.house'),
      hint: () => (G.game.shopReady('kitchen') ? t('shop.readyHint', { n: G.game.shopReady('kitchen') }) : G.game.shopOpen('kitchen') ? t('it.house.cook') : t(G.game.canSleep() ? 'it.house.sleep' : 'it.house.later')),
      verb: () => (G.game.shopOpen('kitchen') ? t(G.game.shopReady('kitchen') ? 'shop.collect' : 'shop.verb') : t(G.game.canSleep() ? 'it.house.verb' : 'it.house.verb0')),
      pos: { x: L.house.x, z: L.house.z + 3.4 }, reach: 2.4, stand: () => ({ x: L.house.x, z: L.house.z + 4.7 }),
      proxy: proxy(7.6, 5.6, 6, L.house.x, 0, L.house.z), hover: glowOn(this.house),
      act: () => G.game.openShop('kitchen', { x: L.house.x, y: 2.2, z: L.house.z + 3 }),
    });
    // workshops: the windmill and the barn (the kitchen is inside the farmhouse)
    const shopHint = (id) => {
      const game = G.game, n = game.shopReady(id);
      if (!game.shopOpen(id)) return t('shop.lockedHint', { n: WORKSHOPS[id].level });
      if (n) return t('shop.readyHint', { n });
      const left = Math.max(0, ...G.state.shops[id].map((j) => j.t));
      return left > 0 ? t('shop.workingHint', { t: fmtSecs(left) }) : t(`shop.${id}.hint`);
    };
    const wm = L.windmill, door = { x: wm.x + Math.sin(-0.64) * 3.2, z: wm.z + Math.cos(-0.64) * 3.2 };
    add({
      id: 'mill', kind: 'shop', label: () => t('shop.mill'), hint: () => shopHint('mill'), verb: () => t(G.game.shopReady('mill') ? 'shop.collect' : 'shop.verb'),
      pos: { x: wm.x, z: wm.z }, reach: 3.9, stand: () => door, ring: 0,
      proxy: proxy(4.6, 9, 4.6, wm.x, terrainHeight(wm.x, wm.z), wm.z), hover: glowOn(this.mill),
      act: () => G.game.openShop('mill', { x: door.x, y: terrainHeight(wm.x, wm.z) + 2, z: door.z }),
    });
    add({
      id: 'barn', kind: 'shop', label: () => t('shop.barn'), hint: () => shopHint('barn'), verb: () => t(G.game.shopReady('barn') ? 'shop.collect' : 'shop.verb'),
      pos: { x: L.barn.x, z: L.barn.z + 3.6 }, reach: 2.6, stand: () => ({ x: L.barn.x, z: L.barn.z + 4.75 }), ring: 0,
      proxy: proxy(8.2, 6.5, 7.2, L.barn.x, 0, L.barn.z), hover: glowOn(this.barn),
      act: () => G.game.openShop('barn', { x: L.barn.x, y: 2.2, z: L.barn.z + 3.6 }),
    });
    // "something is ready" bubbles above the three workshops
    this.shopBubbles = {};
    const wy = terrainHeight(wm.x, wm.z);
    for (const [id, x, y, z] of [['mill', door.x + Math.sin(-0.64) * -1.1, wy + 3.4, door.z + Math.cos(-0.64) * -1.1], ['kitchen', L.house.x, 3.6, L.house.z + 3.1], ['barn', L.barn.x, 4.6, L.barn.z + 3.9]]) {
      const sp = new THREE.Sprite(); sp.center.set(0.5, 0); sp.position.set(x, y, z); sp.visible = false; sp.renderOrder = 8; sp.userData = { y, item: null };
      this.scene.add(sp); this.shopBubbles[id] = sp;
    }
    add({
      id: 'sign', kind: 'sign', label: () => t('it.sign'), hint: () => t('it.sign.hint', { title: TITLE, sig: signature() }), verb: () => t('it.sign.verb'),
      pos: { x: L.sign.x, z: L.sign.z + 0.4 }, reach: 2.2, stand: () => ({ x: L.sign.x, z: L.sign.z + 1.5 }),
      proxy: proxy(2.6, 2.3, 0.5, L.sign.x, 0, L.sign.z), hover: glowOn(this.sign),
      act: () => G.ui.toast(t('it.sign.toast', { title: TITLE, sig: signature() }), 'info', 5),
    });
  }

  showLighthouse(on) { this.lighthouse.visible = !!on; }

  /** Dress the island for a season. `instant` skips the gradual change (loading, waking up). */
  setSeason(name, instant = false) {
    this.season = name; this.look = SEASON_LOOK[name];
    this.blossomPink.visible = name === 'spring'; this.blossomGreen.visible = name !== 'spring';
    for (const d of this.ducks) d.visible = name !== 'winter';
    if (instant) this.easeSeason(1);
  }
  easeSeason(k) {
    const u = seasonUniforms, look = this.look, sky = G.sky;
    u.uAutumn.value = lerp(u.uAutumn.value, look.autumn, k); u.uSnow.value = lerp(u.uSnow.value, look.snow, k); u.uFlower.value = lerp(u.uFlower.value, look.flower, k);
    const c = u.uLeafTint.value; c.r = lerp(c.r, look.tint[0], k); c.g = lerp(c.g, look.tint[1], k); c.b = lerp(c.b, look.tint[2], k);
    const l = sky.seasonLight; l.r = lerp(l.r, look.light[0], k); l.g = lerp(l.g, look.light[1], k); l.b = lerp(l.b, look.light[2], k);
    sky.seasonSun = lerp(sky.seasonSun, look.sun, k);
    // the pond freezes over
    M.pondWater.color.setHex(0x4fb4e6).lerp(_ice, u.uSnow.value); M.pondWater.opacity = lerp(0.82, 0.96, u.uSnow.value);
  }

  /** Repaint every text sign (after a language change). */
  relabel() { for (const m of this.labels) m.userData.redraw(); }

  update(dt, t) {
    const sky = G.sky;
    if (this.look) this.easeSeason(1 - Math.exp(-dt * 0.5));
    if (this.lighthouse.visible) { this.beam.rotation.y = t * 0.55; this.beamMat.opacity = clamp(sky.glow) * 0.3; }
    const st = G.state;
    this.blades.rotation.z -= dt * (0.55 + sky.rain * 0.9 + (st && G.game.shopBusy('mill') ? 1.7 : 0));
    if (st) for (const id of WORKSHOP_IDS) {
      const sp = this.shopBubbles[id], job = st.shops[id].find((j) => j.t <= 0);
      sp.visible = !!job; if (!job) continue;
      if (sp.userData.item !== job.r) { sp.userData.item = job.r; sp.material = G.animals.bubbleMat(job.r); }
      sp.position.y = sp.userData.y + Math.sin(t * 3.2) * 0.1; sp.scale.setScalar(1.5 + Math.sin(t * 6.4) * 0.06);
    }
    this.boat.position.y = ISLAND.water + 0.1 + Math.sin(t * 1.3) * 0.07;
    this.boat.rotation.z = Math.sin(t * 1.1) * 0.06; this.boat.rotation.x = Math.sin(t * 0.8 + 1) * 0.04;
    this.buoys.forEach((b, i) => { b.position.y = ISLAND.water + Math.sin(t * 1.2 + i * 2) * 0.1; b.rotation.z = Math.sin(t * 0.9 + i) * 0.14; b.rotation.x = Math.cos(t * 0.7 + i) * 0.1; });
    for (const d of this.ducks) {
      const u = d.userData; u.a += u.sp * dt;
      d.position.set(L.pond.x + Math.cos(u.a) * u.r, L.pond.level - 0.04 + Math.sin(t * 2 + u.r) * 0.015, L.pond.z + Math.sin(u.a) * u.r * 0.9);
      d.rotation.y = Math.atan2(-Math.sin(u.a) * u.sp, Math.cos(u.a) * u.sp * 0.9);
      d.rotation.z = Math.sin(t * 2.2 + u.r) * 0.05;
    }
    for (const m of this.hoverMeshes) {
      const target = (m.userData.hover || 0) * 0.16;
      m.material.emissiveIntensity = damp(m.material.emissiveIntensity, target, 12, dt);
    }
    // shopkeeper: idle sway, waves when the farmer comes close
    const k = this.keeper, p = G.player ? G.player.pos : null;
    if (p) {
      const d = Math.hypot(p.x - k.root.position.x, p.z - k.root.position.z);
      if (d < 7 && !this.keeperNear) this.keeperWave = 1.6;
      this.keeperNear = d < 7;
      const face = d < 9 ? Math.atan2(p.x - k.root.position.x, p.z - k.root.position.z) : 0;
      k.root.rotation.y = damp(k.root.rotation.y, clamp(face, -0.9, 0.9), 5, dt);
    }
    this.keeperWave = Math.max(0, this.keeperWave - dt);
    const wv = clamp(this.keeperWave * 3) * clamp((1.6 - this.keeperWave) * 5);
    k.hips.position.y = 0.62 + Math.sin(t * 2.1) * 0.012;
    k.armR.rotation.x = lerp(Math.sin(t * 1.3) * 0.05, -2.7, wv); k.armR.rotation.z = wv * (0.25 + Math.sin(t * 13) * 0.3);
    k.armL.rotation.x = Math.sin(t * 1.3 + 2) * 0.05;
    k.head.rotation.y = Math.sin(t * 0.6) * 0.18; k.head.rotation.z = wv * 0.1;
  }
}

/** Point at distance r from (cx, cz) on the side facing (px, pz). */
export function around(cx, cz, r, px, pz) {
  let dx = px - cx, dz = pz - cz; const d = Math.hypot(dx, dz) || 1;
  return { x: cx + (dx / d) * r, z: cz + (dz / d) * r };
}
const _ice = new THREE.Color(0xd6ecf8), P_DOOR = 0x7d5230;
