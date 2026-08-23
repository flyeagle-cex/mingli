# ADR-041 — Free Public Beta Configuration(显式开关,支付独立冻结)

- 状态:已接受(Accepted)
- 日期:Stage 8-G

## Decision

1. PUBLIC_BETA_ENABLED 显式 env 控制「免费体验阶段」口径(beta.ts);绝不用 NODE_ENV 推断业务状态(§136)。
2. 支付独立冻结:PAYMENT_ENABLED=false;Beta 与支付是两个独立开关;普通用户零支付 CTA,支付基础设施/admin 运营保留(§4/§79)。
3. Beta free quota = plans 表 FREE 计划(DB seed 配置,usage-service 运行时读取,无散落硬编码);限流继续全开(§134/§135)。

## Invariants

PUBLIC_BETA_ENABLED 只影响文案口径,不影响任何经济/支付/授权逻辑(verify 09/09b 实测)。
