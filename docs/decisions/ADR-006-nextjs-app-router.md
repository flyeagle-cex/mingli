# ADR-006:Next.js App Router 选型与前端工程基础

- 状态:已接受(2026-08-14)
- 关联:PROJECT_SPEC.md §7、ARCHITECTURE.md §3.1

## 背景

Stage 1-A 需要在 `apps/web` 建立正式 Web 前端。技术栈在 Stage 0 已冻结为 Next.js + TypeScript,但未冻结具体 Router 形态。

## 决策

1. **Next.js(App Router)+ TypeScript** 作为 `apps/web` 基础。
   - 理由:App Router 为 Next.js 15 默认与推荐形态;支持 Server Components 与 Client Components 边界,契合"确定性排盘在服务端、交互在客户端"的架构;内置 `loading.tsx` / `error.tsx` / `not-found.tsx` 约定,天然覆盖本阶段要求的三个特殊路由。
2. **Tailwind CSS + 自建组件层**,组件统一放 `packages/ui`(不绑定具体命理方法)。
3. **Design Tokens 单一真源**位于 `packages/ui/src/tokens/tokens.css`(CSS 变量),Tailwind 通过 `var()` 映射消费;东方/西方为同一品牌系统的 theme variant(`.theme-eastern` / `.theme-western`)。
4. **字体使用系统字体栈**(PingFang SC / 微软雅黑 / Noto Sans CJK SC 等),零网络依赖、零授权风险;不引入 Web 字体文件入库。
5. **Mock 数据遵循冻结 Schema**(FortuneChart / Reading / ChatMessage),显式标记 `MOCK_ONLY / NOT_REAL_CALCULATION`,不发明第二套 UI-only Schema。

## 沙箱兼容说明(生产部署可移除)

当前 DSH 沙箱禁止通过命名管道 spawn 子进程,导致:

- `next build` 的静态导出(generate)阶段 spawn export worker 失败;
- 启用 `experimental.workerThreads` 后,自定义 webpack 函数无法被 worker 克隆(DataCloneError)。

因此:

- `apps/web` 的 `build` script 采用 `next build --experimental-build-mode compile`(完整执行编译、页面数据收集、路由生成,exit 0);
- `build:full` 保留标准 `next build` 供正常环境/CI 使用;
- `next.config.ts` 设置 `webpackBuildWorker: false` 与独立 `webpack.config.ts`(可序列化)。

## 后果

- 后续所有页面/组件遵循同一设计 Token 与组件 API。
- 新增组件必须先入 `packages/ui`,业务包不得复制组件。
- 标准 `next build` 需在非沙箱环境验证(Stage 1 验收清单已记录)。
