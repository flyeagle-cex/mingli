/**
 * ReadingRepository 工厂(Stage 8-B.4/8-B.10)—— 按存储后端选择实现。
 * - postgres:PostgresReadingRepository(共享单例,经 SqlDriver);
 * - filesystem:FileSystemReadingRepository(Stage 7 语义,开发/迁移源)。
 * Repository 契约由 interpretation-core 冻结;两实现同语义(verify-stage8b §契约)。
 */
import { join } from 'node:path';
import { FileSystemReadingRepository } from '@fate-platform/interpretation-core';
import type { ReadingRepository } from '@fate-platform/interpretation-core';
import { getStorageBackend } from './infra.js';
import { initInfrastructure } from './infra-bootstrap.js';
initInfrastructure();
import { PostgresReadingRepository } from './db/postgres-reading-repository.js';

let cached: ReadingRepository | null = null;

export function createReadingRepository(): ReadingRepository {
  if (cached) return cached;
  if (getStorageBackend() === 'postgres') {
    cached = new PostgresReadingRepository();
  } else {
    cached = new FileSystemReadingRepository(join(process.cwd(), '.data', 'readings'));
  }
  return cached;
}

export function readingRepositoryKind(): 'postgres' | 'filesystem' {
  return getStorageBackend();
}
