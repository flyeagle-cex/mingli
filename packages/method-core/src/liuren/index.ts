/**
 * liuren(大六壬)Calculator 包(Stage 6-E)
 */
export { calculateLiurenFortuneChart, buildLiurenFortuneChart } from './fortune-chart.js';
export { calculateLiurenChart, type LiurenNormalizedInput } from './calculator.js';
export { validateLiurenInput, normalizeLiurenInput } from './normalize-input.js';
export {
  LIUREN_ENGINE_VERSION,
  BRANCHES, STEMS,
  STEM_ELEMENT, BRANCH_ELEMENT, STEM_HIDDEN_BRANCH,
  ZHONGQI_MONTH_GENERAL, MONTH_GENERAL_BRANCH, GENERAL_ORDER, NOBLEMAN_TABLE,
  periodOf, zhiOfHour, elementGenerates, elementControls,
} from './constants.js';
export { liurenAdapter } from './adapter.js';
export { extractLiurenFeatures, liurenFeatureIds } from './features.js';
export { liuqinOfElementPair, LIUREN_LIUQIN_SET, type LiurenLiuqin } from './liuqin.js';
export { xunkongOfDay, type LiurenXunkong } from './xunkong.js';

import { registerAdapter } from '../router.js';
import { liurenAdapter } from './adapter.js';

/** 注册 liuren Adapter 到 Method Router(import 即注册) */
export function registerLiurenAdapter(): void {
  registerAdapter(liurenAdapter);
}