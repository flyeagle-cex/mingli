# Refund Policy Integration Requirements(退款政策集成要求)

8-E 工程系统提供政策输入挂载点与安全状态迁移,但不做商业决定。退款商业政策(窗口/折算/拒付)未提供 → POLICY_CONTENT_REQUIRED。

## 工程系统支持的政策输入(挂载点)

| 政策输入 | 现有挂载点 | 当前行为 |
|---|---|---|
| 退款窗口(下单后 N 天可退) | requestRefund 前置校验处(路由/服务层) | 未实现窗口判断 —— 需政策输入后接入;当前无窗口限制 |
| 已消费 credits 折算(部分使用后退款) | recoverRefund / requestRefund 的 CREDIT_INSUFFICIENT 分支 + MANUAL_REVIEW | 全额退款才自动补偿;余额不足 → CREDIT_INSUFFICIENT,绝不产生负余额 |
| 会员使用折算(已享受会员期后退款) | MEMBERSHIP_REFUND_POLICY 分支 | 8-D 基线撤销活跃会员 + MANUAL_REVIEW;折算政策未定 |
| 部分退款政策(credit/membership 部分退款经济折算) | requestRefund amountMinor 参数 + PARTIAL_REFUND_POLICY 分支 | 部分退款若含 credit/membership → MANUAL_REVIEW(工程不做折算决定) |
| 拒付/chargeback 政策 | MANUAL_REVIEW 队列(reason_code 预留 UNKNOWN_INCONSISTENCY / PROVIDER_CONFLICT)+ audit | 无专门 chargeback 流程,预留人工队列入口 |

## 工程系统明确不决定(POLICY_CONTENT_REQUIRED)

1. 退款窗口时长(可退期限);
2. 已消费 credits 的按比例折算公式;
3. 会员已使用天数的价值折算;
4. 部分退款时 credit/membership 如何拆分经济补偿;
5. 拒付(chargeback)的处理规则与时限。

以上每一项都需要产品/法务提供具体规则;工程只消费「政策结果」并执行安全状态迁移。

## 未来政策如何接入

- 部分退款:调用 requestRefund 时传 amountMinor(部分退款金额,须 0 < amount <= order.amountMinor);服务层 SUM 强制总额 <= 实收。
- 政策结果转人工:无法自动折算时走 createManualReviewTx(kind=REFUND),reason_code ∈ PARTIAL_REFUND_POLICY / MEMBERSHIP_REFUND_POLICY / CREDIT_INSUFFICIENT;管理员在 /admin/payments/review 用 ISSUE_REFUND(带 reason,可选 amountMinor)执行退款。
- 全程审计:requestRefund 记 refund_requested(reason/amount/actor/correlation);状态迁移记 manual_review_*;经济补偿只走 credit_ledger append-only REFUND 条目。
- 政策规则本身建议以配置/SKU 元数据承载(与 SKU 定价 CONFIGURABLE_PLACEHOLDER 同源),不硬编码业务值(§9 原则)。

## 8-D 基线行为保留(未破坏)

1. 全额 credit 退款 + 余额充足 → 自动补偿:append REFUND ledger 条目(负 amount,balance_after 递减,idempotency_key 'refund:'+orderId),旧 GRANT 不改不删(E4/E5);余额不足 → CREDIT_INSUFFICIENT → MANUAL_REVIEW,绝不产生负余额(E6)。
2. 会员退款 → 撤销活跃会员(REVOKED + revoked_reason)+ 开 MEMBERSHIP_REFUND_POLICY 人工审核行;revokeMembership 只改 status 不改 ends_at。
3. 退款状态机仍为 REFUND_REQUESTED → REFUND_PENDING → REFUNDED / REFUND_FAILED / MANUAL_REVIEW;恢复路径 recoverRefund 补偿恰一次(仅 economic_reversal_status='NOT_STARTED' 时,key 'refund:'+refundId)。

## 已知风险(如实)

补偿先行折中(ADR-033):provider 最终 FAILED 时用户可能已获经济补偿 → REFUND_FAILED 行 + audit + 人工核对入口;真实凭证环境下建议 provider 确认后补偿(本环境无凭证,保持 8-D 基线)。