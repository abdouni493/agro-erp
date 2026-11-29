import { describe, it, expect, beforeAll } from 'vitest';
import { freshDb } from './helpers.js';
import { run } from '../server/src/db/connection.js';
import { resolvePermissions, can, scopeOf } from '../server/src/permissions/service.js';

let userId: number;

beforeAll(async () => {
  await freshDb();
  userId = (await run(`INSERT INTO users (email, password_hash, account_type, full_name) VALUES ('w@x.dz','h','WORKER','Worker')`, [])).lastInsertRowid;
  const grant = (key: string, scope: string, effect: string, expires: string | null = null) =>
    run(`INSERT INTO user_permissions (user_id, perm_key, scope, effect, expires_at) VALUES (?,?,?,?,?)`, [userId, key, scope, effect, expires]);
  await grant('farmers.view', 'assigned', 'allow');
  await grant('farmers.create', 'all', 'allow');
});

describe('permission resolution (deny-by-default, deny wins)', () => {
  it('ADMIN bypasses all checks', () => {
    const empty = new Map();
    expect(can('ADMIN', empty, 'anything.at.all')).toBe(true);
    expect(scopeOf('ADMIN', empty, 'farmers.view')).toBe('all');
  });

  it('grants only explicitly allowed keys, with their scope', async () => {
    const perms = await resolvePermissions(userId);
    expect(can('WORKER', perms, 'farmers.view')).toBe(true);
    expect(scopeOf('WORKER', perms, 'farmers.view')).toBe('assigned');
    expect(can('WORKER', perms, 'farmers.create')).toBe(true);
  });

  it('denies ungranted keys (default deny)', async () => {
    const perms = await resolvePermissions(userId);
    expect(can('WORKER', perms, 'finance_cash.view_balance')).toBe(false);
    expect(scopeOf('WORKER', perms, 'finance_cash.view_balance')).toBe('none');
  });

  it('an explicit deny row removes a key even if an allow exists', async () => {
    const uid = (await run(`INSERT INTO users (email, password_hash, account_type, full_name) VALUES ('d@x.dz','h','WORKER','D')`, [])).lastInsertRowid;
    await run(`INSERT INTO user_permissions (user_id, perm_key, scope, effect) VALUES (?, 'contracts.view', 'all', 'allow')`, [uid]);
    await run(`INSERT INTO user_permissions (user_id, perm_key, scope, effect) VALUES (?, 'contracts.approve', 'all', 'deny')`, [uid]);
    const perms = await resolvePermissions(uid);
    expect(can('WORKER', perms, 'contracts.view')).toBe(true);
    expect(can('WORKER', perms, 'contracts.approve')).toBe(false);
  });

  it('ignores expired allow grants', async () => {
    const uid = (await run(`INSERT INTO users (email, password_hash, account_type, full_name) VALUES ('e@x.dz','h','WORKER','E')`, [])).lastInsertRowid;
    await run(`INSERT INTO user_permissions (user_id, perm_key, scope, effect, expires_at) VALUES (?, 'projects.view', 'all', 'allow', '2000-01-01T00:00:00Z')`, [uid]);
    const perms = await resolvePermissions(uid);
    expect(can('WORKER', perms, 'projects.view')).toBe(false);
  });
});
