// The standalone output does not include static assets or the SQL migrations.
// Copy them next to the generated server so `node server.js` is self-contained.
import { cpSync, existsSync } from 'node:fs';
import path from 'node:path';

const appDirectory = path.join(import.meta.dirname, '..');
const standaloneAppDirectory = path.join(appDirectory, '.next', 'standalone', 'apps', 'pos');

if (!existsSync(standaloneAppDirectory)) {
  throw new Error(
    `Standalone output not found at ${standaloneAppDirectory}. Run next build first.`,
  );
}

const copies = [
  ['public', 'public'],
  [path.join('.next', 'static'), path.join('.next', 'static')],
  ['drizzle', 'drizzle'],
];

for (const [from, to] of copies) {
  cpSync(path.join(appDirectory, from), path.join(standaloneAppDirectory, to), {
    recursive: true,
  });
}

console.log('Copied public, .next/static and drizzle into the standalone output.');
