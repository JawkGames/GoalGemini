import { GAME_CONFIG } from '../config.js';
import { World25D } from '../physics/world25d.js';
import { Audio } from '../audio.js';

export class Footballer {
  constructor(scene, data, slotIndex, teamSide) {
    this.scene = scene;
    this.data = data;
    this.id = data.id;
    this.name = data.name;
    this.number = data.number;
    this.role = data.role;
    this.team = data.team; // 'turkey' | 'japan'
    this.teamSide = teamSide; // 'left' (attacks right) | 'right' (attacks left)
    this.slotIndex = slotIndex;
    this.isGK = data.role === 'GK';
    this.isUserControlled = false;

    // 2.5D state
    this.x = GAME_CONFIG.pitch.centerX;
    this.y = GAME_CONFIG.pitch.centerY;
    this.z = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.facingX = teamSide === 'left' ? 1 : -1;
    this.facingY = 0;

    // Gameplay meters
    this.stamina = 100;
    this.maxStamina = 100;
    this.gkStamina = 100;
    this.energy = 35; // special shot meter
    this.morale = 80;
    this.isSprinting = false;
    this.sprintLevel = 0;

    // Action state machine
    this.state = 'idle'; // idle|run|sprint|dribble|kick|special_kick|jump|slide|shoulder|stunned|dive|catch
    this.stateTimer = 0;
    this.actionCooldown = 0;
    this.slowTimer = 0;
    this.animTimer = 0;

    // Visuals (100% 2D sprites, NO Phaser Graphics)
    this.baseSpriteScale = 0.62;
    this.bodyScaleX = data.bodyScale?.x || 1.0;
    this.bodyScaleY = data.bodyScale?.y || 1.0;

    this.shadow = scene.add.image(this.x, this.y, 'shadow').setOrigin(0.5, 0.5);
    this.captainRing = scene.add.image(this.x, this.y, 'captain_ring').setOrigin(0.5, 0.5).setVisible(false);

    this.sprite = scene.add.sprite(this.x, this.y, data.sheet, this.isGK ? 0 : 4);
    this.sprite.setOrigin(0.5, 0.94);

    // Dizzy stars when stunned
    this.starsSprite = scene.add.image(this.x, this.y - 120, 'vfx_stars').setOrigin(0.5).setVisible(false);

    // Floating crisp name & number label
    const labelColor = this.team === 'turkey' ? '#ffe8e8' : '#e0f0ff';
    this.nameText = scene.add.text(this.x, this.y - 140, `${this.number} ${this.name}`, {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '18px',
      fontStyle: '800',
      color: labelColor,
      stroke: '#0a1222',
      strokeThickness: 5
    }).setOrigin(0.5, 1);

    // Speech bubble text for teammate callouts
    this.speechText = scene.add.text(this.x, this.y - 168, '', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '17px',
      fontStyle: '800',
      color: '#102038',
      backgroundColor: '#fffbe6',
      padding: { x: 8, y: 4 }
    }).setOrigin(0.5, 1).setVisible(false);
    this.speechTimer = 0;
  }

  setPosition(x, y, z = 0) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.syncVisuals(0);
  }

  say(phrase, duration = 1.6) {
    this.speechText.setText(phrase);
    this.speechText.setVisible(true);
    this.speechTimer = duration;
  }

  getMoveSpeed(weather, comebackActive = false) {
    const statFactor = 0.78 + (this.data.stats.speed / 100) * 0.44;
    let spd = GAME_CONFIG.physics.playerBaseSpeed * statFactor;
    if (this.sprintLevel === 1 && this.stamina > 8) spd *= GAME_CONFIG.physics.sprintMult;
    else if (this.sprintLevel === 2 && this.stamina > 15) spd *= GAME_CONFIG.physics.hyperSprintMult;
    if (this.slowTimer > 0) spd *= 0.6;
    if (weather) spd *= weather.getPlayerSpeedMult();
    if (comebackActive && this.team === 'turkey') spd *= 1.12;
    return spd;
  }

  startJump() {
    if (this.z > 2 || this.state === 'stunned') return false;
    const jumpBonus = 0.85 + (this.data.stats.jump / 100) * 0.32;
    this.vz = GAME_CONFIG.physics.jumpVelZ * jumpBonus;
    this.state = 'jump';
    this.stateTimer = 0.55;
    Audio.play('jump');
    return true;
  }

  startSlideTackle() {
    if (this.state === 'stunned' || this.actionCooldown > 0 || this.z > 8) return false;
    this.state = 'slide';
    this.stateTimer = GAME_CONFIG.physics.slideDuration;
    this.actionCooldown = 0.75;
    const mag = Math.hypot(this.facingX, this.facingY) || 1;
    this.vx = (this.facingX / mag) * GAME_CONFIG.physics.slideSpeed;
    this.vy = (this.facingY / mag) * GAME_CONFIG.physics.slideSpeed * 0.7;
    Audio.play('tackle');
    this.spawnDust();
    return true;
  }

  startShoulderBarge() {
    if (this.state === 'stunned' || this.actionCooldown > 0) return false;
    this.state = 'shoulder';
    this.stateTimer = GAME_CONFIG.physics.shoulderDuration;
    this.actionCooldown = 0.6;
    const mag = Math.hypot(this.facingX, this.facingY) || 1;
    this.vx = (this.facingX / mag) * GAME_CONFIG.physics.shoulderSpeed;
    this.vy = (this.facingY / mag) * GAME_CONFIG.physics.shoulderSpeed * 0.7;
    Audio.play('tackle');
    return true;
  }

  applyKnockback(fromX, fromY, power = 1.0) {
    const weightResist = 0.6 + (this.data.stats.weight / 100) * 0.7;
    const knock = (360 * power) / weightResist;
    const ang = Math.atan2(this.y - fromY, this.x - fromX);
    this.vx = Math.cos(ang) * knock;
    this.vy = Math.sin(ang) * knock * 0.6;
    this.vz = Math.min(380, 190 * power / weightResist);
    this.state = 'stunned';
    this.stateTimer = GAME_CONFIG.physics.stunDuration;
    Audio.play('stun');

    // Comic impact starburst VFX
    const proj = World25D.project(this.x, this.y, this.z + 45);
    const fx = this.scene.add.image(proj.sx, proj.sy, 'vfx_impact').setDepth(proj.depth + 20).setScale(0.75);
    this.scene.tweens.add({
      targets: fx,
      scale: 1.35,
      alpha: 0,
      duration: 280,
      onComplete: () => fx.destroy()
    });
  }

  spawnDust() {
    const proj = World25D.project(this.x, this.y, 4);
    const d = this.scene.add.image(proj.sx, proj.sy, 'vfx_dust').setDepth(proj.depth - 1).setScale(0.6).setAlpha(0.8);
    this.scene.tweens.add({
      targets: d,
      scale: 1.25,
      alpha: 0,
      y: proj.sy - 14,
      duration: 340,
      onComplete: () => d.destroy()
    });
  }

  update(dt, moveX, moveY, sprintLevel, weather, comebackActive = false) {
    if (this.actionCooldown > 0) this.actionCooldown = Math.max(0, this.actionCooldown - dt);
    if (this.slowTimer > 0) this.slowTimer = Math.max(0, this.slowTimer - dt);
    if (this.speechTimer > 0) {
      this.speechTimer -= dt;
      if (this.speechTimer <= 0) this.speechText.setVisible(false);
    }

    // Passive energy & stamina regen
    this.energy = Math.min(GAME_CONFIG.match.specialEnergyMax, this.energy + GAME_CONFIG.match.energyPassivePerSec * dt * (comebackActive && this.team === 'turkey' ? 1.4 : 1));
    if (this.isGK) this.gkStamina = Math.min(100, this.gkStamina + 4.5 * dt);

    const lockedState = ['slide', 'shoulder', 'stunned', 'kick', 'special_kick', 'dive'].includes(this.state);
    if (lockedState) {
      this.stateTimer -= dt;
      this.vx *= Math.pow(0.92, dt * 60);
      this.vy *= Math.pow(0.92, dt * 60);
      if (this.stateTimer <= 0) {
        this.state = 'idle';
      }
    } else {
      const mag = Math.hypot(moveX, moveY);
      this.sprintLevel = mag > 0.2 ? sprintLevel : 0;
      this.isSprinting = this.sprintLevel > 0 && this.stamina > 8;

      if (mag > 0.1) {
        const spd = this.getMoveSpeed(weather, comebackActive);
        this.vx = (moveX / mag) * spd * Math.min(1, mag);
        this.vy = (moveY / mag) * spd * 0.78 * Math.min(1, mag);
        this.facingX = moveX / mag;
        this.facingY = moveY / mag;
        if (this.z <= 2) {
          this.state = this.isSprinting ? 'sprint' : 'run';
        }
        if (this.isSprinting) {
          this.stamina = Math.max(0, this.stamina - (this.sprintLevel === 2 ? 22 : 13) * dt);
        } else {
          this.stamina = Math.min(this.maxStamina, this.stamina + 6 * dt);
        }
      } else {
        this.vx *= Math.pow(0.75, dt * 60);
        this.vy *= Math.pow(0.75, dt * 60);
        if (this.z <= 2) this.state = 'idle';
        this.stamina = Math.min(this.maxStamina, this.stamina + 14 * dt);
      }
    }

    // Apply 2.5D movement
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Z gravity
    if (this.z > 0 || this.vz > 0) {
      this.z += this.vz * dt;
      this.vz -= GAME_CONFIG.physics.gravityZ * dt;
      if (this.z <= 0) {
        this.z = 0;
        this.vz = 0;
        if (this.state === 'jump') this.state = 'idle';
      }
    }

    // Clamp to pitch
    const clamped = World25D.clampToPitch(this.x, this.y, this.isGK ? 10 : 12, 14);
    this.x = clamped.x;
    this.y = clamped.y;

    this.animTimer += dt;
    this.syncVisuals(dt);
  }

  selectFrame() {
    if (this.isGK) {
      if (this.state === 'stunned') return 7;
      if (this.state === 'dive') return 4;
      if (this.state === 'kick' || this.state === 'special_kick') return 6;
      if (this.state === 'catch') return 3;
      if (this.z > 14) return 5;
      if (Math.hypot(this.vx, this.vy) > 40) return Math.floor(this.animTimer * 6) % 2;
      return 0;
    }

    // Outfield 12-frame sheet mapping:
    // 0..3: run/sprint frames, 4: idle, 5: dribble, 6: kick, 7: special/volley kick,
    // 8: jump, 9: slide, 10: shoulder, 11: stunned
    if (this.state === 'stunned') return 11;
    if (this.state === 'slide') return 9;
    if (this.state === 'shoulder') return 10;
    if (this.state === 'special_kick') return 7;
    if (this.state === 'kick') return 6;
    if (this.z > 12) return 8;
    if (this.state === 'sprint') return Math.floor(this.animTimer * 12) % 4;
    if (this.state === 'run') return Math.floor(this.animTimer * 8) % 3;
    return 4;
  }

  syncVisuals(dt) {
    const proj = World25D.project(this.x, this.y, this.z);
    const sx = this.baseSpriteScale * proj.scale * this.bodyScaleX;
    const sy = this.baseSpriteScale * proj.scale * this.bodyScaleY;

    this.sprite.setPosition(proj.sx, proj.sy);
    this.sprite.setScale(sx, sy);
    this.sprite.setFlipX(this.facingX < -0.05);
    this.sprite.setFrame(this.selectFrame());
    this.sprite.setDepth(proj.depth + 2);

    // Shadow stays on ground (z=0)
    const zShrink = Math.max(0.45, 1 - this.z / 380);
    this.shadow.setPosition(this.x, this.y + 4);
    this.shadow.setScale(0.62 * proj.scale * zShrink, 0.56 * proj.scale * zShrink);
    this.shadow.setAlpha(0.62 * zShrink);
    this.shadow.setDepth(proj.depth - 3);

    // Captain golden ground ring
    this.captainRing.setVisible(this.isUserControlled);
    if (this.isUserControlled) {
      this.captainRing.setPosition(this.x, this.y + 6);
      this.captainRing.setScale(0.75 * proj.scale);
      this.captainRing.setDepth(proj.depth - 2);
    }

    // Dizzy stars when stunned
    this.starsSprite.setVisible(this.state === 'stunned');
    if (this.state === 'stunned') {
      this.starsSprite.setPosition(proj.sx, proj.sy - 130 * sy);
      this.starsSprite.setDepth(proj.depth + 10);
      this.starsSprite.setScale(0.65 * proj.scale);
    }

    // Name label
    this.nameText.setPosition(proj.sx, proj.sy - 132 * proj.scale);
    this.nameText.setDepth(proj.depth + 12);
    this.nameText.setAlpha(this.isUserControlled ? 1.0 : 0.78);

    if (this.speechText.visible) {
      this.speechText.setPosition(proj.sx, proj.sy - 158 * proj.scale);
      this.speechText.setDepth(proj.depth + 20);
    }
  }
}
