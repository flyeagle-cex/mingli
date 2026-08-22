/**
 * LLM Provider 接口 + DeepSeek 实现(§9/§113:最小抽象,一个 Provider,fetch 直连,不新增 SDK)
 * 密钥:server-side 环境(env DEEPSEEK_API_KEY 或 ~/.dsh/.credentials.yaml),不硬编码。
 * 另有 StubProvider(确定性 JSON,供 verify/eval 无网络运行)。
 */
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export interface ProviderMessage {
  role: 'system' | 'user';
  content: string;
}

export interface ProviderOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
}

export interface ProviderUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

/** Stage 8-C 计量边界:跨多次 provider 调用(repair/regen)累计真实用量 */
export function addProviderUsage(total: ProviderUsage, raw?: { promptTokens?: number; completionTokens?: number; totalTokens?: number }): ProviderUsage {
  if (!raw) return total;
  return {
    promptTokens: total.promptTokens + (raw.promptTokens ?? 0),
    completionTokens: total.completionTokens + (raw.completionTokens ?? 0),
    totalTokens: total.totalTokens + (raw.totalTokens ?? 0),
  };
}

export interface ProviderResult {
  text: string;
  model: string;
  latencyMs: number;
  rawUsage?: ProviderUsage;
}

export interface LlmProvider {
  readonly name: string;
  complete(messages: ProviderMessage[], options?: ProviderOptions): Promise<ProviderResult>;
}

/** 读取 DeepSeek 密钥(env 优先;回退 ~/.dsh/.credentials.yaml)。永不写入日志。 */
export function getDeepSeekApiKey(): string {
  const fromEnv = process.env.DEEPSEEK_API_KEY;
  if (fromEnv && fromEnv.length > 0) return fromEnv;
  try {
    const cred = readFileSync(join(homedir(), '.dsh', '.credentials.yaml'), 'utf8');
    const m = /DEEPSEEK_API_KEY\s*[:=]\s*(.+)/.exec(cred);
    if (m && m[1].trim().length > 0) return m[1].trim();
  } catch {
    /* ignore */
  }
  return '';
}

export const DEEPSEEK_BASE_URL = 'https://api.deepseek.com/chat/completions';
export const DEEPSEEK_DEFAULT_MODEL = 'deepseek-chat';

export class DeepSeekProvider implements LlmProvider {
  readonly name = 'deepseek';

  async complete(
    messages: ProviderMessage[],
    options: ProviderOptions = {},
  ): Promise<ProviderResult> {
    const key = getDeepSeekApiKey();
    if (!key) throw new Error('DEEPSEEK_API_KEY 未配置(server-side)');
    const started = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 60000);
    try {
      const res = await fetch(DEEPSEEK_BASE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
        body: JSON.stringify({
          model: options.model ?? DEEPSEEK_DEFAULT_MODEL,
          messages,
          temperature: options.temperature ?? 0.4,
          max_tokens: options.maxTokens ?? 1600,
          stream: false,
        }),
        signal: controller.signal,
      });
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`DeepSeek API ${res.status}: ${body.slice(0, 200)}`);
      }
      const rawText = await res.text();
      if (rawText.length > 200_000) throw new Error('LLM 响应超出大小上限');
      const data = JSON.parse(rawText) as {
        model?: string;
        choices?: Array<{ message?: { content?: string } }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
      };
      const text = data.choices?.[0]?.message?.content ?? '';
      if (!text) throw new Error('DeepSeek API 返回空内容');
      return {
        text,
        model: data.model ?? options.model ?? DEEPSEEK_DEFAULT_MODEL,
        latencyMs: Date.now() - started,
        rawUsage: data.usage
          ? {
              promptTokens: data.usage.prompt_tokens ?? 0,
              completionTokens: data.usage.completion_tokens ?? 0,
              totalTokens: data.usage.total_tokens ?? 0,
            }
          : undefined,
      };
    } catch (e) {
      if (controller.signal.aborted) throw new Error('LLM provider 超时');
      throw e;
    } finally {
      clearTimeout(timer);
    }
  }
}

export interface StubOptions {
  /** 注入的确定性响应(默认按计划生成合法响应) */
  respond?: (messages: ProviderMessage[]) => string;
}

/** 从 Prompt 的知识块提取合法 knowledge id(供 Stub 构造合法引用) */
function extractKnowledgeIds(messages: ProviderMessage[]): string[] {
  const system = messages.find((m) => m.role === 'system')?.content ?? '';
  const ids: string[] = [];
  for (const m of system.matchAll(/id: (bazi\.[a-z0-9.\-]+)/g)) ids.push(m[1]);
  return [...new Set(ids)];
}

/** 判断是否 Chat 请求(系统消息含 followUpSuggestions schema;解读 prompt 不含) */
function isChatRequest(messages: ProviderMessage[]): boolean {
  const system = messages.find((m) => m.role === 'system')?.content ?? '';
  return system.includes('followUpSuggestions');
}

/** 判断是否关系专题请求 */
function isRelationshipRequest(messages: ProviderMessage[]): boolean {
  const system = messages.find((m) => m.role === 'system')?.content ?? '';
  return system.includes('RELATIONSHIP FEATURES') || system.includes('relationship-reading');
}

/** 判断是否 Astrology 请求(§38:provider 仅按形状路由,不绑定 method 逻辑) */
function isAstrologyRequest(messages: ProviderMessage[]): boolean {
  const system = messages.find((m) => m.role === 'system')?.content ?? '';
  return system.includes('astrology') || system.includes('Natal Chart') || system.includes('DETERMINISTIC FEATURES');
}

/** 从 prompt 提取 knowledgeRefs(仅 allowedKnowledgeRefs 行,§32) */
function extractKnowledgeRefs(messages: ProviderMessage[]): string[] {
  const system = messages.find((m) => m.role === 'system')?.content ?? '';
  const line = system.split('\n').find((l) => l.startsWith('allowedKnowledgeRefs:'));
  if (!line) return [];
  const out: string[] = [];
  for (const m of line.matchAll(/bazi\.[a-z0-9.\-]+/g)) out.push(m[0]);
  return [...new Set(out)].slice(0, 6);
}

/** 从 prompt 提取 featureRefs(RELATIONSHIP FEATURES 块中的 - relationship. 行) */
function extractFeatureRefs(messages: ProviderMessage[]): string[] {
  const system = messages.find((m) => m.role === 'system')?.content ?? '';
  const out: string[] = [];
  for (const m of system.matchAll(/^- (relationship\.[a-z0-9.\-]+):/gm)) out.push(m[1]);
  return [...new Set(out)].slice(0, 6);
}

/** 默认 Stub 响应:基于实际上下文与请求 mode 构造合法 JSON(带 (Stub) 标记,不冒充真实 LLM) */
function defaultStubResponse(messages: ProviderMessage[]): string {
  const isChat = isChatRequest(messages);
  const isRel = isRelationshipRequest(messages);
  const isAst = isAstrologyRequest(messages);
  if (isChat && isAst) {
    // astrology chat:输出 chat 形状
    return JSON.stringify({
      message: '从这一传统解释框架看,这个象征组合可以作为一种反思视角……(Stub 演示,非真实 AI)。',
      evidenceRefs: [],
      followUpSuggestions: ['继续追问相关象征。'],
    }, null, 2);
  }
  if (isAst) {
    // astrology interpretation:输出 AstrologyInterpretation 形状
    const section = (key: string, title: string) => ({
      key, title, content: '从这一传统解释框架看……(Stub 演示,非真实 AI)。',
      featureIds: [], ruleIds: [], chartRefs: [],
    });
    return JSON.stringify({
      method: 'astrology', chartId: 'stub', mode: 'concise',
      summary: section('summary', '核心摘要'),
      identity: [section('identity-0', '核心自我')],
      limitations: ['传统框架下的象征性观察,不构成现实预测。'],
      warnings: [],
    }, null, 2);
  }
  if (isChat && isRel) {
    // 关系专题聊天:返回聊天形状(消息中不带禁止表达)
    const ids = extractKnowledgeIds(messages);
    const allowed = ids.slice(0, 3);
    return JSON.stringify({
      message: '从该传统体系的解释框架看,您的日支观察位置与四柱结构关系可供参考……(Stub 演示回答,非真实 AI)。',
      knowledgeRefs: allowed,
      followUpSuggestions: ['可以继续追问相处方式。', '哪一年更值得关注?'],
    }, null, 2);
  }
  if (isRel) {
    const featureRefs = extractFeatureRefs(messages);
    const knowledgeRefs = extractKnowledgeRefs(messages);
    const section = (key: string, title: string, refs: string[]) => ({
      key, title, content: '从该传统体系的解释框架看……(Stub 演示,非真实 AI)。',
      chartRefs: ['fourPillars.day'], featureRefs: refs, knowledgeRefs,
    });
    return JSON.stringify({
      version: 'bazi-relationship@0.1.0', method: 'bazi', domain: 'relationship', intent: 'general',
      overview: section('overview', '关系主题概览', featureRefs.slice(0, 2)),
      relationshipIndicators: section('relationshipIndicators', '关系特征', featureRefs.slice(0, 2)),
      currentCycle: section('currentCycle', '当前大运背景', []),
      timingOverview: section('timingOverview', '时间窗口说明', []),
      limitations: ['传统框架下的象征性观察,不构成现实预测。'],
    }, null, 2);
  }
  if (isChat) {
    const ids = extractKnowledgeIds(messages);
    const allowed = ids.slice(0, 3);
    const chartRef = 'fourPillars.day';
    return JSON.stringify({
      message: '从该传统体系的解释框架看……(Stub 演示回答,非真实 AI)。',
      chartRefs: [chartRef],
      knowledgeRefs: allowed,
      followUpSuggestions: ['你可以继续追问相关概念。'],
    }, null, 2);
  }
  const ids = extractKnowledgeIds(messages);
  const all = messages.map((m) => m.content).join('\n');
  const mode: 'simple' | 'detailed' | 'learning' = all.includes('学习模式') ? 'learning' : all.includes('详细解读') ? 'detailed' : 'simple';
  const hasDayun = all.includes('dayun:') && !all.includes('gender 缺失');
  const pick = (pref: string) => ids.find((id) => id.startsWith(pref)) ?? ids[0] ?? 'bazi.basics.bazi';
  const section = (key: string, title: string, content: string, chartRefs: string[], pref: string) => ({
    key, title, content,
    chartRefs,
    knowledgeRefs: [pick(pref)].filter(Boolean),
  });
  const out: Record<string, unknown> = {
    version: 'bazi-interpretation@0.1.0',
    method: 'bazi',
    mode,
    summary: section('summary', '核心摘要', '从该传统体系的解释框架看,你的四柱结构呈现出……(Stub 演示内容,非真实 AI)', ['fourPillars.day', 'fiveElements', 'tenGods'], 'bazi.basics.four-pillars'),
    selfUnderstanding: section('selfUnderstanding', '自我观察', '……(Stub 演示内容,非真实 AI)', ['tenGods'], 'bazi.basics.day-master'),
    suggestions: section('suggestions', '行动建议', '可以把更明确的计划与复盘作为一个自我观察方向。', ['tenGods'], 'bazi.basics.wuxing'),
    limitations: ['传统命理体系的文化性描述,不构成科学判断或命运结论。'],
    warnings: ['(Stub 模式,非真实 LLM 输出)'],
  };
  if (mode !== 'simple') {
    out.relationships = section('relationships', '人际互动', '……(Stub 演示内容,非真实 AI)', ['tenGods'], 'bazi.shishen.');
    if (hasDayun) {
      out.currentCycle = section('currentCycle', '当前大运的传统观察角度', '当前大运数据来自尚在继续独立验证中的排盘模块,表述非绝对(Stub 演示内容,非真实 AI)', ['dayun.direction', 'dayun.startAge'], 'bazi.dayun.');
    }
  }
  return JSON.stringify(out, null, 2);
}/** StubProvider:确定性 JSON 响应(测试/离线 eval;不调用真实模型;输出带 (Stub) 标记) */
export class StubProvider implements LlmProvider {
  readonly name = 'stub';
  private opts: StubOptions;

  constructor(opts: StubOptions = {}) {
    this.opts = opts;
  }

  async complete(
    messages: ProviderMessage[],
    options: ProviderOptions = {},
  ): Promise<ProviderResult> {
    const started = Date.now();
    const text = this.opts.respond ? this.opts.respond(messages) : defaultStubResponse(messages);
    return { text, model: 'stub-model', latencyMs: Date.now() - started };
  }
}

export { defaultStubResponse };