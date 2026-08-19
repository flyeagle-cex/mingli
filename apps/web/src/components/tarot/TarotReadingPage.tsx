'use client';

import { useEffect, useState } from 'react';
import { Button, Container, LoadingState, ErrorState, Section } from '@fate-platform/ui';
import type { TarotDrawState } from '@fate-platform/schemas';

const ORIENTATION_ZH: Record<string, string> = { upright: '正位', reversed: '逆位' };
const POSITION_ZH: Record<string, string> = { past: '过去', present: '现在', future: '未来' };

interface ReadingApiShape {
  readingId?: string;
  chartId?: string;
  chart?: { chart?: TarotDrawState };
  features?: Record<string, unknown>;
  interpretation?: unknown;
  conversation?: unknown[];
  warnings?: string[];
  error?: { code: string; message: string };
}

type Flow = 'idle' | 'loading' | 'result' | 'error';

export function TarotReadingPage({ initialReadingId }: { initialReadingId?: string }) {
  const [flow, setFlow] = useState<Flow>('idle');
  const [error, setError] = useState<string | null>(null);
  const [spreadId, setSpreadId] = useState('three-card-past-present-future');
  const [orientationMode, setOrientationMode] = useState<'upright-and-reversed' | 'upright-only'>('upright-and-reversed');
  const [question, setQuestion] = useState('');
  const [result, setResult] = useState<ReadingApiShape | null>(null);
  const [interp, setInterp] = useState<{ summary?: { content?: string }; positions?: Array<{ title?: string; content?: string }>; themeSection?: { content?: string }; limitations?: string[]; sources?: Array<{ ruleId?: string }> } | null>(null);
  const [chatMsgs, setChatMsgs] = useState<Array<{ role: string; content: string }>>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatSending, setChatSending] = useState(false);
  /** Stage 7-D,§12:打开历史 Reading —— 直接加载已保存快照(不重新排盘/起课/起卦,§44 成本保护) */
  useEffect(() => {
    if (!initialReadingId) return;
    (async () => {
      try {
        const res = await fetch('/api/readings/' + 'tarot' + '/' + initialReadingId);
        if (!res.ok) return;
        const data = (await res.json()) as ReadingApiShape;
        if (data.readingId) {
          setResult(data);
          setFlow('result');
        }
      } catch { /* 历史打开失败保持表单态 */ }
    })();
  }, [initialReadingId]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFlow('loading');
    setError(null);
    setInterp(null);
    setChatMsgs([]);
    try {
      const body: Record<string, unknown> = { spreadId, orientationMode };
      if (question.trim()) body.question = question.trim();
      const res = await fetch('/api/readings/tarot', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = (await res.json()) as ReadingApiShape;
      if (!res.ok || !data.readingId) {
        setError(data.error?.message ?? '抽牌失败。');
        setFlow('error');
        return;
      }
      setResult(data);
      setFlow('result');
    } catch {
      setError('网络错误,请重试。');
      setFlow('error');
    }
  }

  async function onInterpret() {
    if (!result?.readingId) return;
    try {
      const res = await fetch('/api/readings/tarot/' + result.readingId + '/interpret', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'concise' }),
      });
      const data = (await res.json()) as { interpretation?: unknown; error?: { code: string; message: string } };
      if (!res.ok || !data.interpretation) {
        setInterp({ summary: { content: data.error?.message ?? '解读暂不可用,牌面与依据仍可查看。' }, limitations: [] });
        return;
      }
      setInterp(data.interpretation as typeof interp);
    } catch {
      setInterp({ summary: { content: '解读暂不可用,牌面与依据仍可查看。' }, limitations: [] });
    }
  }

  async function onChat() {
    const q = chatInput.trim();
    if (!q || !result?.readingId || chatSending) return;
    setChatSending(true);
    setChatMsgs((prev) => [...prev, { role: 'user', content: q }]);
    setChatInput('');
    try {
      const res = await fetch('/api/readings/tarot/' + result.readingId + '/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: q }),
      });
      const data = (await res.json()) as { response?: { message: string }; error?: { message: string } };
      if (!res.ok || !data.response) throw new Error(data.error?.message ?? '追问失败。');
      setChatMsgs((prev) => [...prev, { role: 'assistant', content: data.response!.message }]);
    } catch {
      setChatMsgs((prev) => [...prev, { role: 'assistant', content: '追问暂不可用,请重试。' }]);
    } finally {
      setChatSending(false);
    }
  }

  const draw = result?.chart?.chart;
  const features = result?.features as { majorArcanaCount?: number; minorArcanaCount?: number; orientationCounts?: { upright: number; reversed: number } } | undefined;

  if (flow === 'loading') {
    return <Container size="md"><LoadingState label="正在抽牌…" /></Container>;
  }

  if (flow === 'error') {
    return (
      <Container size="md">
        <ErrorState title="塔罗抽牌失败" message={error ?? '发生错误。'} action={<Button variant="ghost" size="sm" onClick={() => setFlow('idle')}>返回修改</Button>} />
      </Container>
    );
  }

  return (
    <Section spacing="lg">
      <Container size="md">
        <p className="text-label font-medium uppercase tracking-widest text-text-muted">西方 · 星辰</p>
        <h1 className="mt-3 font-serif text-display-sm font-semibold text-text-primary">塔罗</h1>
        <p className="mt-3 text-body text-text-secondary">选择牌阵与正逆位偏好,由受控抽牌引擎决定牌面;AI 只解释已经抽出的牌,绝不参与抽牌。</p>

        {flow !== 'result' ? (
          <form onSubmit={onSubmit} className="ink-panel mt-8 space-y-4 p-6">
            <label className="block">
              <span className="text-label font-medium text-text-primary">牌阵</span>
              <select value={spreadId} onChange={(e) => setSpreadId(e.target.value)} className="mt-1 w-full rounded-lg border border-border bg-surface-raised px-3 py-2 text-body text-text-primary">
                <option value="single-card">单牌(现在)</option>
                <option value="three-card-past-present-future">三牌(过去 · 现在 · 未来)</option>
              </select>
            </label>
            <label className="block">
              <span className="text-label font-medium text-text-primary">正逆位</span>
              <select value={orientationMode} onChange={(e) => setOrientationMode(e.target.value as 'upright-and-reversed' | 'upright-only')} className="mt-1 w-full rounded-lg border border-border bg-surface-raised px-3 py-2 text-body text-text-primary">
                <option value="upright-and-reversed">正位 + 逆位</option>
                <option value="upright-only">只正位</option>
              </select>
            </label>
            <label className="block">
              <span className="text-label font-medium text-text-primary">想了解什么(可选)</span>
              <input type="text" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="例如:当前的一段关系?" className="mt-1 w-full rounded-lg border border-border bg-surface-raised px-3 py-2 text-body text-text-primary" />
            </label>
            <Button type="submit" size="md">开始抽牌</Button>
          </form>
        ) : null}

        {flow === 'result' && result && draw ? (
          <div className="mt-8 space-y-4">
            {/* 01 核心摘要 */}
            <section className="ink-panel mt-6 p-5">
              <h3 className="font-serif text-heading-sm font-semibold text-text-primary">抽牌结果</h3>
              <p className="mt-2 text-body-sm text-text-muted">drawId: {draw.drawId} · 牌阵: {draw.spreadId} · 随机源: {draw.randomnessSource}</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {draw.cards.map((c) => {
                  const cardName = c.cardId.split('.').slice(1).join(' ');
                  return (
                    <div key={c.positionId} className="rounded-lg border border-border bg-surface-raised px-3 py-3 text-center">
                      <div className="text-label text-text-muted">{POSITION_ZH[c.positionId] ?? c.positionId}</div>
                      <div className="mt-1 font-serif text-heading font-semibold text-text-primary">{cardName}</div>
                      <div className="mt-1 inline-block rounded-full bg-border/60 px-2 py-0.5 text-label text-text-muted">{ORIENTATION_ZH[c.orientation] ?? c.orientation}</div>
                    </div>
                  );
                })}
              </div>
              {features ? (
                <p className="mt-3 text-body-sm text-text-muted">大阿卡纳 {features.majorArcanaCount ?? 0} · 小阿卡纳 {features.minorArcanaCount ?? 0} · 正位 {features.orientationCounts?.upright ?? 0} · 逆位 {features.orientationCounts?.reversed ?? 0}</p>
              ) : null}
            </section>

            {/* 02 盘面状态 */}
            <section className="ink-panel mt-4 p-5">
              <h3 className="font-serif text-heading-sm font-semibold text-text-primary">盘面状态</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="rounded-full bg-border/60 px-2 py-0.5 text-label text-text-muted">Draw VERIFIED(引擎确定并记录)</span>
                <span className="rounded-full bg-border/60 px-2 py-0.5 text-label text-text-muted">Immutable(不会重新抽牌)</span>
              </div>
            </section>

            {/* 03 AI 解读 */}
            <section className="ink-panel mt-4 p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-heading-sm font-semibold text-text-primary">AI 解读</h3>
                {!interp && <Button size="sm" variant="ghost" onClick={onInterpret}>生成解读</Button>}
              </div>
              {interp ? (
                <div className="mt-3 space-y-3">
                  <p className="text-body text-text-primary">{interp.summary?.content}</p>
                  {interp.positions?.map((p, i) => p.content ? (<div key={i} className="rounded-lg border border-border bg-surface-raised px-3 py-2"><p className="text-body-sm text-text-secondary"><span className="font-medium text-text-primary">{p.title}</span> {p.content}</p></div>) : null)}
                  {interp.themeSection?.content ? <div className="rounded-lg border border-border bg-surface-raised px-3 py-2"><p className="text-body-sm text-text-secondary"><span className="font-medium text-text-primary">整体主题</span> {interp.themeSection.content}</p></div> : null}
                  {interp.sources && interp.sources.length > 0 ? (
                    <div className="rounded-lg border border-border bg-surface-raised px-3 py-2">
                      <p className="text-label text-text-muted">依据: {interp.sources.map((s) => s.ruleId).slice(0, 6).join(' · ')}</p>
                    </div>
                  ) : null}
                  {interp.limitations?.length ? <p className="text-body-sm text-text-muted">{interp.limitations.join(' ')}</p> : null}
                </div>
              ) : (
                <p className="mt-3 text-body-sm text-text-muted">点击「生成解读」获得基于已抽出牌面的文化解释(不重新抽牌)。</p>
              )}
            </section>

            {/* 04 继续追问 */}
            <section className="ink-panel mt-4 p-5">
              <h3 className="font-serif text-heading-sm font-semibold text-text-primary">继续追问</h3>
              <div className="mt-3 space-y-2">
                {chatMsgs.map((m, i) => (
                  <div key={i} className={m.role === 'user' ? 'text-right text-body-sm text-text-primary' : 'rounded-lg border border-border bg-surface-raised px-3 py-2 text-body-sm text-text-secondary'}>
                    {m.role === 'user' ? '你: ' + m.content : m.content}
                  </div>
                ))}
              </div>
              <div className="mt-3 flex gap-2">
                <input type="text" value={chatInput} onChange={(e) => setChatInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && onChat()} placeholder="例如:第二张牌为什么这样解释?" className="flex-1 rounded-lg border border-border bg-surface-raised px-3 py-2 text-body text-text-primary" />
                <Button size="sm" onClick={onChat} disabled={chatSending}>追问</Button>
              </div>
            </section>

            <Button variant="ghost" size="sm" onClick={() => { setFlow('idle'); setResult(null); }}>← 重新抽牌</Button>
          </div>
        ) : null}
      </Container>
    </Section>
  );
}