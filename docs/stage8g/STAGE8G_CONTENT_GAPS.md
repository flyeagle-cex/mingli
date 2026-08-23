# Stage 8-G 内容缺口(STAGE8G_CONTENT_GAPS)

> 核对基准:repo-root knowledge/<method>/entries 实测(非任务口径)。§16-§20 为 Stage 8-G 任务计划中
> 「按方法推荐学习主题」清单(5 节 = 5 方法);任务口径 263 条 vs 实测 256 条,差 7(见末尾)。

## 1. 各方法条目覆盖(全部 5 方法均有条目,无空方法)

| 方法 | 条数 | status | topic 分布 |
|---|---|---|---|
| bazi | 75 | reviewed 13 / verified 62 | basics 8, branches 12, calendar 4, dayun 5, relations 9, relationship 7, shishen 10, stems 10, topics 5, wuxing 5 |
| liuren | 24 | verified 24 | basics 10, relations 1, topics 4, transmissions 9 |
| meihua | 25 | verified 25 | concepts 11, rules 1, topics 5, trigrams 8 |
| astrology | 43 | verified 43 | angles 2, aspects 5, houses 12, planets 10, signs 12, synthesis 2 |
| tarot | 89 | verified 89 | major 22, minor 56, positions 4, rules 3, suits 4 |

合计 = 256(243 verified + 13 reviewed);当前无 draft 条目(status 字段只出现 verified/reviewed)。

## 2. §16-§20 推荐主题:已找到 vs 缺失(逐条核验)

§16 bazi(推荐:四柱/天干地支/五行/十神/月令/大运):
- 已找到:four-pillars / stems×10 / branches×12 / wuxing×5 / shishen×10 / jieqi-month / dayun×5。缺失:无。

§17 liuren(推荐:天地盘/月将/占时/四课/三传/课体/贵人/天将/六亲/旬空):
- 已找到:tiandi-pan / month-general(月将)/ zhan-shi / four-lessons / three-transmissions /
  lesson-types / nobleman / heaven-generals / liuqin / xunkong(旬空)。缺失:无。

§18 meihua(推荐:本卦/互卦/变卦/动爻/体用/八卦/起卦):
- 已找到:ben-gua / hu-gua / bian-gua / dong-yao / ti-yong / trigrams×8 / number-mode / time-mode。缺失:无。

§19 astrology(推荐:星盘轮图/ASC/中天/行星/星座/宫位/相位/出生时间重要性):
- 已找到:angle-asc / angle-mc / planets×10 / signs×12 / houses×12 / aspects×5 / synthesis×2。
- 缺失:birth-time-importance(出生时间重要性)—— 无对应条目;
  星盘轮图(star-chart-wheel)无独立总览条目(仅 ASC/MC 两个角度)。

§20 tarot(推荐:大阿卡纳/小阿卡纳/牌阵/牌位/正逆位/花色):
- 已找到:major×22 / minor×56 / positions×4 / orientation(正逆位,rule)/ suits×4。
- 缺失:spreads(牌阵结构)无独立条目 —— 三牌阵由 positions(past/present/future/present-single)覆盖,
  但缺「牌阵」总览概念条目。

结论:liuren 月将/旬空 ✓、tarot 正位/逆位 ✓(orientation)、astrology birth-time-importance ✗。

## 3. 术语表英文名字段缺失

- frontmatter 无 english/en/englishName/pinyin 字段(grep 全 knowledge/ 0 命中)。
- 术语表(/learn/glossary)只能显示:中文 title + 方法中文标签 + summary 摘要;
  无系统化英文名。部分 title 内嵌英文(如「白羊座(Aries)」「日主(日干)」),但不构成结构化英文名字段。
- 影响:术语表无法提供「中文名 / 英文名」对照列(ADR-040 双语仅中文 zh-CN,英文名按缺口记录)。

## 4. CONTENT_REQUIRED 标记(UI 兜底)

- /learn hub:list.length === 0 → 「条目整理中(CONTENT_REQUIRED)」。
- /learn/[method]:entries.length === 0 → 「该体系的结构知识条目整理中(CONTENT_REQUIRED)」。
- /learn/glossary:list.length === 0 → 「该体系术语条目整理中(CONTENT_REQUIRED)」。
- 现状:5 方法均有条目,标记永不触发;为缺失时的显式占位纪律(不假装有内容)。

## 5. 结构不一致与数量差异(如实)

- astrology entries 为扁平结构(直接 entries/*.md,无 topic 子目录);bazi/liuren/meihua/tarot 用
  topic 子目录。slug 因此不同:astrology 为 angle-asc,其余为 basics-day-master 式。topic 一律取自 frontmatter。
- 数量:实测 256;docs/stage8g/STAGE8G_COMPLETION_REPORT.md 写「existing:263」,STAGE8G_AUDIT.md
  写「实测 256(任务口径 263,差 7)」。7 条差异需以本表 §2 缺失主题为准逐条补录后再核对。
