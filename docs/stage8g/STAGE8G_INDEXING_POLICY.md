# Stage 8-G 索引策略(STAGE8G_INDEXING_POLICY)

> 三层防护:页级 metadata robots + X-Robots-Tag 头 + robots.txt。robots ≠ security(授权仍服务端)。

## 1. 公开 vs 私有矩阵

| 路径 | 状态 | 页级 robots | X-Robots-Tag | robots.txt |
|---|---|---|---|---|
| / /east /west /about | 公开 | 未设 | index(白名单) | allow |
| /learn* (hub/method/entry/glossary) | 公开 | 未设 | index | allow |
| /method/<production slug> | 公开 | 未设 | index | allow |
| /privacy /terms | 公开 | 未设 | index | allow |
| /account* | 私有 | index:false(部分) | noindex(blanket) | /account/ |
| /admin* | 私有 | index:false(部分) | noindex | /admin |
| /login /register | 私有 | 未设 | noindex | disallow |
| /pricing | 冻结 | index:false,follow:false | noindex | disallow |
| /share/<token> | 私有 | route meta noindex,nofollow | noindex,nofollow | /share/ |
| /api/* | API | — | noindex | /api/ |

## 2. 执行层(三道防线)

1. 页级 metadata robots(account/admin/pricing 显式;login/register 缺,靠下两层)。
2. X-Robots-Tag(next.config 全站 noindex + 白名单 index;头层双保险)。
3. robots.txt(disallow /account/ /admin /login /register /api/ /share/ /pricing)。

## 3. share NOINDEX 理由(§104)

- 分享页承载用户私有解读快照,不应成为搜索内容;有效页与 404 页均 noindex,nofollow。
- meta(noindex,nofollow)+ X-Robots-Tag(noindex, nofollow)双保险。

## 4. 动态 reading URL

- ?reading=<id> 与 /account/history 重开路径:客户端状态,永不进 sitemap,不产生索引变体。

## 5. robots ≠ security 说明

- robots.txt / meta robots / X-Robots-Tag 是「礼貌约定」,不阻止抓取或访问;
- 真实授权/私有数据保护仍由服务端鉴权(currentUser/canAccessReading/requireAdmin)负责。
