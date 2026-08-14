import { Button, Container, Section } from '@fate-platform/ui';

/**
 * 404 — 未找到页面
 */
export default function NotFound() {
  return (
    <Section spacing="lg">
      <Container size="md" className="text-center">
        <p className="text-caption font-medium tracking-widest text-text-muted">404</p>
        <h1 className="mt-2 font-serif text-display-sm font-semibold text-text-primary">
          未找到此页
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-body text-text-secondary">
          你寻找的页面不存在,或已被移走。返回首页继续探索。
        </p>
        <div className="mt-8">
          <Button href="/">返回首页</Button>
        </div>
      </Container>
    </Section>
  );
}
