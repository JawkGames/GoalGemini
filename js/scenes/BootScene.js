import { I18n } from '../i18n.js';

// Classic Loading Screen: Cover art starts grayscale and reveals in color left-to-right as assets load, then opens Main Menu directly
export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload() {
    // Load cover art first in a tiny boot pass? Phaser allows loading cover_art right away and listening to filecomplete!
    this.load.image('cover_art', 'assets/ui/cover_art.jpg');

    // Stadium & backgrounds
    this.load.image('pro_stands', 'assets/stadiums/pro_stands.jpg');
    this.load.image('turf_pro', 'assets/fields/turf_pro.jpg');
    this.load.image('world_map', 'assets/stadiums/world_map.jpg');

    // Character & GK action sprite sheets (256x256 frames)
    this.load.spritesheet('turkey_outfield', 'assets/animations/turkey_outfield.png', { frameWidth: 256, frameHeight: 256 });
    this.load.spritesheet('japan_outfield', 'assets/animations/japan_outfield.png', { frameWidth: 256, frameHeight: 256 });
    this.load.spritesheet('turkey_gk', 'assets/animations/turkey_gk.png', { frameWidth: 256, frameHeight: 256 });
    this.load.spritesheet('japan_gk', 'assets/animations/japan_gk.png', { frameWidth: 256, frameHeight: 256 });

    // 24 Player portraits
    for (let i = 1; i <= 12; i++) {
      const idx = String(i).padStart(2, '0');
      this.load.image(`portrait_tr_${idx}`, `assets/portraits/tr_${idx}.png`);
      this.load.image(`portrait_jp_${idx}`, `assets/portraits/jp_${idx}.png`);
    }

    // Exact-perspective 2.5D split-layer Goals & Balls
    this.load.image('goal_left_back', 'assets/goals/goal_left_back.png');
    this.load.image('goal_left_front', 'assets/goals/goal_left_front.png');
    this.load.image('goal_left_back_hit', 'assets/goals/goal_left_back_hit.png');
    this.load.image('goal_left_front_hit', 'assets/goals/goal_left_front_hit.png');
    this.load.image('goal_right_back', 'assets/goals/goal_right_back.png');
    this.load.image('goal_right_front', 'assets/goals/goal_right_front.png');
    this.load.image('goal_right_back_hit', 'assets/goals/goal_right_back_hit.png');
    this.load.image('goal_right_front_hit', 'assets/goals/goal_right_front_hit.png');
    for (const side of ['left', 'right']) {
      for (const layer of ['back', 'front']) {
        const key = `goal_${side}_${layer}_super`;
        this.load.image(key, `assets/goals/${key}.png`);
      }
    }

    this.load.image('ball_classic', 'assets/balls/ball_classic.png');
    this.load.image('ball_gold', 'assets/balls/ball_gold.png');
    this.load.image('ball_fire', 'assets/balls/ball_fire.png');

    // 13 Goal-3 style transformed special shot projectiles
    for (const sp of ['crescent', 'fish', 'banana', 'lightning', 'meteor', 'tornado', 'hourglass', 'rocket', 'wolf', 'rainbow', 'eagle', 'anvil', 'sakura']) {
      this.load.image(`special_${sp}`, `assets/balls/special_${sp}.png`);
    }

    // UI Controls & Buttons
    this.load.image('btn_green', 'assets/ui/btn_green.png');
    this.load.image('btn_red', 'assets/ui/btn_red.png');
    this.load.image('btn_blue', 'assets/ui/btn_blue.png');
    this.load.image('btn_gold', 'assets/ui/btn_gold.png');
    this.load.image('btn_a', 'assets/ui/btn_a.png');
    this.load.image('btn_b', 'assets/ui/btn_b.png');
    this.load.image('joy_base', 'assets/ui/joy_base.png');
    this.load.image('joy_knob', 'assets/ui/joy_knob.png');
    this.load.image('shadow', 'assets/ui/shadow.png');

    // Icons
    this.load.image('icon_sound_all', 'assets/icons/icon_sound_all.png');
    this.load.image('icon_sound_sfx', 'assets/icons/icon_sound_sfx.png');
    this.load.image('icon_sound_mute', 'assets/icons/icon_sound_mute.png');
    this.load.image('icon_fullscreen', 'assets/icons/icon_fullscreen.png');
    this.load.image('icon_pause', 'assets/icons/icon_pause.png');
    this.load.image('flag_tr', 'assets/icons/flag_tr.png');
    this.load.image('flag_jp', 'assets/icons/flag_jp.png');
    this.load.image('icon_coin', 'assets/icons/icon_coin.png');
    for (const name of ['trophy', 'energy', 'special', 'cleat', 'captain', 'weather']) {
      this.load.image(`icon_${name}`, `assets/icons/icon_${name}.png`);
    }

    // Special VFX
    this.load.image('vfx_fire', 'assets/effects/vfx_fire.png');
    this.load.image('vfx_meteor', 'assets/effects/vfx_meteor.png');
    this.load.image('vfx_ice', 'assets/effects/vfx_ice.png');
    this.load.image('vfx_lightning', 'assets/effects/vfx_lightning.png');
    this.load.image('vfx_sakura', 'assets/effects/vfx_sakura.png');
    this.load.image('vfx_tornado', 'assets/effects/vfx_tornado.png');
    this.load.image('vfx_impact', 'assets/effects/vfx_impact.png');
    this.load.image('vfx_stars', 'assets/effects/vfx_stars.png');
    this.load.image('vfx_dust', 'assets/effects/vfx_dust.png');
    this.load.image('captain_ring', 'assets/effects/captain_ring.png');

    // Classic B&W -> Left-to-Right Color Cover Reveal UI
    this.cameras.main.setBackgroundColor('#070d1a');
    let bgGray = null;
    let bgColor = null;
    let currentProgress = 0;

    const statusTxt = this.add.text(960, 995, `${I18n.t('loading')} 0%`, {
      fontFamily: 'system-ui, sans-serif', fontSize: '30px', fontStyle: '900',
      color: '#ffffff', stroke: '#06101f', strokeThickness: 7
    }).setOrigin(0.5).setDepth(20);

    this.load.on('filecomplete-image-cover_art', () => {
      // Base darkened monochrome-feel layer
      bgGray = this.add.image(960, 540, 'cover_art').setDisplaySize(1920, 1080).setTint(0x666a72).setAlpha(0.75).setDepth(1);
      // Full-color layer revealed left-to-right via setCrop
      bgColor = this.add.image(960, 540, 'cover_art').setDisplaySize(1920, 1080).setDepth(2);
      bgColor.setCrop(0, 0, Math.max(1, 1920 * currentProgress), 1080);
    });

    this.load.on('progress', (val) => {
      currentProgress = val;
      statusTxt.setText(`${I18n.t('loading')} ${Math.round(val * 100)}%`);
      if (bgColor) {
        bgColor.setCrop(0, 0, Math.max(1, Math.round(1920 * val)), 1080);
      }
    });

    this.load.on('complete', () => {
      if (bgColor) bgColor.setCrop(0, 0, 1920, 1080);
      this.scene.start('MenuScene');
    });
  }
}
