/**
 * Method Interpretation Capabilities(Stage 6-K,WP-B,§9-10)
 * 每个 Method 的能力注册表:Topic 支持 + 子能力支持。
 * 未支持的能力必须被 Capability Boundary 拦截,不得由 LLM 填补(§11)。
 */
import type { TopicId } from './topic-router.js';

export interface MethodInterpretationCapabilities {
  methodId: 'bazi' | 'liuren' | 'meihua';
  topics: Record<TopicId, boolean>;
  subcapabilities: {
    /** 具体应期/时间判断(§10/§36) */
    timing: boolean;
    yingqi: boolean;
    shensha: boolean;
    /** 六亲(大六壬:官鬼/父母/兄弟/妻财/子孙) */
    liuqin: boolean;
    dayun: boolean;
    /** 流年/流月 */
    transit: boolean;
    /** 旬空 */
    xunkong: boolean;
    /** 三传天将 */
    generals: boolean;
  };
}

export const METHOD_CAPABILITIES: Record<'bazi' | 'liuren' | 'meihua', MethodInterpretationCapabilities> = {
  bazi: {
    methodId: 'bazi',
    topics: { general: true, study: true, career: true, wealth: true, relationship: true },
    subcapabilities: {
      timing: false, yingqi: false, shensha: false, liuqin: false,
      dayun: true, transit: true, xunkong: false, generals: false,
    },
  },
  liuren: {
    methodId: 'liuren',
    topics: { general: true, study: true, career: true, wealth: true, relationship: true },
    subcapabilities: {
      timing: false, yingqi: false, shensha: false, liuqin: true,
      dayun: false, transit: false, xunkong: true, generals: true,
    },
  },
  meihua: {
    methodId: 'meihua',
    topics: { general: true, study: true, career: true, wealth: true, relationship: true },
    subcapabilities: {
      timing: false, yingqi: false, shensha: false, liuqin: false,
      dayun: false, transit: false, xunkong: false, generals: false,
    },
  },
};

/** 该 Method 是否支持某 Topic(§9) */
export function methodSupportsTopic(methodId: 'bazi' | 'liuren' | 'meihua', topic: TopicId): boolean {
  return METHOD_CAPABILITIES[methodId].topics[topic] === true;
}

/** 该 Method 是否支持某子能力 */
export function methodHasCapability(
  methodId: 'bazi' | 'liuren' | 'meihua',
  key: keyof MethodInterpretationCapabilities['subcapabilities'],
): boolean {
  return METHOD_CAPABILITIES[methodId].subcapabilities[key] === true;
}
