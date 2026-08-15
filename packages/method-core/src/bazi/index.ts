/**
 * bazi(八字)Calculator 包(Stage 3-A)
 * 对外:Adapter / CalculatorTool / FortuneChart 组装 / 引擎输出。
 */
export { baziAdapter, BaziAdapter } from './adapter.js';
export { calculateBaziFortuneChart, buildBaziFortuneChart } from './fortune-chart.js';
export { calculateBaziChart } from './calculator.js';
export { extractBaziFeatures, baziFeatureIds } from './features.js';
export { validateBaziInput, normalizeBaziInput } from './normalize-input.js';
export { buildBaziEvidence } from './evidence.js';
export { mapFourPillars, mapFiveElements, mapTenGods } from './mapper.js';
export { tenGodOf } from './constants.js';
export {
  BAZI_ENGINE_VERSION,
  BAZI_LIBRARY_NAME,
  BAZI_LIBRARY_VERSION,
  type BaziNormalizedInput,
  type BaziCalendarMetadata,
  type BaziCalculationResult,
} from './types.js';
export { WARNING_CODES } from './warnings.js';
export {
  calculateBranchRelations,
  relationBetween,
  relationsEvidence,
  RELATION_TYPE_LABEL,
  RELATION_RULE_SOURCE,
  type BranchRelation,
  type RelationType,
} from './relations.js';
export {
  calculateLiunian,
  liunianGanzhi,
  type LiunianResult,
  type LiunianYear,
  type AnnualRelationGroup,
} from './liunian.js';

import { registerAdapter } from '../router.js';
import { baziAdapter } from './adapter.js';

/** 注册 bazi Adapter 到 Method Router(import 即注册) */
export function registerBaziAdapter(): void {
  registerAdapter(baziAdapter);
}