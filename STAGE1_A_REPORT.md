# STAGE 1-A REPORT — Frontend Foundation & Design System

> 日期:2026-08-14
> 分支:`stage1-ui-prototype`(基于 `stage0-pass` tag)
> 状态:待评审

---

## 1. Summary

Stage 1-A 建立了 fate-platform 的前端地基:一个可独立运行的 Next.js(App Router)+ TypeScript + Tailwind 的 `apps/web` workspace、统一设计 Token 体系、首批 16 个基础组件、Application Shell、响应式/无障碍/克制动画基础,以及遵循 Stage 0 冻结 Schema 的 Mock Infrastructure。

**本阶段未开发任何真实命理能力**——无真实排盘、无 LLM、无 RAG、无后端、无 Stage 1-B/C 范围。

---

## 2. Modified Files

### 新增

```text
apps/web/
├── package.json            # workspace 定义(next/react/tailwind/eslint 等)
├── tsconfig.json           # strict + paths(@/ 与 @fate-platform/*)
├── next.config.ts          # App Router + 沙箱兼容配置
├── webpack.config.ts       # extensionAlias(.js → .ts)独立模块
├── tailwind.config.ts      # 映射 Design Tokens
├── postcss.config.mjs
├── eslint.config.mjs       # FlatCompat + next/core-web-vitals + next/typescript
├── next-env.d.ts
└── src/
    ├── app/
    │   ├── layout.tsx      # RootLayout(Header/Main/Footer + skip link)
    │   ├── page.tsx        # Design System Preview 首页
    │   ├── globals.css     # 引入 tokens.css + tailwind
    │   ├── not-found.tsx   # 404
    │   ├── loading.tsx     # 路由加载态
    │   ├── error.tsx       # 错误边界(Client)
    │   ├── east/page.tsx   # 占位(Stage 1-B)
    │   ├── west/page.tsx   # 占位(Stage 1-B)
    │   └── about/page.tsx  # 平台说明/使用声明
    ├── components/shell/
    │   ├── Header.tsx      # 站点头部(Client)
    │   └── Footer.tsx
    └── mocks/
        ├── liuren-mock-chart.ts        # MOCK_ONLY
        ├── liuren-mock-reading.ts      # MOCK_ONLY
        └── liuren-mock-conversation.ts # MOCK_ONLY

packages/ui/
├── package.json            # @fate-platform/ui,exports ./tokens.css
├── tsconfig.json
└── src/
    ├── index.ts            # 全部导出
    ├── lib/cn.ts           # className 合并(零依赖)
    ├── tokens/
    │   ├── tokens.css      # 设计 Token 单一真源(CSS 变量)
    │   └── tokens.ts       # TS 类型与常量
    └── components/         # 16 个组件(见 §7)

docs/
├── decisions/ADR-006-nextjs-app-router.md
└── change-requests/README.md

PROJECT_STATE.md            # 更新
```

### 修改

- `package-lock.json`(依赖锁文件)

---

## 3. Installed Dependencies

### apps/web

| Dependency | Purpose | Why needed |
|---|---|---|
| `next@15.5` | App Router 框架 | Stage 0 冻结技术栈 |
| `react@19` / `react-dom@19` | UI 运行时 | Next.js 15 依赖 |
| `tailwindcss@3.4` | 原子样式 | Stage 0 冻结;映射 Design Tokens |
| `postcss` / `autoprefixer` | Tailwind 构建链 | Tailwind 必需 |
| `eslint@9` / `eslint-config-next@15` | Lint(flat config) | 修复 Stage 0 lint no-op 遗留 |
| `@eslint/eslintrc` | FlatCompat 转换 | ESLint 9 下加载 next 规则集 |
| `typescript@5` / `@types/*` | 类型检查 | 必须 |
| `@fate-platform/ui` / `@fate-platform/schemas` | workspace 内部包 | 复用冻结 Schema 与 UI 层 |

### packages/ui

| Dependency | Purpose | Why needed |
|---|---|---|
| `react@19`(peer) | 组件运行时 | 组件层基础 |
| `@types/react` / `@types/react-dom` | 类型 | 必须 |

**未引入**:Radix/Headless UI(手写键盘交互)、Framer Motion(克制动画用 CSS + reduced-motion 完成)、任何大型 UI 框架——遵循"不为简单组件引入大型框架"。

---

## 4. Frontend Architecture

```text
apps/web(App Router)
├── Server Components(默认):page / layout / not-found / loading / east / west / about
├── Client Components('use client'):Header / error / Tabs / Dialog(交互组件)
├── Shell:Header + Main + Footer(统一布局)
├── Design System:@fate-platform/ui(共享组件层)
└── Mocks:src/mocks/(遵循冻结 Schema,显式 MOCK_ONLY)

packages/ui(共享 UI 层,不绑定命理方法)
└── tokens(tokens.css / tokens.ts)+ lib/cn + components/
```

- 组件通过 `transpilePackages` + tsconfig `paths` 直接从 workspace 源码编译。
- webpack `extensionAlias` 使 NodeNext 风格(`.js` 后缀)的 schemas 源码可被 webpack 解析。
- 选择 App Router 的原因与细节见 `ADR-006`。

---

## 5. Design Tokens

单一真源:`packages/ui/src/tokens/tokens.css`(CSS 变量),Tailwind `theme.extend` 通过 `var()` 映射。

| Token 类 | 内容 |
|---|---|
| colors | paper/ink/mist/seal/jade/midnight/star-silver/muted-gold + 语义色(surface/border/text/focus/danger/success) |
| typography | font-sans/serif/display/mono;display→label 9 级字号 |
| spacing | 0.5–32 的 15 级间距 |
| radius | sm/md/lg/xl/2xl |
| shadow | sm/md/lg/focus-ring |
| motion | fast(150ms)/base(260ms)/slow(700ms)+ ease-ink/ease-star |
| z-index | base/sticky/dropdown/overlay/modal/toast |
| breakpoints | sm 640 / md 768 / lg 1024 / xl 1280 / 2xl 1536 |

**Theme Variant**:`.theme-eastern`(默认,宣纸/墨/朱砂)与 `.theme-western`(墨色过渡星空:夜蓝/星光灰/哑金)——同一 Brand System,仅细微差异,不是两个网站。

---

## 6. Typography

- **Display / Heading / Body / Caption / Label** 五类 × 字号、行高、字距由 tokens 定义,通过 Tailwind `text-display` / `text-heading` / `text-body` / `text-caption` / `text-label` 消费。
- **字体 fallback**:系统字体栈(PingFang SC → 微软雅黑 → Noto Sans CJK SC → 通用 sans/serif),零网络依赖、零授权风险。
- 中文显示优秀的系统字体优先;未将任何字体文件入库(避免不明授权资产)。

---

## 7. UI Components(`packages/ui`)

| 组件 | 关键能力 | 键盘/无障碍 |
|---|---|---|
| Button | variant(primary/secondary/ghost/danger)+ size;href 自动变 `<a>` | 原生语义 + focus-visible ring |
| Card | interactive 轻微浮起 | focus-within ring |
| Container | size 档位、响应式 padding | — |
| Section | 语义 section、间距档 | — |
| Badge | 5 种 tone | span 纯展示 |
| Input | label/error/hint | htmlFor + aria-describedby + aria-invalid |
| Select | 原生 select + placeholder | 原生键盘 |
| Textarea | label/error/hint | 同上 |
| Tabs | ARIA tabs pattern | 方向键/Home/End/roving tabindex |
| Dialog | 模态 | ESC 关闭、焦点移入/归还、aria-modal |
| Navigation | nav>ul>li>a | aria-current、disabled |
| Footer | 品牌 + 链接栏 + legal | 语义 footer/nav |
| MethodCard | 方法入口卡(不绑定具体方法) | aria-disabled |
| LoadingState | 水墨加载 | role=status + aria-live |
| EmptyState | 空状态 | — |
| ErrorState | 错误状态 | role=alert |

全部支持 `className` 扩展,API 风格统一(forward props + variant/size 枚举)。

---

## 8. Responsive Strategy

- 移动优先:`Container` 响应式 padding,栅格用 `sm:`/`lg:` 断点。
- 测试视口:375px / 768px / 1440px。
- 防溢出:Navigation 允许横向滚动(`overflow-x-auto` + `shrink-0`)、文本 `whitespace-nowrap` 仅用于 tabs、按钮最小高度 h-8/h-10/h-12 防止过小。
- 无 Hover-only 交互:所有可交互元素在移动端保留可点按目标(≥40px)与 focus-visible 态。

---

## 9. Accessibility

- semantic HTML(section/nav/footer/main/button/label)
- keyboard navigation(全部交互组件键盘可用)
- visible focus(`focus-visible:ring` 全局)
- aria-label(导航/logo 等)、aria-current(active nav)、aria-live(loading)
- color contrast(墨黑/宣纸高对比;朱砂仅作点缀与警示)
- `prefers-reduced-motion`(globals.css 全局降级 + tokens motion 置 0)
- 跳过链接(skip to main content)

---

## 10. Mock Infrastructure

`apps/web/src/mocks/`,全部**遵循 Stage 0 冻结 Schema**(未发明第二套 UI-only Schema,typecheck 证明类型完全匹配):

| 文件 | 遵循 Schema | 标记 |
|---|---|---|
| `liuren-mock-chart.ts` | `FortuneChart<T>`(method='liuren') | `MOCK_ONLY = true`、`NOT_REAL_CALCULATION = true`、warnings 显式声明 |
| `liuren-mock-reading.ts` | `Reading<T>` + `Interpretation` | 同上 + confidence 全 0 |
| `liuren-mock-conversation.ts` | `ChatMessage[]` + `ChatRequest` | 同上 + `MOCK_CHAT_NOTE` |

盘面值全部为 `(MOCK)` 占位,`evidence` 标注"无真实规则依据",`calculationConfidence: 0`——**不声称是真实大六壬排盘结果**。

---

## 11. Routes

| 路由 | 类型 | 状态 |
|---|---|---|
| `/` | 首页 = Design System Preview / Brand Foundation | ✅ 实现 |
| `/not-found` | 404 约定路由 | ✅ 实现 |
| `/loading` | 路由加载态约定 | ✅ 实现 |
| `/error` | 错误边界约定 | ✅ 实现 |
| `/east` | 东方方法大厅 | ⏳ 占位(Stage 1-B) |
| `/west` | 西方方法大厅 | ⏳ 占位(Stage 1-B) |
| `/about` | 平台说明/使用声明 | ✅ 基础版 |

---

## 12. Validation Commands

```bash
npm run lint                       # 根级(web 真实检查)
npm run typecheck                  # 根级(web + ui + schemas + method-core)
npm run build                      # 根级(web compile 模式 + schemas/method-core tsc)
node scripts/verify-skeleton.mjs   # Stage 0 骨架回归
git status / git diff --check / git diff --stat
```

---

## 13. Validation Results

| 检查 | 结果 |
|---|---|
| Lint | ✅ PASS(web ESLint 真实检查,0 error 0 warning) |
| TypeScript | ✅ PASS(全部 4 个 workspace exit=0) |
| Next.js build | ✅ PASS(compile 模式,exit 0;路由 / _not-found /about /east /west 全部生成) |
| Stage 0 skeleton 回归 | ✅ 7/7 PASS |
| Mock 满足冻结 Schema | ✅ typecheck 证明类型完全匹配 |
| 无真实 Calculator / LLM / RAG / 后端 | ✅ 确认(见 Scope Check) |
| 无 Stage 1-B/C Scope creep | ✅ 确认 |

### 沙箱说明

标准 `next build`(含静态导出 generate 阶段)在 DSH 沙箱内无法完成:无 workerThreads 时 spawn EPERM,有 workerThreads 时自定义 webpack 函数 DataCloneError。`apps/web` 的 `build` script 采用 `next build --experimental-build-mode compile`(完整编译+页面数据收集+路由生成,已验证),`build:full` 保留标准 build 供正常环境/CI。详见 `ADR-006`。

---

## 14. Scope Check(禁止事项核对)

| 禁止项 | 状态 |
|---|---|
| 真实八字/大六壬/梅花/占星/塔罗计算 | ✅ 未实现(仅 MOCK) |
| Harness Skill 接入 / Calculator Tool / RAG / Vector DB | ✅ 未接入 |
| LLM / DeepSeek API / PostgreSQL / 登录 / 账户 / 支付 | ✅ 未接入 |
| 正式 Backend API | ✅ 未建立(无 Route Handler) |
| Stage 1-B 方法大厅 / Stage 1-C 大六壬完整页面 | ✅ 未开始(east/west 为占位页) |
| 修改 Golden Case Ground Truth | ✅ 未触碰 |
| blueprint Calculator 升格 SELECTED | ✅ 未发生(registry 未改) |

---

## 15. Known Warnings

> 以下 warning **本阶段不解决**,保留作为已知项进入 Stage 1-B(见 VERDICT)。

1. **标准 `next build` 静态导出阶段受沙箱限制** —— `apps/web` build script 使用 `--experimental-build-mode compile`(已验证 exit 0);`build:full`(标准 next build)留待正常环境/CI 补验。详见 ADR-006。
2. **组件单元测试未建立** —— Vitest 在沙箱内不可用(spawn EPERM);组件质量门暂以 typecheck + build + lint 覆盖,单元测试随 Vitest 环境恢复或 CI 补齐。
3. **系统字体栈**为 Stage 1-A 方案;如后续引入 Web 字体,必须确认 OFL 等公开授权。
4. `packages/ui` 的 Dialog 为自研最小实现(非 Radix),已覆盖 ESC/焦点管理;复杂场景(焦点陷阱强化)留待后续增强。
5. registry 中部分字段仍为"估/待核实"(Stage 0 遗留,不属本阶段范围)。

---

## 16. Change Requests

**无 Schema Change Request。** Stage 0 冻结的 `FortuneChart<T>` / `Reading<T>` / `ChatMessage` 完全满足 Mock 需求,未发现阻塞 UI 的 Schema 问题。`docs/change-requests/` 已建立,后续如有请求按模板登记。

---

## 17. Recommended Stage 1-B Entry Conditions

1. ✅ Stage 1-A 验证通过(lint/typecheck/build/skeleton 全 PASS)。
2. ✅ 提交 Stage 1-A 到 `stage1-ui-prototype` 分支,并固定 `stage1a-pass` checkpoint。
3. ⚠️ 保留 warning(不阻塞 Stage 1-B,见 §15):① 标准 `next build` 静态导出阶段的沙箱限制(`build:full` 留待正常环境/CI 验证);② 组件单元测试待 Vitest 环境恢复或 CI 补齐。
4. ⏳ Stage 1-B 范围:方法大厅(东方/西方)+ 产品首页,继续使用 Design System 与 Mock 数据,不接真实计算。

---

# STAGE 1-A VERDICT:**PASS_WITH_WARNINGS** / **READY_FOR_STAGE_1B**

> 依据:lint / typecheck / build(compile 模式)/ verify-skeleton 全部 PASS;Scope Check 全部合规;无 Schema 阻塞;lint 真实生效(修复 Stage 0 遗留 no-op);Mock 严格遵循冻结 Schema。
>
> 保留 warning(本阶段不解决,作为已知项进入 Stage 1-B):
> 1. 标准 `next build`(含静态导出 generate 阶段)受 DSH 沙箱 spawn 限制,`apps/web` build script 使用 `--experimental-build-mode compile`(已验证 exit 0),`build:full` 供正常环境/CI 补验 —— 详见 ADR-006。
> 2. 组件单元测试未建立(Vitest 在沙箱内不可用),组件质量门暂以 typecheck + build + lint 覆盖,单元测试随 Vitest 环境恢复或 CI 补齐。
>
> 以上 warning 不影响 Stage 1-B 启动条件。**Stage 1-A 完成,不得自动开始 Stage 1-B。**
