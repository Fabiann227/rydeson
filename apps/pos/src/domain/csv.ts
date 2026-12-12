/**
 * The CSV writer (FR-60). Pure: it takes rows and gives back one string.
 *
 * Two hazards a spreadsheet adds to what is otherwise a trivial format, and the two
 * decisions taken about them here rather than at the call site:
 *
 * 1. **Formula injection.** Excel, LibreOffice and Google Sheets evaluate a cell whose text
 *    begins with `=`, `+`, `-` or `@`, and a leading tab or carriage return can smuggle one
 *    of those to the front. A branch or an account in this demo is named by a visitor, so a
 *    branch called `=HYPERLINK("http://jahat.invalid","klik")` would otherwise become a link in
 *    the owner's spreadsheet. Quoting does not help: a reader strips the quotes before it
 *    decides, so `"=1+1"` still evaluates. A leading apostrophe does help — every one of the
 *    three treats `'` as "the rest is text" — so `textCell` prefixes one.
 * 2. **The guard must not reach the numbers.** Gross profit can be negative, and `-5000`
 *    quoted or apostrophied stops being a number to sum. The writer therefore has two cell
 *    kinds: `numberCell`, which this module builds itself out of an integer and so can never
 *    carry a formula, and `textCell`, which is the only kind the guard is applied to.
 *
 * The byte-order mark is the third decision: Excel on Windows reads a CSV without one in the
 * system code page, which turns "Cabang Antapani" into mojibake the moment a name carries a
 * character outside ASCII. `BOM` is prepended by `toCsv`, so a caller cannot forget it.
 */

/** UTF-8 byte-order mark. Excel needs it to read the file as UTF-8 (FR-60). */
export const BOM = '﻿';

/** The line separator of RFC 4180, which is also what Excel expects. */
export const CSV_LINE_BREAK = '\r\n';

/** The characters that make a spreadsheet treat a cell as a formula rather than as text. */
const FORMULA_LEADERS = ['=', '+', '-', '@', '\t', '\r'];

export type CsvCell = { kind: 'text'; value: string } | { kind: 'number'; value: number };

export function textCell(value: string): CsvCell {
  return { kind: 'text', value };
}

/**
 * A whole number, written without a thousands separator (FR-60). A negative value keeps its
 * minus sign, because it is a number and not text: the injection guard never runs here.
 */
export function numberCell(value: number): CsvCell {
  if (!Number.isInteger(value)) {
    throw new RangeError(`A CSV number cell takes a whole number, not ${value}`);
  }
  return { kind: 'number', value };
}

/**
 * Neutralises a leading formula character by prefixing an apostrophe, then quotes per RFC
 * 4180 when the text carries a comma, a quote or a line break. A field that needs neither is
 * written as it is, so a file of ordinary names stays readable in a text editor.
 */
function renderText(value: string): string {
  const guarded = FORMULA_LEADERS.some((leader) => value.startsWith(leader)) ? `'${value}` : value;
  return /[",\r\n]/.test(guarded) ? `"${guarded.replaceAll('"', '""')}"` : guarded;
}

function renderCell(cell: CsvCell): string {
  return cell.kind === 'number' ? String(cell.value) : renderText(cell.value);
}

/**
 * A header row and the data rows as one CSV document, with the byte-order mark. A file with
 * no data rows is the header row alone, which is what `/kelola-data` promises for a range
 * with no transactions (04-ui-plan.md 13.26).
 */
export function toCsv(header: string[], rows: CsvCell[][]): string {
  const lines = [
    header.map((label) => renderText(label)).join(','),
    ...rows.map((row) => row.map(renderCell).join(',')),
  ];
  return BOM + lines.join(CSV_LINE_BREAK) + CSV_LINE_BREAK;
}

/**
 * A download name a browser and a file system both accept: no separator, no reserved
 * character, and the range in it so two exports do not overwrite each other.
 */
export function csvFileName(prefix: string, from: string, to: string): string {
  const safe = (value: string) => value.replaceAll(/[^0-9A-Za-z-]/g, '');
  return `${safe(prefix)}-${safe(from)}-${safe(to)}.csv`;
}
