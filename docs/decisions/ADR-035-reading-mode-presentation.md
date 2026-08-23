# ADR-035 — Reading Mode Presentation(简洁/深度/学习)

- 状态:已接受(Accepted)
- 日期:Stage 8-F

## Decision

1. 阅读模式 = 展示层切换,绑定同一 persisted Reading:
   - 简洁(concise)/标准(standard)/深度(deep/detailed)/学习(learning) 复用解释 API 已有的 mode 契约(各方法 API 支持的档位不同,按方法如实呈现);
   - 切换模式绝不重排盘(§63);重新生成解读必须显式点击(§64),走 8-C usage 计量;
   - 学习模式 = 术语解释 + 「为什么这样排」(API learning 模式已有,8-F 只在 UI 露出)。
2. 历史重开恢复已保存 interpretation(P0 修复):历史加载时同步恢复 interpretation 状态,不重新生成、不烧额度。
3. 依据展示 = EvidencePanel:盘面事实(计算结果)/ 规则依据(人类可读 evidence content + sourceRef + 置信度)/ AI 解释三层标签化;ruleId 仅作技术索引附注。

## Economic Invariants

不新增 AI 调用路径;无自动触发;verify 08e 证明重复 GET/导航不产生新计量。
