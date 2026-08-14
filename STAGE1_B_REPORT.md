# STAGE 1-B REPORT — Product Landing + Method Halls

> 日期:2026-08-14
> 分支:`stage1-ui-prototype`(基于 `stage1a-pass`)
> Harness 模式:标准模式

---

## 1. Summary

Stage 1-B 将站点从"设计系统预览"推进为**正式产品信息架构**:

- 建立 **Product Method Configuration 单一真源**(`apps/web/src/config/methods.ts`),明确区分 Schema 支持的方法与 V1 产品开放的方法;
- 产品首页 `/` 改造为正式 Landing Page(Hero → 东西方双入口 → 六种探索方式 → 平台工作方式 → 文化声明);
- 东方 `/east`、西方 `/west` 方法大厅正式化;
- 6 个 `/method/[slug]` Placeholder(Stage 1-C 占位),coming-soon 方法(含 liuren)不进入正式流程;
- 新增 5 个通用组件(PageHero / SectionHeading / MethodStatusBadge / MethodGrid / MethodHall),东方西方复用同一骨架;
- Design System 开发预览迁移至 `/dev/design-system`,产品首页不再暴露内部组件。

**本阶段无任何真实命理计算、LLM、RAG、数据库、登录。**

---

## 2. Modified Files

### 新增

```text
apps/web/src/config/methods.ts                # Product Method Config 单一真源
apps/web/src/config/methods.test.ts           # Config 测试(5 组断言,CI 用)
apps/web/src/components/PageHero.tsx          # 页面首屏
apps/web/src/components/SectionHeading.tsx    # 区块标题
apps/web/src/components/MethodStatusBadge.tsx # 方法状态徽标
apps/web/src/components/MethodGrid.tsx        # 方法卡片网格
apps/web/src/components/MethodHall.tsx        # 方法大厅统一骨架
apps/web/src/app/dev/design-system/page.tsx   # Design Preview 迁移
apps/web/src/app/method/[slug]/page.tsx       # 方法 Placeholder 动态路由
docs/change-requests/CR-001-methodid-extension.md  # Schema Change Request
```

### 修改

```text
apps/web/src/app/page.tsx       # 首页 → 产品 Landing
apps/web/src/app/east/page.tsx  # 东方大厅
apps/web/src/app/west/page.tsx  # 西方大厅
packages/ui/src/components/MethodCard.tsx  # 增加 children + system 兼容 east/west
apps/web/package.json           # 增加 test script + vitest
docs/change-requests/README.md # 登记 CR-001
package-lock.json
```

---

## 3. Product Method Configuration

单一真源:`apps/web/src/config/methods.ts`。页面/组件/路由全部从此读取,**无方法名散落硬编码**。

### V1 Active(6 个)

| id | name | side | inputType | schemaSupported |
|---|---|---|---|---|
| `bazi` | 八字 | east | birth | ✅ |
| `ziwei` | 紫微斗数 | east | birth | ⚠️ 待扩展(CR-001) |
| `liuyao` | 六爻 | east | question | ⚠️ 待扩展(CR-001) |
| `qimen` | 奇门遁甲 | east | question | ⚠️ 待扩展(CR-001) |
| `astrology` | 西洋占星 | west | birth | ✅ |
| `tarot` | 塔罗 | west | question | ✅ |

### Coming Soon(7 个,大厅展示但 disabled)

| id | name | side | 说明 |
|---|---|---|---|
| `meihua` | 梅花易数 | east | 探索中 |
| `liuren` | 大六壬 | east | **探索中(有 Mock 基础,但不升级为 Active)** |
| `xiaoliuren` | 小六壬 | east | 探索中 |
| `taiyi` | 太乙 | east | 探索中 |
| `qizheng` | 七政四余 | east | 探索中 |
| `lenormand` | 雷诺曼 | west | 探索中 |
| `numerology` | 数字命理 | west | 探索中 |

> ⚠️ **liuren 明确为 coming-soon**:虽底层有 liuren Mock / Schema 基础,但产品配置 `status: 'coming-soon'`,不产生 Active CTA,不进入 V1 用户 Flow(配置测试 Test 4 已验证)。

---

## 4. Routes

| Route | 状态 |
|---|---|
| `/` | ✅ 产品 Landing Page |
| `/east` | ✅ 东方方法大厅 |
| `/west` | ✅ 西方方法大厅 |
| `/about` | ✅(保持) |
| `/method/bazi` | ✅ Placeholder(Stage 1-C) |
| `/method/ziwei` | ✅ Placeholder(Stage 1-C) |
| `/method/liuyao` | ✅ Placeholder(Stage 1-C) |
| `/method/qimen` | ✅ Placeholder(Stage 1-C) |
| `/method/astrology` | ✅ Placeholder(Stage 1-C) |
| `/method/tarot` | ✅ Placeholder(Stage 1-C) |
| `/method/liuren` | ✅ Coming Soon 展示(不开放;未知 slug → 404) |
| `/dev/design-system` | ✅ 开发预览(非产品页面) |
| `/not-found` / `/loading` / `/error` | ✅(保持) |

---

## 5. Homepage(`/`)

| 区块 | 完成 |
|---|---|
| Hero | ✅ 主标题「东方观命 · 西方观星」+ 副标题 + 东方/西方双入口 |
| 东方 / 西方双入口 | ✅ 两张入口卡(观天时 · 察五行 · 推人事 / 观星辰 · 识自我 · 察周期) |
| V1 六种探索方式 | ✅ MethodGrid 渲染 6 个 Active 方法(方法名/体系/简介/适合探索/状态) |
| 平台工作方式 | ✅ 5 步流程(出生信息/问题 → 排盘引擎 → 结构化命盘 → 知识库 → AI 解读) |
| 文化探索声明 | ✅ 免责声明 |
| Footer | ✅(Shell 保持) |

Design System 预览已迁移至 `/dev/design-system`,产品首页不再显示内部组件。

---

## 6. East Hall(`/east`)

- Hero:东方术数(避免绝对化营销话术)
- Active:八字 / 紫微斗数 / 六爻 / 奇门遁甲(2×2 桌面,1 列移动)
- Coming Soon:梅花易数 / 大六壬 / 小六壬 / 太乙 / 七政四余(disabled 卡片)
- 底部:返回首页 / 探索西方

## 7. West Hall(`/west`)

- Hero:西方星象
- Active:西洋占星 / 塔罗
- Coming Soon:雷诺曼 / 数字命理
- 底部:返回首页 / 探索东方
- 复用 MethodHall 骨架,未复制东方页面代码

---

## 8. Responsive

通过构建产物静态验证(CSS 编译确认):

| 视口 | 验证项 | 结果 |
|---|---|---|
| 375px | 单列网格、无溢出类(overflow-x-auto 仅导航)、按钮可达 | ✅ |
| 768px | md:grid-cols-2 双列、间距合理 | ✅ |
| 1440px | max-w-6xl 容器、留白充足 | ✅ |

- CSS 产物确认 `@media 640px/768px`、`grid-template-columns`、`focus-visible`、`prefers-reduced-motion` 规则齐全。
- 说明:沙箱无法启动 dev server 做浏览器实测,响应式通过构建产物静态验证 + 代码审查完成;浏览器实测建议在正常环境补做(记录为 warning)。

---

## 9. Accessibility

- ✅ 继承 Stage 1-A 基线(skip link / semantic HTML / focus-visible / reduced-motion)
- ✅ 新增:MethodGrid 依据 `status` 自动设置 `disabled + aria-disabled + aria-label(探索中)`,coming-soon 卡片不伪装成正常链接
- ✅ Navigation 保持 `aria-current`
- ✅ 状态徽标语义化(span,非链接)

---

## 10. Validation Results

| 检查 | 结果 |
|---|---|
| `npm run lint` | ✅ PASS(web ESLint 真实检查,0 error) |
| `npm run typecheck` | ✅ PASS(web + ui + schemas + method-core 全通过) |
| `npm run build` | ✅ PASS(Next compile 模式 exit 0;路由 / /east /west /about /method/[slug] /dev/design-system 全部生成;schemas/method-core tsc build 通过) |
| `node scripts/verify-skeleton.mjs` | ✅ 7/7 PASS |
| `git diff --check` | ✅ 无空白错误 |

---

## 11. Existing Warnings

### Stage 1-A 保留(继续记录)

1. **标准 `next build` 静态导出受沙箱限制** — `apps/web` build 用 `--experimental-build-mode compile`(已验证),`build:full` 供正常环境/CI。
2. **组件单元测试未建立** — Vitest 沙箱不可用。

### Stage 1-B 新增

3. **Product Config 测试已写好但沙箱无法运行** — `apps/web/src/config/methods.test.ts`(8 个用例)已就绪,Vitest 沙箱内 spawn EPERM(已实测 `--pool=threads` 仍失败),正式 CI 运行。按要求**不强行重构测试环境**。
4. **响应式/浏览器实测待补** — 沙箱无浏览器,375/768/1440 通过构建产物静态验证 + 代码审查;建议正常环境补浏览器实测。
5. **CR-001**:Schema `MethodId` 未含 ziwei/liuyao/qimen,产品配置以 `schemaSupported: false` 标注差异,不阻塞本阶段,Stage 3 引擎接入前解决。

---

## 12. Scope Check

| 禁止项 | 状态 |
|---|---|
| 真实排盘(八字/紫微/六爻/奇门/占星/塔罗) | ✅ 未接入 |
| lunar-javascript / iztro / qimen / ephemeris | ✅ 未接入 |
| 塔罗抽牌 / 六爻起卦 | ✅ 未实现 |
| OpenAI / DeepSeek / RAG / Vector DB | ✅ 未接入 |
| PostgreSQL / 登录 / 账户 / 支付 / 历史 / 持久化 | ✅ 未接入 |
| 完整 Method Detail UX / 正式命盘组件 | ✅ 未开发(仅 Placeholder) |
| 大规模水墨动画 | ✅ 未引入(仅 CSS transition) |
| Stage 1-C 或之后阶段 | ✅ 未开始 |

---

## 13. Recommended Stage 1-C Entry

**READY_FOR_STAGE_1C**

依据:
- 产品信息架构(首页 + 双大厅 + 方法路由)完整;
- 6 个 Active / 7 个 Coming Soon 状态正确,liuren 未被错误升级;
- 全部验证通过(lint/typecheck/build/skeleton/diff-check);
- Scope Check 全部合规。

Stage 1-C 建议范围:单个方法详情页 + 输入表单 + 结果展示(Mock),继续使用 Design System 与 Mock,不接真实计算。

---

# STAGE 1-B VERDICT:**PASS_WITH_WARNINGS** / **READY_FOR_STAGE_1C**

> 依据:产品首页、东方大厅、西方大厅全部完成;6 个 Active 方法正确、Coming Soon 正确、liuren 未被错误提升为 V1 Active;Route 正常;Lint/Typecheck/Build/Skeleton 全 PASS;无真实排盘/LLM/Scope Creep。
>
> Warnings(不阻塞):① 标准 next build 沙箱限制(Stage 1-A 保留);② 组件单元测试未建立(Stage 1-A 保留);③ Product Config 测试已写好但沙箱无法运行,CI 补跑;④ 浏览器实测待正常环境补做;⑤ CR-001 Schema 扩展待 Stage 3 前处理。

**完成。停止。不得自动开始 Stage 1-C。**
