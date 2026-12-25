import type Database from 'better-sqlite3';
import type {
  BeforeAfterComparison,
  DiagnosticDtcItem,
  DiagnosticReportRow,
  DtcCatalogInfo
} from '@shared/types';

export class DiagnosticRepository {
  constructor(private readonly db: Database.Database) {}

  getCatalogEntry(code: string): DtcCatalogInfo | null {
    const row = this.db
      .prepare(
        `SELECT code, title_pt AS titlePt, severity, system_zone AS systemZone,
                point_3d_key AS point3dKey, causes_json AS causesJson, guided_steps_json AS guidedStepsJson
         FROM dtc_catalog WHERE code = ?`
      )
      .get(code.toUpperCase()) as
      | {
          code: string;
          titlePt: string;
          severity: 'critical' | 'warning' | 'info';
          systemZone: string | null;
          point3dKey: string | null;
          causesJson: string | null;
          guidedStepsJson: string | null;
        }
      | undefined;

    if (!row) return null;
    return {
      code: row.code,
      titlePt: row.titlePt,
      severity: row.severity,
      systemZone: row.systemZone,
      point3dKey: row.point3dKey,
      causes: row.causesJson ? (JSON.parse(row.causesJson) as string[]) : [],
      guidedSteps: row.guidedStepsJson ? (JSON.parse(row.guidedStepsJson) as string[]) : []
    };
  }

  saveDiagnosticSession(params: {
    vehicleId: number | null;
    transportId: string;
    adapterName: string | null;
    protocol: string | null;
    dtcs: DiagnosticDtcItem[];
  }): number {
    const tx = this.db.transaction(() => {
      const sessionInfo = this.db
        .prepare(
          `INSERT INTO sessions (vehicle_id, transport, adapter_id, protocol, started_at, ended_at)
           VALUES (?, ?, ?, ?, datetime('now'), datetime('now'))`
        )
        .run(params.vehicleId, params.transportId, params.adapterName, params.protocol);

      const sessionId = Number(sessionInfo.lastInsertRowid);
      const insertDtc = this.db.prepare(
        'INSERT INTO dtcs (session_id, code, status, freeze_frame_json) VALUES (?, ?, ?, ?)'
      );

      for (const dtc of params.dtcs) {
        insertDtc.run(
          sessionId,
          dtc.code,
          dtc.status,
          dtc.freezeFrame ? JSON.stringify(dtc.freezeFrame) : null
        );
      }

      return sessionId;
    });

    return tx();
  }

  listByVehicle(vehicleId: number): DiagnosticReportRow[] {
    const sessions = this.db
      .prepare(
        `SELECT id, vehicle_id AS vehicleId, transport, protocol, started_at AS startedAt
         FROM sessions WHERE vehicle_id = ? ORDER BY id DESC LIMIT 20`
      )
      .all(vehicleId) as {
      id: number;
      vehicleId: number;
      transport: string;
      protocol: string | null;
      startedAt: string;
    }[];

    const getDtcs = this.db.prepare(
      'SELECT code, status FROM dtcs WHERE session_id = ? ORDER BY id ASC'
    );

    return sessions.map((s) => ({
      sessionId: s.id,
      vehicleId: s.vehicleId,
      transport: s.transport,
      protocol: s.protocol,
      startedAt: s.startedAt,
      dtcs: getDtcs.all(s.id) as { code: string; status: 'stored' | 'pending' | 'permanent' }[]
    }));
  }

  compareSessions(beforeSessionId: number, afterSessionId: number): BeforeAfterComparison {
    const getCodes = (sid: number) =>
      (
        this.db.prepare('SELECT DISTINCT code FROM dtcs WHERE session_id = ?').all(sid) as {
          code: string;
        }[]
      ).map((r) => r.code);

    const beforeSet = new Set(getCodes(beforeSessionId));
    const afterSet = new Set(getCodes(afterSessionId));

    const resolvedCodes = Array.from(beforeSet).filter((c) => !afterSet.has(c));
    const remainingCodes = Array.from(beforeSet).filter((c) => afterSet.has(c));
    const newCodes = Array.from(afterSet).filter((c) => !beforeSet.has(c));

    return {
      beforeSessionId,
      afterSessionId,
      resolvedCodes,
      remainingCodes,
      newCodes
    };
  }
}
