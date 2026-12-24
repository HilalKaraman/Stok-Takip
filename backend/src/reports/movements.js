const db = require('../db');
const config = require('../config');

async function listMovements({ productId = null, branchId = null, page = 1 }) {
  const where = `WHERE ($1::int IS NULL OR m.product_id = $1)
                   AND ($2::int IS NULL OR m.branch_id = $2)`;
  const params = [productId, branchId];
  const { total } = await db.queryOne(
    `SELECT count(*)::int AS total FROM stock_movements m ${where}`, params);
  const items = await db.query(
    `SELECT m.id, m.type, m.change, m.note, m.created_at AS "createdAt",
            m.document_id AS "documentId", p.id AS "productId", p.name AS "productName",
            b.name AS "branchName", c.name AS "counterpartBranchName", u.username
       FROM stock_movements m
       JOIN products p ON p.id = m.product_id
       JOIN branches b ON b.id = m.branch_id
       JOIN users u ON u.id = m.user_id
       LEFT JOIN branches c ON c.id = m.counterpart_branch_id
      ${where}
      ORDER BY m.created_at DESC, m.id DESC
      LIMIT ${config.pageSize} OFFSET ${(page - 1) * config.pageSize}`,
    params,
  );
  return { items, page, totalPages: Math.max(1, Math.ceil(total / config.pageSize)) };
}

module.exports = { listMovements };
