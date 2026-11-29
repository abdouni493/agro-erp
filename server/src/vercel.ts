import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp, bootstrapDatabase } from './index.js';

// Vercel serverless entry. The Express app handles only /api/* (static client
// assets are served by Vercel's CDN). The database is migrated once per cold
// start (idempotent); seeding is done separately against the Turso database.
const app = createApp();
let ready: Promise<void> | null = null;

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (!ready) {
    ready = bootstrapDatabase().catch((err) => {
      // eslint-disable-next-line no-console
      console.error('[bootstrap] failed:', err);
    });
  }
  await ready;
  (app as unknown as (req: IncomingMessage, res: ServerResponse) => void)(req, res);
}
