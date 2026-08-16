/**
 * Bazi Topic Contracts(Stage 6-K,WP-C,§18-23)
 * 每个 Topic 的独立输出契约(结构/焦点/护栏);Prompt 组装使用。
 * 命局结构型输出;所有十神/五行/大运必须引用 deterministic Features。
 */
import type { TopicId } from '../topic-router.js';

export interface TopicContract {
  topic: TopicId;
  zhLabel: string;
  /** 输出小节结构(放入 structure[]) */
  sections: string[];
  /** 本主题聚焦什么(指导模型,不是事实) */
  focus: string;
  /** 主题级护栏 */
  guardrails: string[];
  /** 一句总结的称呼 */
  closingName: string;
}

export const BAZI_TOPIC_CONTRACTS: Record<TopicId, TopicContract> = {
  general: {
    topic: 'general',
    zhLabel: '综合',
    sections: ['四柱概览', '日主', '五行分布', '十神结构', '结构特点', '大运背景(若有)', '优势', '需要留意', '现实建议'],
    focus: '整体命局结构:日主、五行分布、十神结构、月令与大运背景,给出一份完整的命局结构解读。',
    guardrails: ['不得输出格局/喜用神/身强身弱(未计算);大运只引用 Feature 已有内容。'],
    closingName: '一句命理解读',
  },
  study: {
    topic: 'study',
    zhLabel: '学业',
    sections: ['学业总体特点', '日主与学习方式', '十神与学习倾向(正印/偏印/食神/伤官/官杀 等合法十神)', '知识吸收与输出方式', '考试/考核相关结构', '大运背景(若有)', '容易出现的问题', '现实学习建议'],
    focus: '学业主题:以日主、印星类与食伤类十神、官杀类结构与月令为线索,组织学习方式、吸收/输出、考试表现的传统文化解释。',
    guardrails: ['印/食伤/官杀等十神只能引用 deterministic ten_gods;不得把单一十神变成确定人格诊断;不得宣称某次考试必过。'],
    closingName: '一句学业总结',
  },
  career: {
    topic: 'career',
    zhLabel: '事业',
    sections: ['事业整体结构', '规则/责任(官杀类十神,若盘中有)', '输出/技能(食伤类,若盘中有)', '资源/学习(印星类,若盘中有)', '财富倾向(财星类,若盘中有)', '当前大运背景(若有)', '适合的工作方式', '现实建议'],
    focus: '事业主题:以官杀(规则/责任)、食伤(输出/技能)、印(资源/学习)、财(成果/回报)四类十神结构组织事业解读。',
    guardrails: ['不得建议具体行业岗位承诺;不得宣称必升职;十神只引用 deterministic ten_gods。'],
    closingName: '一句事业总结',
  },
  wealth: {
    topic: 'wealth',
    zhLabel: '财运',
    sections: ['财运整体结构', '资源管理倾向', '收入方式(财星类结构,若盘中有)', '风险偏好(比劫/官杀结构)', '积累方式(印/库相关结构)', '大运背景(若有)', '需要留意', '现实建议'],
    focus: '财运主题:以财星类与比劫、官杀、印的结构关系组织资源管理/收入方式/风险偏好的传统文化解释。',
    guardrails: ['严禁宣称一定发财/建议买股票/下注;只做文化性反思;财星只引用 deterministic ten_gods。'],
    closingName: '一句财运总结',
  },
  relationship: {
    topic: 'relationship',
    zhLabel: '感情',
    sections: ['整体关系主题', '日主与关系表达', '盘中合法财/官等十神结构', '互动倾向', '可能需要注意的关系模式', '大运背景(若有)', '现实建议'],
    focus: '感情主题:以日主与财/官等合法十神结构组织互动倾向与关系模式的传统文化解释。',
    guardrails: ['本盘未提供性别字段:不得使用「财为妻/官为夫」的性别化固定映射(除非 conversation 明确提供性别);不得宣称某人一定喜欢你/必有姻缘。'],
    closingName: '一句感情总结',
  },
};

export function baziTopicContract(topic: TopicId): TopicContract {
  return BAZI_TOPIC_CONTRACTS[topic] ?? BAZI_TOPIC_CONTRACTS.general;
}
