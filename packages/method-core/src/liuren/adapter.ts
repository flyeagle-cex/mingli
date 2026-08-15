/**
 * liuren Method Adapter(Stage 6-E)— 复用冻结 MethodAdapter 接口(ADR-009)
 */
import type { MethodAdapter, ChartResult, EvidenceBundle, MethodContext, NormalizedInput, ValidationResult } from '../adapter.js';
import { validateLiurenInput, normalizeLiurenInput } from './normalize-input.js';
import { buildLiurenFortuneChart } from './fortune-chart.js';
import { calculateLiurenChart } from './calculator.js';

export const liurenAdapter: MethodAdapter = {
  methodId: 'liuren',

  validateInput(input: unknown): ValidationResult {
    return validateLiurenInput(input);
  },

  normalizeInput(input: unknown): NormalizedInput {
    return normalizeLiurenInput(input) as unknown as NormalizedInput;
  },

  async calculateChart(input: NormalizedInput): Promise<ChartResult> {
    const fc = buildLiurenFortuneChart(input as never);
    return {
      method: 'liuren',
      chart: fc.chart as never,
      derived: { calendar: fc.calendar },
      warnings: fc.warnings ?? [],
      provenance: calculateLiurenChart(input as never).provenance as never[],
    };
  },

  async buildEvidence(chart: ChartResult): Promise<EvidenceBundle> {
    return {
      method: 'liuren',
      entries: [
        { knowledgeId: 'liuren-ev-001', rule: '天地盘/四课/三传/贵人/天将由确定性 Calculator 计算(liuren@0.1.0,《六壬大全》主流口径)', source: 'liuren@0.1.0', sourceType: 'calculator-library', confidence: 'high', relevance: 1 },
        { knowledgeId: 'liuren-ev-002', rule: '月将以最近中气定将(雨水→登明…);贵人昼夜按占时;布将顺逆为主流口径', source: 'liuren@0.1.0 / ADR(Stage 6-E)', sourceType: 'calculator-convention', confidence: 'high', relevance: 1 },
      ],
    };
  },

  async buildContext(chart: ChartResult, evidence: EvidenceBundle): Promise<MethodContext> {
    const c = chart.chart as { dayGanzhi?: { stem?: string; branch?: string }; transmissions?: { initial?: string; middle?: string; final?: string }; monthGeneral?: { name?: string }; lessonType?: string };
    return {
      method: 'liuren',
      chartSummary: '日' + (c.dayGanzhi?.stem ?? '') + (c.dayGanzhi?.branch ?? '') + ' ' + (c.monthGeneral?.name ?? '') + ' 四课三传 ' + (c.lessonType ?? '') + ' 初传' + (c.transmissions?.initial ?? ''),
      evidence,
      userQuestion: (chart.derived as { question?: string }).question,
    };
  },
};