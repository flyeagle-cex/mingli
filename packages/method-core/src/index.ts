export * from './adapter.js';
export * from './errors.js';
export * from './router.js';
export * from './mock-adapter.js';
export * from './calculator-tool.js';
export * from './bazi/index.js';
/** 引擎包加载即注册 bazi Adapter(确定性 Calculator;见 ADR-009) */
export { registerBaziAdapter };
import { registerBaziAdapter } from './bazi/index.js';
registerBaziAdapter();
