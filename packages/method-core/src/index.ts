export * from './adapter.js';
export * from './errors.js';
export * from './router.js';
export * from './mock-adapter.js';
export * from './calculator-tool.js';
export * from './bazi/index.js';
export * from './astrology/index.js';
export * from './liuren/index.js';
export * from './location/index.js';
export * from './five-elements.js';
export { calculateTarotFortuneChart } from './tarot/fortune-chart.js';
export { calculateMeihuaFortuneChart } from './meihua/fortune-chart.js';
export * from './tarot/index.js';
export * from './meihua/index.js';
/** 引擎包加载即注册 bazi Adapter(确定性 Calculator;见 ADR-009) */
export { registerBaziAdapter };
import { registerBaziAdapter } from './bazi/index.js';
registerBaziAdapter();
/** Stage 6-A:注册 astrology Adapter(第二 Method,§53) */
import { registerAstrologyAdapter } from './astrology/index.js';
registerAstrologyAdapter();
/** Stage 6-E:注册 liuren Adapter(第三 Method) */
import { registerLiurenAdapter } from './liuren/index.js';
registerLiurenAdapter();