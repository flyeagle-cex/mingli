/**
 * 模型成本注册表(§30-§34):内部成本核算,整数微单位(microunits),绝不 float 累加。
 * 价格缺失 → CONFIG_REQUIRED(§31:绝不猜 DeepSeek 价格)。
 */
import { getSqlDriver } from '../db/sql-driver.js';

export interface ModelCostLine {
  version: number;
  provider: string;
  model: string;
  inputMicrounitsPerToken: number | null;
  outputMicrounitsPerToken: number | null;
  currency: string;
  costSource: 'CONFIG_REQUIRED' | 'OFFICIAL_CONFIG';
}

export async function getModelCost(provider: string, model: string): Promise<ModelCostLine | null> {
  const rows = await getSqlDriver().query(
    'SELECT version, provider, model, input_microunits_per_token, output_microunits_per_token, currency, cost_source FROM model_cost_versions WHERE provider = $1 AND model = $2 ORDER BY version DESC LIMIT 1',
    [provider, model],
  );
  if (rows.length === 0) return null;
  const r = rows[0] as Record<string, unknown>;
  return {
    version: Number(r.version),
    provider: String(r.provider),
    model: String(r.model),
    inputMicrounitsPerToken: r.input_microunits_per_token === null ? null : Number(r.input_microunits_per_token),
    outputMicrounitsPerToken: r.output_microunits_per_token === null ? null : Number(r.output_microunits_per_token),
    currency: String(r.currency),
    costSource: r.cost_source as ModelCostLine['costSource'],
  };
}

/** 计算内部成本(微单位整数);配置缺失返回 null → 调用方如实标 UNKNOWN(§33) */
export async function computeModelCost(provider: string, model: string, inputTokens: number, outputTokens: number): Promise<{ microunits: number; costStatus: 'ACTUAL' | 'UNKNOWN' }> {
  const line = await getModelCost(provider, model);
  if (!line || line.inputMicrounitsPerToken === null || line.outputMicrounitsPerToken === null) {
    return { microunits: 0, costStatus: 'UNKNOWN' };
  }
  return { microunits: line.inputMicrounitsPerToken * inputTokens + line.outputMicrounitsPerToken * outputTokens, costStatus: 'ACTUAL' };
}
