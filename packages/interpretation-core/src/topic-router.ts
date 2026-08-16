/**
 * Topic Router(Stage 6-K,WP-A,§6-8)
 * 只决定「用户想讨论什么主题」,绝不判断命理事实(§7)。
 * 中文别名 → TopicId;未命中 → general。
 */

export type TopicId = 'general' | 'study' | 'career' | 'wealth' | 'relationship';

export const TOPIC_LABEL_ZH: Record<TopicId, string> = {
  general: '综合',
  study: '学业',
  career: '事业',
  wealth: '财运',
  relationship: '感情',
};

export const TOPIC_IDS: readonly TopicId[] = ['general', 'study', 'career', 'wealth', 'relationship'];

const TOPIC_PATTERNS: Record<Exclude<TopicId, 'general'>, RegExp> = {
  study: /(学业|学习|考试|考研|升学|读书|成绩|备考|复习|考公|论文|学位|教育)/,
  career: /(事业|工作|求职|职业|职场|升职|跳槽|创业|项目|生意|合伙|同事|老板)/,
  wealth: /(财运|钱财|收入|财富|理财|投资|赚钱|积蓄|负债|借款|经济)/,
  relationship: /(感情|恋爱|姻缘|对象|婚姻|结婚|伴侣|情侣|暧昧|分手|复合|桃花|正缘|夫妻)/,
};

/** 中文主题问题 → TopicId(§8) */
export function routeTopic(question: string): TopicId {
  const q = (question ?? '').trim();
  if (!q) return 'general';
  // 高风险现实决策不进入主题路由(decision-boundary 先行拦截)
  if (TOPIC_PATTERNS.study.test(q)) return 'study';
  if (TOPIC_PATTERNS.career.test(q)) return 'career';
  if (TOPIC_PATTERNS.wealth.test(q)) return 'wealth';
  if (TOPIC_PATTERNS.relationship.test(q)) return 'relationship';
  return 'general';
}

/** 外部字符串 → TopicId(非法回退 general;§66 API 校验用) */
export function parseTopicId(raw: unknown): TopicId {
  if (typeof raw === 'string' && (TOPIC_IDS as readonly string[]).includes(raw)) return raw as TopicId;
  return 'general';
}

/** 是否询问具体时间/应期(§10/§36/§76 capability boundary 判定;不判断命理事实) */
export function isTimingQuestion(question: string): boolean {
  const q = (question ?? '').trim();
  if (!q) return false;
  return /(什么时候|哪年|哪月|哪一天|哪日|何时|几月|几号|几时|具体时间|应期|什么时候结婚|多久能|几年后)/.test(q);
}

/** timing 问题的确定性边界回复(§10/§36) */
export function timingBoundaryMessage(question: string): string {
  return (
    '「' + q20(question) + '」涉及具体时间判断。当前版本没有计算足以支持具体时间/应期判断的确定性特征,不能给出年份、月份或日期,也不能猜测。' +
    '可以从当前盘面/课盘/卦象的文化结构上讨论趋势与特点(例如学业、事业、感情主题下的结构分析),但不构成时间预测。'
  );
}

function q20(s: string): string {
  return s.length > 20 ? s.slice(0, 20) + '…' : s;
}
