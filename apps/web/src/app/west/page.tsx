import type { Metadata } from 'next';
import { Container, Section } from '@fate-platform/ui';

export const metadata: Metadata = {
  title: '西方 · 星辰',
  description: '西方星象体系:西洋占星、塔罗等文化探索入口。',
};

/**
 * /west — 西方方法大厅(Stage 1-B 完整实现,此处为占位)
 */
export default function WestPage() {
  return (
    <Section>
      <Container size="lg">
        <h1 className="text-heading font-semibold text-text-primary">西方 · 星辰</h1>
        <p className="mt-2 text-body-sm text-text-muted">
          方法大厅将在 Stage 1-B 实现,当前为占位页面。
        </p>
      </Container>
    </Section>
  );
}
