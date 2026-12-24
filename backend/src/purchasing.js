// Tedarikçi cari hesabı ve işletme giderleri.
const db = require('./db');
const config = require('./config');
const { HttpError } = require('./errors');

// Borç = veresiye alışlar − tedarikçiye ödemeler.
const SELECT_SUPPLIERS = `
  SELECT v.id, v.name, v.phone,
         (COALESCE((SELECT sum(total) FROM purchases WHERE supplier_id = v.id AND method = 'veresiye'), 0)
        - COALESCE((SELECT sum(amount) FROM supplier_payments WHERE supplier_id = v.id), 0))::float AS balance
    FROM suppliers v`;

const listSuppliers = () => db.query(`${SELECT_SUPPLIERS} ORDER BY v.name`);

async function getSupplier(supplierId) {
  const supplier = await db.queryOne(`${SELECT_SUPPLIERS} WHERE v.id = $1`, [supplierId]);
  if (!supplier) throw new HttpError(404, 'Tedarikçi bulunamadı');
  const entries = await db.query(
    `SELECT 'alis' AS type, id, total::float AS amount, method, note, created_at AS "createdAt"
       FROM purchases WHERE supplier_id = $1
      UNION ALL
     SELECT 'odeme', id, amount::float, method, note, created_at
       FROM supplier_payments WHERE supplier_id = $1
      ORDER BY "createdAt" DESC`, [supplierId]);
  return { ...supplier, entries };
}

// $1: ay (YYYY-MM), $2: şube (boşsa hepsi), $3: saat dilimi.
const listExpenses = ({ month, branchId = null }) => db.query(
  `SELECT e.id, e.category, e.amount::float AS amount, e.method, e.note, e.created_at AS "createdAt",
          b.name AS "branchName", u.username
     FROM expenses e JOIN branches b ON b.id = e.branch_id JOIN users u ON u.id = e.user_id
    WHERE to_char(e.created_at AT TIME ZONE $3, 'YYYY-MM') = $1 AND ($2::int IS NULL OR e.branch_id = $2)
    ORDER BY e.created_at DESC`, [month, branchId, config.timeZone]);

module.exports = { listSuppliers, getSupplier, listExpenses };
