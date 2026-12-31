import { GAME_CONFIG } from '../config.js';
import { World25D } from './world25d.js';
import { Audio } from '../audio.js';

export class Ball25D {
  constructor(scene, ballKey = 'ball_classic') {
    this.scene = scene;
    const p = GAME_CONFIG.pitch;

    this.x = p.centerX;
    this.y = p.centerY;
    this.z = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.spinY = 0;
    this.radius = GAME_CONFIG.physics.ballRadius;

    this.owner = null;
    this.lastTouchedBy = null;
    this.pickupLockTimer = 0;
    this.specialShot = null;
    this.specialTimer = 0;
    this.specialClones = [];
    this.isLive = true;

    // Ground shadow sprite
    this.shadow = scene.add.image(this.x, this.y, 'shadow').setOrigin(0.5, 0.5);
    this.shadow.setDepth(this.y - 2);

    // VFX aura behind ball during special shots
    this.vfxSprite = scene.add.image(this.x, this.y, 'vfx_fire').setOrigin(0.5, 0.5);
    this.vfxSprite.setVisible(false);
    this.vfxSprite.setBlendMode(Phaser.BlendModes.ADD);

    // Main 2D ball sprite
    this.sprite = scene.add.image(this.x, this.y, ballKey).setOrigin(0.5, 0.5);
    this.baseScale = 0.38;
    this.sprite.setScale(this.baseScale);

    // Clone sprites for Twin / Triple Illusion shots
    for (let i = 0; i < 2; i++) {
      const c = scene.add.image(this.x, this.y, ballKey).setOrigin(0.5, 0.5);
      c.setScale(this.baseScale);
      c.setAlpha(0.75);
      c.setVisible(false);
      this.specialClones.push(c);
    }
  }

  reset(x = GAME_CONFIG.pitch.centerX, y = GAME_CONFIG.pitch.centerY, z = 120) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.spinY = 0;
    this.owner = null;
    this.pickupLockTimer = 0.2;
    this.clearSpecial();
    this.isLive = true;
    this.syncVisuals(0);
  }

  clearSpecial() {
    this.specialShot = null;
    this.specialTimer = 0;
    this.vfxSprite.setVisible(false);
    this.sprite.setAlpha(1);
    this.sprite.setScale(this.baseScale);
    for (const c of this.specialClones) c.setVisible(false);
  }

  kick(vx, vy, vz, kicker, specialShotDef = null) {
    this.owner = null;
    this.lastTouchedBy = kicker;
    this.pickupLockTimer = 0.16;
    this.vx = vx;
    this.vy = vy;
    this.vz = vz;
    this.spinY = 0;

    if (specialShotDef) {
      this.specialShot = specialShotDef;
      this.specialTimer = 0;
      this.vfxSprite.setTexture(specialShotDef.vfx || 'vfx_fire');
      this.vfxSprite.setVisible(true);
      this.vfxSprite.setTint(specialShotDef.color || 0xffffff);
      if (specialShotDef.lobZ) this.vz = Math.max(this.vz, specialShotDef.lobZ);
      if (specialShotDef.curveY) this.spinY = specialShotDef.curveY * (vx >= 0 ? 1 : -1);
      if (specialShotDef.clones) {
        for (let i = 0; i < this.specialClones.length; i++) {
          this.specialClones[i].setVisible(i < specialShotDef.clones);
        }
      }
      Audio.play('special_shot');
    } else {
      this.clearSpecial();
    }
  }

  update(dt, weather, onGoal, onOut) {
    if (this.pickupLockTimer > 0) this.pickupLockTimer = Math.max(0, this.pickupLockTimer - dt);

    const p = GAME_CONFIG.pitch;
    const phys = GAME_CONFIG.physics;
    const friction = weather ? weather.getBallFriction() : phys.ballGroundFriction;
    const windX = weather ? weather.windX : 0;
    const windY = weather ? weather.windY : 0;

    if (this.owner) {
      // Ball is NOT rigidly glued: it moves ahead of the dribbling player's stride
      const lead = this.owner.isSprinting ? phys.dribbleLeadSprint : phys.dribbleLeadBase;
      const targetX = this.owner.x + this.owner.facingX * lead;
      const targetY = this.owner.y + this.owner.facingY * 14;
      const lerp = Math.min(1, dt * 16);
      this.x += (targetX - this.x) * lerp;
      this.y += (targetY - this.y) * lerp;
      this.z = Math.max(0, this.owner.z * 0.65);
      this.vx = this.owner.vx;
      this.vy = this.owner.vy;
      this.vz = 0;
      this.clearSpecial();
    } else {
      // Special shot physics modifiers
      let grav = phys.gravityZ;
      if (this.specialShot) {
        this.specialTimer += dt;
        const ss = this.specialShot;
        if (ss.gravityMult) grav *= ss.gravityMult;
        if (ss.accelX) this.vx += Math.sign(this.vx || 1) * ss.accelX * dt;
        if (ss.waveAmp && ss.waveFreq) {
          this.vy += Math.cos(this.specialTimer * ss.waveFreq) * ss.waveAmp * 4.5 * dt;
        }
        if (ss.curveY) {
          this.vy += this.spinY * dt * 1.4;
        }
        if (ss.diveAtGoal && this.specialTimer > 0.45 && this.z > 40) {
          this.vz -= 2200 * dt;
        }
        if (ss.blinkInvisible) {
          this.sprite.setAlpha(Math.sin(this.specialTimer * 22) > 0 ? 0.95 : 0.16);
        }
        if (ss.growScale) {
          const g = 1 + Math.min(1, this.specialTimer * 1.2) * (ss.growScale - 1);
          this.sprite.setScale(this.baseScale * g);
        } else if (ss.shrinkScale) {
          this.sprite.setScale(this.baseScale * ss.shrinkScale);
        }
        if (ss.teleportMid && this.specialTimer > 0.35 && !ss._teleported) {
          ss._teleported = true;
          this.x += Math.sign(this.vx || 1) * 260;
          this.y += (Math.random() - 0.5) * 140;
        }
        // Clear special if slowed down
        if (Math.hypot(this.vx, this.vy) < 160 && this.specialTimer > 0.6) {
          this.clearSpecial();
        }
      }

      // Wind affects airborne ball
      if (this.z > 10) {
        this.vx += windX * dt;
        this.vy += windY * dt;
      }

      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.z += this.vz * dt;
      this.vz -= grav * dt;

      // Ground bounce
      if (this.z <= 0) {
        this.z = 0;
        if (Math.abs(this.vz) > 75) {
          const bMult = this.specialShot && this.specialShot.bounceMult ? this.specialShot.bounceMult : 1.0;
          this.vz = -this.vz * phys.ballBounceZ * bMult;
          if (Math.abs(this.vz) > 150) Audio.play('kick');
        } else {
          this.vz = 0;
        }
        const f = Math.pow(friction, dt * 60);
        this.vx *= f;
        this.vy *= f;
      } else {
        const drag = Math.pow(phys.ballAirDrag, dt * 60);
        this.vx *= drag;
        this.vy *= drag;
      }

      // Top / bottom touchlines
      if (this.y < p.topLine) {
        this.y = p.topLine + 4;
        this.vy = Math.abs(this.vy) * phys.ballBounceWall;
        if (onOut) onOut('touch_top');
      } else if (this.y > p.bottomLine) {
        this.y = p.bottomLine - 4;
        this.vy = -Math.abs(this.vy) * phys.ballBounceWall;
        if (onOut) onOut('touch_bottom');
      }

      // Left / right goal lines & goal detection
      if (this.isLive) {
        const inMouthY = World25D.isWithinGoalMouthY(this.y);
        const postTopY = p.centerY - p.goalDepthY * 0.5;
        const postBotY = p.centerY + p.goalDepthY * 0.5;

        // Check left goal (Japan scores on Turkey)
        if (this.x <= p.leftLine) {
          if (inMouthY && this.z <= p.goalHeightZ) {
            // Check post graze
            if (Math.abs(this.y - postTopY) < 16 || Math.abs(this.y - postBotY) < 16) {
              this.x = p.leftLine + 10;
              this.vx = Math.abs(this.vx) * 0.78;
              this.vy += (this.y < p.centerY ? -140 : 140);
              Audio.play('post');
            } else if (this.z > p.goalHeightZ - 14 && this.z <= p.goalHeightZ + 12) {
              // Crossbar hit!
              this.x = p.leftLine + 10;
              this.vx = Math.abs(this.vx) * 0.72;
              this.vz = Math.abs(this.vz) * 0.6 + 180;
              Audio.play('post');
            } else {
              this.isLive = false;
              if (onGoal) onGoal('japan', Boolean(this.specialShot));
            }
          } else {
            this.x = p.leftLine + 8;
            this.vx = Math.abs(this.vx) * 0.65;
            if (onOut) onOut('left_out');
          }
        }

        // Check right goal (Turkey scores on Japan)
        if (this.x >= p.rightLine) {
          if (inMouthY && this.z <= p.goalHeightZ) {
            if (Math.abs(this.y - postTopY) < 16 || Math.abs(this.y - postBotY) < 16) {
              this.x = p.rightLine - 10;
              this.vx = -Math.abs(this.vx) * 0.78;
              this.vy += (this.y < p.centerY ? -140 : 140);
              Audio.play('post');
            } else if (this.z > p.goalHeightZ - 14 && this.z <= p.goalHeightZ + 12) {
              this.x = p.rightLine - 10;
              this.vx = -Math.abs(this.vx) * 0.72;
              this.vz = Math.abs(this.vz) * 0.6 + 180;
              Audio.play('post');
            } else {
              this.isLive = false;
              if (onGoal) onGoal('turkey', Boolean(this.specialShot));
            }
          } else {
            this.x = p.rightLine - 8;
            this.vx = -Math.abs(this.vx) * 0.65;
            if (onOut) onOut('right_out');
          }
        }
      }
    }

    this.syncVisuals(dt);
  }

  syncVisuals(dt) {
    const proj = World25D.project(this.x, this.y, this.z);
    this.sprite.setPosition(proj.sx, proj.sy);
    this.sprite.setDepth(proj.depth + 6);

    const speed = Math.hypot(this.vx, this.vy);
    this.sprite.rotation += (this.vx >= 0 ? 1 : -1) * speed * dt * 0.015;

    // Shadow shrinks and fades as ball rises in Z
    const zRatio = Math.max(0.28, 1 - this.z / 420);
    this.shadow.setPosition(this.x, this.y + 12);
    this.shadow.setScale(0.36 * proj.scale * zRatio, 0.36 * proj.scale * zRatio);
    this.shadow.setAlpha(0.68 * zRatio);
    this.shadow.setDepth(proj.depth - 4);

    if (this.vfxSprite.visible) {
      this.vfxSprite.setPosition(proj.sx - Math.sign(this.vx || 1) * 14, proj.sy);
      this.vfxSprite.setDepth(proj.depth + 5);
      this.vfxSprite.rotation += dt * 9;
      const pulse = 0.72 + Math.sin(this.specialTimer * 24) * 0.14;
      this.vfxSprite.setScale(pulse * proj.scale);
    }

    // Clone positions for illusion shots
    for (let i = 0; i < this.specialClones.length; i++) {
      const c = this.specialClones[i];
      if (!c.visible) continue;
      const offsetY = (i === 0 ? -56 : 56) * Math.sin(this.specialTimer * 7 + i);
      c.setPosition(proj.sx - 18, proj.sy + offsetY);
      c.setDepth(proj.depth + 4);
      c.rotation = this.sprite.rotation;
    }
  }
}
