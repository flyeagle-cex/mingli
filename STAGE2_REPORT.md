# STAGE 2 REPORT — 水墨视觉强化(全局 · 克制 · 轻量动效)

> 日期:2026-08-14
> 分支:`stage1-ui-prototype`(基于 `stage1c-pass` tag)
> Harness 模式:标准模式
> 决策依据:ADR-007(权威路线 = Stage 1-A/B/C 后产品路线;Stage 3 首个真实 Calculator = bazi)

---

## 1. Summary

Stage 2 对全站实施**水墨视觉强化**,方向为「年轻、淡雅、克制、系统字体、现有 Tokens 扩展、CSS/SVG 轻量动效」:

- **Tokens 扩展而非推翻**:在 Stage 1-A 冻结的 tokens.css 之上新增水墨衍生色(淡墨/深纸/深朱砂/柔金)、`--ease-brush` 笔触缓动、`--motion-ambient` 环境动效时长;既有 token 值零改动。
- **宣纸底纹**:body 以多组极淡 radial-gradient 叠加形成四角墨晕,零图片、零网络依赖。
- **CSS/SVG 轻量动效**:远山/星野 SVG 背景(纯矢量、aria-hidden)、笔锋墨线(`brush-in`)、标题淡入上浮(`fade-up`)、墨渍漂移(`ink-drift`,9s 慢速),全部尊重 `prefers-reduced-motion`。
- **全站统一**:PageHero / SectionHeading / MethodCard / Navigation / Footer / Header 统一水墨语言;重点精修首页、东方/西方双大厅、八字页与命盘。
- **无任何真实排盘、LLM、RAG、数据库、登录,未引入任何图片资产与 Web 字体。**

---

## 2. Modified Files

### 新增

```text
apps/web/src/components/decor/InkWashBackground.tsx  # 水墨背景层(eastern 远山三叠+朱砂日印 / western 星野+银月)
STAGE2_REPORT.md                                     # 本报告
```

### 修改

```text
packages/ui/src/tokens/tokens.css   # 水墨扩展色板 + ease-brush + motion-ambient(既有值不动)
packages/ui/src/tokens/tokens.ts    # MOTION_DURATIONS.ambient
packages/ui/src/components/MethodCard.tsx  # 右上淡墨渍 + 圆形印式图标 + 标题衬线
packages/ui/src/components/Navigation.tsx  # 激活态 → 朱砂淡墨胶囊
packages/ui/src/components/Footer.tsx      # 品牌衬线 + 朱砂点
apps/web/src/app/globals.css        # 宣纸底纹 / ::selection / ink-panel / ink-divider / ink-blob / animate-fade-up / keyframes
apps/web/tailwind.config.ts         # 映射水墨色 + brush 缓动 + ink-drift 动画
apps/web/src/components/PageHero.tsx        # 叠加 InkWashBackground + 底部笔锋墨线 + 标题 fade-up
apps/web/src/components/SectionHeading.tsx  # eyebrow 前置朱砂短线 + 标题衬线
apps/web/src/components/shell/Header.tsx    # 品牌「命」→ 朱砂印式 + 衬线
apps/web/src/app/page.tsx           # 双入口卡片淡墨渍 + 步骤朱砂圆印
apps/web/src/app/east/page.tsx / west/page.tsx  # 经 PageHero/MethodHall 自动获得水墨视觉(无页面代码改动)
apps/web/src/components/bazi/BaziMethodPage.tsx  # Hero 水墨背景 + 文化提示朱砂墨线框 + 标题衬线
apps/web/src/components/bazi/BaziChartMock.tsx   # 命盘四柱竖排干支/日柱朱砂强调(日主)/干支分栏线
apps/web/src/components/bazi/BaziReadingFlow.tsx # 结果面板统一 ink-panel + 命盘入纸框 + 衬线标题
apps/web/src/app/method/[slug]/page.tsx          # 占位面板统一 ink-panel
apps/web/src/app/about/page.tsx                  # 标题衬线统一
```

---

## 3. Design Direction & Token Extension

### 3.1 方向约束(按授权执行)

| 约束 | 执行 |
|---|---|
| 年轻 | 淡墨层次 + 朱砂点睛,避免沉重压抑;动效轻快克制 |
| 淡雅/克制 | 全部装饰色为 3.5%~20% 透明度的墨色,远山/星野整体 opacity ≤ 0.8 |
| 系统字体 | 继续使用 tokens.css 系统字体栈(零网络、零授权),标题统一衬线(宋体系) |
| Tokens 扩展 | 只新增不覆盖,既有 token 值零改动 |
| 动效 | CSS transitions + 3 组 keyframes,均为轻量;无 JS 动画库 |
| 验收 | 沙箱内静态技术验收;浏览器视觉验收后补(见 §11) |

### 3.2 新增 Tokens

```css
--color-paper-deep: #ece7da;                          /* 深一档宣纸 */
--color-ink-wash-1: rgba(23,23,23,0.035);             /* 极淡墨 */
--color-ink-wash-2: rgba(23,23,23,0.06);              /* 淡墨 */
--color-ink-wash-3: rgba(23,23,23,0.11);              /* 浅墨 */
--color-ink-wash-4: rgba(23,23,23,0.2);               /* 中墨(仅装饰) */
--color-seal-deep: #8c3327;                           /* 深朱砂 */
--color-gold-soft: rgba(154,138,90,0.55);             /* 柔金(西方) */
--ease-brush: cubic-bezier(0.22, 1, 0.36, 1);         /* 笔触落定 */
--motion-ambient: 9s;                                 /* 环境慢动效 */
```

Reduced-motion 块同步将 `--motion-ambient` 归零;globals.css 另有全局 `*` 覆盖兜底。

---

## 4. Global Styles(globals.css)

- body:宣纸底色 + 三组极淡 radial-gradient 墨晕(右上/左下/底部),`background-attachment: fixed`;
- `::selection`:朱砂淡染;
- 工具类:`ink-panel`(宣纸面+底部淡墨渍面板)、`ink-divider`(两端淡出墨线+brush-in 落定)、`ink-blob`(墨渍圆)、`animate-fade-up`;
- keyframes:`brush-in`(scaleX 0→1)、`fade-up`(translateY+opacity)。

---

## 5. Decor Component:InkWashBackground

- `variant="eastern"`:SVG 三叠远山(ink-wash-2/3/4 递减透明)+ 朱砂日印(opacity 0.32)+ 底部渐变融入纸面;整体 `animate-ink-drift` 极慢漂移;
- `variant="western"`:银月 + 9 颗静态星点(固定坐标,避免 SSR 水合差异)+ 星光淡晕;
- 全部 `aria-hidden="true"`、`pointer-events-none`,内容层 `relative` 保证 z 序。

---

## 6. Home / Halls / Bazi 精修

- **首页**:双入口卡片加右上淡墨渍(hover 加深)、eyebrow 前置朱砂短线;「平台工作方式」步骤号改为朱砂圆印(衬线数字);
- **双大厅**:经 PageHero(远山/星野 + 笔锋墨线)+ MethodCard(墨渍+印式图标)+ SectionHeading(朱砂短线)统一升级,页面代码零改动;
- **八字页**:Hero 加远山背景与墨线;文化提示改为朱砂左边线墨框;h1/h2 统一衬线;
- **命盘**:四柱天干/地支竖排 + 干支分栏线;日柱朱砂淡墨强调并标注「日主」(传统命盘习惯);五行分布保持占位但统一淡墨块;
- **结果区**:解读/十神/大运/依据面板统一 `ink-panel`,命盘整体入纸框。

---

## 7. Accessibility

- 装饰层全部 `aria-hidden` + `pointer-events-none`,不影响读屏与键盘;
- `prefers-reduced-motion: reduce` 下所有新动效时长归零(globals 全局覆盖 + token 归零双保险);
- 焦点环、标签关联、语义结构无改动(沿用 Stage 1 已验证模式);
- 新组件无任何交互,纯展示;对比度未受影响(装饰色均极淡,文字色未改)。

---

## 8. Validation Results

| 检查 | 结果 |
|---|---|
| `npm run lint` | ✅ PASS(0 error 0 warning) |
| `npm run typecheck` | ✅ PASS(web + ui + schemas + method-core) |
| `npm run build` | ✅ PASS(Next compile 模式 exit 0) |
| `node scripts/verify-skeleton.mjs` | ✅ 7/7 PASS |
| `git diff --check` | ✅ 干净 |
| CSS 产物检查 | ✅ `@keyframes ink-drift/brush-in/fade-up`、`.ink-panel/.ink-divider/.ink-blob/.animate-fade-up`、`--motion-ambient/--ease-brush/水墨色板` 全部在产物中 |
| 服务端产物检查 | ✅ 首页与八字页 bundle 含 InkWashBackground/ink-divider/日主 等标记 |

---

## 9. Warnings(继续追踪)

1. **浏览器视觉验收后补**(授权范围外):沙箱无浏览器,远山/星野/动效的实际观感需正常环境实测(375/768/1440 三视口 + prefers-reduced-motion 开关)。
2. 标准 `next build` 静态导出仍受沙箱限制(compile 模式替代,`build:full` 供正常环境/CI)。
3. Vitest 仍不可用(spawn EPERM),`methods.test.ts` 与组件测试留待 CI。
4. CR-001(Schema MethodId 扩展)待 Stage 3 前处理(ziwei/liuyao/qimen 进入引擎的前提)。

---

## 10. Scope Check

| 禁止项 | 状态 |
|---|---|
| 图片资产 / Web 字体 | ✅ 未引入(纯 CSS/SVG 矢量 + 系统字体栈) |
| JS 动画库 / Canvas | ✅ 未引入(仅 CSS transitions + keyframes) |
| 推翻既有 Tokens / 组件 API | ✅ 未发生(纯扩展,16 组件签名未变) |
| 真实排盘 / LLM / RAG / 数据库 / 登录 | ✅ 未接 |
| 方法范围 / 路由 / 内容改动 | ✅ 未发生(纯视觉) |
| Stage 3(引擎)/ ADR-005 liuren-first | ✅ 未开始(已由 ADR-007 supersede) |

---

## 11. Recommended Next Stage

**READY_FOR_SCHEMA_REVIEW_GATE**

依据:水墨视觉全站统一,重点页面(首页/双大厅/八字)精修完成;Tokens 纯扩展零破坏;动效轻量且无障碍合规;lint/typecheck/build/skeleton/CSS-产物/服务端-产物全部 PASS;Scope Check 合规。

Stage 3 建议范围(ADR-007):`bazi` 真实 Calculator(基于 lunar-javascript)+ Golden Cases 对拍 + 首个垂直切片 Skill 链路;浏览器视觉验收补做。

---

# STAGE 2 VERDICT:**PASS_WITH_WARNINGS** / **READY_FOR_SCHEMA_REVIEW_GATE**

> 依据:水墨视觉强化按授权方向完成(年轻/淡雅/克制/系统字体/Tokens 扩展/CSS-SVG 轻量动效);全站统一且重点精修首页/双大厅/八字;静态技术验收全 PASS;无图片/字体/动画库依赖;Scope 无越界。
>
> Warnings(不阻塞):① 浏览器视觉验收后补(沙箱限制);② compile 模式构建;③ Vitest/CI 测试;④ CR-001。

**完成。停止。下一阶段 = Schema Review Gate(Stage 3 前架构与 Schema 准入审查)。不得自动开始 Stage 3。**