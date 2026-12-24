const db = require('../db');
const config = require('../config');

const branchTotals = () => db.query(
  `SELECT b.id AS "branchId", b.name AS "branchName",
          COALESCE(sum(s.quantity), 0)::int AS "totalQuantity",
          COALESCE(sum(s.quantity * p.sale_price), 0)::float AS "totalValue"
     FROM branches b
     LEFT JOIN (stock s JOIN products p ON p.id = s.product_id AND p.archived_at IS NULL)
       ON s.branch_id = b.id
    GROUP BY b.id ORDER BY b.id`);

// Sipariş önerisi: stok, minimumun iki katına tamamlanır.
const reorderList = (branchId = null) => db.query(
  `SELECT p.id AS "productId", p.name AS "productName", p.part_number AS "partNumber",
          p.barcode, b.id AS "branchId", b.name AS "branchName", s.quantity,
          s.min_stock AS "minStock", greatest(s.min_stock * 2 - s.quantity, 1) AS suggested,
          v.name AS "supplierName", v.phone AS "supplierPhone"
     FROM stock s
     JOIN products p ON p.id = s.product_id AND p.archived_at IS NULL
     JOIN branches b ON b.id = s.branch_id
     LEFT JOIN suppliers v ON v.id = p.supplier_id
    WHERE s.quantity <= s.min_stock AND ($1::int IS NULL OR s.branch_id = $1)
    ORDER BY v.name NULLS LAST, s.quantity, p.name`, [branchId]);

// Stokta duran ama belirtilen süredir satılmayan parçalar.
const deadStock = (days) => db.query(
  `SELECT p.id AS "productId", p.name AS "productName", sum(s.quantity)::int AS quantity,
          sum(s.quantity * p.purchase_price)::float AS "tiedUp"
     FROM products p JOIN stock s ON s.product_id = p.id
    WHERE p.archived_at IS NULL
      AND NOT EXISTS (SELECT 1 FROM stock_movements m WHERE m.product_id = p.id
                        AND m.type IN ('satis', 'cikis') AND m.created_at > now() - make_interval(days => $1))
      AND EXISTS (SELECT 1 FROM stock_movements m WHERE m.product_id = p.id
                    AND m.created_at <= now() - make_interval(days => $1))
    GROUP BY p.id HAVING sum(s.quantity) > 0 ORDER BY "tiedUp" DESC LIMIT 50`, [days]);

async function getOverview() {
  const counts = await db.queryOne(
    `SELECT (SELECT count(*) FROM products WHERE archived_at IS NULL)::int AS "productCount",
            (SELECT count(*) FROM stock s JOIN products p ON p.id = s.product_id
              WHERE p.archived_at IS NULL AND s.quantity <= s.min_stock)::int AS "lowStockCount",
            (SELECT count(*) FROM documents WHERE kind = 'servis'
              AND status IN ('acik', 'beklemede'))::int AS "openServiceCount",
            (now() AT TIME ZONE $1)::date::text AS today`, [config.timeZone]);
  return { ...counts, branches: await branchTotals() };
}

module.exports = { reorderList, deadStock, getOverview };
