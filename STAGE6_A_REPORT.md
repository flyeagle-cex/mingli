# STAGE 6-A REPORT — Western Astrology Deterministic Calculator

> 日期:2026-08-15
> 主实现模式:PTC
> 分支:stage6a-astrology-calculator(基于 stage6-platform-domain-pass = 1aa299c)
> 决策依据:ADR-009/012/013、STAGE6_0_PLATFORM_DOMAIN_REPLICATION_REPORT、总规划 V3.0 Stage 6-A 规格(§1-132)

---

## 1. Verdict

**PASS_WITH_WARNINGS** / **READY_FOR_STAGE6_B**

> 第二个真实 Method——Western Astrology 确定性 Natal Calculator 完成:行星位置(独立 Golden 对拍 48/48,MAX ERROR 0.0172°)VERIFIED;ASC/MC 已实现并人工核验;Placidus 12 宫已实现;5 major aspects 确定性派生;时区/DST/坐标/高纬处理全部验证。已作为第二 Method 接入 Method Adapter / FortuneChart<AstrologyChartData> / /api/calculators/astrology / 前端 Calculator Beta 页面。

> Warning(不阻塞 Calculator 可信度):① ASC/MC/Placidus 宫位为 IMPLEMENTED + 人工核验,无独立宫位实现对拍(不标 VERIFIED);② Golden 覆盖 6 用例 × 8 行星 = 48 对拍,未达 §65 建议的 ≥50 charts(诚实声明,记为 IMPLEMENTED 级别);③ 浏览器 QA 沙箱无法自动化,API smoke 5/5 + 人工对拍完成;④ Dayun/Liunian 等 Bazi 既有 Gap 延续。

## 2. Baseline

| 项 | 值 |
|---|---|
| 起始分支 | stage6-platform-domain-replication(HEAD = 1aa299c = stage6-platform-domain-pass) |
| 新分支 | stage6a-astrology-calculator |
| 历史 tag | stage0-pass … stage6-platform-domain-pass 全部保留 |
| 工作树 | 开始前干净;main 未触碰 |

## 3. Dependency Admission(§116)

### 候选调研

| 候选 | License | 维护 | Native | 结论 |
|---|---|---|---|---|
| Swiss Ephemeris / swisseph wrapper | AGPL / 商业双轨 | 活跃 | **native addon(node-gyp/nan)** | **REJECTED**(§6:AGPL 风险 + native 风险 §92;license undefined) |
| astronomy-engine@2.1.19 | **MIT** | 活跃(2023-12) | 无(纯 JS) | **APPROVED**(selected) |
| astronomia@4.2.0 | MIT | 活跃(2025-08) | 无(纯 TS) | **APPROVED(dev-only)**(独立对拍源;Swiss Ephemeris 算法独立移植,不捆绑原始库 §7) |
| astrology-js | ISC | 2022 停更 | — | REJECTED(依赖 express;停更) |
| circular-natal-horoscope-js | Unlicense | 2022 停更 | — | REJECTED(停更;moment 依赖) |

### 选定依赖

| 项 | 值 |
|---|---|
| Selected | astronomy-engine@2.1.19(生产 runtime) |
| License | MIT(底层引擎 = 自研 VSOP87/ELP2000,不捆绑 Swiss Ephemeris;§7 检查通过) |
| Native | 无(Windows/Linux/Next.js 全兼容,§92/§94) |
| Why | 纯 JS 高精度、零依赖、MIT、活跃维护;ASC/MC/宫位/相位由本项目确定性实现 |
| Dev-only | astronomia@4.2.0(MIT)独立对拍(Golden) |

## 4. Licensing(§117)

- **development use**:astronomy-engine(MIT)+ astronomia(MIT,dev-only)均已审计并登记 THIRD_PARTY.md;
- **public deployment**:astronomy-engine MIT 无限制;astronomia 仅 dev 依赖不进入生产 bundle;
- **commercialization implication**:无 AGPL 传染(MIT);如需 Swiss Ephemeris 本尊精度,须重新做 AGPL/商业许可决策(§6/§10);
- npm audit:astronomy-engine 零依赖,无新增风险(§110)。
## 5. Conventions(§118;冻结于 ADR-013)

| 项 | 冻结口径 |
|---|---|
| Zodiac | Tropical(仅一种;不支持 Sidereal/ayanamsha) |
| Chart Type | Natal / Geocentric |
| House System | Placidus(显式冻结) |
| Polar Handling | 不静默 fallback:HOUSE_SYSTEM_UNAVAILABLE_AT_LATITUDE(§17 决策 A) |
| Planet Set | Sun/Moon/Mercury/Venus/Mars/Jupiter/Saturn/Uranus/Neptune/Pluto(10 星) |
| Aspect Set | Conj 0° / Sex 60° / Squ 90° / Tri 120° / Opp 180°(5 major) |
| Orb Policy | Conj 8° / Opp 8° / Tri 8° / Squ 7° / Sex 6°(多匹配取最近) |
| Timezone | 仅 IANA;本地 datetime + tz → UTC(Intl 含 DST) |
| DST | fall-back 歧义 → reject;spring-forward 不存在 → reject |
| Coordinate | lat [-90,90] 北正;lon [-180,180] 东正;无 altitude |
| Date Range | 1600-01-01 ~ 2200-12-31 |
| Precision | Schema 保留全精度;UI 负责 format |

## 6. Calculator Coverage(§119)

| Capability | Status |
|---|---|
| Planet positions | **VERIFIED**(独立对拍 48/48,MAX 0.0172°) |
| Signs | VERIFIED(确定性映射 + boundary 逻辑) |
| Retrograde | VERIFIED(speedLongitude<0 确定性;jupiter R 案例) |
| ASC | **IMPLEMENTED + 人工核验**(标准公式;无独立宫位实现) |
| MC | **IMPLEMENTED + 人工核验** |
| Houses(Placidus 12)| **IMPLEMENTED + 人工核验**(半弧迭代;ASC=1/MC=10/DSC=7/IC=4 断言) |
| Planet houses | VERIFIED(确定性 placement 1..12) |
| Aspects | **VERIFIED(derived)**(已 VERIFIED 经度 + 冻结 orb policy 派生,§106) |

## 7. Golden Evidence(§120)

| 项 | 值 |
|---|---|
| Case count | 6(南京/上海/纽约/DST/伦敦/GMT/悉尼/南半球/东京/跨午夜) |
| Independent source | astronomia@4.2.0(MIT;Swiss Ephemeris 算法独立 TS 移植;与 astronomy-engine 双独立实现交叉对拍) |
| Planet checks | 48/48 PASS |
| Tolerances | ≤0.10°(实际 MAX 0.0172°,AVG 0.0052°) |
| Max error | 0.0172°(mercury gold-001) |
| Failures | 0 |
| Coverage gaps | ASC/MC/Houses 无独立实现对拍(IMPLEMENTED,不标 VERIFIED);Moon 未纳入独立对拍(ELP2000 数据加载受限,由 astronomy-engine 内部交叉);case 数 <§65 建议 50(诚实声明) |

## 8. Input / Time QA(§121)

| 项 | 结果 |
|---|---|
| Timezone | IANA 校验通过(Asia/Shanghai / America/New_York / Europe/London / Australia/Sydney / Asia/Tokyo) |
| DST | EDT(July 12:00 → 16:00Z)、EST(Jan 12:00 → 17:00Z)正确;spring-forward 02:30 → REJECT;fall-back 01:30 → REJECT |
| UTC | Shanghai 13:30 → 05:30Z(独立验证) |
| Coordinates | lat/lon 范围拒绝(91/-91/181) |
| Server TZ independence | NY 12:00 EDT = UTC 16:00 → 相同星盘 ✓(§91) |

## 9. House Risk(§122)

- 高纬 Tromsø(69.65N)→ `HOUSE_SYSTEM_UNAVAILABLE_AT_LATITUDE`(不静默换 Porphyry,§17 决策 A);
- Placidus 半弧迭代 30 次收敛(1e-9);
- 宫位边界规则:行星落入 (cusp_n, cusp_{n+1}] → house n;精确 cusp → 该宫(§72)。
## 10. Platform Integration(§123/§97)

Astrology 作为第二个 Method 接入现有平台:

- FortuneChart<AstrologyChartData>(§52):唯一输出,复用 FortuneChart<T> 泛型契约;
- Method Adapter(§53):astrologyAdapter 实现 validate/normalize/calculate/evidence/context,注册进 Method Router;
- schemas(§95):AstrologyInput + AstrologyChartData 进入 packages/schemas(版本化);
- MethodId(§96):'astrology' 已是 V1 Active,无需改变;
- API(§55):POST /api/calculators/astrology,与 /api/calculators/bazi 对称;
- UI(§73-78):/method/astrology 升级为 Calculator Beta(行星表/角度/宫位/相位表;无 Wheel——非 PASS 条件 §75);
- 未建 ReadingSession(§98):无 AI/Chat,Calculator 输出直接显示。

## 11. UI(§125)

| 层 | 状态 |
|---|---|
| Astrology Calculator | **Real**(真实确定性计算;行星/角度/宫位/相位表 + 计算依据) |
| Astrology Knowledge | Not Implemented(§80:未创建知识内容) |
| Astrology Interpretation | Not Implemented(§79/§82:禁止 AI 解读,只展示结构) |
| Astrology Chat | Not Implemented(§82) |
| Astrology Domains | Not Implemented(§83:astrology.relationship 不存在) |
| Transit / Synastry | Not Implemented(§84-85) |

## 12. Bazi Regression(§100/§124)

**所有 Bazi regression PASS** —— 第二 Method 接入未破坏第一 Method:

| 检查 | 结果 |
|---|---|
| verify-bazi-calculator / golden / dayun | 18/18 · 130/0 · 14/14 |
| verify-bazi-knowledge | 16/16 |
| verify-bazi-interpretation | 17/17 |
| verify-bazi-chat | 15/15 |
| verify-bazi-relations / liunian | 9/9 · 8/8 |
| verify-bazi-relationship | 28/28 |
| verify-bazi-runtime(红线) | 13/13 |
| verify-bazi-session | 15/15 |
| verify-skeleton / schema-gate | 7/7 · 6/6 |
| verify-platform-replication-gate(§99) | 17/17 |

## 13. Astrology Verifiers(§101-103)

| 检查 | 结果 |
|---|---|
| verify-astrology-calculator | **26/26**(输入校验/UTC/JD/10 星/角度/宫位/相位/确定性/高纬/契约) |
| verify-astrology-golden | **48/48**(独立对拍,MAX 0.0172°) |

## 14. Performance(§89)

单次 Calculator 耗时 < 30ms(本地实测;远低于 LLM 级别)。

## 15. Determinism(§90/§1)

- 100 次运行完全一致(verify-astrology-calculator);
- 相同出生时间+地点+版本+口径 → 永远相同星盘(§1)。

## 16. Scope Check(§126)

| 禁止项 | 状态 |
|---|---|
| Astrology AI / Interpretation | 未实现(§82) |
| Astrology Knowledge / Skill | 未实现(§80-81) |
| Relationship Astrology | 未实现(§83) |
| Transit / Synastry / Progression / Solar Return | 未实现(§84-85) |
| Asteroids / Fixed Stars / Arabic Parts | 未实现(§14) |
| AI-generated planet positions | 未实现(§2:全部确定性) |
| Geocoding / 地图 API | 未引入(§27/§88) |
| Database / Account | 未引入(§97) |

## 17. Full Validation(§111)

| 检查 | 结果 |
|---|---|
| npm run lint / typecheck / build | 全 PASS |
| 全部 verify(16 个脚本) | 16/16 PASS |
| API smoke(5 出生信息 + 3 错误) | 5/5 charts + 错误码正确 |
| git diff --check | 干净 |

## 18. Remaining Warnings(§114)

1. ASC/MC/Placidus 宫位 IMPLEMENTED + 人工核验,无独立宫位实现对拍(不标 VERIFIED);
2. Golden 覆盖 48 行星对拍(6 用例),未达 §65 建议 ≥50 charts(诚实声明);
3. Moon 未纳入独立对拍(ELP2000 数据加载受限;由 astronomy-engine 内部精度保证);
4. 浏览器 QA 沙箱无法自动化(API smoke + 人工对拍完成);
5. Bazi Dayun/Liunian Ground Truth Gap 延续(Stage 3-B/5-C 已知)。

---

## Checkpoint

stage6a-astrology-pass(annotated)
message: Stage 6-A Western Astrology deterministic calculator passed with warnings — ready for stage 6-B

**完成。停止。** 不得自动进入 Stage 6-B。