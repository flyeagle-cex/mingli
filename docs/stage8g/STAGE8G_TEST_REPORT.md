# Stage 8-G Test Report

## verify-stage8g.mjs(21 项)

PASS 21 / FAIL 0 / CONTENT_REQUIRED 1 / NOT_RUN 2(exit 0)。

| # | 检查 | 结果 |
|---|---|---|
| 01 | 公开路由全部 200(18 路由,含 5 学习中心/术语表/隐私/条款) | PASS |
| 02 | 公开页 SEO metadata(title/description/绝对 canonical) | PASS |
| 03/03b | 私有页全部 noindex;分享页(含 404)X-Robots-Tag noindex | PASS |
| 04 | robots.txt:公开允许 + 私密 disallow + sitemap 引用 | PASS |
| 05 | sitemap:含学习/概念/方法页;不含 account/admin/api/share/pricing | PASS |
| 06/06b | 5 学习中心 + 256 条概念页抽样 200;术语表正常 | PASS |
| 07/07b/07c | WebSite JSON-LD;首页 OG title/description/type;方法页 OG | PASS |
| 08 | 内容安全:无「最准算命/免费算命/天机/改命」类文案(全仓扫描) | PASS |
| 09/09b | 支付冻结:结账 PAYMENT_DISABLED;支付运营端点 403 | PASS |
| 10 | analytics track:已知事件 200、未知 400(fail closed) | PASS |
| 11 | 漏斗 E2E:排盘/真实解读/真实追问 + 重复 GET/历史打开 0 新增计量(usage=2) | PASS |
| 11b | 漏斗事件全部落库(landing/method/form/reading/interpretation/chat 六事件实测) | PASS |
| 12 | XSS 探测:分享页 HTML 转义用户输入(无 script/onerror) | PASS |
| 13 | 死链:21 个内部链接全部 200 | PASS |
| 14 | X-Robots-Tag:公开 index、私有 noindex(头层双保险) | PASS |
| 15 | Stage 8-F 回归(verify-stage8f 嵌套) | PASS 34/0 |
| — | 移动视觉/跨浏览器/CWV/axe | NOT_RUN(无浏览器,如实;静态审计覆盖) |
| — | 个别体系条目缺失 + 法务审核 | CONTENT_REQUIRED(UI 显式标注) |

## E2E Flow(§108-§112)

- Flow A(搜索→首页→东方→八字→学习→表单→生成→摘要→为什么→追问→收藏→历史):verify-stage8f 08 全链 + 8-G 11 漏斗实测 ✓
- Flow B(概念搜索→「三传」→六壬学习页→相关概念→方法页→起课):8-G 06 概念页/死链检查 ✓(256 概念页抽样 200)
- Flow C(首页→西方→占星→结果→分享):8-F 10a/10b 回归 ✓(分享 noindex + 隐私)
- Flow D(移动→塔罗→解读→追问→反馈):8-F 11/13 回归 ✓
- Flow E(登录→账户→历史→重开):8-F 12 + 8-G 11(0 新计量)✓

## 门禁

lint 0 / typecheck 0 / build PASS(14-15s)/ diff-check PASS / secret scan 0(最终轮);全量回归见 COMPLETION_REPORT。
