import { GAME_CONFIG } from '../config.js';
import { World25D } from './world25d.js';
import { Audio } from '../audio.js';

const DIRECTIONAL_ART = new Set(['special_crescent', 'special_fish', 'special_banana', 'special_lightning',
  'special_meteor', 'special_rocket', 'special_wolf', 'special_rainbow', 'special_eagle']);
const DIRECTIONAL_VFX = new Set(['vfx_fire', 'vfx_meteor', 'vfx_dust']);

export class Ball25D {
  constructor(scene, ballKey = 'ball_classic') {
    this.scene = scene;
    this.defaultBallKey = ballKey;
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
    this.savedVx = 0;
    this.savedVy = 0;
    this.specialClones = [];
    this.isLive = true;

    // Ground shadow sprite
    this.shadow = scene.add.image(this.x, this.y, 'shadow').setOrigin(0.5, 0.5);
    this.shadow.setDepth(this.y - 2);

    // VFX aura behind ball during special shots
    this.vfxSprite = scene.add.image(this.x, this.y, 'vfx_fire').setOrigin(0.5, 0.5);
    this.vfxSprite.setVisible(false);
    // The new rendered effects have real luminous alpha; normal blending
    // preserves their authored hues and avoids an overexposed white blob.

    // Main 2D ball sprite (transforms into special_* sprite during special shots!)
    this.sprite = scene.add.image(this.x, this.y, ballKey).setOrigin(0.5, 0.5);
    this.baseScale = 0.38;
    this.specialScale = 0.58;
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
    this.vfxSprite.setVisible(false).setAlpha(1).setFlipX(false).setRotation(0);
    this.sprite.setTexture(this.defaultBallKey);
    this.sprite.setAlpha(1);
    this.sprite.setFlipX(false);
    this.sprite.setScale(this.baseScale);
    for (const c of this.specialClones) {
      c.setTexture(this.defaultBallKey);
      c.setVisible(false);
    }
  }

  kick(vx, vy, vz, kicker, specialShotDef = null) {
    this.owner = null;
    this.lastTouchedBy = kicker;
    this.pickupLockTimer = 0.16;
    this.vx = vx;
    this.vy = vy;
    this.vz = vz;
    this.spinY = 0;
    this.savedVx = vx;
    this.savedVy = vy;

    if (specialShotDef) {
      this.specialShot = { ...specialShotDef, _stalled: false, _stallDone: false, _zipCount: 0 };
      this.specialTimer = 0;

      // Transform ball into Goal-3 special projectile sprite (NEVER normal ball!)
      const projKey = specialShotDef.ballSprite || 'special_crescent';
      this.sprite.setTexture(projKey);
      this.sprite.setScale(this.specialScale);

      this.vfxSprite.setTexture(specialShotDef.vfx || 'vfx_fire');
      this.vfxSprite.setVisible(true).setAlpha(1).setRotation(0).clearTint();

      if (specialShotDef.lobZ) this.vz = Math.max(this.vz, specialShotDef.lobZ);
      if (specialShotDef.curveY) this.spinY = specialShotDef.curveY * (vx >= 0 ? 1 : -1);
      if (specialShotDef.clones) {
        for (let i = 0; i < this.specialClones.length; i++) {
          this.specialClones[i].setTexture(projKey);
          this.specialClones[i].setScale(this.specialScale * 0.85);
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
      if (this.specialShot) this.clearSpecial();
    } else {
      let grav = phys.gravityZ;
      let skipMove = false;

      if (this.specialShot) {
        this.specialTimer += dt;
        const ss = this.specialShot;

        // 1. Balık Vuruşu (Fish Arc): springs up and down like a leaping fish in arcs!
        if (ss.fishArc) {
          grav = 0;
          this.z = 22 + Math.abs(Math.sin(this.specialTimer * 9.5)) * 128;
          this.vz = Math.cos(this.specialTimer * 9.5) * 320;
        }

        // 2. Muz Vuruşu / Zaman Kırılması (Stall-then-Curve): stops mid-air, spins, then blasts with curve!
        if (ss.stallThenCurve) {
          if (this.specialTimer > 0.16 && this.specialTimer < 0.56) {
            skipMove = true;
            this.z = Math.max(55, this.z);
            this.sprite.rotation += dt * 22;
          } else if (this.specialTimer >= 0.56 && !ss._stallDone) {
            ss._stallDone = true;
            this.vx = this.savedVx * 1.28;
            this.vy = this.savedVy + (ss.curveY ? -Math.sign(this.spinY || 1) * 180 : 0);
            Audio.play('special_shot');
          }
        }

        // 3. Şimşek Vuruşu (Lightning Blink-Zip): vanishes & teleports forward in electric bursts!
        if (ss.lightningBlinkZip) {
          grav *= 0.35;
          const phase = Math.floor(this.specialTimer / 0.18);
          const inPhase = (this.specialTimer % 0.18) / 0.18;
          if (inPhase < 0.36) {
            this.sprite.setAlpha(0.08);
            this.vfxSprite.setAlpha(0.15);
          } else {
            this.sprite.setAlpha(1);
            this.vfxSprite.setAlpha(1);
          }
          if (phase > ss._zipCount && phase <= 4) {
            ss._zipCount = phase;
            this.x += Math.sign(this.vx || 1) * 155;
            this.y += (phase % 2 === 0 ? -42 : 42);
            Audio.play('power_kick');
          }
        }

        if (ss.gravityMult) grav *= ss.gravityMult;
        if (ss.accelX && !skipMove) this.vx += Math.sign(this.vx || 1) * ss.accelX * dt;
        if (ss.waveAmp && ss.waveFreq && !skipMove) {
          this.vy += Math.cos(this.specialTimer * ss.waveFreq) * ss.waveAmp * 4.5 * dt;
        }
        if (ss.curveY && !skipMove) {
          this.vy += this.spinY * dt * 1.55;
        }
        if (ss.diveAtGoal && this.specialTimer > 0.42 && this.z > 30) {
          this.vz -= 2400 * dt;
        }
        if (ss.blinkInvisible) {
          this.sprite.setAlpha(Math.sin(this.specialTimer * 22) > 0 ? 0.95 : 0.14);
        }
        if (ss.growScale) {
          const g = 1 + Math.min(1, this.specialTimer * 1.2) * (ss.growScale - 1);
          this.sprite.setScale(this.specialScale * g);
        } else if (ss.shrinkScale) {
          this.sprite.setScale(this.specialScale * ss.shrinkScale);
        }
        if (ss.teleportMid && this.specialTimer > 0.35 && !ss._teleported) {
          ss._teleported = true;
          this.x += Math.sign(this.vx || 1) * 260;
          this.y += (Math.random() - 0.5) * 140;
        }

        if (!skipMove && Math.hypot(this.vx, this.vy) < 150 && this.specialTimer > 0.9) {
          this.clearSpecial();
        }
      }

      if (!skipMove) {
        if (this.z > 10) {
          this.vx += windX * dt;
          this.vy += windY * dt;
        }
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        if (!(this.specialShot && this.specialShot.fishArc)) {
          this.z += this.vz * dt;
          this.vz -= grav * dt;
        }
      }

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
      } else if (!skipMove) {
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

        if (this.x <= p.leftLine) {
          if (inMouthY && this.z <= p.goalHeightZ) {
            if (Math.abs(this.y - postTopY) < 16 || Math.abs(this.y - postBotY) < 16) {
              this.x = p.leftLine + 10;
              this.vx = Math.abs(this.vx) * 0.78;
              this.vy += (this.y < p.centerY ? -140 : 140);
              Audio.play('post');
            } else if (this.z > p.goalHeightZ - 14 && this.z <= p.goalHeightZ + 12) {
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

    if (this.specialShot && (this.specialShot.directionalSprite || DIRECTIONAL_ART.has(this.sprite.texture.key))) {
      // Orient directional projectiles (fish, rocket, eagle, wolf, crescent, lightning) toward velocity!
      this.sprite.setFlipX(this.vx < 0);
      const pitchAng = Math.atan2(-this.vz * 0.35 + this.vy * 0.35, Math.abs(this.vx) + 120);
      if (!(this.specialShot.stallThenCurve && this.specialTimer > 0.16 && this.specialTimer < 0.56)) {
        this.sprite.rotation = (this.vx < 0 ? -1 : 1) * Math.max(-0.55, Math.min(0.55, pitchAng));
      }
    } else {
      this.sprite.setFlipX(false);
      const speed = Math.hypot(this.vx, this.vy);
      this.sprite.rotation += (this.vx >= 0 ? 1 : -1) * speed * dt * 0.016;
    }

    // Shadow shrinks and fades as ball rises in Z
    const zRatio = Math.max(0.28, 1 - this.z / 420);
    this.shadow.setPosition(this.x, this.y + 12);
    this.shadow.setScale(0.36 * proj.scale * zRatio, 0.36 * proj.scale * zRatio);
    this.shadow.setAlpha(0.68 * zRatio);
    this.shadow.setDepth(proj.depth - 4);

    if (this.vfxSprite.visible) {
      this.vfxSprite.setPosition(proj.sx - Math.sign(this.vx || 1) * 14, proj.sy);
      this.vfxSprite.setDepth(proj.depth + 5);
      if (DIRECTIONAL_VFX.has(this.vfxSprite.texture.key)) {
        this.vfxSprite.setFlipX(this.vx < 0);
        this.vfxSprite.rotation = this.sprite.rotation;
      } else {
        this.vfxSprite.setFlipX(false);
        this.vfxSprite.rotation += dt * 3.6;
      }
      const pulse = 0.64 + Math.sin(this.specialTimer * 18) * 0.09;
      this.vfxSprite.setScale(pulse * proj.scale);
    }

    for (let i = 0; i < this.specialClones.length; i++) {
      const c = this.specialClones[i];
      if (!c.visible) continue;
      const offsetY = (i === 0 ? -56 : 56) * Math.sin(this.specialTimer * 7 + i);
      c.setPosition(proj.sx - 18, proj.sy + offsetY);
      c.setDepth(proj.depth + 4);
      c.rotation = this.sprite.rotation;
      c.setFlipX(this.sprite.flipX);
    }
  }
}
