// Seçilen ürünlerin fiyatını yüzde olarak toplu değiştirir.
const db = require('./db');

const COLUMNS = { sale: 'sale_price', purchase: 'purchase_price' };
const PREVIEW_SIZE = 5;

// $1..$3: kategori, marka, tedarikçi (boşsa süzülmez), $4: yüzde, $5: tam TL'ye yuvarlama.
const scope = `archived_at IS NULL AND ($1::text IS NULL OR category = $1)
  AND ($2::text IS NULL OR tr_fold(brand) = tr_fold($2)) AND ($3::int IS NULL OR supplier_id = $3)`;
const newPrice = (column) =>
  `round((${column} * (1 + $4::numeric / 100))::numeric, CASE WHEN $5 THEN 0 ELSE 2 END)`;

async function changePrices({ category, brand, supplierId, percent, field, round, apply }) {
  const column = COLUMNS[field];
  const params = [category, brand, supplierId, percent, round];
  const sample = await db.query(
    `SELECT name, ${column}::float AS "oldPrice", ${newPrice(column)}::float AS "newPrice"
       FROM products WHERE ${scope} ORDER BY name LIMIT ${PREVIEW_SIZE}`, params);
  const { count } = await db.queryOne(
    `SELECT count(*)::int AS count FROM products WHERE ${scope}`, params.slice(0, 3));
  if (apply) {
    await db.query(
      `UPDATE products SET ${column} = ${newPrice(column)}, updated_at = now() WHERE ${scope}`, params);
  }
  return { count, sample };
}

module.exports = { changePrices };
