#!/usr/bin/env node
/**
 * PreToolUse hook (Write | Edit): stops credentials from being written into the repository.
 *
 * - Blocks content that matches a high-confidence secret pattern.
 * - Asks for confirmation before writing a real .env file (never .env.example).
 *
 * It reports which pattern matched, never the matched value. If it cannot parse its input it
 * exits 0, so a hook fault never blocks normal work.
 */
import { basename } from 'node:path';

const PATTERNS = [
  ['a private key block', /-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/],
  ['an AWS access key ID', /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  ['an Anthropic API key', /\bsk-ant-[A-Za-z0-9_-]{20,}/],
  ['an OpenAI-style API key', /\bsk-(?:proj-)?[A-Za-z0-9]{32,}\b/],
  ['a Stripe live key', /\b(?:sk|rk)_live_[A-Za-z0-9]{16,}\b/],
  [
    'a GitHub token',
    /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b|\bgithub_pat_[A-Za-z0-9_]{40,}\b/,
  ],
  ['a Slack token', /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/],
  ['a Slack webhook URL', /hooks\.slack\.com\/services\/T[A-Z0-9]+\/B[A-Z0-9]+\/[A-Za-z0-9]{16,}/],
  ['a Google API key', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['a Resend API key', /\bre_[A-Za-z0-9]{8,}_[A-Za-z0-9]{16,}\b/],
  [
    'a database URL with an embedded password',
    /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^\s:@/]+:[^\s@/]{6,}@(?!localhost|127\.0\.0\.1|db\b|postgres\b)/,
  ],
  [
    'a hardcoded credential assignment',
    /\b(?:api[_-]?key|secret(?:[_-]?key)?|access[_-]?token|auth[_-]?token|password|passwd)\b["']?\s*[:=]\s*["'](?!.*(?:example|placeholder|changeme|your[_-]|xxx|<|\$\{|process\.env|import\.meta))[A-Za-z0-9+/_=-]{24,}["']/i,
  ],
];

function read(stream) {
  return new Promise((resolve) => {
    let data = '';
    stream.setEncoding('utf8');
    stream.on('data', (chunk) => (data += chunk));
    stream.on('end', () => resolve(data));
    stream.on('error', () => resolve(''));
  });
}

let input;
try {
  input = JSON.parse(await read(process.stdin));
} catch {
  process.exit(0);
}

const toolInput = input?.tool_input ?? {};
const filePath = String(toolInput.file_path ?? '');
const content = String(toolInput.content ?? toolInput.new_string ?? '');
const name = basename(filePath.replaceAll('\\', '/'));

const hit = PATTERNS.find(([, pattern]) => pattern.test(content));
if (hit) {
  console.error(
    `Blocked: the content for ${name || 'this file'} looks like it contains ${hit[0]}. ` +
      'Secrets must not be written to the repository. Read the value from an environment ' +
      'variable and document only the variable NAME in .env.example. ' +
      'If this is a real credential that was pasted into the conversation, tell the user it should be rotated.',
  );
  process.exit(2);
}

// Real env files hold real values; make the person confirm each write.
const isEnvFile = /^\.env(\..+)?$/.test(name) && !/\.(example|sample|template)$/.test(name);
if (isEnvFile) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'ask',
        permissionDecisionReason: `${name} is a real environment file and is not committed. Confirm that writing it is intended; document variable names in .env.example instead.`,
      },
    }),
  );
}

process.exit(0);
