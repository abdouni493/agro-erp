import { nanoid } from 'nanoid';
import type { Response } from 'express';
import { get, run } from '../db/connection.js';
import { config } from '../config.js';
import type { SessionUser } from '../../../shared/types.js';

export async function createSession(userId: number, userAgent?: string, ip?: string): Promise<string> {
  const id = nanoid(40);
  const expires = new Date(Date.now() + config.sessionTtlDays * 86400_000).toISOString();
  await run(
    `INSERT INTO sessions (id, user_id, expires_at, user_agent, ip) VALUES (?,?,?,?,?)`,
    [id, userId, expires, userAgent ?? null, ip ?? null],
  );
  return id;
}

export async function destroySession(sessionId: string): Promise<void> {
  await run(`DELETE FROM sessions WHERE id = ?`, [sessionId]);
}

export function setSessionCookie(res: Response, sessionId: string): void {
  res.cookie(config.sessionCookieName, sessionId, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProduction,
    path: '/',
    maxAge: config.sessionTtlDays * 86400_000,
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(config.sessionCookieName, { path: '/' });
}

interface UserRow {
  id: number;
  email: string;
  account_type: SessionUser['accountType'];
  full_name: string;
  locale: string;
  theme: string;
  employee_id: number | null;
  farmer_id: number | null;
  client_id: number | null;
  template_id: string | null;
  is_active: number;
}

/** Load the authenticated user for a session id, or null if invalid/expired. */
export async function userForSession(sessionId: string): Promise<SessionUser | null> {
  const session = await get<{ user_id: number; expires_at: string }>(
    `SELECT user_id, expires_at FROM sessions WHERE id = ?`,
    [sessionId],
  );
  if (!session) return null;
  if (session.expires_at < new Date().toISOString()) {
    await destroySession(sessionId);
    return null;
  }
  const u = await get<UserRow>(`SELECT * FROM users WHERE id = ?`, [session.user_id]);
  if (!u || !u.is_active) return null;

  let departmentId: number | null = null;
  if (u.employee_id) {
    const emp = await get<{ department_id: number | null }>(
      `SELECT department_id FROM employees WHERE id = ?`,
      [u.employee_id],
    );
    departmentId = emp?.department_id ?? null;
  }

  return {
    id: u.id,
    email: u.email,
    accountType: u.account_type,
    fullName: u.full_name,
    locale: (u.locale as SessionUser['locale']) ?? 'fr',
    theme: (u.theme as SessionUser['theme']) ?? 'light',
    employeeId: u.employee_id,
    farmerId: u.farmer_id,
    clientId: u.client_id,
    departmentId,
    templateId: u.template_id,
    isActive: Boolean(u.is_active),
  };
}
