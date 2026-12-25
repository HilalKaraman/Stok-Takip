// Ciro, maliyet ve tahsilat raporları. İadeler yapıldıkları gün eksi olarak sayılır.
const db = require('../db');
const config = require('../config');

// $1: ilk gün, $2: son gün, $3: şube (boşsa hepsi), $4: saat dilimi.
const SALE_EVENTS = `
  WITH events AS (
    SELECT d.completed_at AS at, d.branch_id, d.payment_method AS method, l.product_id,
           l.description, l.quantity, l.vat_rate, l.quantity * l.unit_price AS revenue,
           l.quantity * l.unit_cost AS cost
      FROM documents d JOIN document_lines l ON l.document_id = d.id
     WHERE d.status = 'tamamlandi'
    UNION ALL
    SELECT r.created_at, d.branch_id, d.payment_method, l.product_id, l.description,
           -r.quantity, l.vat_rate, -r.quantity * l.unit_price, -r.quantity * l.unit_cost
      FROM returns r
      JOIN document_lines l ON l.id = r.line_id
      JOIN documents d ON d.id = l.document_id
     WHERE d.status = 'tamamlandi'
  ), period AS (
    SELECT *, (at AT TIME ZONE $4)::date AS day FROM events
     WHERE (at AT TIME ZONE $4)::date BETWEEN $1::date AND $2::date
       AND ($3::int IS NULL OR branch_id = $3)
  )`;

const totals = (params) => db.queryOne(
  `${SALE_EVENTS}
   SELECT COALESCE(sum(revenue), 0)::float AS revenue,
          round(COALESCE(sum((revenue - cost) * 100 / (100 + vat_rate)), 0), 2)::float AS profit,
          round(COALESCE(sum(revenue * vat_rate / (100 + vat_rate)), 0), 2)::float AS vat,
          COALESCE(sum(revenue) FILTER (WHERE product_id IS NULL), 0)::float AS labor
     FROM period`, params);

// Satış olmayan günler de sıfır olarak döner.
const daily = (params) => db.query(
  `${SALE_EVENTS}
   SELECT to_char(g.day, 'YYYY-MM-DD') AS day, b.id AS "branchId",
          COALESCE(sum(p.revenue), 0)::float AS revenue
     FROM generate_series($1::date, $2::date, interval '1 day') AS g(day)
     CROSS JOIN branches b
     LEFT JOIN period p ON p.day = g.day::date AND p.branch_id = b.id
    WHERE $3::int IS NULL OR b.id = $3
    GROUP BY g.day, b.id ORDER BY g.day, b.id`, params);

const byMethod = (params) => db.query(
  `${SALE_EVENTS}
   SELECT method, sum(revenue)::float AS amount FROM period GROUP BY method ORDER BY amount DESC`,
  params);

const topProducts = (params) => db.query(
  `${SALE_EVENTS}
   SELECT product_id AS "productId", max(description) AS name,
          sum(quantity)::int AS quantity, sum(revenue)::float AS revenue
     FROM period WHERE product_id IS NOT NULL
    GROUP BY product_id HAVING sum(quantity) > 0 ORDER BY revenue DESC LIMIT 10`, params);

// Kasaya giren para: peşin satışlar (iadeler düşülmüş) ve veresiye tahsilatları.
const cashIn = (params) => db.query(
  `${SALE_EVENTS}, money AS (
     SELECT method, revenue AS amount FROM period WHERE method <> 'veresiye'
     UNION ALL
     SELECT method, amount FROM payments
      WHERE (created_at AT TIME ZONE $4)::date BETWEEN $1::date AND $2::date
        AND ($3::int IS NULL OR branch_id = $3)
   )
   SELECT method, sum(amount)::float AS amount FROM money GROUP BY method ORDER BY method`, params);

// Kasadan çıkan: giderler, peşin mal alışları ve tedarikçi ödemeleri.
const OUTGOING = `
  WITH outgoing AS (
    SELECT method, amount, created_at, branch_id, TRUE AS is_expense FROM expenses
    UNION ALL
    SELECT method, total, created_at, branch_id, FALSE FROM purchases WHERE method <> 'veresiye'
    UNION ALL
    SELECT method, amount, created_at, branch_id, FALSE FROM supplier_payments
  ), period AS (
    SELECT * FROM outgoing
     WHERE (created_at AT TIME ZONE $4)::date BETWEEN $1::date AND $2::date
       AND ($3::int IS NULL OR branch_id = $3)
  )`;

const cashOut = (params) => db.query(
  `${OUTGOING} SELECT method, sum(amount)::float AS amount FROM period GROUP BY method ORDER BY method`, params);

const expenseTotal = async (params) => (await db.queryOne(
  `${OUTGOING} SELECT COALESCE(sum(amount) FILTER (WHERE is_expense), 0)::float AS total FROM period`,
  params)).total;

async function getSalesReport({ from, to, branchId = null }) {
  const params = [from, to, branchId, config.timeZone];
  return {
    ...await totals(params),
    daily: await daily(params),
    byMethod: await byMethod(params),
    topProducts: await topProducts(params),
    cashIn: await cashIn(params),
    cashOut: await cashOut(params),
    expenses: await expenseTotal(params),
  };
}

module.exports = { getSalesReport };
