/**
 * verify-method-exposure.mjs — Stage 6-H Method Exposure Consistency Gate(§9/WP-B/§31)
 * Stage 6-I 强化(§33/§34):meihua 固定集合四重显式断言(防 Meihua 再次消失)。
 * 对每个 publicStatus=production 的方法验证:
 *   1. MethodRuntime 已注册;
 *   2. API create route 文件存在;
 *   3. 前端 method 页面组件存在(/method/[slug] 已接线);
 *   4. 未标记 coming-soon;
 * 反向验证:coming-soon 方法不得有 runtime(防止反向漂移)。
 * 用法:node scripts/verify-method-exposure.mjs(需先 npm run build)
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const ic = require('../packages/interpretation-core/dist/index.js');

let passed = 0;
async function check(name, fn) { await fn(); passed++; console.log('  ✓ ' + name); }

/** 解析 methods.ts 中 publicStatus 与 id/slug(轻量结构化解析,不执行 TS) */
function parseMethodsConfig() {
  const src = readFileSync(join('apps', 'web', 'src', 'config', 'methods.ts'), 'utf8');
  const production = [];
  const comingSoon = [];
  // 逐条目解析:以 publicStatus: '...' 为锚,向上找 id
  const entryRe = /publicStatus: '([a-z-]+)',[\s\S]*?id: '([a-z]+)'|id: '([a-z]+)',[\s\S]*?publicStatus: '([a-z-]+)'/g;
  let m;
  const seen = new Set();
  while ((m = entryRe.exec(src)) !== null) {
    const status = m[1] ?? m[4];
    const id = m[2] ?? m[3];
    if (seen.has(id)) continue;
    seen.add(id);
    if (status === 'production') production.push(id);
    else if (status === 'coming-soon') comingSoon.push(id);
  }
  return { production, comingSoon };
}

console.log('=== WP-B:Method Exposure Consistency Gate ===');
const config = parseMethodsConfig();
console.log('  config production:', config.production.join(', '));
console.log('  config coming-soon:', config.comingSoon.join(', '));

await check('config 解析到 5 个 production 方法', () => {
  assert.equal(config.production.length, 5, 'production must be 5');
  for (const want of ['astrology', 'bazi', 'liuren', 'tarot', 'meihua']) {
    assert.ok(config.production.includes(want), 'missing production: ' + want);
  }
});


// 显式注册全部 5 个 MethodRuntime(与 web _repo 模块一致)
ic.registerAstrologyRuntime();
ic.registerBaziRuntime();
ic.registerLiurenRuntime();
ic.registerTarotRuntime();
ic.registerMeihuaRuntime();
const runtimes = ic.listMethodRuntimes();
await check('每个 production 方法 MethodRuntime 已注册', () => {
  const ids = runtimes.map((r) => r.methodId);
  for (const id of config.production) {
    assert.ok(ids.includes(id), id + ' runtime missing');
  }
});

await check('每个 production 方法 API create route 文件存在', () => {
  for (const id of config.production) {
    const p = join('apps', 'web', 'src', 'app', 'api', 'readings', id, 'route.ts');
    assert.ok(existsSync(p), id + ' API route missing: ' + p);
  }
});

const pageComponentMap = {
  astrology: 'components/astrology/AstrologyReadingPage.tsx',
  bazi: 'components/bazi/BaziReadingPage.tsx',
  liuren: 'components/liuren/LiurenReadingPage.tsx',
  tarot: 'components/tarot/TarotReadingPage.tsx',
  meihua: 'components/meihua/MeihuaReadingPage.tsx',
};
await check('每个 production 方法前端页面组件存在', () => {
  for (const id of config.production) {
    const rel = pageComponentMap[id];
    assert.ok(rel, id + ' 无组件映射');
    assert.ok(existsSync(join('apps', 'web', 'src', rel)), id + ' component missing');
  }
});

await check('/method/[slug] 已接线全部 production 方法', () => {
  const src = readFileSync(join('apps', 'web', 'src', 'app', 'method', '[slug]', 'page.tsx'), 'utf8');
  for (const id of config.production) {
    assert.ok(src.includes("slug === '" + id + "'"), id + ' not wired in method page');
  }
});

await check('无 production 方法标记 coming-soon(§8 反漂移)', () => {
  for (const id of config.production) {
    assert.ok(!config.comingSoon.includes(id), id + ' 同时出现在 coming-soon');
  }
});

await check('反向:coming-soon 方法不得有 runtime(§3 不假装可用)', () => {
  const ids = runtimes.map((r) => r.methodId);
  for (const id of config.comingSoon) {
    assert.ok(!ids.includes(id), id + ' 标记 coming-soon 但已有 runtime(反向漂移)');
  }
});

await check('每个 production 方法 slug 与 id 一致(§10)', () => {
  // 路由以 slug 为准;components/api 以 id 为准;两者在 config 中应相同
  const src = readFileSync(join('apps', 'web', 'src', 'config', 'methods.ts'), 'utf8');
  for (const id of config.production) {
    const re = new RegExp("id: '" + id + "',[\\s\\S]{0,120}?slug: '" + id + "'|slug: '" + id + "',[\\s\\S]{0,120}?id: '" + id + "'");
    assert.ok(re.test(src), id + ' slug/id mismatch');
  }
});

// Stage 6-I,§33/§34:Meihua 固定集合显式断言 —— 防止 Meihua 再次"消失"
await check('meihua 固定集合:production + runtime + API route + 页面接线 四重断言', () => {
  assert.ok(config.production.includes('meihua'), 'meihua 不在 production 集合(§34 固定 MVP 集合)');
  assert.ok(!config.comingSoon.includes('meihua'), 'meihua 被标记 coming-soon(§33 严重漂移)');
  const ids = runtimes.map((r) => r.methodId);
  assert.ok(ids.includes('meihua'), 'meihua runtime 未注册');
  assert.ok(existsSync(join('apps', 'web', 'src', 'app', 'api', 'readings', 'meihua', 'route.ts')), 'meihua API route 缺失');
  assert.ok(existsSync(join('apps', 'web', 'src', pageComponentMap.meihua)), 'meihua 页面组件缺失');
  const wire = readFileSync(join('apps', 'web', 'src', 'app', 'method', '[slug]', 'page.tsx'), 'utf8');
  assert.ok(wire.includes("slug === 'meihua'"), 'meihua 未接线 /method/[slug]');
});

console.log('');
console.log('verify-method-exposure: ' + passed + ' checks PASS');
if (passed < 9) { console.error('FAIL'); process.exit(1); }
console.log('METHOD EXPOSURE GATE PASS');