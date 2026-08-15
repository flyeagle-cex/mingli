# ADR-013:Western Astrology V1 Calculation Conventions(Stage 6-A)

- 状态:已接受(2026-08-15,Stage 6-A)
- 关联:ADR-009(Method Identity / Calculator Contract)、ADR-012(Method Platform)、packages/method-core/src/astrology/

---

## 背景

Stage 6-A 建立第二个真实 Method——Western Astrology 确定性 Natal Calculator。占星计算存在大量流派口径(黄道/宫制/相位容许度/时区),若不确定边界,后续 Knowledge/AI 层将失去 immutable truth 基础。本 ADR 冻结 V1 口径。

## 决策(V1 口径,冻结)

### 1. Zodiac(§12)

**Tropical Zodiac**(仅一种;不支持 Sidereal / ayanamsha)。

### 2. Chart Type(§13)

**Natal / Geocentric**(地心;不做 Heliocentric / Topocentric positions)。

### 3. Ephemeris Engine(§5-7/§36)

- **astronomy-engine@2.1.19**(MIT,纯 JS,零依赖,VSOP87/ELP2000,不捆绑 Swiss Ephemeris)——APPROVED;
- 规避 Swiss Ephemeris AGPL/商业双轨风险(§6);无 native addon(§92);
- 行星位置/恒星时/黄道坐标由引擎提供;ASC/MC/宫位/相位由本项目确定性代码实现(基于引擎原语)。

### 4. Celestial Bodies(§14)

P0(10 星):Sun / Moon / Mercury / Venus / Mars / Jupiter / Saturn / Uranus / Neptune / Pluto。
暂不加入:Chiron / Lilith / Ceres / Vesta / Pallas / Juno / Fixed Stars / Arabic Parts。

### 5. Angles(§15)

P0:**Ascendant + Midheaven(MC)**。保留其它计算结果内部数据,但 Schema 不扩展。

### 6. Houses(§16)

**houseSystem = placidus**(显式冻结,不依赖库默认值)。

### 7. Polar Latitude Handling(§17)

**决策 A:不静默 fallback**。
Placidus 在 |tan φ·tan δ| > 1 处无法产生正常结果 → 抛出 `HOUSE_SYSTEM_UNAVAILABLE_AT_LATITUDE`;禁止自动换 Porphyry 仍显示 Placidus。

### 8. Aspects(§18)

5 major:Conjunction 0° / Sextile 60° / Square 90° / Trine 120° / Opposition 180°。
暂不:Quincunx / Semi-square / Sesquiquadrate / Semi-sextile / Quintile。

### 9. Aspect Orb Policy(§19/§36)

| Aspect | Orb |
|---|---|
| Conjunction | 8° |
| Opposition | 8° |
| Trine | 8° |
| Square | 7° |
| Sextile | 6° |

数值来源:现代主流占星常用允许度中值(Conjunction/Opposition/Trine 8°,Square 7°,Sextile 6°;见研究报告 §Aspect Orb 调研)。多重匹配:取最近 exact(§48)。

### 10. Applying / Separating(§20)

V1 **DEFERRED**(可选字段不实现;不阻塞 MVP)。

### 11. Retrograde(§21)

P1 已实现:`speedLongitude < 0 → retrograde`(确定性,代码计算;禁止 LLM 判断)。

### 12. Timezone(§28-29)

仅 **IANA timezone**(如 Asia/Shanghai / America/New_York / Europe/London);禁止仅 UTC+8。本地 datetime + IANA tz → UTC instant(经 Intl,含 DST 正确性)→ 才计算 JD。

### 13. DST(§30-31)

- Fall-back 歧义(同一本地时间两个 UTC)→ **reject**(AMBIGUOUS_LOCAL_TIME);
- Spring-forward 不存在(本地时间无 UTC)→ **reject**(NONEXISTENT_LOCAL_TIME);
- 禁止随机选择。

### 14. Coordinate Convention(§32)

latitude ∈ [-90, 90](北正);longitude ∈ [-180, 180](东正,East positive)。Altitude 不需要(§33)。

### 15. Precision(§24)

Schema 保留完整浮点精度(不提前四舍五入);UI 层负责 format。

### 16. Date Range(§59)

**1600-01-01 ~ 2200-12-31**(astronomy-engine 高精度支持范围);超出 → UNSUPPORTED_DATE_RANGE。

### 17. House Assignment Boundary(§72)

行星黄经落入 (cusp_n, cusp_{n+1}] → house n;精确落在 cusp 上 → 归入该 cusp 所在宫(统一规则,无歧义)。

## 修正记录(Stage 6-A.1,2026-08-15)",
  "",
  "独立对拍(§86)发现并修复两个 Calculator bug:",
  "1. **ASC 公式 180° 错误**:旧实现(atan2 简化)返回 DSC(西点)而非 ASC(东点)。修复:改用 Swiss Ephemeris 权威公式 Asc1(ramc+90, lat)(返回 ASC)。修复后 ASC=巨蟹 15.39°(2004-03-02 南京),与 Swiss Ephemeris/CNHJS 一致。",
  "2. **Placidus 中间宫系统性偏差(3-160°)**:旧半弧简化实现对 2/3/5/6/8/9/11/12 宫 cusp 错误。修复:改用 Swiss Ephemeris pole-height 迭代算法(§86)。修复后全部 12 cusp 与独立参考(Swiss Ephemeris)对拍误差 <0.014°。",
  "",
  "> 影响:ASC/MC/宫位为 Calculator 核心事实;修复保证 Stage 6-B Knowledge/AI 使用正确宫位。旧 golden/verify 断言(ASC=capricorn)为错误值,已随修复更新。",
  "",
  "## 规则落地

- packages/method-core/src/astrology/:normalize-input(时区/DST)/ julian / planets / houses / aspects / calculator / evidence / fortune-chart / adapter;
- packages/schemas/src/astrology.ts:AstrologyInput + AstrologyChartData;
- FortuneChart<AstrologyChartData> 为唯一输出(§52);
- THIRD_PARTY.md 登记 astronomy-engine Admission。

## 后果

- 相同出生时间+地点+版本+口径 → 永远相同星盘(§1/§90);
- Calculator 为 Stage 6-B Knowledge/AI 的 immutable truth layer(§128);
- 未来如需 Sidereal / 其它宫制 / 更多容许度 → 新 ADR 并重新对拍 Golden。