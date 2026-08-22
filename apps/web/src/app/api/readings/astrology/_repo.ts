/** 共享 astrology repository + runtime(route 间复用;§WP-A 生产持久化;Stage 8-B.4:按存储后端选择实现) */
import { registerAstrologyRuntime } from '@fate-platform/interpretation-core';
import { createReadingRepository } from '@/server/reading-repo-factory';

export const astrologyRepo = createReadingRepository();
registerAstrologyRuntime();
