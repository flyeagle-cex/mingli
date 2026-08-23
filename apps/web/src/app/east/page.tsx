import type { Metadata } from 'next';
import { Button } from '@fate-platform/ui';
import { MethodHall } from '@/components/MethodHall';
import { getMethodsBySide } from '@/config/methods';

export const metadata: Metadata = {
  title: '东方 · 术数',
  alternates: { canonical: '/east' },
  description:
    '从时间、五行、星曜、卦象与空间关系中,探索传统体系如何观察人与世界。八字、大六壬、梅花易数。',
};

/**
 * /east — 东方体系方法大厅(Stage 6-H 修订)
 * Production:八字 / 大六壬 / 梅花易数
 * Coming Soon:紫微斗数 / 六爻 / 奇门遁甲 / 小六壬 / 太乙 / 七政四余
 */
export default function EastPage() {
  const { active, comingSoon } = getMethodsBySide('east');

  return (
    <MethodHall
      side="east"
      hero={{
        eyebrow: '东方 · 术数',
        title: '东方术数',
        description:
          '从时间、五行、星曜、卦象与空间关系中,探索传统体系如何观察人与世界。',
      }}
      intro={{
        eyebrow: '可探索体系',
        title: '东方三大体系',
        description: '每个体系都以各自的框架组织时间、人格与选择。选择感兴趣的方向开始。',
      }}
      activeMethods={active}
      comingSoonMethods={comingSoon}
      comingSoonTitle="更多东方体系"
      comingSoonDescription="以下体系正在筹备中,敬请期待。"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Button href="/" variant="ghost">
            ← 返回首页
          </Button>
          <Button href="/west" variant="secondary">
            探索西方 →
          </Button>
        </div>
      }
    />
  );
}