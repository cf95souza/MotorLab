import type Database from 'better-sqlite3';
import type {
  CheckinInput,
  CheckinRow,
  DashboardSummary,
  MaintenanceReminderInput,
  MaintenanceRow,
  WorkOrderInput,
  WorkOrderItemInput,
  WorkOrderRow,
  WorkOrderStatus
} from '@shared/types';

export class WorkshopRepository {
  constructor(private readonly db: Database.Database) {}

  createCheckin(input: CheckinInput, userId: number | null): number {
    const info = this.db
      .prepare(
        `INSERT INTO checkins (vehicle_id, user_id, fuel_level, km, damage_map_json, notes, signature_data)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.vehicleId,
        userId,
        input.fuelLevel,
        input.km,
        JSON.stringify(input.damageZones),
        input.notes ?? null,
        input.signatureData ?? null
      );

    if (input.km > 0) {
      this.db.prepare('UPDATE vehicles SET km = ? WHERE id = ?').run(input.km, input.vehicleId);
    }

    return Number(info.lastInsertRowid);
  }

  listCheckins(vehicleId?: number): CheckinRow[] {
    const sql = vehicleId
      ? `SELECT c.id, c.vehicle_id AS vehicleId, v.plate, c.fuel_level AS fuelLevel, c.km,
                c.damage_map_json AS damageMapJson, c.notes, c.signature_data AS signatureData,
                c.created_at AS createdAt
         FROM checkins c
         JOIN vehicles v ON v.id = c.vehicle_id
         WHERE c.vehicle_id = ?
         ORDER BY c.id DESC LIMIT 30`
      : `SELECT c.id, c.vehicle_id AS vehicleId, v.plate, c.fuel_level AS fuelLevel, c.km,
                c.damage_map_json AS damageMapJson, c.notes, c.signature_data AS signatureData,
                c.created_at AS createdAt
         FROM checkins c
         JOIN vehicles v ON v.id = c.vehicle_id
         ORDER BY c.id DESC LIMIT 30`;

    const rows = (vehicleId
      ? this.db.prepare(sql).all(vehicleId)
      : this.db.prepare(sql).all()) as {
      id: number;
      vehicleId: number;
      plate: string;
      fuelLevel: number;
      km: number;
      damageMapJson: string | null;
      notes: string | null;
      signatureData: string | null;
      createdAt: string;
    }[];

    return rows.map((r) => ({
      id: r.id,
      vehicleId: r.vehicleId,
      plate: r.plate,
      fuelLevel: r.fuelLevel,
      km: r.km,
      damageZones: r.damageMapJson ? (JSON.parse(r.damageMapJson) as string[]) : [],
      notes: r.notes ?? undefined,
      signatureData: r.signatureData ?? undefined,
      createdAt: r.createdAt
    }));
  }

  createWorkOrder(input: WorkOrderInput, userId: number | null): number {
    const totalCents = input.items.reduce(
      (sum, item) => sum + Math.round(item.quantity * item.unitCents),
      0
    );

    const tx = this.db.transaction(() => {
      const info = this.db
        .prepare(
          `INSERT INTO work_orders (vehicle_id, customer_id, user_id, status, warranty_days, notes, total_cents)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          input.vehicleId,
          input.customerId ?? null,
          userId,
          input.status,
          input.warrantyDays ?? 90,
          input.notes ?? null,
          totalCents
        );

      const woId = Number(info.lastInsertRowid);
      const insertItem = this.db.prepare(
        `INSERT INTO work_order_items (work_order_id, kind, description, quantity, unit_cents)
         VALUES (?, ?, ?, ?, ?)`
      );
      for (const item of input.items) {
        insertItem.run(woId, item.kind, item.description, item.quantity, item.unitCents);
      }
      return woId;
    });

    return tx();
  }

  updateWorkOrderStatus(workOrderId: number, status: WorkOrderStatus): void {
    const closedAt = status === 'done' || status === 'cancelled' ? new Date().toISOString() : null;
    this.db
      .prepare('UPDATE work_orders SET status = ?, closed_at = ? WHERE id = ?')
      .run(status, closedAt, workOrderId);
  }

  listWorkOrders(): WorkOrderRow[] {
    const orders = this.db
      .prepare(`
        SELECT w.id, w.vehicle_id AS vehicleId, v.plate,
               c.name AS customerName, w.status, w.warranty_days AS warrantyDays,
               w.notes, w.total_cents AS totalCents, w.created_at AS createdAt, w.closed_at AS closedAt
        FROM work_orders w
        JOIN vehicles v ON v.id = w.vehicle_id
        LEFT JOIN customers c ON c.id = w.customer_id
        ORDER BY w.id DESC LIMIT 50
      `)
      .all() as Omit<WorkOrderRow, 'items'>[];

    const getItems = this.db.prepare(
      'SELECT id, kind, description, quantity, unit_cents AS unitCents FROM work_order_items WHERE work_order_id = ?'
    );

    return orders.map((o) => ({
      ...o,
      items: getItems.all(o.id) as (WorkOrderItemInput & { id: number })[]
    }));
  }

  addMaintenanceReminder(input: MaintenanceReminderInput): number {
    const info = this.db
      .prepare(
        `INSERT INTO maintenance (vehicle_id, service_type, km_at_service, next_due_km, next_due_date, notes)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.vehicleId,
        input.serviceType,
        input.kmAtService ?? null,
        input.nextDueKm ?? null,
        input.nextDueDate ?? null,
        input.notes ?? null
      );
    return Number(info.lastInsertRowid);
  }

  listMaintenance(vehicleId?: number): MaintenanceRow[] {
    const sql = vehicleId
      ? `SELECT m.id, m.vehicle_id AS vehicleId, v.plate, v.km AS currentKm,
                m.service_type AS serviceType, m.performed_at AS performedAt,
                m.km_at_service AS kmAtService, m.next_due_km AS nextDueKm,
                m.next_due_date AS nextDueDate, m.notes
         FROM maintenance m
         JOIN vehicles v ON v.id = m.vehicle_id
         WHERE m.vehicle_id = ?
         ORDER BY m.id DESC`
      : `SELECT m.id, m.vehicle_id AS vehicleId, v.plate, v.km AS currentKm,
                m.service_type AS serviceType, m.performed_at AS performedAt,
                m.km_at_service AS kmAtService, m.next_due_km AS nextDueKm,
                m.next_due_date AS nextDueDate, m.notes
         FROM maintenance m
         JOIN vehicles v ON v.id = m.vehicle_id
         ORDER BY m.id DESC LIMIT 30`;

    return (vehicleId ? this.db.prepare(sql).all(vehicleId) : this.db.prepare(sql).all()) as MaintenanceRow[];
  }

  getDashboardSummary(): DashboardSummary {
    const openOrders = (
      this.db
        .prepare("SELECT COUNT(*) AS cnt FROM work_orders WHERE status IN ('budget', 'open', 'in_progress')")
        .get() as { cnt: number }
    ).cnt;

    const vehiclesInYard = (
      this.db
        .prepare("SELECT COUNT(DISTINCT vehicle_id) AS cnt FROM work_orders WHERE status IN ('open', 'in_progress')")
        .get() as { cnt: number }
    ).cnt;

    const recentCheckins = this.listCheckins().slice(0, 6);
    const upcomingMaintenance = this.listMaintenance().slice(0, 6);

    return {
      vehiclesInYard,
      openOrders,
      recentCheckins,
      upcomingMaintenance
    };
  }
}
