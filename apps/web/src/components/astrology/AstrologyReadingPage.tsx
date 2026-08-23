'use client';

import { useEffect, useState } from 'react';
import { Button, Container, Input, ErrorState, GenerationSteps, Section } from '@fate-platform/ui';
import type { AstrologyChartData, AstrologyFeatureSet, AstrologyInterpretation, AstrologyEvidenceItem, FortuneChart, ZodiacSign } from '@fate-platform/schemas';
import { AstrologyWheel } from '@/components/astrology/AstrologyWheel';
import { TimeZoneSelect } from '../forms/TimeZoneSelect';
import { SuggestedQuestions } from '../reading/SuggestedQuestions';
import { EvidencePanel } from '../reading/EvidencePanel';
import { getProductMethod } from '@/config/methods';

const SIGN_NAMES: Record<ZodiacSign, string> = {
  aries: '白羊座', taurus: '金牛座', gemini: '双子座', cancer: '巨蟹座',
  leo: '狮子座', virgo: '处女座', libra: '天秤座', scorpio: '天蝎座',
  sagittarius: '射手座', capricorn: '摩羯座', aquarius: '水瓶座', pisces: '双鱼座',
};
const BODY_NAMES: Record<string, string> = {
  sun: '太阳', moon: '月亮', mercury: '水星', venus: '金星', mars: '火星',
  jupiter: '木星', saturn: '土星', uranus: '天王星', neptune: '海王星', pluto: '冥王星',
};
const ASPECT_NAMES: Record<string, string> = { conjunction: '合相', sextile: '六分相', square: '四分相', trine: '三分相', opposition: '对分相' };
const VERIFIED_NAMES: Record<string, string> = { VERIFIED: '独立验证', VERIFIED_DERIVED: '确定性派生', IMPLEMENTED: '已实现(独立验证待补)' };

function fmtDMS(deg: number): string {
  const d = Math.floor(deg);
  const m = Math.floor((deg - d) * 60);
  return d + '°' + String(m).padStart(2, '0') + '\'';
}

interface ReadingApiShape extends ReadingResult { error?: { code: string; message: string } }

interface ReadingResult {
  readingId: string;
  chartId: string;
  chart: FortuneChart<AstrologyChartData>;
  features: AstrologyFeatureSet;
  evidence: AstrologyEvidenceItem[];
  interpretation?: AstrologyInterpretation;
  warnings: string[];
}

interface ChatMsg { role: 'user' | 'assistant'; content: string }

type Flow = 'idle' | 'loading' | 'result' | 'error';

/**
 * AstrologyReadingPage — Western Astrology 完整 Vertical Slice(Stage 6-B,§28)
 * 表单 → 真实 Calculator → Chart/行星/ASC/MC/宫位/相位 → 解读 → 为什么这么说 → 追问。
 */
export function AstrologyReadingPage({ initialReadingId }: { initialReadingId?: string }) {
  const [flow, setFlow] = useState<Flow>('idle');
  const [result, setResult] = useState<ReadingResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [interpLoading, setInterpLoading] = useState(false);
  const [mode, setMode] = useState<'concise' | 'detailed' | 'learning'>('detailed');
  const [chatMsgs, setChatMsgs] = useState<ChatMsg[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const methodCfg = getProductMethod('astrology');
  const suggested = methodCfg?.suggestedQuestions ?? [];
  /** Stage 7-D,§12:打开历史 Reading —— 直接加载已保存快照(不重新排盘/起课/起卦,§44 成本保护) */
  useEffect(() => {
    if (!initialReadingId) return;
    (async () => {
      try {
        const res = await fetch('/api/readings/' + 'astrology' + '/' + initialReadingId);
        if (!res.ok) return;
        const data = (await res.json()) as ReadingApiShape;
        if (data.readingId) {
          setResult(data);
          // §44:解释已随 data 一并恢复(本页 interpretation 存于 result,无独立 interp state);重开历史不重新解读、不烧额度。
          // 同步阅读模式选择器,使其与已保存的解释一致。
          if (data.interpretation) setMode(data.interpretation.mode);
          setFlow('result');
        }
      } catch { /* 历史打开失败保持表单态 */ }
    })();
  }, [initialReadingId]);

  // form fields
  const [birthDate, setBirthDate] = useState('2004-03-02');
  const [birthTime, setBirthTime] = useState('13:30');
  const [timezone, setTimezone] = useState('Asia/Shanghai');
  const [latitude, setLatitude] = useState('32.06');
  const [longitude, setLongitude] = useState('118.78');
  const [birthPlaceLabel, setBirthPlaceLabel] = useState('南京');
  const [question, setQuestion] = useState('');
  const [advanced, setAdvanced] = useState(false);

  async function createReading(e: React.FormEvent) {
    e.preventDefault();
    setFlow('loading');
    setError(null);
    try {
      const res = await fetch('/api/readings/astrology', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          birthDate, birthTime, timezone,
          latitude: Number(latitude), longitude: Number(longitude),
          birthPlaceLabel: birthPlaceLabel || undefined,
          houseSystem: 'placidus',
          question: question || undefined,
        }),
      });
      const data = (await res.json()) as ReadingResult | { error: { code: string; message: string } };
      if (!res.ok || !('readingId' in data)) throw new Error('error' in data ? data.error.message : '创建失败。');
      setResult(data);
      setChatMsgs([]);
      setFlow('result');
    } catch (err) {
      setError(err instanceof Error ? err.message : '创建失败。');
      setFlow('error');
    }
  }

  async function generateInterpretation() {
    if (!result || interpLoading) return;
    setInterpLoading(true);
    try {
      const res = await fetch('/api/readings/astrology/' + result.readingId + '/interpret', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode }),
      });
      const data = (await res.json()) as { interpretation: AstrologyInterpretation } | { error: { code: string; message: string } };
      if (!res.ok || !('interpretation' in data)) throw new Error('error' in data ? data.error.message : '解读失败。');
      setResult({ ...result, interpretation: data.interpretation });
    } catch (err) {
      // partial failure(§WP-D):AI 失败但盘面保留
      setError('解读暂不可用,盘面与依据仍可查看。(' + (err instanceof Error ? err.message : '') + ')');
    } finally { setInterpLoading(false); }
  }

  async function sendChat() {
    if (!result || !chatInput.trim() || chatSending) return;
    const q = chatInput.trim();
    setChatSending(true);
    setChatError(null);
    setChatMsgs((prev) => [...prev, { role: 'user', content: q }]);
    setChatInput('');
    try {
      const res = await fetch('/api/readings/astrology/' + result.readingId + '/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: q }),
      });
      const data = (await res.json()) as { response: { message: string; evidenceRefs: string[] } } | { error: { code: string; message: string } };
      if (!res.ok || !('response' in data)) throw new Error('error' in data ? data.error.message : '追问失败。');
      setChatMsgs((prev) => [...prev, { role: 'assistant', content: data.response.message }]);
    } catch {
      // §78:失败保留上一轮,允许重试;不把错误伪装成助手回复
      setChatError('追问暂不可用,请重试;之前的对话仍在。');
    } finally { setChatSending(false); }
  }
  if (flow === 'loading') {
    // §43/§44:阶段化加载(与真实 pipeline 对应:校验 → 计算星盘 → 整理结构;无假百分比)
    return <Container size="md"><GenerationSteps steps={['正在校验输入', '正在生成星盘', '正在整理结构']} /></Container>;
  }

  if (flow === 'error') {
    return (
      <Container size="md">
        <ErrorState title="星盘计算失败" message={error ?? '发生错误。'} action={<Button variant="ghost" size="sm" onClick={() => setFlow('idle')}>返回修改</Button>} />
      </Container>
    );
  }

  if (flow === 'result' && result) {
    const c = result.chart.chart;
    const f = result.features;
    return (
      <Container size="lg">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-heading font-semibold text-text-primary">Natal Chart</h2>
            <p className="mt-1 text-body-sm text-text-muted">{birthPlaceLabel || '出生地未填'} · {birthDate} {birthTime} · {timezone} · chartId {result.chartId.slice(0, 10)}…</p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setFlow('idle')}>重新输入</Button>
        </div>

        {/* 01 核心摘要 */}
        <section className="ink-panel mt-6 p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">核心摘要</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-4">
            <SummaryCard label="太阳" value={SIGN_NAMES[f.sunSign]} />
            <SummaryCard label="月亮" value={SIGN_NAMES[f.moonSign]} />
            <SummaryCard label="上升" value={SIGN_NAMES[f.ascSign]} />
            <SummaryCard label="天顶" value={SIGN_NAMES[f.mcSign]} />
          </div>
        </section>

        {/* Natal Wheel(可视化 only;WP-G:不计算任何角度,全部来自 Chart JSON) */}
        <section className="ink-panel mt-4 p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">星盘轮盘</h3>
          <div className="mt-3 flex flex-col items-center gap-4 lg:flex-row lg:items-start">
            <AstrologyWheel chart={c} />
          </div>
          <h4 className="mt-4 font-serif text-heading-sm font-semibold text-text-primary">行星位置</h4>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-body-sm">
              <thead><tr className="border-b border-border text-label text-text-muted">
                <th className="py-2 pr-3">星体</th><th className="py-2 pr-3">星座</th><th className="py-2 pr-3">度数</th><th className="py-2 pr-3">宫位</th><th className="py-2 pr-3">状态</th>
              </tr></thead>
              <tbody>
                {c.planets.map((p) => {
                  const status = p.body === 'pluto' ? 'IMPLEMENTED' : p.body === 'moon' ? 'VERIFIED' : 'VERIFIED';
                  return (
                    <tr key={p.body} className="border-b border-border/50">
                      <td className="py-2 pr-3 font-medium text-text-primary">{BODY_NAMES[p.body] ?? p.body}</td>
                      <td className="py-2 pr-3 text-text-secondary">{SIGN_NAMES[p.sign]}</td>
                      <td className="py-2 pr-3 text-text-secondary">{fmtDMS(p.degreeWithinSign)}</td>
                      <td className="py-2 pr-3 text-text-secondary">{p.house} 宫{p.retrograde ? ' R' : ''}</td>
                      <td className="py-2 pr-3"><span className="rounded-full bg-border/60 px-2 py-0.5 text-label text-text-muted">{VERIFIED_NAMES[status]}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* 03 ASC/MC */}
        <section className="ink-panel mt-4 p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">角度</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <SummaryCard label="上升点 ASC" value={SIGN_NAMES[c.angles.ascendant.sign] + ' ' + fmtDMS(c.angles.ascendant.degreeWithinSign)} />
            <SummaryCard label="天顶 MC" value={SIGN_NAMES[c.angles.midheaven.sign] + ' ' + fmtDMS(c.angles.midheaven.degreeWithinSign)} />
          </div>
        </section>

        {/* 04 宫位 */}
        <section className="ink-panel mt-4 p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">宫位(Placidus)</h3>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {c.houses.map((h) => (<div key={h.houseNumber} className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-body-sm"><span className="font-medium text-text-primary">{h.houseNumber} 宫</span><span className="ml-2 text-text-secondary">{SIGN_NAMES[h.sign]} {fmtDMS(h.degreeWithinSign)}</span></div>))}
          </div>
        </section>

        {/* 05 相位 */}
        <section className="ink-panel mt-4 p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">主要相位</h3>
          {c.aspects.length ? <ul className="mt-3 space-y-1.5">{c.aspects.map((a, i) => (<li key={i} className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-body-sm"><span className="font-medium text-text-primary">{BODY_NAMES[a.bodyA]}</span> <span className="text-text-muted">{ASPECT_NAMES[a.type]}</span> <span className="font-medium text-text-primary">{BODY_NAMES[a.bodyB]}</span> <span className="text-text-muted">夹角 {fmtDMS(a.actualSeparation)} / orb {a.orb.toFixed(1)}°</span></li>))}</ul> : <p className="mt-3 text-body-sm text-text-muted">无 major aspect。</p>}
        </section>

        {/* 06 关键解释(Stage 8-F 阅读模式:精简/详细/学习;切换只重新生成解读,绝不重新计算星盘) */}
        <section className="ink-panel mt-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif text-heading-sm font-semibold text-text-primary">关键解释</h3>
            {!result.interpretation && !interpLoading && <Button size="sm" variant="ghost" onClick={() => void generateInterpretation()}>生成解读</Button>}
          </div>
          <div className="mt-3 space-y-3">
            <div>
              <p className="text-label font-medium text-text-primary">阅读模式(切换只重新生成解读,绝不重新计算星盘)</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {(['concise', 'detailed', 'learning'] as const).map((m) => (
                  <button key={m} type="button" onClick={() => setMode(m)}
                    className={mode === m ? 'rounded-full bg-seal px-3 py-1 text-label font-medium text-paper' : 'rounded-full border border-border bg-surface-raised px-3 py-1 text-label text-text-secondary hover:bg-surface'}>
                    {m === 'concise' ? '精简' : m === 'detailed' ? '详细' : '学习'}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-label text-text-muted">精简=要点速览;详细=完整分节;学习=术语解释+「为什么这样」。</p>
            </div>
            {result.interpretation ? (
              <div className="flex items-center gap-3 rounded-lg border border-dashed border-border-strong bg-surface px-3 py-2">
                <p className="text-label text-text-muted">切换模式后点「重新生成解读」会使用一次额度(基于同一星盘,不重新计算)。</p>
                <Button size="sm" onClick={() => void generateInterpretation()} disabled={interpLoading}>
                  {interpLoading ? '生成中…' : '重新生成解读'}
                </Button>
              </div>
            ) : null}
          </div>
          {interpLoading ? (
            <GenerationSteps steps={['正在检索解释依据', '正在生成解读', '正在整理结果']} className="py-6" />
          ) : null}
          {result.interpretation ? (
            <div className="mt-3 space-y-4">
              <div><h4 className="font-medium text-text-primary">{result.interpretation.summary.title}</h4><p className="mt-1 whitespace-pre-line text-body text-text-secondary">{result.interpretation.summary.content}</p></div>
              {result.interpretation.identity.map((s, i) => (<div key={i}><h4 className="font-medium text-text-primary">{s.title}</h4><p className="mt-1 whitespace-pre-line text-body text-text-secondary">{s.content}</p></div>))}
              <EvidencePanel
                    method="astrology"
                sources={result.interpretation.sources}
                evidence={result.evidence}
                facts={[
                  `太阳 ${SIGN_NAMES[f.sunSign]} · 月亮 ${SIGN_NAMES[f.moonSign]} · 上升 ${SIGN_NAMES[f.ascSign]} · 天顶 ${SIGN_NAMES[f.mcSign]}`,
                  `${c.planets.length} 颗行星已计算落座与宫位(如 ${c.planets.slice(0, 3).map((p) => (BODY_NAMES[p.body] ?? p.body) + ' ' + SIGN_NAMES[p.sign]).join('、')})`,
                  `主要相位 ${c.aspects.length} 个${c.aspects.length ? ':' + c.aspects.slice(0, 4).map((a) => (BODY_NAMES[a.bodyA] ?? a.bodyA) + ' ' + (ASPECT_NAMES[a.type] ?? a.type) + ' ' + (BODY_NAMES[a.bodyB] ?? a.bodyB)).join('、') : ''}`,
                ].filter(Boolean)}
              />
              <p className="text-caption text-text-muted">{result.interpretation.limitations.join('; ')}</p>
            </div>
          ) : (
            !interpLoading ? <p className="mt-3 text-body-sm text-text-muted">盘面已生成。点击「生成解读」获得基于盘面事实与文化知识的解释(不重新计算)。</p> : null
          )}
        </section>

        {/* 07 为什么这么说 */}
        <section className="ink-panel mt-4 p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">为什么这么说(依据)</h3>
          <ul className="mt-3 space-y-1.5">
            {result.evidence.slice(0, 12).map((e, i) => (<li key={i} className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-body-sm"><span className="font-medium text-text-primary">{e.featureRef}</span><p className="text-text-secondary">{e.content}</p><p className="text-caption text-text-muted">规则 {e.ruleId} · {e.reviewStatus} · source {e.sourceRef}</p></li>))}
          </ul>
        </section>

        {/* 08 追问(Stage 8-F §72-§78) */}
        <section className="ink-panel mt-4 p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">AI 追问(同一 chartId)</h3>
          <p className="mt-1 text-body-sm text-text-muted">正在基于本次星盘继续解释,不会重新计算;可追问术语、依据或具体领域。</p>
          <div className="mt-3 space-y-2" aria-live="polite">
            {chatMsgs.map((m, i) => (<p key={i} className={"rounded-lg px-3 py-2 text-body-sm " + (m.role === 'user' ? 'bg-surface-raised border border-border text-text-primary' : 'text-text-secondary')}>{m.content}</p>))}
            {chatSending ? <p className="text-body-sm text-text-muted">正在基于本次星盘组织回答…</p> : null}
            {chatError ? (
              <p role="alert" className="rounded-lg border border-danger/30 bg-surface px-3 py-2 text-body-sm text-text-primary">
                {chatError}
              </p>
            ) : null}
          </div>
          <SuggestedQuestions questions={suggested} onPick={setChatInput} disabled={chatSending} className="mt-3" />
          <div className="mt-3 flex gap-2">
            <input className="flex-1 rounded-lg border border-border bg-surface px-3 py-2 text-body-sm text-text-primary" value={chatInput} onChange={(e) => setChatInput(e.target.value)} placeholder="基于本次星盘,输入你的问题…" onKeyDown={(e) => { if (e.key === 'Enter') void sendChat(); }} />
            <Button size="sm" disabled={chatSending} onClick={() => void sendChat()}>发送</Button>
          </div>
        </section>
      </Container>
    );
  }

  return (
    <Section>
      <Container size="md">
        <form onSubmit={createReading} className="space-y-4">
          <div>
            <h2 className="font-serif text-heading font-semibold text-text-primary">Natal Chart 阅读</h2>
            <p className="mt-1 text-body-sm text-text-muted">输入出生信息,生成由已验证算法计算的 Natal Chart(行星/上升/天顶/宫位/相位)与 AI 辅助解释。仅文化探索用途。</p>
          </div>
          <div className="ink-panel p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input id="ast-date" label="出生日期" type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} required />
              <Input id="ast-time" label="出生时间" type="time" value={birthTime} onChange={(e) => setBirthTime(e.target.value)} required />
            </div>
            <div className="mt-4"><Input id="ast-place" label="出生地(仅展示)" value={birthPlaceLabel} onChange={(e) => setBirthPlaceLabel(e.target.value)} placeholder="南京(可选)" /></div>
            <div className="mt-4">
              <button type="button" onClick={() => setAdvanced(!advanced)} className="text-label font-medium text-text-secondary underline underline-offset-2">{advanced ? '收起' : '展开'}开发者坐标与时区(Advanced)</button>
              {advanced ? (<div className="mt-3 grid gap-4 sm:grid-cols-3">
                <TimeZoneSelect id="ast-tz" value={timezone} onChange={setTimezone} helperText="出生地点决定当地时间;不确定请保持默认时区。" />
                <Input id="ast-lat" label="纬度(北正)" value={latitude} onChange={(e) => setLatitude(e.target.value)} required />
                <Input id="ast-lon" label="经度(东正)" value={longitude} onChange={(e) => setLongitude(e.target.value)} required />
              </div>) : null}
            </div>
            <div className="mt-4"><Input id="ast-q" label="可选问题" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="如:我想了解我的性格与关系模式(可选)" /></div>
          </div>
          <Button type="submit">生成 Natal Chart</Button>
        </form>
      </Container>
    </Section>
  );
}

function SummaryCard({ label, value }: { label: string; value: string }) {
  return (<div className="rounded-xl border border-border bg-surface-raised p-4"><p className="text-label text-text-muted">{label}</p><p className="mt-1 font-serif text-heading font-semibold text-text-primary">{value}</p></div>);
}