/**
 * /admin/payments/review/[id](§20)—— 人工审核详情 + 安全动作(客户端组件;API 服务端 ADMIN 校验)。
 * 动作:Refresh Provider Status / Retry Fulfillment / Retry Refund Status / Issue Refund / Mark Reviewed / Escalate。
 * 禁止:Set credits / Set ends_at / 直接改库履约(页面根本不提供此类入口)。
 */
'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';

function J({ value }: { value: unknown }) {
  return <pre className="whitespace-pre-wrap break-all text-xs">{JSON.stringify(value, null, 2)}</pre>;
}

export default function ReviewDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? '';
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [reason, setReason] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/payments/review/' + id, { cache: 'no-store' });
      const j = await res.json();
      if (!res.ok) { setError(j?.error?.message ?? '加载失败'); return; }
      setData(j);
    } catch { setError('网络错误'); }
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  const act = async (action: string, body: Record<string, unknown> = {}) => {
    setBusy(action);
    setError('');
    try {
      const res = await fetch('/api/admin/payments/review/' + id + '/action', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...body }),
      });
      const j = await res.json();
      if (!res.ok) { setError(j?.error?.message ?? '操作失败(' + res.status + ')'); return; }
      await load();
    } catch { setError('网络错误'); } finally { setBusy(''); }
  };

  if (error && !data) return <div className="p-8 text-body-sm text-text-primary">加载失败:{error} <Link className="underline" href="/admin/payments/review">返回队列</Link></div>;
  if (!data) return <div className="p-8 text-body-sm text-text-muted">加载中…</div>;

  const review = (data.review ?? {}) as Record<string, unknown>;
  const order = (data.order ?? null) as Record<string, unknown> | null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="font-serif text-display-sm font-semibold text-text-primary">人工审核:{id}</h1>
        <Link className="text-ink underline text-body-sm" href="/admin/payments/review">返回队列</Link>
      </div>
      {error ? <p className="mt-3 rounded-lg border border-border bg-surface-raised p-2 text-body-sm text-text-primary">{error}</p> : null}
      <section className="ink-panel mt-4 p-5">
        <h3 className="font-serif text-heading-sm font-semibold text-text-primary">审核信息</h3>
        <J value={review} />
      </section>
      <section className="ink-panel mt-4 p-5">
        <h3 className="font-serif text-heading-sm font-semibold text-text-primary">安全动作(全部走 domain service)</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          <button disabled={!!busy} className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-body-sm disabled:opacity-40" onClick={() => act('REFRESH_PROVIDER_STATUS')}>Refresh Provider Status</button>
          <button disabled={!!busy} className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-body-sm disabled:opacity-40" onClick={() => act('RETRY_FULFILLMENT')}>Retry Fulfillment</button>
          <button disabled={!!busy} className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-body-sm disabled:opacity-40" onClick={() => act('RETRY_REFUND_STATUS')}>Retry Refund Status</button>
          <button disabled={!!busy} className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-body-sm disabled:opacity-40" onClick={() => act('MARK_REVIEWED')}>Mark Reviewed</button>
          <button disabled={!!busy} className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-body-sm disabled:opacity-40" onClick={() => act('ESCALATE', { reason })}>Escalate</button>
        </div>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="理由(reason,必填用于退款/升级)" className="rounded-lg border border-border bg-surface px-3 py-2 text-body-sm" />
          <button disabled={!!busy} className="rounded-lg border border-ink bg-ink px-3 py-2 text-body-sm text-text-on-accent disabled:opacity-40" onClick={() => act('ISSUE_REFUND', { reason })}>Issue Refund</button>
        </div>
        {busy ? <p className="mt-2 text-body-sm text-text-muted">执行中:{busy}…</p> : null}
        <p className="mt-2 text-label text-text-muted">本页面不提供 Set credits / Set ends_at / 直接改库履约入口(§20);Issue Refund 需要 reason。</p>
      </section>
      {order ? (
        <section className="ink-panel mt-4 p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">订单快照</h3>
          <J value={order} />
        </section>
      ) : null}
      {['skuSnapshot', 'paymentEvents', 'ledgerEntries', 'memberships', 'refunds', 'recoveryAttempts', 'audit'].map((k) => (
        <section key={k} className="ink-panel mt-4 p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">{k}</h3>
          <J value={(data as Record<string, unknown>)[k]} />
        </section>
      ))}
    </div>
  );
}
