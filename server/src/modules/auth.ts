import { Router } from 'express';
import { z } from 'zod';
import { get, run } from '../db/connection.js';
import { config } from '../config.js';
import { verifyPassword } from '../auth/password.js';
import { createSession, destroySession, setSessionCookie, clearSessionCookie, userForSession } from '../auth/session.js';
import { resolvePermissions, permissionKeys } from '../permissions/service.js';
import { audit } from '../domain/audit.js';
import { asyncHandler, validate } from '../http/helpers.js';
import { ctx, HttpError } from '../http/context.js';
import type { SessionUser } from '../../../shared/types.js';

const router = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

// Very small in-memory rate limiter for login (per IP). Demo-grade.
const attempts = new Map<string, { count: number; first: number }>();
const WINDOW_MS = 60_000;
const MAX_ATTEMPTS = 10;
const MAX_USER_FAILURES = 5;

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const rec = attempts.get(ip);
  if (!rec || now - rec.first > WINDOW_MS) {
    attempts.set(ip, { count: 1, first: now });
    return false;
  }
  rec.count++;
  return rec.count > MAX_ATTEMPTS;
}

interface UserAuthRow {
  id: number;
  email: string;
  password_hash: string;
  is_active: number;
  failed_logins: number;
  locked_until: string | null;
}

async function enrich(user: SessionUser): Promise<SessionUser> {
  const perms = user.accountType === 'ADMIN' ? new Map() : await resolvePermissions(user.id);
  return { ...user, permissions: permissionKeys(user.accountType, perms) };
}

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const ip = req.ip ?? 'unknown';
    if (rateLimited(ip)) throw new HttpError(429, 'rate_limited', 'Trop de tentatives, réessayez plus tard.');

    const { email, password } = validate(loginSchema, req.body);
    const u = await get<UserAuthRow>(`SELECT id, email, password_hash, is_active, failed_logins, locked_until FROM users WHERE email = ?`, [
      email.toLowerCase(),
    ]);

    const invalid = () => new HttpError(401, 'invalid_credentials', 'Email ou mot de passe incorrect.');
    if (!u) throw invalid();
    if (!u.is_active) throw new HttpError(403, 'account_disabled', 'Compte désactivé.');
    if (u.locked_until && u.locked_until > new Date().toISOString()) {
      throw new HttpError(423, 'account_locked', 'Compte temporairement verrouillé.');
    }

    if (!verifyPassword(password, u.password_hash)) {
      const failures = u.failed_logins + 1;
      const lockUntil = failures >= MAX_USER_FAILURES ? new Date(Date.now() + 15 * 60_000).toISOString() : null;
      await run(`UPDATE users SET failed_logins = ?, locked_until = ? WHERE id = ?`, [failures, lockUntil, u.id]);
      await audit({ actorId: u.id, action: 'login_failed', module: 'auth', entity: 'user', entityId: u.id, summary: 'Échec de connexion' });
      throw invalid();
    }

    await run(`UPDATE users SET failed_logins = 0, locked_until = NULL, last_login_at = datetime('now') WHERE id = ?`, [u.id]);
    const sid = await createSession(u.id, req.headers['user-agent'], ip);
    setSessionCookie(res, sid);
    const user = await userForSession(sid);
    if (!user) throw invalid();
    await audit({ actorId: u.id, actorName: user.fullName, action: 'login', module: 'auth', entity: 'user', entityId: u.id, summary: 'Connexion réussie' });
    res.json({ user: await enrich(user) });
  }),
);

router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    if (req.sessionId) await destroySession(req.sessionId);
    clearSessionCookie(res);
    res.json({ ok: true });
  }),
);

router.get(
  '/me',
  asyncHandler(async (req, res) => {
    if (!req.user) {
      res.json({ user: null });
      return;
    }
    res.json({ user: await enrich(req.user) });
  }),
);

// Update own preferences (locale / theme).
const prefsSchema = z.object({
  locale: z.enum(['fr', 'ar']).optional(),
  theme: z.enum(['light', 'dark']).optional(),
});
router.patch(
  '/preferences',
  asyncHandler(async (req, res) => {
    const c = ctx(req);
    const data = validate(prefsSchema, req.body);
    const sets: string[] = [];
    const params: unknown[] = [];
    if (data.locale) {
      sets.push('locale = ?');
      params.push(data.locale);
    }
    if (data.theme) {
      sets.push('theme = ?');
      params.push(data.theme);
    }
    if (sets.length) {
      await run(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, [...params, c.user.id]);
    }
    const user = await userForSession(req.sessionId!);
    res.json({ user: user ? await enrich(user) : null });
  }),
);

// Demo account list (development/demo mode only).
router.get('/demo-accounts', (_req, res) => {
  if (!config.demoMode) {
    res.json({ demoMode: false, accounts: [] });
    return;
  }
  res.json({
    demoMode: true,
    accounts: [
      { label: 'Administrateur', email: 'admin@agro.demo', password: 'DemoAdmin2026!', type: 'ADMIN' },
      { label: 'Employé (général)', email: 'worker@agro.demo', password: 'DemoWorker2026!', type: 'WORKER' },
      { label: 'Comptable', email: 'comptable@agro.demo', password: 'DemoComptable2026!', type: 'WORKER' },
      { label: 'Ingénieur agronome', email: 'ingenieur@agro.demo', password: 'DemoIngenieur2026!', type: 'WORKER' },
      { label: 'Caissier', email: 'caissier@agro.demo', password: 'DemoCaisse2026!', type: 'WORKER' },
      { label: 'Agriculteur', email: 'agriculteur@agro.demo', password: 'DemoAgriculteur2026!', type: 'FARMER' },
      { label: 'Client', email: 'client@agro.demo', password: 'DemoClient2026!', type: 'CLIENT' },
    ],
  });
});

export default router;
