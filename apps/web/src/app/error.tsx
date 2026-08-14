'use client';

import { useEffect } from 'react';
import { Button, Container, ErrorState, Section } from '@fate-platform/ui';
/**
 * 路由级错误边界(App Router 约定)
 */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // 生产环境可接入错误监控(Stage 7)
    console.error('[fate-platform] page error:', error);
  }, [error]);

  return (
    <Section spacing="lg">
      <Container size="md">
        <ErrorState
          title="页面出错了"
          message="加载页面时发生了一个意外错误,请重试。"
          action={<Button onClick={reset}>重试</Button>}
        />
      </Container>
    </Section>
  );
}
