/**
 * 知识层类型(Stage 4;纯 TS,不依赖 React/Next/数据库)
 */
import type { BaziChartData } from '@fate-platform/schemas';

export type KnowledgeStatus = 'verified' | 'reviewed' | 'draft' | 'blocked';

export type SourceStatus = 'APPROVED' | 'RESEARCH_ONLY' | 'BLOCKED' | 'UNKNOWN';

/** 知识条目(规范条目;Markdown+frontmatter 加载而来) */
export interface KnowledgeEntry {
  /** 稳定 KnowledgeId,如 bazi.shishen.zhengguan */
  id: string;
  method: string;
  topic: string;
  title: string;
  status: KnowledgeStatus;
  tags: string[];
  /** 来源 ID 列表(须存在于 Source Registry) */
  sources: string[];
  /** Light 层:普通用户可读 */
  summary: string;
  /** Professional 层:专业术语与规则 */
  professionalExplanation?: string;
  rules?: string[];
  cautions?: string[];
}

/** 知识来源(Source Registry 条目) */
export interface KnowledgeSource {
  id: string;
  title: string;
  type: string;
  license: string;
  copyrightStatus: string;
  status: SourceStatus;
  allowedUsage: string[];
  checkedAt: string;
  notes?: string;
}

export type KnowledgeRelation = 'definition' | 'rule' | 'context' | 'caution';

/** 知识引用:为什么被选中(可解释检索,供 Stage 5 Debug) */
export interface KnowledgeRef {
  id: string;
  relation: KnowledgeRelation;
  reason: string;
}

/** 检索结果(供 Stage 5 LLM 输入准备;含来源元数据/覆盖率/warnings) */
export interface KnowledgeContext {
  method: 'bazi';
  chartReferences: KnowledgeRef[];
  entries: KnowledgeEntry[];
  sources: KnowledgeSource[];
  coverage: Record<string, string>;
  warnings: string[];
}

export interface SearchKnowledgeOptions {
  method?: string;
  topic?: string;
  tags?: string[];
  status?: KnowledgeStatus[];
  /** 默认排除 DRAFT(§92:待复核条目不进默认上下文) */
  excludeDraft?: boolean;
  /** 长度上限(§62:上下文长度控制) */
  limit?: number;
}

export type { BaziChartData };
