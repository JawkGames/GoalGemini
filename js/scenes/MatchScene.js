import { GAME_CONFIG } from '../config.js';
import { I18n } from '../i18n.js';
import { Audio } from '../audio.js';
import { Save } from '../save.js';
import { createTopRightUtilityBar } from '../ui/topBar.js';
import { TURKEY_PLAYERS } from '../../data/players/turkey.js';
import { JAPAN_PLAYERS } from '../../data/players/japan.js';
import { FORMATIONS } from '../../data/formations/formations.js';
import { SPECIAL_SHOTS } from '../../data/specialShots/shots.js';
import { World25D } from '../physics/world25d.js';
import { Ball25D } from '../physics/ball.js';
import { Footballer } from '../player/footballer.js';
import { InputManager } from '../controls/inputManager.js';
import { TeamAI } from '../ai/teamAI.js';
import { WeatherSystem } from '../weather/weatherSystem.js';

export class MatchScene extends Phaser.Scene {
  constructor() {
    super('MatchScene');
  }

  init(data) {
    this.mode = data?.mode || 'quick';
  }

  create() {
    Audio.startBgm('match');
    const p = GAME_CONFIG.pitch;

    // World & Camera bounds
    this.cameras.main.setBounds(0, 0, p.worldWidth, p.worldHeight);
    this.cameras.main.setBackgroundColor('#0c2818');

    // 1. Parallax Stadium Stands Backdrop (upper area)
    this.stands1 = this.add.image(1050, 200, 'pro_stands').setDisplaySize(2200, 420).setScrollFactor(0.45, 1).setDepth(-50);
    this.stands2 = this.add.image(3150, 200, 'pro_stands').setDisplaySize(2200, 420).setScrollFactor(0.45, 1).setDepth(-50);

    // 2. Wide Lush 2.5D Turf Pitch
    this.turf = this.add.image(p.centerX, 660, 'turf_pro').setDisplaySize(p.worldWidth, 760).setDepth(-20);

    // 3. Exact-perspective 2.5D Split-Layer Left & Right Goals aligned flush to leftLine / rightLine
    // Back layer sits behind players/ball inside the goal mouth; front layer sits in front of them!
    const backDepth = p.centerY - p.goalDepthY * 0.5 - 2;
    const frontDepth = p.centerY + p.goalDepthY * 0.5 + 24;
    this.leftGoalBack = this.add.image(p.leftLine, p.centerY, 'goal_left_back')
      .setOrigin(160 / 220, 290 / 440).setDepth(backDepth);
    this.leftGoalFront = this.add.image(p.leftLine, p.centerY, 'goal_left_front')
      .setOrigin(160 / 220, 290 / 440).setDepth(frontDepth);

    this.rightGoalBack = this.add.image(p.rightLine, p.centerY, 'goal_right_back')
      .setOrigin(60 / 220, 290 / 440).setDepth(backDepth);
    this.rightGoalFront = this.add.image(p.rightLine, p.centerY, 'goal_right_front')
      .setOrigin(60 / 220, 290 / 440).setDepth(frontDepth);

    // 4. Match state
    this.scoreTR = 0;
    this.scoreJP = 0;
    this.specialGoalsTR = 0;
    this.half = 1;
    this.halfDuration = Save.data.halfDurationSec || GAME_CONFIG.match.halfDurationSec;
    this.timeLeft = this.halfDuration;
    this.matchElapsed = 0;
    this.isPaused = false;
    this.isGoalFreeze = false;
    this.isMatchOver = false;

    // 5. Weather
    this.weather = new WeatherSystem(this, Save.data.selectedWeather || 'dynamic');

    // 6. Ball
    this.ball = new Ball25D(this, Save.data.selectedBall || 'ball_classic');

    // 7. Spawn 6v6 Teams (Turkey left, Japan right)
    this.players = [];
    this.spawnTeams();

    // 8. Controls & AI
    this.inputMgr = new InputManager(this);
    this.ai = new TeamAI(this);

    // 9. Match HUD & Top Bar
    this.buildHUD();
    createTopRightUtilityBar(this, {
      showCoins: false,
      showPause: true,
      onPause: () => this.togglePause()
    });

    // Keyboard pause shortcut
    this.input.keyboard.on('keydown-ESC', () => this.togglePause());
    this.input.keyboard.on('keydown-P', () => this.togglePause());

    // Initial Kickoff
    this.resetKickoff('turkey');
    this.showBanner(I18n.t('hud.kickoff'), 0x44ff99, 1100);
    Audio.play('whistle');
  }

  spawnTeams() {
    const formationId = Save.data.selectedFormation || '2-2-1';
    const form = FORMATIONS[formationId] || FORMATIONS['2-2-1'];

    // Pick Turkey 6 (GK Demir + captain + 4 outfield)
    const capId = Save.data.selectedCaptainId || 'tr_06';
    const capData = TURKEY_PLAYERS.find(p => p.id === capId && p.role !== 'GK') || TURKEY_PLAYERS[5];
    const trGK = TURKEY_PLAYERS[0];
    const trOthers = TURKEY_PLAYERS.filter(p => p.role !== 'GK' && p.id !== capData.id).slice(0, 4);
    const trSix = [trGK, ...trOthers, capData];

    // Pick Japan 6 (GK Kenji + 5 outfield)
    const jpSix = JAPAN_PLAYERS.slice(0, 6);

    trSix.forEach((pd, i) => {
      const f = new Footballer(this, pd, i, 'left');
      if (pd.id === capData.id) {
        f.isUserControlled = true;
        this.captain = f;
      }
      this.players.push(f);
    });

    jpSix.forEach((pd, i) => {
      const f = new Footballer(this, pd, i, 'right');
      this.players.push(f);
    });

    this.positionTeamsForKickoff(formationId);
  }

  positionTeamsForKickoff(formationId) {
    const p = GAME_CONFIG.pitch;
    const form = FORMATIONS[formationId] || FORMATIONS['2-2-1'];
    const pitchW = p.rightLine - p.leftLine;
    const pitchH = p.bottomLine - p.topLine;

    for (const pl of this.players) {
      const slot = form.slots[pl.slotIndex] || form.slots[0];
      const normX = pl.teamSide === 'left' ? slot.x * 0.65 : 1 - slot.x * 0.65;
      pl.setPosition(p.leftLine + normX * pitchW, p.topLine + slot.y * pitchH, 0);
      pl.state = 'idle';
      pl.stateTimer = 0;
      pl.facingX = pl.teamSide === 'left' ? 1 : -1;
    }
  }

  resetKickoff(kickoffTeam = 'turkey') {
    const p = GAME_CONFIG.pitch;
    this.positionTeamsForKickoff(Save.data.selectedFormation || '2-2-1');
    this.ball.reset(p.centerX, p.centerY, 100);
    this.leftGoalBack.setTexture('goal_left_back');
    this.leftGoalFront.setTexture('goal_left_front');
    this.rightGoalBack.setTexture('goal_right_back');
    this.rightGoalFront.setTexture('goal_right_front');
    this.isGoalFreeze = false;
    this.goalCameraSide = null;
  }

  buildHUD() {
    const d = 5500;
    // Top-center scoreboard
    this.add.rectangle(960, 52, 540, 74, 0x09162b, 0.88).setScrollFactor(0).setDepth(d).setStrokeStyle(3, 0xffd24c);
    this.add.image(742, 52, 'flag_tr').setScrollFactor(0).setDepth(d + 1).setScale(0.56);
    this.add.image(1178, 52, 'flag_jp').setScrollFactor(0).setDepth(d + 1).setScale(0.56);

    this.scoreText = this.add.text(960, 42, 'TR  0 - 0  JP', {
      fontFamily: 'system-ui, sans-serif', fontSize: '36px', fontStyle: '900',
      color: '#ffffff', stroke: '#040a14', strokeThickness: 6
    }).setOrigin(0.5).setScrollFactor(0).setDepth(d + 1);

    this.timerText = this.add.text(960, 76, '1. DEVRE • 01:30', {
      fontFamily: 'system-ui, sans-serif', fontSize: '18px', fontStyle: '800', color: '#ffe47a'
    }).setOrigin(0.5).setScrollFactor(0).setDepth(d + 1);

    // Weather badge
    this.add.image(894, 109, 'icon_weather').setDisplaySize(27, 27).setScrollFactor(0).setDepth(d + 2);
    this.weatherText = this.add.text(960, 108, 'Güneşli', {
      fontFamily: 'system-ui, sans-serif', fontSize: '16px', fontStyle: '800',
      color: '#d8f0ff', backgroundColor: '#0c1c36', padding: { x: 10, y: 3 }
    }).setOrigin(0.5).setScrollFactor(0).setDepth(d + 1);

    // Captain HUD (top-left: portrait + name + Stamina & Special Energy bars)
    this.add.rectangle(230, 74, 410, 114, 0x09162b, 0.84).setScrollFactor(0).setDepth(d).setStrokeStyle(3, 0x4ca6ff);
    this.add.image(84, 74, this.captain.data.portrait).setScrollFactor(0).setDepth(d + 1).setScale(0.42);
    this.add.text(146, 30, `#${this.captain.number} ${this.captain.name}`, {
      fontFamily: 'system-ui, sans-serif', fontSize: '22px', fontStyle: '900', color: '#ffffff'
    }).setScrollFactor(0).setDepth(d + 1);

    // Stamina bar
    this.add.rectangle(278, 70, 264, 16, 0x1a2840).setScrollFactor(0).setDepth(d + 1);
    this.staminaBar = this.add.rectangle(146, 70, 264, 14, 0x38e882).setOrigin(0, 0.5).setScrollFactor(0).setDepth(d + 2);

    // Special Energy bar
    this.add.rectangle(278, 98, 264, 18, 0x1a2840).setScrollFactor(0).setDepth(d + 1);
    this.energyBar = this.add.rectangle(146, 98, 120, 16, 0xffaa22).setOrigin(0, 0.5).setScrollFactor(0).setDepth(d + 2);
    this.add.image(159, 98, 'icon_special').setDisplaySize(24, 24).setScrollFactor(0).setDepth(d + 3);
    this.energyLabel = this.add.text(278, 98, 'ÖZEL ŞUT', {
      fontFamily: 'system-ui, sans-serif', fontSize: '13px', fontStyle: '900', color: '#ffffff'
    }).setOrigin(0.5).setScrollFactor(0).setDepth(d + 3);

    // Compact Mini Radar (bottom-center)
    this.radarBg = this.add.rectangle(960, 1005, 320, 96, 0x0c361d, 0.82)
      .setScrollFactor(0).setDepth(d).setStrokeStyle(2, 0xffffff, 0.7);
    this.radarDots = this.players.map(pl =>
      this.add.circle(960, 1005, pl.isUserControlled ? 6 : 4.5, pl.team === 'turkey' ? 0xff3b4b : 0x3b8bff)
        .setScrollFactor(0).setDepth(d + 1)
    );
    this.radarBall = this.add.circle(960, 1005, 4.5, 0xffee44).setScrollFactor(0).setDepth(d + 2);
  }

  showBanner(text, colorHex = 0xffe066, duration = 1500) {
    const t = this.add.text(960, 320, text, {
      fontFamily: 'system-ui, sans-serif', fontSize: '64px', fontStyle: '900',
      color: '#ffffff', stroke: '#081224', strokeThickness: 12
    }).setOrigin(0.5).setScrollFactor(0).setDepth(6500).setTint(colorHex);
    this.tweens.add({
      targets: t,
      scale: { from: 0.6, to: 1.08 },
      alpha: { from: 1, to: 0 },
      duration,
      ease: 'Cubic.easeOut',
      onComplete: () => t.destroy()
    });
  }

  update(time, delta) {
    if (this.isPaused || this.isMatchOver) return;
    const dt = Math.min(0.035, delta / 1000);
    this.matchElapsed += dt;

    // Weather update
    this.weather.update(dt);

    // Timer update
    if (!this.isGoalFreeze) {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft <= 0) {
        this.onHalfEnded();
        return;
      }
    }

    // Turkey's Comeback Spirit (Geri Dönüş Ruhu) when trailing
    const comebackActive = this.scoreJP > this.scoreTR;

    // 1. Poll user controls & apply to Captain
    const inp = this.inputMgr.poll();
    if (!this.isGoalFreeze) {
      this.handleUserEvents(inp);
      this.captain.update(dt, inp.moveX, inp.moveY, inp.sprintLevel, this.weather, comebackActive);

      // 2. Update all AI teammates, opponents & goalkeepers
      const formId = Save.data.selectedFormation || '2-2-1';
      for (const pl of this.players) {
        if (!pl.isUserControlled) {
          this.ai.updatePlayer(pl, dt, this.players, this.ball, formId, this.weather, comebackActive);
        }
      }

      // 3. Ball physics + collisions
      this.ball.update(
        dt,
        this.weather,
        (scoringTeam, isSpecial) => this.onGoalScored(scoringTeam, isSpecial),
        () => {}
      );
      this.resolveBallAndCombatInteractions();
    }

    // 4. Smooth horizontal camera following ball & keeping captain in view
    const desiredCamX = (this.ball.x * 0.68 + this.captain.x * 0.32) - 960;
    const maxScrollX = GAME_CONFIG.pitch.worldWidth - 1920;
    const targetScrollX = this.isGoalFreeze && this.goalCameraSide
      ? (this.goalCameraSide === 'right' ? maxScrollX : 0)
      : Math.max(0, Math.min(maxScrollX, desiredCamX));
    this.cameras.main.scrollX += (targetScrollX - this.cameras.main.scrollX) * Math.min(1, dt * 6.5);

    // 5. Update HUD & Radar & Context Button Labels
    this.updateHUD();
  }

  handleUserEvents(inp) {
    const cap = this.captain;
    const hasBall = this.ball.owner === cap;
    const teamHasBall = this.ball.owner && this.ball.owner.team === cap.team && !hasBall;
    const enemyHasBall = this.ball.owner && this.ball.owner.team !== cap.team;

    for (const ev of inp.events) {
      if (cap.state === 'stunned') continue;

      if (ev.type === 'AB') {
        if (hasBall) {
          // Lift ball along captain's exact jump arc so pressing B in mid-air connects cleanly!
          cap.startJump();
          this.ball.owner = null;
          this.ball.x = cap.x + cap.facingX * 34;
          this.ball.y = cap.y;
          this.ball.z = Math.max(24, cap.z + 20);
          this.ball.vz = cap.vz * 0.96;
          this.ball.vx = cap.vx + cap.facingX * 45;
          this.ball.vy = cap.vy * 0.85;
          this.ball.pickupLockTimer = 0.34;
          Audio.play('kick');
        } else {
          cap.startJump();
        }
      } else if (ev.type === 'A_TAP' || ev.type === 'A_HOLD') {
        if (hasBall) {
          this.performPass(cap, ev.type === 'A_HOLD');
        } else if (teamHasBall) {
          this.ai.handleCaptainCommand(ev.type === 'A_HOLD' ? 'LOB_TO_CAPTAIN' : 'PASS_TO_CAPTAIN', cap, this.players, this.ball);
        } else {
          cap.startSlideTackle();
        }
      } else if (ev.type === 'B_TAP' || ev.type === 'B_HOLD') {
        const dirX = Math.abs(inp.moveX) > 0.15 ? Math.sign(inp.moveX) : cap.facingX;
        const dirY = inp.moveY;
        const isAirborne = cap.z > 14;
        const nearLooseBall = !this.ball.owner && Math.hypot(this.ball.x - cap.x, this.ball.y - cap.y) < (isAirborne ? 155 : 115);

        if (hasBall || nearLooseBall) {
          // Özel vuruş YALNIZCA önce zıplayıp havada B'ye basınca yapılır; normal yerden şutta yapılmaz!
          const canSpecial = isAirborne && cap.energy >= GAME_CONFIG.match.specialEnergyCost;
          const powerShot = !canSpecial && ev.type === 'B_HOLD';
          this.performShoot(cap, dirX, dirY, canSpecial, powerShot);
        } else if (teamHasBall) {
          this.ai.handleCaptainCommand('SHOOT', cap, this.players, this.ball);
        } else {
          cap.startShoulderBarge();
        }
      } else if (ev.type === 'DOUBLE_A' || ev.type === 'DOUBLE_B') {
        if (hasBall) {
          // Fake pass/shot feint burst!
          cap.vx += cap.facingX * 260;
          cap.spawnDust();
          cap.say(ev.type === 'DOUBLE_B' ? 'Sahte şut!' : 'Çalım!');
        }
      }
    }

    // Update contextual A/B labels
    const spReady = cap.energy >= GAME_CONFIG.match.specialEnergyCost;
    if (cap.z > 14 && spReady && (hasBall || Math.hypot(this.ball.x - cap.x, this.ball.y - cap.y) < 165)) {
      this.inputMgr.setContextLabels('HAVA PAS', '⚡ ÖZEL!');
    } else if (hasBall) {
      this.inputMgr.setContextLabels(I18n.t('controls.pass'), I18n.t('controls.shoot'));
    } else if (teamHasBall) {
      this.inputMgr.setContextLabels(I18n.t('controls.callPass'), I18n.t('controls.callShoot'));
    } else if (enemyHasBall) {
      this.inputMgr.setContextLabels(I18n.t('controls.tackle'), I18n.t('controls.barge'));
    } else {
      this.inputMgr.setContextLabels('KAP', 'VOLE');
    }
  }

  performPass(kicker, isLob = false) {
    const teammates = this.players.filter(pl => pl.team === kicker.team && pl !== kicker && !pl.isGK);
    if (teammates.length === 0) return;
    // Choose best teammate in facing direction
    let best = teammates[0];
    let bestScore = -Infinity;
    for (const tm of teammates) {
      const dx = tm.x - kicker.x;
      const dy = tm.y - kicker.y;
      const dist = Math.hypot(dx, dy) || 1;
      const dot = (dx / dist) * kicker.facingX + (dy / dist) * kicker.facingY;
      const score = dot * 2 - dist / 1400;
      if (score > bestScore) { bestScore = score; best = tm; }
    }
    this.performPassToTarget(kicker, best, isLob);
  }

  performPassToTarget(kicker, target, isLob = false) {
    const dx = target.x - kicker.x;
    const dy = target.y - kicker.y;
    const dist = Math.hypot(dx, dy) || 1;
    const spd = Math.min(920, Math.max(540, dist * 1.15));
    kicker.state = 'kick';
    kicker.stateTimer = 0.24;
    kicker.energy = Math.min(100, kicker.energy + GAME_CONFIG.match.energyGainOnPass);
    this.ball.kick((dx / dist) * spd, (dy / dist) * spd, isLob ? 430 : 95, kicker, null);
    Audio.play('kick');
  }

  performShoot(kicker, dirX, dirY, isSpecial = false, isPower = false) {
    const p = GAME_CONFIG.pitch;
    const targetGoalX = kicker.teamSide === 'left' ? p.rightLine : p.leftLine;
    const aimY = p.centerY + (dirY * 110 || (Math.random() - 0.5) * 90);
    const dx = targetGoalX - kicker.x;
    const dy = aimY - kicker.y;
    const dist = Math.hypot(dx, dy) || 1;

    const shotStat = 0.85 + (kicker.data.stats.shot / 100) * 0.35;
    let speed = (isPower ? 1120 : 880) * shotStat;
    let vz = isPower ? 260 : 185;
    let specialDef = null;

    if (isSpecial && kicker.energy >= GAME_CONFIG.match.specialEnergyCost) {
      specialDef = { ...(SPECIAL_SHOTS[kicker.data.specialShot] || SPECIAL_SHOTS.kizil_hilal) };
      kicker.energy = Math.max(0, kicker.energy - (specialDef.energyCost || 65));
      speed *= specialDef.speedMult || 1.48;
      vz = Math.max(vz, 220);
      kicker.state = 'special_kick';
      kicker.stateTimer = 0.42;

      // Dramatic arcade feedback: brief camera shake + shot name banner!
      this.cameras.main.shake(220, 0.008);
      this.showBanner(`⚡ ${specialDef.name.toUpperCase()}!`, specialDef.color || 0xff5533, 1250);
      if (kicker.team === 'turkey') Audio.speakTurkish(specialDef.name);
    } else {
      kicker.state = 'kick';
      kicker.stateTimer = 0.28;
      kicker.energy = Math.min(100, kicker.energy + GAME_CONFIG.match.energyGainOnShot);
      Audio.play(isPower ? 'power_kick' : 'kick');
    }

    this.ball.kick((dx / dist) * speed, (dy / dist) * speed, vz, kicker, specialDef);
  }

  resolveBallAndCombatInteractions() {
    // 1. Physical combat collisions (slide tackle / shoulder barge)
    for (const attacker of this.players) {
      if (attacker.state !== 'slide' && attacker.state !== 'shoulder') continue;
      for (const victim of this.players) {
        if (victim.team === attacker.team || victim.state === 'stunned' || victim.isGK) continue;
        const d = Math.hypot(victim.x - attacker.x, victim.y - attacker.y);
        if (d < 68 && Math.abs(victim.z - attacker.z) < 60) {
          victim.applyKnockback(attacker.x, attacker.y, attacker.state === 'shoulder' ? 1.15 : 0.95);
          attacker.energy = Math.min(100, attacker.energy + GAME_CONFIG.match.energyGainOnTackle);
          if (this.ball.owner === victim) {
            this.ball.owner = attacker;
            this.ball.pickupLockTimer = 0.25;
          }
        }
      }
    }

    // 2. Ball pickup & Goalkeeper saves (only if ball is within reachable Z height!)
    if (!this.ball.owner && this.ball.pickupLockTimer <= 0 && this.ball.isLive) {
      for (const pl of this.players) {
        if (pl.state === 'stunned') continue;
        const reach = pl.isGK ? 78 : 54;
        const reachZ = pl.isGK ? 128 : 68;
        const d = Math.hypot(pl.x - this.ball.x, pl.y - this.ball.y);
        if (d <= reach && Math.abs(this.ball.z - pl.z) <= reachZ) {
          // All collision branches use the same ball speed.
          const ballSpeed = Math.hypot(this.ball.vx, this.ball.vy);
          if (pl.isGK && ballSpeed > 420 && this.ball.lastTouchedBy && this.ball.lastTouchedBy.team !== pl.team) {
            const isSpec = Boolean(this.ball.specialShot);
            const drain = isSpec ? 34 : 14;
            pl.gkStamina = Math.max(0, pl.gkStamina - drain);
            Audio.play('catch');

            if (isSpec && pl.gkStamina < 30 && Math.random() < 0.65) {
              // Super shot knocks the tired goalkeeper backward!
              pl.applyKnockback(this.ball.x, this.ball.y, 1.35);
              this.ball.vx *= 0.72;
              this.ball.pickupLockTimer = 0.35;
              this.cameras.main.shake(180, 0.007);
            } else if (isSpec || pl.gkStamina < 45) {
              // Punch / deflect rebound
              pl.state = 'dive';
              pl.stateTimer = 0.35;
              this.ball.vx = (pl.teamSide === 'left' ? 1 : -1) * 460;
              this.ball.vy = (Math.random() - 0.5) * 340;
              this.ball.vz = 260;
              this.ball.clearSpecial();
              this.ball.pickupLockTimer = 0.25;
              pl.say('Kurtardım!');
            } else {
              // Clean catch!
              pl.state = 'catch';
              pl.stateTimer = 0.35;
              this.ball.owner = pl;
              this.ball.clearSpecial();
              pl.say('Bende!');
            }
            return;
          }

          // Special shot knockback on outfield defender blocking it
          if (!pl.isGK && this.ball.specialShot && this.ball.lastTouchedBy?.team !== pl.team && ballSpeed > 650) {
            pl.applyKnockback(this.ball.x, this.ball.y, this.ball.specialShot.knockback || 1.2);
            if (!this.ball.specialShot.pierce) {
              this.ball.vx *= 0.55;
              this.ball.clearSpecial();
            }
            this.ball.pickupLockTimer = 0.22;
            return;
          }

          // Normal clean ball control
          this.ball.owner = pl;
          this.ball.lastTouchedBy = pl;
          this.ball.clearSpecial();
          return;
        }
      }
    }
  }

  onGoalScored(scoringTeam, isSpecial) {
    this.isGoalFreeze = true;
    Audio.play('goal');
    this.cameras.main.shake(320, 0.011);

    // Generated net frames are aligned on the physical goal line.
    const side = scoringTeam === 'turkey' ? 'right' : 'left';
    this.goalCameraSide = side;
    const back = side === 'right' ? this.rightGoalBack : this.leftGoalBack;
    const front = side === 'right' ? this.rightGoalFront : this.leftGoalFront;
    const netFrame = (suffix) => {
      back.setTexture(`goal_${side}_back${suffix}`);
      front.setTexture(`goal_${side}_front${suffix}`);
    };
    netFrame(isSpecial ? '_super' : '_hit');
    if (isSpecial) this.time.delayedCall(260, () => netFrame('_hit'));
    // Let the impact read on the pitch before the celebration overlay covers it.
    this.time.delayedCall(isSpecial ? 560 : 400, () => netFrame(''));

    if (scoringTeam === 'turkey') {
      this.scoreTR += 1;
      if (isSpecial) this.specialGoalsTR += 1;
      Audio.speakTurkish(isSpecial ? 'Muhteşem süper gol!' : 'Gol! Türkiye!');
    } else {
      this.scoreJP += 1;
    }

    const scorer = this.ball.lastTouchedBy || (scoringTeam === 'turkey' ? this.captain : this.players[11]);
    this.time.delayedCall(isSpecial ? 760 : 560, () => this.showGoalOverlay(scorer, scoringTeam, isSpecial));
  }

  showGoalOverlay(scorer, scoringTeam, isSpecial) {
    const c = this.add.container(0, 0).setScrollFactor(0).setDepth(6800);
    const bg = this.add.rectangle(960, 540, 1920, 1080, scoringTeam === 'turkey' ? 0x3b0812 : 0x081a3b, 0.65).setInteractive();
    const card = this.add.rectangle(960, 520, 920, 360, 0x0c1b36, 0.94).setStrokeStyle(5, 0xffd24c);
    const port = this.add.image(660, 520, scorer.data.portrait).setScale(1.1);
    const headline = this.add.text(1050, 445, isSpecial ? I18n.t('hud.superGoal') : I18n.t('hud.goal'), {
      fontFamily: 'system-ui, sans-serif', fontSize: '58px', fontStyle: '900',
      color: '#ffe04d', stroke: '#081020', strokeThickness: 10
    }).setOrigin(0.5);
    const sub = this.add.text(1050, 535, `#${scorer.number} ${scorer.name}  •  TR ${this.scoreTR} - ${this.scoreJP} JP`, {
      fontFamily: 'system-ui, sans-serif', fontSize: '32px', fontStyle: '900', color: '#ffffff'
    }).setOrigin(0.5);
    const skip = this.add.text(1050, 620, '(Devam etmek için dokun)', {
      fontFamily: 'system-ui, sans-serif', fontSize: '20px', color: '#a8d4ff'
    }).setOrigin(0.5);

    const emblem = this.add.image(1050, 392, isSpecial ? 'icon_special' : 'icon_trophy').setDisplaySize(64, 64);
    c.add([bg, card, port, emblem, headline, sub, skip]);

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      c.destroy(true);
      this.resetKickoff(scoringTeam === 'turkey' ? 'japan' : 'turkey');
    };
    bg.on('pointerdown', finish);
    this.time.delayedCall(2600, finish);
  }

  onHalfEnded() {
    Audio.play('whistle');
    if (this.half === 1) {
      this.half = 2;
      this.timeLeft = this.halfDuration;
      this.resetKickoff('japan');
      this.showBanner(I18n.t('hud.half2'), 0x66ddff, 1600);
    } else {
      this.finishMatch();
    }
  }

  finishMatch() {
    this.isMatchOver = true;
    Audio.stopBgm();
    const reward = Save.recordMatch(this.scoreTR, this.scoreJP, this.specialGoalsTR);
    if (this.mode === 'career' && this.scoreTR > this.scoreJP) {
      Save.data.careerStage = Math.min(15, Save.data.careerStage + 1);
      Save.save();
    }

    const c = this.add.container(0, 0).setScrollFactor(0).setDepth(7200);
    c.add(this.add.rectangle(960, 540, 1920, 1080, 0x040914, 0.84).setInteractive());
    c.add(this.add.rectangle(960, 540, 1040, 640, 0x0e203d, 0.96).setStrokeStyle(5, 0xffd24c));

    const resultTitle = this.scoreTR > this.scoreJP ? I18n.t('hud.win')
      : this.scoreTR === this.scoreJP ? I18n.t('hud.draw') : I18n.t('hud.lose');
    c.add(this.add.text(960, 310, resultTitle, {
      fontFamily: 'system-ui, sans-serif', fontSize: '48px', fontStyle: '900',
      color: '#ffe04d', stroke: '#06101f', strokeThickness: 8
    }).setOrigin(0.5));

    c.add(this.add.image(960, 220, 'icon_trophy').setDisplaySize(86, 86));
    c.add(this.add.image(700, 445, 'flag_tr').setScale(1.0));
    c.add(this.add.image(1220, 445, 'flag_jp').setScale(1.0));
    c.add(this.add.text(960, 445, `${this.scoreTR}  -  ${this.scoreJP}`, {
      fontFamily: 'system-ui, sans-serif', fontSize: '84px', fontStyle: '900', color: '#ffffff'
    }).setOrigin(0.5));

    c.add(this.add.text(960, 565, `Ödül: +${reward.rewardCoins} Altın  •  +${reward.rewardXp} Deneyim`, {
      fontFamily: 'system-ui, sans-serif', fontSize: '28px', fontStyle: '800', color: '#7dffb3'
    }).setOrigin(0.5));

    const rematchBtn = this.add.image(760, 705, 'btn_green').setInteractive({ useHandCursor: true });
    const rematchTxt = this.add.text(760, 703, I18n.t('hud.rematch'), {
      fontFamily: 'system-ui, sans-serif', fontSize: '26px', fontStyle: '900', color: '#ffffff'
    }).setOrigin(0.5);
    rematchBtn.on('pointerdown', () => { Audio.play('click'); this.scene.restart({ mode: this.mode }); });

    const menuBtn = this.add.image(1160, 705, 'btn_blue').setInteractive({ useHandCursor: true });
    const menuTxt = this.add.text(1160, 703, I18n.t('hud.mainMenu'), {
      fontFamily: 'system-ui, sans-serif', fontSize: '26px', fontStyle: '900', color: '#ffffff'
    }).setOrigin(0.5);
    menuBtn.on('pointerdown', () => { Audio.play('click'); this.scene.start('MenuScene'); });

    c.add([rematchBtn, rematchTxt, menuBtn, menuTxt]);
  }

  togglePause() {
    if (this.isMatchOver) return;
    this.isPaused = !this.isPaused;
    if (this.isPaused) {
      this.pauseOverlay = this.add.container(0, 0).setScrollFactor(0).setDepth(7100);
      this.pauseOverlay.add(this.add.rectangle(960, 540, 1920, 1080, 0x040914, 0.78).setInteractive());
      this.pauseOverlay.add(this.add.rectangle(960, 540, 680, 480, 0x0f2242, 0.96).setStrokeStyle(4, 0x55b8ff));
      this.pauseOverlay.add(this.add.text(960, 365, I18n.t('hud.paused'), {
        fontFamily: 'system-ui, sans-serif', fontSize: '42px', fontStyle: '900', color: '#ffe066'
      }).setOrigin(0.5));

      const makeBtn = (y, tex, label, fn) => {
        const b = this.add.image(960, y, tex).setInteractive({ useHandCursor: true });
        const t = this.add.text(960, y - 2, label, {
          fontFamily: 'system-ui, sans-serif', fontSize: '26px', fontStyle: '900', color: '#ffffff'
        }).setOrigin(0.5);
        b.on('pointerdown', () => { Audio.play('click'); fn(); });
        this.pauseOverlay.add([b, t]);
      };
      makeBtn(485, 'btn_green', I18n.t('hud.resume'), () => this.togglePause());
      makeBtn(590, 'btn_gold', I18n.t('hud.restart'), () => this.scene.restart({ mode: this.mode }));
      makeBtn(695, 'btn_red', I18n.t('hud.mainMenu'), () => this.scene.start('MenuScene'));
    } else if (this.pauseOverlay) {
      this.pauseOverlay.destroy(true);
      this.pauseOverlay = null;
    }
  }

  updateHUD() {
    const mins = String(Math.floor(this.timeLeft / 60)).padStart(2, '0');
    const secs = String(Math.floor(this.timeLeft % 60)).padStart(2, '0');
    const halfLbl = this.half === 1 ? I18n.t('hud.half1') : I18n.t('hud.half2');
    this.scoreText.setText(`TR  ${this.scoreTR} - ${this.scoreJP}  JP`);
    this.timerText.setText(`${halfLbl} • ${mins}:${secs}`);

    const wMap = { sunny: 'Güneşli', rain: 'Yağmurlu', wind: 'Rüzgârlı', snow: 'Karlı', storm: 'Fırtına' };
    this.weatherText.setText(wMap[this.weather.current] || 'Güneşli');

    // Captain meters
    this.staminaBar.width = Math.max(4, 264 * (this.captain.stamina / 100));
    this.energyBar.width = Math.max(4, 264 * (this.captain.energy / 100));
    const ready = this.captain.energy >= GAME_CONFIG.match.specialEnergyCost;
    this.energyBar.setFillStyle(ready ? 0xff4433 : 0xffaa22);
    this.energyLabel.setText(ready ? (this.captain.z > 14 ? '⚡ ŞİMDİ B: ÖZEL ŞUT!' : '⚡ ZIPLA (A+B) → HAVADA B!') : 'ÖZEL ENERJİ');

    // Update compact pitch radar
    const p = GAME_CONFIG.pitch;
    const mapX = (wx) => 960 - 150 + ((wx - p.leftLine) / (p.rightLine - p.leftLine)) * 300;
    const mapY = (wy) => 1005 - 40 + ((wy - p.topLine) / (p.bottomLine - p.topLine)) * 80;
    this.players.forEach((pl, i) => {
      this.radarDots[i].setPosition(mapX(pl.x), mapY(pl.y));
    });
    this.radarBall.setPosition(mapX(this.ball.x), mapY(this.ball.y));
  }
}
