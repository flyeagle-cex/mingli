import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Button, Container, Section } from '@fate-platform/ui';
import { getProductMethod, ALL_PRODUCT_METHODS } from '@/config/methods';
import { trackEvent } from '@/server/ops';
import { BaziReadingPage } from '@/components/bazi/BaziReadingPage';
import { AstrologyReadingPage } from '@/components/astrology/AstrologyReadingPage';
import { LiurenReadingPage } from '@/components/liuren/LiurenReadingPage';
import { TarotReadingPage } from '@/components/tarot/TarotReadingPage';
import { MeihuaReadingPage } from '@/components/meihua/MeihuaReadingPage';

interface MethodPlaceholderPageProps {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ reading?: string }>;
}

/**
 * Stage 8-F P0 修复:未知 slug 必须真 404(此前组件内 notFound() 经自定义服务器返回 200)。
 * dynamicParams=false + 显式枚举全部产品方法 slug → 未枚举 slug 由路由层返回 404。
 */
export const dynamicParams = false;

export function generateStaticParams() {
  return ALL_PRODUCT_METHODS.map((m) => ({ slug: m.slug }));
}

/**
 * /method/[slug] — 方法详情页
 *
 * - bazi:Platform Vertical Slice(Stage 6-D,见 BaziReadingPage)
 * - 其他 active 方法:Placeholder(Stage 1-C 占位,后续逐个升级)
 * - coming-soon 方法(如 liuren):显示"探索中",不提供 CTA 进入正式流程
 * - 未知 slug:404
 */
export async function generateMetadata({
  params,
}: MethodPlaceholderPageProps): Promise<Metadata> {
  const { slug } = await params;
  const method = getProductMethod(slug);
  if (!method) return { title: '未找到方法' };

  if (slug === 'bazi') {
    return {
      title: '八字 · 四柱',
      description: method.description,
      alternates: { canonical: '/method/bazi' },
    };
  }

  return {
    title: `${method.name} — ${method.publicStatus === 'production' || method.publicStatus === 'beta' ? '探索' : '探索中'}`,
    description: method.description,
    alternates: { canonical: '/method/' + slug },
  };
}

export default async function MethodPage({ params, searchParams }: MethodPlaceholderPageProps) {
  const { slug } = await params;
  const sp = (await searchParams) ?? {};
  const initialReadingId = typeof sp.reading === 'string' && sp.reading.length > 0 ? sp.reading : undefined;
  const method = getProductMethod(slug);

  if (!method) {
    notFound();
  }

  // Stage 8-G.20(§72):方法选择漏斗事件(非阻塞;仅 method 名)
  trackEvent({ event: 'method_selected', method: method.id, userId: null, anonId: null });

  // 八字 Platform Vertical Slice(Stage 6-D:真实 Calculator + 解读 + 追问)
  if (slug === 'bazi') {
    return <BaziReadingPage initialReadingId={initialReadingId} />;
  }

  // 西方占星 Natal Vertical Slice(Stage 6-B:真实 Calculator + 解读 + 追问)
  if (slug === 'astrology') {
    return <AstrologyReadingPage initialReadingId={initialReadingId} />;
  }

  // 大六壬 Vertical Slice(Stage 6-E:确定性起课 + 解读 + 追问)
  if (slug === 'liuren') {
    return <LiurenReadingPage initialReadingId={initialReadingId} />;
  }

  // 塔罗 Vertical Slice(Stage 6-F:受控抽牌 + 解读 + 追问)
  if (slug === 'tarot') {
    return <TarotReadingPage initialReadingId={initialReadingId} />;
  }

  // 梅花易数 Vertical Slice(Stage 6-G:确定性起卦 + 解读 + 追问)
  if (slug === 'meihua') {
    return <MeihuaReadingPage initialReadingId={initialReadingId} />;
  }

  const isActive = method.publicStatus === 'production' || method.publicStatus === 'beta';

  return (
    <Section spacing="lg">
      <Container size="md">
        <p className="text-label font-medium uppercase tracking-widest text-text-muted">
          {method.side === 'east' ? '东方 · 术数' : '西方 · 星辰'}
        </p>
        <h1 className="mt-3 font-serif text-display-sm font-semibold text-text-primary">
          {method.name}
        </h1>

        {isActive ? (
          <>
            <p className="mt-4 text-body-lg text-text-secondary">{method.description}</p>
            <div className="ink-panel mt-8 p-6">
              <p className="text-body text-text-primary">
                完整方法探索体验将在后续阶段开发。
              </p>
              <p className="mt-2 text-body-sm text-text-muted">
                当前阶段仅提供产品导航与信息架构占位,不含排盘与解读。
              </p>
            </div>
            {method.suitableFor.length > 0 ? (
              <div className="mt-6">
                <p className="text-label font-medium text-text-secondary">适合探索</p>
                <p className="mt-2 text-body text-text-primary">
                  {method.suitableFor.join(' · ')}
                </p>
              </div>
            ) : null}
          </>
        ) : (
          <div className="ink-panel mt-8 border-dashed p-6">
            <p className="text-body text-text-primary">
              「{method.name}」正在探索中。
            </p>
            <p className="mt-2 text-body-sm text-text-muted">
              该体系尚未开放,敬请期待。
            </p>
          </div>
        )}

        <div className="mt-10">
          <Button
            href={method.side === 'east' ? '/east' : '/west'}
            variant="ghost"
          >
            ← 返回{method.side === 'east' ? '东方' : '西方'}体系
          </Button>
        </div>
      </Container>
    </Section>
  );
}