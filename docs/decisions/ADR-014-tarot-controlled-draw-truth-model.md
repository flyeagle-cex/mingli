# ADR-014:Tarot Controlled Draw Truth Model(Stage 6-F)

- 状态:已接受(2026-08-15,Stage 6-F)
- 关联:ADR-009(Method Identity/Calculator 契约)、Stage 6-C Method Platform、packages/method-core/src/tarot

## 背景

Stage 6-F 引入第四个真实 Method:tarot。与前三者不同,塔罗没有天文/历法"真值",其 Truth Layer 是"受控随机状态(Controlled Stochastic State)":从固定牌组中产生一次抽取,之后不可变。必须明确:LLM 只能解释已抽出的牌,绝不能负责抽牌。

## 决策

1. **Truth = Controlled Draw State**:Draw Engine 独立于 LLM;输出 drawId/cards/positions/orientations/randomnessSource/engineVersion,一经创建即 immutable;GET/interpret/chat 全部复用同一 Draw State,禁止任何阶段重新抽牌。
2. **Canonical Deck**:Rider–Waite–Smith style 78 张(22 Major + 56 Minor:Wands/Cups/Swords/Pentacles),cardId 为稳定主键(如 major.the_fool / minor.cups.ace);显示名不作为主键。
3. **Spread Registry**:MVP = single-card + three-card-past-present-future(positions: past/present/future,positionId 稳定);不做 Celtic Cross 等扩展。
4. **Randomness**:生产用 crypto(crypto.randomInt 分层 [0,1) 均匀,不取客户端随机);测试用 seeded-test(mulberry32 + sha256(seed)),保证 regression 可复现;生产不固定 seed;seed 仅在 NODE_ENV != production 时经 API 接受。
5. **Orientation**:upright-only 或 upright-and-reversed(默认);由引擎决定;upright-only 全部正位;正逆位属 immutable Truth。
6. **Card Uniqueness**:同一次 draw without replacement(三牌阵 3 个唯一 cardId);不提供 with-replacement 模式。
7. **Copyright Boundary**:牌组结构为公共领域概念;牌义知识为项目自建 1-2 句结构化摘要;现代牌义书不得复制进入 Production Knowledge;来源不明 → reviewStatus=unverified。
8. **Chat Reuse**:Chat 必须 same readingId + same drawId + same cards/orientation/spread;绝不在聊天中重抽。
9. **Draw Truth 验证状态**:牌面/位置/orientation = VERIFIED(由本次 Draw Engine 确定并被系统完整记录),不表示"塔罗能科学预测未来"。

## 后果

- Golden Case 验证的是"同一 seed 必须产生同一抽取结果"(可复现随机),非牌义真值;
- tarot 的 chart 字段语义为 immutable draw state,复用 FortuneChart<TarotDrawState> 容器,不重写 Platform;
- LLM 输出中的 drawId/cardId/positionId/orientation 一律由 pipeline 注入,不信任模型生成(§27)。