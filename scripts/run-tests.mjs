/**
 * Run the vitest suite and write UTF-8 (no BOM) evidence logs:
 *   evidence/vitest.log         - full verbose console output
 *   evidence/vitest-report.json - machine-readable results
 *   evidence/test-summary.json  - file/test counts + duration, computed from the report
 *
 * Usage: node scripts/run-tests.mjs
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const rootDir = join(here, '..');
const evidence = join(rootDir, 'evidence');
mkdirSync(evidence, { recursive: true });

const reportPath = join(evidence, 'vitest-report.json');
const started = Date.now();

const res = spawnSync(
  process.platform === 'win32' ? 'npx.cmd' : 'npx',
  // Both reporters: verbose for humans, json for machines. Passing both on the CLI
  // overrides vite.config test.reporters, so json is requested explicitly here.
  ['vitest', 'run', '--reporter=verbose', '--reporter=json', '--outputFile.json=' + reportPath],
  { cwd: rootDir, encoding: 'utf8', shell: process.platform === 'win32', maxBuffer: 64 * 1024 * 1024 },
);

const out = (res.stdout ?? '') + (res.stderr ?? '');
// Relativise machine-specific absolute paths so the log is portable and the
// repository never carries a developer's local directory layout.
const sanitized = out
  .split(rootDir.replace(/\\/g, '/')).join('<repo>')
  .split(rootDir).join('<repo>')
  .replace(/[A-Za-z]:[\\/][^\s:]*?[\\/](Clawhunt[^\\/\s]*)/g, '<repo>/.../$1');
// UTF-8, NO BOM: the platform reads repo text as UTF-8.
writeFileSync(join(evidence, 'vitest.log'), sanitized, { encoding: 'utf8' });

const elapsedMs = Date.now() - started;
let report = null;
if (existsSync(reportPath)) {
  try { report = JSON.parse(readFileSync(reportPath, 'utf8')); } catch { report = null; }
}

const suites = report?.testResults ?? [];
let total = 0, passed = 0, failed = 0, skipped = 0;
const files = [];
for (const s of suites) {
  const name = String(s.name ?? '').replace(/\\/g, '/').split('/').pop();
  const c = { file: name, passed: 0, failed: 0, tests: [] };
  for (const t of s.assertionResults ?? []) {
    total += 1;
    if (t.status === 'passed') { passed += 1; c.passed += 1; }
    else if (t.status === 'failed') { failed += 1; c.failed += 1; }
    else { skipped += 1; }
    c.tests.push({ title: t.fullName, status: t.status, durationMs: t.duration ?? null });
  }
  files.push(c);
}

const summary = {
  generatedAt: new Date().toISOString(),
  command: 'node scripts/run-tests.mjs (npx vitest run --reporter=verbose)',
  exitCode: res.status,
  wallClockMs: elapsedMs,
  testFiles: suites.length,
  testFilesFailed: files.filter((f) => f.failed > 0).length,
  tests: total,
  passed,
  failed,
  skipped,
  logFile: 'evidence/vitest.log',
  reportFile: 'evidence/vitest-report.json',
  files,
};
writeFileSync(join(evidence, 'test-summary.json'), JSON.stringify(summary, null, 2) + '\n', { encoding: 'utf8' });

process.stdout.write(
  `EXIT=${res.status} testFiles=${suites.length} tests=${total} passed=${passed} failed=${failed} skipped=${skipped} wallClockMs=${elapsedMs}\n`,
);
process.exitCode = res.status ?? 1;
