'use client';

import { useEffect, useState } from 'react';
import { Button, Container, ErrorState, GenerationSteps, Section } from '@fate-platform/ui';
import type { BaziChartData } from '@fate-platform/schemas';
import { TimeZoneSelect } from '../forms/TimeZoneSelect';
import { SuggestedQuestions } from '../reading/SuggestedQuestions';
import { EvidencePanel } from '../reading/EvidencePanel';
import { getProductMethod } from '@/config/methods';

const STEM_ELEMENT_ZH: Record<string, string> = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
const ELEMENT_ZH: Record<string, string> = { wood: '木', fire: '火', earth: '土', metal: '金', water: '水' };
const SEASON_ZH: Record<string, string> = { spring: '春', summer: '夏', autumn: '秋', winter: '冬' };
const PILLAR_LABELS: Record<string, string> = { year: '年柱', month: '月柱', day: '日柱', hour: '时柱' };

interface ReadingApiShape {
  readingId?: string;
  chartId?: string;
  chart?: { chart?: BaziChartData };
  features?: { dayMaster?: { stem: string; element: string; yinYang: string }; fourPillars?: BaziChartData['fourPillars']; fiveElementCounts?: Record<string, number>; elementPresence?: string[]; tenGods?: Record<string, string>; monthBranch?: string; season?: string; dayun?: unknown };
  interpretation?: unknown;
  conversation?: unknown[];
  warnings?: string[];
  error?: { code: string; message: string };
}

type Flow = 'idle' | 'loading' | 'result' | 'error';

export function BaziReadingPage({ initialReadingId }: { initialReadingId?: string }) {
  const [flow, setFlow] = useState<Flow>('idle');
  const [error, setError] = useState<string | null>(null);
  const [birthDate, setBirthDate] = useState('2004-03-02');
  const [birthTime, setBirthTime] = useState('13:30');
  const [timezone, setTimezone] = useState('Asia/Shanghai');
  const [gender, setGender] = useState<'male' | 'female' | ''>('female');
  const [question, setQuestion] = useState('');
  const [result, setResult] = useState<ReadingApiShape | null>(null);
  const [interp, setInterp] = useState<{ summary?: { content?: string }; dayMasterSection?: { content?: string }; pillars?: Array<{ title?: string; content?: string; ruleIds?: string[] }>; topicSections?: Array<{ title?: string; content?: string }>; limitations?: string[]; sources?: Array<{ ruleId?: string }> } | null>(null);
  const [chatMsgs, setChatMsgs] = useState<Array<{ role: string; content: string }>>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [interpLoading, setInterpLoading] = useState(false);
  const methodCfg = getProductMethod('bazi');
  const suggested = methodCfg?.suggestedQuestions ?? [];
  /** Stage 7-D,§12:打开历史 Reading —— 直接加载已保存快照(不重新排盘/起课/起卦,§44 成本保护) */
  useEffect(() => {
    if (!initialReadingId) return;
    (async () => {
      try {
        const res = await fetch('/api/readings/' + 'bazi' + '/' + initialReadingId);
        if (!res.ok) return;
        const data = (await res.json()) as ReadingApiShape;
        if (data.readingId) {
          setResult(data);
          // Stage 8-F P0 修复:恢复已保存的 AI 解读,历史重开不重新生成(不烧额度,§111)
          if (data.interpretation) setInterp(data.interpretation as typeof interp);
          setFlow('result');
        }
      } catch { /* 历史打开失败保持表单态 */ }
    })();
  }, [initialReadingId]);
  const [topic, setTopic] = useState<string>('general');
  const [depth, setDepth] = useState<string>('standard');

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFlow('loading');
    setError(null);
    setInterp(null);
    setChatMsgs([]);
    try {
      const body: Record<string, unknown> = { birthDate, birthTime, timezone };
      if (gender) body.gender = gender;
      if (question.trim()) body.question = question.trim();
      const res = await fetch('/api/readings/bazi', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = (await res.json()) as ReadingApiShape;
      if (!res.ok || !data.readingId) {
        setError(data.error?.message ?? '排盘失败。');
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
      const res = await fetch('/api/readings/bazi/' + result.readingId + '/interpret', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: depth, topic }),
      });
      const data = (await res.json()) as { interpretation?: unknown; error?: { code: string; message: string } };
      if (!res.ok || !data.interpretation) {
        const interpErr = data.error?.message ?? '解读暂不可用,盘面与依据仍可查看。';
        setInterp({ summary: { content: interpErr }, limitations: [] });
        return;
      }
      const interpData = data.interpretation as typeof interp;
      setInterp(interpData);
    } catch {
      setInterp({ summary: { content: '解读暂不可用,盘面与依据仍可查看。' }, limitations: [] });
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
      const res = await fetch('/api/readings/bazi/' + result.readingId + '/chat', {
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

  const c = result?.chart?.chart;

  if (flow === 'loading') {
    // §43/§44:阶段化加载(与真实 pipeline 对应:校验 → 计算盘面 → 整理结构;无假百分比)
    return <Container size="md"><GenerationSteps steps={['正在校验输入', '正在生成盘面', '正在整理结构']} /></Container>;
  }

  if (flow === 'error') {
    return (
      <Container size="md">
        <ErrorState title="八字排盘失败" message={error ?? '发生错误。'} action={<Button variant="ghost" size="sm" onClick={() => setFlow('idle')}>返回修改</Button>} />
      </Container>
    );
  }

  return (
    <Section spacing="lg">
      <Container size="md">
        <p className="text-label font-medium uppercase tracking-widest text-text-muted">东方 · 术数</p>
        <h1 className="mt-3 font-serif text-display-sm font-semibold text-text-primary">八字 · 四柱</h1>
        <p className="mt-3 text-body text-text-secondary">以出生年月日时形成四柱,通过五行、十神与传统框架观察特征。排盘由确定性 Calculator 完成,AI 只解释不重排。</p>

        {/* 结构化输入(§22) */}
        {flow !== 'result' ? (
          <form onSubmit={onSubmit} className="ink-panel mt-8 space-y-4 p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-label font-medium text-text-primary">出生日期</span>
                <input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} required className="mt-1 w-full rounded-lg border border-border bg-surface-raised px-3 py-2 text-body text-text-primary" />
              </label>
              <label className="block">
                <span className="text-label font-medium text-text-primary">出生时间</span>
                <input type="time" value={birthTime} onChange={(e) => setBirthTime(e.target.value)} required className="mt-1 w-full rounded-lg border border-border bg-surface-raised px-3 py-2 text-body text-text-primary" />
              </label>
              <div>
                <TimeZoneSelect
                  id="bazi-timezone"
                  value={timezone}
                  onChange={setTimezone}
                  helperText="出生地点决定当地时间;不确定请保持北京时间。"
                />
              </div>
              <label className="block">
                <span className="text-label font-medium text-text-primary">性别(可选;用于大运)</span>
                <select value={gender} onChange={(e) => setGender(e.target.value as 'male' | 'female' | '')} className="mt-1 w-full rounded-lg border border-border bg-surface-raised px-3 py-2 text-body text-text-primary">
                  <option value="">未提供</option>
                  <option value="male">男</option>
                  <option value="female">女</option>
                </select>
              </label>
            </div>
            <label className="block">
              <span className="text-label font-medium text-text-primary">想了解什么(可选)</span>
              <input type="text" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="例如:我的日主是什么?" className="mt-1 w-full rounded-lg border border-border bg-surface-raised px-3 py-2 text-body text-text-primary" />
            </label>
            <Button type="submit" size="md">开始排盘</Button>
          </form>
        ) : null}

        {/* 结果(§23) */}
        {flow === 'result' && result ? (
          <div className="mt-8 space-y-4">
            {result.warnings && result.warnings.length > 0 ? (
              <div className="rounded-lg border border-border bg-surface-raised px-4 py-3">
                {result.warnings.map((w, i) => (<p key={i} className="text-body-sm text-text-muted">⚠ {w}</p>))}
              </div>
            ) : null}

            {/* 01 核心摘要 */}
            <section className="ink-panel mt-6 p-5">
              <h3 className="font-serif text-heading-sm font-semibold text-text-primary">核心摘要</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-4">
                {c ? Object.entries(PILLAR_LABELS).map(([k, label]) => {
                  const p = c.fourPillars[k as keyof typeof c.fourPillars];
                  return p ? (
                    <div key={k} className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-center">
                      <div className="text-label text-text-muted">{label}</div>
                      <div className="mt-1 font-serif text-heading font-semibold text-text-primary">{p.stem}{p.branch}</div>
                      <div className="text-label text-text-muted">{ELEMENT_ZH[STEM_ELEMENT_ZH[p.stem] as keyof typeof ELEMENT_ZH] ?? ''} {p.branch}</div>
                    </div>
                  ) : null;
                }) : null}
              </div>
            </section>

            {/* 02 日主 */}
            {result.features?.dayMaster ? (
              <section className="ink-panel mt-4 p-5">
                <h3 className="font-serif text-heading-sm font-semibold text-text-primary">日主</h3>
                <p className="mt-3 text-body text-text-primary">
                  日主为 <span className="font-serif text-heading font-semibold">{result.features.dayMaster.stem} {ELEMENT_ZH[result.features.dayMaster.element] ?? ''} {result.features.dayMaster.yinYang === 'yang' ? '阳' : '阴'}</span>
                </p>
              </section>
            ) : null}

            {/* 03 五行 */}
            {result.features?.fiveElementCounts ? (
              <section className="ink-panel mt-4 p-5">
                <h3 className="font-serif text-heading-sm font-semibold text-text-primary">五行</h3>
                <div className="mt-3 grid grid-cols-5 gap-2">
                  {Object.entries(result.features.fiveElementCounts).map(([k, v]) => (
                    <div key={k} className="rounded-lg border border-border bg-surface-raised px-2 py-2 text-center">
                      <div className="text-body font-medium text-text-primary">{ELEMENT_ZH[k] ?? k}</div>
                      <div className="text-body-sm text-text-secondary">{v as number}</div>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {/* 04 十神 */}
            {result.features?.tenGods ? (
              <section className="ink-panel mt-4 p-5">
                <h3 className="font-serif text-heading-sm font-semibold text-text-primary">十神(四柱天干对日主)</h3>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {Object.entries(result.features.tenGods).map(([k, v]) => (
                    <div key={k} className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-body-sm">
                      <span className="font-medium text-text-primary">{PILLAR_LABELS[k] ?? k}</span>
                      <span className="ml-2 text-text-secondary">{v as string}</span>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {/* 05 月令/季节 */}
            {result.features?.monthBranch ? (
              <section className="ink-panel mt-4 p-5">
                <h3 className="font-serif text-heading-sm font-semibold text-text-primary">月令</h3>
                <p className="mt-3 text-body text-text-primary">月支 {result.features.monthBranch} · {SEASON_ZH[result.features.season ?? ''] ?? ''}季</p>
              </section>
            ) : null}

            {/* 06 验证 / 依据 */}
            <section className="ink-panel mt-4 p-5">
              <h3 className="font-serif text-heading-sm font-semibold text-text-primary">盘面状态</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="rounded-full bg-border/60 px-2 py-0.5 text-label text-text-muted">四柱 VERIFIED(56 例 Golden 对拍)</span>
                <span className="rounded-full bg-border/60 px-2 py-0.5 text-label text-text-muted">五行/十神 VERIFIED</span>
                <span className="rounded-full bg-border/60 px-2 py-0.5 text-label text-text-muted">大运 VERIFIED(结构)</span>
              </div>
            </section>

            {/* 07 AI 解读(Stage 6-K 专题 + Stage 8-F 阅读模式:简要/标准/深入/学习) */}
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
                  <p className="text-label font-medium text-text-primary">解读深度 · 阅读模式(切换只重新生成解读,绝不重新排盘)</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {[{ id: 'concise', label: '简洁' }, { id: 'standard', label: '标准' }, { id: 'deep', label: '深度' }, { id: 'learning', label: '学习' }].map((d) => (
                      <button key={d.id} type="button" onClick={() => setDepth(d.id)}
                        className={depth === d.id ? 'rounded-full bg-seal px-3 py-1 text-label font-medium text-paper' : 'rounded-full border border-border bg-surface-raised px-3 py-1 text-label text-text-secondary hover:bg-surface'}>
                        {d.label}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1 text-label text-text-muted">简洁=要点速览;标准=平衡解释;深度=完整分节+依据;学习=术语解释+「为什么这样排」。</p>
                </div>
                {interp ? (
                  <div className="flex items-center gap-3 rounded-lg border border-dashed border-border-strong bg-surface px-3 py-2">
                    <p className="text-label text-text-muted">切换模式后点「重新生成解读」会使用一次额度(基于同一盘面,不重新排盘)。</p>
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
                  {interp.dayMasterSection ? <p className="text-body text-text-secondary">{interp.dayMasterSection.content}</p> : null}
                  {interp.pillars?.map((p, i) => p.content ? (<div key={i} className="rounded-lg border border-border bg-surface-raised px-3 py-2"><p className="text-body-sm text-text-secondary"><span className="font-medium text-text-primary">{p.title}</span> {p.content}</p></div>) : null)}
                  {interp.topicSections?.map((s, i) => s.content ? (<div key={'t' + i} className="rounded-lg border border-border bg-surface-raised px-3 py-2"><p className="text-body-sm text-text-secondary"><span className="font-medium text-text-primary">{s.title}</span> {s.content}</p></div>) : null)}
                  {/* §52-§58:Fact / Evidence / Interpretation 三层可区分(人类可读依据,非裸 ruleId) */}
                  <EvidencePanel
                    method="bazi"
                    sources={interp.sources ?? []}
                    evidence={(result.chart as { evidence?: Array<{ ruleId?: string; content?: string; sourceRef?: string; confidence?: string }> } | undefined)?.evidence ?? []}
                    facts={
                      [
                        c ? Object.values(c.fourPillars).map((p) => '四柱 ' + p.stem + p.branch).join(' / ') : '',
                        result.features?.dayMaster ? '日主 ' + result.features.dayMaster.stem + '(' + (ELEMENT_ZH[result.features.dayMaster.element] ?? '') + (result.features.dayMaster.yinYang === 'yang' ? '阳' : '阴') + ')' : '',
                        result.features?.monthBranch ? '月令 ' + result.features.monthBranch + (SEASON_ZH[result.features.season ?? ''] ? ' · ' + SEASON_ZH[result.features.season ?? ''] + '季' : '') : '',
                      ].filter(Boolean)
                    }
                  />
                  {interp.limitations?.length ? <p className="text-body-sm text-text-muted">{interp.limitations.join(' ')}</p> : null}
                </div>
              ) : (
                !interpLoading ? <p className="mt-3 text-body-sm text-text-muted">点击「生成解读」获得基于盘面事实与文化知识的解释(不重新排盘)。</p> : null
              )}
            </section>

            {/* 08 继续追问(§72-§78) */}
            <section className="ink-panel mt-4 p-5">
              <h3 className="font-serif text-heading-sm font-semibold text-text-primary">继续追问</h3>
              <p className="mt-1 text-body-sm text-text-muted">正在基于本次盘面继续解释,不会重新排盘;可追问术语、依据或具体领域。</p>
              <div className="mt-3 space-y-2" aria-live="polite">
                {chatMsgs.map((m, i) => (
                  <div key={i} className={m.role === 'user' ? 'text-right text-body-sm text-text-primary' : 'rounded-lg border border-border bg-surface-raised px-3 py-2 text-body-sm text-text-secondary'}>
                    {m.role === 'user' ? '你: ' + m.content : m.content}
                  </div>
                ))}
                {chatSending ? <p className="text-body-sm text-text-muted">正在基于本次盘面组织回答…</p> : null}
                {chatError ? (
                  <p role="alert" className="rounded-lg border border-danger/30 bg-surface px-3 py-2 text-body-sm text-text-primary">
                    {chatError}
                  </p>
                ) : null}
              </div>
              <SuggestedQuestions questions={suggested} onPick={setChatInput} disabled={chatSending} className="mt-3" />
              <div className="mt-3 flex gap-2">
                <input type="text" value={chatInput} onChange={(e) => setChatInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && onChat()} placeholder="基于本次盘面,输入你的问题…" className="flex-1 rounded-lg border border-border bg-surface-raised px-3 py-2 text-body text-text-primary" />
                <Button size="sm" onClick={onChat} disabled={chatSending}>追问</Button>
              </div>
            </section>

            <Button variant="ghost" size="sm" onClick={() => { setFlow('idle'); setResult(null); }}>← 重新排盘</Button>
          </div>
        ) : null}
      </Container>
    </Section>
  );
}