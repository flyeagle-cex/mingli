/**
 * 知识条目 Schema(Stage 0 冻结)
 * 与 KNOWLEDGE_SPEC.md §3 对应。
 */

export type KnowledgeType =
  | 'rule'
  | 'concept'
  | 'terminology'
  | 'classic'
  | 'example';

export type ReviewStatus = 'raw' | 'machine-reviewed' | 'human-reviewed';

export type Confidence = 'high' | 'medium' | 'low';

export interface KnowledgeEntry {
  id: string;
  method: string;
  type: KnowledgeType;
  content: string;
  source: string;
  sourceType: string;
  page?: number;
  confidence: Confidence;
  reviewStatus: ReviewStatus;
  tags: string[];
  provenance: {
    license: string;
    verifiedBy: 'human' | 'machine';
    verifiedAt: string;
  };
}
