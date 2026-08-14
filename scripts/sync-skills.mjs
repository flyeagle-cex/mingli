/**
 * sync-skills.mjs — 从 skills/ 抽象源生成 .dsh/skills/ 可发现 bundle
 *
 * 背景:DSH 的 skill 发现只支持一层目录(<root>/<name>/SKILL.md),
 * 不支持 skills/eastern/bazi/SKILL.md 这样的嵌套结构(见 SKILL_SPEC.md §4)。
 *
 * 本脚本遍历 skills/ 下所有包含 SKILL.md 的目录,将其复制为
 * .dsh/skills/<name>/ 单层 bundle(保留 references/schemas/tests/examples)。
 *
 * 用法:node scripts/sync-skills.mjs
 */

import { readdirSync, existsSync, mkdirSync, cpSync, rmSync, statSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const srcRoot = join(root, 'skills');
const dstRoot = join(root, '.dsh', 'skills');

/** 递归查找所有含 SKILL.md 的目录(最多 3 层,避免误扫) */
function findSkillBundles(dir, depth = 0, out = []) {
  if (depth > 3) return out;
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    if (entry.startsWith('.')) continue;
    const full = join(dir, entry);
    if (!statSync(full).isDirectory()) continue;
    if (existsSync(join(full, 'SKILL.md'))) {
      out.push(full);
    } else {
      findSkillBundles(full, depth + 1, out);
    }
  }
  return out;
}

function main() {
  if (!existsSync(srcRoot)) {
    console.log('skills/ 不存在,跳过。');
    return;
  }
  const bundles = findSkillBundles(srcRoot);
  if (bundles.length === 0) {
    console.log('skills/ 下暂无可同步的 SKILL.md(Stage 2/3 填充后生效)。');
    return;
  }
  rmSync(dstRoot, { recursive: true, force: true });
  mkdirSync(dstRoot, { recursive: true });
  for (const bundle of bundles) {
    const name = dirname(bundle).split(/[\\/]/).pop() === 'skills'
      ? bundle.split(/[\\/]/).pop()
      : bundle.split(/[\\/]/).slice(-2).join('-');
    // 简化:使用 SKILL.md 所在目录名作为 bundle 名(须 kebab-case)
    const bundleName = bundle.split(/[\\/]/).pop();
    const dst = join(dstRoot, bundleName);
    mkdirSync(dst, { recursive: true });
    cpSync(bundle, dst, { recursive: true });
    console.log(`synced: ${bundle} -> ${dst}`);
  }
  console.log(`done. 共同步 ${bundles.length} 个 skill 到 ${dstRoot}`);
}

main();
