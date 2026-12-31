import { GAME_CONFIG } from './config.js';
import { Platform } from './platform.js';
import { BootScene } from './scenes/BootScene.js';
import { MenuScene } from './scenes/MenuScene.js';
import { MatchScene } from './scenes/MatchScene.js';

Platform.initKeyboardShortcuts();

const phaserConfig = {
  type: Phaser.AUTO,
  parent: 'game-root',
  width: GAME_CONFIG.refWidth,
  height: GAME_CONFIG.refHeight,
  backgroundColor: '#0a1c14',
  antialias: true,
  roundPixels: false,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: GAME_CONFIG.refWidth,
    height: GAME_CONFIG.refHeight
  },
  input: {
    activePointers: 4
  },
  fps: {
    target: GAME_CONFIG.targetFps,
    forceSetTimeOut: false
  },
  scene: [BootScene, MenuScene, MatchScene]
};

window.__GOAL_GEMINI__ = new Phaser.Game(phaserConfig);
