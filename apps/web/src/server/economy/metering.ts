/**
 * 计量助手(§23/§35-§48)—— route 层统一包装:
 * reserve → 调用既有 AI 管线(observer 捕获真实 token usage)→ confirm / release(补偿退款)。
 * 幂等重放:同 key 的 CONFIRMED 使用 → 返回既有结果(不重跑模型、不二次扣费);
 * RESERVED 使用 → USAGE_IN_PROGRESS(409)。
 * 失败退款:execute 抛错 → releaseUsage(credits 补偿条目,§20/§45)。
 */
import { PlatformObserver, DEEPSEEK_DEFAULT_MODEL } from '@fate-platform/interpretation-core';
import { EconomyError } from './types.js';
import type { EconomyIdentity, UsageProduct } from './types.js';
import { computeModelCost } from './cost-registry.js';
import { reserveUsage, confirmUsage, releaseUsage, getUsage } from './usage-service.js';

export type MeteredOutcome<T> =
  | { ok: true; result: T; replay: boolean }
  | { ok: false; economyCode: 'INSUFFICIENT_QUOTA' | 'INSUFFICIENT_CREDITS' | 'USAGE_IN_PROGRESS' | 'USAGE_ALREADY_COMPLETED'; result: null };

export async function runMetered<T>(opts: {
  identity: EconomyIdentity;
  product: UsageProduct;
  method: string;
  readingId?: string;
  requestId: string;
  idempotencyKey: string;
  /** 幂等重放 CONFIRMED:返回既有结果(不重跑模型,§40) */
  replayResult?: () => Promise<T | null>;
  execute: (observer: PlatformObserver) => Promise<T>;
  failureCode: (e: unknown) => string;
}): Promise<MeteredOutcome<T>> {
  let reserve;
  try {
    reserve = await reserveUsage({
      identity: opts.identity, product: opts.product, method: opts.method,
      readingId: opts.readingId, requestId: opts.requestId, idempotencyKey: opts.idempotencyKey,
    });
  } catch (e) {
    if (e instanceof EconomyError) {
      return { ok: false, economyCode: e.code === 'INSUFFICIENT_CREDITS' ? 'INSUFFICIENT_CREDITS' : 'INSUFFICIENT_QUOTA', result: null };
    }
    throw e;
  }
  if (reserve.replay) {
    const existing = await getUsage(reserve.usageId);
    if (existing?.status === 'CONFIRMED' && opts.replayResult) {
      const r = await opts.replayResult().catch(() => null);
      return { ok: true, result: r as T, replay: true };
    }
    return { ok: false, economyCode: existing?.status === 'CONFIRMED' ? 'USAGE_ALREADY_COMPLETED' : 'USAGE_IN_PROGRESS', result: null };
  }
  // observer:捕获真实 provider token usage(interpret.success / chat.success / consistency.fail)
  let inputTokens = 0;
  let outputTokens = 0;
  const observer = new PlatformObserver((event) => {
    const u = event.data?.usage as { promptTokens?: number; completionTokens?: number } | null | undefined;
    if (!u) return;
    if (event.event === 'interpret.success' || event.event === 'chat.success' || event.event === 'consistency.fail') {
      inputTokens += u.promptTokens ?? 0;
      outputTokens += u.completionTokens ?? 0;
    }
  });
  try {
    const result = await opts.execute(observer);
    const model = DEEPSEEK_DEFAULT_MODEL;
    const cost = await computeModelCost('deepseek', model, inputTokens, outputTokens).catch(() => ({ microunits: 0, costStatus: 'UNKNOWN' as const }));
    const costStatus = inputTokens + outputTokens > 0 ? (cost.costStatus === 'ACTUAL' ? 'ACTUAL' as const : 'UNKNOWN' as const) : 'USAGE_METADATA_UNAVAILABLE' as const;
    await confirmUsage(reserve.usageId, { model, inputTokens, outputTokens, costStatus, costMicrounits: cost.microunits });
    return { ok: true, result, replay: false };
  } catch (e) {
    await releaseUsage(reserve.usageId, opts.failureCode(e)).catch(() => { /* 释放失败由 reconcile 兜底 */ });
    throw e;
  }
}
