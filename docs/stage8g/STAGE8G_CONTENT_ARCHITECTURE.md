# Stage 8-G 学习中心内容架构(STAGE8G_CONTENT_ARCHITECTURE)

> 单一真源:apps/web/src/server/knowledge-index.ts + repo-root knowledge/<method>/entries/**/*.md(ADR-038)。
> 本文只描述「公开教育内容」如何组织与渲染;不涉及生产 Rule DB 与解释 pipeline。

## 1. 信息架构(IA)

- /learn — 学习中心枢纽:5 个方法学习卡 + 术语表卡。
- /learn/<method> — 方法学习中心(5 个):bazi/liuren/meihua/astrology/tarot,按 topic 分组列出条目。
- /learn/<method>/<slug> — 概念页(256 条,数据驱动)。
- /learn/glossary — 术语表(条目标题 + 方法标签 + 60 字 Summary 摘要)。
- LEARN_METHODS(5):bazi 八字 / liuren 大六壬 / meihua 梅花易数 / astrology 西洋占星 / tarot 塔罗。
- 内链路径:首页 → /learn → 方法 hub → 概念页 → 相关概念 + 工具 CTA(/method/<method>)。

## 2. 数据驱动来源(knowledge-index.ts)

- listKnowledgeEntries():遍历 knowledge/<method>/entries 下全部 .md,parseFrontmatter 解析
  frontmatter(id/method/topic/title/status/tags/sources),parseBodySections 解析 body 分节。
- 跳过 status == 'draft' 或 title 为空的条目;单条解析失败不影响索引(try/catch)。
- 产出 LearnEntry:{method, topic, title, status, summary[截 240], cautions[截 4], tags[截 6], slug, fileName}。
- knowledgeBase() 按 cwd 相对路径探测 knowledge/(cwd / .. / ../.. 三级);知识目录不在构建产物内,
  运行环境为 repo checkout(服务端运行时)。
- 全量缓存 cached(首次构建后内存复用)。
- 当前 256 条(243 verified + 13 reviewed,0 draft 进入索引)。

## 3. slug 规则(§29)

toSlug(entriesDir, file):取 file 相对 entriesDir 的相对路径,去掉 .md 后缀,按 '/' 或 '\\' 拆分,
逐段 trim + toLowerCase,过滤空段,用 '-' 连接。

- bazi basics/day-master.md → basics-day-master
- liuren basics/month-general.md → basics-month-general
- astrology entries 为扁平结构(无 topic 子目录) → angle-asc / sign-aries / house-1
- 稳定、小写、人类可读;内容变化不改变 URL(ADR-038/ADR-039)。

## 4. 概念页模板(§21)

/learn/[method]/[entry] 渲染(article 语义):
1. 标题 + status 徽标(verified=已核验·多源核对 / reviewed=已审校·人工复核)+ tags
2. 一句话理解 = item.summary(Summary 段,截 240)
3. 需要注意 = item.cautions(Cautions 段,截 4)
4. 关键概念 = item.tags(截 6)
5. 它在工具中如何出现 = 固定文案(强调与生产规则库口径一致,但非新解释指令)
6. 相关概念 = listRelatedEntries(同方法同 topic 优先,限 4)
7. 工具 CTA = 体验{方法}(/method/<method>)

## 5. 内容 ≠ 工具边界

- /method/<slug> = 工具页(确定性排盘 + AI 解读 + 追问),读 config/methods.ts 的 product 字段。
- /learn/** = 教育内容页,读 knowledge/<method>/entries 的 Summary/Cautions/tags。
- 两者数据源不同、意图不同(工具=计算/解读;学习=概念解释),互不混用(避免 duplicate content)。

## 6. 来源纪律(§11/§124)

- 只展示 reviewed/verified 条目;draft 不展示、不进 sitemap。
- 只渲染 Summary / Cautions / tags;绝不渲染 Rules / Professional。
- 公开教育内容 ≠ 生产 Rule DB:解释 pipeline 继续只消费知识库审核流程;概念页不修改任何排盘规则。
- 无编造:缺条目 → /learn/[method]/[entry] notFound()(404),不生成占位正文。
- /learn 页脚注明:verified=已核验(多源核对),reviewed=已审校(待多源复核)。
