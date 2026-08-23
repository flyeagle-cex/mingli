# Stage 8-F Test Report

## verify-stage8f.mjs(34 项)

PASS 34 / FAIL 0 / BLOCKED_BY_ENVIRONMENT 1 / CONTENT_REQUIRED 1 / NOT_RUN 2。

| # | 检查 | 结果 |
|---|---|---|
| 01 | 关键路由全部 200(12 路由) | PASS |
| 02 | 首页:价值主张/双入口/信任说明/文化入口/无支付干扰 | PASS |
| 03a | /pricing 冻结说明 + 无购买按钮 | PASS |
| 03b | 结账 API PAYMENT_DISABLED(支付基础设施保留) | PASS |
| 03c | 普通用户访问支付运营端点 403(授权不变) | PASS |
| 04 | 全局导航 + skip-link + zh-CN | PASS |
| 05a/b | 东/西大厅 + coming-soon aria-disabled | PASS |
| 06 | 方法卡片:需要/结果包含(信息密度) | PASS |
| 07 | /learn 知识条目索引(已核验徽标,零编造) | PASS |
| 08a-f | Flow A 八字:表单/排盘/真实解读/真实追问/无重复 AI/证据面板数据 | PASS(真实 DeepSeek interpret+chat 各 1 次,usage=2 计量精确) |
| 09/09b | 大六壬起课 + 中文城市输入保留 | PASS |
| 10a/b | 占星星盘 + 分享页 200/不含分享者邮箱 | PASS |
| 11 | 塔罗抽牌 | PASS |
| 12a-c | 历史/账户中心(探索空间+冻结说明)/收藏 | PASS |
| 13 | 解读反馈 API | PASS |
| 14/14b | 无 ≥1000px 固定宽度 + reduced-motion | PASS |
| 15/15b | 5 方法页:GenerationSteps/aria-live/role=alert/建议追问/证据面板;表单 label | PASS |
| 16a/b | 404 友好页;AI 失败兜底(结构化 404 + 盘面保留文案) | PASS |
| 17 | 品牌禁用词 0 命中(命中注定/天机/Unlock/… ) | PASS |
| 18 | package.json 零改动 | PASS |
| 19 | 移动 UA 12 关键页 200 | PASS |
| — | 视觉回归/跨浏览器/axe 扫描 | NOT_RUN / BLOCKED_BY_ENVIRONMENT(无浏览器环境,如实) |
| — | 个别方法知识条目缺失 | CONTENT_REQUIRED(/learn 显式标注) |

## E2E Flow(§126-§132)

- Flow A 首页→东方→八字→表单→生成→结果→依据→追问 ✓(真实排盘 + 真实解读 + 真实追问)
- Flow B 首页→东方→大六壬→生成 ✓(起课 + 城市输入保留)
- Flow C 首页→西方→占星→结果→分享→公开分享页 ✓(隐私断言)
- Flow D 首页→西方→塔罗→抽牌 ✓
- Flow E 注册→账户→历史→收藏→打开 ✓(历史重开恢复已保存解读 = P0 修复)
- 支付冻结流:普通用户无购买入口、结账 PAYMENT_DISABLED、admin 运营不受影响 ✓
- Admin 流:授权回归(403 基线保持)✓

## 回归(§133-§139)

全量回归见 COMPLETION_REPORT:50 脚本 + verify-stage8f,FAILED_COUNT 0。

## 静态门禁

lint 0 / typecheck 0 / build PASS / diff-check PASS / secret scan 0(最终轮)。
