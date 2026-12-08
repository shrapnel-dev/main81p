// إعدادات عامة للعبة «أسطورة الوادي»
export const CONFIG = {
  dayLengthSeconds: 240,
  startHour: 8,
  walkSpeed: 3.2,
  runSpeed: 6.2,
  jumpVelocity: 6.5,
  gravity: 18,
  playerRadius: 0.35,
  cameraDistance: 6.0,
  cameraHeight: 2.4,
  interactRadius: 2.4,
  saveKey: 'lotv_save_v1',
  settingsKey: 'lotv_settings_v1',
};

export const QUALITY = {
  low:    { pixelRatio: 1,   shadows: false, shadowMapSize: 512,  fogDensity: 0.012 },
  medium: { pixelRatio: 1.5, shadows: true,  shadowMapSize: 1024, fogDensity: 0.008 },
  high:   { pixelRatio: 2,   shadows: true,  shadowMapSize: 2048, fogDensity: 0.005 },
};

export const DEFAULT_SETTINGS = {
  quality: 'medium',
  sound: 'on',
  buttonScale: 100,
  cameraSensitivity: 100,
};

export const ARABIC_DIGITS = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
export function toArabicNumber(n) {
  return String(n).split('').map(ch => ARABIC_DIGITS[+ch] ?? ch).join('');
}
