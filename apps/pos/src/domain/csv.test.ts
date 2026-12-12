import { describe, expect, it } from 'vitest';
import { BOM, csvFileName, CSV_LINE_BREAK, numberCell, textCell, toCsv } from './csv';

/**
 * The two hazards a spreadsheet adds to CSV, tested as behaviour rather than as formatting:
 * a text field must not be able to execute, and Indonesian text must survive Excel.
 *
 * `features/reports/export.test.ts` proves the same two properties of the real file the
 * endpoint serves; these are the unit tests of the rule itself.
 */
describe('formula injection (FR-60)', () => {
  it.each([
    ['=1+1', "'=1+1"],
    [
      '=HYPERLINK("http://contoh.invalid","klik")',
      '\'=HYPERLINK(""http://contoh.invalid"",""klik"")',
    ],
    ['+1234', "'+1234"],
    ['-SUM(A1:A9)', "'-SUM(A1:A9)"],
    ['@SUM(A1)', "'@SUM(A1)"],
    ['\tdipimpin tab', "'\tdipimpin tab"],
  ])('neutralises a text field beginning %s', (value, expectedStart) => {
    const document = toCsv(['Kolom'], [[textCell(value)]]);

    const field = document.split(CSV_LINE_BREAK)[1];
    // Quoted or not, the field's first character inside the quotes is the apostrophe, so the
    // reader treats the rest as text (quoting alone does not stop a formula).
    expect(field.replace(/^"/, '')).toMatch(/^'/);
    expect(field.replace(/^"/, '').replace(/"$/, '')).toBe(expectedStart);
  });

  it('leaves an ordinary name untouched and unquoted', () => {
    const document = toCsv(['Kolom'], [[textCell('Cabang Dago')]]);

    expect(document.split(CSV_LINE_BREAK)[1]).toBe('Cabang Dago');
  });

  it('guards a header label too, so a translated header cannot carry one', () => {
    // The byte-order mark is part of the first line; the label follows it, guarded.
    expect(toCsv(['=jahat'], []).split(CSV_LINE_BREAK)[0]).toBe(`${BOM}'=jahat`);
  });

  it('does not touch a negative number, which must stay summable', () => {
    const document = toCsv(['Laba kotor'], [[numberCell(-5000)]]);

    expect(document.split(CSV_LINE_BREAK)[1]).toBe('-5000');
    expect(document).not.toContain("'-5000");
  });

  it('refuses a number cell that is not whole, rather than writing a fraction', () => {
    expect(() => numberCell(1500.5)).toThrow(RangeError);
  });
});

describe('quoting per RFC 4180', () => {
  it('quotes a field holding a comma and doubles an inner quote', () => {
    const document = toCsv(
      ['A', 'B'],
      [[textCell('Bandung, Jawa Barat'), textCell('Kopi "Spesial"')]],
    );

    expect(document.split(CSV_LINE_BREAK)[1]).toBe('"Bandung, Jawa Barat","Kopi ""Spesial"""');
  });

  it('quotes a field holding a line break, so one row stays one line', () => {
    const document = toCsv(['A'], [[textCell('baris satu\nbaris dua')]]);

    // Three lines: the header, the quoted field's two, and the trailing break.
    expect(document.split(CSV_LINE_BREAK)[1]).toBe('"baris satu\nbaris dua"');
  });
});

describe('encoding and shape (FR-60)', () => {
  it('begins with the UTF-8 byte-order mark, so Excel reads it as UTF-8', () => {
    expect(toCsv(['Kolom'], []).startsWith(BOM)).toBe(true);
    expect(Buffer.from(toCsv(['Kolom'], []), 'utf8').subarray(0, 3)).toEqual(
      Buffer.from([0xef, 0xbb, 0xbf]),
    );
  });

  it('keeps Indonesian text byte-identical through a UTF-8 round trip', () => {
    const name = 'Cabang Antapani — Teh Melati “Botol”';
    const document = toCsv(['Cabang'], [[textCell(name)]]);

    const decoded = Buffer.from(document, 'utf8').toString('utf8');
    expect(decoded).toContain(name);
  });

  it('separates rows with CRLF and ends the last row with one', () => {
    const document = toCsv(['A'], [[textCell('satu')], [textCell('dua')]]);

    expect(document).toBe(`${BOM}A\r\nsatu\r\ndua\r\n`);
  });

  it('is the header row alone when the range holds nothing (plan 13.26)', () => {
    const document = toCsv(['A', 'B'], []);

    expect(document).toBe(`${BOM}A,B\r\n`);
  });
});

describe('the download name', () => {
  it('holds the range and nothing a header or a file system could choke on', () => {
    expect(csvFileName('transaksi-takar-pos', '2026-11-01', '2026-11-30')).toBe(
      'transaksi-takar-pos-2026-11-01-2026-11-30.csv',
    );
  });

  it('strips anything that is not a digit, a letter or a hyphen', () => {
    expect(csvFileName('a"; rm -rf /', '2026-11-01', '2026-11-01')).toBe(
      'arm-rf-2026-11-01-2026-11-01.csv',
    );
  });
});
