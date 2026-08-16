/**
 * Location 解析模块(Stage 6-I / 6-J)
 * - chinese-cities:全国行政区 Resolver(数据来自 china-admin-data.ts);
 * - china-admin-seed:受控维护的种子数据(供 generate-china-admin.mjs);
 * 禁止在该层引入 LLM/网络 geocoder。
 */
export * from './chinese-cities.js';
export * from './china-admin-seed.js';
