import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getSqlite } from '@/db/client';
import { DomainError } from '@/domain/errors';
import { OUTBOX_EVENTS } from '@/domain/outbox';
import { ALL_BRANCHES } from '@/lib/scope';
import { BRANCH_A, BRANCH_B, setupTestDatabase, type TestDatabase } from '@/test/helpers';
import { listOutbox } from './queries';
import { OUTBOX_PAGE_SIZE } from './schema';

/**
 * **FR-64's reader.** The appender has existed since slice 3; this is the owner's view of it,
 * and the four claims ADR 0009 makes about the outbox, tested against the real database
 * rather than asserted in a comment:
 *
 * 1. the schema cannot record a send;
 * 2. no recipient label can hold a telephone number (NFR-7, BR-6);
 * 3. nothing in the application sends, retries or marks a message;
 * 4. no server module can make an outbound request at all (NFR-16).
 */
let database: TestDatabase;

beforeAll(async () => {
  database = await setupTestDatabase();
});

beforeEach(() => {
  database.clock.set(new Date('2026-11-25T03:30:00.000Z'));
});

afterAll(() => {
  database.cleanup();
});

describe('what the owner reads (FR-64)', () => {
  it('shows the stored text, the event, the recipient and the reference', () => {
    const list = listOutbox({}, ALL_BRANCHES, database.clock, 'id');

    expect(list.totalItems).toBeGreaterThan(0);
    const message = list.items[0];
    expect(OUTBOX_EVENTS).toContain(message.event);
    expect(message.messageText.length).toBeGreaterThanOrEqual(10);
    expect(message.recipientLabel.length).toBeGreaterThanOrEqual(2);
    expect(message.at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('carries no status field at all, so nothing can branch on one (ADR 0009)', () => {
    const list = listOutbox({}, ALL_BRANCHES, database.clock, 'id');

    for (const message of list.items) {
      expect(Object.keys(message).sort()).toEqual([
        'at',
        'branch',
        'event',
        'id',
        'locale',
        'messageText',
        'recipientLabel',
        'recipientRole',
        'referenceId',
        'referenceKind',
      ]);
    }
    expect(JSON.stringify(list)).not.toContain('"status"');
    expect(JSON.stringify(list)).not.toContain('sent_at');
  });

  it('names a role and a branch as the recipient, never a telephone number (NFR-7)', () => {
    const list = listOutbox({}, ALL_BRANCHES, database.clock, 'id');

    for (const message of list.items) {
      expect(message.recipientLabel).not.toMatch(/\d{6}/);
      expect(['owner', 'staff']).toContain(message.recipientRole);
    }
  });

  it('is newest first, with the id breaking a tie on the same instant', () => {
    const list = listOutbox({}, ALL_BRANCHES, database.clock, 'id');

    const instants = list.items.map((message) => Date.parse(message.at));
    expect(instants).toEqual([...instants].sort((a, b) => b - a));
    const tied = list.items.filter(
      (message, index) =>
        index > 0 && Date.parse(message.at) === Date.parse(list.items[index - 1].at),
    );
    for (const message of tied) {
      const previous = list.items[list.items.indexOf(message) - 1];
      expect(previous.id).toBeGreaterThan(message.id);
    }
  });

  it('reports whether a row was composed in the other language', () => {
    const list = listOutbox({}, ALL_BRANCHES, database.clock, 'en');

    // The seed composes in Indonesian, so reading in English must flag it rather than
    // silently showing a message in a language the reader did not choose.
    expect(list.items.some((message) => message.locale === 'id')).toBe(true);
    expect(list.hasOtherLanguage).toBe(true);
    expect(listOutbox({}, ALL_BRANCHES, database.clock, 'id').hasOtherLanguage).toBe(false);
  });
});

describe('the filters and the paging boundary (FR-64)', () => {
  it('filters by event', () => {
    const list = listOutbox({ event: 'daily_closing' }, ALL_BRANCHES, database.clock, 'id');

    expect(list.items.length).toBeGreaterThan(0);
    expect(list.items.every((message) => message.event === 'daily_closing')).toBe(true);
  });

  it('filters by branch and leaves out the other branch entirely', () => {
    const list = listOutbox({}, { kind: 'one', branchId: BRANCH_A.id }, database.clock, 'id');

    expect(list.items.length).toBeGreaterThan(0);
    expect(list.items.every((message) => message.branch?.id === BRANCH_A.id)).toBe(true);
    expect(JSON.stringify(list)).not.toContain(BRANCH_B.id);
    expect(JSON.stringify(list)).not.toContain(BRANCH_B.name);
  });

  it('serves the last page for a page past the end, and says which page it served', () => {
    const list = listOutbox({ page: 9999 }, ALL_BRANCHES, database.clock, 'id');

    expect(list.pageRequested).toBe(9999);
    expect(list.page).toBe(list.totalPages);
    expect(list.items.length).toBeGreaterThan(0);
    expect((list.page - 1) * list.pageSize + 1).toBeLessThanOrEqual(list.totalItems);
  });

  it('serves 50 per page', () => {
    expect(listOutbox({}, ALL_BRANCHES, database.clock, 'id').pageSize).toBe(OUTBOX_PAGE_SIZE);
  });

  it('refuses a range that ends before it starts', () => {
    expect(() =>
      listOutbox({ from: '2026-11-25', to: '2026-11-01' }, ALL_BRANCHES, database.clock, 'id'),
    ).toThrow(DomainError);
  });
});

describe('the claims ADR 0009 makes, against the real database', () => {
  it('holds every stored message as not sent, and the CHECK admits nothing else', () => {
    const sqlite = getSqlite();
    const rows = sqlite.prepare('SELECT DISTINCT status FROM message_outbox').all();

    expect(rows).toEqual([{ status: 'not_sent' }]);
    expect(() =>
      sqlite.prepare("UPDATE message_outbox SET status = 'sent' WHERE id = 1").run(),
    ).toThrow();
    expect(() =>
      sqlite.prepare("UPDATE message_outbox SET status = 'queued' WHERE id = 1").run(),
    ).toThrow();
  });

  it('refuses a recipient label carrying six consecutive digits', () => {
    expect(() =>
      getSqlite()
        .prepare("UPDATE message_outbox SET recipient_label = '081234567890' WHERE id = 1")
        .run(),
    ).toThrow();
  });

  it('has no endpoint that creates, sends or marks a message', async () => {
    const { API_POLICIES } = await import('@/lib/route-policy');

    const names = Object.keys(API_POLICIES).map((name) => name.toLowerCase());
    expect(names.filter((name) => name.includes('message'))).toEqual([]);
    expect(names.filter((name) => name.includes('outbox'))).toEqual([]);
    expect(names.filter((name) => name.includes('notif'))).toEqual([]);
  });

  it('makes no outbound request from any server module (NFR-16)', () => {
    // The ESLint rule of ADR 0009 point 5 fails the build on one of these; this is the same
    // claim checked from the other side, so deleting the rule does not quietly pass.
    const root = path.join(process.cwd(), 'src');
    const files = readdirSync(root, { recursive: true, encoding: 'utf8' })
      .map((entry) => entry.replaceAll('\\', '/'))
      .filter((entry) => /\.(ts|tsx)$/.test(entry))
      .filter((entry) => !entry.includes('.test.'))
      // Runs in the browser, by design, and is the rule's one exemption.
      .filter((entry) => entry !== 'lib/api-client.ts');

    const offenders: string[] = [];
    for (const entry of files) {
      const source = readFileSync(path.join(root, entry), 'utf8');
      const calls = [
        /\bfetch\s*\(/,
        /\bXMLHttpRequest\b/,
        /from '(node:)?https?'/,
        /require\('(node:)?https?'\)/,
        /\bundici\b/,
        /\baxios\b/,
        /navigator\.sendBeacon/,
        /new WebSocket\(/,
        /new EventSource\(/,
      ];
      if (calls.some((pattern) => pattern.test(source))) {
        offenders.push(entry);
      }
    }

    expect(offenders).toEqual([]);
  });

  it('keeps the ESLint rule that forbids an outbound call in place', () => {
    const config = readFileSync(path.join(process.cwd(), 'eslint.config.mjs'), 'utf8');

    expect(config).toContain("'no-restricted-globals'");
    expect(config).toContain("name: 'fetch'");
    expect(config).toContain("'node:http'");
    expect(config).toContain('src/features/**/*.{ts,tsx}');
    expect(config).toContain('src/lib/**/*.{ts,tsx}');
  });
});
