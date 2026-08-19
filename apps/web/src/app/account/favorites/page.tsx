import type { Metadata } from 'next';
import { Container, Section } from '@fate-platform/ui';
import { ReadingList } from '../ReadingList';

export const metadata: Metadata = {
  title: '我的收藏',
  robots: { index: false, follow: false },
};

export default function FavoritesPage() {
  return (
    <Section spacing="lg">
      <Container size="md">
        <h1 className="font-serif text-display-sm font-semibold text-text-primary">我的收藏</h1>
        <p className="mt-2 text-body text-text-secondary">收藏的解读与你登录账户关联,不会复制第二份数据。</p>
        <ReadingList favoritesOnly={true} />
      </Container>
    </Section>
  );
}
