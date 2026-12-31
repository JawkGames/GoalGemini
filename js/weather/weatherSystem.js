import { GAME_CONFIG } from '../config.js';
import { Audio } from '../audio.js';

// Dynamic match weather system (sunny -> rain -> wind -> snow -> storm)
export class WeatherSystem {
  constructor(scene, mode = 'dynamic') {
    this.scene = scene;
    this.mode = mode;
    this.current = mode === 'dynamic' ? 'sunny' : mode;
    this.changeTimer = 32;
    this.windX = 0;
    this.windY = 0;
    this.drops = [];

    // Lightweight sprite-based weather particles (uses dust/ice sprites)
    for (let i = 0; i < 28; i++) {
      const p = scene.add.image(Math.random() * 1920, Math.random() * 1080, 'vfx_dust')
        .setScrollFactor(0).setDepth(4200).setVisible(false);
      this.drops.push({ sprite: p, speedY: 420 + Math.random() * 260, speedX: -90 - Math.random() * 80 });
    }
    this.applyWeather(this.current);
  }

  applyWeather(type) {
    this.current = type;
    if (type === 'sunny') {
      this.windX = 0; this.windY = 0;
    } else if (type === 'rain') {
      this.windX = -60; this.windY = 20;
    } else if (type === 'wind') {
      this.windX = -190; this.windY = 65;
    } else if (type === 'snow') {
      this.windX = -40; this.windY = 15;
    } else if (type === 'storm') {
      this.windX = -220; this.windY = 85;
      Audio.play('thunder');
    }

    const active = type !== 'sunny';
    for (const d of this.drops) {
      d.sprite.setVisible(active);
      if (type === 'rain' || type === 'storm') {
        d.sprite.setTint(0x99ddff).setScale(0.08, 0.34).setAlpha(0.55);
      } else if (type === 'snow') {
        d.sprite.setTint(0xffffff).setScale(0.14, 0.14).setAlpha(0.75);
      } else if (type === 'wind') {
        d.sprite.setTint(0xd8ffe8).setScale(0.26, 0.08).setAlpha(0.35);
      }
    }
  }

  getBallFriction() {
    if (this.current === 'rain' || this.current === 'storm') return 0.99; // slippery
    if (this.current === 'snow') return 0.968; // heavy
    return GAME_CONFIG.physics.ballGroundFriction;
  }

  getPlayerSpeedMult() {
    if (this.current === 'snow') return 0.92;
    if (this.current === 'storm') return 0.95;
    return 1.0;
  }

  update(dt) {
    if (this.mode === 'dynamic') {
      this.changeTimer -= dt;
      if (this.changeTimer <= 0) {
        this.changeTimer = 35 + Math.random() * 20;
        const cycle = ['sunny', 'rain', 'wind', 'storm', 'sunny'];
        const next = cycle[(cycle.indexOf(this.current) + 1) % cycle.length];
        this.applyWeather(next);
      }
    }

    if (this.current === 'sunny') return;
    for (const d of this.drops) {
      const s = d.sprite;
      const mult = this.current === 'snow' ? 0.35 : 1.0;
      s.x += d.speedX * mult * dt;
      s.y += d.speedY * mult * dt;
      if (s.y > 1100) { s.y = -20; s.x = Math.random() * 2100; }
      if (s.x < -30) { s.x = 1950; }
    }
  }
}
