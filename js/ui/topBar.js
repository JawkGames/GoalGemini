import { Audio } from '../audio.js';
import { Platform } from '../platform.js';
import { Save } from '../save.js';

// Shared top-right utility bar: Coins, Sound (3 modes), and browser-only Fullscreen right below Coins
export function createTopRightUtilityBar(scene, { showCoins = true, showPause = false, onPause = null } = {}) {
  const depth = 6000;
  const items = [];

  if (showCoins) {
    const coinIcon = scene.add.image(1760, 48, 'icon_coin')
      .setScrollFactor(0).setDepth(depth).setScale(0.68);
    const coinText = scene.add.text(1796, 48, String(Save.data.coins), {
      fontFamily: 'system-ui, sans-serif', fontSize: '28px', fontStyle: '900',
      color: '#ffe46b', stroke: '#1b1404', strokeThickness: 6
    }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(depth);
    items.push(coinIcon, coinText);
  }

  // Sound 3-mode button
  const soundBtn = scene.add.image(1660, 52, Audio.getIconKey())
    .setScrollFactor(0).setDepth(depth).setScale(0.68).setInteractive({ useHandCursor: true });
  soundBtn.on('pointerdown', () => {
    Audio.init();
    Audio.cycleMode();
    soundBtn.setTexture(Audio.getIconKey());
  });
  items.push(soundBtn);

  // Pause button (in match)
  if (showPause && onPause) {
    const pauseBtn = scene.add.image(1580, 52, 'icon_pause')
      .setScrollFactor(0).setDepth(depth).setScale(0.68).setInteractive({ useHandCursor: true });
    pauseBtn.on('pointerdown', () => {
      Audio.play('click');
      onPause();
    });
    items.push(pauseBtn);
  }

  // Fullscreen button — right below coins at top-right, ONLY in browser (hidden in native Capacitor app)
  if (Platform.shouldShowFullscreenButton()) {
    const fsBtn = scene.add.image(1845, 118, 'icon_fullscreen')
      .setScrollFactor(0).setDepth(depth).setScale(0.66).setInteractive({ useHandCursor: true });
    fsBtn.on('pointerdown', () => {
      Audio.play('click');
      Platform.toggleFullscreen();
    });
    items.push(fsBtn);
  }

  return items;
}
