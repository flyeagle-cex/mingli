# Accessibility(Stage 8-F.20)

## 已具备(审计确认)

- 语义:html lang=zh-CN;skip-link 直达 #main;nav/ul/li/a 导航;表单 label 包裹;标题层级 h1→h3;role=status/alert/aria-live 用于加载与错误;details/summary 用于依据面板(原生可键盘)。
- 键盘/focus:Button/Navigation/MethodCard/卡片均有 focus-visible ring(3px focus token);Dialog/Tabs 组件内置 ARIA(生产少用)。
- 动效:prefers-reduced-motion 双重处理(tokens 时长归零 + globals 动画 0.01ms)。
- 对比度:ink(#171717)/paper(#f4f1e8)、mist(#6e706c) 文案对比均 ≥4.5:1(深色文字于浅纸面)。

## 8-F 修复

- 错误文案类名 text-text-danger(非法,无色)→ text-danger + role="alert"(login/register/ReadingList/chat);
- chat 消息列表 aria-live="polite";追问失败 = 独立 role=alert 错误行(保留上下文);
- 加载 GenerationSteps role=status + aria-live + sr-only 说明;
- 建议追问/主题/深度 chips 均为真 button(type=button,disabled 态);
- coming-soon 方法卡 aria-disabled + tabIndex=-1(不可误触);
- admin 分区导航 nav aria-label;开发预览页 noindex。

## 色彩不唯一信号(§103)

错误/警告 = 文本 + 图标(⚠)+ 边框(danger/30),不只靠颜色;状态徽标 = 文本标签(探索中/已核验),不只靠色。

## 诚实边界

自动扫描工具(axe 等)BLOCKED_BY_ENVIRONMENT;已做语义/label/aria 静态断言(verify-stage8f 检查 15)+ 人工检查;屏幕阅读器人工全流程未执行 → NOT_RUN。
