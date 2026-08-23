# Reading Result Experience(Stage 8-F.10/11/12)

## 统一结果骨架(§48)

01 核心摘要(首屏:方法/时间戳/核心结论/3-5 关键点)→ 02 盘面 → 03 关键结构 → 04 主题解读 → 05 用户问题 → 06 为什么这么说 → 07 继续追问 → 08 来源与局限。
5 秒内可见:方法、时间戳、核心摘要;首屏无原始 JSON、无超长 Chart、无大段 Evidence。

## Fact / Evidence / Interpretation 三层可区分(§52-§58)

- 盘面事实 = 计算结果(四柱干支/五行计数/三传/卦/星盘行星/牌面),展示为结构卡,标「计算结果,非 AI 判断」;
- 解释依据 = EvidencePanel(为什么这么说?):盘面事实 + 规则依据(evidence 条目:人类可读 content + sourceRef + 置信度)+ 引用索引(citation title/source);ruleId 仅作技术索引附注,绝不只展示 rule_001;默认折叠,需要时深入;
- AI 解释 = 分节解读(从传统体系解释框架出发…),附 limitations。

## 阅读模式(§59-§64)

简洁 / 深度(标准)/ 学习 三档 + 方法特有档位;切换后需显式「重新生成解读」(使用一次额度,走 8-C usage;不重排盘)。历史重开恢复已保存 interpretation(8-F P0 修复:setInterp(data.interpretation),不烧额度)。

## 追问(§72-§78)

- 头部注明「正在基于本次盘面继续解释,不会重新排盘」;
- 3-4 个建议追问(纯模板,点击只填充,不自动发送 → 无意外 AI 调用);
- 发送中有状态文案;失败 = 独立 role=alert 错误行 + 保留上一轮与输入(绝不伪装成助手回复);
- aria-live=polite。

## 反馈(§147/§148)

解读末尾保留 Helpful/Not Helpful/Report(API /api/readings/[id]/feedback),文案「这次解释对你有帮助吗?」。

## 可读性指标(§146 人工检查)

可扫描 ✓(分节卡);核心结论 ✓(摘要+关键点);三层可区分 ✓(EvidencePanel);下一步 ✓(建议追问);移动端可读 ✓(grid 响应式,五行/天地盘小屏自适应)。
