'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button, EmptyState } from '@fate-platform/ui';

interface ReadingMetaItem {
  id: string; method: string; summary: string; createdAt: string; favorite: boolean; status: string;
}

const METHOD_ZH: Record<string, string> = { bazi: '八字', liuren: '大六壬', meihua: '梅花易数', astrology: '西洋占星', tarot: '塔罗' };

export function ReadingList({ favoritesOnly }: { favoritesOnly: boolean }) {
  const [items, setItems] = useState<ReadingMetaItem[] | 'loading' | 'unauthorized'>('loading');

  const load = useCallback(() => {
    fetch('/api/account/readings' + (favoritesOnly ? '?favorites=1' : ''))
      .then((r) => { if (r.status === 401) return 'unauthorized'; return r.json(); })
      .then((d) => setItems(d === 'unauthorized' ? 'unauthorized' : (d.readings ?? [])))
      .catch(() => setItems([]));
  }, [favoritesOnly]);

  useEffect(() => { load(); }, [load]);

  async function onDelete(id: string) {
    if (!window.confirm('确定删除这条记录吗?此操作不可恢复。')) return;
    await fetch('/api/account/readings?id=' + encodeURIComponent(id), { method: 'DELETE' });
    load();
  }

  async function onToggleFavorite(id: string) {
    await fetch('/api/readings/' + id + '/favorite', { method: 'POST' });
    load();
  }

  if (items === 'loading') return <p className="mt-6 text-body text-text-muted">加载中…</p>;
  if (items === 'unauthorized') {
    return (
      <div className="ink-panel mt-6 space-y-3 p-6">
        <p className="text-body text-text-secondary">请先登录后查看{favoritesOnly ? '收藏' : '历史记录'}。</p>
        <div className="flex gap-2">
          <Button href="/login">登录</Button>
          <Button href="/register" variant="secondary">注册</Button>
        </div>
      </div>
    );
  }
  if (items.length === 0) {
    return (
      <div className="mt-6">
        <EmptyState
          title={favoritesOnly ? '还没有收藏' : '还没有历史记录'}
          description={favoritesOnly
            ? '这里展示你主动保存的重要探索。完成一次解读后,点击「收藏」即可出现在这里。'
            : '这里展示你登录账户下的全部探索。选择一种方式开始第一次探索吧。'}
          action={<Button href="/east" size="sm">探索东方</Button>}
        />
      </div>
    );
  }
  return (
    <div className="mt-6 space-y-3">
      {items.map((it) => (
        <div key={it.id} className="ink-panel flex flex-wrap items-center gap-3 p-4">
          <div className="min-w-0 flex-1">
            <p className="text-label text-text-muted">{METHOD_ZH[it.method] ?? it.method} · {new Date(it.createdAt).toLocaleString('zh-CN')} · {it.status === 'failed' ? '失败' : '完成'}</p>
            <p className="mt-1 truncate text-body text-text-primary">{it.summary}</p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant={it.favorite ? 'secondary' : 'ghost'} onClick={() => onToggleFavorite(it.id)}>{it.favorite ? '已收藏' : '收藏'}</Button>
            <Button size="sm" href={'/method/' + (it.method ?? 'bazi') + '?reading=' + it.id}>打开</Button>
            <button type="button" onClick={() => onDelete(it.id)} className="rounded-lg px-2 py-1 text-body-sm text-text-muted underline decoration-dashed underline-offset-4 hover:text-danger">删除</button>
          </div>
        </div>
      ))}
    </div>
  );
}
