#!/usr/bin/env node
/**
 * PostToolUse hook (Write | Edit): formats the file that was just changed with the
 * repository's Prettier, in process (no shell, no extra install).
 *
 * Silent and non-blocking by design: if Prettier is not installed, the file type is not
 * supported, the file is ignored, or anything fails, it exits 0 and does nothing.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const FORMATTABLE = new Set([
  '.astro',
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.css',
  '.scss',
  '.json',
  '.md',
  '.yaml',
  '.yml',
  '.html',
  '.vue',
  '.svelte',
]);

function read(stream) {
  return new Promise((done) => {
    let data = '';
    stream.setEncoding('utf8');
    stream.on('data', (chunk) => (data += chunk));
    stream.on('end', () => done(data));
    stream.on('error', () => done(''));
  });
}

try {
  const input = JSON.parse(await read(process.stdin));
  const root = resolve(process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd());
  const file = resolve(String(input?.tool_input?.file_path ?? ''));
  const inside = relative(root, file);

  const skip =
    !inside ||
    inside.startsWith('..') ||
    /(^|[\\/])(node_modules|dist|\.astro|\.git|temp)([\\/]|$)/.test(inside) ||
    !FORMATTABLE.has(extname(file).toLowerCase()) ||
    !existsSync(file);
  if (skip) process.exit(0);

  const entry = join(root, 'node_modules', 'prettier', 'index.mjs');
  if (!existsSync(entry)) process.exit(0);
  const prettier = await import(pathToFileURL(entry).href);

  const info = await prettier.getFileInfo(file, { ignorePath: join(root, '.prettierignore') });
  if (info.ignored || !info.inferredParser) process.exit(0);

  const options = (await prettier.resolveConfig(file)) ?? {};
  const source = await readFile(file, 'utf8');
  const formatted = await prettier.format(source, { ...options, filepath: file });
  if (formatted !== source) await writeFile(file, formatted, 'utf8');
} catch {
  // Formatting is a convenience; never let it interrupt the work.
}

process.exit(0);
