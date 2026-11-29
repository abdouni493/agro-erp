import type { Request, Response, NextFunction } from 'express';
import { parse as parseCookie } from 'cookie';
import { config } from '../config.js';
import { userForSession } from '../auth/session.js';
import { resolvePermissions, can, type PermissionMap } from '../permissions/service.js';
import type { SessionUser, AccountType } from '../../../shared/types.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: SessionUser;
      perms?: PermissionMap;
      sessionId?: string;
    }
  }
}

export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message?: string,
    public fields?: Record<string, string>,
  ) {
    super(message ?? code);
  }
}

/** Populate req.user / req.perms from the session cookie (does not enforce). */
export async function attachUser(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const header = req.headers.cookie;
    if (header) {
      const cookies = parseCookie(header);
      const sid = cookies[config.sessionCookieName];
      if (sid) {
        const user = await userForSession(sid);
        if (user) {
          req.user = user;
          req.sessionId = sid;
          req.perms = user.accountType === 'ADMIN' ? new Map() : await resolvePermissions(user.id);
        }
      }
    }
  } catch {
    /* best-effort: unauthenticated on any error */
  }
  next();
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) throw new HttpError(401, 'unauthenticated', 'Authentification requise');
  next();
}

export function requireAccountType(...types: AccountType[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) throw new HttpError(401, 'unauthenticated');
    if (!types.includes(req.user.accountType)) {
      throw new HttpError(403, 'forbidden', 'Accès refusé');
    }
    next();
  };
}

/** Enforce a single permission key (ADMIN bypasses). */
export function requirePermission(key: string) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user || !req.perms) throw new HttpError(401, 'unauthenticated');
    if (!can(req.user.accountType, req.perms, key)) {
      throw new HttpError(403, 'forbidden', 'Accès refusé');
    }
    next();
  };
}

export interface RequestContext {
  user: SessionUser;
  perms: PermissionMap;
  employeeId: number | null;
  departmentId: number | null;
}

export function ctx(req: Request): RequestContext {
  if (!req.user || !req.perms) throw new HttpError(401, 'unauthenticated');
  return {
    user: req.user,
    perms: req.perms,
    employeeId: req.user.employeeId,
    departmentId: req.user.departmentId,
  };
}
