#!/usr/bin/env node
/**
 * Runs secretlint only on paths tracked by git under client/ and server/.
 * Avoids flagging local-only files (e.g. gitignored .env) while still catching
 * secrets in committed source.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const secretlintBin = path.join(root, 'node_modules', 'secretlint', 'bin', 'secretlint.js');

let files;
try {
  const out = execFileSync('git', ['ls-files', '-z', '--', 'client', 'server'], {
    cwd: root,
  });
  files = out.toString('utf8').split('\0').filter(Boolean);
} catch {
  console.error('secret-scan: git ls-files failed (run from repo root with git installed).');
  process.exit(1);
}

if (files.length === 0) {
  process.exit(0);
}

const CHUNK = 100;
for (let i = 0; i < files.length; i += CHUNK) {
  const chunk = files.slice(i, i + CHUNK);
  const r = spawnSync(process.execPath, [secretlintBin, ...chunk], {
    cwd: root,
    stdio: 'inherit',
  });
  if (r.status !== 0) {
    process.exit(r.status ?? 1);
  }
}
