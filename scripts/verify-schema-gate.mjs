/**
 * verify-schema-gate.mjs — Schema Review Gate 运行时验证(基于构建产物)
 *
 * 沙箱内 vitest 不可用(spawn EPERM),本脚本对 packages/schemas 与 method-core 的
 * 构建产物做确定性断言,与 scripts/verify-skeleton.mjs 同一模式。
 * 编译期类型断言见 packages/schemas/type-tests 与 apps/web/src/config/methods.type-test.ts(tsc)。
 *
 * 用法:node scripts/verify-schema-gate.mjs(需先执行 npm run build)
 */

import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';

const require = createRequire(import.meta.url);
let passed = 0;

async function check(name, fn) {
  await fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

const SCHEMA_METHOD_IDS = [
  'bazi', 'ziwei', 'liuyao', 'qimen', 'astrology', 'tarot', 'liuren', 'meihua',
];
const V1_ACTIVE = ['bazi', 'ziwei', 'liuyao', 'qimen', 'astrology', 'tarot'];

console.log('验证 @fate-platform/schemas 构建产物...');
const schemas = require('../packages/schemas/dist/index.js');

await check('SCHEMA_METHOD_IDS 运行时全集 = 8(含全部 V1 Active + 历史成员)', () => {
  assert.ok(Array.isArray(schemas.SCHEMA_METHOD_IDS), 'SCHEMA_METHOD_IDS is array');
  assert.equal(schemas.SCHEMA_METHOD_IDS.length, 8);
  assert.deepEqual([...schemas.SCHEMA_METHOD_IDS].sort(), [...SCHEMA_METHOD_IDS].sort());
});

await check('全部 V1 Active 均可由核心 Schema 表达', () => {
  for (const id of V1_ACTIVE) {
    assert.ok(schemas.SCHEMA_METHOD_IDS.includes(id), `${id} ∈ SCHEMA_METHOD_IDS`);
  }
});

await check('liuren / meihua 仍为合法 Schema 方法(产品 coming-soon,不删除)', () => {
  assert.ok(schemas.SCHEMA_METHOD_IDS.includes('liuren'));
  assert.ok(schemas.SCHEMA_METHOD_IDS.includes('meihua'));
});

await check('BaziChartData 类型文件已随 schemas 构建(bazi.d.ts)', () => {
  assert.ok(existsSync('packages/schemas/dist/bazi.d.ts'), 'dist/bazi.d.ts exists');
});

console.log('\n验证 @fate-platform/method-core 构建产物...');
const mc = require('../packages/method-core/dist/index.js');

await check('CalculatorTool 契约导出(createCalculatorTool)', () => {
  assert.equal(typeof mc.createCalculatorTool, 'function');
  // CalculatorTool 为纯类型导出(interface 编译期擦除),运行时仅验证工厂函数
});

await check('createCalculatorTool(MockAdapter) 生成 bazi_calculate 且可执行', async () => {
  const adapter = new mc.MockAdapter();
  const tool = mc.createCalculatorTool(adapter);
  assert.equal(tool.name, 'bazi_calculate');
  assert.ok(typeof tool.description === 'string' && tool.description.length > 0);
  assert.ok('inputSchema' in tool);
  const out = await tool.execute({ date: '2004-03-02', time: '13:30' });
  assert.equal(out.method, 'bazi');
  assert.ok(Array.isArray(out.warnings));
  assert.ok(Array.isArray(out.provenance));
});

console.log(`\n全部通过:${passed} 项 ✓`);