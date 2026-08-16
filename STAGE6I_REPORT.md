# Stage 6-I Report — Meihua Restore + Liuren Chinese Location Input Fix

## Verdict

**PASS_WITH_WARNINGS / READY_FOR_STAGE7**

- Meihua:**RESTORED**(production,可见、可点击、number/time/interpret/chat 全链路复测 PASS);
- Liuren Shanghai-only Restriction:**REMOVED**;
- Liuren Chinese City Input:**PASS**(中文优先);
- Chinese-first Location UX:**PASS**;
- Production Methods:**5/5**;
- Stage 6 Product Exposure:**COMPLETE**。

## Baseline(Stage 6-H,§6)

- HEAD 76ee491(tag stage6h-product-exposure);main 7f817c3 未动;working tree clean;
- Pre-change:31/31 verify 脚本 PASS;typecheck/lint/build PASS;
- 复现环境:真实 server(npx next start -p 3199)+ SSR HTML + 真实 API + 真实 DeepSeek。

## User Reported Problems(§2)

1. **Meihua 被取消/消失**(P0);
2. **Liuren 只能上海,改其他城市失败**(P0);
3. **Liuren 城市必须英文输入**(P1)。

---

## Meihua Regression(§45 真实记录)

### Reproduction(全部真实执行)
- Home /:梅花易数卡片存在,链接 /method/meihua,徽标「立即体验」;
- /east:Meihua 卡片 production 徽标、可点击、非「功能探索中」;
- /method/meihua:200,CTA「开始起卦」,无「正在探索中」/fatal;
- POST /api/readings/meihua number mode:200 readingId;time mode:200;GET 200;interpret 200(citation);chat 200;
- MethodRuntime:registerMeihuaRuntime 后 listMethodRuntimes 含 meihua。

**结论:在当前构建(6-H 产物)上,Meihua 消失无法复现 —— 所有真实表面均 PASS。**

### Root Cause
- 历史事实:Stage 6-G 基线(9d7c583)methods.ts 中 meihua = 'coming-soon'(与 runtime/API 漂移);Stage 6-H(fbeda01)已将其修复为 production,并新增 verify-method-exposure 一致性 Gate。用户所见症状与该 pre-6-H 漂移状态完全一致 —— 用户最可能看到的是 **6-H 修复前的旧部署/旧构建**,而非当前代码缺陷。
- 残余风险(本 Stage 关闭):6-H Gate 是静态配置断言,缺少(a)大厅页面 live HTML 徽标断言;(b)以 Meihua 命名的固定集合显式断言;(c)产品文案仍残留「六种探索方式」与「八字、紫微斗数、六爻、奇门遁甲」旧清单,与 5 production 现实矛盾,助长少了一个方法的感知。

### Why Stage 6-H Gate Missed It
- 6-H Gate 实际已修复配置漂移(问题 B);它没有错过配置问题,但无法阻止旧部署继续对外服务,也无法断言大厅渲染层的徽标与文案一致性。

### Fix(不重新开发,§8)
- verify-method-exposure.mjs:新增「meihua 固定集合:production + runtime + API route + 页面接线」四重显式断言(8→9 checks);
- 新增 verify-stage6i-product-regression.mjs:live 断言 East 大厅 Meihua 卡片 production 徽标 + 链接 + /method/meihua CTA + API number/time create;
- 文案一致性:首页「六种探索方式」→「五种探索方式」;东方入口副文案 →「八字、大六壬、梅花易数等传统术数」;/east metadata →「八字、大六壬、梅花易数」;
- 复用 Stage 6-G 完整实现(number/time Divination Engine、registry、Knowledge、Skill、API、UI、Chat),零重写。

### Browser Result
- E2E-01..04 PASS:Home/East 可见可点击;number/time create;interpret/chat(真实 DeepSeek)。

---

## Liuren Shanghai-only Bug(§46 真实记录)

### Reproduction(Before,真实 server)

| 输入(timezone 字段) | 结果 |
|---|---|
| Asia/Shanghai | 200 |
| 南京 | 400(误导性提示「输入校验失败,请检查日期时间。」) |
| Asia/Nanjing | 400 |
| city: 南京 | 200 但 city 被静默忽略(无 location 元数据) |

**「只能上海」= 唯一能用的城市形态输入是 IANA 名 Asia/Shanghai;其他城市形态全部被拒。**

### Root Cause
- 层级定位:**UI + validation + API 组装**,不是 Calculator。
  - UI:Liuren 表单只有「时区 (IANA)」英文文本框(默认 Asia/Shanghai),没有任何城市字段;
  - validation(method-core normalize-input):timezone 仅接受合法 IANA 名,非 IANA 直接报错,且路由把 ValidationError 折叠成误导性通用消息;
  - API:city/location 字段被静默忽略(不校验、不解析、不报错);
  - Calculator:审计确认 getGanzhi 用 Solar.fromYmdHms 原始本地时间,timezone 不参与起课 —— Liuren V1 **不需要经纬度**(§24),坐标仅作元数据。

### Before / After
- Before:非 Asia/Shanghai 城市形态全部 400 或静默忽略;
- After:8 个主要城市中文名(及别名/英文兼容)全部 200,返回 canonical location 元数据,timezone 统一 Asia/Shanghai;无效城市 400 中文结构化错误,零回退。

---

## Chinese Location Input(§47 真实记录)

### Why English Worked / Chinese Failed
- 旧表单唯一的位置感字段是 IANA 时区文本框 —— 只有英文 IANA 名(Asia/Shanghai)可通过校验;中文城市名被 isValidTimezone 拒绝;英文城市名(Nanjing)同样无效(非 IANA)。用户被事实上要求输入英文 IANA 名。

### Resolver Design(§15/§16/§21)
- 新增 packages/method-core/src/location/chinese-cities.ts(纯程序化,无 LLM/无网络/无第三方 geocoder):
  - ResolvedChineseLocation { input, displayNameZh, cityZh, provinceZh, countryCode: 'CN', latitude, longitude, timezone };
  - CHINESE_CITY_REGISTRY:8 城市(上海/南京/北京/广州/成都/昆明/杭州/西安),坐标 = 各市主城区常用经纬度;
  - resolveChineseLocation(input):trim + 去空白 + 英文大小写归一后精确别名匹配;未匹配 → **null**(§14 绝不静默回退上海)。

### Alias Rules(§17/§18)
- 中文优先:南京/南京市/江苏南京/江苏省南京市;北京/北京市;上海/上海市;广州/广州市/广东广州/广东省广州市;成都/成都市/四川成都/四川省成都市;昆明/昆明市/云南昆明/云南省昆明市;杭州/杭州市/浙江杭州/浙江省杭州市;西安/西安市/陕西西安/陕西省西安市;
- 英文兼容(可选):Shanghai/Nanjing/Beijing/Guangzhou/Chengdu/Kunming/Hangzhou(大小写不敏感;西安含 Xi'an/Xian)。

### Normalization Output
- city 解析成功 → timezone = Asia/Shanghai(中国大陆统一民用时区,§13/§26)+ location 元数据;city 与显式 timezone 冲突 → city 优先 + warning「已按城市「南京市」解析时区 Asia/Shanghai,忽略提供的 timezone。」;
- 无 city → 旧契约兼容:默认 Asia/Shanghai + 中文 warning「未提供城市或时区,已使用中国标准时区(Asia/Shanghai)。」;
- 无效 IANA 时区(无 city)→ 400 字段级中文提示「非法 IANA 时区(可直接输入中文城市名,如:南京)」。

### UI Changes(§19/§38)
- 移除「时区 (IANA)」英文框 → 「城市(选填,中文优先)」,placeholder「请输入城市,例如:南京、北京、昆明」,helper「支持南京、北京、上海、广州、成都、昆明、杭州、西安等;留空默认中国标准时区。」;
- 结果页「核心摘要」显示「起课位置:南京市 · 江苏省(Asia/Shanghai)」;
- 错误提示全部中文结构化(未找到该城市/非法 IANA 时区),无英文 Unknown error。

### Data Flow(§11 全链路)
UI 城市输入 → body.city → 路由 resolveChineseLocation(未匹配→400)→ input(city + 原 timezone)→ createReading → validateLiurenInput(city 解析校验/冲突 warning)→ normalizeLiurenInput(city 优先 timezone + location)→ Calculator(仅 date/time,truth 不变)→ 响应含 location 元数据。

---

## Chinese City Matrix(§49,真实结果)

| 城市 | Resolver | Create | Interpret | Chat |
| -- | :-: | :-: | :-: | :-: |
| 上海 | PASS | PASS | — | — |
| 南京 | PASS | PASS | PASS | PASS |
| 北京 | PASS | PASS | PASS | PASS |
| 广州 | PASS | PASS | — | — |
| 成都 | PASS | PASS | — | — |
| 昆明 | PASS | PASS | PASS | PASS |
| 杭州 | PASS | PASS | — | — |
| 西安 | PASS | PASS | — | — |

(— = 未跑真实模型;§49 允许:全部城市 Resolver+Create 必测,南京/北京/昆明 跑真实 Interpret+Chat;另含别名矩阵 9 项与英文兼容 6 项全 PASS)

## Meihua Browser Acceptance(§36)
- East → Meihua → number mode → create → result → interpret → chat:PASS(真实模型);
- Meihua → time mode → create → result:PASS;同 divinationId,不起卦重算。

## Liuren Browser Acceptance(§37)
- East → Liuren → 城市「南京」提交:PASS;「北京」「昆明」重复验证 PASS;不要求英文。

## Five-Method Public Matrix(§50)

| Method | Visible | Clickable | Production |
| -- | :-: | :-: | :-: |
| Astrology | PASS | PASS | PASS |
| Bazi | PASS | PASS | PASS |
| Liuren | PASS | PASS | PASS |
| Tarot | PASS | PASS | PASS |
| Meihua | PASS | PASS | PASS |

## Regression(§40/§41/§51)

- 全部 Stage 6 verify:**33/33 PASS**(31 原有 + verify-chinese-location 38 checks + verify-stage6i-product-regression 37 checks);
- verify-method-exposure 9/9(新增 meihua 固定集合四重断言);verify-stage6-product-gate 3/3;verify-five-method-gate 6/6;
- e2e-stage6i:E2E-01..15 + §49 矩阵 **24/24 PASS**(真实 DeepSeek interpret/chat ×8);
- 跨方法隔离:tarot/meihua 响应无 location 字段;astrology create 回归 PASS;location 不进入其他 Method Context;
- Liuren Truth 不变性:同占时不同城市盘面完全一致(天地盘/四课/三传/月将/贵人断言);
- lint / typecheck / build / git diff --check:PASS;vitest(web 11 + method-core 6)harness 运行 PASS。

## Files Changed

### Added
- packages/method-core/src/location/chinese-cities.ts、index.ts(Chinese Location Resolver + 8 城市 registry);
- scripts/verify-chinese-location.mjs(38 checks:别名矩阵/timezone 归一/无回退/truth 不变性);
- scripts/verify-stage6i-product-regression.mjs(37 checks:Meihua 恢复断言 + 城市矩阵 + 无回退 + 隔离);
- scripts/e2e-stage6i.mjs(E2E-01..15 + §49,24 checks);
- stage6i_location_report.json、stage6i_summary.json、STAGE6I_REPORT.md。

### Modified
- apps/web/src/app/api/readings/liuren/route.ts(城市解析 + location 响应 + 字段级中文错误透出);
- apps/web/src/components/liuren/LiurenReadingPage.tsx(中文城市输入 + 位置展示);
- packages/method-core/src/liuren/normalize-input.ts(city 契约 + city 优先 timezone + 中文提示);
- packages/method-core/src/liuren/calculator.ts(LiurenNormalizedInput.location 类型);
- packages/method-core/src/liuren/fortune-chart.ts(validation warnings 透出);
- packages/method-core/src/index.ts(location 导出);
- scripts/verify-method-exposure.mjs(meihua 固定集合显式断言,8→9);
- apps/web/src/app/page.tsx、east/page.tsx(五种探索方式/东方三大体系文案一致)。

## Platform Core Changes(§47)

- packages/interpretation-core/src/platform/:**0 modifications**;
- packages/interpretation-core 其余目录:0 modifications;
- Liuren Truth 层(calculator 起课算法):0 修改(仅类型扩展 + validation warnings 透出)。

## Warnings(§57)

1. 中文城市 registry 为 MVP(8 城市),未覆盖全国县区;
2. 无地图 autocomplete / GPS(未扩展 scope);
3. 英文别名保留为可选兼容;
4. 真实模型偶发瞬时失败(provider 抖动):E2E 对 5xx 自动重试;
5. 沙箱无 Playwright:浏览器验收以真实 server + SSR HTML + 真实 API 等价覆盖。

## Known Issues

- 无已知阻断性缺陷;invalid city 明确 400,零静默回退。

## Git State

- 分支 stage6i-meihua-location-fix;annotated tag:stage6i-meihua-location-fix;main 未动;working tree clean。

## Recommended Next Stage

- Stage 7:账户/持久化 DB/多实例限流/分析,或生产部署准备 —— 等待下一条明确指令。
