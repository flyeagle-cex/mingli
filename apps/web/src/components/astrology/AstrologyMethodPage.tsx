'use client';

import { useState } from 'react';
import { Button, Container, ErrorState, LoadingState, Section, Input } from '@fate-platform/ui';
import type { FortuneChart } from '@fate-platform/schemas';
import type { AstrologyChartData, ZodiacSign } from '@fate-platform/schemas';

/** 星座显示名 */
const SIGN_NAMES: Record<ZodiacSign, string> = {
  aries: '白羊座', taurus: '金牛座', gemini: '双子座', cancer: '巨蟹座',
  leo: '狮子座', virgo: '处女座', libra: '天秤座', scorpio: '天蝎座',
  sagittarius: '射手座', capricorn: '摩羯座', aquarius: '水瓶座', pisces: '双鱼座',
};

/** 星体显示名 */
const BODY_NAMES: Record<string, string> = {
  sun: '太阳', moon: '月亮', mercury: '水星', venus: '金星', mars: '火星',
  jupiter: '木星', saturn: '土星', uranus: '天王星', neptune: '海王星', pluto: '冥王星',
};

/** 相位显示名 */
const ASPECT_NAMES: Record<string, string> = {
  conjunction: '合相', sextile: '六分相', square: '四分相', trine: '三分相', opposition: '对分相',
};

/** 格式化度分(§24:UI 负责 format,Calculator 保留原始精度) */
function fmtDMS(deg: number): string {
  const d = Math.floor(deg);
  const m = Math.floor((deg - d) * 60);
  const s = Math.round(((deg - d) * 60 - m) * 60);
  return d + '°' + String(m).padStart(2, '0') + "'" + String(s).padStart(2, '0') + '"';
}

const ZODIAC_SIGN_LIST: ZodiacSign[] = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];

export type AstrologyFlowState = 'idle' | 'loading' | 'success' | 'error';

/**
 * AstrologyMethodPage — 西方占星 Natal Calculator(Stage 6-A)
 * - 真实确定性 Calculator(§55-57);
 * - 行星表 / 角度 / 宫位 / 相位表(§74);
 * - Calculator Beta 标识(§78;Interpretation/Knowledge/Chat 均未实现,§79-82);
 * - 经纬度+时区置于 Advanced/Developer Beta(§87)。
 */
export function AstrologyMethodPage() {
  const [state, setState] = useState<AstrologyFlowState>('idle');
  const [chart, setChart] = useState<FortuneChart<AstrologyChartData> | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [latency, setLatency] = useState<number | null>(null);

  // 表单字段
  const [birthDate, setBirthDate] = useState('2004-03-02');
  const [birthTime, setBirthTime] = useState('13:30');
  const [timezone, setTimezone] = useState('Asia/Shanghai');
  const [latitude, setLatitude] = useState('32.06');
  const [longitude, setLongitude] = useState('118.78');
  const [birthPlaceLabel, setBirthPlaceLabel] = useState('南京');
  const [advanced, setAdvanced] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setState('loading');
    setErrorMsg(null);
    const started = performance.now();
    try {
      const res = await fetch('/api/calculators/astrology', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          birthDate,
          birthTime,
          timezone,
          latitude: Number(latitude),
          longitude: Number(longitude),
          birthPlaceLabel: birthPlaceLabel || undefined,
          houseSystem: 'placidus',
        }),
      });
      const data = (await res.json()) as
        | { chart: FortuneChart<AstrologyChartData> }
        | { error: { code: string; message: string } };
      if (!res.ok || !('chart' in data)) {
        throw new Error('error' in data ? data.error.message : '排盘失败。');
      }
      setChart(data.chart);
      setLatency(performance.now() - started);
      setState('success');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '排盘失败,请稍后重试。');
      setState('error');
    }
  }

  if (state === 'loading') {
    return (
      <Container size="md">
        <LoadingState label="正在计算星盘…" />
      </Container>
    );
  }

  if (state === 'error') {
    return (
      <Container size="md">
        <ErrorState
          title="星盘计算失败"
          message={errorMsg ?? '发生了一个意外错误,请重试。'}
          action={
            <Button variant="ghost" size="sm" onClick={() => setState('idle')}>
              返回修改
            </Button>
          }
        />
      </Container>
    );
  }

  if (state === 'success' && chart) {
    const c = chart.chart;
    return (
      <Container size="lg">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-heading font-semibold text-text-primary">Natal Chart</h2>
            <p className="mt-1 text-body-sm text-text-muted">
              {birthPlaceLabel || '出生地未填'} · {birthDate} {birthTime} · {timezone}
            </p>
            <p className="mt-1 text-caption text-text-muted">
              确定性 Calculator(astronomy-engine · Placidus · Tropical);计算耗时约 {latency?.toFixed(0)}ms;仅供文化探索。
            </p>
          </div>
          <span className="rounded-full bg-muted-gold/20 px-3 py-1 text-label text-text-secondary">
            Calculator Beta(独立 Golden 对拍进行中)
          </span>
        </div>

        {/* 角度 */}
        <section className="ink-panel mt-6 p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">角度</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-border bg-surface-raised p-4">
              <p className="text-label text-text-muted">上升点 Ascendant</p>
              <p className="mt-1 font-serif text-heading font-semibold text-text-primary">
                {SIGN_NAMES[c.angles.ascendant.sign]} {fmtDMS(c.angles.ascendant.degreeWithinSign)}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface-raised p-4">
              <p className="text-label text-text-muted">天顶 Midheaven</p>
              <p className="mt-1 font-serif text-heading font-semibold text-text-primary">
                {SIGN_NAMES[c.angles.midheaven.sign]} {fmtDMS(c.angles.midheaven.degreeWithinSign)}
              </p>
            </div>
          </div>
        </section>

        {/* 行星表 */}
        <section className="ink-panel mt-4 p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">行星位置</h3>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-body-sm">
              <thead>
                <tr className="border-b border-border text-label text-text-muted">
                  <th className="py-2 pr-3">星体</th><th className="py-2 pr-3">星座</th>
                  <th className="py-2 pr-3">度数</th><th className="py-2 pr-3">宫位</th><th className="py-2 pr-3">状态</th>
                </tr>
              </thead>
              <tbody>
                {c.planets.map((p) => (
                  <tr key={p.body} className="border-b border-border/50">
                    <td className="py-2 pr-3 font-medium text-text-primary">{BODY_NAMES[p.body] ?? p.body}</td>
                    <td className="py-2 pr-3 text-text-secondary">{SIGN_NAMES[p.sign]}</td>
                    <td className="py-2 pr-3 text-text-secondary">{fmtDMS(p.degreeWithinSign)}</td>
                    <td className="py-2 pr-3 text-text-secondary">{p.house} 宫</td>
                    <td className="py-2 pr-3 text-text-muted">{p.retrograde ? '逆行 R' : '顺行'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 宫位 */}
        <section className="ink-panel mt-4 p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">宫位(Placidus)</h3>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {c.houses.map((h) => (
              <div key={h.houseNumber} className="rounded-lg border border-border bg-surface-raised px-3 py-2 text-body-sm">
                <span className="font-medium text-text-primary">{h.houseNumber} 宫</span>
                <span className="ml-2 text-text-secondary">{SIGN_NAMES[h.sign]} {fmtDMS(h.degreeWithinSign)}</span>
              </div>
            ))}
          </div>
        </section>

        {/* 相位 */}
        <section className="ink-panel mt-4 p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">主要相位</h3>
          {c.aspects.length > 0 ? (
            <ul className="mt-3 space-y-1.5">
              {c.aspects.map((a, i) => (
                <li key={i} className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface-raised px-3 py-2 text-body-sm">
                  <span className="font-medium text-text-primary">{BODY_NAMES[a.bodyA] ?? a.bodyA}</span>
                  <span className="text-text-muted">{ASPECT_NAMES[a.type] ?? a.type}</span>
                  <span className="font-medium text-text-primary">{BODY_NAMES[a.bodyB] ?? a.bodyB}</span>
                  <span className="text-text-muted">夹角 {fmtDMS(a.actualSeparation)} / 容许度 {a.orb.toFixed(1)}°</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-body-sm text-text-muted">本次计算未发现 5 大相位。</p>
          )}
        </section>

        {/* 计算依据 */}
        <section className="ink-panel mt-4 p-5">
          <h3 className="font-serif text-heading-sm font-semibold text-text-primary">计算依据</h3>
          <ul className="mt-2 space-y-1.5">
            {(chart.evidence ?? []).map((e, i) => (
              <li key={i} className="text-body-sm text-text-muted">· {e.rule}</li>
            ))}
          </ul>
          <p className="mt-3 text-caption text-text-muted">
            口径:Tropical · Natal · Geocentric · Placidus · 5 major aspects(Conj 8° / Opp 8° / Tri 8° / Squ 7° / Sex 6°)。
            本页仅展示确定性计算结果,不包含 AI 解读(后续阶段提供)。
          </p>
        </section>

        <div className="mt-6">
          <Button variant="ghost" size="sm" onClick={() => setState('idle')}>
            重新输入
          </Button>
        </div>
      </Container>
    );
  }

  return (
    <Section>
      <Container size="md">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-heading font-semibold text-text-primary">Natal Chart 计算器</h2>
              <p className="mt-1 text-body-sm text-text-muted">
                Western Astrology 确定性排盘(第二阶段:Beta)。输入出生信息生成本命星盘;仅文化探索用途。
              </p>
            </div>
            <span className="rounded-full bg-muted-gold/20 px-3 py-1 text-label text-text-secondary">Calculator Beta</span>
          </div>

          <div className="ink-panel p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input id="ast-birth-date" label="出生日期" type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} required />
              <Input id="ast-birth-time" label="出生时间" type="time" value={birthTime} onChange={(e) => setBirthTime(e.target.value)} required />
            </div>
            <div className="mt-4">
              <Input id="ast-place" label="出生地(仅展示,不参与计算)" value={birthPlaceLabel} onChange={(e) => setBirthPlaceLabel(e.target.value)} placeholder="南京(可选)" />
            </div>
            <div className="mt-4">
              <button type="button" onClick={() => setAdvanced(!advanced)} className="text-label font-medium text-text-secondary underline underline-offset-2">
                {advanced ? '收起' : '展开'}开发者坐标与时区(Advanced)
              </button>
              {advanced ? (
                <div className="mt-3 grid gap-4 sm:grid-cols-3">
                  <Input id="ast-tz" label="IANA 时区" value={timezone} onChange={(e) => setTimezone(e.target.value)} required />
                  <Input id="ast-lat" label="纬度(北正)" value={latitude} onChange={(e) => setLatitude(e.target.value)} required />
                  <Input id="ast-lon" label="经度(东正)" value={longitude} onChange={(e) => setLongitude(e.target.value)} required />
                </div>
              ) : null}
            </div>
          </div>

          <Button type="submit">
            计算星盘
          </Button>
        </form>
      </Container>
    </Section>
  );
}