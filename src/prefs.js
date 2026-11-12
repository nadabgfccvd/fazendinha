// Player preferences (language, audio, graphics). Stored separately from the save game,
// and never fatal: in a sandboxed frame without storage they simply last for the session.

const KEY = 'meadowlark-prefs';
export const reduceMotion = (() => {
  try { return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
})();
// (people who ask their system for less motion start with camera shake off)
const DEFAULTS = { slot: 0, lang: '', map: true, photos: [], contrast: false, colorblind: false, sfx: true, music: true, sfxVol: 1, musicVol: 1, quality: 'auto', hints: true, shake: !reduceMotion, uiScale: 1, fps: false };

export const prefs = { ...DEFAULTS };
try {
  const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
  if (raw && typeof raw === 'object') { for (const k in DEFAULTS) if (typeof raw[k] === typeof DEFAULTS[k]) prefs[k] = raw[k]; }
  else {
    // migrate the old audio-only preference
    const old = JSON.parse(localStorage.getItem('meadowlark-audio') || 'null');
    if (old) { if (old.sfx === false) prefs.sfx = false; if (old.music === false) prefs.music = false; }
  }
} catch (e) { /* storage unavailable */ }

export function setPref(key, value) {
  prefs[key] = value;
  try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (e) { /* ignore */ }
}
