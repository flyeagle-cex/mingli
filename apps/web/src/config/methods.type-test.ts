/**
 * Product Method Config 编译期类型测试(tsc 验证,随 apps/web typecheck 执行)
 *
 * Schema Review Gate 要求(见 SCHEMA_REVIEW_GATE_REPORT.md §Type Validation):
 *   - Test 3:V1 Active 数量 = 6
 *   - Test 1:每个 Active 方法 id 均可由核心 Schema MethodId 表达
 *   - Test 4:liuren 不是 V1 Active(产品状态 coming-soon)
 * 本文件只含类型断言,无运行时逻辑;运行时断言见 config/methods.test.ts(CI/vitest)。
 */

/* eslint-disable @typescript-eslint/no-unused-vars -- 编译期类型断言 fixture:类型别名仅用于触发 tsc 校验,无需运行时使用 */
import type { MethodId } from '@fate-platform/schemas';
import { ACTIVE_METHODS, COMING_SOON_METHODS } from './methods';

type Assert<T extends true> = T;

type ActiveTuple = typeof ACTIVE_METHODS;
type ComingSoonTuple = typeof COMING_SOON_METHODS;

/** Test 3:V1 Active = 6 */
type _ActiveCount = Assert<ActiveTuple['length'] extends 6 ? true : false>;

/** Test 1:Active 方法 id 均可由核心 Schema 表达 */
type _ActiveId = ActiveTuple[number]['id'];
type _AllActiveIdsInSchema = Assert<_ActiveId extends MethodId ? true : false>;

/** Test 4:liuren 不在 Active(仍在 Schema/coming-soon) */
type _NoLiurenActive = Assert<'liuren' extends _ActiveId ? false : true>;

/** 信息性:Coming Soon = 7(不要求全部可被 Schema 表达——它们不是 V1 Active) */
type _ComingSoonCount = Assert<ComingSoonTuple['length'] extends 7 ? true : false>;

export {};