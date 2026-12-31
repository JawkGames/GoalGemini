import { Save } from './save.js';

// 3-Mode Audio System:
// mode 0 = Müzik + Efektler açık
// mode 1 = Sadece Efektler açık (müzik kapalı)
// mode 2 = Tamamen sessiz
class AudioManager {
  constructor() {
    this.ctx = null;
    this.mode = Save.data.soundMode || 0;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.bgmStyle = 'menu';
    this.unlocked = false;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.unlocked = true;
    if (this.mode === 0) this.startBgm(this.bgmStyle);
  }

  cycleMode() {
    this.mode = (this.mode + 1) % 3;
    Save.data.soundMode = this.mode;
    Save.save();
    if (this.mode === 0) {
      this.startBgm(this.bgmStyle);
    } else {
      this.stopBgm();
    }
    if (this.mode !== 2) this.play('click');
    return this.mode;
  }

  getIconKey() {
    if (this.mode === 0) return 'icon_sound_all';
    if (this.mode === 1) return 'icon_sound_sfx';
    return 'icon_sound_mute';
  }

  canPlaySfx() {
    return this.mode === 0 || this.mode === 1;
  }

  canPlayMusic() {
    return this.mode === 0;
  }

  startBgm(style = 'menu') {
    this.bgmStyle = style;
    this.stopBgm();
    if (!this.canPlayMusic() || !this.ctx) return;

    // Energetic arcade football synth loop
    const menuNotes = [261.6, 329.6, 392.0, 523.2, 392.0, 329.6, 293.7, 349.2];
    const matchNotes = [220.0, 220.0, 261.6, 293.7, 329.6, 293.7, 261.6, 196.0, 220.0, 329.6, 392.0, 440.0, 392.0, 329.6, 293.7, 261.6];
    const notes = style === 'match' ? matchNotes : menuNotes;
    const tempoMs = style === 'match' ? 190 : 280;

    this.bgmTimer = setInterval(() => {
      if (!this.canPlayMusic() || !this.ctx || this.ctx.state !== 'running') return;
      const freq = notes[this.bgmStep % notes.length];
      this.bgmStep++;
      const now = this.ctx.currentTime;

      // Lead synth
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = style === 'match' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (tempoMs / 1000) * 0.85);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + (tempoMs / 1000) * 0.9);

      // Bass pulse every 2 steps
      if (this.bgmStep % 2 === 0) {
        const bass = this.ctx.createOscillator();
        const bg = this.ctx.createGain();
        bass.type = 'sine';
        bass.frequency.setValueAtTime(freq * 0.5, now);
        bg.gain.setValueAtTime(0.055, now);
        bg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        bass.connect(bg);
        bg.connect(this.ctx.destination);
        bass.start(now);
        bass.stop(now + 0.17);
      }
    }, tempoMs);
  }

  stopBgm() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  play(sfxName) {
    if (!this.canPlaySfx()) return;
    if (!this.ctx) this.init();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});

    const now = this.ctx.currentTime;
    const tone = (type, f1, f2, dur, vol = 0.18) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f1, now);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), now + dur);
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start(now);
      o.stop(now + dur + 0.02);
    };

    const noise = (dur, vol = 0.15, filterFreq = 1200) => {
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = filterFreq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(flt);
      flt.connect(g);
      g.connect(this.ctx.destination);
      src.start(now);
    };

    switch (sfxName) {
      case 'click':
        tone('sine', 640, 880, 0.06, 0.12);
        break;
      case 'kick':
        tone('sine', 190, 52, 0.11, 0.28);
        noise(0.05, 0.12, 900);
        break;
      case 'power_kick':
        tone('sawtooth', 260, 48, 0.22, 0.26);
        noise(0.12, 0.2, 1600);
        break;
      case 'special_shot':
        tone('sawtooth', 180, 920, 0.28, 0.22);
        tone('square', 420, 120, 0.36, 0.16);
        noise(0.32, 0.22, 2200);
        break;
      case 'whistle':
        tone('sine', 2750, 2680, 0.28, 0.14);
        tone('sine', 2840, 2790, 0.28, 0.08);
        break;
      case 'goal':
        tone('triangle', 330, 660, 0.18, 0.22);
        setTimeout(() => this.canPlaySfx() && tone('triangle', 440, 880, 0.28, 0.22), 140);
        noise(0.9, 0.22, 800); // crowd roar
        break;
      case 'post':
        tone('triangle', 580, 220, 0.26, 0.26);
        tone('sine', 1120, 620, 0.2, 0.16);
        break;
      case 'tackle':
        tone('sine', 150, 44, 0.14, 0.24);
        noise(0.14, 0.18, 650);
        break;
      case 'catch':
        tone('sine', 220, 95, 0.09, 0.2);
        noise(0.06, 0.14, 1400);
        break;
      case 'jump':
        tone('sine', 240, 520, 0.12, 0.12);
        break;
      case 'stun':
        tone('sine', 780, 320, 0.24, 0.14);
        break;
      case 'thunder':
        noise(0.6, 0.26, 300);
        break;
      default:
        tone('sine', 440, 520, 0.08, 0.1);
    }
  }

  speakTurkish(phrase) {
    if (!this.canPlaySfx()) return;
    try {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(phrase);
        u.lang = 'tr-TR';
        u.rate = 1.15;
        u.pitch = 1.05;
        u.volume = 0.7;
        window.speechSynthesis.speak(u);
      }
    } catch (_) {}
  }
}

export const Audio = new AudioManager();
