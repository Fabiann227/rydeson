#!/usr/bin/env node
/**
 * PostToolUse hook (Write | Edit): checks interface files for values that bypass the design
 * system — raw hex colours and arbitrary Tailwind values such as `text-[13px]`.
 *
 * It does not undo the edit. It exits 2 so the finding is shown to Claude, which then fixes it
 * or justifies it. Rule: .claude/rules/design-system.md
 *
 * Exemptions: the token package itself, and any line containing `theme-color` (the browser
 * meta tag needs a literal) or the marker `allow-raw-value`.
 */
import { existsSync, readFileSync } from 'node:fs';
import { extname, relative, resolve } from 'node:path';

const UI_FILES = new Set(['.astro', '.tsx', '.jsx', '.vue', '.svelte', '.css', '.scss', '.html']);
const HEX = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/;
// Arbitrary length, colour, or font-size values in a Tailwind class. Layout expressions such
// as `grid-cols-[1fr_auto]` or selector variants such as `[&::marker]:` are left alone.
const ARBITRARY = /\b[a-z][a-z0-9-]*-\[(?:#|-?\d*\.?\d+(?:px|rem|em|pt|%)\]|rgb|hsl|oklch)/;

function read(stream) {
  return new Promise((done) => {
    let data = '';
    stream.setEncoding('utf8');
    stream.on('data', (chunk) => (data += chunk));
    stream.on('end', () => done(data));
    stream.on('error', () => done(''));
  });
}

let findings = [];
let shown = '';

try {
  const input = JSON.parse(await read(process.stdin));
  const root = resolve(process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd());
  const file = resolve(String(input?.tool_input?.file_path ?? ''));
  const inside = relative(root, file).replaceAll('\\', '/');
  shown = inside;

  const applies =
    inside.startsWith('apps/') &&
    !/(^|\/)(node_modules|dist|\.astro)\//.test(inside) &&
    UI_FILES.has(extname(file).toLowerCase()) &&
    existsSync(file);
  if (!applies) process.exit(0);

  const lines = readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, index) => {
    if (/theme-color|allow-raw-value/.test(line)) return;
    // HTML entities (&#8594;) and URL fragments are not colours.
    const text = line.replace(/&#\w+;/g, '').replace(/(?:href|url)\s*[=(]\s*["']?#[\w-]*/g, '');
    if (HEX.test(text)) findings.push(`${index + 1}: raw hex colour — use a design token`);
    if (ARBITRARY.test(text)) {
      findings.push(`${index + 1}: arbitrary Tailwind value — use the scale or add a token`);
    }
  });
} catch {
  process.exit(0);
}

if (findings.length > 0) {
  console.error(
    `Design-system check for ${shown}:\n` +
      findings
        .slice(0, 12)
        .map((finding) => `  line ${finding}`)
        .join('\n') +
      '\nColours, sizes and radii come from @rydeson/design-tokens (see .claude/rules/design-system.md). ' +
      'Fix these, or add `allow-raw-value` on the line with a reason if a literal is genuinely required.',
  );
  process.exit(2);
}

process.exit(0);
