import { describe, expect, it } from 'vitest';
import {
  PRODUCTION_METHODS,
  COMING_SOON_METHODS,
  ALL_PRODUCT_METHODS,
  getMethodsBySide,
  getProductMethod,
  isActiveMethod,
  isProductionMethod,
} from './methods';

/**
 * Product Method Config 测试(Stage 6-H 修订)
 *
 * 验证 V1 公开 MVP:
 * - production = 5(East 3 + West 2;Stage 6 五 MVP)
 * - liuren/meihua 为 production(6-E/6-G 已完成)
 * - ziwei/liuyao/qimen 为 coming-soon(无 runtime;§37)
 * - coming-soon 方法不产生 Active CTA
 */

describe('Product Method Configuration', () => {
  it('production 方法数量为 5', () => {
    expect(PRODUCTION_METHODS).toHaveLength(5);
  });

  it('东方 production 为 3', () => {
    const east = PRODUCTION_METHODS.filter((m) => m.side === 'east');
    expect(east).toHaveLength(3);
    expect(east.map((m) => m.id)).toEqual(['bazi', 'liuren', 'meihua']);
  });

  it('西方 production 为 2', () => {
    const west = PRODUCTION_METHODS.filter((m) => m.side === 'west');
    expect(west).toHaveLength(2);
    expect(west.map((m) => m.id)).toEqual(['astrology', 'tarot']);
  });

  it('liuren 与 meihua 为 production(6-E/6-G 完成)', () => {
    expect(isProductionMethod('liuren')).toBe(true);
    expect(isProductionMethod('meihua')).toBe(true);
    expect(getProductMethod('liuren')?.publicStatus).toBe('production');
    expect(getProductMethod('meihua')?.publicStatus).toBe('production');
  });

  it('ziwei/liuyao/qimen 为 coming-soon(未实现 runtime)', () => {
    for (const id of ['ziwei', 'liuyao', 'qimen']) {
      expect(getProductMethod(id)?.publicStatus).toBe('coming-soon');
      expect(isActiveMethod(id)).toBe(false);
    }
  });

  it('所有 coming-soon 方法不可生成 Active CTA', () => {
    for (const method of COMING_SOON_METHODS) {
      expect(method.publicStatus).toBe('coming-soon');
      expect(isActiveMethod(method.id)).toBe(false);
      expect(isActiveMethod(method.slug)).toBe(false);
    }
  });

  it('所有 production 方法均有 CTA 文案且可路由', () => {
    for (const method of PRODUCTION_METHODS) {
      expect(method.slug).toBeTruthy();
      expect(method.name).toBeTruthy();
      expect(method.tagline).toBeTruthy();
      expect(method.ctaLabel).toBeTruthy();
      expect(['birth', 'question']).toContain(method.inputType);
      expect(method.suitableFor.length).toBeGreaterThan(0);
      expect(isActiveMethod(method.slug)).toBe(true);
    }
  });

  it('全部 production 方法可被核心 Schema 表达', () => {
    for (const method of PRODUCTION_METHODS) {
      expect(method.schemaSupported).toBe(true);
    }
  });

  it('getMethodsBySide 返回 production 与 comingSoon 分组', () => {
    const east = getMethodsBySide('east');
    expect(east.active.map((m) => m.id)).toEqual(['bazi', 'liuren', 'meihua']);
    expect(east.comingSoon.length).toBeGreaterThan(0);
    const west = getMethodsBySide('west');
    expect(west.active.map((m) => m.id)).toEqual(['astrology', 'tarot']);
    expect(west.comingSoon.length).toBeGreaterThan(0);
  });

  it('ALL_PRODUCT_METHODS 包含全部方法且 id 唯一', () => {
    expect(ALL_PRODUCT_METHODS).toHaveLength(
      PRODUCTION_METHODS.length + COMING_SOON_METHODS.length,
    );
    const ids = ALL_PRODUCT_METHODS.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('无 production 方法标记 coming-soon(§8 反漂移)', () => {
    for (const method of PRODUCTION_METHODS) {
      expect(method.publicStatus).toBe('production');
    }
  });
});