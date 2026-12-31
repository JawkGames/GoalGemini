import { I18n } from '../i18n.js';
import { Audio } from '../audio.js';
import { Save } from '../save.js';
import { createTopRightUtilityBar } from '../ui/topBar.js';
import { TURKEY_PLAYERS } from '../../data/players/turkey.js';
import { FORMATIONS } from '../../data/formations/formations.js';
import { SPECIAL_SHOTS } from '../../data/specialShots/shots.js';
import { EQUIPMENT_ITEMS, CAREER_STAGES } from '../../data/items/equipment.js';
import { WORLD_TEAMS } from '../../data/teams/worldTeams.js';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('MenuScene');
    this.modalContainer = null;
  }

  create() {
    Audio.startBgm('menu');

    // Full-screen cover art backdrop
    this.add.image(960, 540, 'cover_art').setDisplaySize(1920, 1080);
    // Subtle dark gradient scrim for crisp readability
    this.add.rectangle(960, 540, 1920, 1080, 0x061022, 0.42);

    // Top-right utility bar (coins, 3-mode sound, browser fullscreen right below coins)
    createTopRightUtilityBar(this, { showCoins: true });

    // Title Header
    this.add.image(90, 68, 'flag_tr').setScale(0.75);
    this.add.text(148, 44, I18n.t('gameTitle'), {
      fontFamily: 'system-ui, sans-serif', fontSize: '58px', fontStyle: '900',
      color: '#ffffff', stroke: '#8c0d19', strokeThickness: 10
    });
    this.add.text(152, 110, I18n.t('subtitle'), {
      fontFamily: 'system-ui, sans-serif', fontSize: '20px', fontStyle: '800',
      color: '#ffe57f', stroke: '#081224', strokeThickness: 5
    });

    // Selected Captain Showcase Card (bottom-left)
    this.renderCaptainCard();

    // Main Menu Buttons (2 clean columns on the right/center)
    const buttons = [
      { label: I18n.t('menu.quickMatch'), tex: 'btn_green', x: 1320, y: 270, onClick: () => this.startMatch('quick') },
      { label: I18n.t('menu.career'), tex: 'btn_red', x: 1320, y: 375, onClick: () => this.openCareerModal() },
      { label: I18n.t('menu.myTeam'), tex: 'btn_blue', x: 1320, y: 480, onClick: () => this.openSquadModal() },
      { label: I18n.t('menu.worldMap'), tex: 'btn_gold', x: 1320, y: 585, onClick: () => this.openWorldMapModal() },
      { label: I18n.t('menu.training'), tex: 'btn_blue', x: 1320, y: 690, onClick: () => this.startMatch('training') },
      { label: I18n.t('menu.skills'), tex: 'btn_red', x: 1320, y: 795, onClick: () => this.openSkillsModal() },
      { label: I18n.t('menu.equipment'), tex: 'btn_gold', x: 1320, y: 900, onClick: () => this.openEquipmentModal() },
      { label: I18n.t('menu.settings'), tex: 'btn_blue', x: 1690, y: 900, scaleX: 0.78, onClick: () => this.openSettingsModal() }
    ];

    for (const b of buttons) {
      const btn = this.add.image(b.x, b.y, b.tex)
        .setScale(b.scaleX || 1.0, 0.96).setInteractive({ useHandCursor: true });
      const txt = this.add.text(b.x, b.y - 2, b.label, {
        fontFamily: 'system-ui, sans-serif', fontSize: '25px', fontStyle: '900',
        color: '#ffffff', stroke: '#0b1426', strokeThickness: 6
      }).setOrigin(0.5);

      btn.on('pointerdown', () => {
        Audio.init();
        Audio.play('click');
        btn.setScale((b.scaleX || 1.0) * 0.94, 0.9);
      });
      btn.on('pointerup', () => {
        btn.setScale(b.scaleX || 1.0, 0.96);
        b.onClick();
      });
      btn.on('pointerout', () => btn.setScale(b.scaleX || 1.0, 0.96));
    }

    // Bottom info strip
    const st = Save.data.stats;
    this.add.text(90, 1020, `Seviye ${Save.data.level}  •  Maç: ${st.matchesPlayed}  •  Galibiyet: ${st.wins}  •  Gol: ${st.goalsScored}  •  Diziliş: ${Save.data.selectedFormation}`, {
      fontFamily: 'system-ui, sans-serif', fontSize: '22px', fontStyle: '800',
      color: '#e8f3ff', stroke: '#06101f', strokeThickness: 5
    });
  }

  renderCaptainCard() {
    if (this.captainGroup) this.captainGroup.destroy(true);
    this.captainGroup = this.add.container(0, 0);
    const cap = TURKEY_PLAYERS.find(p => p.id === Save.data.selectedCaptainId) || TURKEY_PLAYERS[5];
    const shot = SPECIAL_SHOTS[cap.specialShot] || SPECIAL_SHOTS.kizil_hilal;

    const panel = this.add.rectangle(300, 770, 440, 320, 0x0b1a33, 0.84).setStrokeStyle(4, 0xffd24c, 0.9);
    const port = this.add.image(175, 765, cap.portrait).setScale(0.86);
    const title = this.add.text(285, 650, `KAPTAN #${cap.number}`, {
      fontFamily: 'system-ui, sans-serif', fontSize: '20px', fontStyle: '900', color: '#ffd24c'
    });
    const name = this.add.text(285, 682, cap.name, {
      fontFamily: 'system-ui, sans-serif', fontSize: '36px', fontStyle: '900', color: '#ffffff'
    });
    const role = this.add.text(285, 730, `Mevki: ${cap.role} • ${cap.personality}`, {
      fontFamily: 'system-ui, sans-serif', fontSize: '18px', fontStyle: '700', color: '#a8d4ff'
    });
    const spec = this.add.text(285, 768, `Özel Şut:\n${shot.name}`, {
      fontFamily: 'system-ui, sans-serif', fontSize: '20px', fontStyle: '800', color: '#ff8877'
    });
    const stats = this.add.text(285, 845, `HIZ ${cap.stats.speed}  ŞUT ${cap.stats.shot}\nGÜÇ ${cap.stats.power}  PAS ${cap.stats.pass}`, {
      fontFamily: 'system-ui, sans-serif', fontSize: '18px', fontStyle: '800', color: '#d8ffe4'
    });

    const badge = this.add.image(476, 651, 'icon_captain').setDisplaySize(48, 48);
    this.captainGroup.add([panel, port, title, name, role, spec, stats, badge]);
  }

  startMatch(mode = 'quick') {
    this.closeModal();
    this.scene.start('MatchScene', { mode });
  }

  closeModal() {
    if (this.modalContainer) {
      this.modalContainer.destroy(true);
      this.modalContainer = null;
    }
  }

  createModalShell(titleText) {
    this.closeModal();
    const c = this.add.container(0, 0).setDepth(7000);
    const dim = this.add.rectangle(960, 540, 1920, 1080, 0x040914, 0.82).setInteractive();
    const box = this.add.rectangle(960, 540, 1520, 880, 0x0e203d, 0.96).setStrokeStyle(5, 0x55b8ff);
    const title = this.add.text(250, 130, titleText, {
      fontFamily: 'system-ui, sans-serif', fontSize: '40px', fontStyle: '900',
      color: '#ffd65c', stroke: '#06101f', strokeThickness: 6
    });
    const closeBtn = this.add.image(1610, 152, 'btn_red').setScale(0.45, 0.72).setInteractive({ useHandCursor: true });
    const closeTxt = this.add.text(1610, 152, 'KAPAT', {
      fontFamily: 'system-ui, sans-serif', fontSize: '22px', fontStyle: '900', color: '#ffffff'
    }).setOrigin(0.5);
    closeBtn.on('pointerdown', () => { Audio.play('click'); this.closeModal(); });

    c.add([dim, box, title, closeBtn, closeTxt]);
    this.modalContainer = c;
    return c;
  }

  openSquadModal() {
    const c = this.createModalShell('TÜRKİYE MİLLİ TAKIMI (12 OYUNCU) — KAPTAN SEÇ');
    // Formation selector row
    const formIds = Object.keys(FORMATIONS);
    formIds.forEach((fid, idx) => {
      const fx = 290 + idx * 195;
      const isSel = Save.data.selectedFormation === fid;
      const fBtn = this.add.rectangle(fx, 215, 182, 46, isSel ? 0x1ea85a : 0x1a335c)
        .setStrokeStyle(2, isSel ? 0xffe066 : 0x4e7bb8).setInteractive({ useHandCursor: true });
      const fTxt = this.add.text(fx, 215, FORMATIONS[fid].id.toUpperCase(), {
        fontFamily: 'system-ui, sans-serif', fontSize: '18px', fontStyle: '900', color: '#ffffff'
      }).setOrigin(0.5);
      fBtn.on('pointerdown', () => {
        Audio.play('click');
        Save.data.selectedFormation = fid;
        Save.save();
        this.openSquadModal();
      });
      c.add([fBtn, fTxt]);
    });

    // 12 players in 4x3 grid
    TURKEY_PLAYERS.forEach((pl, idx) => {
      const col = idx % 4;
      const row = Math.floor(idx / 4);
      const px = 385 + col * 370;
      const py = 355 + row * 215;
      const isCap = Save.data.selectedCaptainId === pl.id;

      const card = this.add.rectangle(px, py, 345, 190, isCap ? 0x3b1824 : 0x132b4f)
        .setStrokeStyle(3, isCap ? 0xffd24c : 0x3d6aa6).setInteractive({ useHandCursor: true });
      const port = this.add.image(px - 102, py + 4, pl.portrait).setScale(0.56);
      const nm = this.add.text(px - 22, py - 72, `#${pl.number} ${pl.name}`, {
        fontFamily: 'system-ui, sans-serif', fontSize: '23px', fontStyle: '900', color: isCap ? '#ffd24c' : '#ffffff'
      });
      const rl = this.add.text(px - 22, py - 40, `${pl.role} • ${pl.personality}`, {
        fontFamily: 'system-ui, sans-serif', fontSize: '16px', fontStyle: '700', color: '#99ccff'
      });
      const shot = SPECIAL_SHOTS[pl.specialShot];
      const sp = this.add.text(px - 22, py - 12, `⚡ ${shot ? shot.name : pl.specialShot}`, {
        fontFamily: 'system-ui, sans-serif', fontSize: '16px', fontStyle: '800', color: '#ff9977'
      });
      const st = this.add.text(px - 22, py + 24, `HIZ ${pl.stats.speed}  ŞUT ${pl.stats.shot}\nGÜÇ ${pl.stats.power}  SAV ${pl.stats.defense}`, {
        fontFamily: 'system-ui, sans-serif', fontSize: '15px', fontStyle: '700', color: '#d8ffe8'
      });
      card.on('pointerdown', () => {
        Audio.play('click');
        if (!pl.isGK && pl.role !== 'GK') {
          Save.data.selectedCaptainId = pl.id;
          Save.save();
          this.renderCaptainCard();
          this.openSquadModal();
        }
      });
      c.add([card, port, nm, rl, sp, st]);
    });
  }

  openWorldMapModal() {
    const c = this.createModalShell('DÜNYA HARİTASI — 32 MİLLİ TAKIM');
    const mapImg = this.add.image(960, 560, 'world_map').setDisplaySize(1420, 720);
    c.add(mapImg);

    WORLD_TEAMS.forEach((tm) => {
      const mx = 250 + tm.mapPos.x * 1420;
      const my = 200 + tm.mapPos.y * 720;
      const isReady = Boolean(tm.stage1Ready);
      const dot = this.add.circle(mx, my, isReady ? 18 : 9, tm.primaryColor, isReady ? 1 : 0.72)
        .setStrokeStyle(3, isReady ? 0xffe45c : 0xffffff);
      c.add(dot);
      if (isReady) {
        dot.setInteractive({ useHandCursor: true });
        const lbl = this.add.text(mx, my - 28, `${tm.name.toUpperCase()} (${tm.signature})`, {
          fontFamily: 'system-ui, sans-serif', fontSize: '18px', fontStyle: '900',
          color: '#ffffff', backgroundColor: '#0b1830', padding: { x: 6, y: 3 }
        }).setOrigin(0.5);
        dot.on('pointerdown', () => {
          Audio.play('click');
          this.startMatch('quick');
        });
        c.add(lbl);
      }
    });
  }

  openCareerModal() {
    const c = this.createModalShell('DÜNYA ŞAMPİYONLUĞU KARİYERİ (15 AŞAMA)');
    c.add(this.add.image(1455, 148, 'icon_trophy').setDisplaySize(55, 55));
    CAREER_STAGES.slice(0, 12).forEach((st, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const sx = 460 + col * 490;
      const sy = 285 + row * 165;
      const unlocked = st.id <= Save.data.careerStage + 1;
      const card = this.add.rectangle(sx, sy, 450, 138, unlocked ? 0x16325c : 0x0d1b33)
        .setStrokeStyle(3, unlocked ? 0x44e08a : 0x334466);
      const t1 = this.add.text(sx - 205, sy - 46, `${String(st.id).padStart(2, '0')}. ${st.name}`, {
        fontFamily: 'system-ui, sans-serif', fontSize: '22px', fontStyle: '900', color: unlocked ? '#ffffff' : '#778899'
      });
      const t2 = this.add.text(sx - 205, sy + 2, `Ödül: +${st.reward} Altın  •  Rakip: Japonya`, {
        fontFamily: 'system-ui, sans-serif', fontSize: '17px', fontStyle: '700', color: '#ffd966'
      });
      if (unlocked) {
        card.setInteractive({ useHandCursor: true });
        card.on('pointerdown', () => {
          Audio.play('click');
          this.startMatch('career');
        });
      }
      c.add([card, t1, t2]);
    });
  }

  openSkillsModal(page = 0) {
    const all = Object.values(SPECIAL_SHOTS);
    const perPage = 16;
    const pages = Math.ceil(all.length / perPage);
    page = Math.max(0, Math.min(pages - 1, page));
    const c = this.createModalShell(`${all.length} ÖZEL ŞUT KOLEKSİYONU`);
    c.add(this.add.image(1458, 148, 'icon_energy').setDisplaySize(52, 52));
    all.slice(page * perPage, (page + 1) * perPage).forEach((sh, idx) => {
      const sx = 395 + (idx % 4) * 370;
      const sy = 285 + Math.floor(idx / 4) * 158;
      const card = this.add.rectangle(sx, sy, 348, 144, 0x142c52).setStrokeStyle(2, sh.color || 0x55aaff);
      const art = this.add.image(sx - 124, sy, sh.ballSprite || 'special_crescent').setDisplaySize(91, 91);
      const t1 = this.add.text(sx - 75, sy - 52, sh.name, {
        fontFamily: 'system-ui, sans-serif', fontSize: '19px', fontStyle: '900', color: '#ffd966', wordWrap: { width: 237 }
      });
      const t2 = this.add.text(sx - 75, sy - 5, sh.desc, {
        fontFamily: 'system-ui, sans-serif', fontSize: '15px', color: '#d8ebff', wordWrap: { width: 235 }
      });
      c.add([card, art, t1, t2]);
    });
    const pageBtn=(x,label,target) => {
      const btn=this.add.image(x, 925, 'btn_blue').setDisplaySize(190,56).setInteractive({useHandCursor:true});
      const txt=this.add.text(x,925,label,{fontFamily:'system-ui',fontSize:'22px',fontStyle:'900',color:'#fff'}).setOrigin(.5);
      btn.on('pointerdown',()=>{Audio.play('click');this.openSkillsModal(target);});
      c.add([btn,txt]);
    };
    if(page>0) pageBtn(700,'‹ Önceki',page-1);
    if(page<pages-1) pageBtn(1220,'Sonraki ›',page+1);
    c.add(this.add.text(960,925,`${page+1} / ${pages}`,{fontFamily:'system-ui',fontSize:'24px',color:'#ffd966',fontStyle:'900'}).setOrigin(.5));
  }

  openEquipmentModal() {
    const c = this.createModalShell('EKİPMAN VE TOP MAĞAZASI');
    EQUIPMENT_ITEMS.forEach((item, idx) => {
      const col = idx % 4;
      const row = Math.floor(idx / 4);
      const ix = 395 + col * 370;
      const iy = 340 + row * 280;
      const owned = Save.data.ownedEquipment.includes(item.id) || item.price === 0;
      const equipped = Save.data.equippedItems[item.category] === item.id;

      const card = this.add.rectangle(ix, iy, 340, 240, equipped ? 0x184836 : 0x142c52)
        .setStrokeStyle(3, equipped ? 0x44ff99 : 0x4876b8).setInteractive({ useHandCursor: true });
      const title = this.add.text(ix, iy - 84, item.name, {
        fontFamily: 'system-ui, sans-serif', fontSize: '22px', fontStyle: '900', color: '#ffffff'
      }).setOrigin(0.5);
      const rar = this.add.text(ix, iy - 52, item.rarity, {
        fontFamily: 'system-ui, sans-serif', fontSize: '16px', fontStyle: '800', color: '#ffd24c'
      }).setOrigin(0.5);
      const itemArt = item.sprite || (item.category === 'cleat' ? 'icon_cleat' : null);
      const desc = this.add.text(ix, iy + 66, item.desc, {
        fontFamily: 'system-ui, sans-serif', fontSize: '15px', color: '#cce6ff', align: 'center', wordWrap: { width: 300 }
      }).setOrigin(0.5);
      const status = this.add.text(ix, iy + 102, equipped ? 'KUŞANILDI ✓' : (owned ? 'KUŞAN' : `SATIN AL (${item.price} Altın)`), {
        fontFamily: 'system-ui, sans-serif', fontSize: '17px', fontStyle: '900', color: equipped ? '#55ffaa' : '#ffe066'
      }).setOrigin(0.5);

      card.on('pointerdown', () => {
        Audio.play('click');
        if (owned) {
          Save.data.equippedItems[item.category] = item.id;
          if (item.category === 'ball') Save.data.selectedBall = item.id;
          Save.save();
          this.openEquipmentModal();
        } else if (Save.data.coins >= item.price) {
          Save.addCoins(-item.price);
          Save.data.ownedEquipment.push(item.id);
          Save.data.equippedItems[item.category] = item.id;
          if (item.category === 'ball') Save.data.selectedBall = item.id;
          Save.save();
          this.openEquipmentModal();
        }
      });
      c.add(card);
      if (itemArt) c.add(this.add.image(ix, iy + 6, itemArt).setDisplaySize(80, 80));
      c.add([title, rar, desc, status]);
    });
  }

  openSettingsModal() {
    const c = this.createModalShell('OYUN AYARLARI');
    c.add(this.add.image(1450, 148, 'icon_weather').setDisplaySize(54, 54));
    const rows = [
      {
        label: 'Devre Süresi',
        options: [60, 90, 120],
        current: () => Save.data.halfDurationSec,
        set: (v) => { Save.data.halfDurationSec = v; Save.save(); },
        fmt: (v) => `${v} sn`
      },
      {
        label: 'Grafik Kalitesi',
        options: ['low', 'medium', 'high', 'ultra'],
        current: () => Save.data.graphicsQuality,
        set: (v) => { Save.data.graphicsQuality = v; Save.save(); },
        fmt: (v) => ({ low: 'Düşük', medium: 'Orta', high: 'Yüksek', ultra: 'Ultra' }[v])
      },
      {
        label: 'Hava Durumu',
        options: ['dynamic', 'sunny', 'rain', 'wind', 'snow'],
        current: () => Save.data.selectedWeather,
        set: (v) => { Save.data.selectedWeather = v; Save.save(); },
        fmt: (v) => ({ dynamic: 'Dinamik', sunny: 'Güneşli', rain: 'Yağmur', wind: 'Rüzgâr', snow: 'Kar' }[v])
      }
    ];

    rows.forEach((row, rIdx) => {
      const ry = 310 + rIdx * 130;
      const lbl = this.add.text(280, ry, row.label, {
        fontFamily: 'system-ui, sans-serif', fontSize: '28px', fontStyle: '900', color: '#ffffff'
      }).setOrigin(0, 0.5);
      c.add(lbl);

      row.options.forEach((opt, oIdx) => {
        const ox = 660 + oIdx * 185;
        const active = row.current() === opt;
        const btn = this.add.rectangle(ox, ry, 168, 56, active ? 0x22b562 : 0x1a345e)
          .setStrokeStyle(3, active ? 0xffe46b : 0x4c78b8).setInteractive({ useHandCursor: true });
        const txt = this.add.text(ox, ry, row.fmt(opt), {
          fontFamily: 'system-ui, sans-serif', fontSize: '20px', fontStyle: '900', color: '#ffffff'
        }).setOrigin(0.5);
        btn.on('pointerdown', () => {
          Audio.play('click');
          row.set(opt);
          this.openSettingsModal();
        });
        c.add([btn, txt]);
      });
    });

    // Controls hint
    const hint = this.add.text(960, 770,
      'KONTROLLER: Sol Joystick / WASD / Ok Tuşları (Çift dokun = Depar / Hyper Depar)\nA (Z/J) = Pas / Kayarak Müdahale • B (X/K) = Şut / Omuz Darbesi • A+B = Top Kaldır & Zıpla • Havada B = ÖZEL ŞUT! • O = Tam Ekran',
      { fontFamily: 'system-ui, sans-serif', fontSize: '20px', fontStyle: '700', color: '#cce6ff', align: 'center' }
    ).setOrigin(0.5);
    c.add(hint);
  }
}
