import type Database from 'better-sqlite3';
import type {
  BrandRow,
  CustomerRow,
  ModelRow,
  VehiclePhotoRow,
  VehicleRow,
  VehicleUpsertInput
} from '@shared/types';

interface FipeItem {
  code: string;
  name: string;
}

export class VehicleRepository {
  constructor(private readonly db: Database.Database) {}

  listBrands(): BrandRow[] {
    return this.db
      .prepare('SELECT id, name, fipe_code AS fipeCode FROM brands ORDER BY name ASC')
      .all() as BrandRow[];
  }

  listModelsByBrand(brandId: number): ModelRow[] {
    return this.db
      .prepare(
        'SELECT id, brand_id AS brandId, name, body_type AS bodyType, fipe_code AS fipeCode FROM models WHERE brand_id = ? ORDER BY name ASC'
      )
      .all(brandId) as ModelRow[];
  }

  async importFipeBrands(): Promise<{ imported: number }> {
    const res = await fetch('https://fipe.parallelum.com.br/api/v2/cars/brands', {
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) {
      throw new Error(`FIPE retornou HTTP ${res.status}`);
    }
    const items = (await res.json()) as FipeItem[];
    const findByName = this.db.prepare('SELECT id FROM brands WHERE LOWER(name) = LOWER(?)');
    const updateCode = this.db.prepare('UPDATE brands SET fipe_code = ? WHERE id = ?');
    const insertBrand = this.db.prepare('INSERT INTO brands (name, fipe_code) VALUES (?, ?)');

    const tx = this.db.transaction(() => {
      let count = 0;
      for (const item of items) {
        const existing = findByName.get(item.name) as { id: number } | undefined;
        if (existing) {
          updateCode.run(item.code, existing.id);
        } else {
          insertBrand.run(item.name, item.code);
        }
        count += 1;
      }
      return count;
    });

    return { imported: tx() };
  }

  async importFipeModelsForBrand(brandId: number): Promise<{ imported: number }> {
    const brand = this.db
      .prepare('SELECT id, fipe_code AS fipeCode FROM brands WHERE id = ?')
      .get(brandId) as { id: number; fipeCode: string | null } | undefined;

    if (!brand?.fipeCode) {
      throw new Error('Marca sem código FIPE. Importe as marcas da FIPE primeiro.');
    }

    const res = await fetch(
      `https://fipe.parallelum.com.br/api/v2/cars/brands/${encodeURIComponent(brand.fipeCode)}/models`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) {
      throw new Error(`FIPE modelos retornou HTTP ${res.status}`);
    }

    const items = (await res.json()) as FipeItem[];
    const findModel = this.db.prepare(
      'SELECT id FROM models WHERE brand_id = ? AND LOWER(name) = LOWER(?)'
    );
    const updateModel = this.db.prepare('UPDATE models SET fipe_code = ? WHERE id = ?');
    const insertModel = this.db.prepare(
      'INSERT INTO models (brand_id, name, fipe_code) VALUES (?, ?, ?)'
    );

    const tx = this.db.transaction(() => {
      let count = 0;
      for (const item of items) {
        const existing = findModel.get(brandId, item.name) as { id: number } | undefined;
        if (existing) {
          updateModel.run(item.code, existing.id);
        } else {
          insertModel.run(brandId, item.name, item.code);
        }
        count += 1;
      }
      return count;
    });

    return { imported: tx() };
  }

  listCustomers(): CustomerRow[] {
    return this.db
      .prepare('SELECT id, name, phone, email, document FROM customers ORDER BY name ASC')
      .all() as CustomerRow[];
  }

  upsertCustomer(input: { id?: number; name: string; phone?: string; email?: string; document?: string }): number {
    if (input.id) {
      this.db
        .prepare('UPDATE customers SET name = ?, phone = ?, email = ?, document = ? WHERE id = ?')
        .run(input.name, input.phone ?? null, input.email ?? null, input.document ?? null, input.id);
      return input.id;
    }
    const info = this.db
      .prepare('INSERT INTO customers (name, phone, email, document) VALUES (?, ?, ?, ?)')
      .run(input.name, input.phone ?? null, input.email ?? null, input.document ?? null);
    return Number(info.lastInsertRowid);
  }

  listVehicles(): VehicleRow[] {
    return this.db
      .prepare(`
        SELECT
          v.id,
          v.plate,
          v.vin,
          v.year,
          v.engine,
          v.km,
          v.customer_id AS customerId,
          c.name AS customerName,
          v.brand_id AS brandId,
          b.name AS brandName,
          v.model_id AS modelId,
          m.name AS modelName
        FROM vehicles v
        LEFT JOIN customers c ON c.id = v.customer_id
        LEFT JOIN brands b ON b.id = v.brand_id
        LEFT JOIN models m ON m.id = v.model_id
        ORDER BY v.id DESC
      `)
      .all() as VehicleRow[];
  }

  upsertVehicle(input: VehicleUpsertInput): number {
    const cleanPlate = input.plate.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!cleanPlate) {
      throw new Error('Placa obrigatória.');
    }

    const existing = this.db
      .prepare('SELECT id FROM vehicles WHERE plate = ?')
      .get(cleanPlate) as { id: number } | undefined;

    const targetId = input.id ?? existing?.id;
    if (targetId) {
      this.db
        .prepare(`
          UPDATE vehicles
          SET customer_id = ?, brand_id = ?, model_id = ?, plate = ?, vin = ?, year = ?, engine = ?, km = ?
          WHERE id = ?
        `)
        .run(
          input.customerId ?? null,
          input.brandId ?? null,
          input.modelId ?? null,
          cleanPlate,
          input.vin?.trim().toUpperCase() || null,
          input.year ?? null,
          input.engine?.trim() || null,
          input.km ?? 0,
          targetId
        );
      return targetId;
    }

    const info = this.db
      .prepare(`
        INSERT INTO vehicles (customer_id, brand_id, model_id, plate, vin, year, engine, km)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        input.customerId ?? null,
        input.brandId ?? null,
        input.modelId ?? null,
        cleanPlate,
        input.vin?.trim().toUpperCase() || null,
        input.year ?? null,
        input.engine?.trim() || null,
        input.km ?? 0
      );
    return Number(info.lastInsertRowid);
  }

  addPhoto(vehicleId: number, filePath: string, caption?: string): number {
    const info = this.db
      .prepare('INSERT INTO photos (vehicle_id, file_path, caption) VALUES (?, ?, ?)')
      .run(vehicleId, filePath, caption ?? null);
    return Number(info.lastInsertRowid);
  }

  listPhotos(vehicleId: number): VehiclePhotoRow[] {
    return this.db
      .prepare(
        'SELECT id, vehicle_id AS vehicleId, file_path AS filePath, caption, created_at AS createdAt FROM photos WHERE vehicle_id = ? ORDER BY id DESC'
      )
      .all(vehicleId) as VehiclePhotoRow[];
  }
}
