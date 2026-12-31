import { GAME_CONFIG } from '../config.js';

export const World25D = {
  // Normalized depth t in [0..1] between topLine and bottomLine
  depthFactor(y) {
    const { topLine, bottomLine } = GAME_CONFIG.pitch;
    return Math.max(0, Math.min(1, (y - topLine) / (bottomLine - topLine)));
  },

  // Perspective scale based on Y (slightly smaller near top touchline, larger near bottom)
  scaleForY(y) {
    const { minScaleY, maxScaleY } = GAME_CONFIG.perspective;
    const t = this.depthFactor(y);
    return minScaleY + (maxScaleY - minScaleY) * t;
  },

  // Project 2.5D (x, y, z) to 2D canvas coordinates
  project(x, y, z = 0) {
    const scale = this.scaleForY(y);
    return {
      sx: x,
      sy: y - z * GAME_CONFIG.perspective.zVisualFactor * scale,
      scale,
      depth: y
    };
  },

  // Clamp entity inside playable pitch (with optional margin)
  clampToPitch(x, y, marginX = 20, marginY = 16) {
    const p = GAME_CONFIG.pitch;
    return {
      x: Math.max(p.leftLine - marginX, Math.min(p.rightLine + marginX, x)),
      y: Math.max(p.topLine + marginY, Math.min(p.bottomLine - marginY, y))
    };
  },

  isWithinGoalMouthY(y) {
    const p = GAME_CONFIG.pitch;
    const half = p.goalDepthY * 0.5;
    return y >= p.centerY - half && y <= p.centerY + half;
  }
};
