// Tiny localisation layer. Every user-facing string lives in src/lang/*.js;
// the game picks a language from the saved preference, the URL (?lang=pt) or the browser.

import en from './lang/en.js';
import pt from './lang/pt.js';
import es from './lang/es.js';
import { SIGNATURE } from './config.js';
import { prefs, setPref } from './prefs.js';

export const LANGS = {
  en: { name: 'English', short: 'EN', locale: 'en-US', dict: en },
  pt: { name: 'Português', short: 'PT', locale: 'pt-BR', dict: pt },
  es: { name: 'Español', short: 'ES', locale: 'es-ES', dict: es },
};
export const LANG_IDS = Object.keys(LANGS);

let cur = 'en';
const subs = [];

function detect() {
  try { const q = new URLSearchParams(location.search).get('lang'); if (q && LANGS[q.slice(0, 2).toLowerCase()]) return q.slice(0, 2).toLowerCase(); } catch (e) { /* ignore */ }
  if (prefs.lang && LANGS[prefs.lang]) return prefs.lang;
  const list = (typeof navigator !== 'undefined' && (navigator.languages || [navigator.language])) || [];
  for (const l of list) { const k = String(l || '').slice(0, 2).toLowerCase(); if (LANGS[k]) return k; }
  return 'en';
}

export const lang = () => cur;
export const locale = () => LANGS[cur].locale;
/** Run `fn(lang)` whenever the language changes. */
export const onLang = (fn) => { subs.push(fn); };
export function setLang(code, remember = true) {
  if (!LANGS[code]) code = 'en';
  const changed = code !== cur; cur = code;
  if (remember) setPref('lang', code);
  if (typeof document !== 'undefined') document.documentElement.lang = LANGS[code].locale;
  if (changed) for (const f of subs) f(code);
}
export function initLang() { cur = detect(); if (typeof document !== 'undefined') document.documentElement.lang = LANGS[cur].locale; return cur; }

/** Translate `key`. Entries are strings with {placeholders} or functions of the variables. */
export function t(key, vars) {
  let s = LANGS[cur].dict[key];
  if (s === undefined) s = en[key];
  if (s === undefined) return key;
  if (typeof s === 'function') return s(vars || {});
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m)) : s;
}
export const has = (key) => LANGS[cur].dict[key] !== undefined || en[key] !== undefined;

export const fmtNum = (n) => Math.round(n).toLocaleString(locale());
export const fmtSecs = (s) => (s >= 60 ? `${Math.floor(s / 60)}m ${Math.round(s % 60)}s` : `${Math.max(0, Math.round(s))}s`);
/** In-game clock label for a fractional hour (0…24): 12-hour in English, 24-hour elsewhere. */
export function fmtClock(h) {
  const hh = Math.floor(h), mm = String(Math.floor(((h - hh) * 60) / 10) * 10).padStart(2, '0');
  return cur === 'en' ? `${((hh + 11) % 12) + 1}:${mm} ${hh < 12 ? 'AM' : 'PM'}` : `${String(hh).padStart(2, '0')}:${mm}`;
}
/** Lower-case the first letter (for item names used in the middle of a sentence). */
export const lc = (s) => String(s).charAt(0).toLowerCase() + String(s).slice(1);

export const itemName = (id) => t('item.' + id);
export const seedsName = (id) => t('seeds.' + id);
export const animalName = (id) => t('animal.' + id);
export const signature = () => (typeof SIGNATURE === 'string' ? SIGNATURE : SIGNATURE[cur] || SIGNATURE.en);
