// Meadowlark Farm — entry point: boots every system and runs the frame loop.

import * as THREE from 'three';
import { G } from './utils.js';
import * as config from './config.js';
const { TITLE } = config;
import { Sky } from './sky.js';
import { World } from './world.js';
import { windUniforms, skyUniforms } from './materials.js';
import { Farm } from './farm.js';
import { Animals } from './animals.js';
import { Fishing } from './fishing.js';
import { Visitors } from './visitors.js';
import { Ambient } from './ambient.js';
import { Decor } from './decor.js';
import { Beach } from './beach.js';
import { Farmhand } from './farmhand.js';
import { Derby } from './derby.js';
import { Minimap } from './minimap.js';
import { Transit } from './transit.js';
import { Community } from './community.js';
import { Woodcut } from './woodcut.js';
import * as communityRules from './community-rules.js';
import { Guide } from './guide.js';
import { Photo } from './photo.js';
import { Player } from './player.js';
import { FX } from './fx.js';
import { AudioSys } from './audio.js';
import { CamRig } from './camera.js';
import { Controls } from './controls.js';
import { Game } from './game.js';
import { UI } from './ui.js';
import { renderIcons } from './icons.js';
import { t, initLang, onLang } from './i18n.js';
import { prefs, setPref, reduceMotion } from './prefs.js';
import { QUESTS } from './quests.js';

async function boot() {
  const canvas = document.getElementById('game'), root = document.getElementById('ui');
  initLang();
  // "Reset settings" clears the saved preferences, then reloads
  try { if (window.__resetPrefs) { localStorage.removeItem('meadowlark-prefs'); } } catch (e) { /* ignore */ }
  // the UI font is embedded; make sure it is ready before any canvas text is drawn
  try { await Promise.race([document.fonts.load('700 40px Fredoka'), new Promise((r) => setTimeout(r, 1500))]); } catch (e) { /* ignore */ }

  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
  catch (e) {
    root.innerHTML = `<div style="position:absolute;inset:0;display:grid;place-items:center;text-align:center;padding:2em;font-size:1.3em;pointer-events:auto"><div><b style="font-size:1.6em">${TITLE}</b><br><br>${t('webgl.missing')}</div></div>`;
    return;
  }
  const quality = { level: 3, locked: !!window.__LOCKQ, acc: 0, n: 0, warmup: 120 };
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
  document.documentElement.style.setProperty('--ui', prefs.uiScale);
  // if the browser takes the graphics context away (sleeping tab, driver hiccup), say so instead of freezing
  const app = document.getElementById('app'), lost = document.createElement('div'), fpsEl = document.createElement('div');
  lost.id = 'glost'; lost.className = 'hidden'; fpsEl.id = 'fps'; app.append(lost, fpsEl);
  canvas.addEventListener('webglcontextlost', () => {
    if (G.game) G.game.save();
    lost.innerHTML = `<div><p>${t('gl.lost')}</p><button class="btn big" onclick="location.reload()">${t('gl.reload')}</button></div>`; lost.className = '';
  });
  canvas.addEventListener('webglcontextrestored', () => { lost.className = 'hidden'; });
  const scene = new THREE.Scene();
  G.reduceMotion = reduceMotion;
  const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.5, 2000);
  G.renderer = renderer; G.scene = scene; G.camera = camera;

  G.audio = new AudioSys();
  renderIcons();
  G.sky = new Sky(scene);
  G.world = new World(scene);
  G.farm = new Farm(scene);
  G.animals = new Animals(scene);
  G.fishing = new Fishing(scene);
  G.visitors = new Visitors(scene);
  G.decor = new Decor(scene);
  G.beach = new Beach(scene);
  G.transit = new Transit(scene);
  G.community = new Community(scene); G.communityRules = communityRules;
  G.woodcut = new Woodcut(scene);
  G.hand = new Farmhand(scene);
  G.derby = new Derby(scene, document.getElementById('app'));
  G.world.buildNav();
  G.player = new Player(scene);
  G.fx = new FX(scene);
  G.ambient = new Ambient(scene);
  G.cam = new CamRig(camera);
  G.game = new Game();
  G.ui = new UI(root);
  G.controls = new Controls(canvas, scene);
  G.guide = new Guide(scene, document.getElementById('app'));
  G.photo = new Photo(document.getElementById('app'), canvas, () => renderer.render(scene, camera));
  G.minimap = new Minimap(document.getElementById('app'));

  const game = G.game, ui = G.ui;
  G.mode = 'title';
  game.begin(game.load() || game.fresh());
  ui.showTitle(game.hasSave());

  // A first look at something new: glide the camera to a spot, and back to the farmer afterwards.
  const TOURS = {
    square: { at: () => G.community.board, dist: 12, pitch: 0.42, y: 1.2, secs: 6.5 },
  };
  let tourUntil = 0, tourReturn = false;
  const tour = (id) => {
    const t0 = TOURS[id]; if (!t0) return false;
    const p = t0.at(), cam = G.cam;
    cam.saveView = { dist: cam.tDist, pitch: cam.tPitch, yaw: cam.tYaw };
    cam.focus = { x: p.x, y: p.y + t0.y, z: p.z }; cam.tDist = t0.dist; cam.tPitch = t0.pitch;
    tourUntil = performance.now() + t0.secs * 1000; tourReturn = true;
    return true;
  };
  G.ui.onTour = tour;
  const startPlay = () => {
    ui.hideTitle(); G.mode = 'play'; G.cam.enterPlay(); G.audio.play('whoosh'); ui.dirty = true;
    // a brand-new farm starts with naming it and dressing the farmer; the welcome follows
    if (!G.state.help) setTimeout(() => { if (G.mode === 'play' && !ui.modal && !G.state.help) ui.openLook(true); }, 1300);
    else ui.banner(t('hud.day', { n: G.state.day }), t('banner.welcome', { farm: game.farmName() }));
  };
  ui.onTitle = (act, id) => {
    G.audio.init();
    if (act === 'how') { G.audio.play('click'); ui.openHelp(); return; }
    if (act === 'slot') { G.audio.play('click'); game.selectSlot(+id); ui.showTitle(game.hasSave()); return; }
    if (act === 'new') { game.wipe(); game.begin(game.fresh()); }
    startPlay();
  };

  // switching language repaints the 3D signs and rebuilds the HUD in place
  onLang(() => { G.world.relabel(); G.farm.refreshPlots(); ui.relang(); });

  const resize = () => {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h); camera.aspect = w / h; if (G.mode !== 'photo') camera.fov = w < h ? 58 : 45; camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', resize); resize();
  document.addEventListener('visibilitychange', () => { if (document.hidden) game.save(); });
  window.addEventListener('pagehide', () => game.save());

  /** Advance the whole game by dt seconds. */
  const step = (dt) => {
    if (tourReturn && performance.now() > tourUntil) {          // hand the camera back to the player
      tourReturn = false; const c = G.cam, sv = c.saveView;
      c.focus = null; if (sv) { c.tDist = sv.dist; c.tPitch = sv.pitch; c.tYaw = sv.yaw; }
    }
    G.t += dt; const t = G.t, mode = G.mode;
    let mv = null;
    if (mode === 'play') mv = G.controls.update(dt, t);
    if (mode === 'play' || mode === 'market' || mode === 'fish') { game.update(dt); G.farm.update(dt, t); G.animals.update(dt, t); G.visitors.update(dt, t); G.beach.update(dt); G.hand.update(dt, t); G.derby.update(dt, t); G.transit.update(dt, t); G.community.update(dt, t); }
    if (mode === 'photo') G.photo.update(dt, G.controls.keys);
    if (mode !== 'menu') G.player.update(dt, mv, t);
    const rain = Math.max(G.rainF || 0, (G.snowF || 0) * 0.6);
    windUniforms.uTime.value = t; windUniforms.uWind.value = 1 + rain * 1.3; G.ocean.material.uniforms.uTime.value = t;
    // cloud shadows fade out at night and in heavy rain (an overcast sky casts no patches)
    skyUniforms.uCloud.value = (G.reduceMotion ? 0 : 0.3) * G.sky.day * (1 - rain * 0.9);
    G.cam.update(dt, mode);
    G.sky.update(mode === 'photo' ? G.photo.time : G.state.time, rain, dt, G.cam.target, camera);
    G.fishing.update(dt, t); G.guide.update(dt, t); G.minimap.update(dt);
    G.world.update(dt, t); G.fx.update(dt, t); G.ambient.update(dt, t); ui.update(dt);
  };

  // rendering quality: 3 = full, 2 = no hi-dpi, 1 = smaller shadow map, 0 = no shadows
  const applyQuality = (level) => {
    quality.level = level;
    renderer.setPixelRatio(level >= 3 ? Math.min(window.devicePixelRatio || 1, 2) : 1);
    const size = level >= 2 ? 2048 : 1024, sh = G.sky.sun.shadow;
    if (sh.mapSize.x !== size) { sh.mapSize.set(size, size); if (sh.map) { sh.map.dispose(); sh.map = null; } }
    const shadows = level >= 1;
    if (renderer.shadowMap.enabled !== shadows) { renderer.shadowMap.enabled = shadows; scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); }
    renderer.setSize(innerWidth, innerHeight);
  };
  /** mode: 'auto' (adapts to the frame rate) | 'high' | 'medium' | 'low' */
  G.setQuality = (mode, remember = true) => {
    if (remember) setPref('quality', mode);
    quality.locked = mode !== 'auto' || !!window.__LOCKQ; quality.acc = 0; quality.n = 0; quality.warmup = 60;
    applyQuality(mode === 'low' ? 0 : mode === 'medium' ? 2 : 3);
  };
  if (prefs.quality !== 'auto') G.setQuality(prefs.quality, false);
  // in auto mode, drop rendering quality on slow machines instead of dropping frames
  const govern = (raw) => {
    if (quality.locked || document.hidden || raw > 0.5) return;
    if (quality.warmup > 0) { quality.warmup--; return; }   // ignore shader-compile hitches right after start-up
    quality.acc += raw; quality.n++;
    if (quality.n < 80) return;
    const avg = quality.acc / quality.n; quality.acc = 0; quality.n = 0;
    if (avg < 0.034 || quality.level === 0) return;
    applyQuality(quality.level - 1);
  };

  let fpsAcc = 0, fpsN = 0;
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const raw = clock.getDelta();
    // one bad frame must not freeze the farm: three.js stops asking for frames when the callback throws
    try { step(Math.min(raw, 0.05)); renderer.render(scene, camera); }
    catch (e) {
      window.__errors = (window.__errors || 0) + 1;
      if (window.__errors <= 3) console.error(e);
      if (window.__errors === 1) { try { game.save(); ui.toast(t('err.frame'), 'bad', 9); } catch (e2) { /* nothing more to do */ } }
    }
    govern(raw);
    if (prefs.fps) { fpsAcc += raw; fpsN++; if (fpsAcc >= 0.5) { fpsEl.textContent = `${Math.round(fpsN / fpsAcc)} fps`; fpsAcc = 0; fpsN = 0; } } else if (fpsEl.textContent) fpsEl.textContent = '';
    window.__frames = (window.__frames || 0) + 1;
  });
  window.__farm = { G, step, startPlay, quality, config, quests: QUESTS };   // handy for debugging and automated tests
  window.__ready = true;
}
boot();
