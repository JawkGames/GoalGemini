export const GAME_CONFIG = {
  version: '1.0.0',
  title: 'GoalGemini',
  refWidth: 1920,
  refHeight: 1080,
  targetFps: 60,

  // 2.5D Pitch Dimensions (saha ekranın ~2.5x genişliğinde)
  pitch: {
    worldWidth: 4200,
    worldHeight: 1080,
    leftLine: 360,
    rightLine: 3840,
    topLine: 340,
    bottomLine: 980,
    centerX: 2100,
    centerY: 660,
    goalWidth: 130,
    goalDepthY: 220, // kale ağı y aralığı: centerY - 110 .. centerY + 110
    goalHeightZ: 155, // üst direk yüksekliği
    penaltyBoxW: 460,
    penaltyBoxH: 400
  },

  // 2.5D Perspektif ölçekleme (üst taçta biraz küçük, alt taçta biraz büyük)
  perspective: {
    minScaleY: 0.84,
    maxScaleY: 1.08,
    zVisualFactor: 1.0,
    playerBaseHeightRatio: 0.145 // ekran yüksekliğinin ~%14.5'i
  },

  // Fizik sabitleri
  physics: {
    gravityZ: 1380,
    ballRadius: 22,
    ballGroundFriction: 0.982,
    ballAirDrag: 0.996,
    ballBounceZ: 0.64,
    ballBounceWall: 0.72,
    playerBaseSpeed: 335,
    sprintMult: 1.34,
    hyperSprintMult: 1.62,
    jumpVelZ: 540,
    slideSpeed: 540,
    slideDuration: 0.44,
    shoulderSpeed: 480,
    shoulderDuration: 0.34,
    stunDuration: 1.15,
    dribbleLeadBase: 36,
    dribbleLeadSprint: 52
  },

  // Maç varsayılan ayarları
  match: {
    halfDurationSec: 90, // 2 devre x 90sn (ayarlanabilir)
    extraTimeSec: 30,
    teamSize: 6, // 1 kaleci + 5 saha oyuncusu
    specialEnergyMax: 100,
    specialEnergyCost: 65,
    energyGainOnPass: 10,
    energyGainOnTackle: 14,
    energyGainOnShot: 12,
    energyPassivePerSec: 2.2,
    comebackThreshold: 1, // Türkiye Geri Dönüş Ruhu
    refereeStrictness: 'arcade' // arcade | normal | strict
  },

  // Mobil kontrol toleransları
  controls: {
    comboWindowMs: 110, // A+B aynı anda basma toleransı
    doubleTapWindowMs: 290, // çift dokunma depar / sahte hareket
    holdThresholdMs: 280, // uzun pas / güçlü şut
    joyDeadzone: 0.16,
    joyMaxRadius: 88
  },

  // Grafik kalite profilleri
  graphicsProfiles: {
    low: { particles: 0.4, weatherDensity: 0.4, shadows: true, dprCap: 1.0 },
    medium: { particles: 0.75, weatherDensity: 0.75, shadows: true, dprCap: 1.5 },
    high: { particles: 1.0, weatherDensity: 1.0, shadows: true, dprCap: 2.0 },
    ultra: { particles: 1.4, weatherDensity: 1.3, shadows: true, dprCap: 2.5 }
  }
};
