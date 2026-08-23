'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Container, Section } from '@fate-platform/ui';

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const res = await fetch('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
      const data = await res.json();
      if (!res.ok) { setError(data.error?.message ?? '注册失败。'); return; }
      router.push('/account/history');
    } catch { setError('网络错误,请重试。'); }
    finally { setBusy(false); }
  }

  return (
    <Section spacing="lg">
      <Container size="sm">
        <h1 className="font-serif text-display-sm font-semibold text-text-primary">注册</h1>
        <p className="mt-2 text-body text-text-secondary">注册后可保存历史记录、收藏与分享解读。不登录也可以继续体验核心排盘。</p>
        <form onSubmit={onSubmit} className="ink-panel mt-6 space-y-4 p-6">
          <label className="block">
            <span className="text-label font-medium text-text-primary">邮箱</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="mt-1 w-full rounded-lg border border-border bg-surface-raised px-3 py-2 text-body text-text-primary" autoComplete="email" />
          </label>
          <label className="block">
            <span className="text-label font-medium text-text-primary">密码(8-128 位)</span>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} maxLength={128} className="mt-1 w-full rounded-lg border border-border bg-surface-raised px-3 py-2 text-body text-text-primary" autoComplete="new-password" />
          </label>
          {error ? <p role="alert" className="text-body-sm text-danger">{error}</p> : null}
          <Button type="submit" disabled={busy}>{busy ? '注册中…' : '注册'}</Button>
          <p className="text-body-sm text-text-muted">已有账户?<a href="/login" className="text-seal underline">登录</a></p>
        </form>
      </Container>
    </Section>
  );
}
