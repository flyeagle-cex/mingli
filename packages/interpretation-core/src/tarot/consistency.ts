/**
 * Tarot Consistency Guard(Stage 6-F,§25/§26)
 * - 检测:CARD_CONFLICT / ORIENTATION_CONFLICT / POSITION_CONFLICT / SPREAD_CONFLICT /
 *         DRAW_ID_CONFLICT / INVALID_FEATURE_REF / WRONG_METHOD_EVIDENCE / UNSUPPORTED_FACT_CLAIM;
 * - fail closed;guard fail 的 interpretation 不得持久化(§26)。
 */
import type { TarotDrawState, TarotFeatureSet, TarotInterpretation, TarotInterpretationSection } from '@fate-platform/schemas';
import { getTarotCard, TAROT_DECK } from '@fate-platform/method-core';

export interface TarotConsistencyIssue {
  severity: 'error' | 'warning';
  code: string;
  message: string;
}

export const TAROT_CONSISTENCY_CODES = [
  'CARD_CONFLICT',
  'ORIENTATION_CONFLICT',
  'POSITION_CONFLICT',
  'SPREAD_CONFLICT',
  'DRAW_ID_CONFLICT',
  'INVALID_FEATURE_REF',
  'WRONG_METHOD_EVIDENCE',
  'UNSUPPORTED_FACT_CLAIM',
] as const;

const TAROT_CARD_NAMES: string[] = TAROT_DECK.map((c) => c.canonicalName);

function sectionsOf(interp: TarotInterpretation): TarotInterpretationSection[] {
  const out: TarotInterpretationSection[] = [interp.summary];
  if (interp.positions) out.push(...interp.positions);
  if (interp.themeSection) out.push(interp.themeSection);
  return out;
}

export function checkTarotConsistency(
  draw: TarotDrawState,
  features: TarotFeatureSet,
  interpretation: TarotInterpretation,
): TarotConsistencyIssue[] {
  const issues: TarotConsistencyIssue[] = [];
  const sections = sectionsOf(interpretation);
  const allText = sections.map((s) => s.content).join(String.fromCharCode(10));

  // 1) DRAW_ID_CONFLICT
  const drawIdRe = /drawId(?:是|为|:)?\s*([A-Za-z0-9-]+)/g;
  const drawIdMs = allText.match(drawIdRe);
  if (drawIdMs) {
    for (const m of drawIdMs) {
      const claimed = m.replace(/drawId(?:是|为|:)?/, '').trim();
      if (claimed !== draw.drawId) {
        issues.push({ severity: 'error', code: 'DRAW_ID_CONFLICT', message: '解释声称 drawId=' + claimed + ',实际 drawId=' + draw.drawId });
      }
    }
  }

  // 2) SPREAD_CONFLICT
  if (allText.includes(draw.spreadId) === false && /单牌|三牌|Past.?Present.?Future/.test(allText)) {
    // 若提到牌阵名但无 drawId 可证,仅当明确断言与盘面不一致才报错(下方 position 检查兜底)
  }
  const spreadRe = /牌阵(?:是|为)?\s*([A-Za-z0-9-]+)/g;
  const spreadMs = allText.match(spreadRe);
  if (spreadMs) {
    for (const m of spreadMs) {
      const claimed = m.replace(/牌阵(?:是|为)?/, '').trim();
      if (claimed !== draw.spreadId) {
        issues.push({ severity: 'error', code: 'SPREAD_CONFLICT', message: '解释声称牌阵=' + claimed + ',实际=' + draw.spreadId });
      }
    }
  }

  // 3) CARD_CONFLICT / ORIENTATION_CONFLICT / POSITION_CONFLICT:精确 canonical 牌名匹配
  const allCardNames = new Set(TAROT_CARD_NAMES);
  for (const dc of draw.cards) {
    const card = getTarotCard(dc.cardId);
    if (!card) continue;
    const posLabel = positionLabel(dc.positionId);
    // 找到该位置标签附近的文本片段(前后 40 字符)
    const posIdx = allText.indexOf(dc.positionId) >= 0 ? allText.indexOf(dc.positionId) : allText.indexOf(posLabel.split('|')[0]);
    if (posIdx < 0) continue;
    const windowText = allText.slice(Math.max(0, posIdx - 20), posIdx + 60);
    // 在窗口内找所有已知牌名(78 张 canonical 名)
    for (const name of TAROT_CARD_NAMES) {
      if (windowText.includes(name)) {
        if (name !== card.canonicalName) {
          issues.push({ severity: 'error', code: 'CARD_CONFLICT', message: '解释称' + posLabel + '附近为' + name + ',实际为' + card.canonicalName });
        }
      }
    }
    // orientation 断言:位置(中/英)附近明确断言正/逆位与实际相反
    const wrongOrient = dc.orientation === 'upright' ? '逆位' : '正位';
    const posLabels = [posLabel.split('|')[0], posLabel.split('|')[1] ?? '', dc.positionId].filter(Boolean);
    for (const pl of posLabels) {
      const wrongRe = new RegExp(pl + '[^。;]{0,24}?' + wrongOrient);
      const wrongMs = allText.match(wrongRe);
      if (wrongMs) {
        issues.push({ severity: 'error', code: 'ORIENTATION_CONFLICT', message: '解释称' + pl + '为' + wrongOrient + ',实际为' + (dc.orientation === 'upright' ? '正位' : '逆位') });
        break;
      }
    }
  }
  // 4) INVALID_FEATURE_REF + WRONG_METHOD_EVIDENCE
  for (const s of sections) {
    for (const fid of s.featureIds ?? []) {
      if (!features.featureIds.includes(fid)) {
        issues.push({ severity: 'error', code: 'INVALID_FEATURE_REF', message: 'feature ' + fid + ' 不在 tarot 白名单' });
      }
    }
    for (const rid of s.ruleIds ?? []) {
      if (!rid.startsWith('tarot.')) {
        issues.push({ severity: 'error', code: 'WRONG_METHOD_EVIDENCE', message: 'rule ' + rid + ' 非 tarot 证据(跨方法污染)' });
      }
    }
  }

  // 5) UNSUPPORTED_FACT_CLAIM:声称抽到盘面没有的牌
  const presentIds = draw.cards.map((c) => c.cardId);
  const claimedCards = allText.match(/(The [A-Z][a-z]+(?: [A-Z][a-z]+)?)/g) ?? [];
  for (const name of claimedCards) {
    const id = Object.values({}) as string[];
    // 简化:检查知名大阿卡纳名
    const known: Record<string, string> = { 'The Fool': 'major.the_fool', 'The Tower': 'major.the_tower', 'The Sun': 'major.the_sun', 'The Moon': 'major.the_moon', 'The Star': 'major.the_star', 'The Lovers': 'major.the_lovers', 'The Hermit': 'major.the_hermit', 'The World': 'major.the_world', 'Death': 'major.death', 'The Magician': 'major.the_magician' };
    if (known[name]) {
      const cardId = known[name];
      const present = draw.cards.find((c) => c.cardId === cardId);
      // 若该位置未含此牌,且文本断言它"出现/抽到"
      if (!present && new RegExp(name + '.*(?:出现|抽到|在.*位置|在.*牌)').test(allText)) {
        issues.push({ severity: 'error', code: 'UNSUPPORTED_FACT_CLAIM', message: '文本断言' + name + '出现,但盘面未抽到' });
      }
    }
    void id;
  }

  return issues;
}

function positionLabel(positionId: string): string {
  const map: Record<string, string> = { past: '过去', present: '现在|当下|当前', future: '未来' };
  return map[positionId] ?? positionId;
}