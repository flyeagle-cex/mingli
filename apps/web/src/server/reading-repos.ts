/**
 * 所有 Method 的 ReadingRepository(用于跨 Method 查找/删除;§7-D)
 */
import type { ReadingRepository } from '@fate-platform/interpretation-core';
import { baziRepo } from '@/app/api/readings/bazi/_repo';
import { liurenRepo } from '@/app/api/readings/liuren/_repo';
import { meihuaRepo } from '@/app/api/readings/meihua/_repo';
import { astrologyRepo } from '@/app/api/readings/astrology/_repo';
import { tarotRepo } from '@/app/api/readings/tarot/_repo';

export function allMethodRepos(): ReadingRepository[] {
  return [baziRepo, liurenRepo, meihuaRepo, astrologyRepo, tarotRepo];
}
