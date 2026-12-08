// صوت إجرائي بسيط (بدون ملفات خارجية) — موسيقى بمقام الحجاز وأصوات بيئة
export class GameAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.musicTimer = null;
    this.masterGain = null;
    this.windGain = null;
    // مقام الحجاز: دو ريب مي فا صول لا سيب دو
    this.scale = [293.66, 311.13, 329.63, 349.23, 392.0, 440.0, 466.16, 523.25];
  }

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.enabled ? 0.5 : 0;
    this.masterGain.connect(this.ctx.destination);
    this._startWind();
    this._startMusic();
  }

  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }

  setEnabled(on) {
    this.enabled = on;
    if (this.masterGain) {
      this.masterGain.gain.linearRampToValueAtTime(on ? 0.5 : 0, this.ctx.currentTime + 0.3);
    }
  }

  _startWind() {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.4;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 380;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.05;
    src.connect(filter).connect(this.windGain).connect(this.masterGain);
    src.start();
  }

  _pluck(freq, when, dur = 0.9, gainVal = 0.12) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(gainVal, when + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(gain).connect(this.masterGain);
    osc.start(when);
    osc.stop(when + dur + 0.1);
  }

  // لحن بطيء متكرر يوحي بالموسيقى العربية
  _startMusic() {
    const melody = [0, 2, 3, 2, 1, 0, 4, 3, 2, 0, 1, 2, 0, 0, 3, 1];
    let step = 0;
    const beat = 0.85;
    const playNext = () => {
      if (!this.ctx) return;
      const now = this.ctx.currentTime + 0.05;
      const idx = melody[step % melody.length];
      this._pluck(this.scale[idx] / 2, now, 1.6, 0.055);
      if (step % 4 === 0) this._pluck(this.scale[0] / 4, now, 2.4, 0.045);
      step++;
      this.musicTimer = setTimeout(playNext, beat * 1000);
    };
    playNext();
  }

  // مؤثرات
  sfx(type) {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain).connect(this.masterGain);
    switch (type) {
      case 'pickup':
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.15);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
        osc.start(now); osc.stop(now + 0.35);
        break;
      case 'ui':
        osc.type = 'square';
        osc.frequency.value = 620;
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
        osc.start(now); osc.stop(now + 0.15);
        break;
      case 'quest':
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.setValueAtTime(554, now + 0.15);
        osc.frequency.setValueAtTime(659, now + 0.3);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
        osc.start(now); osc.stop(now + 0.75);
        break;
      case 'hit':
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.exponentialRampToValueAtTime(60, now + 0.18);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
        osc.start(now); osc.stop(now + 0.25);
        break;
    }
  }
}
