import type { Metadata } from 'next';
import { Container, Section } from '@fate-platform/ui';

export const metadata: Metadata = {
  title: '关于',
  alternates: { canonical: '/about' },
  description: '平台说明与使用声明。',
};

/**
 * /about — 平台说明与使用声明(Stage 1 基础版)
 */
export default function AboutPage() {
  return (
    <Section>
      <Container size="md">
        <h1 className="font-serif text-heading font-semibold text-text-primary">关于平台</h1>
        <p className="mt-4 text-body text-text-secondary">
          fate-platform 是一个面向年轻用户的东方术数与西方星象文化探索平台。
          排盘由确定性算法完成,解释由 AI 基于结构化盘面与可追溯知识生成。
        </p>

        <h2 id="disclaimer" className="mt-10 font-serif text-heading-sm font-semibold text-text-primary">
          使用声明
        </h2>
        <p className="mt-3 text-body-sm text-text-muted">
          本站内容仅用于文化探索与娱乐参考,不代替医学、法律、财务等专业意见。
          请勿将结果用于高风险决策。
        </p>
      </Container>
    </Section>
  );
}
