/**
 * Stage 8-G.22(§78/§79/§136):Free Public Beta 配置 —— 显式 env,绝不靠 NODE_ENV 推断业务状态。
 * - PUBLIC_BETA_ENABLED=true:对外显示「免费体验阶段」口径;
 * - 支付仍由 PAYMENT_ENABLED 独立控制(§4 冻结);Beta 与支付是两条独立开关。
 */
export interface BetaConfig {
  publicBeta: boolean;
}

export function betaConfig(): BetaConfig {
  const v = (process.env.PUBLIC_BETA_ENABLED ?? '').trim();
  return { publicBeta: v === 'true' || v === '1' };
}
