/**
 * 方法元数据 / Method Registry Schema(Stage 0 冻结)
 * 与 METHOD_REGISTRY.md 对应。
 */

import type { MethodId } from './fortune-chart.js';

export type MethodStatus = 'mvp' | 'coming-soon';

export type MethodInputType = 'birth' | 'question';

export interface MethodDefinition {
  methodId: MethodId;
  name: string;
  system: 'eastern' | 'western';
  status: MethodStatus;
  inputType: MethodInputType;
  /** 一句话介绍 */
  description: string;
  /** 适合探索的领域 */
  suitableFor: string[];
  /** 需要的输入字段(字段名 → 说明) */
  inputFields: Record<string, string>;
  /** 候选引擎 */
  engine: string;
  /** 版本 */
  schemaVersion: string;
  skillVersion: string;
  goldenCount: number;
  /** 路由路径 */
  path: string;
}
