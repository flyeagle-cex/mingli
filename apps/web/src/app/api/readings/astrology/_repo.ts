/** 共享 astrology repository + runtime(route 间复用;§WP-A 生产持久化) */
import { FileSystemReadingRepository, registerAstrologyRuntime } from '@fate-platform/interpretation-core';
import { join } from 'node:path';

export const astrologyRepo = new FileSystemReadingRepository(join(process.cwd(), '.data', 'readings'));
registerAstrologyRuntime();
