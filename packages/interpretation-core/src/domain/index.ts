/**
 * 领域解读层(Stage 5-C;纯 TS)
 */
export * from './intent.js';
export * from './features.js';
export * from './relationship.js';export * from './relationship-chat.js';export * from './runtime.js';
export * from './bazi-relationship-domain.js';

// 内置 Domain 自动注册(幂等;route/script import 即生效)
import { registerBaziRelationshipDomain } from './bazi-relationship-domain.js';
registerBaziRelationshipDomain();