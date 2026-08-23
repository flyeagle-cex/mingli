/**
 * Stage 7-D/E 所有权与 Reading 元数据(§8/§9/§11)
 * - create 成功后记录 ReadingMeta(ownerUserId/ownerAnonId/method/summary);
 * - 授权检查:User A 不得读/删 User B 的 private Reading;匿名只能访问自己(anon cookie)创建的;
 * - 分享链接通过 share 机制显式开放,不经此路径。
 */
import { randomUUID } from 'node:crypto';
import { readingMetaStore, type ReadingMeta } from './stores.js';
import type { AuthUser } from './auth.js';

export async function recordReadingMeta(meta: Omit<ReadingMeta, 'id'> & { id?: string }): Promise<ReadingMeta> {
  const m: ReadingMeta = {
    id: meta.id ?? 'reading-' + randomUUID(),
    ownerUserId: meta.ownerUserId,
    ownerAnonId: meta.ownerAnonId,
    method: meta.method,
    summary: meta.summary,
    createdAt: meta.createdAt,
    status: meta.status,
  };
  await readingMetaStore.create(m);
  return m;
}

export async function getReadingMeta(readingId: string): Promise<ReadingMeta | null> {
  return readingMetaStore.get(readingId);
}

export interface Requester { user: AuthUser | null; anonId: string | null; }

export function canAccessReading(meta: ReadingMeta | null, requester: Requester): boolean {
  if (!meta) return false;
  // 登录用户拥有 → 仅本人
  if (meta.ownerUserId) return requester.user?.id === meta.ownerUserId;
  // 匿名创建 → 仅同一 anon cookie
  if (meta.ownerAnonId) return requester.anonId === meta.ownerAnonId;
  return false;
}

export async function deleteReadingMeta(readingId: string): Promise<void> {
  await readingMetaStore.delete(readingId);
}

/**
 * create 成功后挂接(Stage 7-D/§44 成本保护:只保存快照元数据,不重复计算)
 * 由各 method create route 调用;失败非阻塞。
 */
export async function recordReadingCreated(method: string, reading: { readingId: string; createdAt: string; chart?: unknown }): Promise<void> {
  try {
    await recordReadingMeta({
      id: reading.readingId,
      ownerUserId: (await currentUserSafe())?.id ?? null,
      ownerAnonId: await anonIdSafe(),
      method,
      summary: summaryOf(method, reading.chart),
      createdAt: reading.createdAt,
      status: 'created',
    });
    // Stage 8-G.20(§72/§74):漏斗事件 —— form_submitted(创建请求到达)+ reading_completed(计算成功);
    // 隐私:reading 相关事件不落身份(避免出生信息与用户关联)
    trackEventSafe({ event: 'form_submitted', method, userId: null, anonId: null, success: true });
    trackEventSafe({ event: 'reading_completed', method, userId: null, anonId: null, success: true });
  } catch {
    /* non-blocking */
  }
}

import { currentUser, anonId } from './auth.js';
import { trackEvent } from './ops.js';

async function currentUserSafe() { try { return await currentUser(); } catch { return null; } }
async function anonIdSafe() { try { return await anonId(); } catch { return null; } }
function trackEventSafe(e: Parameters<typeof trackEvent>[0]) { try { trackEvent(e); } catch { /* noop */ } }

function summaryOf(method: string, chart: unknown): string {
  try {
    const c = (chart ?? {}) as { chart?: Record<string, unknown> };
    const inner = (c.chart ?? c) as Record<string, unknown>;
    switch (method) {
      case 'bazi': {
        const fp = inner.fourPillars as { day?: { stem?: string } } | undefined;
        const d = fp?.day;
        const tg = inner.tenGods as string[] | undefined;
        return '八字 · 日主' + (d?.stem ?? '?') + (tg && tg.length > 0 ? ' · ' + tg.join('/') : '');
      }
      case 'liuren': {
        const t = inner.transmissions as { initial?: string; middle?: string; final?: string } | undefined;
        return '六壬 · ' + (String(inner.lessonType ?? '')) + '课 · 三传 ' + (t ? t.initial + '→' + t.middle + '→' + t.final : '?');
      }
      case 'meihua': {
        const og = inner.originalHexagram as { canonicalName?: string } | undefined;
        return '梅花 · 本卦' + (og?.canonicalName ?? '?') + ' · 动爻' + (String(inner.movingLine ?? '?'));
      }
      case 'astrology': {
        const sm = inner.summary as { title?: string } | undefined;
        return '占星 · ' + (sm?.title ?? 'Natal Chart');
      }
      case 'tarot': {
        const sm = inner.summary as { title?: string } | undefined;
        return '塔罗 · ' + (sm?.title ?? '牌阵解读');
      }
      default:
        return method + ' 解读';
    }
  } catch {
    return method + ' 解读';
  }
}
