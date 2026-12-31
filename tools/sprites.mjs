#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const scriptPath = path.join(__dirname, 'process_assets.py');
const goalsScript = path.join(__dirname, 'build_goals_and_special_balls.py');

console.log('[sprites.mjs] Running sprite & portrait processing pipeline...');
execFileSync('python3', [scriptPath], { stdio: 'inherit' });
execFileSync('python3', [goalsScript], { stdio: 'inherit' });
console.log('[sprites.mjs] Done.');
