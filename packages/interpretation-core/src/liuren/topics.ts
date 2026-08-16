/**
 * Liuren Topic Contracts(Stage 6-K,WP-D,§32-36)
 * 事情发展过程型输出;三传/四课/课体/六亲/天将/旬空必须引用 deterministic Features。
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

export const LIUREN_TOPIC_CONTRACTS: Record<TopicId, TopicContract> = {
  general: {
    topic: 'general',
    zhLabel: '综合',
    sections: ['整体判断', '三传(初/中/末:支、五行、六亲、天将)', '三传整体关系(只引用 transmission_relations)', '四课与课体', '旬空与落空提示(若有)', '当前主要问题', '现实建议'],
    focus: '以课体与三传为主线,组织事情起因、发展、落点的整体课盘解读。',
    guardrails: ['不得判断具体应期;六亲/天将/旬空只引用 deterministic Features;神煞/流年未计算不得引入。'],
    closingName: '一句课断',
  },
  study: {
    topic: 'study',
    zhLabel: '学业',
    sections: ['学业整体判断', '初传:当前状态(支/五行/六亲/天将)', '中传:发展过程', '末传:事情落点', '三传整体关系', '四课与课体', '考试/考核相关结构(父母/官鬼类结构,若三传有)', '学习方式与资料(印/父母类象征)', '当前主要问题', '现实建议'],
    focus: '学业主题:以三传六亲(父母=学习资料/师长,官鬼=考试压力/规则,子孙=思路发挥)与课体组织学业课解读。',
    guardrails: ['六亲只引用 deterministic liuqin;不得宣称考试必过;不得判断具体应期。'],
    closingName: '一句学业课断',
  },
  career: {
    topic: 'career',
    zhLabel: '事业',
    sections: ['事业整体', '初传/中传/末传(支/五行/六亲/天将)', '官鬼/父母/财等合法六亲(若三传有)', '课体与压力/资源/执行', '三传整体关系', '现实行动建议'],
    focus: '事业主题:以三传六亲(官鬼=压力/规则,父母=资源/平台,妻财=成果/回报)与课体组织事业课解读。',
    guardrails: ['六亲只引用 deterministic liuqin;不得宣称必升职;不得判断具体应期。'],
    closingName: '一句事业课断',
  },
  wealth: {
    topic: 'wealth',
    zhLabel: '财运',
    sections: ['财运整体', '初传/中传/末传(支/五行/六亲/天将)', '妻财类结构与资源流转(若三传有)', '课体与风险提示', '三传整体关系', '现实建议'],
    focus: '财运主题:以妻财类六亲结构与三传流转组织财运课解读;财星出现不等于一定发财。',
    guardrails: ['严禁宣称一定发财/建议投资;六亲只引用 deterministic liuqin;不得判断具体应期。'],
    closingName: '一句财运课断',
  },
  relationship: {
    topic: 'relationship',
    zhLabel: '感情',
    sections: ['关系主题总体判断', '三传(支/五行/六亲/天将)', '六亲结构(若三传有)', '四课与课体', '双方互动主题', '现实关系建议'],
    focus: '感情主题:以三传流转与六亲结构组织关系互动主题的课盘解读。',
    guardrails: ['不得宣称对方一定喜欢你/必成姻缘;六亲只引用 deterministic liuqin;不得判断具体应期。'],
    closingName: '一句感情课断',
  },
};

export function liurenTopicContract(topic: TopicId): TopicContract {
  return LIUREN_TOPIC_CONTRACTS[topic] ?? LIUREN_TOPIC_CONTRACTS.general;
}
