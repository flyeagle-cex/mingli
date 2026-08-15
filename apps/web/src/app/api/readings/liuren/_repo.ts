/** 共享 liuren repository + runtime(route 间复用;§WP-A 生产持久化) */
import { FileSystemReadingRepository, registerLiurenRuntime } from '@fate-platform/interpretation-core';
import { join } from 'node:path';

export const liurenRepo = new FileSystemReadingRepository(join(process.cwd(), '.data', 'readings'));
registerLiurenRuntime();
