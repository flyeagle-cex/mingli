/**
 * SqlDriver(Stage 8-A,§10)—— PostgreSQL 驱动接口
 * - 本环境无 pg 依赖(无网络):生产接入 = npm i pg + 实现 query();业务代码零改动;
 * - 参数化 SQL 唯一入口;禁止字符串拼接。
 */
export interface SqlRow { [column: string]: unknown }

export interface SqlDriver {
  /** 参数化查询($1,$2…) */
  query(sql: string, params?: unknown[]): Promise<SqlRow[]>;
  /** 多语句事务(回调式) */
  transaction<T>(fn: (q: (sql: string, params?: unknown[]) => Promise<SqlRow[]>) => Promise<T>): Promise<T>;
}

/** 进程级单例 driver 槽(启动时注入;缺省抛错,防静默降级) */
let current: SqlDriver | null = null;

export function setSqlDriver(driver: SqlDriver | null): void {
  current = driver;
}

export function getSqlDriver(): SqlDriver {
  if (!current) throw new Error('SqlDriver 未配置(PostgreSQL 集成 BLOCKED_BY_ENVIRONMENT:见 docs/stage8a/STAGE8A_DATABASE.md)');
  return current;
}

export function hasSqlDriver(): boolean {
  return current !== null;
}
