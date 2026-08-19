/**
 * restore-stage7-data.mjs(Stage 8-A.10,§40)—— 从备份恢复(校验 manifest 后复制;不覆盖现有非空数据,§36)
 * 用法:node scripts/restore-stage7-data.mjs <backup-dir>
 * opts.targets 仅用于 verify 探测恢复(恢复到独立探测目录,不触碰真实数据)。
 */
import { existsSync, cpSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export function runRestore(src, opts = {}) {
  const targets = opts.targets || { data_stage7: '.data/stage7', data_readings: '.data/readings' };
  if (!src || !existsSync(join(src, 'manifest.json'))) {
    throw new Error('用法: restore-stage7-data.mjs <backup-dir>(目录必须含 manifest.json)');
  }
  const manifest = JSON.parse(readFileSync(join(src, 'manifest.json'), 'utf8'));
  const out = ['备份创建于: ' + manifest.createdAt];
  for (const [from, to] of Object.entries(targets)) {
    const s = join(src, from);
    const t = join(process.cwd(), to);
    if (!existsSync(s)) { out.push('跳过(缺失): ' + from); continue; }
    if (existsSync(t) && readdirSync(t).length > 0) {
      throw new Error('目标非空,拒绝覆盖(§36): ' + t);
    }
    cpSync(s, t, { recursive: true });
    out.push('恢复: ' + from + ' → ' + to);
  }
  out.push('恢复完成。请运行 verify-stage7 验证。');
  return out.join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(runRestore(process.argv[2]));
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
