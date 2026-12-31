#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const WWW = path.join(ROOT, 'www');

function copyDir(src, dst, skipDirs = new Set()) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (skipDirs.has(entry.name)) continue;
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDir(s, d, skipDirs);
    else fs.copyFileSync(s, d);
  }
}

fs.rmSync(WWW, { recursive: true, force: true });
fs.mkdirSync(WWW, { recursive: true });

fs.copyFileSync(path.join(ROOT, 'index.html'), path.join(WWW, 'index.html'));
copyDir(path.join(ROOT, 'vendor'), path.join(WWW, 'vendor'));
copyDir(path.join(ROOT, 'js'), path.join(WWW, 'js'));
copyDir(path.join(ROOT, 'data'), path.join(WWW, 'data'));
copyDir(path.join(ROOT, 'assets'), path.join(WWW, 'assets'), new Set(['raw']));

console.log('[hazirla.js] Mobile web bundle ready in www/');
