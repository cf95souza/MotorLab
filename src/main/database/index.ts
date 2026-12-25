import Database from 'better-sqlite3';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { runMigrations } from './migrations';
import { seedInitialData } from './seed';

export interface DatabaseStatus {
  dbPath: string;
  backupsDir: string;
  schemaVersion: number;
  backups: string[];
}

export class MotorLabDatabase {
  private db: Database.Database;
  readonly dbPath: string;
  readonly backupsDir: string;
  readonly schemaVersion: number;

  constructor(baseAppDataDir: string) {
    const motorlabDir = path.join(baseAppDataDir, 'MotorLab');
    this.backupsDir = path.join(motorlabDir, 'backups');
    this.dbPath = path.join(motorlabDir, 'motorlab.db');

    fs.mkdirSync(motorlabDir, { recursive: true });
    fs.mkdirSync(this.backupsDir, { recursive: true });

    this.db = new Database(this.dbPath);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('foreign_keys = ON');

    this.schemaVersion = runMigrations(this.db);
    seedInitialData(this.db);
  }

  getConnection(): Database.Database {
    return this.db;
  }

  async ensureDailyBackup(): Promise<string | null> {
    const today = new Date().toISOString().slice(0, 10);
    const target = path.join(this.backupsDir, `motorlab-${today}.db`);
    if (fs.existsSync(target)) {
      return null;
    }

    await this.db.backup(target);
    this.pruneOldBackups(14);
    return target;
  }

  async createManualBackup(): Promise<string> {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const target = path.join(this.backupsDir, `motorlab-manual-${stamp}.db`);
    await this.db.backup(target);
    return target;
  }

  getStatus(): DatabaseStatus {
    const backups = fs.existsSync(this.backupsDir)
      ? fs
          .readdirSync(this.backupsDir)
          .filter((f) => f.endsWith('.db'))
          .sort()
          .reverse()
      : [];

    return {
      dbPath: this.dbPath,
      backupsDir: this.backupsDir,
      schemaVersion: this.schemaVersion,
      backups
    };
  }

  close(): void {
    this.db.close();
  }

  private pruneOldBackups(keepDaily: number): void {
    const dailyFiles = fs
      .readdirSync(this.backupsDir)
      .filter((f) => /^motorlab-\d{4}-\d{2}-\d{2}\.db$/.test(f))
      .sort()
      .reverse();

    for (const oldFile of dailyFiles.slice(keepDaily)) {
      fs.rmSync(path.join(this.backupsDir, oldFile), { force: true });
    }
  }
}
