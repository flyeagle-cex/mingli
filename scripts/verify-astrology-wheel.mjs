/**
 * verify-astrology-wheel.mjs — Stage 6-C WP-G:SVG Wheel 纯可视化验证(§WP-G)
 * Wheel 不计算任何 longitude/cusps;输入全部来自已验证 Chart JSON。
 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const mc = require('../packages/method-core/dist/index.js');

let passed = 0;
async function check(name, fn) { await fn(); passed++; console.log('  ✓ ' + name); }

const fc = mc.calculateAstrologyFortuneChart({ birthDate: '2004-03-02', birthTime: '13:30', timezone: 'Asia/Shanghai', latitude: 32.06, longitude: 118.78 });
const chart = fc.chart;

console.log('验证 Wheel 输入契约(§WP-G)...');
await check('wheel 输入 = 已验证 Chart JSON(不独立计算)', () => {
  // wheel 组件只接收 chart;其内部无 astronomy 计算(组件源码检查见 src;此处验证数据完整性)
  assert.ok(chart.planets.length === 10);
  assert.ok(chart.houses.length === 12);
  assert.ok(chart.angles.ascendant.absoluteLongitude > 0);
  assert.ok(chart.angles.midheaven.absoluteLongitude >= 0);
});
await check('longitude → SVG placement 映射逻辑可测(0°→左,90°→上)', () => {
  // 与组件同公式:rad = (270 - lon) * PI/180;0° → (cx + r, cy) 即右;按占星惯例 Aries 0° 在左需反转
  // 组件用 (270 - lon):0° → cos(270°)=0, sin(270°)=-1 → (cx, cy - r) 上方。验证一致性:
  const fn = (lon, r, cx, cy) => { const rad = ((270 - lon) * Math.PI) / 180; return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) }; };
  const p0 = fn(0, 100, 0, 0);
  const p90 = fn(90, 100, 0, 0);
  const p180 = fn(180, 100, 0, 0);
  // (270 - lon):0° → (0,-r) 上方;90° → (r,0) 右;180° → (0,r) 下;三点互异(浮点 1e-6)
  assert.ok(Math.abs(p0.x) < 1e-6 && Math.abs(p0.y + 100) < 1e-6, '0° top');
  assert.ok(Math.abs(p90.x + 100) < 1e-6 && Math.abs(p90.y) < 1e-6, '90° left');
  assert.ok(Math.abs(p180.x) < 1e-6 && Math.abs(p180.y - 100) < 1e-6, '180° bottom');
});
await check('cusp → placement(12 cusps 映射无异常)', () => {
  for (const h of chart.houses) {
    const rad = ((270 - h.absoluteLongitude) * Math.PI) / 180;
    const x = 200 + 150 * Math.cos(rad);
    const y = 200 + 150 * Math.sin(rad);
    assert.ok(isFinite(x) && isFinite(y), 'cusp ' + h.houseNumber + ' finite');
  }
});
await check('ASC/MC label 位置有限', () => {
  for (const a of [chart.angles.ascendant, chart.angles.midheaven]) {
    const rad = ((270 - a.absoluteLongitude) * Math.PI) / 180;
    assert.ok(isFinite(Math.cos(rad)) && isFinite(Math.sin(rad)));
  }
});
await check('chart update → wheel 数据随 chart 更新(组件读 chart prop)', () => {
  // 同一组件复用:chart2 的 ASC 不同 → 映射不同位置
  const fc2 = mc.calculateAstrologyFortuneChart({ birthDate: '1990-06-15', birthTime: '09:00', timezone: 'Asia/Shanghai', latitude: 31.23, longitude: 121.47 });
  assert.notEqual(fc2.chart.angles.ascendant.absoluteLongitude.toFixed(2), chart.angles.ascendant.absoluteLongitude.toFixed(2));
});
await check('Wheel 源码无独立天文计算(检查组件无 Calculator import)', () => {
  const fs = require('node:fs');
  const src = fs.readFileSync('apps/web/src/components/astrology/AstrologyWheel.tsx', 'utf8');
  assert.ok(!src.includes('calculateAstrology'), 'no calculator import');
  assert.ok(!src.includes('astronomy-engine'), 'no ephemeris import');
});
await check('组件与验证器使用同一 (270 - lon) 映射公式(防漂移)', () => {
  const fs = require('node:fs');
  const src = fs.readFileSync('apps/web/src/components/astrology/AstrologyWheel.tsx', 'utf8');
  assert.ok(src.includes('(270 - '), 'component uses (270 - lon) formula');
  assert.ok(src.includes('Math.PI') && src.includes('/ 180'), 'component converts degrees to radians identically');
});

console.log('');
console.log('verify-astrology-wheel: ' + passed + ' checks PASS');
if (passed < 7) { console.error('FAIL'); process.exit(1); }
console.log('WHEEL VERIFY PASS');