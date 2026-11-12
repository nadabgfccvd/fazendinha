// Renders every item / animal model to a small transparent PNG once at start-up,
// so the HUD and the market use the game's own 3D art as icons.

import * as THREE from 'three';
import { itemGeometry, ICON_IDS, FISH_MODEL_IDS, makeChicken, makeCow, makeSheep, makeDog, makeHumanoid } from './models.js';
import { farmhandLook } from './farmhand.js';
import { woodcutLook } from './woodcut.js';
import { bakeObject } from './geo.js';
import { decorGeometry } from './decor.js';
import { DECOR_IDS } from './config.js';
import { G } from './utils.js';

export function renderIcons() {
  const S = 112;
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = S;
  let r;
  try { r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true }); } catch (e) { return; }
  r.setPixelRatio(1); r.setSize(S, S, false); r.setClearColor(0x000000, 0);
  r.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc9bfa6, 2.3));
  const sun = new THREE.DirectionalLight(0xffffff, 2.3); sun.position.set(-2, 5, 4); scene.add(sun);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  scene.add(mesh);
  const shoot = (id, geo, yaw = -0.55, pitch = 0.42, zoom = 1) => {
    mesh.geometry = geo; geo.computeBoundingSphere();
    const c = geo.boundingSphere.center, rad = geo.boundingSphere.radius * 0.98 * zoom;
    cam.left = -rad; cam.right = rad; cam.top = rad; cam.bottom = -rad; cam.updateProjectionMatrix();
    cam.position.set(c.x + Math.sin(yaw) * Math.cos(pitch) * 20, c.y + Math.sin(pitch) * 20, c.z + Math.cos(yaw) * Math.cos(pitch) * 20);
    cam.lookAt(c);
    r.render(scene, cam);
    const out = document.createElement('canvas'); out.width = out.height = S;
    out.getContext('2d').drawImage(canvas, 0, 0);
    G.iconCanvas[id] = out; G.icons[id] = out.toDataURL('image/png');
  };
  for (const id of ICON_IDS) {
    if (FISH_MODEL_IDS.includes(id)) shoot(id, itemGeometry(id), 0.32, 0.2);   // fish look best from the side
    else shoot(id, itemGeometry(id), id === 'sunflower' ? 0.25 : -0.55, id === 'sunflower' ? 0.1 : 0.42);
  }
  for (const id of DECOR_IDS) shoot('decor_' + id, decorGeometry(id).solid, 0.6, 0.35);
  shoot('hand', bakeObject(makeHumanoid(farmhandLook).root), 0.5, 0.2);
  shoot('woodcut', bakeObject(makeHumanoid(woodcutLook).root), 0.5, 0.2);
  shoot('chicken', bakeObject(makeChicken(0).root), 0.7, 0.3);
  shoot('cow', bakeObject(makeCow(0).root), 0.75, 0.3);
  shoot('sheep', bakeObject(makeSheep(0).root), 0.75, 0.3);
  shoot('dog', bakeObject(makeDog().root), 0.7, 0.3);
  r.dispose();
  try { r.forceContextLoss(); } catch (e) { /* ignore */ }
}
