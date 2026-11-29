import { defineConfig } from 'vitest/config';
import { fileURLToPath, URL } from 'node:url';

/**
 * The server/shared code uses NodeNext-style `.js` import specifiers that point
 * at `.ts` sources. This tiny resolver lets Vitest (Vite) load them.
 */
export default defineConfig({
  plugins: [
    {
      name: 'js-to-ts-resolver',
      enforce: 'pre',
      async resolveId(source, importer) {
        // node:sqlite is a newer builtin Vite's externalizer doesn't know yet.
        if (source === 'node:sqlite') return { id: source, external: true };
        if (source.endsWith('.js') && importer && (importer.includes('/server/') || importer.includes('/shared/') || importer.includes('/tests/'))) {
          const resolved = await this.resolve(source.replace(/\.js$/, '.ts'), importer, { skipSelf: true });
          if (resolved) return resolved;
        }
        return null;
      },
    },
  ],
  resolve: {
    alias: {
      '@shared': fileURLToPath(new URL('./shared', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
    fileParallelism: false,
  },
});
