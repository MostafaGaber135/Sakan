// Builds CSV files that open safely in spreadsheet apps: quotes where needed, and no cell
// that a spreadsheet would run as a formula. Use `toCsv(header, rows)` in export routes.
const FORMULA_START = /^[=+\-@\t\r]/;
const NEEDS_QUOTES = /[",\r\n]/;

export function csvCell(value: string | number) {
  let text = String(value);
  if (typeof value === 'string' && FORMULA_START.test(text)) {
    text = `'${text}`;
  }
  return NEEDS_QUOTES.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(header: string[], rows: (string | number)[][]) {
  return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
}
