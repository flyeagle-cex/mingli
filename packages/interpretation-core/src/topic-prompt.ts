/**
 * Topic Prompt 组装共享(Stage 6-K,§5/§42-46)
 * - normalizeInterpretMode:concise/standard/deep(detailed→standard,learning→deep 兼容);
 * - resolveTopic:显式 topic 优先,否则 routeTopic(question);
 * - topicPromptBlock + DEPTH_GUIDE:各 Method pipeline 复用。
 */
import { parseTopicId, routeTopic, TOPIC_LABEL_ZH, type TopicId } from './topic-router.js';

export type InterpretMode = 'concise' | 'standard' | 'deep';

export function normalizeInterpretMode(mode?: string): InterpretMode {
  if (mode === 'standard' || mode === 'deep') return mode;
  if (mode === 'detailed') return 'standard';
  if (mode === 'learning') return 'deep';
  return 'concise';
}

export function resolveTopic(topicInput: unknown, question?: string): TopicId {
  if (typeof topicInput === 'string' && topicInput.length > 0) return parseTopicId(topicInput);
  return routeTopic(question ?? '');
}

export interface TopicPromptContract {
  zhLabel: string;
  sections: string[];
  focus: string;
  guardrails: string[];
  closingName: string;
}

export function topicPromptBlock(contract: TopicPromptContract, topic: TopicId): string {
  const lines: string[] = [];
  lines.push('== TOPIC(' + TOPIC_LABEL_ZH[topic] + ',' + topic + ') ==');
  lines.push('focus: ' + contract.focus);
  lines.push('sections:按顺序输出为 topicSections[](每节 title 用下列名称;最后一节 title=「' + contract.closingName + '」,1-2 句):');
  lines.push('  ' + contract.sections.join(' → '));
  lines.push('guardrails(主题级):');
  for (const g of contract.guardrails) lines.push('  - ' + g);
  lines.push('文风:内容精炼,直接给出文化解释;避免每节重复同一套语(如反复使用「从这一传统解释框架看」);不写与主题无关的空话。');
  return lines.join(String.fromCharCode(10));
}

export const DEPTH_GUIDE: Record<InterpretMode, string> = {
  concise:
    '深度=concise:总字数约 300-500 字;topicSections 精简为 2-3 个关键小节;保留现实建议与一句总结;不得为了短而只复述盘面。',
  standard:
    '深度=standard(默认):总字数约 800-1600 字;按 TOPIC sections 完整组织(总体判断→核心结构→专题解释→关键矛盾/优势→现实建议→一句总结)。',
  deep:
    '深度=deep:总字数约 1800-3000 字;允许逐柱/逐传/逐卦、逐 Feature 展开;禁止为凑字数重复、空话或虚构;若证据不足宁可 1200 字。',
};
