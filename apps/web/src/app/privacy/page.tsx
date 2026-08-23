import type { Metadata } from 'next';
import { Container, Section } from '@fate-platform/ui';

export const metadata: Metadata = {
  title: '隐私说明',
  alternates: { canonical: '/privacy' },
  description: 'fate-platform 的技术性隐私说明:收集什么数据、为什么需要、如何删除;本说明不构成法律合规结论。',
};

export default function PrivacyPage() {
  return (
    <Section spacing="lg">
      <Container size="md">
        <h1 className="font-serif text-display-sm font-semibold text-text-primary">隐私说明</h1>
        <p className="mt-2 text-body-sm text-text-muted">本页为技术性隐私说明,描述系统当前的真实数据行为;不构成正式法律合规结论(LEGAL_REVIEW_RECOMMENDED)。</p>

        <section className="ink-panel mt-6 space-y-3 p-6">
          <h2 className="font-serif text-heading-sm font-semibold text-text-primary">我们收集什么</h2>
          <ul className="space-y-1 text-body text-text-secondary">
            <li>· 账户:邮箱与密码散列(密码以 scrypt 加 salt 存储,绝不保存明文);</li>
            <li>· 会话:随机 256bit 令牌,服务器只保存其 SHA-256 摘要(httpOnly Cookie);</li>
            <li>· 匿名标识:未登录用户使用匿名 Cookie,用于区分体验与保存临时记录;</li>
            <li>· 排盘与解读:你提交的出生信息或问题、生成的盘面、AI 解读与追问对话(登录用户关联账户,可在历史记录中逐条删除);</li>
            <li>· 收藏、分享、反馈:你主动执行的收藏与分享、提交的反馈与安全报告;</li>
            <li>· 使用计量:解读与追问次数及额度消耗(用于免费额度控制,不含对话全文);</li>
            <li>· 分析事件:页面访问与方法选择等产品事件(事件名与方法类型,不含出生时间、问题全文或对话内容)。</li>
          </ul>
        </section>

        <section className="ink-panel mt-4 space-y-3 p-6">
          <h2 className="font-serif text-heading-sm font-semibold text-text-primary">数据为什么被使用</h2>
          <ul className="space-y-1 text-body text-text-secondary">
            <li>· 生成与解释盘面:出生信息只用于确定性排盘计算,并作为该次解读的上下文;</li>
            <li>· AI 解释:解读与追问会把盘面结构、问题与审校知识依据发送给第三方 AI 服务(DeepSeek)以生成文字解释;</li>
            <li>· 运营与改进:匿名化的产品事件用于观察体验漏斗与稳定性,不用于广告画像。</li>
          </ul>
        </section>

        <section className="ink-panel mt-4 space-y-3 p-6">
          <h2 className="font-serif text-heading-sm font-semibold text-text-primary">分享链接</h2>
          <p className="text-body text-text-secondary">
            分享是显式操作:系统生成随机 256bit 链接。任何持有链接的人都可能查看该次解读的摘要与解释内容;
            分享页不显示你的邮箱或账户信息。请勿分享包含敏感信息的解读。
          </p>
        </section>

        <section className="ink-panel mt-4 space-y-3 p-6">
          <h2 className="font-serif text-heading-sm font-semibold text-text-primary">删除与保留</h2>
          <ul className="space-y-1 text-body text-text-secondary">
            <li>· 解读记录:登录用户可在历史记录中逐条删除(不可恢复);</li>
            <li>· 账户:当前版本未提供一键删除账户功能(规划中);如需删除全部数据,请通过反馈渠道联系我们;</li>
            <li>· 日志:错误日志只保留路由、错误类型与请求 ID,不包含排盘数据或对话内容。</li>
          </ul>
        </section>

        <section className="ink-panel mt-4 space-y-3 p-6">
          <h2 className="font-serif text-heading-sm font-semibold text-text-primary">当前不做什么</h2>
          <p className="text-body text-text-secondary">
            当前处于免费体验阶段:支付功能关闭,不收集支付信息;不向第三方出售或共享个人数据(除上述 AI 服务必要传输外);不投放第三方行为广告。
          </p>
        </section>

        <p className="mt-6 text-body-sm text-text-muted">LEGAL_REVIEW_RECOMMENDED:正式对外发布前,建议由法务复核本说明并补充适用法域的具体条款。</p>
      </Container>
    </Section>
  );
}
