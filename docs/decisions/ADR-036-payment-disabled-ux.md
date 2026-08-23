# ADR-036 — Payment-Disabled User Experience(Payment Freeze)

- 状态:已接受(Accepted)
- 日期:Stage 8-F

## Decision

1. 正式产品体验 PAYMENT_ENABLED=false:普通用户导航不出现 /pricing 与 /account/billing;结账 API 明确返回 PAYMENT_DISABLED;购买页显示「购买功能暂未开放(支付系统已冻结,保留未来启用)」。
2. 支付基础设施(orders/refunds/memberships/ledger/payment code/admin 运营)全部保留:冻结只影响普通用户入口;admin 支付运营面板/人工审核/对账照常;授权契约不变(普通用户访问支付运营端点仍 403)。
3. 用户中心以「免费体验额度」为口径(今日解读/追问余量),不突出 Credits/钱包。

## Context

Stage 8-E 交付完整支付运营能力;8-F 面向普通用户的产品体验暂不开放真钱购买,待后续明确商业决策再启用(PAYMENT_ENABLED=true + 商户凭证,见 PROVIDER_SANDBOX_RUNBOOK)。

## Invariants

冻结不改变任何支付/经济代码路径(verify 03b/03c 实测);不删除任何表/代码。
