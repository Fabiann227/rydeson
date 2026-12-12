import path from 'node:path';
import type { NextConfig } from 'next';

const isProductionBuild = process.env.NODE_ENV === 'production';

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=()',
  },
  { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
  // Browsers ignore this header over plain HTTP, so a local production run is unaffected.
  ...(isProductionBuild ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000' }] : []),
];

/**
 * `/absensi` is the one path that may open the camera (FR-53, FR-54, architecture 13.2).
 * MDN's default allow-list for `camera` is `self`, and a policy that blocks the feature makes
 * `getUserMedia()` reject with `NotAllowedError` — so the global `camera=()` above would
 * break the attendance screen, and this entry re-opens it for that one path and nothing else.
 * Microphone, geolocation and payment stay closed here too.
 *
 * Next.js applies the **last** matching entry for a repeated header key, so this must come
 * after the catch-all rule. `apps/pos/e2e/attendance-and-notes.spec.ts` asserts both values
 * over real HTTP, because the ordering is the whole mechanism.
 */
const cameraPageHeaders = securityHeaders.map((header) =>
  header.key === 'Permissions-Policy'
    ? { key: header.key, value: 'camera=(self), microphone=(), geolocation=(), payment=()' }
    : header,
);

const nextConfig: NextConfig = {
  output: 'standalone',
  // The workspace root: dependencies are hoisted there, so tracing must start from it.
  outputFileTracingRoot: path.join(import.meta.dirname, '..', '..'),
  outputFileTracingIncludes: {
    '/*': [
      '../../node_modules/better-sqlite3/lib/**/*',
      '../../node_modules/better-sqlite3/prebuilds/linux-x64.node',
      '../../node_modules/better-sqlite3/prebuilds/win32-x64.node',
    ],
  },
  poweredByHeader: false,
  // `next dev` would otherwise write an AGENTS.md into this folder. Agent instructions for
  // this repository are maintained in `.claude/` and `CLAUDE.md`.
  agentRules: false,
  productionBrowserSourceMaps: false,
  // The app uses plain <img> only. This turns the image optimiser off, so /_next/image is
  // not an endpoint that anyone can make resize images on the server.
  images: { unoptimized: true },
  typescript: {
    // Type checking runs in `npm run check`; the image build skips it to save memory.
    ignoreBuildErrors: process.env.POS_SKIP_TYPECHECK === '1',
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      { source: '/absensi', headers: cameraPageHeaders },
    ];
  },
};

export default nextConfig;
