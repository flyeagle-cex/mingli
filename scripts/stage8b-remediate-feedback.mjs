/**
 * stage8b-remediate-feedback.mjs(Stage 8-B.5 MIGRATION_RUNBOOK 附带的 operator 修复工具)
 * Stage 7 反馈事件流是 append-only JSONL;reading 删除后残留悬空事件(FK 无法迁移)。
 * 本工具只删除悬空 feedback 行(保留其余原样),打印被删 id;由 operator 显式执行,不属于迁移。
 * 用法:node scripts/stage8b-remediate-feedback.mjs [--source-root <dir>] [--dry-run]
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const sourceRoot = process.argv.includes('--source-root') ? process.argv[process.argv.indexOf('--source-root') + 1] : process.cwd();
const dry = process.argv.includes('--dry-run');
const readingsDir = (existsSync(join(sourceRoot, 'apps', 'web', '.data', 'readings'))) ? join(sourceRoot, 'apps', 'web', '.data', 'readings') : join(sourceRoot, '.data', 'readings');
const eventsFile = (existsSync(join(sourceRoot, 'apps', 'web', '.data', 'stage7', 'feedback', '_events.jsonl'))) ? join(sourceRoot, 'apps', 'web', '.data', 'stage7', 'feedback', '_events.jsonl') : join(sourceRoot, '.data', 'stage7', 'feedback', '_events.jsonl');

const readingIds = new Set(readdirSync(readingsDir).filter(function (f) { return f.endsWith('.json'); }).map(function (f) { return f.slice(0, -5); }));
const lines = readFileSync(eventsFile, 'utf8').split(/\r?\n/).filter(Boolean);
const kept = []; const dropped = [];
for (const line of lines) {
  let obj = null; try { obj = JSON.parse(line); } catch { kept.push(line); continue; }
  if (readingIds.has(obj.readingId)) kept.push(line); else dropped.push(obj.id);
}
console.log('[INFO] 保留 ' + kept.length + ' / 删除悬空 ' + dropped.length + ': ' + dropped.join(', '));
if (!dry) {
  writeFileSync(eventsFile + '.bak-stage8b', lines.join('\n') + '\n');
  writeFileSync(eventsFile, kept.length ? kept.join('\n') + '\n' : '');
  console.log('[PASS] feedback 事件流已修复(仅删除悬空行)');
} else {
  console.log('[INFO] dry-run,未写文件');
}
