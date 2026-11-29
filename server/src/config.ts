import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');

function env(name: string, fallback: string): string {
  const v = process.env[name];
  return v === undefined || v === '' ? fallback : v;
}

export const config = {
  root: ROOT,
  port: Number(env('PORT', '4000')),
  nodeEnv: env('NODE_ENV', 'development'),
  get isProduction() {
    return this.nodeEnv === 'production';
  },
  databaseFile: path.resolve(ROOT, env('DATABASE_FILE', './data/agro-erp.db')),
  /**
   * libSQL connection URL. Prefer DATABASE_URL (e.g. libsql://<db>.turso.io for
   * Vercel/Turso). Otherwise fall back to a local file: URL from DATABASE_FILE.
   */
  get databaseUrl(): string {
    const url = process.env.DATABASE_URL;
    if (url && url !== '') return url;
    return `file:${this.databaseFile}`;
  },
  get databaseAuthToken(): string | undefined {
    const t = process.env.DATABASE_AUTH_TOKEN;
    return t && t !== '' ? t : undefined;
  },
  sessionSecret: env('SESSION_SECRET', 'dev-only-insecure-secret-change-me'),
  // Demo mode is only ever active outside production.
  get demoMode() {
    return !this.isProduction && env('DEMO_MODE', 'true') === 'true';
  },
  timezone: env('APP_TIMEZONE', 'Africa/Algiers'),
  currency: env('APP_CURRENCY', 'DZD'),
  sessionCookieName: 'agro_sid',
  sessionTtlDays: 7,
  clientDist: path.resolve(ROOT, 'dist/client'),
};
