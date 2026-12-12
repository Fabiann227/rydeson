// Starts the standalone production server built by `npm run build`.
// APP_ORIGIN, SESSION_SECRET and DATABASE_PATH must be set in the environment.
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const serverFile = path.join(
  import.meta.dirname,
  '..',
  '.next',
  'standalone',
  'apps',
  'pos',
  'server.js',
);

if (!existsSync(serverFile)) {
  throw new Error('Build output not found. Run `npm run build --workspace @rydeson/pos` first.');
}

process.env.PORT ??= '4400';
// An absolute DATABASE_PATH is unaffected; a relative one is resolved from where the
// command was run, before the standalone server changes the working directory.
if (process.env.DATABASE_PATH) {
  process.env.DATABASE_PATH = path.resolve(process.env.DATABASE_PATH);
}

await import(pathToFileURL(serverFile).href);
