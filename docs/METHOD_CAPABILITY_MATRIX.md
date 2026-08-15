# METHOD CAPABILITY MATRIX(Stage 6-0 V2)

> 更新:2026-08-15(Stage 6-0 V2)。
> 语义:Calculator Ready ≠ 产品 Active;产品开放状态以 apps/web/src/config/methods.ts 为唯一真源(ADR-009/§75)。

| Method    | Calculator | Knowledge | Interpretation | Chat | Domains      | 备注 |
| --------- | ---------- | --------- | -------------- | ---- | ------------ | ---- |
| bazi      | yes        | yes       | yes            | yes  | relationship | 首个完整 Method(Vertical Slice + Domain) |
| astrology | **yes**    | no        | no             | no   | none         | Stage 6-A 完成(确定性 Natal Calculator;Knowledge/Interpretation/Chat 后续阶段) |
| ziwei     | no         | no        | no             | no   | none         | Schema 支持,产品 coming-soon |
| liuyao    | no         | no        | no             | no   | none         | Schema 支持,产品 coming-soon |
| qimen     | no         | no        | no             | no   | none         | Schema 支持,产品 coming-soon |
| tarot     | no         | no        | no             | no   | none         | Schema 支持,产品 coming-soon |
| liuren    | no         | no        | no             | no   | none         | Schema 支持(历史保留) |
| meihua    | no         | no        | no             | no   | none         | Schema 支持(历史保留) |

## Platform 能力归属(第二个 Method 不得重写,ADR-012)

| 能力 | 归属 | 复用 |
| ---- | ---- | ---- |
| LLM Provider | Platform | Full |
| Session Store / TTL / UUID | Platform | Full |
| Conversation Runtime | Platform | Full |
| Citation / allowed refs | Platform | Full |
| Safety / Injection Guard | Platform | Full |
| Skill Loader 框架 | Platform | Full |
| Domain Registry / lifecycle | Platform | Full |
| Domain-aware chat dispatch | Platform | Full |
| Shared Reading UX | Platform | Full |

## Method-specific 能力(每个 Method 独立实现,§66)

| 能力 | bazi | astrology(未来) |
| ---- | ---- | ---- |
| Input Schema | birthDate/birthTime/gender/timezone | 同上(占星) |
| Calculator | 四柱/五行/十神/大运/关系/流年 | Ephemeris/Planets/Houses/Aspects |
| Chart Schema | BaziChartData | AstrologyChartData(未来) |
| Evidence | buildBaziEvidence | 未来 |
| Knowledge Mapping | mapChartToKnowledgeRefs(bazi)| 未来 |
| Core Skill | core-reading | 未来 |
| Planner / Policy | bazi planner | 未来 |
| ChartRef Resolver | resolveChartRef(bazi)| 未来 |
| Unsupported Claims | bazi 列表 | 未来 |
| Chart Renderer | BaziChart | AstrologyWheel(未来) |

## Domain 能力(§61/§67)

| Method | Domain | Features | Knowledge | Planner | Chat |
| ------ | ------ | -------- | --------- | ------- | ---- |
| bazi   | relationship | yes | yes | yes | yes |
| bazi   | study      | no  | no  | no  | no  |
| bazi   | career     | no  | no  | no  | no  |
| astrology | relationship | no | no | no | no |(未来,算法独立) |