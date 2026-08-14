/**
 * @fate-platform/knowledge-core — 知识层(Stage 4)
 * 纯 TypeScript;无 React/Next/数据库/向量;确定性检索。
 */
export * from './types.js';

/** 知识版本(Stage 5-A 起记录;内容更新时递增) */
export const KNOWLEDGE_VERSION = 'bazi-knowledge@0.1.0';
export { KnowledgeBase, DEFAULT_BASE } from './loader.js';
export { parseFrontmatter, parseBodySections, parseKnowledgeEntryFile } from './frontmatter.js';
export { mapChartToKnowledgeRefs, TEN_GOD_KEYS, WUXING_KEYS } from './mapping.js';
export { buildKnowledgeContext, coverageOf, CONTEXT_ENTRY_LIMIT } from './context.js';