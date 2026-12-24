// Türkçe Excel'in doğrudan açtığı biçim: ";" ayraçlı, UTF-8 BOM'lu CSV.
const BOM = '﻿';
const FORMULA_START = /^[=+\-@\t\r]/;

function formatCell(value) {
  let text = value === null || value === undefined ? '' : String(value);
  if (typeof value === 'number') text = text.replace('.', ',');
  // Excel'in hücreyi formül olarak çalıştırmasını engeller.
  else if (FORMULA_START.test(text)) text = `'${text}`;
  return /[";\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const toCsv = (rows) => BOM + rows.map((row) => row.map(formatCell).join(';')).join('\r\n');

function detectSeparator(text) {
  const [firstLine] = text.split('\n', 1);
  return firstLine.includes(';') ? ';' : ',';
}

function parseCsv(input) {
  const text = input.replace(BOM, '');
  const separator = detectSeparator(text);
  const cellPattern = new RegExp(`("(?:[^"]|"")*"|[^"${separator}\\r\\n]*)(${separator}|\\r?\\n|$)`, 'gy');
  const rows = [];
  let row = [];
  for (const [, raw, end] of text.matchAll(cellPattern)) {
    row.push(raw.startsWith('"') ? raw.slice(1, -1).replace(/""/g, '"') : raw.trim());
    if (end === separator) continue;
    rows.push(row);
    row = [];
    if (end === '') break;
  }
  return rows;
}

module.exports = { toCsv, parseCsv };
