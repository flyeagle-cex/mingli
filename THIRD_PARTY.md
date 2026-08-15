# THIRD_PARTY — 第三方依赖与许可证登记

> 原则:
> - 可直接优先使用:MIT / Apache-2.0 / BSD / Public Domain
> - 谨慎:GPL / AGPL
> - 禁止直接进入产品:无许可证、版权状态不明确、现代电子书扫描件、未授权现代译文
>
> 本文件随每次引入新依赖更新,不确认许可证的依赖不得进入生产。

## 已登记

| 依赖 | 用途 | 许可证 | 版本 | 状态 | 备注 |
|---|---|---|---|---|---|
| lunar-javascript | 八字 Calculator 历法/干支/节气(Stage 3-A 已安装) | MIT ✅ | 1.7.7(精确锁定) | **已安装**(runtime,method-core) | 见 §lunar-javascript Admission;仓库 6tail/lunar-javascript;2025-11 仍在维护 |
| lunar-typescript | 同上(TS 版) | MIT(待确认) | 待定 | 候选 | 若 JS 版不可用再评估 |
| solarlunar | **独立历法验证库**(Stage 3-B Golden 独立对拍用) | ISC ✅ | 3.1.0(精确锁定) | **已安装(dev-only,根 devDependency)** | 作者 yize,独立代码库;仅验证脚本使用,不进生产依赖/浏览器 bundle |
| astronomia | 独立星历对拍(astrology Golden 验证) | MIT | 4.2.0(精确锁定) | **已安装(dev-only,method-core devDependency)** | 见 §astronomia Admission;Swiss Ephemeris 算法独立 TS 移植,不捆绑原始库;仅验证脚本使用,不进生产 bundle |
| astronomy-engine | astrology Calculator 星历引擎 | MIT | 2.1.19(精确锁定) | **已安装(runtime,method-core)** | 见 §astronomy-engine Admission;VSOP87/ELP2000 自研实现,不捆绑 Swiss Ephemeris |
| Swiss Ephemeris | 高精度星历 | AGPL-3.0 / 商业双轨 | 待定 | 谨慎 | 商用需购买 Astrodienst 商业授权或法务确认 |
| flatlib | Python 占星 | MIT | 待定 | 谨慎 | 运行时依赖 AGPL 的 pyswisseph,授权传染 |
| AstroDraw/AstroChart | SVG 星盘可视化 | MPL-2.0 | 待定 | 候选 | 仅绘制,不负责星历计算 |
| iztro | 紫微斗数排盘 | MIT(待确认) | 待定 | Stage 8 | 非 MVP,先登记 |
| react-iztro | 紫微十二宫可视化 | MIT(待确认) | 待定 | Stage 8 | 非 MVP,先登记 |
| ekelen/tarot-api | 塔罗 API/数据结构参考 | unknown(无 LICENSE 迹象) | — | 仅参考 | 不可直接复制代码/数据 |
| Tarotoo/tarot-card-meanings(HF) | 塔罗 78 张含义文本数据 | MIT ✅ | 2.0.0 | 数据候选 | 有 Zenodo DOI,可捆绑并标注来源 |
| Brhiza/mingyu | 多命理体系 schema 参考 | 待确认 | 待定 | 参考 | 重点参考统一数据协议,不直接复制 |
| qfdk/qimen | 奇门遁甲 | 待确认 | 待定 | Stage 8 | 非 MVP,先登记 |
| vitest | 测试框架 | MIT | ^2.1 | 已选 | devDependency |
| playwright | E2E 测试 | Apache-2.0 | 待定 | 已选 | devDependency |
| typescript | 语言 | Apache-2.0 | ^5.6 | 已选 | |
| tailwindcss | 样式 | MIT | 待定 | 已选 | Stage 1 安装 |
| framer-motion | 动画 | MIT | 待定 | 已选 | Stage 1 安装 |
| next | 前端框架 | MIT | 待定 | 已选 | Stage 1 安装 |
| react | UI | MIT | 待定 | 已选 | Stage 1 安装 |
| zod | 校验 | MIT | 待定 | 已选 | |
| luxon | 时间/时区 | MIT | 待定 | 候选 | time-engine |

## astronomy-engine Admission(Stage 6-A,2026-08-15)

| 项 | 值 |
|---|---|
| Name | astronomy-engine |
| Repository | https://github.com/cosinekitty/astronomy |
| Version | 2.1.19(package-lock 精确锁定,--save-exact) |
| License | MIT(npm 元数据 + 仓库 LICENSE 已确认) |
| Underlying engine | 无(自研 VSOP87/ELP2000;**不捆绑 Swiss Ephemeris**,§7) |
| Native dependency | 无(纯 JS,§92:Windows/Linux/Next.js 全兼容) |
| Maintenance | 活跃(2023-12 更新;Don Cross 长期维护) |
| Usage | astrology Calculator 行星位置/恒星时/黄道坐标(§5/§36) |
| Approved | **APPROVED**(MIT,零依赖,无 AGPL 传染) |
| CheckedAt | 2026-08-15 |
| Notes | ASC/MC/宫位/相位由本项目确定性代码实现(基于引擎原语);npm audit 无新增风险 |

## astronomia Admission(Stage 6-A,2026-08-15)

| 项 | 值 |
|---|---|
| Name | astronomia |
| Repository | https://github.com/commenthol/astronomia |
| Version | 4.2.0(package-lock 精确锁定) |
| License | MIT(npm 元数据 + 仓库 LICENSE 已确认) |
| Underlying engine | Swiss Ephemeris 算法的**独立 TS 移植**(commenthol 自研;不捆绑原始 Swiss Ephemeris 库,§7) |
| Native dependency | 无(纯 TS) |
| Maintenance | 活跃(2025-08 更新) |
| Usage | **dev-only**:astrology Golden 独立对拍(§60-66;与 astronomy-engine 双独立实现交叉验证) |
| Approved | **APPROVED(dev-only)**:仅验证脚本使用,不进生产依赖/浏览器 bundle |
| CheckedAt | 2026-08-15 |
| Notes | 若未来需 Swiss Ephemeris 本尊精度,需重新做 AGPL/商业许可决策(§6) |

## RWS 卡图版权提示

- Wikimedia Commons `Category:Rider-Waite tarot deck` 中标注 PD 的 1909 原版图可用于商用,但必须逐张核对 PD 标签。
- US Games 再版彩色版仍有版权主张,不可直接复用再版/重绘图像。

## 知识库来源(见 source_registry.csv)

- Public Domain 古籍(优先)
- 明确开放授权资料
- MIT / CC Skill
- 自行整理知识
- 仅供研究的版权不明确资料(不可进生产)
## circular-natal-horoscope-js Admission(Stage 6-A.1,2026-08-15)

| 项 | 值 |
|---|---|
| Name | circular-natal-horoscope-js |
| Repository | https://github.com/Phaen/CircularNatalHoroscopeJS |
| Version | 1.1.0(package-lock 精确锁定) |
| License | **Unlicense(公域)**(§7 检查:无版权约束;内部捆绑 Swiss Ephemeris 的 JS 移植 ephemeris-1.2.1 — 该移植属公域项目衍生,Unlicense 覆盖) |
| Native dependency | 无 |
| Maintenance | 2022 停更(仅作 dev-only 验证源,不生产使用) |
| Usage | **dev-only**:独立 Placidus/ASC/MC 对拍(§60-66;发现并确认生产 ASC/宫位 bug 的关键独立源) |
| Approved | **APPROVED(dev-only)**:仅验证脚本使用,不进生产依赖/浏览器 bundle |
| CheckedAt | 2026-08-15 |
| Notes | 依赖 moment/moment-timezone/tz-lookup(仅验证脚本);若未来需 Swiss Ephemeris 本尊精度,仍须 AGPL/商业许可决策(§6) |

## lunar-javascript Admission(Stage 3-A,2026-08-14)

| 项 | 值 |
|---|---|
| Name | lunar-javascript |
| Repository | https://github.com/6tail/lunar-javascript |
| Version | 1.7.7(package-lock 精确锁定,--save-exact) |
| License | MIT(npm 元数据 + 仓库 LICENSE 已确认) |
| Purpose | 八字四柱/干支/节气/农历的确定性计算(Calculator 层) |
| Modified? | 否(未修改,仅经 Adapter 映射) |
| Notes | 零第三方依赖;ESM 具名导入可用;历法口径见 STAGE3_A_REPORT.md §Calendar Convention;npm audit 未引入新漏洞 |
## 知识来源(Stage 4)

- 知识层来源许可逐条登记于 `knowledge/bazi/SOURCES.md`(APPROVED / RESEARCH_ONLY / BLOCKED / UNKNOWN)。
- jinchenma94/bazi-skill、dzcmemory-web/bazi-ziwei-skill 许可证未能在沙箱核验 → **RESEARCH_ONLY**,未复制任何内容(仅架构/规则参考)。
- 公版古籍(渊海子平/三命通会/滴天髓 等)仅以自写结构化摘要引用,无原文摘录、不保存整书、不使用现代点校/译文文本。
## LLM Provider(Stage 5-A)

- 解释层直接调用 DeepSeek Chat Completions API(HTTPS,fetch,**未引入新 npm SDK**)。
- 密钥仅 server-side(env DEEPSEEK_API_KEY 或本机 ~/.dsh/.credentials.yaml),不提交仓库、不进入浏览器。
- 模型由响应元数据记录(如 deepseek-v4-flash);温度 0.4(相对低随机)。