/**
 * Calculator Tool 契约(Schema Review Gate 冻结)
 *
 * 与 METHOD_ADAPTER_SPEC.md §6 对齐:Tool 与 Skill 分离。
 * - Calculator Tool 只做确定性 Input → Chart(禁止解释/调用 LLM);
 * - Method Skill 决定何时调用、如何检查、如何组织解释(Stage 3 Skill 链路)。
 *
 * 本文件只定义接口与适配工厂,不包含任何真实排盘算法。
 */

import type { MethodAdapter } from './adapter.js';
import { toEngineOutput } from './adapter.js';

export interface CalculatorTool {
  /** 工具名,如 'bazi_calculate' */
  name: string;
  /** 工具描述(供 Harness/Skill 选择) */
  description: string;
  /** 输入 JSON Schema(方法专属;方法包实现时提供) */
  inputSchema: unknown;
  /** 确定性计算:Input → EngineOutput(内含 FortuneChart 形态的 chart) */
  execute(input: unknown): Promise<unknown>;
}

export interface CalculatorToolOptions {
  description?: string;
  inputSchema?: unknown;
}

/**
 * 将 MethodAdapter 适配为 Calculator Tool。
 * name = `${methodId}_calculate`;execute = toEngineOutput(adapter, input)。
 * 只做流程封装,不改变任何计算语义。
 */
export function createCalculatorTool(
  adapter: MethodAdapter,
  options: CalculatorToolOptions = {},
): CalculatorTool {
  return {
    name: `${adapter.methodId}_calculate`,
    description:
      options.description ??
      `计算 ${adapter.methodId} 的确定性盘面(Chart JSON)。仅执行排盘,不做解释。`,
    inputSchema: options.inputSchema ?? {},
    execute: (input: unknown) => toEngineOutput(adapter, input),
  };
}
