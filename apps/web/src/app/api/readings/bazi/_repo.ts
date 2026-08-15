/** 共享 bazi repository + runtime(route 间复用;§WP-A 生产持久化) */
import { FileSystemReadingRepository, registerBaziRuntime } from '@fate-platform/interpretation-core';
import { join } from 'node:path';

export const baziRepo = new FileSystemReadingRepository(join(process.cwd(), '.data', 'readings'));
registerBaziRuntime();
