// Profili dei piloti. Solo i nomi in PROFILES sono ammessi: qualsiasi altro nome nei dati salvati viene ignorato.
import { randomSalt, pinHash, timingSafeEqual } from './security.js';

export const PROFILES = ['Giovanni', 'Simone'];
export const PROFILES_KEY = 'tg.profiles.v1';
const blank = () => ({ pin: null, vehicle: '', openApp: false, fails: 0, lockUntil: 0 });

export function loadProfiles(storage = localStorage) {
  let raw = {};
  try { raw = JSON.parse(storage.getItem(PROFILES_KEY)) || {}; } catch (_) { /* dati corrotti: si riparte da zero */ }
  const out = {};
  for (const n of PROFILES) {
    const p = { ...blank(), ...(raw[n] && typeof raw[n] === 'object' ? raw[n] : {}) };
    if (!(p.pin && typeof p.pin.salt === 'string' && typeof p.pin.hash === 'string')) p.pin = null;
    out[n] = p;
  }
  return out;
}
export function saveProfiles(p, storage = localStorage) {
  storage.setItem(PROFILES_KEY, JSON.stringify(p));
}

export const validPin = (pin) => /^[0-9]{6,10}$/.test(pin); // nuovi PIN: 6-10 cifre
const legacyPin = (pin) => /^[0-9]{4,10}$/.test(pin); // in verifica restano accettati i vecchi PIN da 4 cifre

export async function setPin(name, pin, storage = localStorage) {
  if (!PROFILES.includes(name) || !validPin(pin)) throw new Error('PIN non valido: servono da 6 a 10 cifre');
  const all = loadProfiles(storage);
  const salt = randomSalt();
  all[name].pin = { salt, hash: await pinHash(pin, salt) };
  all[name].fails = 0;
  all[name].lockUntil = 0;
  saveProfiles(all, storage);
}
export function removePin(name, storage = localStorage) {
  const all = loadProfiles(storage);
  all[name].pin = null;
  saveProfiles(all, storage);
}

/** Dopo 5 errori consecutivi il profilo si blocca: 30 s, poi raddoppia a ogni errore (max 15 minuti). */
export async function checkPin(name, pin, storage = localStorage, now = Date.now()) {
  const all = loadProfiles(storage);
  const p = all[name];
  if (!p || !p.pin) return { ok: true };
  if (p.lockUntil > now) return { ok: false, lockedSeconds: Math.ceil((p.lockUntil - now) / 1000) };
  const ok = legacyPin(pin) && timingSafeEqual(await pinHash(pin, p.pin.salt), p.pin.hash);
  if (ok) {
    p.fails = 0;
    p.lockUntil = 0;
    saveProfiles(all, storage);
    return { ok: true };
  }
  p.fails += 1;
  if (p.fails >= 5) p.lockUntil = now + Math.min(15 * 60, 30 * 2 ** (p.fails - 5)) * 1000;
  saveProfiles(all, storage);
  return { ok: false, lockedSeconds: p.lockUntil > now ? Math.ceil((p.lockUntil - now) / 1000) : 0, remaining: Math.max(0, 5 - p.fails) };
}
