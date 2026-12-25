import type Database from 'better-sqlite3';
import type { CustomCommandInput, CustomCommandRow } from '@shared/types';

export class CommandRepository {
  constructor(private readonly db: Database.Database) {
    this.seedDefaults();
  }

  private seedDefaults(): void {
    const count = (this.db.prepare('SELECT COUNT(*) AS cnt FROM commands').get() as { cnt: number }).cnt;
    if (count > 0) return;

    const insert = this.db.prepare(`
      INSERT INTO commands (model_id, name, request_hex, header_hex, formula, risk_level, validated)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    insert.run(null, 'Ler tensão da bateria', 'ATRV', null, null, 'read', 1);
    insert.run(null, 'Ler VIN do veículo', '0902', null, null, 'read', 1);
    insert.run(null, 'RPM do motor (PID padrão)', '010C', null, '(256*A+B)/4', 'read', 1);
    insert.run(null, 'Reset de revisão (automático)', 'A DESCOBRIR', null, null, 'write_safe', 0);
  }

  listCommands(modelId?: number | null): CustomCommandRow[] {
    const rows = modelId
      ? (this.db
          .prepare(
            `SELECT id, model_id AS modelId, name, request_hex AS requestHex,
                    header_hex AS headerHex, formula, risk_level AS riskLevel, validated
             FROM commands WHERE model_id IS NULL OR model_id = ? ORDER BY id ASC`
          )
          .all(modelId) as (Omit<CustomCommandRow, 'validated'> & { validated: number })[])
      : (this.db
          .prepare(
            `SELECT id, model_id AS modelId, name, request_hex AS requestHex,
                    header_hex AS headerHex, formula, risk_level AS riskLevel, validated
             FROM commands ORDER BY id ASC`
          )
          .all() as (Omit<CustomCommandRow, 'validated'> & { validated: number })[]);

    return rows.map((r) => ({ ...r, validated: Boolean(r.validated) }));
  }

  getById(id: number): CustomCommandRow | null {
    const row = this.db
      .prepare(
        `SELECT id, model_id AS modelId, name, request_hex AS requestHex,
                header_hex AS headerHex, formula, risk_level AS riskLevel, validated
         FROM commands WHERE id = ?`
      )
      .get(id) as (Omit<CustomCommandRow, 'validated'> & { validated: number }) | undefined;

    return row ? { ...row, validated: Boolean(row.validated) } : null;
  }

  createCommand(input: CustomCommandInput): number {
    const info = this.db
      .prepare(
        `INSERT INTO commands (model_id, name, request_hex, header_hex, formula, risk_level, validated)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.modelId ?? null,
        input.name.trim(),
        input.requestHex.trim().toUpperCase(),
        input.headerHex?.trim().toUpperCase() || null,
        input.formula?.trim() || null,
        input.riskLevel,
        input.validated ? 1 : 0
      );
    return Number(info.lastInsertRowid);
  }
}
