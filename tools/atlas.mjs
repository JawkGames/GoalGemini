#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ATLAS_DIR = path.join(ROOT, 'assets', 'atlases');
fs.mkdirSync(ATLAS_DIR, { recursive: true });

// Generate Phaser 4 JSON Hash metadata for our processed sprite sheets & asset manifest
const manifest = {
  version: '1.0.1',
  generatedAt: new Date().toISOString(),
  sheets: {
    turkey_outfield: { path: 'assets/animations/turkey_outfield.png', frameWidth: 256, frameHeight: 256, frames: 12 },
    japan_outfield: { path: 'assets/animations/japan_outfield.png', frameWidth: 256, frameHeight: 256, frames: 12 },
    turkey_gk: { path: 'assets/animations/turkey_gk.png', frameWidth: 256, frameHeight: 256, frames: 8 },
    japan_gk: { path: 'assets/animations/japan_gk.png', frameWidth: 256, frameHeight: 256, frames: 8 }
  },
  portraits: {
    turkey: Array.from({ length: 12 }, (_, i) => `assets/portraits/tr_${String(i + 1).padStart(2, '0')}.png`),
    japan: Array.from({ length: 12 }, (_, i) => `assets/portraits/jp_${String(i + 1).padStart(2, '0')}.png`)
  }
};

fs.writeFileSync(path.join(ATLAS_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log('[atlas.mjs] Generated assets/atlases/manifest.json');
