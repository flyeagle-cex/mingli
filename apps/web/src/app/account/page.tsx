'use client';

import { useEffect, useState } from 'react';
import { Button, Container, Section } from '@fate-platform/ui';

export default function AccountPage() {
  const [user, setUser] = useState<{ email: string; role: string } | null | 'loading'>('loading');

  useEffect(() => {
    fetch('/api/auth/me').then((r) => r.json()).then((d) => setUser(d.user ?? null)).catch(() => setUser(null));
  }, []);

  async function onLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/';
  }

  return (
    <Section spacing="lg">
      <Container size="sm">
        <h1 className="font-serif text-display-sm font-semibold text-text-primary">账户</h1>
        {user === 'loading' ? <p className="mt-4 text-body text-text-muted">加载中…</p> : user === null ? (
          <div className="ink-panel mt-6 space-y-3 p-6">
            <p className="text-body text-text-secondary">尚未登录。登录后可保存历史记录、收藏与分享。</p>
            <div className="flex gap-2">
              <Button href="/login">登录</Button>
              <Button href="/register" variant="secondary">注册</Button>
            </div>
          </div>
        ) : (
          <div className="ink-panel mt-6 space-y-3 p-6">
            <p className="text-body text-text-primary">{user.email}{user.role === 'admin' ? ' · 管理员' : ''}</p>
            <div className="flex flex-wrap gap-2">
              <Button href="/account/history" size="sm">历史记录</Button>
              <Button href="/account/favorites" size="sm" variant="secondary">我的收藏</Button>
              {user.role === 'admin' ? <Button href="/admin" size="sm" variant="ghost">运营监控</Button> : null}
            </div>
            <button type="button" onClick={onLogout} className="text-body-sm text-text-muted underline decoration-dashed underline-offset-4">退出登录</button>
          </div>
        )}
      </Container>
    </Section>
  );
}
