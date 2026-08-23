# Stage 8-G 性能(STAGE8G_PERFORMANCE)

> 服务器优先内容架构 + 静态审计证据;CWV 工具链 NOT_RUN(无浏览器)。

## 1. 服务端优先内容页

- /learn、/learn/[method]、/learn/[method]/[entry]、/learn/glossary 均为 server component;
  runtime='nodejs' + dynamic='force-dynamic'(仓库内容实时读取,未静态化)。
- 概念页 generateStaticParams 已枚举(未来可预渲染);当前 force-dynamic 说明见 COMPLETION_REPORT Known Issues。

## 2. JSON-LD / 元数据

- WebSite JSON-LD 内联于根 layout(<script type="application/ld+json">),静态字符串 JSON.stringify,极小。
- 无 og:image / 位图资源(public/ 仅 icon.svg),零图片请求。

## 3. 字体/图像

- 系统字体栈(tokens.css --font-sans/--font-serif),零网络依赖、零字体文件加载。
- 全站零位图;astrology 星盘为内联 SVG。

## 4. 客户端组件清单

- EvidencePanel('use client';仅展开时 fetch evidence_opened,keepalive + catch 非阻塞)。
- 各方法 ReadingPage 的交互子组件(表单/追问/模式切换,8-F 起)。
- login/register('use client')。核心内容页(learn/method 外壳)为服务端渲染。

## 5. 漏斗事件非阻塞

- trackEvent fire-and-forget(appendLine().catch),evidence_opened keepalive fetch;不影响渲染/交互主链路。

## 6. 无重复 AI 调用

- verify-stage8g 11:重复 GET /api/readings/[id] 与 /account/history 打开 → usage_records 0 新增(usage=2 前后不变)。
- 追问为建议模板填充,不自动触发;模式切换显式;无意外 interpret/chat 调用。

## 7. CWV 工具链

- Lighthouse/Core Web Vitals:NOT_RUN(无浏览器/Lighthouse);以生产 build PASS(14-15s)+ 静态审计记录代替。
- bundle:生产构建 PASS;serverExternalPackages(pg/redis)不打包进 server bundle。
