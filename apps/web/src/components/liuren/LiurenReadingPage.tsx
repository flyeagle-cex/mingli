'use client';

import { useState } from 'react';
import { Button, Container, LoadingState, ErrorState, Section } from '@fate-platform/ui';
import type { LiurenChartData } from '@fate-platform/schemas';

const LESSON_TYPE_ZH: Record<string, string> = { 'zei-ke': '贼克', 'bi-yong': '比用', 'she-hai': '涉害', 'yao-ke': '遥克', 'mao-xing': '昴星', 'bie-ze': '别责', 'ba-zhuan': '八专', 'fu-yin': '伏吟', 'fan-yin': '返吟' };
const PERIOD_ZH: Record<string, string> = { day: '昼', night: '夜' };
const GENERAL_ZH: Record<string, string> = { 贵人: '贵人', 螣蛇: '螣蛇', 朱雀: '朱雀', 六合: '六合', 勾陈: '勾陈', 青龙: '青龙', 天空: '天空', 白虎: '白虎', 太常: '太常', 玄武: '玄武', 太阴: '太阴', 天后: '天后' };

interface ReadingApiShape {
  readingId?: string;
  chartId?: string;
  chart?: { chart?: LiurenChartData };
  features?: Record<string, unknown>;
  interpretation?: unknown;
  conversation?: unknown[];
  warnings?: string[];
  /** Stage 6-I:解析后的城市(中文优先输入) */
  location?: { cityZh: string; provinceZh: string; timezone: string } | null;
  error?: { code: string; message: string };
}

type Flow = 'idle' | 'loading' | 'result' | 'error';

export function LiurenReadingPage() {
  const [flow, setFlow] = useState<Flow>('idle');
  const [error, setError] = useState<string | null>(null);
  const [date, setDate] = useState('2026-08-15');
  const [time, setTime] = useState('16:00');
  const [city, setCity] = useState('');
  const [question, setQuestion] = useState('');
  const [result, setResult] = useState<ReadingApiShape | null>(null);
  const [interp, setInterp] = useState<{ summary?: { content?: string }; transmissionsSection?: { content?: string }; structure?: Array<{ title?: string; content?: string }>; limitations?: string[]; sources?: Array<{ ruleId?: string }> } | null>(null);
  const [chatMsgs, setChatMsgs] = useState<Array<{ role: string; content: string }>>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatSending, setChatSending] = useState(false);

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
    if (!result?.readingId) return;
    try {
      const res = await fetch('/api/readings/liuren/' + result.readingId + '/interpret', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'concise' }),
      });
      const data = (await res.json()) as { interpretation?: unknown; error?: { code: string; message: string } };
      if (!res.ok || !data.interpretation) {
        setInterp({ summary: { content: data.error?.message ?? '解读暂不可用,课盘与依据仍可查看。' }, limitations: [] });
        return;
      }
      setInterp(data.interpretation as typeof interp);
    } catch {
      setInterp({ summary: { content: '解读暂不可用,课盘与依据仍可查看。' }, limitations: [] });
    }
  }

  async function onChat() {
    const q = chatInput.trim();
    if (!q || !result?.readingId || chatSending) return;
    setChatSending(true);
    setChatMsgs((prev) => [...prev, { role: 'user', content: q }]);
    setChatInput('');
    try {
      const res = await fetch('/api/readings/liuren/' + result.readingId + '/chat', {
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

  const c = result?.chart?.chart;

  if (flow === 'loading') {
    return <Container size="md"><LoadingState label="正在起课…" /></Container>;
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
              <label className="block">
                <span className="text-label font-medium text-text-primary">城市(选填,中文优先)</span>
                <input type="text" value={city} onChange={(e) => setCity(e.target.value)} placeholder="请输入城市,例如:南京、北京、昆明" className="mt-1 w-full rounded-lg border border-border bg-surface-raised px-3 py-2 text-body text-text-primary" />
                <span className="mt-1 block text-body-sm text-text-muted">支持南京、北京、上海、广州、成都、昆明、杭州、西安等;留空默认中国标准时区。</span>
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
                <p className="mt-2 text-body-sm text-text-muted">起课位置:{result.location.cityZh} · {result.location.provinceZh}({result.location.timezone})</p>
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

            {/* 05 盘面状态 */}
            <section className="ink-panel mt-4 p-5">
              <h3 className="font-serif text-heading-sm font-semibold text-text-primary">盘面状态</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="rounded-full bg-border/60 px-2 py-0.5 text-label text-text-muted">干支/月将 VERIFIED_DERIVED</span>
                <span className="rounded-full bg-border/60 px-2 py-0.5 text-label text-text-muted">天地盘/四课 VERIFIED_DERIVED</span>
                <span className="rounded-full bg-border/60 px-2 py-0.5 text-label text-text-muted">三传九宗门 IMPLEMENTED</span>
              </div>
            </section>

            {/* 06 AI 解读 */}
            <section className="ink-panel mt-4 p-5">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-heading-sm font-semibold text-text-primary">AI 解读</h3>
                {!interp && <Button size="sm" variant="ghost" onClick={onInterpret}>生成解读</Button>}
              </div>
              {interp ? (
                <div className="mt-3 space-y-3">
                  <p className="text-body text-text-primary">{interp.summary?.content}</p>
                  {interp.transmissionsSection ? <p className="text-body text-text-secondary">{interp.transmissionsSection.content}</p> : null}
                  {interp.structure?.map((p, i) => p.content ? (<div key={i} className="rounded-lg border border-border bg-surface-raised px-3 py-2"><p className="text-body-sm text-text-secondary"><span className="font-medium text-text-primary">{p.title}</span> {p.content}</p></div>) : null)}
                  {interp.sources && interp.sources.length > 0 ? (
                    <div className="rounded-lg border border-border bg-surface-raised px-3 py-2">
                      <p className="text-label text-text-muted">依据: {interp.sources.map((s) => s.ruleId).slice(0, 6).join(' · ')}</p>
                    </div>
                  ) : null}
                  {interp.limitations?.length ? <p className="text-body-sm text-text-muted">{interp.limitations.join(' ')}</p> : null}
                </div>
              ) : (
                <p className="mt-3 text-body-sm text-text-muted">点击「生成解读」获得基于课盘事实与文化知识的解释(不起课)。</p>
              )}
            </section>

            {/* 07 继续追问 */}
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
                <input type="text" value={chatInput} onChange={(e) => setChatInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && onChat()} placeholder="例如:我的三传是什么?" className="flex-1 rounded-lg border border-border bg-surface-raised px-3 py-2 text-body text-text-primary" />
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