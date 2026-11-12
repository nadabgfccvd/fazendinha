// HUD, hotbar, market, menus, title screen and all the little pop-ups.

import * as THREE from 'three';
import { TITLE, VERSION, SAVE_SLOTS, CROPS, CROP_IDS, PRODUCTS, ITEM_IDS, itemInfo, ANIMALS, CAN_TIERS, SPRINKLER, BOOTS, STATUE, LEVEL_XP, MAX_LEVEL, RECIPES, SLOT_UPGRADES, ROD, GOOD_IDS, FISH, FISH_IDS, LOOKS, FARM_NAME_MAX, FRAMES, LIGHTHOUSE, DECOR, DECOR_IDS, DECOR_MAX, FIND_IDS, HAND, TRANSIT, COMMUNITY, WOODCUT } from './config.js';
import { QUESTS } from './quests.js';
import { G, clamp } from './utils.js';
import { prefs, setPref } from './prefs.js';
import { growthRate, dayOfSeason, yearOf } from './seasons.js';
import { ACHIEVEMENTS } from './achievements.js';
import { SEASON_DAYS } from './config.js';
import { t, fmtNum, fmtSecs, itemName, seedsName, animalName, signature, lang, setLang, LANGS, LANG_IDS } from './i18n.js';

const $ = (sel, el = document) => el.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const svg = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
const ICON = {
  sound: svg('<path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/>'),
  mute: svg('<path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M17 9.5l4.5 5M21.5 9.5l-4.5 5"/>'),
  menu: svg('<path d="M4 6.5h16M4 12h16M4 17.5h16"/>'),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  drop: '<svg viewBox="0 0 24 24"><path d="M12 2.5c3.6 4.6 6.5 8 6.5 11.7a6.5 6.5 0 01-13 0C5.5 10.5 8.4 7.1 12 2.5z" fill="#4ab3f4" stroke="#2587cf" stroke-width="1.6"/><path d="M9 14.5a3 3 0 002.4 3" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor"/><path d="M8 10.5V8a4 4 0 018 0v2.5" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>',
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 'stroke-width="3.2"'),
  gear: svg('<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.9 1.9M16.6 16.6l1.9 1.9M5.5 18.5l1.9-1.9M16.6 7.4l1.9-1.9"/>'),
  sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" fill="#ffc93c"/><g stroke="#ffc93c" stroke-width="2.2" stroke-linecap="round"><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3L7 7M17 17l1.7 1.7M5.3 18.7L7 17M17 7l1.7-1.7"/></g></svg>',
  moon: '<svg viewBox="0 0 24 24"><path d="M19.5 14.6A8 8 0 019.4 4.5a8 8 0 1010.1 10.1z" fill="#b9c8ff"/></svg>',
  rain: '<svg viewBox="0 0 24 24"><path d="M7 15.5a4.2 4.2 0 01.6-8.4 5.4 5.4 0 0110.3 1.4 3.6 3.6 0 01-.6 7z" fill="#9db7cf"/><g stroke="#4ab3f4" stroke-width="2.2" stroke-linecap="round"><path d="M8.5 18.5l-1 2.5M12.5 18.5l-1 2.5M16.5 18.5l-1 2.5"/></g></svg>',
};
ICON.snow = '<svg viewBox="0 0 24 24"><path d="M7 14.5a4.2 4.2 0 01.6-8.4 5.4 5.4 0 0110.3 1.4 3.6 3.6 0 01-.6 7z" fill="#b9c7d6"/><g fill="#fff" stroke="#8fb4d8" stroke-width=".8"><circle cx="8.5" cy="19" r="1.5"/><circle cx="13" cy="20.5" r="1.5"/><circle cx="17" cy="18.5" r="1.5"/></g></svg>';
ICON.storm = '<svg viewBox="0 0 24 24"><path d="M7 14.5a4.2 4.2 0 01.6-8.4 5.4 5.4 0 0110.3 1.4 3.6 3.6 0 01-.6 7z" fill="#7d8ea3"/><path d="M12.5 12.5l-3.2 5h2.6l-1.2 4.2 4.4-6h-2.7l1.6-3.2z" fill="#ffd23f" stroke="#d99a0b" stroke-width=".7" stroke-linejoin="round"/></svg>';
const SEASON_ICON = {
  spring: '<svg viewBox="0 0 24 24"><g fill="#ff9ec4"><circle cx="12" cy="6.4" r="3.6"/><circle cx="17.3" cy="10.3" r="3.6"/><circle cx="15.3" cy="16.5" r="3.6"/><circle cx="8.7" cy="16.5" r="3.6"/><circle cx="6.7" cy="10.3" r="3.6"/></g><circle cx="12" cy="12" r="2.9" fill="#ffd23f"/></svg>',
  summer: ICON.sun,
  autumn: '<svg viewBox="0 0 24 24"><path d="M12 2.8c4.9 2.3 7.9 6.2 7.3 10.9-.5 3.7-3.3 6-7.3 7-4-1-6.8-3.3-7.3-7C4.1 9 7.1 5.1 12 2.800z" fill="#ee8a2c"/><path d="M12 6.5v15M12 11l-3-2.6M12 14.5l3.4-3M12 17.5l-3-2.4" fill="none" stroke="#b5561a" stroke-width="1.4" stroke-linecap="round"/></svg>',
  winter: '<svg viewBox="0 0 24 24"><g fill="none" stroke="#5aa9e6" stroke-width="2" stroke-linecap="round"><path d="M12 2.8v18.4M4 7.4l16 9.2M20 7.4L4 16.600M12 6.200l-2.300-1.900M12 6.200l2.300-1.900M12 17.800l-2.300 1.900M12 17.800l2.300 1.900"/></g></svg>',
};
ICON.save = svg('<path d="M5 4h11l3 3v13H5z"/><path d="M8.5 4v5h6V4M8 15h8"/>');
ICON.book = svg('<path d="M4.5 5.200c2.600-1 5-1 7.500.300 2.500-1.300 4.900-1.300 7.500-.300v13.300c-2.600-1-5-1-7.500.300-2.500-1.300-4.900-1.300-7.500-.300z" fill="none"/><path d="M12 5.500v13.300"/>');
ICON.trophy = '<svg viewBox="0 0 24 24"><path d="M7 3.500h10v5.200a5 5 0 01-10 0z" fill="currentColor"/><path d="M7 5H4.200c0 3 1.200 4.600 3.300 5M17 5h2.800c0 3-1.200 4.600-3.300 5" fill="none" stroke="currentColor" stroke-width="1.800"/><path d="M12 13.500v3.300M8.200 20.500h7.600M9.500 17h5v3.500h-5z" fill="currentColor" stroke="currentColor" stroke-width="1.200" stroke-linejoin="round"/></svg>';
ICON.star = '<svg viewBox="0 0 24 24"><path d="M12 2.800l2.700 5.700 6.200.800-4.500 4.300 1.100 6.200L12 16.800 6.500 19.800l1.100-6.200L3.100 9.300l6.200-.800z" fill="#ffc93c" stroke="#c98a0c" stroke-width="1.300" stroke-linejoin="round"/></svg>';
ICON.basket = '<svg viewBox="0 0 24 24"><path d="M3 9h18l-2 10H5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M8 9C7 5 9 3 12 3s5 2 4 6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 13v3M12 13v3M16 13v3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
ICON.fish = '<svg viewBox="0 0 32 20"><path d="M2 10c5-7 14-9 21-3l6-5v16l-6-5c-7 6-16 4-21-3z" fill="#ff9a3c" stroke="#b5561a" stroke-width="1.6" stroke-linejoin="round" transform="matrix(-1 0 0 1 32 0)"/><circle cx="24.500" cy="8" r="1.7" fill="#3b2412"/></svg>';
const coin = (n) => `<span class="c"><i class="coin"></i>${fmtNum(n)}</span>`;
const SLOTS = [...CROP_IDS, 'sprinkler', 'shovel'];
const _v = new THREE.Vector3();

export class UI {
  constructor(root) {
    this.root = root; this.dirty = true; this.floats = []; this.tab = 'sell'; this.modal = null; this.hotKey = ''; this.clockT = 0; this.hudOff = false; this.flying = 0;
    this.build();
  }
  img(id, cls = '') { return `<img class="${cls}" src="${G.icons[id] || ''}" alt="" draggable="false">`; }

  build() {
    const slots = SLOTS.map((id, i) => `<button class="slot" data-sel="${id}" title="${esc(CROPS[id] ? seedsName(id) : id === 'shovel' ? t('hud.shovel') : t('up.sprinkler'))}">${this.img(id)}<span class="cnt"></span><span class="key">${(i + 1) % 10}</span><span class="lock">${ICON.lock}<small></small></span></button>`).join('');
    const chips = ITEM_IDS.map((id) => `<div class="chip" data-item="${id}" title="${esc(itemName(id))}">${this.img(id)}<b></b></div>`).join('');
    this.root.innerHTML = `
      <div id="hud">
        <div id="tl">
          <div class="pill" id="p-coins"><i class="coin big"></i><b id="coins">0</b></div>
          <div class="pill" id="p-level"><span class="lv" id="lv">1</span><div class="xp"><i id="xpbar"></i></div><small id="xptxt"></small></div>
          <div id="quest"><div class="q-h"><span id="q-idx"></span><span id="q-rew"></span></div><div class="q-t" id="q-text"></div><div class="q-bar"><i id="q-fill"></i></div><div class="q-tip" id="q-tip"></div></div>
        </div>
        <div id="tc">
          <div class="pill" id="clock"><span id="wx"></span><b id="day"></b><span id="time"></span><span id="season"></span></div>
          <div id="status"></div>
          <div id="bulk" class="hidden"><button data-bulk="harvest">${ICON.basket}${t('bulk.harvest')}<kbd>G</kbd></button><button data-bulk="water">${ICON.drop}${t('bulk.water')}<kbd>V</kbd></button></div>
          <div id="banner"><b></b><span></span></div>
          <div id="toasts"></div>
        </div>
        <div id="tr">
          <button class="rbtn" id="b-book" title="${esc(t('book.open'))}">${ICON.book}</button>
          <button class="rbtn" id="b-sound" title="${esc(t('hud.sound'))}"></button>
          <button class="rbtn" id="b-help" title="${esc(t('hud.help'))}"><b>?</b></button>
          <button class="rbtn" id="b-menu" title="${esc(t('hud.menu'))}">${ICON.menu}</button>
        </div>
        <div id="bag"><div class="bag-h">${t('hud.backpack')} <span id="bag-v"></span></div><div id="chips">${chips}</div><div id="bag-empty">${t('hud.bagEmpty')}</div></div>
        <div id="bottom">
          <div id="fish" class="hidden">
            <div class="f-msg" id="f-msg"></div>
            <div class="f-reel" id="f-reel"><div class="f-track"><i class="f-zone" id="f-zone"></i><span class="f-fish" id="f-fish">${ICON.fish}</span></div><div class="f-prog"><i id="f-prog"></i></div></div>
            <button class="btn sm alt" id="f-stop">${t('fish.stop')} <kbd>Esc</kbd></button>
          </div>
          <div id="place" class="hidden"><div class="f-msg" id="pl-msg"></div><div class="pl-btns"><button class="btn sm alt" data-pl="turn">${t('decor.turn')} <kbd>R</kbd></button><button class="btn sm" data-pl="done">${t('decor.done')} <kbd>Esc</kbd></button></div></div>
          <div id="prompt"></div>
          <div id="bar">
            <div id="water" title="${esc(t('hud.water'))}">${ICON.drop}<div class="wbar"><i id="wfill"></i></div><small id="wtxt"></small></div>
            <div id="slots">${slots}</div>
          </div>
        </div>
      </div>
      <div id="tip"></div>
      <div id="floats"></div>
      <div id="modal" class="hidden"></div>
      <div id="title" class="hidden"></div>
      <div id="fade"></div>`;
    this.el = {};
    for (const id of ['hud', 'coins', 'lv', 'xpbar', 'xptxt', 'q-idx', 'q-rew', 'q-text', 'q-fill', 'q-tip', 'quest', 'wx', 'day', 'time', 'season', 'clock', 'status', 'bulk', 'toasts', 'b-sound', 'bag', 'bag-v', 'chips', 'bag-empty', 'prompt', 'wfill', 'wtxt', 'water', 'slots', 'tip', 'floats', 'banner', 'modal', 'title', 'fade', 'p-coins', 'fish', 'f-msg', 'f-reel', 'f-zone', 'f-fish', 'f-prog', 'place', 'pl-msg']) this.el[id] = document.getElementById(id);
    this.slotEls = [...this.el.slots.children]; this.chipEls = {}; for (const c of this.el.chips.children) this.chipEls[c.dataset.item] = c;

    this.el.slots.addEventListener('click', (e) => {
      const b = e.target.closest('.slot'); if (!b || G.mode !== 'play') return;
      const id = b.dataset.sel, s = G.state;
      if (CROPS[id] && s.level < CROPS[id].level) { this.toast(t('hud.unlockAt', { name: seedsName(id), n: CROPS[id].level }), 'info', 2); return; }
      if (id === 'sprinkler' && s.level < SPRINKLER.level) { this.toast(t('hud.unlockAt', { name: t('unlock.sprinkler'), n: SPRINKLER.level }), 'info', 2); return; }
      G.game.select(id);
    });
    $('.bag-h', this.el.bag).addEventListener('click', () => { this.bagMin = !this.el.bag.classList.contains('min'); this.el.bag.classList.toggle('min', this.bagMin); G.audio.play('tab'); });
    if (this.bagMin === undefined) this.bagMin = innerWidth <= 560;
    this.el.bag.classList.toggle('min', this.bagMin);
    this.el.place.addEventListener('click', (e) => { const b = e.target.closest('[data-pl]'); if (!b) return; if (b.dataset.pl === 'turn') G.decor.turn(1); else G.decor.end(); });
    $('#f-stop').addEventListener('click', () => { G.audio.play('click'); G.fishing.end(); });
    this.el.clock.addEventListener('click', () => { G.audio.init(); const w = this.forecastChime(); this.toast(t('wx.say', { wx: t('wx.' + w) }), 'info', 2.5); });
    this.el.bulk.addEventListener('click', (e) => { const b = e.target.closest('[data-bulk]'); if (b) { G.audio.play('click'); G.controls.queueAll(b.dataset.bulk); } });
    $('#b-book').addEventListener('click', () => { G.audio.play('click'); this.openBook(); });
    $('#b-sound').addEventListener('click', () => this.toggleSound());
    $('#b-help').addEventListener('click', () => { G.audio.play('click'); this.openHelp(); });
    $('#b-menu').addEventListener('click', () => { G.audio.play('click'); this.openMenu(); });
    this.el.modal.addEventListener('click', (e) => this.modalClick(e));
    this.el.modal.addEventListener('input', (e) => { const k = e.target.dataset && e.target.dataset.vol; if (k) { G.audio.init(); G.audio.setVolume(k, +e.target.value / 100); } if (e.target.id === 'farm-name') G.game.setFarm(e.target.value); });
    this.el.modal.addEventListener('change', (e) => {
      if (e.target.dataset && e.target.dataset.vol) G.audio.play('coin');
      if (e.target.id === 'farm-name') G.game.setFarm(e.target.value);
      if (e.target.id === 'save-file' && e.target.files && e.target.files[0]) { const fr = new FileReader(); fr.onload = () => this.importSave(String(fr.result)); fr.readAsText(e.target.files[0]); }
    });
    this.el.title.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (!b) return; if (b.dataset.act === 'lang') { G.audio.init(); G.audio.play('click'); setLang(b.dataset.id); } else if (b.dataset.act === 'settings') { G.audio.init(); G.audio.play('click'); this.openSettings(); } else if (this.onTitle) this.onTitle(b.dataset.act, b.dataset.id); });
    this.el.banner.addEventListener('animationend', () => this.el.banner.classList.remove('show'));
    // HUD buttons must never take keyboard focus (Space / Enter belong to the game)
    this.el.hud.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
    this.a11y();
    this.soundIcon();
  }
  /** Apply the accessibility preferences to the HUD and give every titled button a name. */
  a11y() {
    this.root.classList.toggle('contrast', !!prefs.contrast);
    this.root.classList.toggle('cb', !!prefs.colorblind);
    for (const b of this.root.querySelectorAll('button[title]')) b.setAttribute('aria-label', b.title);
    this.el.hud.setAttribute('role', 'region'); this.el.hud.setAttribute('aria-label', t('a11y.hud'));
  }

  /** All the ways to play, in one sheet (F1 or the pause menu). */
  openKeys() {
    if (G.mode !== 'title') G.mode = 'menu';   // pause the farm while reading
    const k = (x) => `<kbd>${x}</kbd>`;
    const rows = [
      [k('W') + k('A') + k('S') + k('D') + ' / ' + k('↑') + k('↓') + k('←') + k('→'), t('keys.move')],
      [k('Space') + ' / ' + k('Enter') + ' / ' + k('F'), t('keys.act')],
      [k('1') + '…' + k('8') + ' · ' + k('9') + ' · ' + k('0') + ' / ' + k('X'), t('keys.tools')],
      [k('G') + ' · ' + k('V'), t('keys.bulk')],
      [t('keys.drag') + ' · ' + t('keys.scroll') + ' · ' + k('Q') + k('E'), t('keys.camera')],
      [k('B') + ' · ' + k('J') + ' · ' + k('N') + ' · ' + k('C'), t('keys.panels')],
      [k('Esc') + ' / ' + k('P') + ' · ' + k('M') + ' · ' + k('H'), t('keys.system')],
      [k('F1'), t('keys.keys')],
      [k('Tab') + ' / ' + k('Enter'), t('keys.sheets')],
      [k('R') + ' · ' + k('Esc'), t('keys.place')],
      [t('keys.touchKey'), t('keys.touch')],
    ];
    this.sheet('keys', t('keys.title'), `<div class="keys">${rows.map(([a, b]) => `<div class="k-row">${a}<span>${b}</span></div>`).join('')}</div><p class="hint">${t('keys.note')}</p><div class="center"><button class="btn big" data-act="close">${t('help.go')}</button></div>`, 'wide');
  }

  // ── HUD refresh ────────────────────────────────────────────────────────────
  refresh(force) {
    if (!G.state) return;
    this.dirty = false;
    const s = G.state, el = this.el;
    el.coins.textContent = fmtNum(s.coins);
    if (this.lastCoins !== undefined && s.coins > this.lastCoins) { el['p-coins'].classList.remove('bump'); void el['p-coins'].offsetWidth; el['p-coins'].classList.add('bump'); }
    this.lastCoins = s.coins;
    el.lv.textContent = s.level;
    const a = LEVEL_XP[s.level], b = LEVEL_XP[Math.min(MAX_LEVEL, s.level + 1)];
    el.xpbar.style.width = (s.level >= MAX_LEVEL ? 100 : clamp((s.xp - a) / (b - a)) * 100) + '%';
    el.xptxt.textContent = s.level >= MAX_LEVEL ? t('hud.maxLevel') : t('hud.xp', { a: s.xp - a, b: b - a });
    // goal
    const q = G.game.quest();
    if (q) {
      el['q-idx'].textContent = t('hud.goalOf', { i: s.qdone.length + 1, n: QUESTS.length });
      el['q-rew'].innerHTML = q.coins ? coin(q.coins) : '';
      el['q-text'].textContent = t('q.' + q.id) + (q.n > 1 ? `  (${Math.min(s.qn, q.n)}/${q.n})` : '');
      el['q-fill'].style.width = clamp(s.qn / q.n) * 100 + '%';
      el['q-tip'].textContent = t('q.' + q.id + '.tip');
    } else {
      el['q-idx'].textContent = t('hud.allGoals'); el['q-rew'].innerHTML = ''; el['q-text'].textContent = t('hud.allGoalsText'); el['q-fill'].style.width = '100%'; el['q-tip'].textContent = t('hud.allGoalsTip', { day: s.day, coins: fmtNum(s.stats.earned) });
    }
    // hotbar
    this.slotEls.forEach((b) => {
      const id = b.dataset.sel; let cnt = '', locked = 0, empty = false;
      if (CROPS[id]) { cnt = s.seeds[id]; empty = !cnt; if (s.level < CROPS[id].level) locked = CROPS[id].level; }
      else if (id === 'sprinkler') { cnt = s.sprinklers; empty = !cnt; if (s.level < SPRINKLER.level) locked = SPRINKLER.level; }
      b.classList.toggle('sel', s.sel === id); b.classList.toggle('empty', empty && !locked); b.classList.toggle('locked', !!locked);
      const boost = !!CROPS[id] && !locked && CROPS[id].best === G.season;
      if (b.classList.contains('boost') !== boost) { b.classList.toggle('boost', boost); b.title = boost ? `${seedsName(id)} — ${t('hud.inSeason')}` : CROPS[id] ? seedsName(id) : b.title; }
      b.children[1].textContent = locked ? '' : cnt; b.children[3].lastChild.textContent = locked ? t('hud.lv', { n: locked }) : '';
    });
    const cap = G.game.canCap();
    el.wfill.style.width = (s.water / cap) * 100 + '%'; el.wtxt.textContent = `${s.water}/${cap}`; el.water.classList.toggle('low', s.water === 0);
    // backpack
    let any = false;
    for (const id of ITEM_IDS) { const n = s.inv[id] || 0, c = this.chipEls[id]; c.classList.toggle('on', n > 0); if (n > 0) { any = true; c.lastChild.textContent = n; } }
    el['bag-empty'].style.display = any ? 'none' : ''; el['bag-v'].innerHTML = any ? coin(G.game.sellValue()) : '';
    this.clock(true);
  }
  clock(force) {
    const s = G.state, el = this.el, label = G.game.timeLabel();
    // the clock face only changes every ten game-minutes, but the crop counters must stay live
    if (force || label !== this.lastTime) {
      this.lastTime = label;
      el.day.textContent = t('hud.day', { n: s.day }); el.time.textContent = label;
      const h = G.game.hour(), wx = (G.snowF || 0) > 0.4 ? 'snow' : (G.rainF || 0) > 0.4 ? (s.rain && s.rain.kind === 'storm' ? 'storm' : 'rain') : h >= 5.5 && h < 20 ? 'sun' : 'moon';
      if (wx !== this.lastWx) { this.lastWx = wx; el.wx.innerHTML = ICON[wx]; }
      const sea = G.season + s.day;
      if (sea !== this.lastSeason) { const fest = G.game.festival(); this.lastSeason = sea; el.season.className = 'sea ' + G.season + (fest ? ' fest' : ''); el.season.innerHTML = `${fest ? ICON.star : SEASON_ICON[G.season]}<i>${fest ? t('fest.' + fest.id) : t('season.' + G.season)}</i>`; el.season.title = t('season.chip', { season: t('season.' + G.season), day: dayOfSeason(s.day), days: SEASON_DAYS, year: yearOf(s.day) }); }
    }
    const c = G.farm.counts(), parts = [];
    if (c.ripe) parts.push(`<span class="st ripe">${t('hud.ripe', { n: c.ripe })}</span>`);
    if (c.thirsty) parts.push(`<span class="st dry">${t('hud.thirsty', { n: c.thirsty })}</span>`);
    if (c.growing) parts.push(`<span class="st grow">${t('hud.growing', { n: c.growing })}</span>`);
    const html = parts.join(''); if (html !== this.lastStatus) { this.lastStatus = html; el.status.innerHTML = html; }
    el.bulk.classList.toggle('hidden', !c.ripe && !c.thirsty);
    el.bulk.querySelector('[data-bulk="harvest"]').classList.toggle('hidden', !c.ripe);
    el.bulk.querySelector('[data-bulk="water"]').classList.toggle('hidden', !c.thirsty || s.water <= 0);
  }

  /** Save on demand (Ctrl/Cmd+S, the pause menu): says what happened, once. */
  saveNow() {
    const ok = G.game.save(), ago = G.game.savedAgo();
    this.toast(ok ? t('save.done', { when: ago ? t('save.ago', { when: ago }) : '' }) : t('save.failed'), ok ? 'good' : 'bad', ok ? 2.5 : 9);
    if (this.modal) this.toastOver(ok ? t('save.done', { when: '' }) : t('save.failed'), ok ? 'good' : 'bad');
    G.audio.play(ok ? 'click' : 'error');
    return ok;
  }

  // ── placing decorations ────────────────────────────────────────────────────
  placeBar(id) {
    const on = !!id; this.el.place.classList.toggle('hidden', !on); this.root.classList.toggle('placing', on); this.setHot(null, false, null);
    if (on) this.el['pl-msg'].textContent = id === 'transit'
      ? t('transit.bar', { cost: fmtNum(TRANSIT.cost), n: G.state.transit.length })
      : t('decor.bar', { name: t('decor.' + id), cost: fmtNum(DECOR[id].cost), n: G.state.decor.length, max: DECOR_MAX });
  }

  // ── fishing panel ──────────────────────────────────────────────────────────
  fishPanel(on) { this.el.fish.classList.toggle('hidden', !on); this.root.classList.toggle('fishing', on); if (on) this.fishReel(false); this.setHot(null, false, null); }
  fishMsg(text, state) { const m = this.el['f-msg']; m.textContent = text; m.className = 'f-msg ' + (state || ''); }
  fishReel(on) { this.el['f-reel'].classList.toggle('on', on); }
  fishBar(zone, half, fish, prog, inside) {
    const el = this.el;
    el['f-zone'].style.left = (zone - half) * 100 + '%'; el['f-zone'].style.width = half * 200 + '%'; el['f-zone'].classList.toggle('in', inside);
    el['f-fish'].style.left = fish * 100 + '%'; el['f-prog'].style.width = prog * 100 + '%';
  }
  fishCatch(id, cm, first, record) {
    this.fishMsg(t('fish.caught', { name: itemName(id), cm }) + (first ? ' — ' + t('fish.new') : record ? ' — ' + t('fish.record') : ''), 'caught');
    this.toast(`${this.img(id, 'ti')}<b>${esc(itemName(id))}</b> ${cm} cm${first ? ` <em>${t('fish.new')}</em>` : record ? ` <em>${t('fish.record')}</em>` : ''}`, 'good catch', 3.5);
  }

  /** The three-note forecast signature (also on demand, from the clock). */
  /** Today's forecast if there is one, otherwise tomorrow's. */
  forecastChime() { const s = G.state; if (!s) return 'clear'; const w = (s.rain && s.rain.kind) || s.forecast || 'clear'; G.audio.forecast(w); return w; }

  // ── pop-ups ────────────────────────────────────────────────────────────────
  toast(html, kind = 'info', secs = 3) {
    const box = this.el.toasts;
    for (const c of box.children) if (c.dataset.msg === html) { c.dataset.until = performance.now() + secs * 1000; return; }
    while (box.children.length >= 3) box.firstChild.remove();
    const d = document.createElement('div'); d.className = `toast ${kind}`; d.innerHTML = html; d.dataset.msg = html; d.dataset.until = performance.now() + secs * 1000;
    box.appendChild(d);
  }
  achievement(a) { this.toast(`<span class="tro">${ICON.trophy}</span><b>${t('ach.toast')}:</b> ${esc(t('ach.' + a.id))}${a.coins ? ` &nbsp;${coin(a.coins)}` : ''}`, 'quest ach', 5); }
  questDone(q) { this.toast(`<b>${t('hud.goalDone')}</b> ${esc(t('q.' + q.id))}${q.coins ? ` &nbsp;${coin(q.coins)}` : ''}`, 'quest', 4); const e = this.el.quest; e.classList.remove('done'); void e.offsetWidth; e.classList.add('done'); }
  banner(title, sub = '') {
    const b = this.el.banner; b.firstChild.textContent = title; b.lastChild.textContent = sub;
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  }
  project(p) {
    _v.set(p.x, p.y, p.z).project(G.camera);
    return { x: (_v.x * 0.5 + 0.5) * innerWidth, y: (-_v.y * 0.5 + 0.5) * innerHeight, ok: _v.z < 1 && _v.z > -1 };
  }
  floatText(pos, text, cls = 'white') {
    if (this.hudOff || this.floats.length > 40) return;
    const d = document.createElement('div'); d.className = `float ${cls}`; d.innerHTML = cls === 'coin' ? `<i class="coin"></i>${esc(text)}` : esc(text);
    this.el.floats.appendChild(d);
    this.floats.push({ d, x: pos.x, y: pos.y, z: pos.z, t: 0, life: 1.25 });
  }
  /** An item icon that arcs from the world into the backpack. */
  flyIcon(id, pos, n = 1) {
    if (this.hudOff || !pos || this.flying > 26 || !G.icons[id]) return;
    const a = this.project(pos); if (!a.ok) return;
    const chip = this.chipEls[id], target = chip && chip.classList.contains('on') ? chip : this.el.bag, r = target.getBoundingClientRect();
    const tx = r.left + r.width / 2, ty = r.top + r.height / 2;
    for (let k = 0; k < Math.min(n, 3); k++) {
      const im = document.createElement('img'); im.src = G.icons[id]; im.className = 'fly'; im.style.left = a.x + 'px'; im.style.top = a.y + 'px';
      this.el.floats.appendChild(im); this.flying++;
      const dx = tx - a.x, dy = ty - a.y, done = () => { im.remove(); this.flying--; const c = this.chipEls[id]; if (c) { c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); } };
      if (!im.animate) { done(); continue; }
      const an = im.animate([
        { transform: 'translate(-50%,-50%) scale(.3)', opacity: 1, offset: 0 },
        { transform: `translate(calc(-50% + ${dx * 0.25 + k * 14}px), calc(-50% + ${Math.min(dy * 0.25, 0) - 80}px)) scale(1.2)`, opacity: 1, offset: 0.4 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.45)`, opacity: 0.9, offset: 1 },
      ], { duration: 620 + k * 90, easing: 'cubic-bezier(.45,0,.55,1)' });
      an.onfinish = done; an.oncancel = done;
    }
  }
  fade(on, cb) { const f = this.el.fade; f.classList.toggle('on', on); if (cb) setTimeout(cb, 750); }

  /** Tooltip (mouse) or action prompt (keyboard) for the thing under attention. */
  setHot(hot, keys, mouse) {
    let title = '', hint = '', act = '';
    if (hot && hot.it) { title = hot.it.label(); hint = hot.it.hint(); act = hot.it.verb(); }
    else if (hot && hot.a) { title = hot.a.label || ''; hint = hot.a.kind ? '' : hot.a.why || ''; act = hot.a.kind ? hot.a.label : ''; }
    const pr = this.el.prompt, tip = this.el.tip;
    const pk = keys && (act || title) ? (act ? `<kbd>${t('key.space')}</kbd>${esc(act)}` : `<span class="dim">${esc(title)}</span>`) : '';
    if (pk !== this.lastPrompt) { this.lastPrompt = pk; pr.innerHTML = pk; pr.classList.toggle('show', !!pk); }
    const tk = !keys && hot && title ? `<b>${esc(title)}</b>${hint ? `<span>${esc(hint)}</span>` : ''}` : '';
    if (tk !== this.lastTip) { this.lastTip = tk; tip.innerHTML = tk; tip.classList.toggle('show', !!tk); }
    if (tk) { const x = Math.min(mouse.x + 18, innerWidth - tip.offsetWidth - 8), y = Math.min(mouse.y + 20, innerHeight - tip.offsetHeight - 8); tip.style.transform = `translate(${x}px, ${y}px)`; }
  }

  update(dt) {
    if (this.dirty) this.refresh();
    if (this.modal === 'market' && this.tab === 'orders' && this.swapShown > 0 && Math.ceil(G.state.swapT || 0) !== this.swapShown) this.renderMarket();   // count the swap wait down
    if (this.modal === 'look') G.player.root.rotation.y = G.cam.yaw + 0.25 + Math.sin(performance.now() / 1500) * 0.95;   // show the farmer from both sides
    if (this.modal === 'shop') { this.shopT = (this.shopT || 0) - dt; if (this.shopT <= 0) { this.shopT = 0.25; this.tickShop(); } }
    this.clockT -= dt; if (this.clockT <= 0 && G.state) { this.clockT = 0.5; this.clock(); }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i]; f.t += dt;
      if (f.t >= f.life) { f.d.remove(); this.floats.splice(i, 1); continue; }
      const k = f.t / f.life, p = this.project({ x: f.x, y: f.y + k * 1.1, z: f.z });
      f.d.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%) scale(${(0.6 + Math.min(1, k * 6) * 0.4).toFixed(3)})`;
      f.d.style.opacity = p.ok ? (k > 0.7 ? (1 - k) / 0.3 : 1) : 0;
    }
    const now = performance.now();
    for (const c of [...this.el.toasts.children]) { if (now > +c.dataset.until) { if (!c.classList.contains('out')) { c.classList.add('out'); setTimeout(() => c.remove(), 260); } } }
  }

  // ── sound buttons ──────────────────────────────────────────────────────────
  soundIcon() { const a = G.audio; this.el['b-sound'].innerHTML = a.sfxOn || a.musicOn ? ICON.sound : ICON.mute; }
  toggleSound() { const a = G.audio, on = !(a.sfxOn || a.musicOn); a.init(); a.setSfx(on); a.setMusic(on); this.soundIcon(); if (on) a.play('click'); if (this.modal === 'menu') this.openMenu(); }

  /** UI-level keys. Returns true when the key was consumed. */
  key(code) {
    if (code === 'KeyM') { this.toggleSound(); return true; }
    if (this.modal) {
      // keyboard-only play: Tab walks through the buttons of a sheet, Enter / Space press the focused one
      const focus = document.activeElement, inSheet = !!focus && focus !== document.body && this.el.modal.contains(focus);
      if (code === 'Tab' || (inSheet && (code === 'Enter' || code === 'Space' || code.startsWith('Arrow')))) return false;
      if (code === 'Escape' || code === 'KeyP' || (code === 'KeyJ' && this.modal === 'book')) this.closeModal();
      else if (this.modal === 'book' && /^Digit[1-5]$/.test(code)) { this.bookTab = ['items', 'fish', 'ach', 'stats', 'photos'][+code.slice(5) - 1]; G.audio.play('tab'); this.renderBook(); }
      else if (this.modal === 'market' && /^Digit[1-6]$/.test(code)) { this.tab = ['sell', 'seeds', 'animals', 'upgrades', 'orders', 'decor'][+code.slice(5) - 1]; G.audio.play('tab'); this.renderMarket(); }
      else if ((code === 'Enter' || code === 'Space') && (this.modal === 'help' || this.modal === 'credits')) this.closeModal();
      else if ((code === 'Enter' || code === 'Space') && this.modal === 'shop' && this.shop === 'kitchen' && G.game.canSleep()) { this.closeModal(); G.game.trySleep(); }
      return true;
    }
    if (G.mode === 'title') { if (code === 'Enter' || code === 'Space') { if (this.onTitle) this.onTitle('play'); return true; } return false; }
    if (code === 'Escape' || code === 'KeyP') { if (G.mode === 'play') this.openMenu(); return true; }
    if (code === 'KeyH' && G.mode === 'play') { this.hudOff = !this.hudOff; this.root.classList.toggle('nohud', this.hudOff); return true; }
    if (code === 'KeyB' && G.mode === 'play') { G.game.openMarket(); return true; }
    if ((code === 'F1' || code === 'KeyK') && (G.mode === 'play' || G.mode === 'menu')) { G.audio.play('click'); this.openKeys(); return true; }
    if (code === 'KeyN' && G.mode === 'play') { G.audio.play('click'); G.minimap.toggle(); G.ui.toast(G.minimap.on ? t('map.on') : t('map.off'), 'info', 2); return true; }
    if (code === 'KeyG' && G.mode === 'play') { G.audio.play('click'); G.controls.queueAll('harvest'); return true; }
    if (code === 'KeyV' && G.mode === 'play') { G.audio.play('click'); G.controls.queueAll('water'); return true; }
    if (code === 'KeyC' && G.mode === 'play') { G.photo.enter(); return true; }
    if (code === 'KeyJ' && G.mode === 'play') { G.audio.play('click'); this.openBook(); return true; }
    return false;
  }

  // ── modals ─────────────────────────────────────────────────────────────────
  sheet(kind, title, body, cls = '') {
    if (G.fishing && G.fishing.on) G.fishing.end();   // any sheet packs the rod away
    if (G.decor && G.decor.on) G.decor.end();
    if (G.transit && G.transit.on) G.transit.end();
    // only animate when a sheet opens; re-rendering a tab must not make it flicker
    const opening = this.el.modal.className === 'hidden' || !this.el.modal.firstChild;
    this.modal = kind; this.setHot(null, false, null);
    this.el.modal.className = opening ? 'opening' : '';
    this.el.modal.innerHTML = `<div class="sheet ${cls}${opening ? ' pop' : ''}"><div class="sh-head"><h2>${title}</h2><button class="x" data-act="close" title="${esc(t('ui.close'))}">${ICON.close}</button></div><div class="sh-body">${body}</div></div>`;
    this.a11y();
  }
  closeModal() {
    if (!this.modal) return;
    const was = this.modal; this.modal = null; this.el.modal.className = 'hidden'; this.el.modal.innerHTML = '';
    if (G.mode !== 'title' && G.mode !== 'sleep') G.mode = 'play';
    G.audio.play('click'); this.dirty = true;
    if (was === 'help' && G.state && !G.state.help) { G.state.help = true; if (G.mode === 'play') this.toast(t('toast.follow'), 'info', 5); }
    if (was === 'credits') G.cam.focus = null;
    if (was === 'look') {
      const cam = G.cam; cam.focus = null; if (this.lookCam) { cam.tDist = this.lookCam.dist; cam.tPitch = this.lookCam.pitch; } this.lookCam = null;
      G.game.save();
      if (this.lookFirst) { this.lookFirst = false; G.mode = 'menu'; setTimeout(() => this.openHelp(true), 220); }
    }
    G.controls.reset();
  }
  openMarket(tab) {
    if (tab) this.tab = tab;
    G.mode = 'market'; G.audio.play('whoosh'); G.controls.reset(); this.renderMarket();
  }
  renderMarket() {
    const s = G.state, tab = this.tab, lv = s.level, game = G.game, fest = game.festival();
    const nItems = ITEM_IDS.reduce((a, id) => a + (s.inv[id] || 0), 0), nOrders = s.orders.filter((o) => (s.inv[o.item] || 0) >= o.qty).length;
    const tabs = [['sell', nItems], ['seeds', 0], ['animals', 0], ['upgrades', 0], ['orders', nOrders], ['decor', 0]]
      .map(([id, badge]) => `<button class="tab ${tab === id ? 'on' : ''}" data-act="tab" data-id="${id}">${t('market.tab.' + id)}${badge ? `<i>${badge}</i>` : ''}</button>`).join('');
    const lockTag = (need) => `<div class="locked-tag">${ICON.lock} ${t('market.level', { n: need })}</div>`;
    const seasonTag = (id) => (CROPS[id].best === G.season ? `<p class="sea-tag in">${t('market.inSeason')}</p>` : G.season === 'winter' && !CROPS[id].hardy && !s.frames ? `<p class="sea-tag slow">${t('market.slowWinter')}</p>` : `<p class="sea-tag">${t('market.bestIn', { season: t('season.' + CROPS[id].best) })}</p>`);
    let body = '';
    if (tab === 'sell') {
      const rows = ITEM_IDS.filter((id) => s.inv[id] > 0).map((id) => {
        const info = itemInfo(id), n = s.inv[id];
        return `<div class="row">${this.img(id)}<div class="r-name"><b>${itemName(id)}</b><small>${coin(game.price(id))} ${t('market.each')}${game.price(id) > info.sell ? ` <em class="up">${t('fest.tag')}</em>` : ''}</small></div><div class="r-cnt">×${n}</div><button class="btn sm" data-act="sell" data-id="${id}" data-n="1">${t('market.sell1')}</button><button class="btn sm gold" data-act="sell" data-id="${id}" data-n="${n}">${t('market.sellAll')} ${coin(n * game.price(id))}</button></div>`;
      }).join('');
      body = rows ? `<div class="sell-top"><div>${t(game.spareValue() < game.sellValue() ? 'market.worthSpare' : 'market.worth')} <b>${coin(game.spareValue())}</b></div><button class="btn gold" data-act="sellall">${t('market.sellEverything')}</button></div><div class="rows">${rows}</div>`
        : `<div class="nothing">${this.img('wheat')}<p>${t('market.empty')}</p></div>`;
    } else if (tab === 'seeds') {
      body = `<div class="grid">${CROP_IDS.map((id) => {
        const c = CROPS[id], locked = lv < c.level;
        return `<div class="card ${locked ? 'locked' : ''}">${this.img(id)}<h3>${itemName(id)}</h3><p>${t('market.growsIn', { t: fmtSecs(c.grow / growthRate(id, G.season, s.frames)) })}${c.regrow ? ` · <em>${t('market.regrows')}</em>` : ''}</p><p>${t('market.sellsFor')} ${coin(game.price(id))}</p>${seasonTag(id)}<div class="own">${t('market.youHave', { n: s.seeds[id] })}</div>${locked ? lockTag(c.level)
          : `<div class="buy"><button class="btn sm" data-act="seed" data-id="${id}" data-n="1" ${s.coins < game.seedCost(id) ? 'disabled' : ''}>1 · ${coin(game.seedCost(id))}</button><button class="btn sm" data-act="seed" data-id="${id}" data-n="8" ${s.coins < game.seedCost(id) * 8 ? 'disabled' : ''}>8 · ${coin(game.seedCost(id) * 8)}</button></div>`}</div>`;
      }).join('')}</div>`;
    } else if (tab === 'animals') {
      body = `<div class="grid wide">${Object.keys(ANIMALS).map((type) => {
        const a = ANIMALS[type], pr = PRODUCTS[a.product], pn = itemName(a.product), have = G.animals.count(type), locked = lv < a.level, full = have >= a.max;
        return `<div class="card ${locked ? 'locked' : ''}">${this.img(type, 'big')}<h3>${animalName(type)}</h3><p>${t('market.prodEvery', { name: pn, t: fmtSecs(a.every) })}</p><p>${t('market.prodSells', { name: pn })} ${coin(pr.sell)}</p><div class="own">${t('market.haveOf', { n: have, max: a.max })}</div>${locked ? lockTag(a.level)
          : `<div class="buy"><button class="btn" data-act="animal" data-id="${type}" ${full || s.coins < a.cost ? 'disabled' : ''}>${full ? t('market.penFull') : `${t('market.buy')} · ${coin(a.cost)}`}</button></div>`}</div>`;
      }).join('')}</div>`;
    } else if (tab === 'upgrades') {
      const next = CAN_TIERS[s.can + 1], card = (icon, name, lines, own, action) => `<div class="card ${action.locked ? 'locked' : ''}">${this.img(icon, 'big')}<h3>${name}</h3>${lines.map((l) => `<p>${l}</p>`).join('')}<div class="own">${own}</div>${action.locked ? lockTag(action.locked) : action.html}</div>`;
      const btn = (id, cost, label = t('market.buy')) => ({ html: `<div class="buy"><button class="btn" data-act="up" data-id="${id}" ${s.coins < cost ? 'disabled' : ''}>${label} · ${coin(cost)}</button></div>` });
      const owned = { html: `<div class="owned-tag">${ICON.check} ${t('market.owned')}</div>` };
      body = `<div class="grid wide">${[
        next ? card('can' + (s.can + 1), t('can.' + (s.can + 1)), [t('market.holds', { n: next.cap }), t('market.yoursHolds', { n: CAN_TIERS[s.can].cap })], '&nbsp;', lv < next.level ? { locked: next.level } : btn('can', next.cost, t('market.upgrade')))
          : card('can' + s.can, t('can.' + s.can), [t('market.holds', { n: CAN_TIERS[s.can].cap }), t('market.finestCan')], '&nbsp;', owned),
        card('sprinkler', t('up.sprinkler'), [t('market.spr1'), t('market.spr2')], t('market.inBag', { n: s.sprinklers }), lv < SPRINKLER.level ? { locked: SPRINKLER.level } : btn('sprinkler', SPRINKLER.cost)),
        card('boots', t('up.boots'), [t('market.boots1'), t('market.boots2')], '&nbsp;', s.boots ? owned : lv < BOOTS.level ? { locked: BOOTS.level } : btn('boots', BOOTS.cost)),
        card('plot', t('up.plot'), [t('market.plot1'), t('market.plot2')], t('market.plotOwn', { n: G.farm.ownedCount() }), { html: G.farm.ownedCount() >= 6 ? `<div class="owned-tag">${ICON.check} ${t('market.allOwned')}</div>` : `<div class="note">${t('market.nextPlot')} ${coin(G.farm.nextPlotCost())}</div>` }),
        card('rod', t('up.rod'), [t('market.rod1'), t('market.rod2')], '&nbsp;', s.rod ? owned : lv < ROD.level ? { locked: ROD.level } : btn('rod', ROD.cost)),
        (SLOT_UPGRADES[s.slots] ? card('slots', t('up.slots'), [t('market.slots1'), t('market.slots2')], t('market.slotsOwn', { n: G.game.shopSlots() }), lv < SLOT_UPGRADES[s.slots].level ? { locked: SLOT_UPGRADES[s.slots].level } : btn('slots', SLOT_UPGRADES[s.slots].cost))
          : card('slots', t('up.slots'), [t('market.slots1'), t('market.slots2')], t('market.slotsOwn', { n: G.game.shopSlots() }), owned)),
        card('woodcut', t('up.woodcut'), [t('market.wood1'), t('market.wood2')], '&nbsp;', s.woodcut ? owned : lv < WOODCUT.level ? { locked: WOODCUT.level } : btn('woodcut', WOODCUT.cost, t('market.hire'))),
        card('hand', t('up.hand'), [t('market.hand1'), t('market.hand2')], '&nbsp;', s.hand ? owned : lv < HAND.level ? { locked: HAND.level } : btn('hand', HAND.cost, t('market.hire'))),
        card('frames', t('up.frames'), [t('market.fr1'), t('market.fr2')], '&nbsp;', s.frames ? owned : lv < FRAMES.level ? { locked: FRAMES.level } : btn('frames', FRAMES.cost)),
        card('lighthouse', t('up.lighthouse'), [t('market.lh1'), t('market.lh2')], '&nbsp;', s.lighthouse ? owned : lv < LIGHTHOUSE.level ? { locked: LIGHTHOUSE.level } : btn('lighthouse', LIGHTHOUSE.cost)),
        card('statue', t('up.statue'), [t('market.statue1'), t('market.statue2')], '&nbsp;', s.statue ? owned : lv < STATUE.level ? { locked: STATUE.level } : btn('statue', STATUE.cost)),
      ].join('')}</div>`;
    } else if (tab === 'decor') {
      const full = s.decor.length >= DECOR_MAX;
      const canTransit = lv >= TRANSIT.level && s.transit.length < 2;
      body = `<p class="lead">${t('decor.lead')} <b>${s.decor.length}/${DECOR_MAX}</b></p><div class="grid wide">${DECOR_IDS.map((id) => `<div class="card">${this.img('decor_' + id, 'big')}<h3>${t('decor.' + id)}</h3><div class="buy"><button class="btn" data-act="decor" data-id="${id}" ${full || s.coins < DECOR[id].cost ? 'disabled' : ''}>${t('decor.place')} · ${coin(DECOR[id].cost)}</button></div></div>`).join('')}</div><div class="grid wide"><div class="card travel"><span class="ticon">${ICON.star}</span><h3>${t('transit.name')}</h3><p>${t('transit.lead')}</p><p class="own">${t('transit.placed', { n: s.transit.length })}</p><div class="buy"><button class="btn" data-act="transit" ${canTransit && s.coins >= TRANSIT.cost ? '' : 'disabled'}>${lv < TRANSIT.level ? t('market.level', { n: TRANSIT.level }) : s.transit.length >= 2 ? t('transit.done') : `${t('decor.place')} · ${coin(TRANSIT.cost)}`}</button></div></div></div>`;
    } else {
      const wait = s.swapT || 0; this.swapShown = Math.ceil(wait);
      body = `<p class="lead">${t('market.ordersLead')}</p><div class="grid wide">${s.orders.map((o, i) => {
        const have = Math.min(s.inv[o.item] || 0, o.qty), ok = have >= o.qty;
        return `<div class="card order ${ok ? 'ready' : ''}"><div class="who">${esc(t('market.wants', { who: t('who.' + o.who) }))}</div>${this.img(o.item, 'big')}<p class="who-line">“${esc(t('visitor.line.' + o.who))}”</p><h3>${o.qty} × ${itemName(o.item)}</h3><div class="obar"><i style="width:${(have / o.qty) * 100}%"></i><span>${have} / ${o.qty}</span></div><p>${t('market.pays')} ${coin(o.coins)} &nbsp;+${o.xp} xp</p><div class="buy"><button class="btn ${ok ? 'gold' : ''}" data-act="order" data-id="${i}" ${ok ? '' : 'disabled'}>${t('market.deliver')}</button><button class="btn sm alt" data-act="swap" data-id="${i}" ${wait > 0 ? 'disabled' : ''} title="${esc(t('market.swapTip'))}">${wait > 0 ? fmtSecs(wait) : t('market.swap')}</button></div></div>`;
      }).join('')}</div>`;
    }
    const fair = fest ? `<div class="fair">${ICON.star}<b>${t('fest.' + fest.id)}</b> ${t(`fest.${fest.id}.d`)}</div>` : '';
    this.sheet('market', `${t('market.title')} <span class="purse">${coin(s.coins)}</span>`, `<div class="tabs">${tabs}</div>${fair}<div class="tab-body">${body}</div>`, 'market');
  }
  langButtons() { return `<div class="seg">${LANG_IDS.map((id) => `<button class="${lang() === id ? 'on' : ''}" data-act="lang" data-id="${id}">${LANGS[id].name}</button>`).join('')}</div>`; }
  // ── the farm's name and the farmer's look ──────────────────────────────────
  openLook(first = false) {
    const s = G.state, cam = G.cam, p = G.player;
    G.mode = 'menu';
    if (!this.lookCam) this.lookCam = { dist: cam.tDist, pitch: cam.tPitch };
    // a close-up with the farmer on the left and this panel on the right
    const b = cam.basis(), wide = innerWidth > innerHeight * 1.1;
    cam.focus = { x: p.pos.x + b.rx * (wide ? 1.35 : 0), y: p.pos.y + (wide ? 1.05 : 0.2), z: p.pos.z + b.rz * (wide ? 1.35 : 0) }; cam.tDist = wide ? 7 : 9.5; cam.tPitch = 0.34;
    const sw = (key) => `<div class="swatches">${LOOKS[key].map((col, i) => `<button class="sw ${s.look[key] === i ? 'on' : ''}" data-act="look" data-id="${key}" data-n="${i}" style="--c:#${col.toString(16).padStart(6, '0')}" aria-label="${i + 1}"></button>`).join('')}</div>`;
    const seg = (key) => `<div class="seg">${LOOKS[key].map((v, i) => `<button class="${s.look[key] === i ? 'on' : ''}" data-act="look" data-id="${key}" data-n="${i}">${t(`look.${key}.${v}`)}</button>`).join('')}</div>`;
    this.lookFirst = first;
    this.sheet('look', t(first ? 'look.titleNew' : 'look.title'), `
      <div class="menu look">
        <label class="opt"><span>${t('look.farm')}</span><input type="text" id="farm-name" maxlength="${FARM_NAME_MAX}" value="${esc(s.farm)}" placeholder="Meadowlark" autocomplete="off" spellcheck="false"></label>
        <div class="opt"><span>${t('look.skin')}</span>${sw('skin')}</div>
        <div class="opt"><span>${t('look.hair')}</span>${sw('hair')}</div>
        <div class="opt"><span>${t('look.style')}</span>${seg('style')}</div>
        <div class="opt"><span>${t('look.hat')}</span>${seg('hat')}</div>
        <div class="opt"><span>${t('look.shirt')}</span>${sw('shirt')}</div>
        <div class="opt"><span>${t('look.pants')}</span>${sw('pants')}</div>
        <button class="btn big" data-act="close">${t(first ? 'look.start' : 'look.done')}</button>
      </div>`, 'narrow side');
    this.el.modal.classList.add('clear');
  }

  /** The card shown when the farmer wakes up: yesterday in numbers, and what today has in store. */
  openReport(r) {
    if (!r) return;
    this.report = r; G.mode = 'menu';
    const row = (label, value, icon = '') => `<div class="rp-row"><span>${icon} ${label}</span><b>${value}</b></div>`;
    const y = r.yesterday;
    const lines = [
      row(t('report.coins'), coin(y.coins), '🪙'), row(t('report.harvest'), fmtNum(y.harvest), '🌾'),
      row(t('report.orders'), fmtNum(y.orders), '📦'), row(t('report.fish'), fmtNum(y.fish), '🐟'), row(t('report.goods'), fmtNum(y.make), '⚗'),
    ].join('');
    const today = [
      r.seasonChanged ? `<div class="rp-note">${t('season.arrived.' + r.season)} — ${t('season.sub.' + r.season)}</div>` : '',
      r.festival ? `<div class="rp-note star">${t('fest.' + r.festival)} — ${t('fest.' + r.festival + '.d')}</div>` : '',
      row(t('report.weatherToday'), t('wx.' + (r.weather || 'clear')), '☀'),
      row(t('report.weatherTomorrow'), t('wx.' + (r.forecast || 'clear')), '☾'),
    ].join('');
    this.sheet('report', t('report.title', { day: r.day, season: t('season.' + r.season) }), `
      <div class="report">
        <div class="rp-col"><h4>${t('report.yesterday')}</h4>${lines}</div>
        <div class="rp-col"><h4>${t('report.today', { day: r.day })}</h4>${today}</div>
      </div>
      <div class="center"><button class="btn big" data-act="close">${t('report.go')}</button></div>`, '');
  }

  // ── the town square ───────────────────────────
  openCommunity() {
    if (G.state.level < COMMUNITY.level) { this.toast(t('community.locked', { n: COMMUNITY.level }), 'info', 4); G.audio.play('error'); return; }
    G.mode = 'menu'; this.renderCommunity();
  }
  renderCommunity() {
    const s = G.state, com = s.community, r = G.communityRules, stage = r.stageOf(com.given), need = r.nextNeed(com.given);
    const rows = r.STAGES.map((st, i) => {
      const done = stage > i, now = stage === i;
      return `<div class="cs ${done ? 'done' : now ? 'now' : ''}"><span class="cs-n">${done ? ICON.check : i + 1}</span><div><b>${t(st.name)}</b><p>${t('community.perk.' + (i + 1))}</p></div><small>${done ? t('community.done') : now ? `${fmtNum(Math.max(0, st.at - com.given))} ${t('community.toGo')}` : `${fmtNum(st.at)}`}</small></div>`;
    }).join('');
    const offers = need ? [20, 100, 500, need] : [];
    this.sheet('community', t('community.name'), `
      <p class="lead">${t('community.lead')}</p>
      <div class="cs-progress"><i style="width:${Math.round(clamp(com.given / r.TOTAL) * 100)}%"></i><b>${fmtNum(com.given)} / ${fmtNum(r.TOTAL)}</b></div>
      <div class="cs-list">${rows}</div>
      ${need ? `<p class="hint">${t('community.prompt', { need: fmtNum(need) })}</p>
        <div class="cs-give">${offers.map((n) => `<button class="btn ${n >= 500 ? 'gold' : ''}" data-act="give" data-id="${Math.min(n, need)}" ${s.coins < 10 ? 'disabled' : ''}>${t('community.give', { n: fmtNum(Math.min(n, need, Math.max(10, s.coins))) })}</button>`).join('')}</div>`
        : `<p class="hint good">${t('community.complete')}</p>`}
    `, 'wide');
  }

  // ── almanac ────────────────────────────────────────────────────────────────
  openBook(tab) {
    if (G.mode === 'title') return;
    if (tab) this.bookTab = tab;
    G.mode = 'menu'; this.renderBook();
  }
  renderBook() {
    const s = G.state, tab = this.bookTab || 'items', st = s.stats;
    const count = (id) => (CROPS[id] ? st['harvest:' + id] : id === 'apple' ? st.apple : PRODUCTS[id] ? st['collect:' + id] : FIND_IDS.includes(id) ? st['find:' + id] : st['make:' + id]) || 0;
    const itemIds = [...CROP_IDS, ...Object.keys(PRODUCTS), ...GOOD_IDS, ...FIND_IDS], found = itemIds.filter((id) => count(id) > 0).length;
    const caught = FISH_IDS.filter((id) => s.fish[id] && s.fish[id].n > 0).length, earned = s.ach.length;
    const tabs = [['items', `${found}/${itemIds.length}`], ['fish', `${caught}/${FISH_IDS.length}`], ['ach', `${earned}/${ACHIEVEMENTS.length}`], ['stats', ''], ['photos', `${(prefs.photos || []).length}/8`]]
      .map(([id, n]) => `<button class="tab ${tab === id ? 'on' : ''}" data-act="booktab" data-id="${id}">${t('book.tab.' + id)}<i class="plain">${n}</i></button>`).join('');
    let body = '';
    if (tab === 'items') {
      body = `<div class="grid book">${itemIds.map((id) => { const n = count(id); return `<div class="card ${n ? '' : 'unknown'}">${this.img(id)}<h3>${n ? itemName(id) : t('book.unknown')}</h3><p>${n ? t('book.count', { n: fmtNum(n) }) : t('book.none')}</p></div>`; }).join('')}</div>`;
    } else if (tab === 'fish') {
      const where = (id) => {
        const f = FISH[id], bits = [t('fish.at.' + f.at), f.wet ? t('fish.wet') : t('fish.time.' + (f.time || 'any')) + (f.rainy ? ' ' + t('fish.rainy') : '')];
        bits.push(f.seasons ? f.seasons.map((x) => t('season.' + x).toLowerCase()).join(', ') : t('fish.allYear'));
        return bits.join(' · ');
      };
      body = `<div class="grid book fishes">${FISH_IDS.map((id) => { const r = s.fish[id], got = r && r.n > 0; return `<div class="card ${got ? '' : 'unknown'}">${this.img(id)}<h3>${got ? itemName(id) : t('book.unknown')}</h3><p>${got ? t('book.caught', { n: r.n, cm: r.max }) : t('book.none')}</p><p class="where">${where(id)}</p></div>`; }).join('')}</div>`;
    } else if (tab === 'photos') {
      const photos = prefs.photos || [];
      body = photos.length
        ? `<div class="album">${photos.map((src, i) => `<button class="ph" data-act="albumview" data-id="${i}"><img src="${src}" alt="${i + 1}"><span>${i + 1}</span></button>`).join('')}</div><div class="center"><button class="btn sm alt" data-act="albumclear">${t('album.clear')}</button></div>`
        : `<div class="nothing">${this.img('sunflower')}<p>${t('album.empty')}</p></div>`;
    } else if (tab === 'stats') {
      const hours = Math.floor((s.played || 0) / 3600), mins = Math.floor(((s.played || 0) % 3600) / 60);
      const rows = [
        [t('report.day'), fmtNum(s.day)], [t('report.season'), t('season.' + G.season)], [t('report.level'), fmtNum(s.level)],
        [t('report.played'), hours ? `${hours}h ${mins}m` : `${mins}m`], [t('report.coins'), coin(s.stats.earned || 0)],
        [t('report.harvest'), fmtNum(s.stats.harvest || 0)], [t('report.orders'), fmtNum(s.stats.order || 0)],
        [t('report.fish'), fmtNum(s.stats.fish || 0)], [t('report.goods'), fmtNum(s.stats.make || 0)],
        [t('report.finds'), fmtNum(s.stats.find || 0)], [t('report.decor'), `${s.decor.length}/${DECOR_MAX}`],
        [t('report.derby'), s.derbyBest ? `${fmtNum(s.derbyBest)} ${t('derby.pts')} · ${t('derby.place.' + (s.derbyPlace || 9))}` : t('book.none')],
      ];
      body = `<div class="stats-grid">${rows.map(([k, v]) => `<div class="stat"><small>${k}</small><b>${v}</b></div>`).join('')}</div>`;
    } else {
      body = `<div class="achs">${ACHIEVEMENTS.map((a) => {
        const done = s.ach.includes(a.id), v = Math.min(a.n, a.check(s));
        return `<div class="ach ${done ? 'done' : ''}"><span class="tro">${ICON.trophy}</span><div class="ab"><b>${t('ach.' + a.id)}</b><small>${t(`ach.${a.id}.d`)}</small><div class="jbar"><i style="width:${(v / a.n) * 100}%"></i></div></div><div class="ar">${done ? ICON.check : `${fmtNum(v)}/${fmtNum(a.n)}`}${a.coins ? coin(a.coins) : ''}</div></div>`;
      }).join('')}</div>`;
    }
    this.sheet('book', t('book.title'), `<div class="tabs">${tabs}</div><div class="tab-body">${body}</div>`, 'market');
  }

  // ── workshops ──────────────────────────────────────────────────────────────
  openShop(id) { this.shop = id; G.mode = 'market'; G.audio.play('whoosh'); G.controls.reset(); this.renderShop(); }
  renderShop() {
    const s = G.state, id = this.shop, game = G.game, jobs = s.shops[id], slots = game.shopSlots();
    let strip = '';
    for (let i = 0; i < slots; i++) {
      const j = jobs[i];
      if (!j) { strip += `<div class="job empty"><span>${t('shop.free')}</span></div>`; continue; }
      const done = j.t <= 0;
      strip += `<div class="job ${done ? 'done' : ''}" data-job="${i}">${this.img(j.r)}<div class="jb"><b>${itemName(j.r)}</b><div class="jbar"><i style="width:${(1 - j.t / RECIPES[j.r].time) * 100}%"></i></div><small>${done ? t('shop.ready') : fmtSecs(j.t)}</small></div></div>`;
    }
    const ready = game.shopReady(id);
    const cards = Object.keys(RECIPES).filter((r) => RECIPES[r].at === id).map((r) => {
      const rec = RECIPES[r], block = game.makeBlock(r);
      const ings = Object.keys(rec.in).map((k) => `<span class="ing ${game.have(k) >= rec.in[k] ? '' : 'lack'}" title="${esc(itemName(k))}">${this.img(k === 'anyfish' ? 'sardine' : k)}<b>${game.have(k)}/${rec.in[k]}</b></span>`).join('<i class="plus">+</i>');
      return `<div class="card recipe">${this.img(r, 'big')}<h3>${itemName(r)}</h3><div class="ings">${ings}</div><p>${t('shop.takes', { t: fmtSecs(rec.time) })} · ${t('market.sellsFor')} ${coin(game.price(r))}</p><div class="buy"><button class="btn" data-act="make" data-id="${r}" ${block ? 'disabled' : ''}>${block === 'busy' ? t('shop.busy') : t('shop.make')}</button></div></div>`;
    }).join('');
    const bed = id !== 'kitchen' ? '' : game.canSleep()
      ? `<div class="bed late"><span>${ICON.moon} ${t('shop.sleepNow')}</span><button class="btn gold" data-act="sleep">${t('shop.sleep')}</button></div>`
      : `<div class="bed"><span>${ICON.moon} ${t('shop.sleepLater')}</span></div>`;
    this.shopKey = jobs.map((j) => j.r + (j.t <= 0 ? '!' : '')).join(',');
    this.sheet('shop', `${t('shop.' + id)} <span class="purse">${coin(s.coins)}</span>`, `${bed}
      <div class="jobs">${strip}${ready ? `<button class="btn gold" data-act="collect">${t('shop.collectAll')}</button>` : ''}</div>
      <p class="lead">${t('shop.lead.' + id)}</p>
      <div class="grid wide">${cards}</div>`, 'market');
  }
  /** Keep the progress bars of the open workshop moving. */
  tickShop() {
    const jobs = G.state.shops[this.shop], key = jobs.map((j) => j.r + (j.t <= 0 ? '!' : '')).join(',');
    if (key !== this.shopKey) { this.renderShop(); return; }
    for (const n of this.el.modal.querySelectorAll('[data-job]')) {
      const j = jobs[+n.dataset.job]; if (!j || j.t <= 0) continue;
      n.querySelector('i').style.width = (1 - j.t / RECIPES[j.r].time) * 100 + '%'; n.querySelector('small').textContent = fmtSecs(j.t);
    }
  }
  openMenu() {
    if (G.mode === 'title') return;
    G.mode = 'menu'; const s = G.state;
    this.sheet('menu', t('menu.title'), `
      <div class="menu">
        <button class="btn big" data-act="close">${t('menu.back')}</button>
        <button class="btn big alt" data-act="help">${t('menu.how')}</button>
        <button class="btn big alt" data-act="keys">${t('keys.open')}</button>
        <div class="two"><button class="btn alt" data-act="book">${t('menu.book')}</button><button class="btn alt" data-act="settings">${t('menu.settings')}</button></div>
        <div class="two"><button class="btn alt" data-act="photo">${t('menu.photo')}</button><button class="btn alt" data-act="save">${t('menu.save')}</button></div>
        ${G.game.canSleep() ? `<button class="btn big gold" data-act="sleep">${t('menu.sleep')}</button>` : `<p class="hint">${t('menu.sleepLater')}</p>`}
        ${G.game.festival() ? `<p class="hint star">${t('fest.' + G.game.festival().id)} — ${t('fest.' + G.game.festival().id + '.d')}</p>` : ''}
        <button class="btn big red" data-act="newfarm">${t('menu.new')}</button>
        <p class="farmname">${esc(G.game.farmName())}</p>
        <p class="stats">${t('menu.stats', { season: t('season.' + G.season), year: yearOf(s.day), day: s.day, level: s.level, harvested: fmtNum(s.stats.harvested), earned: fmtNum(s.stats.earned) })}</p>
        <p class="sig">${esc(TITLE)} — ${t('sig.by')} <b>${esc(signature())}</b></p>
      </div>`, 'narrow');
  }
  openSettings() {
    if (G.mode !== 'title') G.mode = 'menu';
    const a = G.audio, seg = (act, cur, opts) => `<div class="seg">${opts.map(([id, label]) => `<button class="${cur === id ? 'on' : ''}" data-act="${act}" data-id="${id}">${label}</button>`).join('')}</div>`;
    const onoff = [['1', t('set.on')], ['0', t('set.off')]];
    const vol = (kind, on) => `<div class="opt"><span>${t('set.' + kind)}</span><div class="vol">${seg(kind, on ? '1' : '0', onoff)}<input type="range" min="0" max="100" step="5" value="${Math.round(prefs[kind + 'Vol'] * 100)}" data-vol="${kind}" aria-label="${esc(t('set.' + kind))}"></div></div>`;
    this.sheet('settings', t('set.title'), `
      <div class="menu settings">
        <p class="save-state ${G.game.saveState && G.game.saveState.ok ? 'ok' : 'bad'}">${ICON.save} ${t((G.game.saveState && G.game.saveState.ok) ? 'save.state.ok' : 'save.state.bad', { when: G.game.savedAgo() ? t('save.ago', { when: G.game.savedAgo() }) : t('save.never'), farm: G.game.slot() + 1 })}</p>
        <div class="opt"><span>${t('menu.language')}</span>${this.langButtons()}</div>
        ${vol('sfx', a.sfxOn)}${vol('music', a.musicOn)}
        <div class="opt"><span>${t('set.graphics')}</span>${seg('quality', prefs.quality, ['auto', 'high', 'medium', 'low'].map((q) => [q, t('set.q.' + q)]))}</div>
        <p class="hint">${t('set.graphicsHint')}</p>
        <div class="opt"><span>${t('set.shake')}</span>${seg('shake', prefs.shake ? '1' : '0', onoff)}</div>
        <div class="opt"><span>${t('set.hints')}</span>${seg('hints', prefs.hints ? '1' : '0', onoff)}</div>
        <div class="opt"><span>${t('set.ui')}</span>${seg('uiscale', String(prefs.uiScale), [['0.88', t('set.ui.s')], ['1', t('set.ui.m')], ['1.18', t('set.ui.l')]])}</div>
        <div class="opt"><span>${t('set.fps')}</span>${seg('fps', prefs.fps ? '1' : '0', onoff)}</div>
        <div class="opt"><span>${t('set.map')}</span>${seg('map', G.minimap.on ? '1' : '0', onoff)}</div>
        <div class="opt"><span>${t('set.contrast')}</span>${seg('contrast', prefs.contrast ? '1' : '0', onoff)}</div>
        <div class="opt"><span>${t('set.colorblind')}</span>${seg('colorblind', prefs.colorblind ? '1' : '0', onoff)}</div>
        ${G.mode === 'title' ? '' : `<button class="btn big alt" data-act="lookopen">${t('set.look')}</button>`}
        <div class="two"><button class="btn alt" data-act="data">${t('set.export')}</button><button class="btn alt" data-act="reset">${t('set.reset')}</button></div>
        <button class="btn big" data-act="${G.mode === 'title' ? 'close' : 'menu'}">${t('data.back')}</button>
      </div>`, 'narrow');
  }
  openData() {
    if (G.mode !== 'title') G.mode = 'menu';
    this.sheet('data', t('data.title'), `
      <div class="menu data">
        <p class="hint">${t('data.codeLead')}</p>
        <textarea id="save-out" readonly spellcheck="false">${esc(G.game.exportCode())}</textarea>
        <div class="two"><button class="btn alt" data-act="copy">${t('data.copy')}</button><button class="btn alt" data-act="download">${t('data.download')}</button></div>
        <div class="rule"></div>
        <p class="hint">${t('data.loadLead')}</p>
        <textarea id="save-in" spellcheck="false" autocomplete="off"></textarea>
        <div class="two"><button class="btn gold" data-act="import">${t('data.load')}</button><label class="btn alt file">${t('data.file')}<input type="file" id="save-file" accept=".txt,.json,text/plain,application/json"></label></div>
        <button class="btn big" data-act="settings">${t('data.back')}</button>
      </div>`, 'narrow');
  }
  importSave(text) {
    if (!G.game.importCode(text)) { this.toastOver(t('data.bad'), 'bad'); G.audio.play('error'); return; }
    G.audio.play('order');
    this.modal = null; this.el.modal.className = 'hidden'; this.el.modal.innerHTML = '';
    if (G.mode === 'title') this.showTitle(true); else { G.mode = 'play'; G.controls.reset(); }
    this.toast(t('data.loaded'), 'good', 4);
  }
  /** A short message shown inside the open sheet (toasts sit behind modals). */
  toastOver(msg, kind = 'info') {
    const sheet = $('.sh-body', this.el.modal); if (!sheet) return;
    let n = $('.over', sheet); if (!n) { n = document.createElement('div'); sheet.prepend(n); }
    n.className = `over ${kind}`; n.textContent = msg; clearTimeout(this.overT); this.overT = setTimeout(() => n.remove(), 3200);
  }
  /** brief = the four things a new farmer needs; the full guide is behind the ? button. */
  openHelp(brief = false) {
    if (G.mode !== 'title') G.mode = 'menu';
    const k = (key) => `<kbd>${key}</kbd>`, cards = brief ? ['farm', 'move', 'water', 'market'] : ['farm', 'move', 'tools', 'water', 'market', 'shops', 'fish', 'camera', 'sleep', 'seasons', 'goal'];
    this.sheet('help', t(brief ? 'help.welcome' : 'help.title'), `
      <div class="help ${brief ? 'brief' : ''}">${cards.map((id) => `<div><h4>${t(`help.${id}.h`)}</h4><p>${t('help.' + id, { k })}</p></div>`).join('')}</div>
      ${brief ? `<p class="help-more">${t('help.more')}</p>` : ''}
      <div class="center"><button class="btn big" data-act="close">${t('help.go')}</button></div>`, brief ? '' : 'wide');
    this.helpBrief = brief;
  }
  credits() {
    const s = G.state; G.mode = 'menu';
    this.sheet('credits', t('credits.title'), `
      <div class="credits">${this.img('statue', 'hero')}
        <p class="big">${t('credits.big')}</p>
        <p>${t('credits.stats', { days: s.day, harvested: fmtNum(s.stats.harvested), earned: fmtNum(s.stats.earned), orders: s.stats.orders })}</p>
        <div class="rule"></div>
        <p class="small">${esc(TITLE)}</p>
        <p class="by">${t('sig.by')}<br><b>${esc(signature())}</b></p>
        <p class="small">${t('credits.thanks')}</p>
        <button class="btn big" data-act="close">${t('credits.keep')}</button>
      </div>`, 'narrow');
  }
  /** Rebuild every piece of text after a language change, keeping whatever is open. */
  relang() {
    const modal = this.modal, title = G.mode === 'title';
    for (const k of ['lastTime', 'lastStatus', 'lastWx', 'lastPrompt', 'lastTip', 'lastCoins', 'lastSeason']) this[k] = undefined;
    this.floats = []; this.flying = 0;
    this.build();
    if (title) this.showTitle(this.titleHasSave);
    this.refresh(true);
    if (modal === 'menu') this.openMenu(); else if (modal === 'help') this.openHelp(this.helpBrief); else if (modal === 'market') this.renderMarket(); else if (modal === 'credits') this.credits();
    else if (modal === 'settings') this.openSettings(); else if (modal === 'data') this.openData(); else if (modal === 'shop') this.renderShop(); else if (modal === 'book') this.renderBook(); else if (modal === 'report') this.openReport(this.report); else if (modal === 'photoview') { this.bookTab = 'photos'; this.renderBook(); } else if (modal === 'keys') this.openKeys(); else if (modal === 'community') this.renderCommunity(); else if (modal === 'look') this.openLook(this.lookFirst);
  }
  modalClick(e) {
    if (e.target === this.el.modal) { if (this.modal !== 'credits') this.closeModal(); return; }
    const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    const act = b.dataset.act, id = b.dataset.id, game = G.game, a = G.audio;
    switch (act) {
      case 'close': this.closeModal(); return;
      case 'tab': this.tab = id; a.play('tab'); break;
      case 'sell': game.sell(id, +b.dataset.n); break;
      case 'sellall': game.sellAll(); break;
      case 'seed': game.buySeed(id, +b.dataset.n); break;
      case 'animal': game.buyAnimal(id); break;
      case 'up': game.buyUpgrade(id); if (id === 'statue' && G.state.statue) { this.closeModal(); return; } break;
      case 'order': game.deliverOrder(+id); break;
      case 'swap': game.swapOrder(+id); break;
      case 'decor': this.closeModal(); G.decor.begin(id); return;
      case 'transit': this.closeModal(); G.transit.begin(); return;
      case 'photo': this.closeModal(); G.photo.enter(); return;
      case 'look': game.setLook(id, +b.dataset.n); a.play('tab'); this.openLook(this.lookFirst); return;
      case 'lookopen': a.play('click'); this.openLook(false); return;
      case 'booktab': this.bookTab = id; a.play('tab'); this.renderBook(); return;
      case 'albumview': {
        const src = (prefs.photos || [])[+id]; if (!src) return;
        a.play('click'); this.sheet('photoview', t('album.photo'), `<div class="ph-full"><img src="${src}" alt=""></div><div class="center"><button class="btn big" data-act="booktab" data-id="photos">${t('album.back')}</button></div>`, 'wide');
        return;
      }
      case 'albumclear': b.dataset.act = 'albumclear2'; b.textContent = t('album.clearConfirm'); a.play('error'); return;
      case 'albumclear2': setPref('photos', []); a.play('click'); this.renderBook(); return;
      case 'book': a.play('click'); this.openBook(); return;
      case 'make': game.make(id); this.renderShop(); return;
      case 'collect': game.collect(this.shop, null); this.renderShop(); return;
      case 'sleep': this.closeModal(); game.trySleep(); return;
      case 'help': a.play('click'); this.openHelp(); return;
      case 'menu': a.play('click'); this.openMenu(); return;
      case 'settings': a.play('click'); this.openSettings(); return;
      case 'data': a.play('click'); this.openData(); return;
      case 'sfx': a.init(); a.setSfx(id === '1'); this.soundIcon(); a.play('click'); this.openSettings(); return;
      case 'music': a.init(); a.setMusic(id === '1'); this.soundIcon(); a.play('click'); this.openSettings(); return;
      case 'quality': G.setQuality(id); a.play('click'); this.openSettings(); return;
      case 'shake': setPref('shake', id === '1'); a.play('click'); this.openSettings(); return;
      case 'hints': setPref('hints', id === '1'); a.play('click'); this.openSettings(); return;
      case 'uiscale': setPref('uiScale', +id); document.documentElement.style.setProperty('--ui', +id); a.play('click'); this.openSettings(); return;
      case 'fps': setPref('fps', id === '1'); a.play('click'); this.openSettings(); return;
      case 'give': game.contribute(+id); this.renderCommunity(); return;
      case 'reset': b.dataset.act = 'reset2'; b.textContent = t('set.resetConfirm'); a.play('error'); return;
      case 'reset2': window.__resetPrefs = true; location.reload(); return;
      case 'keys': this.closeModal(); a.play('click'); this.openKeys(); return;
      case 'contrast': setPref('contrast', id === '1'); this.a11y(); a.play('click'); this.openSettings(); return;
      case 'colorblind': setPref('colorblind', id === '1'); this.a11y(); a.play('click'); this.openSettings(); return;
      case 'map': G.minimap.on = id === '1'; setPref('map', G.minimap.on); G.minimap.apply(); a.play('click'); this.openSettings(); return;
      case 'copy': {
        const ta = $('#save-out', this.el.modal); ta.focus(); ta.select();
        const done = () => { b.textContent = t('data.copied'); a.play('click'); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value).then(done, () => { try { document.execCommand('copy'); done(); } catch (err) { /* select-only fallback */ } });
        else { try { document.execCommand('copy'); done(); } catch (err) { /* select-only fallback */ } }
        return;
      }
      case 'download': {
        try {
          const url = URL.createObjectURL(new Blob([$('#save-out', this.el.modal).value], { type: 'text/plain' })), link = document.createElement('a');
          link.href = url; link.download = `meadowlark-farm-day-${G.state.day}.txt`; document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
        } catch (err) { /* downloads can be blocked in embedded frames */ }
        a.play('click'); return;
      }
      case 'import': this.importSave($('#save-in', this.el.modal).value); return;
      case 'save': a.play('click'); this.saveNow(); this.closeModal(); return;
      case 'newfarm': b.dataset.act = 'newfarm2'; b.textContent = t('menu.newConfirm'); a.play('error'); return;
      case 'lang': a.play('click'); setLang(id); return;
      case 'newfarm2': this.modal = null; this.el.modal.className = 'hidden'; this.el.modal.innerHTML = ''; if (this.onTitle) this.onTitle('new'); return;
      default: return;
    }
    if (this.modal === 'market') this.renderMarket();
  }

  // ── title ──────────────────────────────────────────────────────────────────
  showTitle(hasSave) {
    const el = this.el.title; el.className = ''; this.titleHasSave = hasSave;
    this.root.classList.add('titlemode');
    el.innerHTML = `
      <div class="t-lang">${this.langButtons()}<button class="rbtn" data-act="settings" title="${esc(t('menu.settings'))}">${ICON.gear}</button></div>
      <div class="t-wrap">
        <div class="logo"><span class="l1">Meadowlark</span><span class="l2">${this.img('sunflower')}Farm</span></div>
        <p class="tag">${t('title.tag')}</p>
        <div class="t-btns">
          ${hasSave ? `<button class="btn huge" data-act="play">${t('title.continue')}<small>${esc(t('title.saved', { farm: G.game.farmName(), day: G.state.day }))}</small></button><button class="btn big alt" data-act="new">${t('title.new')}</button>` : `<button class="btn huge" data-act="play">${t('title.play')}</button>`}
          <button class="btn big alt" data-act="how">${t('title.how')}</button>
        </div>
        <div class="t-slots"><span>${t('title.farms')}</span>${Array.from({ length: SAVE_SLOTS }, (_, i) => {
          const info = G.game.slotInfo(i);
          return `<button class="${i === G.game.slot() ? 'on' : ''}" data-act="slot" data-id="${i}"><b>${i + 1}</b> ${info ? `${esc(info.farm)} <small>${t('title.slot', { day: info.day, level: info.level })}</small>` : esc(t('title.empty'))}</button>`;
        }).join('')}</div>
      </div>
      <div class="t-sig">${t('sig.by')} <b>${esc(signature())}</b></div>
      <div class="t-ver">v${VERSION}</div>`;
  }
  hideTitle() { this.el.title.className = 'hidden'; this.el.title.innerHTML = ''; this.root.classList.remove('titlemode'); }
}
