/**
 * Method Router(Stage 0 冻结)
 * 方法包自注册,MVP 5 个方法映射。
 * 页面选择即绑定方法,路由不依赖模型猜测。
 */

import type { MethodAdapter } from './adapter.js';
import { UnsupportedMethodError } from './errors.js';

const registry = new Map<string, MethodAdapter>();

export function registerAdapter(adapter: MethodAdapter): void {
  registry.set(adapter.methodId, adapter);
}

export function getAdapter(methodId: string): MethodAdapter {
  const adapter = registry.get(methodId);
  if (!adapter) {
    throw new UnsupportedMethodError(methodId);
  }
  return adapter;
}

export function listAdapters(): MethodAdapter[] {
  return [...registry.values()];
}

export function hasAdapter(methodId: string): boolean {
  return registry.has(methodId);
}
