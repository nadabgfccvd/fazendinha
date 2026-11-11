// The island: analytic height field, faceted terrain mesh and the stylised ocean.

import * as THREE from 'three';
import { M } from './materials.js';
import { ISLAND, L, HILLS, PATHS, FIELD, TILE } from './config.js';
import { clamp, smoothstep, hash2, fbm, vnoise, segDist } from './utils.js';

const wobble = (x, z) => Math.sin(x * 0.19 + 1.3) * 1.3 + Math.sin(z * 0.23 + 0.4) * 1.5 + Math.sin((x + z) * 0.11 + 2.0);

/** Signed distance to the island edge (negative = inland). */
export function islandSDF(x, z) {
  const qx = Math.abs(x) - (ISLAND.hx - ISLAND.r), qz = Math.abs(z) - (ISLAND.hz - ISLAND.r);
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - ISLAND.r + wobble(x, z);
}

function hills(x, z) {
  let h = 0;
  for (const k of HILLS) {
    const d = Math.hypot(x - k.x, z - k.z);
    const t = clamp((d - k.p) / (k.r - k.p));
    h += k.h * (1 - t * t * (3 - 2 * t));
  }
  return h;
}
const pondDist = (x, z) => Math.hypot(x - L.pond.x, z - L.pond.z);

/** Height of the bare terrain at (x, z). */
export function terrainHeight(x, z) {
  const d = islandSDF(x, z);
  let h;
  if (d < -5) h = 0;
  else if (d < 0) { const t = (d + 5) / 5; h = -0.3 * t * t; }
  else if (d < 6) h = -0.3 - 1.9 * smoothstep(0, 6, d);
  else h = -2.2 - Math.min((d - 6) * 0.2, 3);
  return h + hills(x, z) - 1.05 * (1 - smoothstep(L.pond.r * 0.4, L.pond.r, pondDist(x, z)));
}

/** Height of the walkable surface (terrain + dock planks). */
export function groundHeight(x, z) {
  const dk = L.dock;
  if (Math.abs(x - dk.x) < dk.w / 2 + 0.1 && z > dk.z0 - 0.2 && z < dk.z1) return Math.max(terrainHeight(x, z), dk.y);
  return terrainHeight(x, z);
}

export function pathDist(x, z) {
  let m = 1e9;
  for (const p of PATHS) for (let i = 0; i < p.length - 1; i++) m = Math.min(m, segDist(x, z, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]));
  return m;
}

const inField = (x, z, pad = 0) => x > FIELD.x0 - pad && x < FIELD.x0 + FIELD.cols * TILE + pad && z > FIELD.z0 - pad && z < FIELD.z0 + FIELD.rows * TILE + pad;

const C = (hex) => new THREE.Color(hex);
const col = {
  grassA: C(0x6fbf3d), grassB: C(0x86cc4b), grassC: C(0x5aae3a), hill: C(0x9ad65a),
  sand: C(0xf2dfa6), sandWet: C(0xd9c48e), seabed: C(0x8fb7a4), dirt: C(0xc79d63), dirtB: C(0xb98c56), mud: C(0x8c7a55),
};
const _t = new THREE.Color();

/** Colour of the ground at (x, z). Returns how grassy the spot is (0…1) — the season shader uses it. */
function terrainColor(x, z, out) {
  let grass = 0;
  const d = islandSDF(x, z);
  const n = fbm(x * 0.09, z * 0.09);
  const fine = hash2(Math.floor(x * 3.1) + 917, Math.floor(z * 3.1) - 331);
  const pd = pondDist(x, z);
  if (d > 2.0) {
    out.copy(col.sandWet).lerp(col.seabed, smoothstep(2, 9, d));
  } else if (d > -1.7 + n * 1.6) {
    out.copy(col.sand).lerp(col.sandWet, smoothstep(0.3, 1.8, d));
  } else if (pd < L.pond.r * 0.97) {
    out.copy(col.sand).lerp(col.mud, smoothstep(L.pond.r * 0.95, L.pond.r * 0.55, pd));
  } else {
    out.copy(col.grassA).lerp(col.grassB, smoothstep(0.35, 0.65, n));
    out.lerp(col.grassC, smoothstep(0.55, 0.8, vnoise(x * 0.21 + 40, z * 0.21 - 17)) * 0.6);
    out.lerp(col.hill, clamp(hills(x, z) / 3.4) * 0.55);
    // sandy fringe just above the beach
    const fringe = smoothstep(-3.6, -1.6, d - n * 1.6) * 0.35;
    out.lerp(col.sand, fringe); grass = 1 - fringe;
    const p = pathDist(x, z) + (n - 0.5) * 0.7;
    if (p < 0.95) { out.lerp(fine > 0.5 ? col.dirt : col.dirtB, p < 0.6 ? 1 : 0.55); grass *= p < 0.6 ? 0 : 0.45; }
  }
  out.multiplyScalar(0.95 + fine * 0.1);
  return grass;
}

export function buildTerrain() {
  const X0 = -60, X1 = 60, Z0 = -52, Z1 = 52;
  const pos = [], colr = [];
  const meshH = (x, z) => {
    let h = terrainHeight(x, z);
    // tiny facets on the grass so flat ground still catches the light
    if (!inField(x, z, 1.6) && islandSDF(x, z) < -1) h += (hash2(x * 7 + 3, z * 13 - 5) - 0.5) * 0.09;
    return h;
  };
  for (let z0 = Z0; z0 < Z1; z0++) {
    for (let x0 = X0; x0 < X1; x0++) {
      const x1 = x0 + 1, z1 = z0 + 1;
      const tris = ((x0 + z0) & 1)
        ? [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]]
        : [[x0, z0], [x0, z1], [x1, z0], [x1, z0], [x0, z1], [x1, z1]];
      for (let t = 0; t < 2; t++) {
        const a = tris[t * 3], b = tris[t * 3 + 1], c = tris[t * 3 + 2];
        const grass = terrainColor((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, _t);
        for (const p of [a, b, c]) { pos.push(p[0], meshH(p[0], p[1]), p[1]); colr.push(_t.r, _t.g, _t.b, 1 - grass); }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 4));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, M.ground);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  return mesh;
}

// ── Ocean ────────────────────────────────────────────────────────────────────
export function buildOcean() {
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uTime: { value: 0 },
    uShallow: { value: C(0x62d8d2) }, uDeep: { value: C(0x1f7fd0) }, uFoam: { value: C(0xffffff) },
    uTint: { value: C(0xffffff) }, uSparkle: { value: 1 },
  }]);
  const mat = new THREE.ShaderMaterial({
    uniforms, fog: true, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uSparkle;
      uniform vec3 uShallow, uDeep, uFoam, uTint;
      varying vec3 vWorld;
      #include <common>
      #include <fog_pars_fragment>
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      float wob(vec2 p) { return sin(p.x * 0.19 + 1.3) * 1.3 + sin(p.y * 0.23 + 0.4) * 1.5 + sin((p.x + p.y) * 0.11 + 2.0); }
      float sdf(vec2 p) {
        vec2 q = abs(p) - (vec2(${ISLAND.hx.toFixed(1)}, ${ISLAND.hz.toFixed(1)}) - ${ISLAND.r.toFixed(1)});
        return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - ${ISLAND.r.toFixed(1)} + wob(p);
      }
      void main() {
        vec2 p = vWorld.xz;
        float d = sdf(p) - ${ISLAND.shore.toFixed(2)};
        float n = noise(p * 0.12 + vec2(uTime * 0.03, uTime * 0.02));
        vec3 colr = mix(uShallow, uDeep, smoothstep(0.0, 24.0, d + n * 6.0));
        // big drifting patches so the open sea is not one flat colour
        float drift = noise(p * 0.05 + vec2(-uTime * 0.02, uTime * 0.012));
        colr *= 0.93 + 0.14 * drift;
        // foam bands rolling towards the beach
        float band = sin((d + uTime * 0.75) * 1.15 + n * 5.0);
        float foam = smoothstep(0.86, 0.98, band) * smoothstep(10.0, 1.2, d) * 0.8;
        // the lapping edge
        float lap = 0.5 + 0.28 * sin(uTime * 1.1 + p.x * 0.35 + p.y * 0.27);
        foam = max(foam, 1.0 - smoothstep(lap * 0.55, lap, d));
        // sun glitter
        float sp = noise(p * 0.8 + vec2(uTime * 0.22, -uTime * 0.16)) * noise(p * 1.6 - vec2(uTime * 0.2, uTime * 0.27));
        foam += smoothstep(0.5, 0.56, sp) * 0.3 * uSparkle;
        foam = clamp(foam, 0.0, 1.0);
        colr = mix(colr, uFoam, foam) * uTint;
        float alpha = max(mix(0.6, 0.97, smoothstep(0.0, 7.0, d)), foam);
        gl_FragColor = vec4(colr, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400, 1, 1).rotateX(-Math.PI / 2), mat);
  mesh.position.y = ISLAND.water;
  mesh.renderOrder = 1;
  mesh.name = 'ocean';
  return mesh;
}
