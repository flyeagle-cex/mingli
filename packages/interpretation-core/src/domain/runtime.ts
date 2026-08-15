/**
 * Domain Runtime(Stage 6-0 V2) — 平台级 Domain 契约与注册表
 *
 * 目标(§9-13/§15/§19-23/§46):第二个 Method 的 Domain 不应重写这些基础设施。
 * - MethodDomain 契约:identity / intent / features lifecycle / planner 范围 / knowledge / skill / chat;
 * - DomainRegistry:methodId.domainId → MethodDomain;
 * - contextual intent resolution:current message + recent conversation + activeDomain(§18-19);
 * - lazy domain enrichment:ensureDomainOnSession(session, domainKey)(§20/§23);
 * - canonical session:Domain 只 enrich 同一 session,禁止建第二套(§21)。
 *
 * 禁止(§4/§14):不做 UniversalMetaphysicsEngine;不同 Method 同名 Domain 不共用算法;
 * Domain Features 必须 deterministic(§24),LLM 不产生。
 */
import type { ReadingSession } from '../session.js';
import type { LlmProvider } from '../provider.js';
import type { GroundedChatResponse } from '../chat.js';

/** 域意图解析结果(§19):resolved domain + subintent */
export interface DomainIntentResolution {
  domainKey: string | null;
  subintent: string;
}

/** Domain Chat 结果(与 GroundedChatResponse 兼容) */
export interface DomainChatResult {
  response: GroundedChatResponse;
  subintent: string;
  guardHits: string[];
}

/**
 * MethodDomain 契约(§12 概念,非机械照抄)。
 * 泛型:TChart=方法盘面;TFeatures=域特征;TPlan=域计划。
 */
export interface MethodDomain<TChart = unknown, TFeatures = unknown, TPlan = unknown> {
  /** 域身份 = 'methodId.domainId'(§15),如 'bazi.relationship' / 'probe.topic-x' */
  key: string;
  methodId: string;
  domainId: string;
  /** 确定性意图路由(§16-19):返回是否属于本域 + 子意图 */
  classifyIntent(message: string, history: string[]): { isDomain: boolean; subintent: string };
  /** 域特征提取:deterministic(§24/§25) */
  extractFeatures(chart: TChart, knowledgeContext: unknown): TFeatures;
  /** 懒加载挂载:把 features 挂到 session.domains[key](§20/§23) */
  ensureOnSession(session: ReadingSession<TChart>): void;
  /** 域聊天(模板短路 + LLM + 域守卫,§46) */
  chat(session: ReadingSession<TChart>, message: string, deps: { provider?: LlmProvider; knowledgeBase?: unknown }): Promise<DomainChatResult>;
  /** 知识主题偏好(§29):buildKnowledgeContext preferTopics */
  knowledgeTopics?: string[];
  /** Skill 标识(§32):'method/purpose' 如 'bazi/relationship-reading' */
  skillId: string;
  /** 域解释(可选;interpret 级入口) */
  interpret?: (input: { chart: TChart; question?: string; knowledgeBase?: unknown; provider?: LlmProvider }) => Promise<unknown>;
}

/** Domain Registry(§13):轻量注册表,不做 God Object(§42) */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const registry = new Map<string, MethodDomain<any, any, any>>();

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function registerDomain(domain: MethodDomain<any, any, any>): void {
  registry.set(domain.key, domain);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getDomain(methodId: string, domainId: string): MethodDomain<any, any, any> | undefined {
  return registry.get(methodId + '.' + domainId);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getDomainByKey(key: string): MethodDomain<any, any, any> | undefined {
  return registry.get(key);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function listDomains(): MethodDomain<any, any, any>[] {
  return [...registry.values()];
}

/**
 * Contextual Intent Resolution(§18-19):current message + recent conversation → resolved domain + subintent。
 * 遍历已注册 Domain,首个命中者胜;无命中 → 通用意图(由调用方 fallback)。
 * 历史语境:即使当前消息无域关键词,若最近对话属于某域且当前是追问(为什么/那/所以等),沿用该域。
 */
export function resolveDomainIntent(
  methodId: string,
  message: string,
  history: string[] = [],
  activeDomainKeys: string[] = [],
): DomainIntentResolution {
  const domains = [...registry.values()].filter((d) => d.methodId === methodId || d.methodId === '*');
  // 1) 当前消息显式命中
  for (const d of domains) {
    const r = d.classifyIntent(message, history);
    if (r.isDomain) return { domainKey: d.key, subintent: r.subintent };
  }
  // 2) 历史语境:当前是追问且最近一轮属于已激活域
  const followUp = /^(为什么|那|那为什么|所以|具体|然后|再|那这|这是为什么|为什么是)/.test(message.trim());
  if (followUp && activeDomainKeys.length > 0) {
    const lastKey = activeDomainKeys[activeDomainKeys.length - 1];
    const lastDomain = registry.get(lastKey);
    if (lastDomain) {
      const r = lastDomain.classifyIntent(message, history);
      return { domainKey: lastDomain.key, subintent: r.subintent || 'follow-up' };
    }
  }
  return { domainKey: null, subintent: 'GENERAL' };
}

/**
 * Lazy Domain Enrichment(§20/§23):domain 未挂载则现算 features 挂到同一 canonical session。
 * 保留 Stage 5-C Hotfix 成功模式:普通排盘 → 用户突问域问题 → intent 检测 → 懒生成 → 同一 session。
 */
export function ensureDomainOnSession<TChart>(session: ReadingSession<TChart>, domainKey: string): void {
  const domain = registry.get(domainKey);
  if (!domain) throw new Error('unknown domain: ' + domainKey);
  domain.ensureOnSession(session);
}

/** 域是否已挂载 */
export function hasDomainOnSession(session: ReadingSession, domainKey: string): boolean {
  return Boolean(session.domains[domainKey]);
}

/**
 * Domain-aware Chat Dispatch(§46/§47 冻结):
 * contextual intent → resolve domain → ensure domain → dispatch。
 * 不再由 session.domainExists 单独决定(旧逻辑已淘汰)。
 * 返回 null 表示应走通用 chat。
 */
export async function dispatchDomainChat<TChart>(
  session: ReadingSession<TChart>,
  message: string,
  history: string[],
  deps: { provider?: LlmProvider; knowledgeBase?: unknown } = {},
): Promise<{ domainKey: string; subintent: string; result: DomainChatResult } | null> {
  const methodId = session.method;
  const activeKeys = Object.keys(session.domains);
  const resolution = resolveDomainIntent(methodId, message, history, activeKeys);
  if (!resolution.domainKey) return null;
  ensureDomainOnSession(session, resolution.domainKey);
  const domain = getDomainByKey(resolution.domainKey)!;
  const result = await domain.chat(session, message, deps);
  return { domainKey: resolution.domainKey, subintent: resolution.subintent, result };
}