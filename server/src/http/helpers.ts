import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { z } from 'zod';
import { HttpError } from './context.js';

/** Wrap an async handler so thrown errors reach the error middleware. */
export function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => unknown): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export interface ListQuery {
  page: number;
  pageSize: number;
  q: string;
  status: string;
  sort: string;
  dir: 'ASC' | 'DESC';
  includeArchived: boolean;
}

export function parseListQuery(req: Request): ListQuery {
  const q = req.query;
  const page = Math.max(1, Number(q.page) || 1);
  const pageSize = Math.min(200, Math.max(1, Number(q.pageSize) || 25));
  return {
    page,
    pageSize,
    q: typeof q.q === 'string' ? q.q.trim() : '',
    status: typeof q.status === 'string' ? q.status : '',
    sort: typeof q.sort === 'string' ? q.sort : '',
    dir: q.dir === 'asc' ? 'ASC' : 'DESC',
    includeArchived: q.includeArchived === '1' || q.includeArchived === 'true',
  };
}

/** Validate a body with Zod, throwing a 422 with field errors on failure. */
export function validate<T>(schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) {
    const fields: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const key = issue.path.join('.') || '_';
      if (!fields[key]) fields[key] = issue.message;
    }
    throw new HttpError(422, 'validation_error', 'Données invalides', fields);
  }
  return result.data;
}

/** Only allow a known set of sortable columns to avoid SQL injection. */
export function safeSort(sort: string, allowed: string[], fallback: string): string {
  return allowed.includes(sort) ? sort : fallback;
}
