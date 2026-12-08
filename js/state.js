import { CONFIG, DEFAULT_SETTINGS } from './config.js';

// حالة اللعبة القابلة للحفظ — تُوسَّع بسهولة في المراحل القادمة
export const state = {
  coins: 0,
  reputation: 0,
  health: 100,
  energy: 100,
  timeOfDay: CONFIG.startHour,
  dayNumber: 1,
  questStage: 0,
  flags: {},
  playerPos: { x: 0, y: 0, z: 8 },
  playerYaw: 0,
  tutorialDone: false,
};

export function saveGame() {
  try {
    localStorage.setItem(CONFIG.saveKey, JSON.stringify(state));
    return true;
  } catch (e) { return false; }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(CONFIG.saveKey);
    if (!raw) return false;
    const data = JSON.parse(raw);
    Object.assign(state, data);
    return true;
  } catch (e) { return false; }
}

export function hasSave() {
  try { return !!localStorage.getItem(CONFIG.saveKey); } catch (e) { return false; }
}

export function wipeSave() {
  try { localStorage.removeItem(CONFIG.saveKey); } catch (e) {}
}

// ---------- الإعدادات ----------
export const settings = { ...DEFAULT_SETTINGS };

export function loadSettings() {
  try {
    const raw = localStorage.getItem(CONFIG.settingsKey);
    if (raw) Object.assign(settings, JSON.parse(raw));
  } catch (e) {}
  return settings;
}

export function saveSettings() {
  try { localStorage.setItem(CONFIG.settingsKey, JSON.stringify(settings)); } catch (e) {}
}
