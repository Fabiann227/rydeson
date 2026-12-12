/**
 * Module hooks for the concurrency test's worker threads, which run the real service code
 * in plain Node (TypeScript types are stripped by Node itself). The hooks add what the
 * bundler normally provides: the `@/` alias, extensionless imports, and a stand-in for
 * `server-only`.
 */
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const sourceRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

function withExtension(filePath) {
  const candidates = [filePath, `${filePath}.ts`, path.join(filePath, 'index.ts')];
  return candidates.find((candidate) => existsSync(candidate) && path.extname(candidate) !== '');
}

export async function resolve(specifier, context, nextResolve) {
  if (specifier === 'server-only') {
    return { url: 'data:text/javascript,export {};', shortCircuit: true };
  }
  let target;
  if (specifier.startsWith('@/')) {
    target = path.join(sourceRoot, specifier.slice(2));
  } else if (specifier.startsWith('.') && context.parentURL?.startsWith('file:')) {
    target = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier);
  }
  const resolved = target && withExtension(target);
  return resolved
    ? { url: pathToFileURL(resolved).href, shortCircuit: true }
    : nextResolve(specifier, context);
}
