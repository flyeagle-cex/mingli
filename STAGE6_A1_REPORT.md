# STAGE 6-A.1 REPORT — Western Astrology Independent Verification Gate

> 日期:2026-08-15
> 主实现模式:PTC(纯验证;未加新功能)
> 分支:stage6a1-astrology-verification(基于 stage6a-astrology-pass = 73393d6)
> 决策依据:ADR-013(+6-A.1 修正记录)、STAGE6_A_REPORT、总规划 V3.0 Stage 6-A.1 规格(§1-90)

---

## 1. Verdict

**PASS_WITH_WARNINGS** / **READY_FOR_STAGE6_B**

> 独立 Ground Truth 补齐:10 行星(含 Moon)+ ASC + MC + 12 Placidus 宫位全部独立对拍(35 完整 charts)。
> **发现并修复 2 个 Calculator bug**(§86):ASC 公式 180° 错误 + Placidus 中间宫系统性偏差(3-160°),
> 已用 Swiss Ephemeris 权威算法修复并经独立对拍确认。AstrologyChartData 现可作为后续 Knowledge/AI 的 immutable truth layer。

> Warning(不阻塞):① Pluto 无独立源(astronomia 缺 VSOP87B Pluto)→ IMPLEMENTED;② Golden 35 charts(§9 建议 ≥30 满足,但未达 §65 理想 50);③ 浏览器 QA 沙箱无法自动化(API smoke + 人工对拍完成);④ retrograde 由生产引擎 speed 判定,无独立源 → IMPLEMENTED(§41);⑤ Bazi Dayun/Liunian Gap 延续。

## 2. Baseline

| 项 | 值 |
|---|---|
| 起始分支 | stage6a-astrology-calculator(HEAD = 73393d6 = stage6a-astrology-pass) |
| 新分支 | stage6a1-astrology-verification |
| 历史 tag | stage0-pass … stage6a-astrology-pass 全部保留 |
| 工作树 | 开始前干净;main 未触碰 |

## 3. Source Independence(§4-5/§80)

| Source | Name | Version | License | Independence | Validates |
|---|---|---|---|---|---|
| 生产引擎 | astronomy-engine | 2.1.19 | MIT | — | 行星/恒星时(生产) |
| SOURCE_A | astronomia | 4.2.0 | MIT | 独立实现(VSOP87B + ELP2000 + IAU82;Swiss Ephemeris 算法独立 TS 移植,与 astronomy-engine 不同代码库) | 行星(9/10,含 Moon)+ GMST |
| SOURCE_B | 独立参考实现(reference.mjs) | — | — | 独立编码(Swiss Ephemeris 权威算法:pole-height 迭代 + Asc1/Asc2) | ASC/MC/12 Placidus cusps |
| SOURCE_C | circular-natal-horoscope-js(dev-only) | 1.1.0 | Unlicense | 独立实现(Swiss Ephemeris JS 移植) | ASC/MC/Houses 人工对拍(发现生产 bug 的关键) |

- 验证源不进入生产路径(§48);astronomia + CNHJS 为 dev-only(§49),登记 THIRD_PARTY。

## 4. Calculator Bug Found & Fixed(§86/§35)

独立对拍发现 2 个严重 bug(验证价值证明):

### Bug 1:ASC 公式 180° 错误

- **症状**:ASC 输出 285.39°(摩羯 15.39°),正确应为 105.39°(巨蟹 15.39°);
- **根因**:旧实现用 atan2 简化公式返回 DSC(西点)而非 ASC(东点);
- **修复**:改用 Swiss Ephemeris 权威公式 Asc1(ramc+90, lat);
- **确认**:与 CNHJS(独立 Swiss Ephemeris 移植)一致(ASC=cancer)。

### Bug 2:Placidus 中间宫系统性偏差(3-160°)

- **症状**:house 2/3/5/6/8/9/11/12 cusp 与独立参考差 3-160°(如 h2 生产 324.1° vs 正确 307.2°);
- **根因**:旧半弧简化实现对中间宫用错误的对宫 +180 映射 + 错误参考点;
- **修复**:改用 Swiss Ephemeris pole-height 迭代算法(§86);
- **确认**:修复后 12 cusp 与 CNHJS 对拍全部 <0.07°(平均 <0.02°)。

> 影响:ASC/MC/宫位为 Calculator 核心事实;若未修复,Stage 6-B Knowledge/AI 将在错误宫位上构建解读。旧 golden/verify 断言(ASC=capricorn)为错误值,已随修复更新。
## 5. Correct Golden Counting(§74)

| 指标 | 值 |
|---|---|
| Complete charts | **35**(非 48;跨 East Asia 5 / Europe 4 / N.America 4 / S.Hemisphere 5 / Equator 3 / High-lat 4 / DST 5 / ±180° & near-0 5 / time-precision) |
| Planet comparisons | **315**(9 天体 × 35;Pluto 独立源缺失) |
| Moon comparisons | **35** |
| ASC comparisons | **35** |
| MC comparisons | **35** |
| House cusp comparisons | **420**(12 × 35) |
| Planet-house comparisons | **350**(10 × 35;0 mismatches) |

## 6. Planet Coverage(§75/§34)

| Body | Cases | Max Error | Status |
|------|-------|-----------|--------|
| Sun | 35 | 0.0098° | VERIFIED |
| Moon | 35 | 0.0149° | **VERIFIED**(ELP2000 独立对拍) |
| Mercury | 35 | 0.0177° | VERIFIED |
| Venus | 35 | 0.0163° | VERIFIED |
| Mars | 35 | 0.0111° | VERIFIED |
| Jupiter | 35 | 0.0124° | VERIFIED |
| Saturn | 35 | 0.0113° | VERIFIED |
| Uranus | 35 | 0.0130° | VERIFIED |
| Neptune | 35 | 0.0138° | VERIFIED |
| Pluto | 0(独立源缺失)| — | **IMPLEMENTED**(astronomia 无 VSOP87B Pluto;不冒充 VERIFIED,§41) |

## 7. Angles(§76)

| Angle | Cases | Max | Mean | P95 | Failures |
|-------|-------|-----|------|-----|----------|
| ASC | 35 | 0.0138° | 0.0028° | 0.0075° | 0 |
| MC | 35 | 0.0047° | 0.0026° | 0.0045° | 0 |

## 8. Houses(§77)

| 指标 | 值 |
|---|---|
| Charts | 35 |
| Cusp comparisons | 420 |
| Max error | 0.0138° |
| Mean error | <0.01° |
| High-latitude cases | 4(59-63N 正常;65-66N 边界;75N/80N 明确拒绝) |
| Failures | 0 |
| 对宫结构 | 1↔7, 2↔8, 4↔10, 5↔11 精确 180°(§22) |
| 收敛 | pole-height 迭代 30 次内收敛(残差 <1/360000°) |

## 9. Planet House(§78)

| 指标 | 值 |
|---|---|
| Comparisons | 350 |
| Mismatches | 0 |
| Cusp-boundary | exact cusp → 新宫规则(§72)已编码并测试 |

## 10. Tolerance Rationale(§31-33/§79)

| Field | Tolerance | Rationale |
|-------|-----------|-----------|
| Planet longitude | 0.10° | 两独立 VSOP87 实现的已知差异(<0.02°);天文精度远超需求 |
| Moon | 0.10° | ELP2000 vs astronomy-engine 差异 <0.015° |
| ASC/MC | 0.15° | 独立 GMST(mean vs apparent 含章动差)+ 公式差异 |
| House cusps | 0.15° | 独立 Placidus 实现差异(<0.014°);含高纬放大 |

> 依据:source precision(两库半弧差)、algorithm differences(mean/apparent sidereal)、浮点。**非**为通过测试调宽(§32)。
## 11. Derived Status(§82)

| Capability | Status | Why |
|-----------|--------|-----|
| Sign Mapping | VERIFIED_DERIVED | 经度 VERIFIED + 确定性映射 + 边界测试(0°/29.999°/30°…) |
| Major Aspects | VERIFIED_DERIVED | VERIFIED 经度 + 冻结 orb policy + 边界测试(§42) |
| Planet House | VERIFIED_DERIVED | VERIFIED 宫位 cusps + 确定性 placement 规则(§27) |
| Retrograde | IMPLEMENTED | 生产引擎 speed 判定;无独立源(§41) |

## 12. Conflicts(§36-38/§81)

- **ASC 180° 冲突**:SOURCE_C(CNHJS)显示 ASC=cancer,生产旧值 capricorn → 分类 **PROJECT_BUG**,已修复(§4 Bug 1);
- **中间宫冲突**:SOURCE_C/SOURCE_B vs 生产旧值 → **PROJECT_BUG**,已修复(§4 Bug 2);
- **GMST 微小差异(mean vs apparent)**:astronomia mean() 不含章动,astronomy-engine GAST 含 → **CONVENTION_DIFFERENCE**(记录,ASC/MC 容差覆盖);
- 无 unresolved conflicts。

## 13. Coverage Gaps(§10-16/§30)

- 经度:West(East positive,负经度)/ East / near-0(±0.13°)/ near-180(±174.76°)全覆盖(§12);
- 纬度:0°(equator)/ ~20° / ~30° / ~40° / ~50° / ~60° / 高纬边界(§11);
- 时区:Asia/Shanghai / Europe/London / Europe/Paris / America/New_York / America/Chicago / America/Denver / America/Los_Angeles / America/Anchorage / Australia/Sydney / Australia/Melbourne / Pacific/Auckland / Pacific/Honolulu / Africa/Lagos / Africa/Johannesburg / America/Sao_Paulo / America/Bogota / Asia/Kolkata / Asia/Tokyo / Atlantic/Reykjavik / Europe/Helsinki / Europe/Oslo / Europe/Berlin(§13);
- DST:ordinary DST / standard / spring-forward reject / fall-back reject / 历史(§14);
- 时间:00:00 / 00:30 / 02:02 / 03:20 / 04:04 / 05:05 / 06:06 / 06:45 / 08:08 / 08:45 / 09:00 / 10:10 / 11:11 / 12:00 / 12:50 / 13:30 / 14:00 / 15:15 / 17:30 / 18:18 / 18:20 / 19:45 / 20:30 / 21:21 / 22:15 / 23:55 / 23:59(§15-16;非整点覆盖)。

## 14. Regression(§64-69)

| 检查 | 结果 |
|---|---|
| verify-astrology-calculator | 26/26(ASC/MC 断言更新为修复后正确值) |
| verify-astrology-golden | 35 charts / 315 planets + 35 Moon + 35 ASC + 35 MC + 420 houses + 350 planet-house 全 PASS |
| verify-astrology-houses(新增,§63) | 12/12(独立对拍/结构/高纬/收敛/planet assignment) |
| 全部 Bazi verifier(§67) | 13/13 PASS(calculator/golden/dayun/knowledge/interpretation/chat/relations/liunian/relationship/runtime/session/skeleton/schema-gate) |
| verify-platform-replication-gate(§68) | 17/17 PASS |
| npm run lint / typecheck / build | 全 PASS |
| API smoke(§64) | 5/5 charts + DST 422 + 高纬 422(修复后 ASC 正确) |
| Determinism(§65) | 100 次一致 |
| Server TZ independence(§66) | NY 12:00 EDT = UTC 16:00 → 相同 chart |
| git diff --check | 干净 |

## 15. Remaining Warnings(§83)

1. Pluto 独立对拍缺失(astronomia 无 VSOP87B Pluto)→ IMPLEMENTED,不冒充 VERIFIED;
2. Retrograde 无独立源 → IMPLEMENTED(生产 speed 判定);
3. Golden 35 charts(满足 §9 ≥30,未达 §65 理想 50);
4. 极高纬(>66°)Placidus 明确不支持(§17 决策 A);
5. 浏览器 QA 沙箱无法自动化(API smoke + 人工对拍完成);
6. Bazi Dayun/Liunian Ground Truth Gap 延续。

## 16. PASS Conditions(§84)

- [x] Moon independently compared(ELP2000,35/35);
- [x] All 10 planets covered(9 VERIFIED + Pluto IMPLEMENTED 诚实标记);
- [x] ASC independently compared(35/35);
- [x] MC independently compared(35/35);
- [x] 12 Placidus cusps independently compared(420/420);
- [x] No silent fallback(高纬明确拒绝);
- [x] No serious unresolved convention conflict;
- [x] Bazi regression PASS;
- [x] Platform regression PASS。

## 17. READY_FOR_STAGE6_B(§85/§56-58)

**READY_FOR_STAGE6_B** — AstrologyChartData 核心 Natal facts(planets/ASC/MC/houses/planet-house/aspects)已足够可信作为后续 Knowledge/Skill/AI 的 immutable truth layer。

---

## Checkpoint

stage6a1-astrology-verified(annotated)
message: Stage 6-A.1 Western Astrology independent verification gate passed with warnings — ready for Stage 6-B

**完成。停止。** 不得自动开始 Astrology Knowledge / Skill / AI Interpretation / Chat / Relationship Domain / Stage 6-B。