/**
 * Method Identity 类型测试(compile-time,tsc 验证)
 *
 * 由 packages/schemas 的 typecheck 执行(tsconfig.type-tests.json)。
 * 用途:Schema Review Gate 的 5 项基础断言(见 SCHEMA_REVIEW_GATE_REPORT.md §Type Validation):
 *   1. 全部 V1 Active MethodId 可由核心 Schema 表达
 *   2. 历史 Schema 方法(liuren/meihua)仍然合法
 *   3/4. 运行时全集 SCHEMA_METHOD_IDS = 8,含 V1 Active + 历史方法
 *   5. BaziChartData 可装入 FortuneChart<BaziChartData>
 * 本文件仅类型断言,不产生运行时逻辑;真正执行由 scripts/verify-schema-gate.mjs 承担。
 */

import type { BaziChartData, FortuneChart, HeavenlyStem, MethodId } from '../src/index.js';
import { SCHEMA_METHOD_IDS } from '../src/index.js';

type Assert<T extends true> = T;

/* ---------- Test 1:V1 Active 全部可赋值给 MethodId ---------- */
const _v1Active: MethodId[] = [
  'bazi',
  'ziwei',
  'liuyao',
  'qimen',
  'astrology',
  'tarot',
];

/* ---------- Test 2:历史 Schema 方法仍然合法 ---------- */
const _liuren: MethodId = 'liuren';
const _meihua: MethodId = 'meihua';

/* ---------- Test 3/4:SCHEMA_METHOD_IDS 运行时全集 = 8 ---------- */
type SchemaIdSet = typeof SCHEMA_METHOD_IDS;
type _SetLength = Assert<SchemaIdSet['length'] extends 8 ? true : false>;
type _SetHasBazi = Assert<'bazi' extends SchemaIdSet[number] ? true : false>;
type _SetHasZiwei = Assert<'ziwei' extends SchemaIdSet[number] ? true : false>;
type _SetHasLiuyao = Assert<'liuyao' extends SchemaIdSet[number] ? true : false>;
type _SetHasQimen = Assert<'qimen' extends SchemaIdSet[number] ? true : false>;
type _SetHasLiuren = Assert<'liuren' extends SchemaIdSet[number] ? true : false>;
type _SetHasMeihua = Assert<'meihua' extends SchemaIdSet[number] ? true : false>;

/* ---------- Test 5:BaziChartData 可装入 FortuneChart<BaziChartData> ---------- */
const _baziChart: FortuneChart<BaziChartData> = {
  id: 'type-test-001',
  method: 'bazi',
  createdAt: '2026-01-01T00:00:00.000Z',
  input: {
    birthDate: '2004-03-02',
    birthTime: '13:30',
    timezone: 'Asia/Shanghai',
    useTrueSolarTime: false,
  },
  chart: {
    fourPillars: {
      year: { stem: '甲', branch: '子' },
      month: { stem: '乙', branch: '丑' },
      day: { stem: '丙', branch: '寅' },
      hour: { stem: '丁', branch: '卯' },
    },
    fiveElements: { distribution: { wood: 0, fire: 0, earth: 0, metal: 0, water: 0 } },
    tenGods: ['正官', '偏印', '劫财', '食神'],
  },
};

/* ---------- 负向:非法天干不得通过 ---------- */
// @ts-expect-error 'X' 不是合法天干
const _badStem: HeavenlyStem = 'X';

export {};