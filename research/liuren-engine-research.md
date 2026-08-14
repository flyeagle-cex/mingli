# 大六壬确定性排盘引擎 · 开源候选调研报告

> 调研日期:2026-08(以 web_search 快照为准)
> 调研人:技术调研子代理
> 目标:为 fate-platform(东方术数 × 西方占星文化平台)的 `liuren` 方法选择/自研排盘引擎
> 硬性要求:确定性计算(天地盘/四课/三传/六亲/月将/贵人/旬空/年命),许可证可商用

---

## 一、总结与推荐结论(200 字内)

大六壬排盘开源生态**不成熟**:没有像 lunarcalendar 之于农历那样的"标准答案"级成熟库,现存实现多为个人项目、AI Skill 或 MCP 封装,star 普遍很低,且九宗门、贵人起法、月将定法存在流派分歧,直接拿来当引擎风险高。**最值得作为 V1 引擎候选的是 [Brhiza/mingyu](https://github.com/Brhiza/mingyu)**——它是 TypeScript 多体系确定性排盘引擎(含 `src/divination` 六壬算法与独立 npm 算法包 mingyu-core),架构上"把数学从模型剥离",与本项目"排盘与解释彻底分离"的 P0 原则完全一致;C++ 的 [banderzhm/ZhouYiLab](https://github.com/banderzhm/ZhouYiLab) 可作为算法蓝本交叉验证。**推荐路线:以 mingyu 六壬模块为蓝本(先核实其许可证),参照其 schema 在 fate-platform 内自研 TS 引擎 + golden test 对拍,不直接依赖任何单一不成熟仓库。**

---

## 二、候选仓库总表

| name | url | language | stars | last_update | license | calculator | tests | documentation | quality_score | selected | notes |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Brhiza/mingyu | https://github.com/Brhiza/mingyu | TypeScript/Node(mingyu-core 发 npm) | unknown(社区热度高:Linux DO 多帖、多家 MCP 目录收录,估 1k+,待核实) | 2025 活跃(dev.to 2025-08 有项目文章) | unknown(待核实,商用前必须确认;开源项目通常 MIT/BSD,不能默认) | yes(占卜算法包含六壬:src/divination;确定性计算,非 Prompt) | unknown | good(README 目录树+API/MCP/Skill 文档齐全) | 84 | **yes(V1 蓝本)** | 唯一同时具备"真算法+结构化输出+多体系+活跃维护"的候选;dev.to 文章《Your AI fortune teller was making things up — so we took the math away from the model》证实其确定性设计 |
| banderzhm/ZhouYiLab | https://github.com/banderzhm/ZhouYiLab | C++ | unknown | unknown | unknown | yes(`DaLiuRenEngine::pai_pan` 公历/农历起盘;另有六爻/紫微/八字/奇门) | unknown | fair(README 有调用示例) | 62 | no(算法参考) | 定位"玄学计算引擎",适合抽取算法逻辑做交叉验证;C++ 集成成本高,不适合直接作 Web 引擎 |
| hhszzzz/taibu | https://github.com/hhszzzz/taibu | TypeScript(npm: taibu-core/@mingai/core) | unknown | unknown | unknown | yes(高精度排盘,含大六壬;MCP+Skills+core 包) | unknown | fair | 68 | no(观察) | 与 mingyu 架构同型(MCP+Skills+npm core);"高精度AI算命"偏产品化,算法与解释耦合度需核查 |
| zolagz/daliuren_ok | https://github.com/zolagz/daliuren_ok | Python | unknown(小项目) | unknown(老项目) | unknown | partial(核心起课可算,但 README 明示"不包含年月日时干支演化",即不做公历→干支转换) | unknown | poor | 45 | no | 需外部干支输入;作为纯算法片段参考有价值 |
| kinliuren(PyPI) | https://pypi.org/project/kinliuren/ (作者 GitHub: kentang2017) | Python | unknown | 版本迭代至 0.1.2.x(2024-2025 区间有更新) | unknown | yes(Dailiuren 计算包;作者另有 kinwangji 皇極經世、kinqimen 奇門 系列) | unknown | fair | 57 | no(Python 备选) | 真正 Python 实现且持续发版;若团队选 Python 后端可评估,但文档/校验弱 |
| molpass/mcp-liuren | https://github.com/molpass/mcp-liuren | Python(MCP) | unknown | unknown | unknown | yes(有 schema 的 MCP 起课服务) | unknown | fair(glama 有 schema 文档) | 50 | no | MCP 形态适合接 Agent,不适合做平台内部确定性引擎;作者 Lee JungHoon |
| wuunicorn/MCPliuren | https://glama.ai/mcp/servers/wuunicorn/MCPliuren | Python(MCP) | unknown | unknown | unknown | unknown | unknown | poor | 45 | no | 同为 MCP,信息少 |
| dglijin-oss/liuren-skill | https://github.com/dglijin-oss/liuren-skill | Skill(Markdown/脚本) | unknown | unknown | unknown | partial(AgentSkill 形态,需核查是否纯 Prompt;OpenClaw 生态) | unknown | fair | 49 | no | Skill 只是流程封装,不能当确定性引擎;同作者还有 chinese-metaphysics-skills 合集 |
| Nevery-qiao/claude-code-skills | https://github.com/Nevery-qiao/claude-code-skills | Skill | unknown | unknown | unknown | partial("六壬神课排盘工具-数字排盘",数字起课,是否纯 Prompt 待查) | unknown | poor | 38 | no | Claude Code Skills 形态 |
| da-liuren(npm) | https://www.npmjs.com/package/da-liuren | JavaScript | unknown | unknown | unknown | unknown | unknown | poor | 40 | no | npm 存在,内容与维护状态未知 |
| liuren-ts-lib(npm) | https://www.npmjs.com/package/liuren-ts-lib | TypeScript | unknown | unknown | unknown | unknown | unknown | poor | 35 | no | npm 页带 ⚠️ 标记(疑似废弃/警示),不可用 |
| tobeornottoer/Zhouyi-Divination-System-Source-Code | https://github.com/tobeornottoer/Zhouyi-Divination-System-Source-Code | JavaScript | unknown | unknown | unknown(无许可证声明,来源疑似源码转卖打包,商用风险高) | claims yes(宣称含大六壬等全套,API Ready) | unknown | fair | 46 | no | 账户/描述风格为"源码打包"型,代码质量与来源不可信,不建议引入 |
| zhangfan3765/csp | https://github.com/zhangfan3765/csp | C++ | unknown | unknown | unknown | no(README 明示大六壬"计划支持",尚未实现) | unknown | poor | 30 | no | 排除 |
| Sneezry/XiaoLiuRen-MCP、@iflow-mcp/xiaoliuren-mcp | https://glama.ai/mcp/servers/Sneezry/XiaoLiuRen-MCP | Python/TS | unknown | unknown | unknown | —(小六壬,非大六壬) | unknown | poor | — | no | 体系不同(小六壬≠大六壬),排除 |

> 注:quality_score = 0.20×热度 + 0.25×完整度 + 0.20×代码质量 + 0.15×文档 + 0.10×活跃度 + 0.10×许可证(各子项 0-100)。因本环境沙箱无外网、web 快照未暴露 star/commit/license 精确值,`stars/last_update/license` 一律按"unknown(待核实)"处理,热度子项按社区信号(收录站点数、讨论帖热度)定性给分;license 子项因全部未能核实统一给 50 分,实际商用前必须逐一核实。

---

## 三、Top 2 候选详细评估

### 1. Brhiza/mingyu —— 首选 V1 蓝本(推荐)

- **确定性**:README 目录树明确 `src/divination/ # 占卜算法(六爻/奇门/六壬/梅花等)` 与 `core/ # mingyu-core 独立算法包(发布到 npm)`,说明大六壬是**真实算法实现**而非 Prompt;作者在 [dev.to](https://dev.to/eliofbm/your-ai-fortune-teller-was-making-things-up-so-we-took-the-math-away-from-the-model-9n9) 专门撰文阐述"把数学从模型手里拿走",与本项目 PROJECT_SPEC 的 P0 原则(LLM 永不负责干支/四课三传等确定性计算)完全同构。
- **完整度**:覆盖天地盘/四课/三传/六亲/月将/贵人/旬空/年命等完整大六壬要素的可能性高(多体系引擎中六壬为一级模块),但**具体到九宗门、贵人昼夜起法、月将中气定法等细节是否全部实现、与哪一派一致,需 clone 后逐项核对**——这是选型的关键验证动作。
- **风险**:① 许可证与 star 数本次无法联网核实,若最终 license 为 GPL 或缺失则需降级为"算法参考"而非"直接依赖";② 是"多体系大一统"项目,剥离 liuren 模块时需注意其依赖(datetime/农历/节气库)与自有 schema 的耦合。
- **集成建议**:以 npm 包或源码抽离方式取其 liuren 算法,输出映射到 fate-platform 自己的 Method Schema(`packages/schemas`),与解释层完全解耦。

### 2. banderzhm/ZhouYiLab —— 算法交叉验证参考

- **确定性**:README 给出明确引擎级 API(`DaLiuRenEngine::pai_pan(2024,10,13,14)` 公历、农历双入口),是**面向计算**的 C++ 玄学引擎,大六壬排盘真实存在,而非 UI Demo。
- **价值**:纯计算引擎、无 LLM/前端耦合,抽取其起课逻辑(干支换算→月将→天地盘→四课→九宗门→三传→六亲→旬空)作为**独立实现的对拍参考**最合适;尤其适合对 mingyu 版本做差异比对(流派分歧点:贵人起法、涉害取法、昴星/别责细节)。
- **短板**:C++ 与 Web 栈(本项目为 TS)异构,不能直接依赖,只能人工翻译/对照;C++ 侧文档与测试覆盖未知,代码质量评分保守。
- **结论**:不入选 V1 引擎,但建议 clone 后与 mingyu 结果做 golden test 双源对拍,显著提升排盘正确性置信度。

---

## 四、技术路线建议(生态不成熟前提)

1. **V1:自研 TS 排盘引擎,以 mingyu 为蓝本,不直接依赖外部不成熟库**。步骤:
   - 先 clone `Brhiza/mingyu` 核实:① LICENSE 文件(商用许可)、② `src/divination` 中 liuren 实现要素清单(天地盘/四课/三传/六亲/月将/贵人/旬空/年命)、③ 其农历/节气依赖(月将与节气强相关,建议直接复用成熟农历库如 `lunar-typescript`)。
   - 许可证可商用(首选 MIT/Apache/BSD):以 npm 依赖或源码抽离方式集成,在 `packages/method-core` 之上实现 `liuren` Method Adapter,输出结构化盘面(四课三传九宗门结果),解释交给既有 Harness+Skill 层。
   - 许可证不满足:严格参考 mingyu 的**数据结构与算法流程**(算法思想不受版权保护,但勿逐行复制),自行实现。
2. **流派定版**:排盘前先冻结算法口径——贵人(甲戊庚牛羊/昼贵夜贵起法)、月将(中气定将 vs 节气定将)、九宗门(贼克/比用/涉害/遥克/昴星/别责/八专/返吟/伏吟)的判定细节写成 ADR,防止解释层与排盘层口径漂移。
3. **验证体系**:复用项目已有的 `tests/golden`,用权威在线排盘(元亨利贞等)与 mingyu/ZhouYiLab 双源生成百例 golden fixture(含返吟/伏吟/八专等特例),排盘输出必须 100% 对拍通过再进入 MVP。
4. **不建议**:直接采用任何 AgentSkill/MCP 形态(liuren-skill、mcp-liuren 等)作为引擎——它们是流程封装,确定性不可控;也不建议采用无许可证的"源码打包"仓库(tobeornottoer 等)。
5. **跟进动作**:环境恢复联网后,对 mingyu、ZhouYiLab、kinliuren、taibu 四个仓库执行 `git ls-remote` + GitHub API,回填本表的 stars/last_update/license 三列,并确认 mingyu 的 LICENSE。

---

## 五、参考来源

- [Brhiza/mingyu — GitHub](https://github.com/Brhiza/mingyu)
- [Your AI fortune teller was making things up — so we took the math away from the model — dev.to](https://dev.to/eliofbm/your-ai-fortune-teller-was-making-things-up-so-we-took-the-math-away-from-the-model-9n9)
- [banderzhm/ZhouYiLab — GitHub](https://github.com/banderzhm/ZhouYiLab)
- [zolagz/daliuren_ok — GitHub](https://github.com/zolagz/daliuren_ok)
- [kinliuren — PyPI](https://pypi.org/project/kinliuren/0.0.9.7/)
- [hhszzzz/taibu — GitHub](https://github.com/hhszzzz/taibu)
- [dglijin-oss/liuren-skill — GitHub](https://github.com/dglijin-oss/liuren-skill)
- [molpass/mcp-liuren — glama](https://glama.ai/mcp/servers/molpass/mcp-liuren)
- [Linux DO:【开源】大家一起赛博算命](https://linux.do/t/topic/1890743/2)
- [Linux DO:命盘占卜起卦计算 MCP 分享](https://linux.do/t/topic/1329574/20)
