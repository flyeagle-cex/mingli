# Information Architecture(Stage 8-F.3/8-F.18)

## 全局导航(§20/§21)

Header:Logo(命 单字徽标 + fate-platform)→ 首页 / 东方 / 西方 / 文化(/learn,8-F 新增)/ 关于 + 账户入口。
- 移动端:品牌 + 横向滚动导航(overflow-x-auto,shrink-0 项),无抽屉状态负担;skip-link 直达 #main。
- 不塞十几个菜单;探索入口只有东/西两个主门。

## 首页(§22-§27)

Hero(东方观命 · 西方观星 + 一句话价值主张 + 探索东方/探索西方双 CTA)→ 东方/西方双入口卡(视觉等重)→ N 种探索方式(动态计数,MethodGrid 卡含 需要/结果包含/适合)→ 平台工作方式 5 步(确定性排盘/知识依据/AI 解释=信任说明)→ 文化学习入口 3 卡(术语结构/学习阅读模式/平台原则)→ 克制免责声明。

## 方法大厅(§28-§32)

/east:八字/大六壬/梅花易数(production)+ 紫微/六爻/奇门/小六壬/太乙/七政(coming-soon,aria-disabled 不可误触);
/west:西洋占星/塔罗 + 雷诺曼/数字命理(coming-soon)。
卡片 = 是什么(tagline)+ 适合 + 需要什么(inputLabel)+ 结果包含(resultContains)+ 状态徽标 —— 5-15 秒可判断。

## 方法详情(§33/§34)

/method/[slug] 统一骨架:身份行(东/西)→ 标题 → 说明 → 输入表单(差异保留:bazi/astrology=出生,bazi 无地点、astrology 经纬度高级;liuren=时间+中文城市;meihua=数字/时间起卦;tarot=牌阵+正逆位)→ 结果(见 RESULT_EXPERIENCE.md)→ 追问。
未知 slug:dynamicParams=false + generateStaticParams 显式枚举 → 真 404(8-F P0 修复)。

## 账户(§84-§88)

/account = 我的探索空间(SSR):体验额度(免费额度优先,不突出钱包)+ 最近探索 5 条 + 收藏计数 + 账户操作(历史/使用情况/声明)。
支付冻结:普通用户导航无 /pricing、无 /account/billing(页面保留,direct URL 显示「购买功能暂未开放」);admin 支付运营面板照常。

## Admin(§93-§96)

/admin 单页 + 分区快速导航(支付概览/支付运营/商业概览/最近解读/反馈/错误)+ 支付人工审核队列独立页(/admin/payments/review)。支付状态区明确 TEST MODE / 冻结标注,防误操作。

## 文化学习(/learn,§89-§92)

数据驱动索引:服务端扫描 knowledge/<method>/entries(parseFrontmatter),只展示 status != draft 的已审校条目,verified/reviewed 徽标分组展示;无条目的方法明确 CONTENT_REQUIRED;不生成任何新命理内容。
