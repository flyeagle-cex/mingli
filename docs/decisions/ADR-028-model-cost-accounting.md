# ADR-028:模型成本核算
状态:Accepted · 2026-08-22 · Stage 8-C

- model_cost_versions:provider/model/input/output 微单位(整数,§34);
- DeepSeek 价格不猜:CONFIG_REQUIRED 直到部署方配置官方价(§31);
- 真实 token usage 经计量边界透传(provider→interpret/chat→lifecycle 事件→usage_records);跨 repair/regen 累计;
- cost_status 区分 ACTUAL/UNKNOWN/USAGE_METADATA_UNAVAILABLE,绝不伪装(§33)。