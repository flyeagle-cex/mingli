/** 共享 tarot repository + runtime(route 间复用;§WP-A 生产持久化) */
import { FileSystemReadingRepository, registerTarotRuntime } from '@fate-platform/interpretation-core';
import { join } from 'node:path';

export const tarotRepo = new FileSystemReadingRepository(join(process.cwd(), '.data', 'readings'));
registerTarotRuntime();
