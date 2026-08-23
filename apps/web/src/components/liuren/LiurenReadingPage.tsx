'use client';

import { useEffect, useRef, useState } from 'react';
import { Button, Container, ErrorState, GenerationSteps, Section } from '@fate-platform/ui';
import type { LiurenChartData } from '@fate-platform/schemas';
import { SuggestedQuestions } from '../reading/SuggestedQuestions';
import { EvidencePanel } from '../reading/EvidencePanel';
import { getProductMethod } from '@/config/methods';

const LESSON_TYPE_ZH: Record<string, string> = { 'zei-ke': '贼克', 'bi-yong': '比用', 'she-hai': '涉害', 'yao-ke': '遥克', 'mao-xing': '昴星', 'bie-ze': '别责', 'ba-zhuan': '八专', 'fu-yin': '伏吟', 'fan-yin': '返吟' };
const PERIOD_ZH: Record<string, string> = { day: '昼', night: '夜' };
const GENERAL_ZH: Record<string, string> = { 贵人: '贵人', 螣蛇: '螣蛇', 朱雀: '朱雀', 六合: '六合', 勾陈: '勾陈', 青龙: '青龙', 天空: '天空', 白虎: '白虎', 太常: '太常', 玄武: '玄武', 太阴: '太阴', 天后: '天后' };

interface ReadingApiShape {
  readingId?: string;
  chartId?: string;
  chart?: { chart?: LiurenChartData };
  features?: {
    featureIds?: string[];
    transmissionRelations?: Array<{ from: string; to: string; fromElement: string; toElement: string; relation: string }>;
    lessonRelations?: Array<{ order: number; upperBranch: string; lowerBranch: string; relation: string; direction: string }>;
  };
  evidence?: { engine?: string; schema?: string; verificationStatuses?: Record<string, string> };
  versions?: { engine?: string; schema?: string };
  interpretation?: unknown;
  conversation?: unknown[];
  warnings?: string[];
  /** Stage 6-I:解析后的城市(中文优先输入) */
  location?: { cityZh: string; provinceZh: string; timezone: string; level?: string } | null;
  error?: { code: string; message: string };
}

type Flow = 'idle' | 'loading' | 'result' | 'error';

export function LiurenReadingPage({ initialReadingId }: { initialReadingId?: string }) {
  const [flow, setFlow] = useState<Flow>('idle');
  const [error, setError] = useState<string | null>(null);
  const [date, setDate] = useState('2026-08-15');
  const [time, setTime] = useState('16:00');
  const [city, setCity] = useState('');
  const [question, setQuestion] = useState('');
  const [result, setResult] = useState<ReadingApiShape | null>(null);
  const [interp, setInterp] = useState<{ summary?: { content?: string }; transmissionsSection?: { content?: string }; structure?: Array<{ title?: string; content?: string }>; topicSections?: Array<{ title?: string; content?: string }>; limitations?: string[]; sources?: Array<{ ruleId?: string }> } | null>(null);
  const [chatMsgs, setChatMsgs] = useState<Array<{ role: string; content: string }>>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [interpLoading, setInterpLoading] = useState(false);
  const methodCfg = getProductMethod('liuren');
  const suggested = methodCfg?.suggestedQuestions ?? [];
  /** Stage 7-D,§12:打开历史 Reading —— 直接加载已保存快照(不重新排盘/起课/起卦,§44 成本保护) */
  useEffect(() => {
    if (!initialReadingId) return;
    (async () => {
      try {
        const res = await fetch('/api/readings/' + 'liuren' + '/' + initialReadingId);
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
  const [cityCandidates, setCityCandidates] = useState<Array<{ id: string; nameZh: string; provinceZh: string; displayName: string }>>([]);
  const [cityOpen, setCityOpen] = useState(false);
  const cityTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Stage 6-J,§20/§43:中文地点搜索候选(服务端数据集;防抖 250ms) */
  async function onCityChange(value: string) {
    setCity(value);
    if (cityTimer.current) clearTimeout(cityTimer.current);
    const q = value.trim();
    if (!q) { setCityCandidates([]); setCityOpen(false); return; }
    cityTimer.current = setTimeout(async () => {
      try {
        const res = await fetch('/api/locations/china?q=' + encodeURIComponent(q) + '&limit=8');
        const data = (await res.json()) as { results?: typeof cityCandidates };
        setCityCandidates(data.results ?? []);
        setCityOpen(true);
      } catch {
        setCityCandidates([]);
      }
    }, 250);
  }
  function selectCity(nameZh: string) {
    setCity(nameZh);
    setCityOpen(false);
    setCityCandidates([]);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFlow('loading');
    setError(null);
    setInterp(null);
    setChatMsgs([]);
    try {
      const body: Record<string, unknown> = { date, time };
      if (city.trim()) body.city = city.trim();
      if (question.trim()) body.question = question.trim();
      const res = await fetch('/api/readings/liuren', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = (await res.json()) as ReadingApiShape;
      if (!res.ok || !data.readingId) {
        setError(data.error?.message ?? '起课失败。');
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
      const res = await fetch('/api/readings/liuren/' + result.readingId + '/interpret', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: depth, topic }),
      });
      const data = (await res.json()) as { interpretation?: unknown; error?: { code: string; message: string } };
      if (!res.ok || !data.interpretation) {
        setInterp({ summary: { content: data.error?.message ?? '解读暂不可用,课盘与依据仍可查看。' }, limitations: [] });
        return;
      }
      setInterp(data.interpretation as typeof interp);
    } catch {
      setInterp({ summary: { content: '解读暂不可用,课盘与依据仍可查看。' }, limitations: [] });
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
      const res = await fetch('/api/readings/liuren/' + result.readingId + '/chat', {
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

  const c = result?.chart?.chart;
  const feats = result?.features;

  if (flow === 'loading') {
    // §43/§44:阶段化加载(与真实 pipeline 对应:校验 → 起课 → 整理盘面;无假百分比)
    return <Container size="md"><GenerationSteps steps={['正在校验输入', '正在起课', '正在整理盘面']} /></Container>;
  }

  if (flow === 'error') {
    return (
      <Container size="md">
        <ErrorState title="大六壬起课失败" message={error ?? '发生错误。'} action={<Button variant="ghost" size="sm" onClick={() => setFlow('idle')}>返回修改</Button>} />
      </Container>
    );
  }

  return (
    <Section spacing="lg">
      <Container size="md">
        <p className="text-label font-medium uppercase tracking-widest text-text-muted">东方 · 术数</p>
        <h1 className="mt-3 font-serif text-display-sm font-semibold text-text-primary">大六壬</h1>
        <p className="mt-3 text-body text-text-secondary">以提问时刻(占时)起课:天地盘、四课、三传由确定性 Calculator 计算,AI 只解释不起课。</p>

        {flow !== 'result' ? (
          <form onSubmit={onSubmit} className="ink-panel mt-8 space-y-4 p-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block">
                <span className="text-label font-medium text-text-primary">日期</span>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required className="mt-1 w-full rounded-lg border border-border bg-surface-raised px-3 py-2 text-body text-text-primary" />
              </label>
              <label className="block">
                <span className="text-label font-medium text-text-primary">时间(占时)</span>
                <input type="time" value={time} onChange={(e) => setTime(e.target.value)} required className="mt-1 w-full rounded-lg border border-border bg-surface-raised px-3 py-2 text-body text-text-primary" />
              </label>
              <label className="block relative">
                <span className="text-label font-medium text-text-primary">城市(选填,中文优先)</span>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => onCityChange(e.target.value)}
                  onFocus={() => { if (cityCandidates.length > 0) setCityOpen(true); }}
                  placeholder="请输入城市,例如:南京、苏州、昆明"
                  autoComplete="off"
                  className="mt-1 w-full rounded-lg border border-border bg-surface-raised px-3 py-2 text-body text-text-primary"
                />
                <span className="mt-1 block text-body-sm text-text-muted">支持全国地级行政区(地级市/自治州/地区);留空默认中国标准时区。</span>
                {cityOpen && cityCandidates.length > 0 ? (
                  <ul className="absolute z-10 mt-1 w-full rounded-lg border border-border bg-surface-raised shadow-md">
                    {cityCandidates.map((c) => (
                      <li key={c.id}>
                        <button
                          type="button"
                          onClick={() => selectCity(c.nameZh)}
                          className="block w-full px-3 py-2 text-left text-body-sm text-text-primary hover:bg-surface"
                        >
                          {c.displayName}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </label>
            </div>
            <label className="block">
              <span className="text-label font-medium text-text-primary">所问之事(可选)</span>
              <input type="text" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="例如:我的三传是什么?" className="mt-1 w-full rounded-lg border border-border bg-surface-raised px-3 py-2 text-body text-text-primary" />
            </label>
            <Button type="submit" size="md">开始起课</Button>
          </form>
        ) : null}

        {flow === 'result' && result && c ? (
          <div className="mt-8 space-y-4">
            {result.warnings && result.warnings.length > 0 ? (
              <div className="rounded-lg border border-border bg-surface-raised px-4 py-3">
                {result.warnings.map((w, i) => (<p key={i} className="text-body-sm text-text-muted">⚠ {w}</p>))}
              </div>
            ) : null}

            {/* 01 核心摘要 */}
            <section className="ink-panel mt-6 p-5">
              <h3 className="font-serif text-heading-sm font-semibold text-text-primary">核心摘要</h3>
              {result.location ? (
                <p className="mt-2 text-body-sm text-text-muted">起课位置:{result.location.cityZh} · {result.location.provinceZh} · 北京时间 UTC+8</p>
              ) : null}
              <div className="mt-3 grid gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-center"><div className="text-label text-text-muted">日干支</div><div className="mt-1 font-serif text-heading font-semibold text-text-primary">{c.dayGanzhi.stem}{c.dayGanzhi.branch}</div></div>
                <div className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-center"><div className="text-label text-text-muted">月将</div><div className="mt-1 font-serif text-heading font-semibold text-text-primary">{c.monthGeneral.name}</div><div className="text-label text-text-muted">({c.monthGeneral.branch})</div></div>
                <div className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-center"><div className="text-label text-text-muted">占时</div><div className="mt-1 font-serif text-heading font-semibold text-text-primary">{c.zhanShi}{PERIOD_ZH[c.period] ?? ''}</div></div>
                <div className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-center"><div className="text-label text-text-muted">课体</div><div className="mt-1 font-serif text-heading font-semibold text-text-primary">{LESSON_TYPE_ZH[c.lessonType] ?? c.lessonType}</div></div>
              </div>
            </section>

            {/* 02 天地盘 */}
            <section className="ink-panel mt-4 p-5">
              <h3 className="font-serif text-heading-sm font-semibold text-text-primary">天地盘</h3>
              <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6">
                {c.plates.entries.map((e) => (
                  <div key={e.earthBranch} className="rounded-lg border border-border bg-surface-raised px-2 py-2 text-center">
                    <div className="text-label text-text-muted">地 {e.earthBranch}</div>
                    <div className="font-serif text-heading font-semibold text-text-primary">{e.heavenBranch}</div>
                    <div className="text-label text-text-muted">{e.general ? GENERAL_ZH[e.general] ?? e.general : ''}</div>
                  </div>
                ))}
              </div>
            </section>

            {/* 03 四课 */}
            <section className="ink-panel mt-4 p-5">
              <h3 className="font-serif text-heading-sm font-semibold text-text-primary">四课</h3>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {c.fourLessons.map((l) => (
                  <div key={l.order} className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-center">
                    <div className="text-label text-text-muted">第{l.order}课({l.role === 'gan' ? '干' : '支'})</div>
                    <div className="mt-1 text-body font-medium text-text-primary">{l.lowerBranch} → {l.upperBranch}</div>
                  </div>
                ))}
              </div>
            </section>

            {/* 04 三传 */}
            <section className="ink-panel mt-4 p-5">
              <h3 className="font-serif text-heading-sm font-semibold text-text-primary">三传</h3>
              <div className="mt-3 grid grid-cols-4 gap-2">
                <div className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-center"><div className="text-label text-text-muted">初传(发用)</div><div className="mt-1 font-serif text-heading font-semibold text-text-primary">{c.transmissions.initial}</div></div>
                <div className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-center"><div className="text-label text-text-muted">中传</div><div className="mt-1 font-serif text-heading font-semibold text-text-primary">{c.transmissions.middle}</div></div>
                <div className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-center"><div className="text-label text-text-muted">末传</div><div className="mt-1 font-serif text-heading font-semibold text-text-primary">{c.transmissions.final}</div></div>
                <div className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-center"><div className="text-label text-text-muted">贵人</div><div className="mt-1 font-serif text-heading font-semibold text-text-primary">{c.nobleman.activeGui}</div></div>
              </div>
            </section>

            {/* 05 盘面状态(Stage 6-J:人类可读 + 技术信息折叠) */}
            <section className="ink-panel mt-4 p-5">
              <h3 className="font-serif text-heading-sm font-semibold text-text-primary">盘面状态</h3>
              <div className="mt-3 space-y-2 text-body-sm text-text-secondary">
                <p>干支 / 月将:由确定性历法模块生成。</p>
                <p>天地盘 / 四课:由规则引擎确定。</p>
                <p>三传:采用当前项目实现的主流九宗门规则。</p>
                <p>确定性关系:三传生克与四课关系由规则引擎生成,人类可读展示见下方依据面板。</p>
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
                  <p>readingId: {result.readingId}</p>
                  <p>chartId: {result.chartId}</p>
                  <p>engine: {result.versions?.engine ?? '-'} · schema: {result.versions?.schema ?? '-'}</p>
                  {result.location?.timezone ? <p>IANA 时区: {result.location.timezone}</p> : null}
                  {result.evidence?.verificationStatuses ? (
                    <p>verification: {Object.entries(result.evidence.verificationStatuses).map(([k, v]) => k + '=' + v).join(', ') || '-'}</p>
                  ) : null}
                  {feats?.featureIds?.length ? <p className="break-all">featureIds: {feats.featureIds.join(', ')}</p> : null}
                </div>
              ) : null}
            </section>

            {/* 06 AI 解读(Stage 6-K 专题 + Stage 8-F 阅读模式:简要/标准/深入/学习) */}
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
                  <p className="text-label font-medium text-text-primary">解读深度 · 阅读模式(切换只重新生成解读,绝不重新起课)</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {[{ id: 'concise', label: '简要' }, { id: 'standard', label: '标准' }, { id: 'deep', label: '深入' }, { id: 'learning', label: '学习' }].map((d) => (
                      <button key={d.id} type="button" onClick={() => setDepth(d.id)}
                        className={depth === d.id ? 'rounded-full bg-seal px-3 py-1 text-label font-medium text-paper' : 'rounded-full border border-border bg-surface-raised px-3 py-1 text-label text-text-secondary hover:bg-surface'}>
                        {d.label}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1 text-label text-text-muted">简要=要点速览;标准=平衡解释;深入=完整分节+依据;学习=术语解释+「为什么这样起课」。</p>
                </div>
                {interp ? (
                  <div className="flex items-center gap-3 rounded-lg border border-dashed border-border-strong bg-surface px-3 py-2">
                    <p className="text-label text-text-muted">切换模式后点「重新生成解读」会使用一次额度(基于同一课盘,不重新起课)。</p>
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
                  {interp.transmissionsSection ? <p className="text-body text-text-secondary">{interp.transmissionsSection.content}</p> : null}
                  {interp.structure?.map((p, i) => p.content ? (<div key={i} className="rounded-lg border border-border bg-surface-raised px-3 py-2"><p className="text-body-sm text-text-secondary"><span className="font-medium text-text-primary">{p.title}</span> {p.content}</p></div>) : null)}
                  {interp.topicSections?.map((s, i) => s.content ? (<div key={'t' + i} className="rounded-lg border border-border bg-surface-raised px-3 py-2"><p className="text-body-sm text-text-secondary"><span className="font-medium text-text-primary">{s.title}</span> {s.content}</p></div>) : null)}
                  {/* §52-§58:Fact / Evidence / Interpretation 三层可区分(人类可读依据,非裸 ruleId) */}
                  <h4 className="mt-4 text-label font-medium text-text-primary">为什么这么说?</h4>
                  <EvidencePanel
                    method="liuren"
                    sources={interp.sources ?? []}
                    evidence={(result.chart as { evidence?: Array<{ rule?: string; source?: string; confidence?: string }> } | undefined)?.evidence ?? []}
                    facts={[
                      `日干支 ${c.dayGanzhi.stem}${c.dayGanzhi.branch} · 月将 ${c.monthGeneral.name} · 课体 ${LESSON_TYPE_ZH[c.lessonType] ?? c.lessonType}`,
                      `三传 ${c.transmissions.initial} → ${c.transmissions.middle} → ${c.transmissions.final}`,
                      `四课 ${c.fourLessons.map((l) => l.lowerBranch + '→' + l.upperBranch).join(' ')}`,
                    ]}
                  />
                  {interp.limitations?.length ? <p className="text-body-sm text-text-muted">{interp.limitations.join(' ')}</p> : null}
                </div>
              ) : (
                !interpLoading ? <p className="mt-3 text-body-sm text-text-muted">点击「生成解读」获得基于课盘事实与文化知识的解释(不起课)。</p> : null
              )}
            </section>

            {/* 07 继续追问(§72-§78) */}
            <section className="ink-panel mt-4 p-5">
              <h3 className="font-serif text-heading-sm font-semibold text-text-primary">继续追问</h3>
              <p className="mt-1 text-body-sm text-text-muted">正在基于本次课盘继续解释,不会重新起课;可追问术语、依据或具体领域。</p>
              <div className="mt-3 space-y-2" aria-live="polite">
                {chatMsgs.map((m, i) => (
                  <div key={i} className={m.role === 'user' ? 'text-right text-body-sm text-text-primary' : 'rounded-lg border border-border bg-surface-raised px-3 py-2 text-body-sm text-text-secondary'}>
                    {m.role === 'user' ? '你: ' + m.content : m.content}
                  </div>
                ))}
                {chatSending ? <p className="text-body-sm text-text-muted">正在基于本次课盘组织回答…</p> : null}
                {chatError ? (
                  <p role="alert" className="rounded-lg border border-danger/30 bg-surface px-3 py-2 text-body-sm text-text-primary">
                    {chatError}
                  </p>
                ) : null}
              </div>
              <SuggestedQuestions questions={suggested} onPick={setChatInput} disabled={chatSending} className="mt-3" />
              <div className="mt-3 flex gap-2">
                <input type="text" value={chatInput} onChange={(e) => setChatInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && onChat()} placeholder="基于本次课盘,输入你的问题…" className="flex-1 rounded-lg border border-border bg-surface-raised px-3 py-2 text-body text-text-primary" />
                <Button size="sm" onClick={onChat} disabled={chatSending}>追问</Button>
              </div>
            </section>

            <Button variant="ghost" size="sm" onClick={() => { setFlow('idle'); setResult(null); }}>← 重新起课</Button>
          </div>
        ) : null}
      </Container>
    </Section>
  );
}