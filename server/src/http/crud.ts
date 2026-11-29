import { Router } from 'express';
import { z } from 'zod';
import { all, get, run, scalar } from '../db/connection.js';
import { ctx, HttpError, requireAuth } from './context.js';
import { asyncHandler, parseListQuery, validate, safeSort } from './helpers.js';
import { can, scopeOf } from '../permissions/service.js';
import { audit } from '../domain/audit.js';
import { nextRef } from '../domain/sequences.js';
import type { RequestContext } from './context.js';

export interface ScopeClause {
  clause: string;
  params: unknown[];
}

export interface CrudConfig {
  module: string; // permission prefix + audit module + route mount name
  table: string;
  entity?: string;
  referencePrefix?: string;
  referenceColumn?: string;
  searchColumns?: string[];
  sortable?: string[];
  defaultSort?: string;
  listColumns?: string;
  hasArchive?: boolean;
  createSchema: z.ZodType<Record<string, unknown>>;
  updateSchema: z.ZodType<Record<string, unknown>>;
  /** Record-scope SQL builders (table aliased as `t`). */
  scope?: {
    assigned?: (c: RequestContext) => ScopeClause;
    department?: (c: RequestContext) => ScopeClause;
    own?: (c: RequestContext) => ScopeClause;
  };
  /** Fields hidden unless the viewer holds the given permission key. */
  sensitiveFields?: { field: string; permKey: string }[];
  /** Map validated create payload -> column values (defaults to identity). */
  transformCreate?: (data: Record<string, unknown>, c: RequestContext) => Record<string, unknown>;
  transformUpdate?: (data: Record<string, unknown>, c: RequestContext) => Record<string, unknown>;
  afterCreate?: (id: number, data: Record<string, unknown>, c: RequestContext) => void;
  afterUpdate?: (id: number, data: Record<string, unknown>, c: RequestContext) => void;
}

function buildScopeClause(cfg: CrudConfig, c: RequestContext): ScopeClause | null {
  const scope = scopeOf(c.user.accountType, c.perms, `${cfg.module}.view`);
  if (scope === 'all') return null;
  if (scope === 'none') return { clause: '1 = 0', params: [] };
  const builder = cfg.scope?.[scope as 'assigned' | 'department' | 'own'];
  if (!builder) return { clause: '1 = 0', params: [] }; // deny if no builder for the scope
  return builder(c);
}

function serializeRow(cfg: CrudConfig, row: Record<string, unknown>, c: RequestContext): Record<string, unknown> {
  if (!cfg.sensitiveFields) return row;
  const out = { ...row };
  for (const sf of cfg.sensitiveFields) {
    if (!can(c.user.accountType, c.perms, sf.permKey)) {
      if (sf.field in out) out[sf.field] = null;
    }
  }
  return out;
}

function buildInsert(table: string, data: Record<string, unknown>): { sql: string; params: unknown[] } {
  const keys = Object.keys(data);
  const cols = keys.join(', ');
  const placeholders = keys.map(() => '?').join(', ');
  return { sql: `INSERT INTO ${table} (${cols}) VALUES (${placeholders})`, params: keys.map((k) => data[k]) };
}

function buildUpdate(table: string, id: number, data: Record<string, unknown>): { sql: string; params: unknown[] } {
  const keys = Object.keys(data);
  const assignments = keys.map((k) => `${k} = ?`).join(', ');
  return {
    sql: `UPDATE ${table} SET ${assignments}, updated_at = datetime('now') WHERE id = ?`,
    params: [...keys.map((k) => data[k]), id],
  };
}

/** Build a complete CRUD router for a table, enforcing permissions + scope. */
export function crudRouter(cfg: CrudConfig): Router {
  const router = Router();
  const entity = cfg.entity ?? cfg.table;
  const listColumns = cfg.listColumns ?? 't.*';
  const hasArchive = cfg.hasArchive ?? true;
  const refColumn = cfg.referenceColumn ?? 'reference';

  router.use(requireAuth);

  // LIST
  router.get(
    '/',
    asyncHandler((req, res) => {
      const c = ctx(req);
      if (!can(c.user.accountType, c.perms, `${cfg.module}.view`)) {
        throw new HttpError(403, 'forbidden', 'Accès refusé');
      }
      const lq = parseListQuery(req);
      const where: string[] = [];
      const params: unknown[] = [];

      if (hasArchive && !lq.includeArchived) where.push('t.archived_at IS NULL');

      if (lq.q && cfg.searchColumns?.length) {
        const like = cfg.searchColumns.map((col) => `t.${col} LIKE ?`).join(' OR ');
        where.push(`(${like})`);
        for (const _ of cfg.searchColumns) params.push(`%${lq.q}%`);
      }
      if (lq.status) {
        where.push('t.status = ?');
        params.push(lq.status);
      }

      const sc = buildScopeClause(cfg, c);
      if (sc) {
        where.push(sc.clause);
        params.push(...sc.params);
      }

      const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
      const sort = safeSort(lq.sort, cfg.sortable ?? [], cfg.defaultSort ?? 'created_at');
      const offset = (lq.page - 1) * lq.pageSize;

      const total = scalar<number>(`SELECT COUNT(*) FROM ${cfg.table} t ${whereSql}`, params) ?? 0;
      const rows = all<Record<string, unknown>>(
        `SELECT ${listColumns} FROM ${cfg.table} t ${whereSql} ORDER BY t.${sort} ${lq.dir} LIMIT ? OFFSET ?`,
        [...params, lq.pageSize, offset],
      );
      res.json({
        rows: rows.map((r) => serializeRow(cfg, r, c)),
        total,
        page: lq.page,
        pageSize: lq.pageSize,
      });
    }),
  );

  // DETAIL
  router.get(
    '/:id',
    asyncHandler((req, res) => {
      const c = ctx(req);
      if (!can(c.user.accountType, c.perms, `${cfg.module}.view`)) {
        throw new HttpError(403, 'forbidden', 'Accès refusé');
      }
      const id = Number(req.params.id);
      const row = get<Record<string, unknown>>(`SELECT t.* FROM ${cfg.table} t WHERE t.id = ?`, [id]);
      if (!row) throw new HttpError(404, 'not_found', 'Introuvable');

      // Record-scope check on single fetch (prevents IDOR).
      const sc = buildScopeClause(cfg, c);
      if (sc) {
        const ok = get<{ ok: number }>(
          `SELECT 1 AS ok FROM ${cfg.table} t WHERE t.id = ? AND ${sc.clause}`,
          [id, ...sc.params],
        );
        if (!ok) throw new HttpError(404, 'not_found', 'Introuvable');
      }
      res.json(serializeRow(cfg, row, c));
    }),
  );

  // CREATE
  router.post(
    '/',
    asyncHandler((req, res) => {
      const c = ctx(req);
      if (!can(c.user.accountType, c.perms, `${cfg.module}.create`)) {
        throw new HttpError(403, 'forbidden', 'Accès refusé');
      }
      const data = validate(cfg.createSchema, req.body);
      const columns = cfg.transformCreate ? cfg.transformCreate(data, c) : { ...data };
      if (cfg.referencePrefix && !(refColumn in columns)) {
        columns[refColumn] = nextRef(cfg.referencePrefix);
      }
      const { sql, params } = buildInsert(cfg.table, columns);
      const info = run(sql, params);
      audit({
        actorId: c.user.id,
        actorName: c.user.fullName,
        action: 'create',
        module: cfg.module,
        entity,
        entityId: info.lastInsertRowid,
        reference: (columns[refColumn] as string) ?? null,
        summary: `Création ${entity}`,
      });
      cfg.afterCreate?.(info.lastInsertRowid, columns, c);
      const row = get<Record<string, unknown>>(`SELECT * FROM ${cfg.table} WHERE id = ?`, [info.lastInsertRowid]);
      res.status(201).json(serializeRow(cfg, row ?? {}, c));
    }),
  );

  // UPDATE
  router.patch(
    '/:id',
    asyncHandler((req, res) => {
      const c = ctx(req);
      if (!can(c.user.accountType, c.perms, `${cfg.module}.update`)) {
        throw new HttpError(403, 'forbidden', 'Accès refusé');
      }
      const id = Number(req.params.id);
      const existing = get<Record<string, unknown>>(`SELECT * FROM ${cfg.table} WHERE id = ?`, [id]);
      if (!existing) throw new HttpError(404, 'not_found', 'Introuvable');

      const sc = buildScopeClause(cfg, c);
      if (sc) {
        const ok = get<{ ok: number }>(`SELECT 1 AS ok FROM ${cfg.table} t WHERE t.id = ? AND ${sc.clause}`, [
          id,
          ...sc.params,
        ]);
        if (!ok) throw new HttpError(403, 'forbidden', 'Accès refusé');
      }

      const data = validate(cfg.updateSchema, req.body);
      const columns = cfg.transformUpdate ? cfg.transformUpdate(data, c) : { ...data };
      if (Object.keys(columns).length === 0) {
        res.json(serializeRow(cfg, existing, c));
        return;
      }
      const { sql, params } = buildUpdate(cfg.table, id, columns);
      run(sql, params);
      audit({
        actorId: c.user.id,
        actorName: c.user.fullName,
        action: 'update',
        module: cfg.module,
        entity,
        entityId: id,
        reference: (existing[refColumn] as string) ?? null,
        summary: `Modification ${entity}`,
      });
      cfg.afterUpdate?.(id, columns, c);
      const row = get<Record<string, unknown>>(`SELECT * FROM ${cfg.table} WHERE id = ?`, [id]);
      res.json(serializeRow(cfg, row ?? {}, c));
    }),
  );

  // ARCHIVE
  if (hasArchive) {
    router.post(
      '/:id/archive',
      asyncHandler((req, res) => {
        const c = ctx(req);
        if (!can(c.user.accountType, c.perms, `${cfg.module}.archive`)) {
          throw new HttpError(403, 'forbidden', 'Accès refusé');
        }
        const id = Number(req.params.id);
        run(`UPDATE ${cfg.table} SET archived_at = datetime('now') WHERE id = ? AND archived_at IS NULL`, [id]);
        audit({ actorId: c.user.id, actorName: c.user.fullName, action: 'archive', module: cfg.module, entity, entityId: id });
        res.json({ ok: true });
      }),
    );

    router.post(
      '/:id/restore',
      asyncHandler((req, res) => {
        const c = ctx(req);
        if (!can(c.user.accountType, c.perms, `${cfg.module}.restore`)) {
          throw new HttpError(403, 'forbidden', 'Accès refusé');
        }
        const id = Number(req.params.id);
        run(`UPDATE ${cfg.table} SET archived_at = NULL WHERE id = ?`, [id]);
        audit({ actorId: c.user.id, actorName: c.user.fullName, action: 'restore', module: cfg.module, entity, entityId: id });
        res.json({ ok: true });
      }),
    );
  }

  return router;
}
