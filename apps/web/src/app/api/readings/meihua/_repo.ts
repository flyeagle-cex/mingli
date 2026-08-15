/** 共享 meihua repository + runtime(route 间复用;§WP-A 生产持久化) */
import { FileSystemReadingRepository, registerMeihuaRuntime } from '@fate-platform/interpretation-core';
import { join } from 'node:path';

export const meihuaRepo = new FileSystemReadingRepository(join(process.cwd(), '.data', 'readings'));
registerMeihuaRuntime();
