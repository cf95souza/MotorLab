import * as crypto from 'node:crypto';
import type Database from 'better-sqlite3';
import type { UserInfo, UserRole } from '@shared/types';

function hashPassword(password: string, salt?: string): string {
  const usedSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, usedSalt, 64).toString('hex');
  return `${usedSalt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export class AuthService {
  private currentUser: UserInfo | null = null;

  constructor(private readonly db: Database.Database) {
    this.ensureDefaultOwner();
  }

  private ensureDefaultOwner(): void {
    const count = (this.db.prepare('SELECT COUNT(*) AS cnt FROM users').get() as { cnt: number }).cnt;
    if (count === 0) {
      this.db
        .prepare('INSERT INTO users (name, username, password_hash, role) VALUES (?, ?, ?, ?)')
        .run('Dono da Oficina', 'admin', hashPassword('motorlab'), 'owner');
    }

    const firstOwner = this.db
      .prepare('SELECT id, name, username, role, active FROM users WHERE active = 1 ORDER BY id ASC LIMIT 1')
      .get() as { id: number; name: string; username: string; role: UserRole; active: number } | undefined;

    if (firstOwner) {
      this.currentUser = {
        id: firstOwner.id,
        name: firstOwner.name,
        username: firstOwner.username,
        role: firstOwner.role,
        active: Boolean(firstOwner.active)
      };
    }
  }

  getCurrentUser(): UserInfo | null {
    return this.currentUser;
  }

  listUsers(): UserInfo[] {
    const rows = this.db
      .prepare('SELECT id, name, username, role, active FROM users ORDER BY id ASC')
      .all() as { id: number; name: string; username: string; role: UserRole; active: number }[];
    return rows.map((r) => ({ ...r, active: Boolean(r.active) }));
  }

  login(username: string, password: string): UserInfo {
    const row = this.db
      .prepare('SELECT id, name, username, password_hash AS passwordHash, role, active FROM users WHERE username = ?')
      .get(username.trim()) as
      | { id: number; name: string; username: string; passwordHash: string; role: UserRole; active: number }
      | undefined;

    if (!row || !row.active || !verifyPassword(password, row.passwordHash)) {
      throw new Error('Usuário ou senha inválidos.');
    }

    this.currentUser = {
      id: row.id,
      name: row.name,
      username: row.username,
      role: row.role,
      active: Boolean(row.active)
    };
    return this.currentUser;
  }

  createUser(input: { name: string; username: string; password: string; role: UserRole }): UserInfo {
    if (this.currentUser?.role !== 'owner') {
      throw new Error('Apenas o perfil Dono pode cadastrar usuários.');
    }
    if (!input.name.trim() || !input.username.trim() || input.password.length < 4) {
      throw new Error('Nome, usuário e senha (mín. 4 caracteres) são obrigatórios.');
    }

    const info = this.db
      .prepare('INSERT INTO users (name, username, password_hash, role) VALUES (?, ?, ?, ?)')
      .run(input.name.trim(), input.username.trim(), hashPassword(input.password), input.role);

    return {
      id: Number(info.lastInsertRowid),
      name: input.name.trim(),
      username: input.username.trim(),
      role: input.role,
      active: true
    };
  }
}
