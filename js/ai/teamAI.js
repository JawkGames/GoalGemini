import { GAME_CONFIG } from '../config.js';
import { FORMATIONS } from '../../data/formations/formations.js';
import { SPECIAL_SHOTS } from '../../data/specialShots/shots.js';
import { I18n } from '../i18n.js';

// Smart 6v6 Teammate, Opponent & Goalkeeper AI
export class TeamAI {
  constructor(matchScene) {
    this.scene = matchScene;
    this.aiDecisionCooldown = new Map();
  }

  getHomePos(player, formationId) {
    const p = GAME_CONFIG.pitch;
    const form = FORMATIONS[formationId] || FORMATIONS['2-2-1'];
    const slot = form.slots[player.slotIndex] || form.slots[0];
    const pitchW = p.rightLine - p.leftLine;
    const pitchH = p.bottomLine - p.topLine;

    const normX = player.teamSide === 'left' ? slot.x : 1 - slot.x;
    const x = p.leftLine + normX * pitchW;
    const y = p.topLine + slot.y * pitchH;
    return { x, y };
  }

  updatePlayer(player, dt, allPlayers, ball, formationId, weather, comebackActive) {
    if (player.isUserControlled) return;
    if (player.isGK) {
      this.updateGoalkeeper(player, dt, ball, allPlayers, weather, comebackActive);
      return;
    }

    const p = GAME_CONFIG.pitch;
    const attackDir = player.teamSide === 'left' ? 1 : -1;
    const enemyGoalX = attackDir === 1 ? p.rightLine : p.leftLine;
    const home = this.getHomePos(player, formationId);

    // Shift formation dynamically with ball X
    const ballProgress = (ball.x - p.centerX) * 0.42;
    let targetX = Math.max(p.leftLine + 120, Math.min(p.rightLine - 120, home.x + ballProgress));
    let targetY = home.y + (ball.y - p.centerY) * 0.25;
    let sprintLevel = 0;

    // Determine if this player is the closest non-GK on their team to the ball
    const teammates = allPlayers.filter(pl => pl.team === player.team && !pl.isGK);
    let closest = teammates[0];
    let bestDist = Infinity;
    for (const tm of teammates) {
      const d = Math.hypot(tm.x - ball.x, tm.y - ball.y);
      if (d < bestDist) { bestDist = d; closest = tm; }
    }

    const hasBall = ball.owner === player;
    const teamHasBall = ball.owner && ball.owner.team === player.team;

    if (hasBall) {
      // Advance toward enemy goal, evade nearest opponent, shoot or pass
      targetX = enemyGoalX;
      targetY = p.centerY + Math.sin(this.scene.matchElapsed * 2 + player.slotIndex) * 90;
      sprintLevel = 1;

      const distToGoal = Math.abs(enemyGoalX - player.x);
      const cd = (this.aiDecisionCooldown.get(player.id) || 0) - dt;
      this.aiDecisionCooldown.set(player.id, cd);

      if (cd <= 0) {
        if (distToGoal < 780) {
          // Shoot! AI jumps first before launching Japan's Sakura Fırtınası special shot
          const useSpecial = player.energy >= GAME_CONFIG.match.specialEnergyCost && Math.random() < 0.55;
          if (useSpecial && player.z <= 4) {
            player.startJump();
            player.z = 36; // launch from mid-air
          }
          this.scene.performShoot(player, attackDir, (p.centerY + (Math.random() - 0.5) * 160 - player.y) * 0.002, useSpecial);
          this.aiDecisionCooldown.set(player.id, 0.9);
          return;
        }
        // Check if pressured closely -> pass to open teammate (unless selfish personality)
        const nearestEnemy = this.findNearestEnemy(player, allPlayers);
        if (nearestEnemy && Math.hypot(nearestEnemy.x - player.x, nearestEnemy.y - player.y) < 120) {
          const selfish = player.data.personality === 'bencil';
          if (!selfish && Math.random() < 0.7) {
            this.scene.performPass(player, false);
            this.aiDecisionCooldown.set(player.id, 0.7);
            return;
          }
        }
      }
    } else if (!teamHasBall && closest === player) {
      // Press the ball carrier or chase loose ball!
      targetX = ball.x;
      targetY = ball.y;
      sprintLevel = 1;

      // Attempt tackle if close to enemy ball carrier
      if (ball.owner && ball.owner.team !== player.team) {
        const d = Math.hypot(ball.owner.x - player.x, ball.owner.y - player.y);
        if (d < 105 && player.actionCooldown <= 0 && Math.random() < 0.06) {
          if (Math.random() < 0.55) player.startSlideTackle();
          else player.startShoulderBarge();
        }
      }
    } else if (teamHasBall) {
      // Make attacking support runs into open space
      targetX += attackDir * 280;
      targetX = Math.max(p.leftLine + 160, Math.min(p.rightLine - 160, targetX));
      if (Math.hypot(targetX - player.x, targetY - player.y) > 220) sprintLevel = 1;
    }

    const dx = targetX - player.x;
    const dy = targetY - player.y;
    const dist = Math.hypot(dx, dy);
    const mx = dist > 18 ? dx / dist : 0;
    const my = dist > 18 ? dy / dist : 0;

    player.update(dt, mx, my, sprintLevel, weather, comebackActive);
  }

  updateGoalkeeper(gk, dt, ball, allPlayers, weather, comebackActive) {
    const p = GAME_CONFIG.pitch;
    const isLeft = gk.teamSide === 'left';
    const goalX = isLeft ? p.leftLine + 52 : p.rightLine - 52;

    if (ball.owner === gk) {
      // Punt / pass out to a teammate after brief pause
      const cd = (this.aiDecisionCooldown.get(gk.id) || 0.7) - dt;
      this.aiDecisionCooldown.set(gk.id, cd);
      if (cd <= 0) {
        this.scene.performPass(gk, true);
        this.aiDecisionCooldown.set(gk.id, 0.8);
      }
      gk.update(dt, 0, 0, 0, weather, comebackActive);
      return;
    }

    // Track ball Y clamped to goal mouth
    const halfMouth = p.goalDepthY * 0.48;
    const targetY = Math.max(p.centerY - halfMouth, Math.min(p.centerY + halfMouth, ball.y));
    const ballNear = Math.abs(ball.x - goalX) < 520;
    const targetX = ballNear ? goalX + (isLeft ? 34 : -34) : goalX;

    // React & dive if fast shot approaches goal!
    const incoming = (isLeft && ball.vx < -320 && ball.x < p.leftLine + 440) ||
                     (!isLeft && ball.vx > 320 && ball.x > p.rightLine - 440);
    if (incoming && !ball.owner && gk.state !== 'dive' && gk.actionCooldown <= 0) {
      const reflexFactor = (gk.data.stats.reflex / 100) * (0.55 + 0.45 * (gk.gkStamina / 100));
      if (Math.random() < reflexFactor * 0.22) {
        gk.state = 'dive';
        gk.stateTimer = 0.42;
        gk.actionCooldown = 0.65;
        gk.vy = Math.sign(ball.y - gk.y) * 340;
        gk.vz = ball.z > 55 ? 280 : 80;
      }
    }

    const dx = targetX - gk.x;
    const dy = targetY - gk.y;
    const dist = Math.hypot(dx, dy);
    const mx = dist > 10 ? dx / dist : 0;
    const my = dist > 10 ? dy / dist : 0;
    gk.facingX = isLeft ? 1 : -1;
    gk.update(dt, mx, my, ballNear ? 1 : 0, weather, comebackActive);
  }

  handleCaptainCommand(command, captain, allPlayers, ball) {
    // Captain commands teammate who has the ball (or closest teammate)
    const carrier = ball.owner;
    if (carrier && carrier.team === captain.team && carrier !== captain) {
      const obeyChance = carrier.data.personality === 'bencil' ? 0.55 : 0.92;
      if (Math.random() > obeyChance) {
        carrier.say('Ben vuracağım!');
        return;
      }
      if (command === 'PASS_TO_CAPTAIN') {
        carrier.say('Bendeyim kaptan!');
        this.scene.performPassToTarget(carrier, captain, false);
      } else if (command === 'LOB_TO_CAPTAIN') {
        carrier.say('Ortayı aç!');
        this.scene.performPassToTarget(carrier, captain, true);
      } else if (command === 'SHOOT') {
        carrier.say('Vuruyorum!');
        const dir = carrier.teamSide === 'left' ? 1 : -1;
        this.scene.performShoot(carrier, dir, 0, carrier.energy >= GAME_CONFIG.match.specialEnergyCost);
      }
    } else {
      // Command nearest teammate to press/tackle
      const teammates = allPlayers.filter(pl => pl.team === captain.team && !pl.isGK && pl !== captain);
      if (teammates.length > 0) {
        const tm = teammates[Math.floor(Math.random() * teammates.length)];
        const phrases = I18n.t('callouts');
        tm.say(phrases[Math.floor(Math.random() * phrases.length)]);
      }
    }
  }

  findNearestEnemy(player, allPlayers) {
    let best = null;
    let bestD = Infinity;
    for (const pl of allPlayers) {
      if (pl.team === player.team) continue;
      const d = Math.hypot(pl.x - player.x, pl.y - player.y);
      if (d < bestD) { bestD = d; best = pl; }
    }
    return best;
  }
}
