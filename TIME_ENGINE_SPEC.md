# TIME_ENGINE_SPEC — 统一时间服务规格(Stage 0 冻结版)

> 版本:v0.1.0 · 2026-08-14
> 关联:ARCHITECTURE.md §3.4、METHOD_ADAPTER_SPEC.md

---

## 1. 定位

时间系统是核心基础设施。多个方法(八字、大六壬、梅花、占星)都依赖时间,**任何方法不得自行重复实现时间处理**。

`packages/time-engine` 是唯一的时间事实来源。

---

## 2. 职责清单

| 能力 | 说明 | 提供方建议 |
|---|---|---|
| 公历 | Gregorian date/time 解析与校验 | 自实现(标准) |
| 农历 | 公历↔农历转换 | lunar-javascript / lunar-typescript |
| 时区 | IANA 时区解析、本地↔UTC 转换 | Intl / luxon |
| UTC | 时间统一存储基准 | 自实现 |
| 真太阳时 | 若方法需要(八字可选项) | lunar-javascript |
| 节气 | 24 节气 | lunar-javascript |
| Julian Day | 天文计算所需 JD | 自实现(天文算法)或 astronomia |
| 天干地支 | 年/月/日/时干支 | lunar-javascript |
| 子初换日规则 | 配置化(子初/子正) | 配置项 |
| 夏令时 | DST 处理 | Intl / luxon 自动处理 |
| 地理坐标 | 出生城市 → 经纬度 | 城市数据库(后续引入) |

---

## 3. 接口设计(冻结草案)

```ts
// packages/time-engine/src/index.ts

export interface BirthMoment {
  /** ISO 8601 本地时间,如 "2004-03-02T13:30:00" */
  localDateTime: string;
  /** IANA 时区,如 "Asia/Shanghai" */
  timezone: string;
  /** 可选:出生地点(用于真太阳时/地理坐标) */
  location?: string;
  /** 可选:经纬度(若直接提供,优先于 location 查询) */
  coordinates?: { latitude: number; longitude: number };
}

export interface NormalizedMoment {
  utc: string;                    // ISO 8601 UTC
  localDateTime: string;
  timezone: string;
  julianDay: number;              // 儒略日
  gregorian: { year: number; month: number; day: number };
  lunar: {
    year: number; month: number; day: number;
    isLeapMonth: boolean;
    yearName: string;             // 干支纪年
    monthName: string;            // 干支纪月
    dayName: string;              // 干支纪日
  };
  ganzhi: {
    year: string; month: string; day: string; hour: string;
  };
  solarTerms?: {
    current: string;              // 当前所处节气
    previous: string;
    next: string;
  };
  dayStartRule: 'zichu' | 'zizheng';  // 子初换日 / 子正换日
  dstApplied: boolean;
  warnings: string[];
}

export interface TimeService {
  normalize(input: BirthMoment, options?: {
    dayStartRule?: 'zichu' | 'zizheng';
    useTrueSolarTime?: boolean;
  }): Promise<NormalizedMoment>;
  now(): NormalizedMoment;                    // 当前时刻(供起卦类方法)
  lunarDate(utc: string): NormalizedMoment['lunar'];
  ganzhiOf(utc: string, dayStartRule?: 'zichu' | 'zizheng'): NormalizedMoment['ganzhi'];
}
```

---

## 4. 换日规则配置(重点)

- **八字/大六壬**等依赖日柱的方法,必须支持"子初换日"与"子正换日"两种流派规则,默认值以各方法 Skill 定义为准。
- 换日规则影响日干支 → 影响四柱/四课,属于**确定性计算事实**,必须由 Time Engine 统一输出并写入 `chart.provenance`。

---

## 5. 真太阳时

- 八字高级选项提供"是否使用真太阳时"。
- 使用 lunar-javascript 的经度修正能力。
- 关闭时:直接使用钟表时间(本地时区)。
- 必须记录 `warnings`(如:地点缺失导致无法计算真太阳时)。

---

## 6. 错误处理

| 场景 | 行为 |
|---|---|
| 时间格式非法 | 抛出 `TimeValidationError`,含字段级信息 |
| 时区非法 | 抛出 `TimeValidationError` |
| 日期超出支持范围(如 <1900) | 警告或拒绝(以方法 Skill 定义为准) |
| 地点无法解析 | 警告,回退到仅时区 |

所有错误类型集中定义:`TimeValidationError | TimeRangeError | LocationResolutionError`。

---

## 7. 依赖与许可证

| 依赖 | 用途 | 许可证 | 状态 |
|---|---|---|---|
| lunar-javascript | 农历/节气/干支 | MIT | 候选(见 REPOSITORY_REGISTRY.csv) |
| (可选) astronomia | JD/天文计算 | MIT | 候选(占星用) |
| luxon | 时区/UTC/DST | MIT | 候选 |

许可证最终确认见 `THIRD_PARTY.md`,不得使用未确认许可证的依赖进入生产。

---

## 8. 测试要求

- 时间标准化单元测试(时区边界、DST、闰年、农历转换)。
- 干支对照 Golden Cases(与权威万年历对拍,≥50 例)。
- 换日规则 A/B 测试(子初/子正同日柱差异)。
- 真太阳时开关对比测试。

---

## 9. 待决策项(Stage 2 前解决)

- [ ] 城市 → 经纬度数据库选型(或 MVP 先不启用真太阳时地理解析)。
- [ ] 支持的年份范围(建议 1900–2100)。
- [ ] 默认换日规则(八字/大六壬各自默认值)。
