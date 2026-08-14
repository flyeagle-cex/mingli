import { describe, expect, it } from 'vitest';
import {
  ACTIVE_METHODS,
  COMING_SOON_METHODS,
  ALL_PRODUCT_METHODS,
  getMethodsBySide,
  getProductMethod,
  isActiveMethod,
} from './methods';

/**
 * Product Method Config 测试
 *
 * 验证 V1 产品方法范围:
 * - Active = 6(东方 4 + 西方 2)
 * - liuren 不得为 V1 Active(虽有 Schema/Mock 基础)
 * - coming-soon 方法不产生 Active CTA
 */

describe('Product Method Configuration', () => {
  it('Active 方法数量为 6', () => {
    expect(ACTIVE_METHODS).toHaveLength(6);
  });

  it('东方 Active 为 4', () => {
    const east = ACTIVE_METHODS.filter((m) => m.side === 'east');
    expect(east).toHaveLength(4);
    expect(east.map((m) => m.id)).toEqual(['bazi', 'ziwei', 'liuyao', 'qimen']);
  });

  it('西方 Active 为 2', () => {
    const west = ACTIVE_METHODS.filter((m) => m.side === 'west');
    expect(west).toHaveLength(2);
    expect(west.map((m) => m.id)).toEqual(['astrology', 'tarot']);
  });

  it('liuren 不得处于 active V1', () => {
    const liuren = getProductMethod('liuren');
    expect(liuren).toBeDefined();
    expect(liuren?.status).toBe('coming-soon');
    expect(isActiveMethod('liuren')).toBe(false);
  });

  it('所有 coming-soon 方法不可生成 Active CTA', () => {
    for (const method of COMING_SOON_METHODS) {
      expect(method.status).toBe('coming-soon');
      expect(isActiveMethod(method.id)).toBe(false);
      expect(isActiveMethod(method.slug)).toBe(false);
    }
  });

  it('所有 active 方法均可路由且含必需字段', () => {
    for (const method of ACTIVE_METHODS) {
      expect(method.slug).toBeTruthy();
      expect(method.name).toBeTruthy();
      expect(method.tagline).toBeTruthy();
      expect(method.inputType).toMatch(/^(birth|question)$/);
      expect(method.suitableFor.length).toBeGreaterThan(0);
    }
  });

  it('CR-001 后全部 V1 Active 方法均可被核心 Schema 表达(schemaSupported = true)', () => {
    for (const method of ACTIVE_METHODS) {
      expect(method.schemaSupported).toBe(true);
    }
  });

  it('getMethodsBySide 返回 active 与 comingSoon 分组', () => {
    const east = getMethodsBySide('east');
    expect(east.active).toHaveLength(4);
    expect(east.comingSoon.length).toBeGreaterThan(0);
    const west = getMethodsBySide('west');
    expect(west.active).toHaveLength(2);
    expect(west.comingSoon.length).toBeGreaterThan(0);
  });

  it('ALL_PRODUCT_METHODS 包含 active 与 coming-soon 全部方法', () => {
    expect(ALL_PRODUCT_METHODS).toHaveLength(
      ACTIVE_METHODS.length + COMING_SOON_METHODS.length,
    );
    // id 唯一
    const ids = ALL_PRODUCT_METHODS.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});