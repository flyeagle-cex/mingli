/**
 * Product Method Config 编译期类型测试(Stage 6-H 修订)
 *
 * - Test 3:V1 production 数量 = 5
 * - Test 1:每个 production 方法 id 均可由核心 Schema MethodId 表达
 * - Test 4:liuren/meihua 为 production(6-E/6-G)
 * 本文件只含类型断言,无运行时逻辑;运行时断言见 config/methods.test.ts。
 */

/* eslint-disable @typescript-eslint/no-unused-vars -- 编译期类型断言 fixture */
import type { MethodId } from '@fate-platform/schemas';
import { PRODUCTION_METHODS, COMING_SOON_METHODS } from './methods';

type Assert<T extends true> = T;

type ProductionTuple = typeof PRODUCTION_METHODS;
type ComingSoonTuple = typeof COMING_SOON_METHODS;

/** Test 3:V1 production = 5 */
type _ProductionCount = Assert<ProductionTuple['length'] extends 5 ? true : false>;

/** Test 1:production 方法 id 均可由核心 Schema 表达 */
type _ProductionId = ProductionTuple[number]['id'];
type _AllProductionIdsInSchema = Assert<_ProductionId extends MethodId ? true : false>;

/** Test 4:liuren 与 meihua 为 production */
type _LiurenProduction = Assert<'liuren' extends _ProductionId ? true : false>;
type _MeihuaProduction = Assert<'meihua' extends _ProductionId ? true : false>;

/** 信息性:Coming Soon 数量(8) */
type _ComingSoonCount = Assert<ComingSoonTuple['length'] extends 8 ? true : false>;

export {};