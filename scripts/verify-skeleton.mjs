/**
 * verify-skeleton.mjs — 骨架验证脚本
 *
 * 当前 DSH 沙箱禁止 vitest 通过命名管道 spawn 子进程(EPERM),
 * 因此用 Node 原生 assert 验证 method-core 编译产物逻辑。
 * 正式 CI 仍使用 vitest(见 packages/method-core/src/*.test.ts)。
 *
 * 用法:node scripts/verify-skeleton.mjs
 */

import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { MockAdapter, toEngineOutput, ValidationError, registerAdapter, getAdapter } = require(
  '../packages/method-core/dist/index.js'
);

let passed = 0;

async function check(name, fn) {
  await fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

console.log('验证 @fate-platform/schemas 构建产物...');
const schemas = require('../packages/schemas/dist/index.js');
await check('schemas 模块可加载', () => {
  assert.ok(schemas, 'schemas module loads');
});

console.log('验证 MockAdapter...');
const adapter = new MockAdapter();

await check('非法输入被拒绝(缺 date)', () => {
  const r = adapter.validateInput({});
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => e.field === 'date'));
});

await check('合法输入通过', () => {
  const r = adapter.validateInput({ date: '2004-03-02', time: '13:30' });
  assert.equal(r.ok, true);
});

await check('toEngineOutput 输出统一结构', async () => {
  const out = await toEngineOutput(adapter, { date: '2004-03-02', time: '13:30' });
  assert.equal(out.method, 'bazi');
  assert.ok(out.warnings.some((w) => w.startsWith('mock adapter')), 'warnings contain mock adapter');
  assert.equal(out.provenance[0].kind, 'algorithm');
  assert.equal(out.normalizedInput.date, '2004-03-02');
});

await check('toEngineOutput 对坏输入抛 ValidationError', async () => {
  let threw = false;
  try {
    await toEngineOutput(adapter, {});
  } catch (e) {
    threw = e instanceof ValidationError;
  }
  assert.equal(threw, true);
});

await check('Method Router 注册与解析', () => {
  registerAdapter(adapter);
  assert.equal(getAdapter('bazi').methodId, 'bazi');
});

await check('schemas 类型文件存在', () => {
  const fs = require('node:fs');
  for (const f of ['fortune-chart', 'reading', 'message', 'method', 'knowledge']) {
    assert.ok(fs.existsSync(`packages/schemas/dist/${f}.d.ts`), `${f}.d.ts`);
  }
});

console.log(`\n全部通过:${passed} 项 ✓`);
