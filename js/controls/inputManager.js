import { GAME_CONFIG } from '../config.js';
import { Save } from '../save.js';

// Unified Mobile Touch (8-way Joystick + A & B only) + Keyboard + Gamepad Input
export class InputManager {
  constructor(scene) {
    this.scene = scene;
    this.moveX = 0;
    this.moveY = 0;
    this.sprintLevel = 0; // 0: normal, 1: depar, 2: hyper depar
    this.lastDirTap = { dir: '', time: 0 };

    // Button states
    this.aDown = false;
    this.bDown = false;
    this.aDownTime = 0;
    this.bDownTime = 0;
    this.lastATap = 0;
    this.lastBTap = 0;
    this.comboPending = null;
    this.comboConsumed = false;

    this.events = []; // queued actions consumed by MatchScene each frame

    this.joyPointerId = null;
    this.joyOrigin = { x: 220, y: 880 };

    this.setupTouchUI();
    this.setupKeyboard();
  }

  setupTouchUI() {
    const s = this.scene;
    const scale = Save.data.controlsLayout?.scale || 1.0;
    const alpha = Save.data.controlsLayout?.alpha || 0.88;

    // Left analog joystick (always visible on mobile AND browser for touch testing)
    this.joyBase = s.add.image(this.joyOrigin.x, this.joyOrigin.y, 'joy_base')
      .setScrollFactor(0).setDepth(5000).setScale(scale).setAlpha(alpha);
    this.joyKnob = s.add.image(this.joyOrigin.x, this.joyOrigin.y, 'joy_knob')
      .setScrollFactor(0).setDepth(5001).setScale(scale).setAlpha(Math.min(1, alpha + 0.1));

    // Right side: ONLY A and B buttons!
    this.btnA = s.add.image(1590, 915, 'btn_a')
      .setScrollFactor(0).setDepth(5000).setScale(scale).setAlpha(alpha).setInteractive({ useHandCursor: true });
    this.txtA = s.add.text(1590, 902, 'A', {
      fontFamily: 'system-ui, sans-serif', fontSize: '46px', fontStyle: '900',
      color: '#ffffff', stroke: '#083a22', strokeThickness: 7
    }).setOrigin(0.5).setScrollFactor(0).setDepth(5002);
    this.subA = s.add.text(1590, 945, 'PAS', {
      fontFamily: 'system-ui, sans-serif', fontSize: '18px', fontStyle: '700',
      color: '#eafff2', stroke: '#083a22', strokeThickness: 4
    }).setOrigin(0.5).setScrollFactor(0).setDepth(5002);

    this.btnB = s.add.image(1765, 820, 'btn_b')
      .setScrollFactor(0).setDepth(5000).setScale(scale).setAlpha(alpha).setInteractive({ useHandCursor: true });
    this.txtB = s.add.text(1765, 807, 'B', {
      fontFamily: 'system-ui, sans-serif', fontSize: '46px', fontStyle: '900',
      color: '#ffffff', stroke: '#5a0e0e', strokeThickness: 7
    }).setOrigin(0.5).setScrollFactor(0).setDepth(5002);
    this.subB = s.add.text(1765, 850, 'ŞUT', {
      fontFamily: 'system-ui, sans-serif', fontSize: '18px', fontStyle: '700',
      color: '#fff2e0', stroke: '#5a0e0e', strokeThickness: 4
    }).setOrigin(0.5).setScrollFactor(0).setDepth(5002);

    // Multi-touch support
    s.input.addPointer(2);

    s.input.on('pointerdown', (pointer) => {
      if (pointer.x < 960 && pointer.y > 420 && this.joyPointerId === null) {
        this.joyPointerId = pointer.id;
        this.updateJoystickFromPointer(pointer);
      }
    });

    s.input.on('pointermove', (pointer) => {
      if (pointer.id === this.joyPointerId) {
        this.updateJoystickFromPointer(pointer);
      }
    });

    s.input.on('pointerup', (pointer) => {
      if (pointer.id === this.joyPointerId) {
        this.joyPointerId = null;
        this.moveX = 0;
        this.moveY = 0;
        this.sprintLevel = 0;
        this.joyKnob.setPosition(this.joyOrigin.x, this.joyOrigin.y);
      }
    });

    this.btnA.on('pointerdown', () => { this.btnA.setScale(scale * 0.9); this.onButtonDown('A'); });
    this.btnA.on('pointerup', () => { this.btnA.setScale(scale); this.onButtonUp('A'); });
    this.btnA.on('pointerout', () => { this.btnA.setScale(scale); if (this.aDown) this.onButtonUp('A'); });

    this.btnB.on('pointerdown', () => { this.btnB.setScale(scale * 0.9); this.onButtonDown('B'); });
    this.btnB.on('pointerup', () => { this.btnB.setScale(scale); this.onButtonUp('B'); });
    this.btnB.on('pointerout', () => { this.btnB.setScale(scale); if (this.bDown) this.onButtonUp('B'); });
  }

  updateJoystickFromPointer(pointer) {
    const maxR = GAME_CONFIG.controls.joyMaxRadius;
    const dx = pointer.x - this.joyOrigin.x;
    const dy = pointer.y - this.joyOrigin.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const ang = Math.atan2(dy, dx);
    this.joyKnob.setPosition(
      this.joyOrigin.x + Math.cos(ang) * clamped,
      this.joyOrigin.y + Math.sin(ang) * clamped
    );
    const norm = clamped / maxR;
    if (norm < GAME_CONFIG.controls.joyDeadzone) {
      this.moveX = 0;
      this.moveY = 0;
    } else {
      // Snap cleanly to 8-way friendly analog vector
      this.moveX = Math.cos(ang) * norm;
      this.moveY = Math.sin(ang) * norm;
      if (norm > 0.85) this.registerDirectionTap(this.quantizeDir(this.moveX, this.moveY));
    }
  }

  setupKeyboard() {
    const kb = this.scene.input.keyboard;
    if (!kb) return;
    this.keys = kb.addKeys({
      up: 'UP', down: 'DOWN', left: 'LEFT', right: 'RIGHT',
      w: 'W', s: 'S', a: 'A', d: 'D',
      btnA1: 'Z', btnA2: 'J', btnA3: 'SPACE',
      btnB1: 'X', btnB2: 'K',
      shift: 'SHIFT'
    });

    const handleKeyDown = (e) => {
      if (e.repeat) return;
      if (e.code === 'KeyZ' || e.code === 'KeyJ') this.onButtonDown('A');
      if (e.code === 'KeyX' || e.code === 'KeyK') this.onButtonDown('B');
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) {
        this.registerDirectionTap(e.code);
      }
    };
    const handleKeyUp = (e) => {
      if (e.code === 'KeyZ' || e.code === 'KeyJ') this.onButtonUp('A');
      if (e.code === 'KeyX' || e.code === 'KeyK') this.onButtonUp('B');
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    this.scene.events.once('shutdown', () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    });
  }

  quantizeDir(x, y) {
    const sx = x > 0.35 ? 'R' : x < -0.35 ? 'L' : '';
    const sy = y > 0.35 ? 'D' : y < -0.35 ? 'U' : '';
    return sx + sy;
  }

  registerDirectionTap(dir) {
    if (!dir) return;
    const now = performance.now();
    if (this.lastDirTap.dir === dir && now - this.lastDirTap.time < GAME_CONFIG.controls.doubleTapWindowMs) {
      this.sprintLevel = Math.min(2, this.sprintLevel + 1);
      this.lastDirTap.time = 0;
    } else {
      this.lastDirTap = { dir, time: now };
    }
  }

  onButtonDown(btn) {
    const now = performance.now();
    if (btn === 'A') {
      this.aDown = true;
      this.aDownTime = now;
      if (this.bDown && now - this.bDownTime <= GAME_CONFIG.controls.comboWindowMs) {
        this.triggerComboAB();
        return;
      }
    } else if (btn === 'B') {
      this.bDown = true;
      this.bDownTime = now;
      if (this.aDown && now - this.aDownTime <= GAME_CONFIG.controls.comboWindowMs) {
        this.triggerComboAB();
        return;
      }
    }
    this.comboConsumed = false;
  }

  triggerComboAB() {
    this.comboConsumed = true;
    this.events.push({ type: 'AB', time: performance.now() });
  }

  onButtonUp(btn) {
    const now = performance.now();
    if (btn === 'A') {
      const held = now - this.aDownTime;
      this.aDown = false;
      if (this.comboConsumed) return;
      if (now - this.lastATap < GAME_CONFIG.controls.doubleTapWindowMs) {
        this.events.push({ type: 'DOUBLE_A', time: now });
        this.lastATap = 0;
      } else if (held >= GAME_CONFIG.controls.holdThresholdMs) {
        this.events.push({ type: 'A_HOLD', time: now, held });
      } else {
        this.events.push({ type: 'A_TAP', time: now });
        this.lastATap = now;
      }
    } else if (btn === 'B') {
      const held = now - this.bDownTime;
      this.bDown = false;
      if (this.comboConsumed) return;
      if (now - this.lastBTap < GAME_CONFIG.controls.doubleTapWindowMs) {
        this.events.push({ type: 'DOUBLE_B', time: now });
        this.lastBTap = 0;
      } else if (held >= GAME_CONFIG.controls.holdThresholdMs) {
        this.events.push({ type: 'B_HOLD', time: now, held });
      } else {
        this.events.push({ type: 'B_TAP', time: now });
        this.lastBTap = now;
      }
    }
  }

  setContextLabels(labelA, labelB) {
    if (this.subA) this.subA.setText(labelA);
    if (this.subB) this.subB.setText(labelB);
  }

  poll() {
    // Keyboard movement overrides only if touch joystick isn't active
    if (this.joyPointerId === null && this.keys) {
      let kx = 0;
      let ky = 0;
      if (this.keys.left.isDown || this.keys.a.isDown) kx -= 1;
      if (this.keys.right.isDown || this.keys.d.isDown) kx += 1;
      if (this.keys.up.isDown || this.keys.w.isDown) ky -= 1;
      if (this.keys.down.isDown || this.keys.s.isDown) ky += 1;
      const mag = Math.hypot(kx, ky);
      this.moveX = mag > 0 ? kx / mag : 0;
      this.moveY = mag > 0 ? ky / mag : 0;
      if (mag === 0) this.sprintLevel = 0;
      else if (this.keys.shift.isDown) this.sprintLevel = Math.max(1, this.sprintLevel);
    }

    // Gamepad support (optional)
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads && pads[0];
    if (pad && this.joyPointerId === null) {
      if (Math.hypot(pad.axes[0], pad.axes[1]) > 0.2) {
        this.moveX = pad.axes[0];
        this.moveY = pad.axes[1];
      }
    }

    const out = this.events.splice(0, this.events.length);
    return {
      moveX: this.moveX,
      moveY: this.moveY,
      sprintLevel: this.sprintLevel,
      events: out
    };
  }
}
