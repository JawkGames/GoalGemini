// Automatic local save system (offline-first)
const SAVE_KEY = 'goalgemini_save_v1';

const DEFAULT_SAVE = {
  coins: 1200,
  xp: 0,
  level: 1,
  soundMode: 0, // 0: Müzik+Efekt, 1: Sadece Efekt, 2: Sessiz
  graphicsQuality: 'high',
  halfDurationSec: 90,
  difficulty: 'normal', // easy | normal | hard | expert
  offsideEnabled: false,
  selectedTeamId: 'turkey',
  selectedCaptainId: 'tr_06', // Alp
  selectedFormation: '2-2-1',
  selectedWeather: 'dynamic',
  selectedBall: 'ball_classic',
  activeLineup: ['tr_01', 'tr_02', 'tr_03', 'tr_04', 'tr_05', 'tr_06'],
  learnedSkills: ['kizil_hilal', 'ates_topu', 'simsek', 'ege_kasirgasi'],
  ownedEquipment: ['cleat_speed', 'cleat_power', 'jersey_tr_classic'],
  equippedItems: {
    cleat: 'cleat_speed',
    ball: 'ball_classic'
  },
  playerUpgrades: {},
  stats: {
    matchesPlayed: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    goalsScored: 0,
    goalsConceded: 0,
    specialGoals: 0
  },
  careerStage: 1,
  unlockedTeams: ['turkey', 'japan', 'brazil', 'germany'],
  controlsLayout: {
    scale: 1.0,
    alpha: 0.88
  }
};

class SaveManager {
  constructor() {
    this.data = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return structuredClone(DEFAULT_SAVE);
      const parsed = JSON.parse(raw);
      return {
        ...structuredClone(DEFAULT_SAVE),
        ...parsed,
        stats: { ...DEFAULT_SAVE.stats, ...(parsed.stats || {}) },
        controlsLayout: { ...DEFAULT_SAVE.controlsLayout, ...(parsed.controlsLayout || {}) },
        equippedItems: { ...DEFAULT_SAVE.equippedItems, ...(parsed.equippedItems || {}) }
      };
    } catch (_) {
      return structuredClone(DEFAULT_SAVE);
    }
  }

  save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch (_) {}
  }

  addCoins(amount) {
    this.data.coins = Math.max(0, (this.data.coins || 0) + amount);
    this.save();
  }

  addXp(amount) {
    this.data.xp = (this.data.xp || 0) + amount;
    const nextLvl = 1 + Math.floor(this.data.xp / 250);
    this.data.level = nextLvl;
    this.save();
  }

  recordMatch(playerGoals, opponentGoals, specialGoals = 0) {
    this.data.stats.matchesPlayed += 1;
    this.data.stats.goalsScored += playerGoals;
    this.data.stats.goalsConceded += opponentGoals;
    this.data.stats.specialGoals += specialGoals;
    let rewardCoins = 120 + playerGoals * 40;
    let rewardXp = 80 + playerGoals * 25;
    if (playerGoals > opponentGoals) {
      this.data.stats.wins += 1;
      rewardCoins += 220;
      rewardXp += 140;
    } else if (playerGoals === opponentGoals) {
      this.data.stats.draws += 1;
      rewardCoins += 90;
      rewardXp += 60;
    } else {
      this.data.stats.losses += 1;
    }
    this.addCoins(rewardCoins);
    this.addXp(rewardXp);
    return { rewardCoins, rewardXp };
  }

  reset() {
    this.data = structuredClone(DEFAULT_SAVE);
    this.save();
  }
}

export const Save = new SaveManager();
