# Stage 6-J Report — Meihua + Liuren Interpretation Correctness & China-wide Location

## Verdict

**PASS_WITH_WARNINGS / READY_FOR_STAGE7**

- Meihua Interpretation UX:**PASS**;
- Liuren China-wide Location:**PASS**;
- Liuren Element Relation Correctness:**PASS**;
- Unsupported Fact Guard:**PASS**;
- Decision Boundary:**PASS**;
- Stage 6 Public Product:**COMPLETE**。

## Baseline(Stage 6-I,§6)

- HEAD 1129830(tag stage6i-meihua-location-fix);main 7f817c3 未动;working tree clean;
- Pre-change:33/33 verify 脚本 PASS(Stage 6-I 全量);真实 server 复现环境。

## User Reported Problems(§2)

1. **A** — Meihua Follow-up 过度命理化:「所以我该不该吃饭」被用本卦/变卦/体用推导(P0 边界);
2. **B** — Meihua 解读重复:核心摘要与详细解释重复同一内容;
3. **C** — Meihua 技术字段(divinationId/VERIFIED/IMPLEMENTED/featureId)直接暴露在普通结果页;
4. **D** — Liuren Location 仍只有 8 城市,要求全国地级行政区;
5. **E** — 主视图显示「南京市 · 江苏省 (Asia/Shanghai)」造成『城市=上海』误导;
6. **P0** — Liuren AI 五行关系错误(辰土生寅木 / 戌土克申金 / 酉金克未土 / 申金生午火 / 未土生巳火),LLM 自行计算生克;
7. **P0** — Liuren Follow-up 自行引入驿马/劫财/印星等未计算事实。

---

## Meihua Regression(问题 A/B/C)

### Reproduction(真实)
- Chat「所以我该不该吃饭」:模型从本卦/变卦/体用推导是否吃饭(越界);
- Interpret(concise):summary 与 hexagramSection/changeSection/bodyUseSection 重复解释 晋→渐进/旅→变动/体生用;
- 结果页直接渲染 divinationId/VERIFIED/IMPLEMENTED/meihua.trigram.li 等工程字段。

### Root Cause
- 无 Decision Boundary:chat prompt 仅声明不构成专业建议,无现实决策分类与确定性短路;
- Meihua interpret 模板未约束 summary 职责边界(2-4 句点题 vs 分节详述),模型自然重复;
- UI 直接透传工程字段,无 display mapping / 折叠层级。

### Fix
- 新增共享 packages/interpretation-core/src/decision-boundary.ts(规则+分类器 V1):everyday / health / legal-emergency / high-risk-financial 四类现实决策 → 确定性中文回复(现实优先),不调用 LLM;cultural 追问照常进入解读;已接入 meihua/liuren chat + 两 interpret 的 SYSTEM_POLICY;
- Meihua interpret prompt:summary 最多 2-4 句、只点题;hexagramSection/changeSection/bodyUseSection 各司其职、禁止模板级重复;repair 指令同步;SKILL.md 同步;
- Meihua UI:技术信息折叠(查看技术信息 → divinationId/chartId/engine/verificationStatuses/featureIds);证据人类可读(为什么这么说?:盘面事实/采用规则/参考依据);盘面状态人类化(由确定性起卦引擎生成并固定)。

### Browser Result
- e2e-stage6j:summary ≤240 字且与 detailed 无 ≥24 字重复段 PASS;chat 文化追问 PASS;「所以我该不该吃饭」→ 现实优先、不用卦决定 PASS。

---

## Liuren Shanghai-only / English-only 续章:China-wide Location(问题 D/E)

### Reproduction
- Stage 6-I 仅 8 城市;用户要求全国地级行政区。

### Fix(§17-23/§40-45)
- 新增 packages/method-core/src/location/china-admin-seed.ts(受控维护最小种子)+ scripts/generate-china-admin.mjs(别名展开/去重/统计,生成 china-admin-data.ts);
- 覆盖:31 省级 + 335 地级行政区(全部地级市/自治州/地区/盟),2072 条别名(短名/省+市组合/英文);不含港澳台/区县(§57 如实报告);
- Resolver v2:精确别名查找(先地级后省级);未匹配 → null,零回退上海;新增 searchChinaLocations(query, limit);
- 新增 GET /api/locations/china?q= 服务端搜索(候选 id/nameZh/provinceZh/displayName,不泄漏内部数据);
- Liuren UI:城市输入 → 防抖候选列表(全国地级行政区);留空默认中国标准时区;
- 主视图显示「南京市 · 江苏省 · 北京时间 UTC+8」;IANA 时区(Asia/Shanghai)仅出现在「查看技术信息」折叠区(内部继续保留技术字段,§24)。

---

## Liuren Element Relation Correctness(P0,§25-33)

### Reproduction
- 真实案例:三传 午→辰→寅,模型称「辰土生寅木」构成相生脉络(实际 寅木克辰土);同输出含 戌土克申金/酉金克未土/申金生午火/未土生巳火 等 5 处错误 —— LLM 自行计算五行生克。

### Root Cause
- LLM 未被强制引用 deterministic 生克关系;Feature 层此前未提供三传/四课的相邻支关系。

### Fix
- 新增唯一函数 relationOfFiveElements(a,b)(packages/method-core/src/five-elements.ts):GENERATES/GENERATED_BY/CONTROLS/CONTROLLED_BY/SAME;相生表(§27)与相克表(§28)冻结;与 liuren elementGenerates/elementControls 一致性断言;
- Liuren Feature 层新增 transmissionRelations(§29:午→辰 GENERATES,辰→寅 CONTROLLED_BY)与 lessonRelations(§30:每课 upper/lower 五行 + relation + direction),featureIds 白名单 +2;
- Guard 新增 ELEMENT_RELATION_CONFLICT(§32/§33,fail closed):任何干支对『X生Y/X克Y』表述必须与冻结表一致;错误五行标注(午土)同样拒绝;
- Liuren interpret prompt:生克关系只能逐字引用 transmission_relations/lesson_relations,禁止自行计算;repair 指令同步。

### Verify
- verify-liuren-element-relations 25/25:错误关系 5 例全部 fail closed;正确关系通过;支对全量推导一致;
- 10× 真实 interpret 稳定性 10/10(concise/detailed 交替)。

---

## Unsupported Fact Guard(P0,§34-36)

- 真实案例:Follow-up 声称「末传寅木为驿马」「干上神申金为日之劫财」「支上神未土为日之印星」—— 当前 Reading 明确不计算这些内容;
- Fix:UNSUPPORTED_FACT_CLAIM 升级为 error(fail closed);术语集:驿马/劫财/印星/十神/六亲/神煞/流年/桃花/纳音/外应;negation-aware(「未纳入神煞/流年…」句式不误伤;裸否定词「未」与地支未碰撞已规避);meihua 守卫同样覆盖;
- 跨体系偷概念(§36):把 Bazi 十神带入 Liuren 解读 → fail closed;
- verify-liuren-supported-facts 12/12(7 个非否定术语全拒 + 否定语境放行 + meihua 覆盖)。

---

## 真实模型输出容错(过程中发现并修复)

- 模型四课写法多变(戌加申 / 戌/申 / 申上见戌 / 申之上神午 / 干上神申…且同一输出内顺序不一):守卫改为窗口法(label 后短窗口内出现的地支集合必须包含盘面上神,否则 FOUR_LESSONS_CONFLICT);
- 模型 featureId 写法多变(liuren.transmissions 缩写 / liuren.lesson_type.zei-ke 子后缀):白名单接受 精确 / 子项 / 分段子序列 三种匹配;
- 以上容错以『仍能捕获真错误』为回归基线(verify-liuren-production 23/23 保持 PASS)。

---

## Chinese City Matrix(§40-42/§49,真实结果)

- 省会/直辖市 31/31 PASS;普通地级市/自治州 16/16 PASS(苏州/无锡/徐州/扬州/洛阳/青岛/厦门/深圳/珠海/大理/桂林/绵阳/丽江/三亚/延安/遵义);
- 别名归一:南京组/广州组/昆明组/成都组 全部同一 canonical;搜索「南」「苏」「大理」候选正确;
- E2E 真实 create:南京/苏州/深圳/昆明/西安 全部 200 + location;interpret/chat(真实模型):南京/深圳/昆明 全部 PASS;
- 无效城市:400 + 「未找到该城市」,零静默回退上海(§23)。

## Five-Method Public Matrix(§50 口径)

| Method | Visible | Clickable | Production |
| -- | :-: | :-: | :-: |
| Astrology | PASS | PASS | PASS |
| Bazi | PASS | PASS | PASS |
| Liuren | PASS | PASS | PASS |
| Tarot | PASS | PASS | PASS |
| Meihua | PASS | PASS | PASS |

## Regression(§50-53/§63)

- 全量 verify:39/39 PASS(33 原有 + 6 新增);
- Meihua Truth:Divination Engine/number/time/上下卦/本卦/动爻/变卦/互卦/体用 全部未改(verify-meihua-engine + verify-meihua-production PASS);
- Liuren Truth:天地盘/四课/三传/月将/贵人/天将/课体 未改(verify-liuren-calculator/production PASS;盘面一致性断言);
- Astrology/Bazi/Tarot 回归 PASS;跨方法隔离 PASS(location 与 decision-boundary 不进入其他 Method;liuren 无 bazi 十神);
- lint/typecheck/build/git diff --check PASS;vitest(web 11 + method-core 6)harness PASS。

## Files Changed

### Added
- packages/method-core/src/five-elements.ts(relationOfFiveElements + 冻结表);
- packages/method-core/src/location/china-admin-seed.ts、china-admin-data.ts(生成)、index 导出;
- packages/interpretation-core/src/decision-boundary.ts;
- apps/web/src/app/api/locations/china/route.ts;
- scripts/generate-china-admin.mjs、verify-liuren-element-relations.mjs、verify-liuren-supported-facts.mjs、verify-decision-boundary.mjs、verify-china-location.mjs、verify-meihua-human-interpretation.mjs、verify-stage6j.mjs、e2e-stage6j.mjs;
- stage6j_summary.json、stage6j_location_coverage.json、stage6j_interpretation_quality.json、STAGE6J_REPORT.md。

### Modified
- packages/schemas/src/liuren.ts(LiurenElementRelation + transmissionRelations/lessonRelations,additive optional);
- packages/method-core/src/liuren/features.ts、index.ts、location/chinese-cities.ts(Resolver v2);
- packages/interpretation-core/src/liuren/consistency.ts(ELEMENT_RELATION_CONFLICT + 窗口法四课 + 未计算事实 fail closed + featureId 容错)、interpretation.ts、chat.ts、index.ts;
- packages/interpretation-core/src/meihua/consistency.ts、interpretation.ts、chat.ts;
- apps/web/src/components/liuren/LiurenReadingPage.tsx(全国候选列表/北京时间显示/技术折叠/人类可读证据)、meihua/MeihuaReadingPage.tsx(技术折叠/人类可读证据);
- skills/eastern/liuren、meihua core-reading SKILL.md(分节职责/决策边界/未计算事实)。

## Platform Core Changes(§47)

- packages/interpretation-core/src/platform/:0 modifications;Decision Boundary 为共享 helper,未改动 platform。

## Warnings(§64 允许)

1. 行政区数据为离线受控生成(公开行政区划事实),未联网导入官方 GB/T 2260;建议 Stage 7 导入官方数据并 diff;
2. 覆盖省级+地级,不含区县/乡镇/街道(§57 如实报告);
3. 无地图/POI/GPS;候选列表而非完整 autocomplete;
4. Decision Boundary 为规则+分类器 V1(后续可加轻量模型分类);
5. 真实模型输出格式多变:四课窗口校验与 featureId 子序列匹配为 V1 容错,建议持续回归;
6. Knowledge 仍为 MVP。

## Known Issues

- 无已知阻断性缺陷;错误五行关系与未计算事实均 fail closed;无效城市 400 零回退。

## Git State

- 分支 stage6j-meihua-liuren-correctness;annotated tag:stage6j-meihua-liuren-correctness;main 未动;working tree clean。

## Recommended Next Stage

- Stage 7:账户/持久化 DB/多实例限流/分析,或生产部署准备 —— 等待下一条明确指令。
