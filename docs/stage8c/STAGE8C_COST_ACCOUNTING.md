# Model Token & Cost Accounting(Stage 8-C.8,ADR-027/028)

## 用户价 vs 内部成本(§28)

- 用户价 = 产品定价(pricing_versions;READING_STANDARD=5 / CHAT_FOLLOWUP=2 credits,versioned);
- 内部成本 = model_cost_versions(provider/model/input/output microunits;整数微单位,§34);
- 两者分离:token 成本不实时决定用户扣费。

## 计量(§32/§33)

- DeepSeek usage(prompt/completion/total tokens)经计量边界透传到 usage_records;
- 实测:interpret 真实记录 input_tokens=2856/output_tokens=1445;跨 repair/regen 调用累计;
- cost_status:ACTUAL(有官方价格)/ UNKNOWN(价格 CONFIG_REQUIRED)/ USAGE_METADATA_UNAVAILABLE(无 usage);绝不伪装 ACTUAL。

## 价格来源(§31)

- DeepSeek 价格不猜:seed 为 CONFIG_REQUIRED;部署方按官方价格 UPDATE model_cost_versions(cost_source='OFFICIAL_CONFIG')。
