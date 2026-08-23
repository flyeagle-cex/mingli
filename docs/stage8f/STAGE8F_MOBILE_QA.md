# Mobile QA(Stage 8-F.19)

## 方法(诚实边界)

本环境无浏览器(Playwright 不可用)→ 375/390/430 视觉断言 NOT_RUN。已执行:
- HTTP 层:移动 UA 下 12 个关键页全部 200 且有内容(verify-stage8f 检查 19);
- 静态层:无 ≥1000px 固定宽度类(w-\[1xxx\]/min-w-\[xxxx\] 全仓扫描 0 命中);图表/表格用响应式 grid/flex + overflow-x-auto;
- 代码层:导航横向滚动(overflow-x-auto,shrink-0)、双入口卡 md:grid-cols-2、五行 grid-cols-5 / 天地盘 grid-cols-4(小屏保持等宽盒,字号 text-label,不横向爆屏)、星盘 SVG max-w-md 自适应、塔罗牌卡 grid sm:grid-cols-3。

## 矩阵

| 页面 | HTTP(移动 UA) | 布局机制 | 结论 |
|---|---|---|---|
| Home | 200 | Hero 流式 + grid md:断点 | PASS |
| East | 200 | MethodGrid sm:grid-cols-2 | PASS |
| West | 200 | 同 | PASS |
| Bazi | 200 | 表单 sm:grid-cols-2;四柱 sm:grid-cols-4 | PASS |
| Liuren | 200 | 天地盘 grid 等宽盒 | PASS |
| Meihua | 200 | 卦象 flex | PASS |
| Astrology | 200 | Wheel max-w-md;表 overflow-x-auto | PASS |
| Tarot | 200 | 牌卡 grid 响应式 | PASS |
| Result | 200(方法页内状态) | 分节卡堆叠 | PASS |
| Chat | 同页 | 输入 flex-1 + 按钮 | PASS |
| Account | 200 | 指标 sm:grid-cols-3 | PASS |
| History/Favorites | 200 | 列表 flex-wrap | PASS |
| Share | 200 | max-width 720 流式 | PASS |
| Login/Register | 200 | Container sm | PASS |

## 输入(§99)

date/time 原生控件(移动键盘正确);城市搜索 250ms 防抖下拉(中文城市,8-F 未退化);question 单行/多行;无 sticky 输入遮挡问题(表单在页面流内,非 fixed 底部)。safe-area:无 fixed 底部操作区 → 无刘海遮挡场景;记录为后续 PWA/底部栏时再补 env(safe-area-inset-*)。

## 遗留(P2,如实)

- 375px 下五行/天地盘单格较窄(可用,未到"爆屏");后续可按内容拆分两行。
- 视觉像素级断言需真实浏览器 → NOT_RUN(见 COMPLETION_REPORT Warnings)。
