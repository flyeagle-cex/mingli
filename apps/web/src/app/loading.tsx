import { Container, LoadingState } from '@fate-platform/ui';

/**
 * 路由级加载状态(App Router 约定)
 */
export default function Loading() {
  return (
    <Container size="lg">
      <LoadingState label="正在加载…" />
    </Container>
  );
}
