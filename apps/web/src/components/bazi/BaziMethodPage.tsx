import { Badge, Container, Section } from '@fate-platform/ui';
import { BaziReadingFlow } from './BaziReadingFlow';
import { InkWashBackground } from '@/components/decor/InkWashBackground';

const BAZI_SUITABLE = ['自我认识', '学习方式', '职业方向', '人际关系', '阶段趋势'];

/**
 * BaziMethodPage — 八字完整 UX Prototype(Stage 1-C / Stage 2 视觉精修)
 *
 * 页面结构:
 * Page Hero(水墨背景)→ 八字简介 → 适合探索什么 → 简单原理 → 文化提示
 * → 开始探索 → Birth Input Form → Loading → Mock Reading Result → Follow-up Chat
 *
 * 本页为 Mock Only,不接真实排盘 / LLM / 数据库。
 */
export function BaziMethodPage() {
  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden" aria-labelledby="bazi-hero-title">
        <InkWashBackground variant="eastern" />
        <Container size="lg" className="relative py-16 md:py-24">
          <div className="flex flex-wrap gap-2">
            <Badge tone="seal">东方术数</Badge>
            <Badge tone="jade">出生信息型</Badge>
            <Badge tone="neutral">V1</Badge>
          </div>
          <h1
            id="bazi-hero-title"
            className="animate-fade-up mt-4 font-serif text-display font-semibold text-text-primary"
          >
            八字 · 四柱
          </h1>
          <p className="mt-4 max-w-2xl text-body-lg text-text-secondary">
            从出生年月日时形成四柱,通过五行、十神与时间变化观察个人特征与人生主题。
          </p>
        </Container>
        <div className="pointer-events-none absolute inset-x-0 bottom-0" aria-hidden="true">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="ink-divider" />
          </div>
        </div>
      </section>

      {/* 八字简介 */}
      <Section spacing="md">
        <Container size="lg">
          <h2 className="font-serif text-heading font-semibold text-text-primary">什么是八字</h2>
          <p className="mt-3 max-w-3xl text-body text-text-secondary">
            八字,又称四柱,以出生的年、月、日、时形成四组干支。传统体系会进一步观察五行、
            十神及不同时间阶段之间的关系。
          </p>
        </Container>
      </Section>

      {/* 适合探索 */}
      <Section spacing="md">
        <Container size="lg">
          <h2 className="font-serif text-heading font-semibold text-text-primary">适合探索什么</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {BAZI_SUITABLE.map((item) => (
              <li key={item}>
                <Badge tone="neutral" className="px-3 py-1">
                  {item}
                </Badge>
              </li>
            ))}
          </ul>
        </Container>
      </Section>

      {/* 简单原理 */}
      <Section spacing="md">
        <Container size="lg">
          <h2 className="font-serif text-heading font-semibold text-text-primary">简单原理</h2>
          <p className="mt-3 max-w-3xl text-body text-text-secondary">
            四柱分别对应年、月、日、时;每柱由天干与地支组成。传统体系通过干支的五行属性
            与十神关系,组织对人格与人生阶段的一种观察框架。
          </p>
        </Container>
      </Section>

      {/* 文化提示 */}
      <Section spacing="md">
        <Container size="lg">
          <div className="relative border-l-2 border-seal/60 bg-seal/5 px-5 py-4">
            <p className="text-body-sm text-text-secondary">
              八字是中国传统术数的一种文化表达。请将其视为文化探索与自我反思的一种角度,
              而非确定性的命运判断。
            </p>
          </div>
        </Container>
      </Section>

      {/* 开始探索 */}
      <Section spacing="md">
        <Container size="lg">
          <h2 className="font-serif text-heading font-semibold text-text-primary">开始探索</h2>
          <p className="mt-2 text-body-sm text-text-muted">
            当前为界面原型,展示流程与版式;演示数据不代表真实排盘结果。
          </p>
        </Container>
      </Section>

      {/* 表单 / Loading / 结果 / Chat */}
      <BaziReadingFlow />
    </>
  );
}
