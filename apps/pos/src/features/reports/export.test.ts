import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { BOM } from '@/domain/csv';
import { updateBranch } from '@/features/branches/service';
import { completeSale } from '@/features/checkout/service';
import { updateStaffAccount } from '@/features/staff/service';
import { resetRateLimitsForTests } from '@/lib/rate-limit';
import {
  BRANCH_A,
  BRANCH_B,
  call,
  ownerActor,
  saleRequest,
  setupTestDatabase,
  signInAsOwner,
  signInAsStaffA,
  staffActorA,
  STAFF_A,
  TEST_TODAY,
  type TestDatabase,
} from '@/test/helpers';
import { GET as exportTransactions } from '@/app/api/v1/reports/transactions.csv/route';

/**
 * **FR-60 over HTTP, against a real SQLite file, as both roles.**
 *
 * The injection and encoding cases are proved on the file the endpoint really served, written
 * to disk and read back as bytes — not on a string the test built itself. `test-results/`
 * keeps the artefacts so they can be opened in a spreadsheet by hand.
 */
let database: TestDatabase;
let ownerCookie: string;
let staffCookie: string;

const ARTEFACTS = path.join(process.cwd(), 'test-results', 'export');

type ErrorBody = { error: { code: string; message: string; fields?: Record<string, string> } };

async function download(
  query: string,
  cookie: string | undefined,
): Promise<{ status: number; text: string; headers: Headers; body: ErrorBody }> {
  const response = await call<ErrorBody>(exportTransactions, 'GET', { query, cookie });
  return {
    status: response.status,
    text: response.text,
    headers: response.headers,
    body: response.body,
  };
}

/** Writes the served file out and reads it back, so every assertion is about real bytes. */
function openFile(name: string, text: string): { bytes: Buffer; lines: string[] } {
  mkdirSync(ARTEFACTS, { recursive: true });
  const file = path.join(ARTEFACTS, name);
  writeFileSync(file, text, 'utf8');
  const bytes = readFileSync(file);
  return {
    bytes,
    lines: bytes
      .toString('utf8')
      .split('\r\n')
      .filter((line) => line !== ''),
  };
}

function sell(branchId: string) {
  return completeSale(
    saleRequest(branchId, [{ sku: 'KOP-001', quantity: 2 }]) as never,
    branchId,
    staffActorA(),
    'id',
    database.clock,
  );
}

beforeAll(async () => {
  database = await setupTestDatabase();
  ownerCookie = await signInAsOwner();
  staffCookie = await signInAsStaffA();
});

beforeEach(() => {
  resetRateLimitsForTests();
});

afterAll(() => {
  database.cleanup();
});

describe('who may download it (FR-60, BR-5)', () => {
  it('refuses an anonymous request with 401', async () => {
    const response = await download(`from=${TEST_TODAY}&to=${TEST_TODAY}`, undefined);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('unauthenticated');
  });

  it('refuses a staff session with 403 and hands over no bytes of file', async () => {
    const response = await download(`from=${TEST_TODAY}&to=${TEST_TODAY}`, staffCookie);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('forbidden');
    expect(response.headers.get('content-disposition')).toBeNull();
    expect(response.text).not.toContain(BOM);
  });

  it('refuses a staff session naming its own branch, which is a role rule and not a scope rule', async () => {
    const response = await download(`branchIds=${BRANCH_A.id}`, staffCookie);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('forbidden');
  });

  it('serves the owner the file, as an attachment the browser will download', async () => {
    const response = await download(`from=${TEST_TODAY}&to=${TEST_TODAY}`, ownerCookie);

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('text/csv; charset=utf-8');
    expect(response.headers.get('content-disposition')).toBe(
      `attachment; filename="transaksi-takar-pos-${TEST_TODAY}-${TEST_TODAY}.csv"`,
    );
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('cache-control')).toBe('no-store');
  });
});

describe('the refusals, each by name (FR-60)', () => {
  it('refuses a range that ends before it starts: 422 range_end_before_start', async () => {
    const response = await download(`from=${TEST_TODAY}&to=2026-11-01`, ownerCookie);

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('validation_failed');
    expect(response.body.error.fields).toEqual({ to: 'range_end_before_start' });
  });

  it('refuses a range starting before the history the demo holds: 422 range_outside_history', async () => {
    const response = await download(`from=2026-01-01&to=${TEST_TODAY}`, ownerCookie);

    expect(response.status).toBe(422);
    expect(response.body.error.fields).toEqual({ from: 'range_outside_history' });
  });

  it('refuses 61 days, the first range longer than FR-30 allows: 422 range_too_long', async () => {
    // The history reaches exactly 60 days back and the limit is 60 dates, so the only range
    // that is too long without also being outside the history is the full window plus today.
    const response = await download(`from=2026-09-26&to=${TEST_TODAY}`, ownerCookie);

    expect(response.status).toBe(422);
    expect(response.body.error.fields).toEqual({ from: 'range_too_long' });
  });

  it('refuses a date that is not a date: 422 range_invalid_date', async () => {
    const response = await download('from=25-11-2026&to=2026-11-25', ownerCookie);

    expect(response.status).toBe(422);
    expect(response.body.error.fields).toEqual({ from: 'range_invalid_date' });
  });

  it('refuses a branch id that is not a UUID: 422 invalid_format', async () => {
    const response = await download('branchIds=bukan-uuid', ownerCookie);

    expect(response.status).toBe(422);
    expect(response.body.error.fields).toEqual({ branchIds: 'invalid_format' });
  });

  it('refuses an undeclared parameter rather than ignoring it (strictObject)', async () => {
    // A caller that believes `?status=void` narrows the file must be told that it does not.
    // The handler names only the declared parameters, so the schema never sees `status`;
    // what proves the refusal is the schema itself, driven directly.
    const { transactionExportParamsSchema } = await import('./schema');

    const parsed = transactionExportParamsSchema.safeParse({
      from: TEST_TODAY,
      to: TEST_TODAY,
      status: 'void',
    });

    expect(parsed.success).toBe(false);
  });
});

describe('what is in the file (FR-60)', () => {
  it('has the fourteen named columns, in order, and one row per transaction', async () => {
    sell(BRANCH_A.id);
    const response = await download(`from=${TEST_TODAY}&to=${TEST_TODAY}`, ownerCookie);
    const file = openFile('transaksi-hari-ini.csv', response.text);

    expect(file.lines[0].replace(BOM, '').split(',')).toEqual([
      'Cabang',
      'Nomor',
      'Tanggal usaha',
      'Jam WIB',
      'Akun',
      'Status',
      'Subtotal',
      'Diskon',
      'Diskon promo',
      'Pajak',
      'Total',
      'Metode pembayaran',
      'HPP',
      'Laba kotor',
    ]);
    expect(file.lines.length).toBeGreaterThan(1);
    for (const line of file.lines.slice(1)) {
      expect(line.split(',').length).toBeGreaterThanOrEqual(14);
    }
  });

  it('writes amounts as whole numbers with no thousands separator', async () => {
    const response = await download(`from=${TEST_TODAY}&to=${TEST_TODAY}`, ownerCookie);
    const file = openFile('angka.csv', response.text);

    const row = file.lines[1].split(',');
    for (const index of [6, 7, 8, 9, 10, 12, 13]) {
      expect(row[index], `column ${index} is a plain integer`).toMatch(/^-?\d+$/);
    }
  });

  it('names the branch, the account and the status in words', async () => {
    const response = await download(`from=${TEST_TODAY}&to=${TEST_TODAY}`, ownerCookie);
    const file = openFile('kata.csv', response.text);

    const body = file.lines.slice(1).join('\n');
    expect(body).toContain(BRANCH_A.name);
    expect(body).toContain(STAFF_A.displayName);
    expect(body).toMatch(/Selesai|Dibatalkan/);
    expect(body).toMatch(/Tunai|QRIS \(simulasi\)/);
  });

  it('narrows to the named branches and leaves the others out', async () => {
    const response = await download(
      `from=${TEST_TODAY}&to=${TEST_TODAY}&branchIds=${BRANCH_A.id}`,
      ownerCookie,
    );
    const file = openFile('satu-cabang.csv', response.text);

    expect(file.lines.length).toBeGreaterThan(1);
    expect(file.bytes.toString('utf8')).not.toContain(BRANCH_B.name);
  });

  it('is the header row alone for a range with no transactions (plan 13.26)', async () => {
    const response = await download('from=2026-09-30&to=2026-09-30', ownerCookie);
    const file = openFile('kosong.csv', response.text);

    expect(response.status).toBe(200);
    expect(file.lines).toHaveLength(1);
    expect(file.bytes.toString('utf8')).toBe(`${BOM}${file.lines[0].replace(BOM, '')}\r\n`);
  });

  it('serves the English header when the request carries the English cookie (NFR-9)', async () => {
    const response = await call<never>(exportTransactions, 'GET', {
      query: `from=${TEST_TODAY}&to=${TEST_TODAY}`,
      cookie: ownerCookie,
      headers: { cookie: `${ownerCookie}; pos_locale=en` },
    });
    const file = openFile('header-en.csv', response.text);

    expect(file.lines[0]).toContain('Cost of goods');
    expect(file.lines[0]).toContain('Gross profit');
    // The figures do not change with the language: a spreadsheet has to parse them.
    expect(file.lines[1].split(',')[6]).toMatch(/^-?\d+$/);
  });
});

describe('the file is safe to open in a spreadsheet (FR-60)', () => {
  it('neutralises a branch name that would otherwise execute as a formula', async () => {
    // A visitor may rename a branch, and the demo's passwords are published, so this is the
    // real path by which a formula reaches the owner's spreadsheet.
    updateBranch(
      BRANCH_A.id,
      { name: '=HYPERLINK("http://jahat.invalid","klik")' },
      ownerActor(),
      database.clock,
    );
    sell(BRANCH_A.id);

    const response = await download(`from=${TEST_TODAY}&to=${TEST_TODAY}`, ownerCookie);
    const file = openFile('injeksi-cabang.csv', response.text);

    const text = file.bytes.toString('utf8');
    expect(text).toContain('=HYPERLINK');
    // Every occurrence is preceded by the apostrophe that makes the cell text, never by a
    // cell boundary or a bare opening quote.
    for (const match of text.matchAll(/=HYPERLINK/g)) {
      expect(text.slice(Math.max(0, match.index - 1), match.index)).toBe("'");
    }
    // Restore, so the rest of the suite sees the seeded name.
    updateBranch(BRANCH_A.id, { name: BRANCH_A.name }, ownerActor(), database.clock);
  });

  it('neutralises an account name beginning with each of the four leaders', async () => {
    for (const name of ['=1+1 (Demo)', '+62 (Demo)', '-SUM(A1) (Demo)', '@akun (Demo)']) {
      updateStaffAccount(STAFF_A.id, { displayName: name }, ownerActor(), database.clock);
      sell(BRANCH_A.id);

      const response = await download(`from=${TEST_TODAY}&to=${TEST_TODAY}`, ownerCookie);
      const file = openFile(
        `injeksi-akun-${name[0] === '=' ? 'sama' : name[0]}.csv`,
        response.text,
      );
      const text = file.bytes.toString('utf8');

      // The guarded name is present, and the unguarded one never starts a cell.
      expect(text).toContain(`'${name}`);
      expect(text).not.toMatch(
        new RegExp(`(^|,|\\r\\n)${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'm'),
      );
    }
    updateStaffAccount(
      STAFF_A.id,
      { displayName: STAFF_A.displayName },
      ownerActor(),
      database.clock,
    );
  });

  it('begins with the UTF-8 byte-order mark, as bytes on disk', async () => {
    const response = await download(`from=${TEST_TODAY}&to=${TEST_TODAY}`, ownerCookie);
    const file = openFile('bom.csv', response.text);

    expect(file.bytes.subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
  });

  it('carries Indonesian text through unchanged, read back from disk', async () => {
    updateBranch(BRANCH_A.id, { name: 'Cabang Anéh — “Kopi”' }, ownerActor(), database.clock);
    sell(BRANCH_A.id);

    const response = await download(`from=${TEST_TODAY}&to=${TEST_TODAY}`, ownerCookie);
    const file = openFile('utf8.csv', response.text);

    expect(file.bytes.toString('utf8')).toContain('Cabang Anéh — “Kopi”');
    updateBranch(BRANCH_A.id, { name: BRANCH_A.name }, ownerActor(), database.clock);
  });

  it('ends every row with CRLF, so one transaction is one line', async () => {
    const response = await download(`from=${TEST_TODAY}&to=${TEST_TODAY}`, ownerCookie);
    const file = openFile('crlf.csv', response.text);

    const text = file.bytes.toString('utf8');
    expect(text.endsWith('\r\n')).toBe(true);
    // No bare newline outside a quoted field: the only `\n` are the ones in `\r\n`.
    expect((text.match(/\n/g) ?? []).length).toBe((text.match(/\r\n/g) ?? []).length);
  });
});
