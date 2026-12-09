/**
 * Build a deterministic bundle for screenshots.
 *
 * The mock clock is fixed at VITE_APPROVALS_NOW_MS so every waited-hours
 * bucket is identical to the one the component tests assert against
 * (tests/fixtures.ts NOW_MS). This keeps the PNG evidence reproducible.
 *
 * Usage: node scripts/build-shots.mjs
 */
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const rootDir = join(here, '..');

// 2026-10-20T02:00:00Z — same instant as tests/fixtures.ts NOW_MS.
const NOW_MS = String(Date.UTC(2026, 9, 20, 2, 0, 0));

const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const env = { ...process.env, VITE_APPROVALS_NOW_MS: NOW_MS };
delete env.VITE_APPROVALS_API_BASE;

const res = spawnSync(npx, ['vite', 'build'], {
  cwd: rootDir,
  env,
  encoding: 'utf8',
  shell: process.platform === 'win32',
});
process.stdout.write(res.stdout ?? '');
process.stderr.write(res.stderr ?? '');
process.stdout.write('VITE_APPROVALS_NOW_MS=' + NOW_MS + ' EXIT=' + res.status + '\n');
process.exitCode = res.status ?? 1;
