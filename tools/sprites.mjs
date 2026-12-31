#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const scriptPath = path.join(__dirname, 'process_assets.py');
const goalsScript = path.join(__dirname, 'build_goals_and_special_balls.py');

console.log('[sprites.mjs] Running sprite & portrait processing pipeline...');
// Older raw assets are optional in a checked-out repository. Preserve the
// shipped artwork when absent; always extract the new generated source sheets.
if (fs.existsSync(path.join(__dirname, '../assets/raw/stadium_turf.jpg'))) {
  execFileSync('python3', [scriptPath], { stdio: 'inherit' });
  execFileSync('python3', [goalsScript], { stdio: 'inherit' });
}
execFileSync('python3', [path.join(__dirname, 'generated_art.py')], { stdio: 'inherit' });
console.log('[sprites.mjs] Done.');
