# Stage 6-K Report — Eastern Deep Topic Interpretation(Bazi × Liuren × Meihua)

## Verdict

**PASS_WITH_WARNINGS / READY_FOR_STAGE7**

- Bazi Deep Topic Interpretation:**PASS**;
- Liuren Deep Topic Interpretation:**PASS**;
- Meihua Deep Topic Interpretation:**PASS**;
- Topic Router:**PASS**;
- Fact Contract:**PASS**;
- Capability Boundary:**PASS**;
- Unsupported Fact Guard:**PASS**;
- Human-readable Evidence:**PASS**;
- Real DeepSeek:**PASS**;
- Stage 6 Eastern Interpretation Product:**COMPLETE**。

## Baseline(Stage 6-J)

- HEAD bbfda2b(tag stage6j-meihua-liuren-correctness);main 7f817c3 未动;working tree clean;
- Pre-change:39/39 verify 脚本 PASS(Stage 6-J 全量);真实 server 复现环境。

## 核心架构(§0/§5)

Topic Router → Trusted Truth → Deterministic Features → Topic Feature Selection → Topic Knowledge Retrieval → Topic Interpretation Skill → DeepSeek Synthesis → Consistency Guard → Supported Fact Guard → Human-readable Evidence → Deep Reading。

- 三个 Method 各自独立的 Topic Contract(bazi/liuren/meihua topics.ts),共享:Topic Router / Capability Registry / Decision Boundary / Fact Contract / 输出深度模式 / Guard primitives;
- 深度通过增加 deterministic Features + Knowledge 实现,不是放宽 LLM(§11)。

---

## WP-A/B:Topic Router + Capability Registry

- routeTopic:中文别名(学业/考试/考研/升学 → STUDY;工作/事业/求职/职业 → CAREER;财运/钱财/收入 → WEALTH;感情/恋爱/姻缘/对象 → RELATIONSHIP;其余 → GENERAL);只决定讨论主题,不判断命理事实(§7);
- METHOD_CAPABILITIES:三 Method 全支持 5 topics;子能力注册:bazi dayun/transit=true,timing/shensha=false;liuren liuqin/generals/xunkong=true,timing/dayun=false;meihua 全部子能力 false(§9);
- Capability Boundary:timing 问题(什么时候/哪年/哪月…)未实现 → 确定性边界回复「当前版本没有计算足以支持具体时间/应期判断的确定性特征…」,不调 LLM(§10/§36/§76)。

## WP-C:Bazi Deep Topics

- 审计:十神/日主/五行分布/阴阳/月令/大运 全部 deterministic(§13/§14/§16);强弱/格局/喜用神 UNSUPPORTED(§17);
- 新 Guard:TEN_GOD_CONFLICT(十神只能照抄 deterministic tenGods,§14)、ELEMENT_RELATION_CONFLICT(§15,复用 relationOfFiveElements)、UNSUPPORTED_FACT_CLAIM 升级 error(格局/喜用神/用神/忌神/身强/身弱/神煞,negation-aware,§57/§92);
- Topic Contracts(§18-23):general/study/career/wealth/relationship 各 7-9 节结构 + focus + guardrails(relationship 含性别化映射护栏,§20);
- Topic Knowledge:bazi/topics/{general,study,career,wealth,relationship}.md(5 条,verified,source 可追溯)。

## WP-D:Liuren Deep Topics

- 新 Deterministic Features(ADR-016):
  - liuqin(§26-28):相对日干五行 —— 同我=兄弟,我生=子孙,生我=父母,我克=妻财,克我=官鬼;由 relationOfFiveElements 唯一推导;大六壬六亲 ≠ 八字十神(§27);辛酉日三传:午=官鬼/辰=父母/寅=妻财;
  - transmissionGenerals(§30):初/中/末传所临天将,由确定性布将查得;
  - xunkong(§31):旬首=(日支序−日干序)mod12,空亡=旬首+10/11;甲子旬空戌亥、甲寅旬空子丑、甲午旬空辰巳;三传落空标志;
- 新 Guard:LIUQIN_CONFLICT / TRANSMISSION_GENERAL_CONFLICT(fail closed);应期与八字十神术语(比肩/劫财/食神/伤官/偏财/正财/七杀/正官/偏印/正印)加入 UNSUPPORTED(§29/§34/§36);
- Prompt:transmission_liuqin / transmission_generals / xunkong 显式「只能照抄」块;Topic Contracts(§32-35)五主题。

## WP-E:Meihua Deep Topics

- Truth 完全不变(6-G 口径;§37);
- Topic Contracts(§39-41)五主题;career/wealth 聚焦不同、非标题替换(§41);
- Topic Knowledge:meihua/topics/{general,study,career,wealth,relationship}.md(5 条);
- Topic Separation 验证:同一卦 study/relationship/wealth 的 prompt 与 knowledge 不同、Truth 相同(§72-73)。

## WP-F:三种深度(§42-46)

- concise(~300-500 字)/ standard(~800-1600 字,默认)/ deep(~1800-3000 字,允许逐柱/逐传/逐卦);
- token 预算按深度(concise 1600 / standard 5000 / deep 8000);
- 禁止凑字数(§46):anti-boilerplate 指令(避免每节重复同一套语);Evidence 不足宁可短。

## WP-G:人类可读 Evidence(§47-50)

- 继承 6-J(技术字段折叠 + 为什么这么说);本 Stage 新增 topicSections 渲染(专题小节在三个结果页统一展示);
- 盘面事实/确定性关系/采用规则全部来自 deterministic Features 与 Knowledge;后台 ruleId/featureId 保留。

## WP-H:Fact Contract(§51-55)

- buildBaziFactContract / buildLiurenFactContract / buildMeihuaFactContract:allowed + notAvailable;factContractBlock 注入每次 interpret/chat prompt;
- AI 越过 notAvailable → UNSUPPORTED_FACT_CLAIM fail closed(§55)。

## WP-I:Guard(§56-60)

- 三 Method 守卫覆盖 Truth Conflict / Feature Conflict / Unsupported Fact / Wrong Method Evidence / Capability Violation;
- fail closed + 有界再生成(1 次,把具体冲突告诉模型;不允许静默放宽守卫,§60);
- guard fail 不持久化(lifecycle 保持 6-J 行为)。

## WP-J:Decision Boundary(§61-63)

- 保留 6-J 四类现实决策短路;本 Stage 将 Decision Boundary 扩展到 Bazi chat(原仅 meihua/liuren);
- 文化主题问题(帮我看学业/事业/姻缘)允许深入,受 Fact Contract + Capability Boundary 约束(§62);
- timing 能力边界新增(所有三 Method chat)。

## WP-K:UI(§64-67)

- 三个结果页新增:想重点了解什么?(综合/学业/事业/财运/感情)+ 解读深度(简要/标准/深入,默认标准);
- Topic 切换不重新排盘/起课/起卦:same readingId + 新 interpret(§66);follow-up chat 携带当前 topic 上下文(§75);
- topicSections 统一渲染(标题 + 内容)。

## 验证结果

- verify-stage6k-topic-router 26/26;verify-stage6k-liuren-features 20/20;verify-stage6k-bazi-topics 21/21;verify-stage6k-meihua-topics 11/11;verify-stage6k 14/14;
- e2e-stage6k:三 Method × (3 topics standard + 1 deep)真实 DeepSeek + follow-up + timing 边界;
- 真实模型偶发错误(六亲/生克)由守卫 fail closed + 有界再生成 + E2E 重试覆盖(见 Warnings);
- 全量回归:39+5+1 verify 脚本(见 Regression 节);Astrology/Tarot/前序 Truth 全部 PASS;
- lint/typecheck/build/git diff --check PASS。

## Regression(§52-53/§92)

- Meihua Truth 不变(6-G 口径);Liuren Truth 不变(6-E/6-J 口径;新增 Feature 为 additive);Bazi Truth 不变(6-D 口径);
- Astrology/Tarot 回归 PASS;跨方法隔离 PASS(liuren 禁 bazi 十神术语;topic knowledge 按 method 隔离);
- 全量 verify 脚本回归(33 前序 + 5 新库级 + verify-stage6k)= 全部 PASS。

## Files Changed

### Added
- packages/interpretation-core/src/topic-router.ts、capabilities.ts、fact-contract.ts、topic-prompt.ts;
- packages/interpretation-core/src/{bazi,liuren,meihua}/topics.ts;
- packages/method-core/src/liuren/liuqin.ts、xunkong.ts;
- docs/decisions/ADR-016-liuren-liuqin-xunkong-conventions.md;
- knowledge/{bazi,meihua}/entries/topics/*.md(10 条)+ knowledge/liuren/entries/{basics/liuqin,basics/xunkong,topics/*}.md(6 条);
- scripts/verify-stage6k-topic-router.mjs、verify-stage6k-liuren-features.mjs、verify-stage6k-bazi-topics.mjs、verify-stage6k-meihua-topics.mjs、verify-stage6k.mjs、e2e-stage6k.mjs;
- stage6k_summary.json、stage6k_topic_matrix.json、stage6k_fact_contract_report.json、stage6k_interpretation_quality.json、STAGE6K_REPORT.md。

### Modified
- packages/schemas/src/{bazi-reading,liuren,meihua}.ts(mode 扩展 + topicSections 可选);
- packages/method-core/src/liuren/features.ts、index.ts(liuqin/xunkong/transmissionGenerals);
- packages/interpretation-core/src/{bazi,liuren,meihua}/interpretation.ts(topic/mode/fact contract/深度预算/有界再生成)、chat.ts(decision+timing+topic 上下文)、consistency.ts(TEN_GOD/ELEMENT/LIUQIN/GENERAL_CONFLICT + 窗口分隔符修复)、method-runtime.ts(topic 透传)、retrieval.ts(topic-aware)、index.ts;
- packages/interpretation-core/src/platform/lifecycle.ts、method-registry.ts(topic 可选透传,additive 2 行);
- apps/web/src/app/api/readings/{bazi,liuren,meihua}/[id]/{interpret,chat}/route.ts(topic/mode);
- apps/web/src/components/{bazi,liuren,meihua}/*ReadingPage.tsx(专题+深度选择器 + topicSections 渲染 + chat topic 透传);
- scripts/verify-liuren-supported-facts.mjs、e2e-stage6j.mjs(六亲从 UNSUPPORTED 移除 — 已是确定性 Feature);
- skills/eastern/liuren/core-reading/SKILL.md(六亲/旬空 Feature 化)。

## Platform Core Changes

- packages/interpretation-core/src/platform/:**additive 2 行**(lifecycle topic 透传 + MethodRuntime interface 可选 topic 参数);无行为变更、无重写。

## Warnings(§93 允许)

1. 八字格局/喜用神/强弱仍未支持(未冻结口径,不实现)→ UNSUPPORTED fail closed;
2. Liuren 神煞未完整、应期未实现 → Capability Boundary + UNSUPPORTED;
3. Meihua 外应未实现;
4. Topic Knowledge 为 MVP(每 Method 5 条主题框架);
5. 真实模型在 deep 模式偶发错误六亲/生克表述(约 1/6 次):守卫 fail closed + 有界再生成(1 次)+ E2E 重试;不静默放宽守卫;
6. Deep 输出文风仍可继续优化。

## Known Issues

- 无已知阻断性缺陷;错误事实全部 fail closed;timing 边界确定性回复;无效城市/无效 topic 回退 general。

## Git State

- 分支 stage6k-eastern-deep-topics;annotated tag:stage6k-eastern-deep-topics;main 未动;working tree clean。

## Recommended Next Stage

- Stage 7:账户/持久化 DB/多实例限流/分析,或生产部署准备 —— 等待下一条明确指令。
