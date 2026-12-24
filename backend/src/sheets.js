// Ürün listesini Excel/CSV ile dışa ve içe aktarır. İki yön aynı sütun adlarını kullanır.
const multer = require('multer');
const { readSheet } = require('read-excel-file/node');
const config = require('./config');
const db = require('./db');
const { HttpError } = require('./errors');
const { listAllProducts, insertProduct, updateProduct } = require('./products');
const { setQuantity } = require('./stock');
const { parseCsv, toCsv } = require('./csv');

const uploadSheet = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxImportBytes, files: 1 },
}).single('file');

const FIELDS = [
  ['barcode', 'Barkod'], ['name', 'Ürün Adı'], ['partNumber', 'Parça No'], ['category', 'Kategori'],
  ['brand', 'Marka'], ['compatibleModel', 'Uyumlu Model'], ['altCodes', 'Muadil Kodlar'],
  ['purchasePrice', 'Alış Fiyatı'], ['salePrice', 'Satış Fiyatı'], ['vatRate', 'KDV'], ['description', 'Açıklama'],
];
const NUMBER_FIELDS = new Set(['purchasePrice', 'salePrice', 'vatRate']);
const stockHeader = (branch) => `Stok ${branch.name}`;

const listBranches = () => db.query('SELECT id, name FROM branches ORDER BY id');

async function exportProducts() {
  const branches = await listBranches();
  const header = [...FIELDS.map(([, title]) => title), ...branches.map(stockHeader)];
  const rows = (await listAllProducts()).map((product) => [
    ...FIELDS.map(([key]) => (key === 'altCodes' ? product.altCodes.join(', ') : product[key])),
    ...product.stocks.map((stock) => stock.quantity),
  ]);
  return toCsv([header, ...rows]);
}

async function readRows(file) {
  if (!file) throw new HttpError(400, 'Dosya seçin');
  const isExcel = file.originalname.toLowerCase().endsWith('.xlsx');
  try {
    return isExcel ? await readSheet(file.buffer) : parseCsv(file.buffer.toString('utf8'));
  } catch {
    throw new HttpError(400, 'Dosya okunamadı. Excel (.xlsx) veya CSV yükleyin.');
  }
}

// "1.250,50" ve "1250.50" biçimlerinin ikisi de kabul edilir.
function parseNumber(value) {
  if (typeof value === 'number') return value;
  const text = value.includes(',') ? value.replace(/\./g, '').replace(',', '.') : value;
  return Number(text);
}

function readNumber(value, label, rowNumber) {
  const number = parseNumber(value);
  if (!Number.isFinite(number) || number < 0) {
    throw new HttpError(400, `${rowNumber}. satır: "${label}" sayı olmalı`);
  }
  return number;
}

// Boş hücre "değiştirme" demektir.
function readProduct(cells, rowNumber) {
  const product = {};
  for (const [key, title] of FIELDS) {
    const value = cells[title];
    if (value === null || value === undefined || value === '') continue;
    if (NUMBER_FIELDS.has(key)) product[key] = readNumber(value, title, rowNumber);
    else product[key] = String(value).trim();
  }
  if (product.altCodes) product.altCodes = product.altCodes.split(/[,;]/).map((c) => c.trim()).filter(Boolean);
  return product;
}

async function saveRow(client, cells, rowNumber, context) {
  const fields = readProduct(cells, rowNumber);
  const { rows } = fields.barcode ? await client.query(
    'SELECT id FROM products WHERE barcode = $1 AND archived_at IS NULL', [fields.barcode]) : { rows: [] };
  if (!rows.length && !fields.name) throw new HttpError(400, `${rowNumber}. satır: "Ürün Adı" boş`);
  const productId = rows[0]?.id ?? await insertProduct(client, fields);
  if (rows.length) await updateProduct(client, productId, fields);
  for (const branch of context.branches) {
    const value = cells[stockHeader(branch)];
    if (value === null || value === undefined || value === '') continue;
    const quantity = Math.round(readNumber(value, stockHeader(branch), rowNumber));
    await setQuantity(client, { productId, branchId: branch.id, userId: context.userId, quantity, note: 'Excel aktarımı' });
  }
  return rows.length ? 'updated' : 'created';
}

// Tek bir hatalı satır varsa hiçbir şey kaydedilmez.
async function importProducts(file, userId) {
  const [header = [], ...body] = await readRows(file);
  const titles = header.map((title) => String(title ?? '').trim());
  if (!titles.includes('Ürün Adı')) throw new HttpError(400, 'İlk satırda "Ürün Adı" başlığı olmalı');
  if (body.length > config.maxImportRows) throw new HttpError(400, `En fazla ${config.maxImportRows} satır yüklenebilir`);
  const context = { branches: await listBranches(), userId };
  return db.transaction(async (client) => {
    const summary = { created: 0, updated: 0 };
    for (const [index, row] of body.entries()) {
      if (row.every((cell) => cell === null || cell === '')) continue;
      const cells = Object.fromEntries(titles.map((title, column) => [title, row[column]]));
      summary[await saveRow(client, cells, index + 2, context)] += 1;
    }
    return summary;
  });
}

module.exports = { uploadSheet, exportProducts, importProducts };
