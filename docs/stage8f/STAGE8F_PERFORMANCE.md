# Performance(Stage 8-F.21)

## 现状与动作

- 字体:系统字体栈,零网络下载(无巨大中文字体包)。
- 图片:零位图资产(装饰为纯 CSS/SVG 水墨/星野,aria-hidden);无 8MB hero。
- Server-first:17 个页面中 server 组件占多数;'use client' 仅限交互页(5 方法页/登录/注册/ReadingList/审核详情/Header);8-F 未把页面转 client(账户页反而由 client 转 server SSR)。
- 依赖:8-F 零新增 package.json 改动(verify 检查 18)。
- Bundle:生产构建 Compiled successfully;方法页按路由 tree-shake(5 个方法页各自 chunk)。
- 重复 AI 调用防护(§111):
  - 历史/分享/模式切换/导航 = 只读已持久化数据,不触发 interpret/chat;
  - 历史重开恢复已保存 interpretation(8-F P0 修复,不再被迫重新生成);
  - 建议追问点击只填充输入框,不自动发送;
  - interpret/chat 双按钮 loading 置灰(interpLoading/chatSending),防双击重复计量;
  - verify-stage8f 检查 08e:重复 GET×2 + 历史页后 usage_records 计数不变(实测)。
- CLS:无动态图片/无异步布局注入(字体为系统栈);Hero 装饰 absolute + aria-hidden。
- 遗留(P2,如实):5 个方法页存在近似重复的 form/interpret/chat 逻辑(~300 行/页,维护负担而非性能瓶颈);/dev/design-system 打进生产构建(已 noindex,内容无害)。

## 指标口径

无真实浏览器 → Lighthouse/Web Vitals NOT_RUN;以静态证据(server-first、零图片、零字体下载、无重复请求)作为本阶段性能证据。
