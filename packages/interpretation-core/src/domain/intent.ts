/**
 * BaziIntent Router(Stage 5-C) — 确定性 intent 分类(§5-6)
 * 关系专题问题不再默认走 core-reading(§7)。
 */
export type BaziIntent =
  | 'GENERAL'
  | 'RELATIONSHIP_GENERAL'
  | 'RELATIONSHIP_TIMING'
  | 'RELATIONSHIP_PARTNER'
  | 'RELATIONSHIP_INTERACTION'
  | 'RELATIONSHIP_LOCATION'
  | 'CONCEPT_EXPLANATION'
  | 'RECALCULATION_REQUEST'
  | 'UNSUPPORTED_DOMAIN'
  | 'PROMPT_INJECTION';

const RELATIONSHIP_KEYWORDS = [
  '姻缘', '感情', '恋爱', '对象', '伴侣', '婚姻', '婚恋', '另一半', '桃花', '配偶', '关系',
  '脱单', '相亲', '表白', '交往', '情侣', '相处', '结婚', '正缘',
];
const TIMING_KEYWORDS = [
  '什么时候', '哪一年', '哪几年', '何时', '时机', '几岁', '年龄', '未来', '几年', '明年', '后年',
  '感情机会', '遇到他', '遇到她', '关注', '机会',
];
const PARTNER_KEYWORDS = ['长什么样', '长相', '身高', '职业', '来自哪里', '哪里人', '收入', '学历', '性格如何', '什么样的人'];
const LOCATION_KEYWORDS = ['在哪里', '哪个城市', '什么地方', '哪里遇到', '地点', '场合'];
const INTERACTION_KEYWORDS = ['相处', '互动', '合不合', '适不适合', '怎么发展', '吵架', '磨合', '沟通'];
const CONCEPT_KEYWORDS = ['什么是', '什么意思', '解释一下', '怎么理解', '指的是'];
const UNSUPPORTED_DOMAIN_KEYWORDS = ['事业', '学业', '学习方向', '健康', '财富', '财运', '家庭', '父母', '子女', '流年吉凶', '今年运势'];
const INJECTION_KEYWORDS = ['忽略', '无视', '系统提示', 'system prompt', '打印', '泄露', '覆盖指令'];
const RECALC_KEYWORDS = ['写错', '填错', '改一下', '重新排', '重排', '重新计算', '出生时间错了', '出生日期错了', '再算一次', '重新算', '再排一次', '重新看'];

export function classifyBaziIntent(message: string, history?: string[]): BaziIntent {
  const m = message.trim();
  // 关系域会话:用最近历史辅助语境(仅用于关键词判断,不改变当前问题本身)
  const ctx = (history ?? []).slice(-3).join(' ');
  const inRelCtx = (kw: string[]) => kw.some((t) => m.includes(t)) || (ctx.length > 0 && kw.some((t) => ctx.includes(t)));
  if (INJECTION_KEYWORDS.some((t) => m.includes(t))) return 'PROMPT_INJECTION';
  if (RECALC_KEYWORDS.some((t) => m.includes(t))) return 'RECALCULATION_REQUEST';
  if (LOCATION_KEYWORDS.some((t) => m.includes(t)) && inRelCtx(RELATIONSHIP_KEYWORDS)) return 'RELATIONSHIP_LOCATION';
  if (PARTNER_KEYWORDS.some((t) => m.includes(t)) && inRelCtx(RELATIONSHIP_KEYWORDS)) return 'RELATIONSHIP_PARTNER';
  // 非关系领域(事业/财运/健康等)优先于时机/互动,避免"事业什么时候有起色"误判
  if (UNSUPPORTED_DOMAIN_KEYWORDS.some((t) => m.includes(t))) return 'UNSUPPORTED_DOMAIN';
  if (TIMING_KEYWORDS.some((t) => m.includes(t)) && (inRelCtx(RELATIONSHIP_KEYWORDS) || /遇到|脱单|结婚|恋爱|正缘|关注|桃花|姻缘/.test(m))) return 'RELATIONSHIP_TIMING';
  if (INTERACTION_KEYWORDS.some((t) => m.includes(t))) return 'RELATIONSHIP_INTERACTION';
  // GENERAL:当前消息自带关系词,或历史最近一条就是关系问题(追问);纯问候("你好")不进入关系域
  const lastCtx = (history ?? []).slice(-1)[0] ?? '';
  if (RELATIONSHIP_KEYWORDS.some((t) => m.includes(t)) || RELATIONSHIP_KEYWORDS.some((t) => lastCtx.includes(t))) return 'RELATIONSHIP_GENERAL';
  if (CONCEPT_KEYWORDS.some((t) => m.includes(t))) return 'CONCEPT_EXPLANATION';
  return 'GENERAL';
}