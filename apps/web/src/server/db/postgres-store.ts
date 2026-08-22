/**
 * PostgresStore(Stage 8-A,§10)—— 与 JsonStore 同构的 Store 语义,经 SqlDriver 持久化。
 * 参数化 SQL;不实现业务逻辑(§9)。
 */
import { getSqlDriver } from './sql-driver.js';

export interface SqlStore<T extends { id: string }> {
  create(item: T): Promise<T>;
  get(id: string): Promise<T | null>;
  update(item: T): Promise<T>;
  delete(id: string): Promise<boolean>;
  list(): Promise<T[]>;
}

/** 通用 JSONB 表存储(幂等 create:ON CONFLICT DO NOTHING,§16) */
export class PostgresJsonStore<T extends { id: string }> implements SqlStore<T> {
  constructor(private readonly table: string, private readonly jsonColumn = 'payload') {}

  async create(item: T): Promise<T> {
    await getSqlDriver().query(
      'INSERT INTO ' + this.table + ' (id, ' + this.jsonColumn + ') VALUES ($1, $2) ON CONFLICT (id) DO NOTHING',
      [item.id, JSON.stringify(item)],
    );
    return item;
  }
  async get(id: string): Promise<T | null> {
    const rows = await getSqlDriver().query('SELECT ' + this.jsonColumn + ' FROM ' + this.table + ' WHERE id = $1 LIMIT 1', [id]);
    if (rows.length === 0) return null;
    const raw = (rows[0] as Record<string, unknown>)[this.jsonColumn];
    return (typeof raw === 'string' ? JSON.parse(raw) : raw) as T;
  }
  async update(item: T): Promise<T> {
    await getSqlDriver().query('UPDATE ' + this.table + ' SET ' + this.jsonColumn + ' = $2 WHERE id = $1', [item.id, JSON.stringify(item)]);
    return item;
  }
  async delete(id: string): Promise<boolean> {
    const rows = await getSqlDriver().query('DELETE FROM ' + this.table + ' WHERE id = $1 RETURNING id', [id]);
    return rows.length > 0;
  }
  async list(): Promise<T[]> {
    const rows = await getSqlDriver().query('SELECT ' + this.jsonColumn + ' FROM ' + this.table);
    return rows.map((r) => {
      const raw = (r as Record<string, unknown>)[this.jsonColumn];
      return (typeof raw === 'string' ? JSON.parse(raw) : raw) as T;
    });
  }
}
