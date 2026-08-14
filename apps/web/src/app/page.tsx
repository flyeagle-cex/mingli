import type { Metadata } from 'next';
import {
  Badge,
  Button,
  Card,
  Container,
  Dialog,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  MethodCard,
  Section,
  Select,
  Tabs,
  Textarea,
} from '@fate-platform/ui';

export const metadata: Metadata = {
  title: '首页',
  description: '东方观命 · 西方观星 — 设计系统预览与品牌基础。',
};

/**
 * 首页 — Stage 1-A 仅作为 Design System Preview / Brand Foundation。
 * 不实现完整产品首页(Stage 1-B 负责方法大厅与产品首页)。
 * 本页展示设计 Token 与基础组件,便于团队验收视觉方向。
 */
export default function HomePage() {
  return (
    <>
      {/* Hero:品牌方向 */}
      <Section spacing="lg">
        <Container size="md" className="text-center">
          <Badge tone="seal" className="mb-4">
            文化探索平台 · 设计预览
          </Badge>
          <h1 className="font-serif text-display font-semibold text-text-primary">
            东方观命 · 西方观星
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-body-lg text-text-secondary">
            从传统术数与星辰体系中,探索另一种理解自己的方式。
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button href="/east" size="lg">
              探索东方
            </Button>
            <Button href="/west" variant="secondary" size="lg">
              探索西方
            </Button>
          </div>
        </Container>
      </Section>

      {/* 方法入口预览 */}
      <Section spacing="md">
        <Container size="lg">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <MethodCard
              title="大六壬"
              system="eastern"
              description="古代三式之一,通过四课三传观察时间性问题的结构与趋势。"
              href="/method/liuren"
              status="原型"
              statusTone="seal"
            />
            <MethodCard
              title="四柱八字"
              system="eastern"
              description="从出生年月日时形成四柱,观察五行、十神及人生阶段变化。"
              href="/method/bazi"
              status="原型"
              statusTone="seal"
            />
            <MethodCard
              title="西洋占星"
              system="western"
              description="通过出生时刻的行星位置与宫位,观察人格与生命主题。"
              href="/method/astrology"
              status="原型"
              statusTone="midnight"
            />
          </div>
        </Container>
      </Section>

      {/* 组件展示 */}
      <Section spacing="md">
        <Container size="lg">
          <h2 className="text-heading font-semibold text-text-primary">基础组件预览</h2>
          <Tabs
            aria-label="组件类别"
            defaultValue="buttons"
            items={[
              {
                value: 'buttons',
                label: '按钮',
                content: (
                  <div className="flex flex-wrap items-center gap-3">
                    <Button>主要按钮</Button>
                    <Button variant="secondary">次要按钮</Button>
                    <Button variant="ghost">幽灵按钮</Button>
                    <Button variant="danger">警示按钮</Button>
                    <Button size="sm">小按钮</Button>
                    <Button disabled>禁用</Button>
                  </div>
                ),
              },
              {
                value: 'forms',
                label: '表单',
                content: (
                  <div className="grid gap-5 md:grid-cols-2">
                    <Input label="出生日期" placeholder="YYYY-MM-DD" hint="使用公历日期" />
                    <Select
                      label="出生时区"
                      placeholder="选择时区"
                      options={[
                        { value: 'asia-shanghai', label: 'Asia/Shanghai' },
                        { value: 'asia-tokyo', label: 'Asia/Tokyo' },
                        { value: 'utc', label: 'UTC' },
                      ]}
                    />
                    <Input label="出生时间" placeholder="HH:mm" />
                    <Textarea label="你想了解什么?" placeholder="可选,例如:最近的学习状态" />
                    <Input
                      label="错误示例"
                      defaultValue="2026-13-99"
                      error="日期格式无效"
                      className="md:col-span-2"
                    />
                  </div>
                ),
              },
              {
                value: 'states',
                label: '状态',
                content: (
                  <div className="grid gap-5 md:grid-cols-2">
                    <Card padding="none">
                      <LoadingState label="正在排盘…" />
                    </Card>
                    <EmptyState title="暂无历史记录" description="完成一次探索后,记录会出现在这里。" />
                    <ErrorState className="md:col-span-2" />
                  </div>
                ),
              },
              {
                value: 'dialog',
                label: '对话框',
                content: <DialogDemo />,
              },
            ]}
          />
        </Container>
      </Section>
    </>
  );
}

function DialogDemo() {
  return (
    <div>
      <Dialog
        open={false}
        onOpenChange={() => undefined}
        title="对话框示例"
        description="ESC 或点击遮罩关闭。"
      >
        对话框内容
      </Dialog>
      <p className="text-body-sm text-text-muted">
        对话框组件由 `Dialog` 提供,演示见组件库文档。
      </p>
    </div>
  );
}
