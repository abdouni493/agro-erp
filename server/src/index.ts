import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { getClient, scalar } from './db/connection.js';
import { migrate } from './db/migrate.js';
import { seed } from './db/seed.js';
import { attachUser, HttpError } from './http/context.js';
import { ledgerIsBalanced } from './domain/ledger.js';

import authRouter from './modules/auth.js';
import dashboardRouter from './modules/dashboard.js';
import employeesRouter from './modules/employees.js';
import financeRouter from './modules/finance.js';
import reportsRouter from './modules/reports.js';
import miscRouter from './modules/misc.js';
import portalsRouter from './modules/portals.js';
import { resourceRouters } from './modules/resources.js';

export async function bootstrapDatabase(): Promise<void> {
  getClient();
  await migrate();
  // Auto-seed an empty demo database so `npm run dev` works out of the box.
  if (config.demoMode) {
    const users = (await scalar<number>(`SELECT COUNT(*) FROM users`)) ?? 0;
    if (users === 0) {
      // eslint-disable-next-line no-console
      console.log('• Empty demo database detected — seeding…');
      await seed();
    }
  }
}

export function createApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));
  app.use(attachUser);

  // Health check (no secrets leaked).
  app.get('/api/health', (_req, res) => {
    void ledgerIsBalanced()
      .then((balanced) => res.json({ status: 'ok', demoMode: config.demoMode, ledgerBalanced: balanced, time: new Date().toISOString() }))
      .catch(() => res.json({ status: 'ok', demoMode: config.demoMode, ledgerBalanced: null, time: new Date().toISOString() }));
  });

  app.use('/api/auth', authRouter);
  app.use('/api/dashboard', dashboardRouter);
  app.use('/api/employees', employeesRouter);
  app.use('/api/finance', financeRouter);
  app.use('/api/reports', reportsRouter);
  app.use('/api/portal', portalsRouter);
  for (const { module, router } of resourceRouters) {
    app.use(`/api/${module}`, router);
  }
  app.use('/api', miscRouter);

  // Unknown API route -> JSON 404 (never fall through to the SPA).
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'not_found', message: 'Route API introuvable' });
  });

  // Serve the built client in production.
  if (config.isProduction && fs.existsSync(config.clientDist)) {
    app.use(express.static(config.clientDist));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(config.clientDist, 'index.html'));
    });
  }

  // Centralized error handler.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.code, message: err.message, fields: err.fields });
      return;
    }
    const message = err instanceof Error ? err.message : 'Erreur interne';
    // Domain guard errors (thrown by services) map to 400 with a safe message.
    const known = /Insufficient|Unbalanced|already|negative|Unknown|No eligible|must be|zero amount|different/i.test(message);
    // eslint-disable-next-line no-console
    if (!known) console.error('[error]', err);
    res.status(known ? 400 : 500).json({ error: known ? 'operation_failed' : 'internal_error', message: known ? message : 'Erreur interne du serveur' });
  });

  return app;
}

// Start only when run directly (tests import createApp without listening).
if (import.meta.url === `file://${process.argv[1]}`) {
  await bootstrapDatabase();
  const app = createApp();
  app.listen(config.port, () => {
    // eslint-disable-next-line no-console
    console.log(`\n  AGRO ERP server ready`);
    console.log(`  → API:    http://localhost:${config.port}/api`);
    console.log(`  → Mode:   ${config.nodeEnv}${config.demoMode ? ' (demo)' : ''}`);
    if (!config.isProduction) console.log(`  → Client: run \`npm run dev:client\` (http://localhost:5173)\n`);
  });
}
