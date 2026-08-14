# METHOD_REGISTRY — 方法注册表(Stage 0 冻结版)

> 版本:v0.1.0 · 2026-08-14(Schema Review Gate 修订)
> 状态:产品开放状态以 `apps/web/src/config/methods.ts` 为准(ADR-007,2026-08-14);下表 MVP/Stage 8 标记为 Stage 0 历史口径,冲突处以后者为准
> 关联:PROJECT_SPEC.md §2、METHOD_ADAPTER_SPEC.md §4、ADR-007、ADR-009
>
> ⚠️ **Schema Review Gate(2026-08-14)**:核心 Schema `MethodId` 已扩展至 8 个成员,覆盖全部 V1 Active(bazi/ziwei/liuyao/qimen/astrology/tarot)并保留 liuren/meihua(CR-001 APPROVED,见 ADR-009)。下表中 `ziwei`/`qimen`/`liuyao` 现均为 Schema 可表达方法;V1 引擎接入顺序仍以 ADR-007 为准(bazi 首个 Calculator)。

---

## 1. 方法总览

| Method ID | 名称 | 体系 | 输入类型 | 状态 |
|---|---|---|---|---|
| `bazi` | 四柱八字 | 东方 | 出生信息型 | ✅ MVP |
| `liuren` | 大六壬 | 东方 | 问题驱动型(时间) | ✅ MVP |
| `meihua` | 梅花易数 | 东方 | 问题驱动型(时间/数字) | ✅ MVP |
| `astrology` | 西洋占星 | 西方 | 出生信息型 | ✅ MVP |
| `tarot` | 塔罗 | 西方 | 问题驱动型 | ✅ MVP |
| `ziwei` | 紫微斗数 | 东方 | 出生信息型 | 🔜 Stage 8 |
| `qimen` | 奇门遁甲 | 东方 | 问题驱动型 | 🔜 Stage 8 |
| `liuyao` | 六爻 | 东方 | 问题驱动型 | 🔜 Stage 8 |
| `numerology` | 数字命理 | 西方 | 出生信息型 | 🔜 Stage 8 |
| `synastry` | 合盘 | 西方 | 双人生日 | 🔜 Stage 8 |
| `transit` | 行运 | 西方 | 生日+时间 | 🔜 Stage 8 |

---

## 2. 每方法定义模板

### 2.1 bazi · 四柱八字

- **一句话**:从出生年月日时形成四柱,观察五行、十神及人生阶段变化。
- **适合**:自我认识 / 学习方式 / 职业方向 / 人际关系 / 阶段趋势。
- **输入**:`date` `time` `timezone` `location?` `calendar` `gender?` `useTrueSolarTime?` `question?`
- **核心排盘要素**:四柱干支、五行分布、十神、强弱、用神(后续)、大运时间轴、流年。
- **候选引擎**:lunar-javascript(见 REPOSITORY_REGISTRY.csv)。
- **Skill**:`skills/eastern/bazi/`。
- **Golden Cases**:`tests/golden/bazi/`(≥50 例,与万年历对拍)。

### 2.2 liuren · 大六壬

- **一句话**:古代三式之一,通过天地盘、四课、三传分析时间性问题的结构与趋势。
- **适合**:时间性问题 / 事件结构 / 状态关系 / 选择与时机。
- **输入**:`datetime` `timezone` `question`
- **核心排盘要素**:月将、贵人、天地盘、四课、三传(贼克/比用/涉害/遥克/昴星/别责/八专/返吟/伏吟)、六亲、旬空、年命。
- **候选引擎**:生态不成熟,倾向参考 Brhiza/mingyu 的 schema 自行实现(见 REPOSITORY_REGISTRY.csv)。
- **Skill**:`skills/eastern/liuren/`。
- **Golden Cases**:`tests/golden/liuren/`(初稿 20 例,后续阶段扩到 100;优先级后置,首个真实 Calculator 为 bazi,见 ADR-007)。

### 2.3 meihua · 梅花易数

- **一句话**:以时间或数字起卦,通过卦象、体用生克分析问题。
- **适合**:当前选择 / 状态判断 / 灵活起卦。
- **输入**:`question` + (`datetime` 或 `numbers` 或 `upper/lower/moving`)
- **核心排盘要素**:上下卦、动爻、本卦、互卦、变卦、体用、五行生克、六十四卦。
- **候选引擎**:无成熟专用库,基于 lunar-javascript 干支 + 自实现卦象逻辑(见 REPOSITORY_REGISTRY.csv)。
- **Skill**:`skills/eastern/meihua/`。
- **Golden Cases**:`tests/golden/meihua/`(初稿,与《梅花易数》示例对拍)。

### 2.4 astrology · 西洋占星(Natal)

- **一句话**:通过出生时刻的行星位置、星座、宫位与相位,观察人格与生命主题。
- **适合**:自我认识 / 情绪模式 / 人际互动 / 学习与职业倾向 / 周期趋势。
- **输入**:`date` `time` `timezone` `location?` `coordinates?` `houseSystem` `question?`
- **核心排盘要素**:行星黄经(太阳系星历)、宫位制(Placidus/Whole Sign)、上升/中天、主要相位(合/冲/拱/刑/六合)。
- **候选引擎**:astronomia(MIT)自建 ephemeris+house 服务;Swiss Ephemeris 需核查授权(见 REPOSITORY_REGISTRY.csv)。
- **Skill**:`skills/western/astrology/`。
- **Golden Cases**:`tests/golden/astrology/`(与权威星历对拍)。

### 2.5 tarot · 塔罗

- **一句话**:通过牌阵与牌意,围绕具体问题提供象征性视角。
- **适合**:当前困惑 / 选择 / 情感 / 学习 / 行动建议 / 短期趋势。
- **输入**:`spread` `question` `drawMode` `seed?`
- **核心要素**:78 张牌(RWS)、正逆位、牌阵(单张/三张/凯尔特十字)、随机种子可复现。
- **候选引擎**:数据参考 ekelen/tarot-api(需确认许可证),V1 倾向自带 78 张文本数据(见 REPOSITORY_REGISTRY.csv)。
- **Skill**:`skills/western/tarot/`。
- **Golden Cases**:`tests/golden/tarot/`(种子→抽取结果可复现测试)。

---

## 3. 方法状态字段

```json
{
  "methodId": "bazi",
  "status": "mvp" | "coming-soon",
  "inputType": "birth" | "question",
  "engine": "candidate-未定" | "lunar-javascript@x.y.z",
  "schemaVersion": "bazi@1",
  "skillVersion": "0.0.0",
  "goldenCount": 0
}
```

---

## 4. 变更流程

新增/删除方法必须:
1. 更新本文件与 PROJECT_SPEC.md §2;
2. 新增 ADR;
3. 更新 Method Router 与 schemas;
4. 更新 METHOD_ADAPTER_SPEC.md §4。