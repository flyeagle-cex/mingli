# ADR-015:Meihua Divination Truth Model(Stage 6-G)

- 状态:已接受(2026-08-15,Stage 6-G)
- 关联:ADR-009(Method Identity)、ADR-014(Tarot Controlled Draw Truth Model)、Stage 6-C Method Platform、packages/method-core/src/meihua

## 背景

Stage 6-G 引入第五个真实 Method:meihua(梅花易数)。其 Truth Layer 是"输入规则 + 起卦规则确定性 Truth":由规范化输入与冻结起卦规则确定卦象,一经生成即 immutable。必须明确:LLM 只能解释已经生成的卦象,绝不能负责起卦。

## 决策

1. **Truth = Immutable Divination State**:Divination Engine 独立于 LLM;输出 divinationId/modeId/上下卦/本卦/动爻/变卦/互卦/体用/engineVersion,创建成功后 immutable;GET/interpret/chat 全部复用同一 State,禁止任何阶段重新起卦。
2. **V1 起卦模式(§8)**:仅冻结 number 与 time 两种(规则明确、来源明确、测试覆盖);不做外应/声音/方位/笔画等流派;未验证方式不冒充 VERIFIED。
3. **八卦 Registry(§15)**:先天卦数 乾1/兑2/离3/震4/巽5/坎6/艮7/坤8;linePattern 自下而上;五行:乾兑金/离火/震巽木/坎水/艮坤土;trigramId 唯一主键。
4. **64 卦 Registry(§16)**:King Wen 序列;hexagramId(hex.1..hex.64)唯一主键;每卦由上下卦唯一确定,linePattern 由上下卦拼接计算(不手工拼卦名)。
5. **Number 起卦(§14)**:上卦 = numberA mod 8;下卦 = numberB mod 8;动爻 = (numberA+numberB) mod 6;余数 0 → 坤(8)/动爻 6;可选显式 movingLine(1-6,引擎内校验)。
6. **Time 起卦(§13)**:农历年支序(子1..亥12)+ 农历月 + 农历日 → 上卦 mod 8;再加时辰序 → 下卦与动爻 mod 6;复用 lunar-javascript(与 bazi 同源,不建第五套时间系统)。
7. **变卦(§18)**:本卦 linePattern flip 动爻位(唯一一爻),由 Registry 查得;互卦(§19):本卦第 2-4 爻为下、第 3-5 爻为上。
8. **体用(§20)**:动爻在下卦(1-3)→ 用=下、体=上;动爻在上卦(4-6)→ 用=上、体=下;标记 IMPLEMENTED(主流口径,流派差异诚实记录)。
9. **LLM Boundary**:LLM 不抽数、不起卦、不改卦;readingId/divinationId/modeId/featureIds/卦象/动爻一律 pipeline 注入。
10. **Chat Reuse**:Chat 必须 same readingId + same divinationId + same 卦象/动爻/变卦;绝不在聊天中重算。

## 后果

- Golden/Regression 以"同输入 → 同卦象"为验收(确定性),非卦义真值;
- meihua 的 chart 字段语义为 immutable divination state,复用 FortuneChart<MeihuaDivinationState> 容器,不重写 Platform;
- 八卦/六十四卦 Registry 为全 Method 唯一真源(Interpretation/UI 不得自行映射);
- 流派差异(体用细则/时间取数口径)诚实记录,后续调整须新 ADR 并重跑回归。