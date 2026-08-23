'use client';

import { useEffect, useState } from 'react';
import { Button, Container, ErrorState, GenerationSteps, Section } from '@fate-platform/ui';
import type { TarotDrawState } from '@fate-platform/schemas';
import { SuggestedQuestions } from '../reading/SuggestedQuestions';
import { EvidencePanel } from '../reading/EvidencePanel';
import { getProductMethod } from '@/config/methods';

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
  const [interp, setInterp] = useState<{ summary?: { content?: string }; positions?: Array<{ title?: string; content?: string }>; themeSection?: { content?: string }; limitations?: string[]; sources?: Array<{ ruleId?: string; source?: string; title?: string }> } | null>(null);
  const [chatMsgs, setChatMsgs] = useState<Array<{ role: string; content: string }>>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [interpLoading, setInterpLoading] = useState(false);
  const [depth, setDepth] = useState<'concise' | 'detailed' | 'learning'>('concise');
  const methodCfg = getProductMethod('tarot');
  const suggested = methodCfg?.suggestedQuestions ?? [];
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
          // §44:历史 Reading 恢复已保存解读,避免重新生成消耗额度
          if (data.interpretation) setInterp(data.interpretation as typeof interp);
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
    if (!result?.readingId || interpLoading) return;
    setInterpLoading(true);
    try {
      const res = await fetch('/api/readings/tarot/' + result.readingId + '/interpret', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: depth }),
      });
      const data = (await res.json()) as { interpretation?: unknown; error?: { code: string; message: string } };
      if (!res.ok || !data.interpretation) {
        setInterp({ summary: { content: data.error?.message ?? '解读暂不可用,牌面与依据仍可查看。' }, limitations: [] });
        return;
      }
      setInterp(data.interpretation as typeof interp);
    } catch {
      setInterp({ summary: { content: '解读暂不可用,牌面与依据仍可查看。' }, limitations: [] });
    } finally {
      setInterpLoading(false);
    }
  }

  async function onChat() {
    const q = chatInput.trim();
    if (!q || !result?.readingId || chatSending) return;
    setChatSending(true);
    setChatError(null);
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
      // §78:失败保留上一轮,允许重试;不把错误伪装成助手回复
      setChatError('追问暂不可用,请重试;之前的对话仍在。');
    } finally {
      setChatSending(false);
    }
  }

  const draw = result?.chart?.chart;
  const features = result?.features as { majorArcanaCount?: number; minorArcanaCount?: number; orientationCounts?: { upright: number; reversed: number } } | undefined;

  if (flow === 'loading') {
    // 阶段化加载(与真实 pipeline 对应:校验 → 准备牌阵 → 抽取牌面 → 整理结构;无假百分比)
    return <Container size="md"><GenerationSteps steps={['正在校验输入', '正在准备牌阵', '正在抽取牌面', '正在整理结构']} /></Container>;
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
              <div className="mt-3 grid gap-4 sm:grid-cols-3">
                {draw.cards.map((c) => {
                  const parts = c.cardId.split('.');
                  const cardName = parts.slice(1).join(' ');
                  const arcana = parts[0] === 'major' ? '大阿卡纳' : parts[0] === 'minor' ? '小阿卡纳' : '';
                  const reversed = c.orientation === 'reversed';
                  return (
                    <div key={c.positionId} className="relative overflow-hidden rounded-xl border border-border bg-surface-raised px-4 py-5 text-center">
                      <div aria-hidden="true" className="pointer-events-none absolute inset-2 rounded-lg border border-border/60" />
                      <div className="relative">
                        <div className="text-label text-text-muted">{POSITION_ZH[c.positionId] ?? c.positionId}</div>
                        <div aria-hidden="true" className="mx-auto mt-3 flex h-10 w-10 items-center justify-center rounded-full border border-seal/40 text-heading text-seal">✦</div>
                        <div className="mt-2 font-serif text-heading font-semibold leading-tight text-text-primary">{cardName}</div>
                        {arcana ? <div className="mt-1 text-label text-text-muted">{arcana}</div> : null}
                        <div className={'mt-3 inline-block rounded-full px-2.5 py-0.5 text-label ' + (reversed ? 'bg-danger/10 text-danger' : 'bg-border/60 text-text-muted')}>
                          {ORIENTATION_ZH[c.orientation] ?? c.orientation}
                        </div>
                      </div>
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
                {!interp && !interpLoading && <Button size="sm" variant="ghost" onClick={onInterpret}>生成解读</Button>}
              </div>
              <div className="mt-3 space-y-3">
                <div>
                  <p className="text-label font-medium text-text-primary">解读深度</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {([{ id: 'concise', label: '简要' }, { id: 'detailed', label: '详细' }, { id: 'learning', label: '学习' }] as Array<{ id: 'concise' | 'detailed' | 'learning'; label: string }>).map((d) => (
                      <button key={d.id} type="button" onClick={() => setDepth(d.id)}
                        className={depth === d.id ? 'rounded-full bg-seal px-3 py-1 text-label font-medium text-paper' : 'rounded-full border border-border bg-surface-raised px-3 py-1 text-label text-text-secondary hover:bg-surface'}>
                        {d.label}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1 text-label text-text-muted">简要=要点速览;详细=逐牌展开;学习=术语解释+「为什么这样解读」。</p>
                </div>
                {interp ? (
                  <div className="flex items-center gap-3 rounded-lg border border-dashed border-border-strong bg-surface px-3 py-2">
                    <p className="text-label text-text-muted">切换深度后点「重新生成解读」会使用一次额度(基于同一盘面,不重新抽牌)。</p>
                    <Button size="sm" onClick={onInterpret} disabled={interpLoading}>
                      {interpLoading ? '生成中…' : '重新生成解读'}
                    </Button>
                  </div>
                ) : null}
              </div>
              {interpLoading ? (
                <GenerationSteps steps={['正在检索解释依据', '正在生成解读', '正在整理结果']} className="py-6" />
              ) : null}
              {interp ? (
                <div className="mt-3 space-y-3">
                  <p className="text-body text-text-primary">{interp.summary?.content}</p>
                  {interp.positions?.map((p, i) => p.content ? (<div key={i} className="rounded-lg border border-border bg-surface-raised px-3 py-2"><p className="text-body-sm text-text-secondary"><span className="font-medium text-text-primary">{p.title}</span> {p.content}</p></div>) : null)}
                  {interp.themeSection?.content ? <div className="rounded-lg border border-border bg-surface-raised px-3 py-2"><p className="text-body-sm text-text-secondary"><span className="font-medium text-text-primary">整体主题</span> {interp.themeSection.content}</p></div> : null}
                  {/* 事实/依据/解释三层可区分(人类可读依据,非裸 ruleId) */}
                  <EvidencePanel
                    method="tarot"
                    sources={interp.sources ?? []}
                    evidence={[]}
                    facts={[
                      draw ? '牌阵 ' + draw.spreadId + ' · 随机源 ' + draw.randomnessSource : '',
                      draw ? draw.cards.map((c) => (POSITION_ZH[c.positionId] ?? c.positionId) + ' ' + c.cardId.split('.').slice(1).join(' ') + ' · ' + (ORIENTATION_ZH[c.orientation] ?? c.orientation)).join(' / ') : '',
                      features ? '大阿卡纳 ' + (features.majorArcanaCount ?? 0) + ' · 小阿卡纳 ' + (features.minorArcanaCount ?? 0) + ' · 正位 ' + (features.orientationCounts?.upright ?? 0) + ' · 逆位 ' + (features.orientationCounts?.reversed ?? 0) : '',
                    ].filter(Boolean)}
                  />
                  {interp.limitations?.length ? <p className="text-body-sm text-text-muted">{interp.limitations.join(' ')}</p> : null}
                </div>
              ) : (
                !interpLoading ? <p className="mt-3 text-body-sm text-text-muted">点击「生成解读」获得基于已抽出牌面的文化解释(不重新抽牌)。</p> : null
              )}
            </section>

            {/* 04 继续追问 */}
            <section className="ink-panel mt-4 p-5">
              <h3 className="font-serif text-heading-sm font-semibold text-text-primary">继续追问</h3>
              <p className="mt-1 text-body-sm text-text-muted">正在基于本次牌面继续解释,不会重新抽牌;可追问术语、依据或具体领域。</p>
              <div className="mt-3 space-y-2" aria-live="polite">
                {chatMsgs.map((m, i) => (
                  <div key={i} className={m.role === 'user' ? 'text-right text-body-sm text-text-primary' : 'rounded-lg border border-border bg-surface-raised px-3 py-2 text-body-sm text-text-secondary'}>
                    {m.role === 'user' ? '你: ' + m.content : m.content}
                  </div>
                ))}
                {chatSending ? <p className="text-body-sm text-text-muted">正在基于本次牌面组织回答…</p> : null}
                {chatError ? (
                  <p role="alert" className="rounded-lg border border-danger/30 bg-surface px-3 py-2 text-body-sm text-text-primary">
                    {chatError}
                  </p>
                ) : null}
              </div>
              <SuggestedQuestions questions={suggested} onPick={setChatInput} disabled={chatSending} className="mt-3" />
              <div className="mt-3 flex gap-2">
                <input type="text" value={chatInput} onChange={(e) => setChatInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && onChat()} placeholder="基于本次牌面,输入你的问题…" className="flex-1 rounded-lg border border-border bg-surface-raised px-3 py-2 text-body text-text-primary" />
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