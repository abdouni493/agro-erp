import { all } from '../db/connection.js';
import type { Scope } from '../../../shared/permissions.js';
import type { AccountType } from '../../../shared/types.js';

export interface EffectivePermission {
  scope: Scope;
  threshold: number | null;
  expiresAt: string | null;
}

export type PermissionMap = Map<string, EffectivePermission>;

interface UserPermissionRow {
  perm_key: string;
  scope: string;
  effect: 'allow' | 'deny';
  threshold_minor: number | null;
  expires_at: string | null;
}

/**
 * Resolve a worker's effective permissions from the persisted grant rows.
 *
 * Resolution rules (deny-by-default):
 *  - Only rows with effect='allow' grant access.
 *  - An explicit effect='deny' row for a key removes it entirely (deny wins).
 *  - Expired allow rows (expires_at in the past) are ignored.
 * ADMIN accounts bypass this map (full access) — see `can()`.
 */
export async function resolvePermissions(userId: number): Promise<PermissionMap> {
  const rows = await all<UserPermissionRow>(
    `SELECT perm_key, scope, effect, threshold_minor, expires_at
     FROM user_permissions WHERE user_id = ?`,
    [userId],
  );
  const now = new Date().toISOString();
  const denied = new Set<string>();
  const map: PermissionMap = new Map();
  for (const r of rows) {
    if (r.effect === 'deny') denied.add(r.perm_key);
  }
  for (const r of rows) {
    if (r.effect !== 'allow') continue;
    if (denied.has(r.perm_key)) continue;
    if (r.expires_at && r.expires_at < now) continue;
    map.set(r.perm_key, {
      scope: (r.scope as Scope) ?? 'all',
      threshold: r.threshold_minor,
      expiresAt: r.expires_at,
    });
  }
  return map;
}

/** True if the account may perform the action identified by `key`. */
export function can(accountType: AccountType, perms: PermissionMap, key: string): boolean {
  if (accountType === 'ADMIN') return true;
  return perms.has(key);
}

/** The record scope that applies to `key` (defaults to 'none' when ungranted). */
export function scopeOf(accountType: AccountType, perms: PermissionMap, key: string): Scope {
  if (accountType === 'ADMIN') return 'all';
  return perms.get(key)?.scope ?? 'none';
}

/** Finance threshold for `key`, or null when unlimited / ungranted. */
export function thresholdOf(perms: PermissionMap, key: string): number | null {
  return perms.get(key)?.threshold ?? null;
}

/** Keys array for client consumption (ADMIN gets a wildcard marker). */
export function permissionKeys(accountType: AccountType, perms: PermissionMap): string[] {
  if (accountType === 'ADMIN') return ['*'];
  return [...perms.keys()];
}
