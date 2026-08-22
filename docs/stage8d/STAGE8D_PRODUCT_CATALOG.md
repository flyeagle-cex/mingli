# Product Catalog(§16-§19)

- PurchasableProduct ≠ UsageProduct(8-C):可购买 SKU vs 服务消费;
- SKU:CREDIT_SMALL(¥10.00/100 credits)、CREDIT_MEDIUM(¥25.00/300)、MEMBER_30D(¥15.00)、MEMBER_90D(¥38.00)—— 定价为可配置占位,上线前由产品确认;
- 版本化:UNIQUE(id, version);订单保存 displayName/amountMinor/currency/benefit_snapshot 快照(§18);
- 服务端定价:客户端只提交 SKU;实测客户端伪造 price/credits 被忽略(§19/§133);
- 金额:整数 minor units(分),绝不浮点(§20)。
