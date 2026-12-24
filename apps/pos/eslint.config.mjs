import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';
import { defineConfig, globalIgnores } from 'eslint/config';

const FEATURES = [
  'auth',
  'activity',
  'branches',
  'staff',
  'catalog',
  'checkout',
  'sales',
  'stock',
  'supply',
  'reports',
  'settings',
  'cash',
  'outbox',
  'demo',
  'landing',
];

/**
 * The one-way exceptions to "a feature never imports another feature" (architecture section 4,
 * with the additions recorded in `apps/pos/README.md`). Each entry names the **files** that may
 * be imported, not the feature:
 *
 * - `activity/repository` is the single append function every write calls (FR-61). Section 4's
 *   arrow table lists it for the operational features; slice 1 adds the catalogue, branch,
 *   staff and settings features, because FR-61 covers their changes too.
 * - `stock/repository` is the only writer of branch product stock (invariant P), and
 *   `supply/repository` the only writer of supply stock (invariant S).
 * - `branches/repository` is read to check that a target branch exists and is active (FR-38).
 * - `sales` reads the sale that `checkout` owns.
 * - `auth/service` holds the bcrypt work factor, so `staff` hashes a new password through it.
 * - `outbox/repository` is the single append function of the simulated WhatsApp outbox
 *   (FR-64, ADR 0009); `cash` appends the two events of architecture 10.4 inside its own
 *   transaction, which is what stops a stored message disagreeing with its deposit.
 * - `demo` loads the seed and the published accounts.
 */
const ALLOWED_CROSS_FEATURE = {
  branches: ['activity/repository'],
  staff: ['activity/repository', 'auth/service', 'branches/repository'],
  catalog: ['activity/repository'],
  checkout: ['activity/repository', 'stock/repository'],
  sales: ['activity/repository', 'stock/repository', 'checkout/repository', 'checkout/schema'],
  stock: ['activity/repository', 'branches/repository'],
  supply: ['activity/repository', 'branches/repository'],
  settings: ['activity/repository'],
  cash: ['activity/repository', 'branches/repository', 'outbox/repository'],
  demo: ['auth/demo-accounts', 'auth/service', 'stock/repository'],
};

const restrict = (patterns) => ['error', { patterns }];

const featureBoundaries = FEATURES.map((feature) => {
  const allowed = ALLOWED_CROSS_FEATURE[feature] ?? [];
  const otherFeatures = [...new Set(allowed.map((path) => path.split('/')[0]))];
  return {
    files: [`src/features/${feature}/**/*.{ts,tsx}`],
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-imports': restrict([
        {
          // gitignore-style: restrict every feature, re-open this one, then for each
          // exception re-open the folder, restrict its files, and re-open the one file.
          group: [
            '@/features/*',
            `!@/features/${feature}`,
            ...otherFeatures.flatMap((other) => [`!@/features/${other}`, `@/features/${other}/*`]),
            ...allowed.map((path) => `!@/features/${path}`),
          ],
          message: 'A feature must not import another feature (architecture section 4).',
        },
        { group: ['@/app/*'], message: 'Features do not depend on routes.' },
      ]),
    },
  };
});

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  globalIgnores(['.next/**', 'next-env.d.ts', 'drizzle/**']),
  {
    files: ['src/domain/**/*.ts'],
    ignores: ['src/domain/**/*.test.ts'],
    rules: {
      'no-restricted-imports': restrict([
        {
          group: ['@/*', 'next', 'next/*', 'react', 'react-dom', 'drizzle-orm', 'drizzle-orm/*'],
          message: 'The domain is pure: no I/O, no framework, nothing from the application.',
        },
      ]),
    },
  },
  ...featureBoundaries,
  {
    files: ['src/app/**/*.{ts,tsx}'],
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-imports': restrict([
        {
          group: ['drizzle-orm', 'drizzle-orm/*', 'better-sqlite3', '@/db/*'],
          message: 'Routes contain no SQL: call one feature function instead.',
        },
        {
          group: ['@/features/*/repository'],
          message: 'Routes call a service or a query, never a repository.',
        },
      ]),
    },
  },
  {
    /**
     * Module rule 6 (architecture section 4), which is how FR-35 and NFR-16 are kept
     * mechanically rather than by review: no server code makes an outbound request. The one
     * exception is `lib/api-client.ts`, which runs in the browser.
     */
    files: ['src/features/**/*.{ts,tsx}', 'src/lib/**/*.{ts,tsx}', 'src/db/**/*.ts'],
    ignores: ['src/lib/api-client.ts', '**/*.test.ts'],
    rules: {
      // Exact module names, not patterns: a pattern of `http` would also match
      // `./http/client-address`, which is this application's own HTTP wrapper.
      'no-restricted-imports': [
        'error',
        {
          paths: [
            'node:http',
            'node:https',
            'node:http2',
            'node:net',
            'node:dgram',
            'node:tls',
            'http',
            'https',
            'http2',
            'net',
            'undici',
            'axios',
            'node-fetch',
          ].map((name) => ({
            name,
            message:
              'No outbound request from server code: the four integrations are simulated in-app (ADR 0009, NFR-16).',
          })),
        },
      ],
      'no-restricted-globals': [
        'error',
        {
          name: 'fetch',
          message:
            'No outbound request from server code: the four integrations are simulated in-app (ADR 0009, NFR-16).',
        },
      ],
      'no-restricted-properties': [
        'error',
        {
          object: 'globalThis',
          property: 'fetch',
          message: 'No outbound request from server code (ADR 0009, NFR-16).',
        },
      ],
    },
  },
  {
    // Transactions are synchronous: better-sqlite3 commits at the first `await`.
    files: ['src/features/**/repository.ts', 'src/features/demo/seed/apply.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: ':function[async=true]',
          message: 'Data access is synchronous; no async functions here (architecture 6.5).',
        },
        { selector: 'AwaitExpression', message: 'No await in data access (architecture 6.5).' },
      ],
    },
  },
]);
