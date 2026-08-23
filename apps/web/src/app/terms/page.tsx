import type { Metadata } from 'next';
import { Container, Section } from '@fate-platform/ui';

export const metadata: Metadata = {
  title: '使用条款',
  alternates: { canonical: '/terms' },
  description: 'fate-platform 的信息性使用条款草案:服务性质、使用规范与免责边界;正式发布前建议法务复核。',
};

export default function TermsPage() {
  return (
    <Section spacing="lg">
      <Container size="md">
        <h1 className="font-serif text-display-sm font-semibold text-text-primary">使用条款</h1>
        <p className="mt-2 text-body-sm text-text-muted">信息性使用条款草案(LEGAL_REVIEW_RECOMMENDED);与当前免费体验阶段的产品状态保持一致。</p>

        <section className="ink-panel mt-6 space-y-3 p-6">
          <h2 className="font-serif text-heading-sm font-semibold text-text-primary">服务性质</h2>
          <p className="text-body text-text-secondary">
            fate-platform 是传统文化与互动探索工具:排盘由确定性算法完成,解释由 AI 基于结构化盘面与人工审校知识生成。
            结果用于文化探索、学习与自我反思,不构成医学、法律、财务或任何高风险决策建议。
          </p>
        </section>

        <section className="ink-panel mt-4 space-y-3 p-6">
          <h2 className="font-serif text-heading-sm font-semibold text-text-primary">使用规范</h2>
          <ul className="space-y-1 text-body text-text-secondary">
            <li>· 请勿将结果用于高风险决策(医疗、投资、法律等);</li>
            <li>· 请勿滥用平台:批量抓取、攻击、绕过限流、传播违法内容;</li>
            <li>· 你对自己提交的出生信息与问题内容负责;</li>
            <li>· AI 生成内容可能不准确或具有时代局限,请理性看待。</li>
          </ul>
        </section>

        <section className="ink-panel mt-4 space-y-3 p-6">
          <h2 className="font-serif text-heading-sm font-semibold text-text-primary">内容与版权</h2>
          <p className="text-body text-text-secondary">
            平台的学习内容、知识条目与界面文案属于平台资产;用户生成的解读记录归用户本人查看与管理(通过历史与分享)。
            分享链接的查看权限仅由链接持有关系控制。
          </p>
        </section>

        <section className="ink-panel mt-4 space-y-3 p-6">
          <h2 className="font-serif text-heading-sm font-semibold text-text-primary">免费体验阶段</h2>
          <p className="text-body text-text-secondary">
            当前为免费体验阶段,支付功能关闭;免费额度用于保障服务质量,额度的具体数值可能随运营调整并公告。
          </p>
        </section>

        <section className="ink-panel mt-4 space-y-3 p-6">
          <h2 className="font-serif text-heading-sm font-semibold text-text-primary">免责边界</h2>
          <p className="text-body text-text-secondary">
            在法律允许的范围内,平台按现状提供服务;因传统文化解释的主观性与 AI 生成的不确定性,平台不对解读内容的准确性或适用性作出承诺。
          </p>
        </section>

        <p className="mt-6 text-body-sm text-text-muted">LEGAL_REVIEW_RECOMMENDED:正式公开前请法务复核并替换为正式版本。</p>
      </Container>
    </Section>
  );
}
