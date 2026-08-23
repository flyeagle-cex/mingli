import type { Metadata } from 'next';
import { Button } from '@fate-platform/ui';
import { MethodHall } from '@/components/MethodHall';
import { getMethodsBySide } from '@/config/methods';

export const metadata: Metadata = {
  title: '西方 · 星辰',
  alternates: { canonical: '/west' },
  description:
    '从星图、行星与象征体系中,探索理解自我与周期的方式。西洋占星、塔罗。',
};

/**
 * /west — 西方体系方法大厅(Stage 1-B)
 * Active:西洋占星 / 塔罗
 * Coming Soon:雷诺曼 / 数字命理
 */
export default function WestPage() {
  const { active, comingSoon } = getMethodsBySide('west');

  return (
    <MethodHall
      side="west"
      hero={{
        eyebrow: '西方 · 星辰',
        title: '西方星象',
        description:
          '从星图、行星与象征体系中,探索理解自我与周期的方式。',
      }}
      intro={{
        eyebrow: '可探索体系',
        title: '西方两大体系',
        description: '从天文星图到象征牌阵,以不同方式观察自我与当下。',
      }}
      activeMethods={active}
      comingSoonMethods={comingSoon}
      comingSoonTitle="更多西方体系"
      comingSoonDescription="以下体系正在筹备中,敬请期待。"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Button href="/" variant="ghost">
            ← 返回首页
          </Button>
          <Button href="/east" variant="secondary">
            探索东方 →
          </Button>
        </div>
      }
    />
  );
}
