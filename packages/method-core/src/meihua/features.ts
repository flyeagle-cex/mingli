/**
 * Meihua Feature Extractor(Stage 6-G,§23/§24)
 * 把 immutable Divination State → 确定性 Feature Layer(非 LLM)。
 * same state → same features;只读;绝不修改 Divination Truth。
 */
import type { MeihuaDivinationState, MeihuaFeatureSet, MeihuaElement } from '@fate-platform/schemas';

export function meihuaFeatureIds(f: MeihuaFeatureSet): string[] {
  return [
    'meihua.upper_trigram',
    'meihua.lower_trigram',
    'meihua.original_hexagram',
    'meihua.moving_line',
    'meihua.changed_hexagram',
    'meihua.mutual_hexagram',
    'meihua.body_trigram',
    'meihua.use_trigram',
    'meihua.element_relation',
    'meihua.mode',
  ];
}

/** 体用五行关系(确定性):生克比和 */
function elementRelation(body: MeihuaElement, use: MeihuaElement): string {
  if (body === use) return 'bihe';
  const GENERATES: Array<[MeihuaElement, MeihuaElement]> = [
    ['wood', 'fire'], ['fire', 'earth'], ['earth', 'metal'], ['metal', 'water'], ['water', 'wood'],
  ];
  const CONTROLS: Array<[MeihuaElement, MeihuaElement]> = [
    ['wood', 'earth'], ['earth', 'water'], ['water', 'fire'], ['fire', 'metal'], ['metal', 'wood'],
  ];
  if (GENERATES.some(([a, b]) => a === body && b === use)) return 'body_generates_use';
  if (GENERATES.some(([a, b]) => a === use && b === body)) return 'use_generates_body';
  if (CONTROLS.some(([a, b]) => a === body && b === use)) return 'body_controls_use';
  if (CONTROLS.some(([a, b]) => a === use && b === body)) return 'use_controls_body';
  return 'unknown';
}

export function extractMeihuaFeatures(state: MeihuaDivinationState): MeihuaFeatureSet {
  const f: MeihuaFeatureSet = {
    modeId: state.modeId,
    upperTrigramId: state.upperTrigram.trigramId,
    lowerTrigramId: state.lowerTrigram.trigramId,
    originalHexagramId: state.originalHexagram.hexagramId,
    movingLine: state.movingLine,
    changedHexagramId: state.changedHexagram.hexagramId,
    mutualHexagramId: state.mutualHexagram.hexagramId,
    bodyTrigramId: state.bodyTrigram.trigramId,
    useTrigramId: state.useTrigram.trigramId,
    bodyElement: state.bodyTrigram.element,
    useElement: state.useTrigram.element,
    elementRelation: elementRelation(state.bodyTrigram.element, state.useTrigram.element),
    featureIds: [],
  };
  f.featureIds = meihuaFeatureIds(f);
  return f;
}