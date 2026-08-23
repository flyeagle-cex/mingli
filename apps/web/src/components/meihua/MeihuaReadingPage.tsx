'use client';

import { useEffect, useState } from 'react';
import { Button, Container, ErrorState, GenerationSteps, Section } from '@fate-platform/ui';
import type { MeihuaDivinationState } from '@fate-platform/schemas';
import { SuggestedQuestions } from '../reading/SuggestedQuestions';
import { EvidencePanel } from '../reading/EvidencePanel';
import { getProductMethod } from '@/config/methods';

const ELEMENT_ZH: Record<string, string> = { wood: '木', fire: '火', earth: '土', metal: '金', water: '水' };
const RELATION_ZH: Record<string, string> = {
  bihe: '比和',
  body_generates_use: '体生用',
  use_generates_body: '用生体',
  body_controls_use: '体克用',
  use_controls_body: '用克体',
  unknown: '未知',
};

/** 六爻渲染(Visualization Only;§44:不是第二 Calculator) */
function HexagramLines({ pattern, movingLine }: { pattern: number[]; movingLine?: number }) {
  return (
    <div className="inline-flex flex-col-reverse gap-1">
      {pattern.map((v, i) => {
        const lineNo = i + 1;
        const isMoving = movingLine === lineNo;
        return (
          <div key={i} className="flex items-center justify-center gap-1">
            {v === 1 ? (
              <div className={'h-1.5 w-16 rounded bg-text-primary' + (isMoving ? ' outline outline-2 outline-offset-2 outline-seal' : '')} />
            ) : (
              <div className="flex w-16 gap-2">
                <div className={'h-1.5 flex-1 rounded bg-text-primary' + (isMoving ? ' outline outline-2 outline-offset-2 outline-seal' : '')} />
                <div className={'h-1.5 flex-1 rounded bg-text-primary' + (isMoving ? ' outline outline-2 outline-offset-2 outline-seal' : '')} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

interface ReadingApiShape {
  readingId?: string;
  chartId?: string;
  chart?: { chart?: MeihuaDivinationState };
  features?: {
    featureIds?: string[];
    elementRelation?: string;
    bodyElement?: string;
    useElement?: string;
  };
  evidence?: { engine?: string; schema?: string; verificationStatuses?: Record<string, string> };
  versions?: { engine?: string; schema?: string };
  interpretation?: unknown;
  conversation?: unknown[];
  warnings?: string[];
  error?: { code: string; message: string };
}

type Flow = 'idle' | 'loading' | 'result' | 'error';

export function MeihuaReadingPage({ initialReadingId }: { initialReadingId?: string }) {
  const [flow, setFlow] = useState<Flow>('idle');
  const [error, setError] = useState<string | null>(null);
  const [modeId, setModeId] = useState<'number' | 'time'>('number');
  const [numberA, setNumberA] = useState('123');
  const [numberB, setNumberB] = useState('456');
  const [date, setDate] = useState('2026-08-15');
  const [time, setTime] = useState('16:00');
  const [question, setQuestion] = useState('');
  const [result, setResult] = useState<ReadingApiShape | null>(null);
  const [interp, setInterp] = useState<{ summary?: { content?: string }; hexagramSection?: { content?: string }; changeSection?: { content?: string }; bodyUseSection?: { content?: string }; topicSections?: Array<{ title?: string; content?: string }>; limitations?: string[]; sources?: Array<{ ruleId?: string }> } | null>(null);
  const [chatMsgs, setChatMsgs] = useState<Array<{ role: string; content: string }>>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [interpLoading, setInterpLoading] = useState(false);
  const methodCfg = getProductMethod('meihua');
  const suggested = methodCfg?.suggestedQuestions ?? [];
  /** Stage 7-D,§12:打开历史 Reading —— 直接加载已保存快照(不重新排盘/起课/起卦,§44 成本保护) */
  useEffect(() => {
    if (!initialReadingId) return;
    (async () => {
      try {
        const res = await fetch('/api/readings/' + 'meihua' + '/' + initialReadingId);
        if (!res.ok) return;
        const data = (await res.json()) as ReadingApiShape;
        if (data.readingId) {
          setResult(data);
          if (data.interpretation) setInterp(data.interpretation as typeof interp);
          setFlow('result');
        }
      } catch { /* 历史打开失败保持表单态 */ }
    })();
  }, [initialReadingId]);
  const [showTech, setShowTech] = useState(false);
  const [topic, setTopic] = useState<string>('general');
  const [depth, setDepth] = useState<string>('standard');

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFlow('loading');
    setError(null);
    setInterp(null);
    setChatMsgs([]);
    try {
      const body: Record<string, unknown> = { modeId };
      if (modeId === 'number') { body.numberA = Number(numberA); body.numberB = Number(numberB); }
      else { body.date = date; body.time = time; }
      if (question.trim()) body.question = question.trim();
      const res = await fetch('/api/readings/meihua', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = (await res.json()) as ReadingApiShape;
      if (!res.ok || !data.readingId) {
        setError(data.error?.message ?? '起卦失败。');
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
      const res = await fetch('/api/readings/meihua/' + result.readingId + '/interpret', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: depth, topic }),
      });
      const data = (await res.json()) as { interpretation?: unknown; error?: { code: string; message: string } };
      if (!res.ok || !data.interpretation) {
        setInterp({ summary: { content: data.error?.message ?? '解读暂不可用,卦象与依据仍可查看。' }, limitations: [] });
        return;
      }
      setInterp(data.interpretation as typeof interp);
    } catch {
      setInterp({ summary: { content: '解读暂不可用,卦象与依据仍可查看。' }, limitations: [] });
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
      const res = await fetch('/api/readings/meihua/' + result.readingId + '/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: q, topic }),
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

  const state = result?.chart?.chart;
  const feats = result?.features as { elementRelation?: string; bodyElement?: string; useElement?: string; featureIds?: string[] } | undefined;

  if (flow === 'loading') {
    // §43/§44:阶段化加载(与真实 pipeline 对应:校验 → 起卦 → 整理卦象;无假百分比)
    return <Container size="md"><GenerationSteps steps={['正在校验输入', '正在起卦', '正在整理卦象']} /></Container>;
  }

  if (flow === 'error') {
    return (
      <Container size="md">
        <ErrorState title="梅花易数起卦失败" message={error ?? '发生错误。'} action={<Button variant="ghost" size="sm" onClick={() => setFlow('idle')}>返回修改</Button>} />
      </Container>
    );
  }

  return (
    <Section spacing="lg">
      <Container size="md">
        <p className="text-label font-medium uppercase tracking-widest text-text-muted">东方 · 术数</p>
        <h1 className="mt-3 font-serif text-display-sm font-semibold text-text-primary">梅花易数</h1>
        <p className="mt-3 text-body text-text-secondary">选择起卦方式与输入,卦象由确定性起卦引擎计算;AI 只解释已经生成的卦象,绝不起卦。</p>

        {flow !== 'result' ? (
          <form onSubmit={onSubmit} className="ink-panel mt-8 space-y-4 p-6">
            <label className="block">
              <span className="text-label font-medium text-text-primary">起卦方式</span>
              <select value={modeId} onChange={(e) => setModeId(e.target.value as 'number' | 'time')} className="mt-1 w-full rounded-lg border border-border bg-surface-raised px-3 py-2 text-body text-text-primary">
                <option value="number">数字起卦(两数)</option>
                <option value="time">时间起卦(农历)</option>
              </select>
            </label>
            {modeId === 'number' ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-label font-medium text-text-primary">数字一</span>
                  <input type="number" min="1" max="1000000" value={numberA} onChange={(e) => setNumberA(e.target.value)} required className="mt-1 w-full rounded-lg border border-border bg-surface-raised px-3 py-2 text-body text-text-primary" />
                </label>
                <label className="block">
                  <span className="text-label font-medium text-text-primary">数字二</span>
                  <input type="number" min="1" max="1000000" value={numberB} onChange={(e) => setNumberB(e.target.value)} required className="mt-1 w-full rounded-lg border border-border bg-surface-raised px-3 py-2 text-body text-text-primary" />
                </label>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-label font-medium text-text-primary">日期</span>
                  <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required className="mt-1 w-full rounded-lg border border-border bg-surface-raised px-3 py-2 text-body text-text-primary" />
                </label>
                <label className="block">
                  <span className="text-label font-medium text-text-primary">时间</span>
                  <input type="time" value={time} onChange={(e) => setTime(e.target.value)} required className="mt-1 w-full rounded-lg border border-border bg-surface-raised px-3 py-2 text-body text-text-primary" />
                </label>
              </div>
            )}
            <label className="block">
              <span className="text-label font-medium text-text-primary">所问之事(可选)</span>
              <input type="text" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="例如:最近的选择?" className="mt-1 w-full rounded-lg border border-border bg-surface-raised px-3 py-2 text-body text-text-primary" />
            </label>
            <Button type="submit" size="md">开始起卦</Button>
          </form>
        ) : null}

        {flow === 'result' && result && state ? (
          <div className="mt-8 space-y-4">
            {/* 01 核心摘要 */}
            <section className="ink-panel mt-6 p-5">
              <h3 className="font-serif text-heading-sm font-semibold text-text-primary">卦象</h3>
              <p className="mt-2 text-body-sm text-text-muted">起卦方式: {state.modeId === 'number' ? '数字起卦' : '时间起卦'} · 卦象已由确定性起卦引擎生成并固定</p>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-border bg-surface-raised px-4 py-3 text-center">
                  <div className="text-label text-text-muted">本卦 · {state.originalHexagram.canonicalName}(#{state.originalHexagram.number})</div>
                  <div className="mt-2"><HexagramLines pattern={state.originalHexagram.linePattern} movingLine={state.movingLine} /></div>
                  <div className="mt-2 text-body-sm text-text-secondary">上 {state.upperTrigram.canonicalName}{state.upperTrigram.symbol} · 下 {state.lowerTrigram.canonicalName}{state.lowerTrigram.symbol} · 动爻 第{state.movingLine}爻</div>
                </div>
                <div className="rounded-lg border border-border bg-surface-raised px-4 py-3 text-center">
                  <div className="text-label text-text-muted">变卦 · {state.changedHexagram.canonicalName}(#{state.changedHexagram.number})</div>
                  <div className="mt-2"><HexagramLines pattern={state.changedHexagram.linePattern} /></div>
                  <div className="mt-2 text-body-sm text-text-secondary">互卦 {state.mutualHexagram.canonicalName}(#{state.mutualHexagram.number})</div>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="rounded-full bg-border/60 px-2 py-0.5 text-label text-text-muted">体卦 {state.bodyTrigram.canonicalName}({ELEMENT_ZH[state.bodyTrigram.element] ?? ''})</span>
                <span className="rounded-full bg-border/60 px-2 py-0.5 text-label text-text-muted">用卦 {state.useTrigram.canonicalName}({ELEMENT_ZH[state.useTrigram.element] ?? ''})</span>
                {feats?.elementRelation ? (<span className="rounded-full bg-border/60 px-2 py-0.5 text-label text-text-muted">体用: {RELATION_ZH[feats.elementRelation] ?? feats.elementRelation}</span>) : null}
              </div>
            </section>

            {/* 02 盘面状态(Stage 6-J:人类可读 + 技术信息折叠) */}
            <section className="ink-panel mt-4 p-5">
              <h3 className="font-serif text-heading-sm font-semibold text-text-primary">盘面状态</h3>
              <div className="mt-3 space-y-2 text-body-sm text-text-secondary">
                <p>卦象状态:由确定性起卦引擎生成并固定。</p>
                <p>体用规则:采用当前项目设定的主流口径。</p>
              </div>
              <button
                type="button"
                onClick={() => setShowTech((v) => !v)}
                className="mt-3 text-body-sm text-text-muted underline decoration-dashed underline-offset-4 hover:text-text-primary"
              >
                {showTech ? '收起技术信息' : '查看技术信息'}
              </button>
              {showTech ? (
                <div className="mt-3 rounded-lg border border-border bg-surface-raised px-3 py-2 font-mono text-label text-text-muted">
                  <p>divinationId: {state.divinationId}</p>
                  <p>chartId: {result.chartId}</p>
                  <p>engine: {result.versions?.engine ?? '-'} · schema: {result.versions?.schema ?? '-'}</p>
                  {result.evidence?.verificationStatuses ? (
                    <p>verification: {Object.entries(result.evidence.verificationStatuses).map(([k, v]) => k + '=' + v).join(', ') || '-'}</p>
                  ) : null}
                  {feats?.featureIds?.length ? <p className="break-all">featureIds: {feats.featureIds.join(', ')}</p> : null}
                </div>
              ) : null}
            </section>

            {/* 03 AI 解读(Stage 6-K 专题 + Stage 8-F 阅读模式:简要/标准/深入/学习) */}
            <section className="ink-panel mt-4 p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-heading-sm font-semibold text-text-primary">AI 解读</h3>
                {!interp && !interpLoading && <Button size="sm" variant="ghost" onClick={onInterpret}>生成解读</Button>}
              </div>
              <div className="mt-3 space-y-3">
                <div>
                  <p className="text-label font-medium text-text-primary">想重点了解什么?</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {[{ id: 'general', label: '综合' }, { id: 'study', label: '学业' }, { id: 'career', label: '事业' }, { id: 'wealth', label: '财运' }, { id: 'relationship', label: '感情' }].map((t) => (
                      <button key={t.id} type="button" onClick={() => setTopic(t.id)}
                        className={topic === t.id ? 'rounded-full bg-seal px-3 py-1 text-label font-medium text-paper' : 'rounded-full border border-border bg-surface-raised px-3 py-1 text-label text-text-secondary hover:bg-surface'}>
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-label font-medium text-text-primary">解读深度 · 阅读模式(切换只重新生成解读,绝不重新起卦)</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {[{ id: 'concise', label: '简要' }, { id: 'standard', label: '标准' }, { id: 'deep', label: '深入' }, { id: 'learning', label: '学习' }].map((d) => (
                      <button key={d.id} type="button" onClick={() => setDepth(d.id)}
                        className={depth === d.id ? 'rounded-full bg-seal px-3 py-1 text-label font-medium text-paper' : 'rounded-full border border-border bg-surface-raised px-3 py-1 text-label text-text-secondary hover:bg-surface'}>
                        {d.label}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1 text-label text-text-muted">简要=要点速览;标准=平衡解释;深入=完整分节+依据;学习=术语解释+「为什么这样起卦」。</p>
                </div>
                {interp ? (
                  <div className="flex items-center gap-3 rounded-lg border border-dashed border-border-strong bg-surface px-3 py-2">
                    <p className="text-label text-text-muted">切换模式后点「重新生成解读」会使用一次额度(基于同一卦象,不重新起卦)。</p>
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
                  {interp.hexagramSection ? <p className="text-body text-text-secondary">{interp.hexagramSection.content}</p> : null}
                  {interp.changeSection ? <p className="text-body text-text-secondary">{interp.changeSection.content}</p> : null}
                  {interp.bodyUseSection?.content ? <p className="text-body text-text-secondary">{interp.bodyUseSection.content}</p> : null}
                  {interp.topicSections?.map((s, i) => s.content ? (<div key={'t' + i} className="rounded-lg border border-border bg-surface-raised px-3 py-2"><p className="text-body-sm text-text-secondary"><span className="font-medium text-text-primary">{s.title}</span> {s.content}</p></div>) : null)}
                  {/* §52-§58:Fact / Evidence / Interpretation 三层可区分(人类可读依据,非裸 ruleId) */}
                  <h4 className="mt-4 text-label font-medium text-text-primary">为什么这么说?</h4>
                  <EvidencePanel
                    method="meihua"
                    sources={interp.sources ?? []}
                    evidence={(result.chart as { evidence?: Array<{ rule?: string; source?: string; confidence?: string }> } | undefined)?.evidence ?? []}
                    facts={
                      [
                        '本卦 ' + state.originalHexagram.canonicalName + '(#' + state.originalHexagram.number + ') · 上卦 ' + state.upperTrigram.canonicalName + ' · 下卦 ' + state.lowerTrigram.canonicalName + ' · 动爻 第' + state.movingLine + '爻',
                        '变卦 ' + state.changedHexagram.canonicalName + '(#' + state.changedHexagram.number + ') · 互卦 ' + state.mutualHexagram.canonicalName + '(#' + state.mutualHexagram.number + ')',
                        '体卦 ' + state.bodyTrigram.canonicalName + '属' + (ELEMENT_ZH[state.bodyTrigram.element] ?? '') + ' · 用卦 ' + state.useTrigram.canonicalName + '属' + (ELEMENT_ZH[state.useTrigram.element] ?? '') + (feats?.elementRelation ? ' · 体用 ' + (RELATION_ZH[feats.elementRelation] ?? feats.elementRelation) : ''),
                      ]
                    }
                  />
                  {interp.limitations?.length ? <p className="text-body-sm text-text-muted">{interp.limitations.join(' ')}</p> : null}
                </div>
              ) : (
                !interpLoading ? <p className="mt-3 text-body-sm text-text-muted">点击「生成解读」获得基于已生成卦象的文化解释(不重新起卦)。</p> : null
              )}
            </section>

            {/* 04 继续追问(§72-§78) */}
            <section className="ink-panel mt-4 p-5">
              <h3 className="font-serif text-heading-sm font-semibold text-text-primary">继续追问</h3>
              <p className="mt-1 text-body-sm text-text-muted">正在基于本次卦象继续解释,不会重新起卦;可追问术语、依据或具体领域。</p>
              <div className="mt-3 space-y-2" aria-live="polite">
                {chatMsgs.map((m, i) => (
                  <div key={i} className={m.role === 'user' ? 'text-right text-body-sm text-text-primary' : 'rounded-lg border border-border bg-surface-raised px-3 py-2 text-body-sm text-text-secondary'}>
                    {m.role === 'user' ? '你: ' + m.content : m.content}
                  </div>
                ))}
                {chatSending ? <p className="text-body-sm text-text-muted">正在基于本次卦象组织回答…</p> : null}
                {chatError ? (
                  <p role="alert" className="rounded-lg border border-danger/30 bg-surface px-3 py-2 text-body-sm text-text-primary">
                    {chatError}
                  </p>
                ) : null}
              </div>
              <SuggestedQuestions questions={suggested} onPick={setChatInput} disabled={chatSending} className="mt-3" />
              <div className="mt-3 flex gap-2">
                <input type="text" value={chatInput} onChange={(e) => setChatInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && onChat()} placeholder="基于本次卦象,输入你的问题…" className="flex-1 rounded-lg border border-border bg-surface-raised px-3 py-2 text-body text-text-primary" />
                <Button size="sm" onClick={onChat} disabled={chatSending}>追问</Button>
              </div>
            </section>

            <Button variant="ghost" size="sm" onClick={() => { setFlow('idle'); setResult(null); }}>← 重新起卦</Button>
          </div>
        ) : null}
      </Container>
    </Section>
  );
}