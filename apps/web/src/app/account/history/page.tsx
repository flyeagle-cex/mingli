import type { Metadata } from 'next';
import { Container, Section } from '@fate-platform/ui';
import { ReadingList } from '../ReadingList';

export const metadata: Metadata = {
  title: '历史记录',
  robots: { index: false, follow: false },
};

export default function HistoryPage() {
  return (
    <Section spacing="lg">
      <Container size="md">
        <h1 className="font-serif text-display-sm font-semibold text-text-primary">历史记录</h1>
        <p className="mt-2 text-body text-text-secondary">这里展示你登录账户下的历史解读。历史结果为当时生成的快照,不会重新计算。</p>
        <ReadingList favoritesOnly={false} />
      </Container>
    </Section>
  );
}
