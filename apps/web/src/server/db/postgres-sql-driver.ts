/**
 * PostgresSqlDriver(Stage 8-B.2)—— 真实 PostgreSQL 驱动实现(经 node-postgres,零 ORM)。
 * - 实现 Stage 8-A 冻结的 SqlDriver 契约(query/transaction);参数化 SQL 唯一入口;
 * - 连接池复用(§34:禁止每查询新建连接);DML 行数经 RETURNING 行返回(契约兼容);
 * - 错误传播:抛原始驱动错误,由上层映射(§36:不向用户泄露 SQLSTATE/URL);
 * - shutdown:close() 供进程退出/测试 teardown 调用。
 */
import { Pool, PoolClient } from 'pg';
import type { SqlDriver, SqlRow } from './sql-driver.js';
import { getServerEnv } from '../env.js';

function normalizeRow(row: Record<string, unknown>): SqlRow {
  const out: SqlRow = {};
  for (const [k, v] of Object.entries(row)) {
    // timestamptz 驱动返回 Date → 统一 ISO 字符串(应用层契约)
    out[k] = v instanceof Date ? v.toISOString() : v;
  }
  return out;
}

export class PostgresSqlDriver implements SqlDriver {
  private readonly pool: Pool;

  constructor(url?: string) {
    const env = getServerEnv();
    this.pool = new Pool({
      connectionString: url ?? env.databaseUrl,
      ssl: env.databaseSsl ? { rejectUnauthorized: false } : undefined,
      max: env.databasePoolMax,
      connectionTimeoutMillis: env.databaseConnectTimeoutMs,
      idleTimeoutMillis: 30000,
    });
    // 空闲连接错误不得击穿进程(§8-B.14:结构化、脱敏日志)
    this.pool.on('error', (err) => {
      console.error(JSON.stringify({ scope: 'postgres-pool', event: 'idle_client_error', code: (err as { code?: string }).code ?? null }));
    });
  }

  async query(sql: string, params?: unknown[]): Promise<SqlRow[]> {
    const result = await this.pool.query(sql, params as never[]);
    return result.rows.map((r) => normalizeRow(r as Record<string, unknown>));
  }

  async transaction<T>(fn: (q: (sql: string, params?: unknown[]) => Promise<SqlRow[]>) => Promise<T>): Promise<T> {
    const client: PoolClient = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const q = async (sql: string, params?: unknown[]): Promise<SqlRow[]> => {
        const r = await client.query(sql, params as never[]);
        return r.rows.map((row) => normalizeRow(row as Record<string, unknown>));
      };
      const result = await fn(q);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      try { await client.query('ROLLBACK'); } catch { /* rollback 失败时保留原始错误 */ }
      throw err;
    } finally {
      client.release();
    }
  }

  /** readiness 探测(§8-B.11):SELECT 1,无敏感信息 */
  async ping(): Promise<boolean> {
    try {
      await this.pool.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
