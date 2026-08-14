/**
 * bazi Calculator Evidence(确定性计算依据,不含古籍解释)
 * Calculator Evidence ≠ Knowledge Source(见 SCHEMA_REVIEW_GATE_REPORT §12)。
 */
import type { ChartResult, EvidenceBundle, EvidenceEntry } from '../adapter.js';
import {
  BAZI_LIBRARY_NAME,
  BAZI_LIBRARY_VERSION,
  type BaziCalendarMetadata,
} from './types.js';

export function buildBaziEvidence(chart: ChartResult): EvidenceBundle {
  const calendar = (chart.derived?.calendar ?? {}) as Partial<BaziCalendarMetadata>;
  const lib = calendar.library ?? BAZI_LIBRARY_NAME;
  const libVer = calendar.libraryVersion ?? BAZI_LIBRARY_VERSION;

  const entries: EvidenceEntry[] = [];

  // 大运确定性依据(仅当盘面含大运时)
  const chartData = chart.chart as { dayun?: { direction: string } } | undefined;
  if (chartData?.dayun) {
    entries.push(
      {
        knowledgeId: 'bazi-ev-005',
        rule: '大运方向:阳年男/阴年女顺排,阴年男/阳年女逆排(lunar-javascript Yun.isForward;ADR-010)',
        source: 'lunar-javascript@1.7.7 (MIT) / ADR-010',
        sourceType: 'calculator-convention',
        confidence: 'high',
        relevance: 1,
      },
      {
        knowledgeId: 'bazi-ev-006',
        rule: '起运:出生时刻到下一节(顺)/上一节(逆)的距离折算,3天=1年,1天=4月,1时辰=10天',
        source: 'lunar-javascript@1.7.7 起运算法(源码实证)',
        sourceType: 'calculator-convention',
        confidence: 'high',
        relevance: 1,
      },
      {
        knowledgeId: 'bazi-ev-007',
        rule: '大运干支序列:从月柱顺/逆推演,每步十年(年龄为虚岁)',
        source: 'lunar-javascript@1.7.7 / ADR-010',
        sourceType: 'calculator-convention',
        confidence: 'high',
        relevance: 1,
      },
    );
  }

  entries.push(
    {
      knowledgeId: 'bazi-ev-001',
      rule: `四柱干支由 ${lib}@${libVer} 的 EightChar 计算(确定性)`,
      source: `${lib}@${libVer} (MIT)`,
      sourceType: 'calculator-library',
      confidence: 'high',
      relevance: 1,
    },
    {
      knowledgeId: 'bazi-ev-002',
      rule: '年柱以立春交节为年界;月柱按节气(节)切月;日柱子正换日(晚子时 23:00–23:59 日柱不换日);时柱按五鼠遁,23:00–00:59 为子时',
      source: `${lib}@${libVer} 历法口径(本项目记录)`,
      sourceType: 'calculator-convention',
      confidence: 'high',
      relevance: 1,
    },
    {
      knowledgeId: 'bazi-ev-003',
      rule: '五行分布 = 四柱 8 字(天干×4 + 地支本气×4)计数',
      source: '本项目确定性映射(与 lunar-javascript WU_XING_GAN/WU_XING_ZHI 一致)',
      sourceType: 'project-rule',
      confidence: 'high',
      relevance: 1,
    },
    {
      knowledgeId: 'bazi-ev-004',
      rule: '十神 = 四柱天干对日主的五行生克+阴阳映射(日干对自身 = 比肩)',
      source: '本项目确定性映射(标准十神表,与 lunar-javascript SHI_SHEN 交叉验证)',
      sourceType: 'project-rule',
      confidence: 'high',
      relevance: 1,
    },
  );
  return { method: 'bazi', entries };
}