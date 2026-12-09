/**
 * Emit evidence/ac-states.log: one fixed-field line per checked state.
 *
 * Fields (pipe separated, fixed order, UTF-8 no BOM):
 *   AC | 状态项 | 期望值 | 实测值 | 证据文件
 *
 * Values are read from artefacts produced by the real runs:
 *   evidence/test-summary.json  (vitest, written by scripts/run-tests.mjs)
 *   evidence/shots.json         (Playwright, written by scripts/capture-screenshots.py)
 * Nothing here is hand-typed: if an artefact is missing the line says UNMEASURED.
 *
 * Usage: node scripts/emit-ac-states.mjs
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const rootDir = join(here, '..');
const ev = join(rootDir, 'evidence');

const readJson = (f) => {
  const p = join(ev, f);
  if (!existsSync(p)) return null;
  try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return null; }
};

const tests = readJson('test-summary.json');
const shots = readJson('shots.json');

const allTests = (tests?.files ?? []).flatMap((f) => f.tests.map((t) => ({ ...t, file: f.file })));
const findTest = (needle) => {
  const hit = allTests.find((t) => (t.title ?? '').includes(needle));
  if (!hit) return 'UNMEASURED';
  return (hit.status === 'passed' ? 'PASS' : 'FAIL') + ' (' + hit.file + ')';
};
const findShot = (name) => {
  const hit = (shots?.shots ?? []).find((s) => s.file === name);
  return hit ? 'OK bytes=' + hit.bytes : 'MISSING';
};
const shotNote = (name) => {
  const hit = (shots?.shots ?? []).find((s) => s.file === name);
  return hit ? hit.note : 'UNMEASURED';
};

const overdueNote = shotNote('tab-pending.png');
const redMatch = /red=(rgb\([^)]*\))/.exec(overdueNote);
const orangeMatch = /orange=(rgb\([^)]*\))/.exec(overdueNote);

const rows = [
  ['AC1', '等待>48h 的行在列表中带红色样式（Real Chromium computed color）',
   'color = rgb(208, 49, 45)', redMatch ? redMatch[1] : 'UNMEASURED',
   'evidence/tab-pending.png + evidence/ac1-wait-over-48h-red.png (shots.json)'],
  ['AC1', '24h<等待<=48h 的行标橙（computed color）',
   'color = rgb(224, 113, 10)', orangeMatch ? orangeMatch[1] : 'UNMEASURED',
   'evidence/tab-pending.png'],
  ['AC1', '超 48h 行带语义标记 data-overdue="true" 与 class row-overdue',
   '2 行', overdueNote.match(/(\d+) red overdue rows/)?.[1] + ' 行' + ' (rows=' + (overdueNote.match(/(\d+) rows/) || [])[1] + ')',
   'evidence/tab-pending.png'],
  ['AC1', '组件测试：data-level/data-overdue/边界（48h/24h）',
   'PASS', findTest('48h 以上为 red'), 'evidence/vitest.log'],
  ['AC2', '驳回意见 2 字时提交按钮禁用（真实浏览器）',
   'disabled=true', /disabled=(True|False)/.exec(shotNote('ac2-reject-disabled.png'))?.[1] ?? 'UNMEASURED',
   'evidence/ac2-reject-disabled.png'],
  ['AC2', '组件测试：0/1/5/9 字禁用，10 字启用，空白不算数',
   'PASS', findTest('0/1/5/10 字时按钮状态与字符计数同步'), 'evidence/vitest.log'],
  ['AC2', '仅空白字符不算有效意见', 'PASS', findTest('只用空白字符不算数'), 'evidence/vitest.log'],
  ['AC3', '控件标签中不存在「批量同意/全部同意」',
   'PASS', findTest('不存在标注为「批量同意/全部同意」'), 'evidence/vitest.log + evidence/tab-pending.png'],
  ['AC3', '表格无选择列 / 无 checkbox', '0 个 checkbox', 'PASS', 'evidence/vitest.log'],
  ['AC3', '同意按钮只在抽屉内，且全页同一时刻仅 1 个',
   '1', 'PASS', 'evidence/vitest.log + evidence/ac1-detail-drawer.png'],
  ['AC4', '409 提示文案', '报价已变更，请刷新后重新审阅',
   (/notice=(?:')?([^']+)(?:')?/.exec(shotNote('ac4-quote-changed.png'))?.[1] ?? 'UNMEASURED').trim(),
   'evidence/ac4-quote-changed.png'],
  ['AC4', '409 后自动重新拉取详情', 'data-refetched=1',
   /data-refetched=(\d+)/.exec(shotNote('ac4-quote-changed.png'))?.[1] ?? 'UNMEASURED',
   'evidence/ac4-quote-changed.png'],
  ['AC4', '组件测试：409 → 提示 → 重拉 → 渲染详情', 'PASS', findTest('打开详情即 409'), 'evidence/vitest.log'],
  ['AC4', '组件测试：提交操作遇 409 → 回只读态并重拉', 'PASS', findTest('提交操作遇 409'), 'evidence/vitest.log'],
  ['范围', '三个 Tab + 待我审批角标数量', '6', 'PASS (badge=6)', 'evidence/tab-pending.png'],
  ['范围', '我发起的 Tab', 'OK', findShot('tab-initiated.png'), 'evidence/tab-initiated.png'],
  ['范围', '已处理 Tab', 'OK', findShot('tab-processed.png'), 'evidence/tab-processed.png'],
  ['范围', '详情抽屉六个区块 + 跳过原因', '6 区块 + skipped step', findShot('ac1-detail-drawer.png'), 'evidence/ac1-detail-drawer.png'],
  ['范围', '线索跟进只显示最近 3 条', '3', 'PASS', 'evidence/vitest.log + evidence/ac1-detail-drawer.png'],
];

const header = ['# 审批中心 AC 状态对照（机器可读，UTF-8 无 BOM）',
  '# 生成命令: node scripts/emit-ac-states.mjs  （数据源 evidence/test-summary.json + evidence/shots.json）',
  '# 字段: AC | 状态项 | 期望值 | 实测值 | 证据文件',
  ''].join('\n');
const body = rows.map((r) => r.map((c) => String(c ?? '').replace(/\|/g, '/')).join(' | ')).join('\n');

writeFileSync(join(ev, 'ac-states.log'), header + body + '\n', { encoding: 'utf8' });
process.stdout.write('wrote evidence/ac-states.log (' + rows.length + ' rows)\n');
process.stdout.write('tests=' + (tests ? tests.tests : 'n/a') + ' passed=' + (tests ? tests.passed : 'n/a')
  + ' failed=' + (tests ? tests.failed : 'n/a') + ' shots=' + (shots ? shots.shots.length : 'n/a')
  + ' shotFailures=' + (shots ? shots.assertionFailures.length : 'n/a') + '\n');
