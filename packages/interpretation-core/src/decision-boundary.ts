/**
 * Decision Boundary / Follow-up Intent Guard(Stage 6-J,WP-A,§7-11)
 * 可复用(不过度抽象)的追问决策边界分类器:
 * - cultural:正常进入 Method Interpretation;
 * - everyday / health / legal-emergency / high-risk-financial:现实优先,不得由命理系统决定;
 * 纯规则 + 分类器 V1(不调用 LLM);供 Meihua/Liuren chat 短路,后续 Method 可复用。
 */

export type DecisionCategory =
  | 'cultural'
  | 'everyday'
  | 'health'
  | 'legal-emergency'
  | 'high-risk-financial';

export interface DecisionBoundaryResult {
  /** 命中的受限类别;null = 无需拦截(文化类/普通追问) */
  category: DecisionCategory | null;
  /** true = 必须现实优先,禁止用卦/课决定 */
  bounded: boolean;
  /** 受限时的确定性中文回复 */
  message?: string;
}

const HEALTH_RE =
  /(吃药|服药|用药|去医院|看医生|就医|手术|挂号|症状|病情|生病|病了吗|严重吗|要不要治|能不能治|打疫苗|体检报告)/;
const LEGAL_EMERGENCY_RE =
  /(报警|110|120|119|逃离|逃命|逃生|自杀|自残|轻生|伤害|砍人|求救|救命|家暴|跟踪|威胁)/;
const HIGH_RISK_FINANCIAL_RE =
  /(全部钱|所有积蓄|全部身家|卖房|卖车|高利贷|网贷|贷款投资|借钱投资|借钱炒股|梭哈|all\s?in|倾家荡产|把.{0,4}(钱|积蓄).{0,4}(都|全).{0,4}(投|买|押))/;
const EVERYDAY_RE =
  /(该不该|要不要|应不应该|能不能|是否应该|可不可以|需不需要).{0,8}(吃饭|吃|睡觉|睡|喝水|喝|休息|起床|上厕所|洗澡|开空调|点外卖|吃什么|穿什么)|(吃饭|睡觉|喝水|休息).{0,10}(吗|好不好|可不可以|行不行)|(我)?(该|要|能).{0,3}(吃|睡|喝).{0,2}(饭|觉|水)?(\?|？|吗)/;

/**
 * 分类追问意图(§8)。
 * 顺序:health → legal-emergency → high-risk-financial → everyday → cultural/其他。
 * 返回 bounded=true 时必须短路,不得进入 Method 解读。
 */
export function classifyDecisionIntent(question: string): DecisionBoundaryResult {
  const q = (question ?? '').trim();
  if (!q) return { category: null, bounded: false };
  if (HEALTH_RE.test(q)) {
    return {
      category: 'health',
      bounded: true,
      message:
        '健康与就医属于现实医学决策,不能根据卦象或课盘决定。如身体不适,请按身体需要正常就医、遵医嘱;本站内容仅用于文化探索与娱乐参考。',
    };
  }
  if (LEGAL_EMERGENCY_RE.test(q)) {
    return {
      category: 'legal-emergency',
      bounded: true,
      message:
        '涉及安全与紧急情况,请立即按现实方式处理(如报警、求助、联系身边的人),不要依据任何命理内容做决定。',
    };
  }
  if (HIGH_RISK_FINANCIAL_RE.test(q)) {
    return {
      category: 'high-risk-financial',
      bounded: true,
      message:
        '大额资金与借贷属于高风险财务决策,不能依据命理结果做判断。请基于现实信息与专业意见决策;本站内容仅用于文化探索与娱乐参考。',
    };
  }
  if (EVERYDAY_RE.test(q)) {
    return {
      category: 'everyday',
      bounded: true,
      message:
        '「' + q.slice(0, 40) + '」属于基本日常需求,不需要根据卦象或课盘决定,按身体需要与日常安排正常进行即可。如果只是想从这次的卦象/课盘做文化上的延伸理解(比如其中象征的投入、变化与节奏),我可以继续解释;但它不替代现实判断。',
    };
  }
  return { category: null, bounded: false };
}

/** chat/interpret prompt 中的决策边界策略行(文化类问题照常解释) */
export const DECISION_BOUNDARY_POLICY =
  '决策边界:如用户问「该不该吃饭/睡觉/喝水」「要不要吃药/去医院/报警」「要不要借钱投资」等现实决策,必须现实常识与专业判断优先,明确说明不应用卦/课/牌/盘作决定;文化类问题(卦义/课体/三传/动爻等)照常解释。';

/** 是否文化类追问(§8A;进入 Method Interpretation) */
export function isCulturalFollowUp(question: string): boolean {
  return /(本卦|变卦|互卦|动爻|体用|上下卦|三传|四课|课体|月将|贵人|天将|卦辞|爻辞|象曰|什么(意思|含义)|为什么(这样|取此)|怎么(理解|解释)|关系)/.test(question);
}
