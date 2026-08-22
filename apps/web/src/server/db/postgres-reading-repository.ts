/**
 * PostgresReadingRepository(Stage 8-A,§10)—— 实现 ReadingRepository 接口(与 FileSystem 同语义)。
 * - 经 SqlDriver 持久化到 readings 表;快照 JSONB 原样保存(immutable truth,§12);
 * - interpretations 存 readings.interpretation;chat 追加 conversation(JSONB);
 * - 本环境无 pg 驱动:集成 BLOCKED_BY_ENVIRONMENT;契约测试经 MockDriver 执行(§59)。
 */
import type { ReadingRepository, PlatformReadingRecord, PlatformInterpretationRecord } from '@fate-platform/interpretation-core';
import { getSqlDriver } from './sql-driver.js';

export class PostgresReadingRepository implements ReadingRepository {
  async create(r: PlatformReadingRecord): Promise<PlatformReadingRecord> {
    await getSqlDriver().query(
      `INSERT INTO readings (id, method_id, chart_id, engine_version, schema_version, skill_version, knowledge_version,
        created_at, updated_at, normalized_input, chart, features, warnings, verification, version_audit, interpretation, conversation)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
       ON CONFLICT (id) DO NOTHING`,
      [r.readingId, r.methodId, r.chartId, r.engineVersion, r.schemaVersion, r.skillVersion, r.knowledgeVersion,
       r.createdAt, r.updatedAt, JSON.stringify(r.normalizedInput), JSON.stringify(r.chart), JSON.stringify(r.features),
       JSON.stringify(r.warnings), JSON.stringify(r.verification), r.versionAudit ? JSON.stringify(r.versionAudit) : null,
       r.interpretation ? JSON.stringify(r.interpretation) : null, JSON.stringify(r.conversation)],
    );
    return r;
  }
  async get(id: string): Promise<PlatformReadingRecord | null> {
    const rows = await getSqlDriver().query('SELECT * FROM readings WHERE id = $1 LIMIT 1', [id]);
    if (rows.length === 0) return null;
    return rowToReading(rows[0]);
  }
  async update(r: PlatformReadingRecord): Promise<PlatformReadingRecord> {
    await getSqlDriver().query(
      `UPDATE readings SET updated_at=$2, interpretation=$3, conversation=$4 WHERE id=$1`,
      [r.readingId, r.updatedAt, r.interpretation ? JSON.stringify(r.interpretation) : null, JSON.stringify(r.conversation)],
    );
    return r;
  }
  async appendInterpretation(readingId: string, i: PlatformInterpretationRecord): Promise<PlatformReadingRecord | null> {
    const reading = await this.get(readingId);
    if (!reading) return null;
    reading.interpretation = i.content;
    reading.updatedAt = new Date().toISOString();
    return this.update(reading);
  }
  async appendChatMessage(readingId: string, m: PlatformReadingRecord['conversation'][number]): Promise<PlatformReadingRecord | null> {
    const reading = await this.get(readingId);
    if (!reading) return null;
    reading.conversation.push(m);
    reading.updatedAt = new Date().toISOString();
    return this.update(reading);
  }
  async delete(id: string): Promise<boolean> {
    const rows = await getSqlDriver().query('DELETE FROM readings WHERE id = $1 RETURNING id', [id]);
    return rows.length > 0;
  }
}

function rowToReading(row: Record<string, unknown>): PlatformReadingRecord {
  const j = (v: unknown) => (typeof v === 'string' ? JSON.parse(v) : v);
  return {
    readingId: String(row.id),
    methodId: String(row.method_id),
    chartId: String(row.chart_id),
    engineVersion: String(row.engine_version),
    schemaVersion: String(row.schema_version),
    skillVersion: String(row.skill_version),
    knowledgeVersion: String(row.knowledge_version),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    normalizedInput: j(row.normalized_input) as Record<string, unknown>,
    chart: j(row.chart),
    features: j(row.features) as Record<string, unknown>,
    warnings: j(row.warnings) as string[],
    verification: j(row.verification) as Record<string, unknown>,
    versionAudit: row.version_audit ? (j(row.version_audit) as never) : undefined,
    interpretation: row.interpretation ? j(row.interpretation) : undefined,
    conversation: j(row.conversation) as never,
  };
}
