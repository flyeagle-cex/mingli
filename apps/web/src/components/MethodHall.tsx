import { Container, Section } from '@fate-platform/ui';
import { PageHero } from './PageHero';
import { SectionHeading } from './SectionHeading';
import { MethodGrid } from './MethodGrid';
import type { ProductMethod, ProductMethodSide } from '@/config/methods';

export interface MethodHallProps {
  /** 体系侧(east / west) */
  side: ProductMethodSide;
  /** Hero 文案 */
  hero: {
    eyebrow?: string;
    title: string;
    description: string;
  };
  /** 大厅说明区块 */
  intro: {
    eyebrow?: string;
    title: string;
    description: string;
  };
  /** Active 方法 */
  activeMethods: ProductMethod[];
  /** Coming Soon 方法 */
  comingSoonMethods: ProductMethod[];
  /** Coming Soon 区块标题 */
  comingSoonTitle?: string;
  /** Coming Soon 区块描述 */
  comingSoonDescription?: string;
  /** 底部操作区(如返回首页/去另一侧) */
  footer?: React.ReactNode;
}

/**
 * MethodHall — 方法大厅统一结构
 * 东方/西方大厅复用同一骨架,不复制页面代码。
 */
export function MethodHall({
  side,
  hero,
  intro,
  activeMethods,
  comingSoonMethods,
  comingSoonTitle = '更多探索方向',
  comingSoonDescription = '以下体系正在筹备中,敬请期待。',
  footer,
}: MethodHallProps) {
  return (
    <div className={side === 'west' ? 'theme-western' : ''}>
      <PageHero
        theme={side === 'west' ? 'western' : 'eastern'}
        eyebrow={hero.eyebrow}
        title={hero.title}
        description={hero.description}
      />

      <Section spacing="md">
        <Container size="lg">
          <SectionHeading
            eyebrow={intro.eyebrow}
            title={intro.title}
            description={intro.description}
          />
          <div className="mt-8">
            <MethodGrid methods={activeMethods} />
          </div>
        </Container>
      </Section>

      {comingSoonMethods.length > 0 ? (
        <Section spacing="md">
          <Container size="lg">
            <SectionHeading
              eyebrow="Coming Soon"
              title={comingSoonTitle}
              description={comingSoonDescription}
            />
            <div className="mt-8">
              <MethodGrid methods={comingSoonMethods} />
            </div>
          </Container>
        </Section>
      ) : null}

      {footer ? (
        <Section spacing="md">
          <Container size="lg">{footer}</Container>
        </Section>
      ) : null}
    </div>
  );
}
