# Stage 8-G 无障碍最终 QA(STAGE8G_ACCESSIBILITY)

> 8-G 最终 QA 汇总;基线为 8-F(Stage8f 无障碍)已验证项 + verify-stage8g/8f 静态断言。

## 1. 已验证(8-F + verify 检查)

- 键盘/焦点:focus-visible ring(focus-visible:ring-[3px] ring-focus)+ 首页 skip-link(sr-only → focus 显示「跳到主要内容」)。
- 表单:label/helper 齐全(8-F);native input/select。
- 标题结构:单一 h1 + 层级(概念页 article > h1 + section h2;方法 hub nav + h1 + section h2)。
- 对比度:ink/paper ≥4.5:1(design tokens)。
- reduced-motion:双保险(8-F)。

## 2. 图表文本替代

- bazi/liuren/meihua/tarot:结果含结构化文本事实(四柱/三传/卦/牌面文本),无纯图像依赖。
- astrology:星盘轮图为 SVG,带 aria-label;另有文字行星落座/宫位/相位列表作为等价文本。

## 3. 证据面板语义

- EvidencePanel 用原生 <details>/<summary>:键盘可达、可折叠、语义内置;summary 带 focus-visible ring;
  展开内容分「盘面事实 / 解释依据 / 引用索引」三块,纯展示不触发 AI/计算。

## 4. 学习页语义

- 概念页用 <article>(含 header/h1/section/footer)。
- 面包屑用 <nav aria-label="面包屑">(首页 / 学习中心 / 方法 / 标题),分隔符 aria-hidden。

## 5. 限制(如实)

- axe 自动扫描:BLOCKED_BY_ENVIRONMENT(无浏览器环境;verify 静态断言 + HTTP 行为覆盖,NOT_RUN 标注)。
- 视觉/屏幕阅读器真机测试未执行;对比度/焦点为代码级静态审计。
