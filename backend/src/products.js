const db = require('./db');
const config = require('./config');
const { HttpError } = require('./errors');
const { reservedSql } = require('./reservations');

// Her ürün, tüm şubelerin stok bilgisiyle birlikte döner.
const SELECT_PRODUCTS = `
  SELECT p.id, p.barcode, p.part_number AS "partNumber", p.name, p.category, p.brand,
         p.compatible_model AS "compatibleModel", p.description, p.alt_codes AS "altCodes",
         p.supplier_id AS "supplierId", v.name AS "supplierName", p.vat_rate AS "vatRate",
         p.purchase_price::float AS "purchasePrice", p.sale_price::float AS "salePrice",
         CASE WHEN p.image_file IS NOT NULL THEN '/api/uploads/' || p.image_file END AS "imageUrl",
         (SELECT json_agg(json_build_object(
                    'branchId', b.id,
                    'branchName', b.name,
                    'quantity', COALESCE(s.quantity, 0),
                    'minStock', COALESCE(s.min_stock, 5),
                    'reserved', ${reservedSql('p.id', 'b.id')},
                    'location', s.location) ORDER BY b.id)
            FROM branches b
            LEFT JOIN stock s ON s.branch_id = b.id AND s.product_id = p.id) AS stocks
    FROM products p
    LEFT JOIN suppliers v ON v.id = p.supplier_id
   WHERE p.archived_at IS NULL`;

const escapeLike = (text) => text.replace(/[\\%_]/g, '\\$&');

// Aramadaki her kelime ürünün herhangi bir alanında geçmeli.
function searchCondition(search, params) {
  const words = search.split(/\s+/).filter(Boolean);
  return words.map((word) => {
    params.push(`%${escapeLike(word)}%`);
    return ` AND tr_fold(concat_ws(' ', p.name, p.barcode, p.part_number, p.brand,
             p.compatible_model, p.category, array_to_string(p.alt_codes, ' ')))
             LIKE tr_fold($${params.length})`;
  }).join('');
}

// Şube seçiliyse o şubede stoğu olanlar; "azalanlar" ise seçili (yoksa herhangi bir) şubede azalanlar.
function stockCondition({ branchId, low }, params) {
  if (!branchId && !low) return '';
  const rules = ['s.product_id = p.id', low ? 's.quantity <= s.min_stock' : 's.quantity > 0'];
  if (branchId) {
    params.push(branchId);
    rules.push(`s.branch_id = $${params.length}`);
  }
  return ` AND EXISTS (SELECT 1 FROM stock s WHERE ${rules.join(' AND ')})`;
}

function filterCondition({ search = '', category, ...stockFilters }, params) {
  let condition = searchCondition(search, params);
  if (category) {
    params.push(category);
    condition += ` AND p.category = $${params.length}`;
  }
  return condition + stockCondition(stockFilters, params);
}

async function listProducts({ page = 1, ...filters }) {
  const params = [];
  const filtered = SELECT_PRODUCTS + filterCondition(filters, params);
  const { total } = await db.queryOne(`SELECT count(*)::int AS total FROM (${filtered}) f`, params);
  const items = await db.query(
    `${filtered} ORDER BY p.name, p.id LIMIT ${config.pageSize} OFFSET ${(page - 1) * config.pageSize}`,
    params,
  );
  return { items, total, page, totalPages: Math.max(1, Math.ceil(total / config.pageSize)) };
}

const listAllProducts = () => db.query(`${SELECT_PRODUCTS} ORDER BY p.name, p.id`);

// Okutulan kod önce barkodla, eşleşme yoksa parça numarası ve muadil kodlarla aranır.
async function findByCode(code) {
  const byBarcode = await db.query(`${SELECT_PRODUCTS} AND p.barcode = $1`, [code]);
  if (byBarcode.length) return byBarcode;
  return db.query(
    `${SELECT_PRODUCTS} AND (p.part_number = $1 OR $1 = ANY(p.alt_codes)) ORDER BY p.name`, [code]);
}

async function getProduct(productId) {
  const product = await db.queryOne(`${SELECT_PRODUCTS} AND p.id = $1`, [productId]);
  if (!product) throw new HttpError(404, 'Ürün bulunamadı');
  return product;
}

const listCategories = async () => (await db.query(
  'SELECT DISTINCT category FROM products WHERE archived_at IS NULL ORDER BY category',
)).map((row) => row.category);

// Kodu olmayan parça için etiket basılabilecek benzersiz bir kod üretilir.
const generateBarcode = () => `STK${Date.now().toString(36).toUpperCase()}`;

const COLUMNS = {
  barcode: 'barcode', name: 'name', partNumber: 'part_number', category: 'category', brand: 'brand',
  compatibleModel: 'compatible_model', description: 'description', altCodes: 'alt_codes',
  supplierId: 'supplier_id', purchasePrice: 'purchase_price', salePrice: 'sale_price',
  vatRate: 'vat_rate', imageFile: 'image_file',
};

const columnEntries = (fields) =>
  Object.entries(fields).filter(([key, value]) => COLUMNS[key] && value !== undefined);

async function insertProduct(client, fields) {
  const entries = columnEntries({ ...fields, barcode: fields.barcode || generateBarcode() });
  const { rows } = await client.query(
    `INSERT INTO products (${entries.map(([key]) => COLUMNS[key]).join(', ')})
     VALUES (${entries.map((_, index) => `$${index + 1}`).join(', ')}) RETURNING id`,
    entries.map(([, value]) => value),
  );
  return rows[0].id;
}

// Yalnızca verilen alanlar değişir; verilmeyen (undefined) alanlar korunur.
async function updateProduct(client, productId, fields) {
  const entries = columnEntries(fields);
  const assignments = entries.map(([key], index) => `${COLUMNS[key]} = $${index + 2}`);
  await client.query(
    `UPDATE products SET ${[...assignments, 'updated_at = now()'].join(', ')} WHERE id = $1`,
    [productId, ...entries.map(([, value]) => value)],
  );
}

module.exports = {
  listProducts, listAllProducts, findByCode, getProduct, listCategories, insertProduct, updateProduct,
};
