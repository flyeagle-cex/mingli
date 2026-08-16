/**
 * Meihua Topic Contracts(Stage 6-K,WP-E,§39-41)
 * 卦象变化型输出;本卦/动爻/变卦/互卦/体用必须引用 immutable Divination State。
 */
import type { TopicId } from '../topic-router.js';

export interface TopicContract {
  topic: TopicId;
  zhLabel: string;
  sections: string[];
  focus: string;
  guardrails: string[];
  closingName: string;
}

export const MEIHUA_TOPIC_CONTRACTS: Record<TopicId, TopicContract> = {
  general: {
    topic: 'general',
    zhLabel: '综合',
    sections: ['整体判断', '本卦:当前主题', '动爻:变化焦点', '变卦:后续趋势主题', '互卦:内部过程/隐含结构', '体用:自身与所问事项的关系', '现实建议'],
    focus: '以本卦→动爻→变卦→互卦→体用的顺序组织整体卦象解读。',
    guardrails: ['不得改变卦象/动爻/变卦/互卦/体用;不得判断具体应期;外应/神煞未实现不得引入。'],
    closingName: '一句卦断',
  },
  study: {
    topic: 'study',
    zhLabel: '学业',
    sections: ['学业整体判断', '本卦:当前学业主题', '动爻:变化焦点', '变卦:后续趋势主题', '互卦:内部过程/隐含结构', '体用:自身与所问事项的关系', '学习/考试映射', '现实建议'],
    focus: '学业主题:以卦象变化过程映射学习状态、考试与成长阶段的文化解读。',
    guardrails: ['不得宣称考试必过;不得改变卦象;不得判断具体应期。'],
    closingName: '一句学业卦断',
  },
  career: {
    topic: 'career',
    zhLabel: '事业',
    sections: ['事业整体判断', '本卦:当前事业主题', '动爻:变化焦点', '变卦:后续趋势主题', '互卦:内部过程', '体用:自身与所问事项的关系', '事业映射', '现实建议'],
    focus: '事业主题:以卦象变化过程映射事业发展阶段与选择的文化解读。',
    guardrails: ['不得宣称必升职;不得改变卦象;不得判断具体应期。'],
    closingName: '一句事业卦断',
  },
  wealth: {
    topic: 'wealth',
    zhLabel: '财运',
    sections: ['财运整体判断', '本卦:当前财运主题', '动爻:变化焦点', '变卦:后续趋势主题', '互卦:内部过程', '体用:自身与所问事项的关系', '财运映射', '现实建议'],
    focus: '财运主题:以卦象变化过程映射资源流转与财务倾向的文化解读。',
    guardrails: ['严禁宣称一定发财/建议投资;不得改变卦象;不得判断具体应期。'],
    closingName: '一句财运卦断',
  },
  relationship: {
    topic: 'relationship',
    zhLabel: '感情',
    sections: ['关系总体主题', '本卦', '动爻', '变卦', '互卦', '体用', '互动模式', '现实建议'],
    focus: '感情主题:以卦象变化过程映射关系互动模式的文化解读。',
    guardrails: ['不得宣称对方一定喜欢你/必成姻缘;不得改变卦象;不得判断具体应期。'],
    closingName: '一句感情卦断',
  },
};

export function meihuaTopicContract(topic: TopicId): TopicContract {
  return MEIHUA_TOPIC_CONTRACTS[topic] ?? MEIHUA_TOPIC_CONTRACTS.general;
}
