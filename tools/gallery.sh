#!/usr/bin/env bash
# Regenerates the screenshots used in the README (docs/img/*.jpg) from the built game.
#   npm run build && bash tools/gallery.sh
set -e
cd "$(dirname "$0")/.."
export SHOT_DIR=docs/img SHOT_WAIT=900
MID='@tools/snippets/mid.js; G.state.help = true; if (G.ui.modal) G.ui.closeModal();'
QUIET='await new Promise((r) => setTimeout(r, 3600));'   # let the "welcome back" banner fade
# photo mode with the panel hidden: season, weather, hour, lens, then camera yaw / pitch / distance / target
PHOTO='const shoot = (season, weather, hour, fov, yaw, pitch, dist, x, y, z) => { if (!G.photo.on) G.photo.enter(); G.photo.el.classList.add("hidden"); Object.assign(G.photo.o, { season, weather, hour, fov }); G.photo.apply(); G.cam.tYaw = yaw; G.cam.tPitch = pitch; G.cam.tDist = dist; G.cam.target.set(x, y, z); for (let i = 0; i < 150; i++) F.step(1 / 30); };'

node tools/shot.mjs "=> title.jpg" 1280 720
node tools/shot.mjs "$MID G.game.setFarm('Sunny Acres'); G.state.time = 10 / 24; for (let i = 0; i < 40; i++) F.step(1 / 30); $QUIET => farm.jpg ||| G.ui.openShop('kitchen'); => kitchen.jpg ||| G.ui.closeModal(); G.state.rod = true; Object.assign(G.state.stats, { harvest: 210, 'harvest:wheat': 80, 'harvest:carrot': 60, 'harvest:tomato': 40, 'harvest:corn': 30, apple: 21, 'collect:egg': 34, 'collect:milk': 9, make: 14, 'make:flour': 8, 'make:bread': 4, 'make:cheese': 2, fish: 12, order: 6, pet: 9, earned: 8200 }); G.state.fish = { sardine: { n: 7, max: 21 }, seabass: { n: 3, max: 64 }, squid: { n: 1, max: 31 }, lambari: { n: 2, max: 11 }, tilapia: { n: 4, max: 36 } }; G.game.checkAchievements(); G.ui.openBook('fish'); => almanac.jpg ||| G.ui.openBook('ach'); => achievements.jpg ||| G.ui.closeModal(); G.state.time = 15 / 24; G.fishing.begin('sea'); let n = 0; while (G.fishing.state !== 'reel' && n++ < 3000) { if (G.fishing.state === 'bite') G.fishing.press(true); F.step(1 / 30); } for (let i = 0; i < 25; i++) { G.fishing.press(G.fishing.fx > G.fishing.zone.x); F.step(1 / 30); } G.fishing.press(true); => -" 1280 720
SHOT_WAIT=250 node tools/shot.mjs "$MID G.state.rod = true; G.state.time = 15 / 24; G.fishing.begin('sea'); let n = 0; while (G.fishing.state !== 'reel' && n++ < 3000) { if (G.fishing.state === 'bite') G.fishing.press(true); F.step(1 / 30); } for (let i = 0; i < 25; i++) { G.fishing.press(G.fishing.fx > G.fishing.zone.x); F.step(1 / 30); } G.fishing.press(true); => fishing.jpg" 1280 720
node tools/shot.mjs "$MID $PHOTO shoot('spring', 'clear', 9.5, 40, 0.5, 0.42, 34, -8, 1.5, -6); => spring.jpg ||| $PHOTO shoot('autumn', 'clear', 18.3, 34, 0.75, 0.3, 42, 2, 1.5, -2); => autumn.jpg ||| $PHOTO shoot('winter', 'snow', 11, 42, -0.5, 0.52, 40, 2, 1, 0); => winter.jpg ||| $PHOTO shoot('summer', 'clear', 21.6, 40, 0.35, 0.42, 27, -6, 1, -7); => night.jpg ||| $PHOTO shoot('summer', 'rain', 15, 42, 0.2, 0.5, 30, 0, 1, 0); => rain.jpg" 1280 720
# a fair day: aim the camera past the hot-air balloon at the island
SHOT_WAIT=300 node tools/shot.mjs "$MID G.state.day = 5; G.state.time = 11 / 24; G.ui.dirty = true; G.photo.enter(); G.photo.el.classList.add('hidden'); for (let i = 0; i < 10; i++) F.step(1 / 30); const p = G.ambient.balloon.position; G.cam.tYaw = Math.atan2(p.x, p.z) + 0.25; G.cam.tPitch = 0.08; G.cam.tDist = 46; G.cam.target.set(p.x * 0.55, 14, p.z * 0.55); for (let i = 0; i < 90; i++) F.step(1 / 30); => island.jpg" 1280 720
# the lighthouse at night, with its beam held at a flattering angle
SHOT_WAIT=300 node tools/shot.mjs "$MID G.state.lighthouse = true; G.world.showLighthouse(true); G.photo.enter(); G.photo.el.classList.add('hidden'); G.photo.o.hour = 21.8; G.photo.apply(); G.cam.tYaw = -0.75; G.cam.tPitch = 0.16; G.cam.tDist = 52; G.cam.target.set(24, 5, 20); for (let i = 0; i < 120; i++) F.step(1 / 30); const u = G.world.update.bind(G.world); G.world.update = (dt, t) => { u(dt, t); G.world.beam.rotation.y = 0.5; }; => lighthouse.jpg" 1280 720
node tools/shot.mjs "F.startPlay(); for (let i = 0; i < 50; i++) F.step(1 / 30); G.game.setFarm('Sunny Acres'); G.game.setLook('hair', 2); G.game.setLook('style', 2); G.game.setLook('shirt', 1); G.game.setLook('hat', 2); G.game.setLook('skin', 2); G.ui.openLook(true); for (let i = 0; i < 60; i++) F.step(1 / 30); => look.jpg" 1280 720
SHOT_LANG=pt-BR node tools/shot.mjs "$MID G.state.coins = 900; G.ui.openMarket('seeds'); => mercado.jpg" 1280 720
ls -la docs/img
