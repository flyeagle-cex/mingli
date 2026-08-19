/**
 * backup-stage7-data.mjs(Stage 8-A.10,§39)—— 文件存储备份(真实可执行)
 * 用法:node scripts/backup-stage7-data.mjs [--out .backups]
 * 亦可被 verify-stage8a.mjs 以 import 方式调用(沙箱禁止子进程管道)。
 */
import { mkdirSync, existsSync, cpSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

function resolveDataDir(name) {
  const candidates = [join(process.cwd(), 'apps', 'web', '.data', name), join(process.cwd(), '.data', name)];
  for (const c of candidates) if (existsSync(c)) return c;
  return candidates[0];
}

export function runBackup(outDir = '.backups') {
  mkdirSync(outDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const target = join(outDir, 'fate-data-' + stamp);
  mkdirSync(target, { recursive: true });
  const sources = { data_stage7: resolveDataDir('stage7'), data_readings: resolveDataDir('readings') };
  for (const [name, dir] of Object.entries(sources)) {
    if (existsSync(dir)) cpSync(dir, join(target, name), { recursive: true });
  }
  const manifest = { createdAt: new Date().toISOString(), source: Object.values(sources), note: '文件存储备份(PostgreSQL 上线后改用 pg_dump,见 docs/stage8a/BACKUP_RESTORE.md)' };
  writeFileSync(join(target, 'manifest.json'), JSON.stringify(manifest, null, 2));
  const count = (p) => existsSync(p) ? readdirSync(p).length : 0;
  const output = 'backup written: ' + target + '\n  stage7 files: ' + count(join(target, 'data_stage7')) + ' readings: ' + count(join(target, 'data_readings'));
  return { target, output };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const outDir = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : '.backups';
  console.log(runBackup(outDir).output);
}
