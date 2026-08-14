import type { Metadata } from 'next';
import { Container, Section } from '@fate-platform/ui';

export const metadata: Metadata = {
  title: '东方 · 术数',
  description: '东方传统术数:八字、大六壬、梅花易数等文化探索入口。',
};

/**
 * /east — 东方方法大厅(Stage 1-B 完整实现,此处为占位)
 */
export default function EastPage() {
  return (
    <Section>
      <Container size="lg">
        <h1 className="text-heading font-semibold text-text-primary">东方 · 术数</h1>
        <p className="mt-2 text-body-sm text-text-muted">
          方法大厅将在 Stage 1-B 实现,当前为占位页面。
        </p>
      </Container>
    </Section>
  );
}
