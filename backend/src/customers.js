const db = require('./db');
const { HttpError } = require('./errors');

// Bakiye = veresiye satışlar − veresiyeden iadeler − tahsilatlar.
const BALANCE = `
  (COALESCE((SELECT sum(d.total) FROM documents d
              WHERE d.customer_id = c.id AND d.payment_method = 'veresiye' AND d.status = 'tamamlandi'), 0)
 - COALESCE((SELECT sum(r.quantity * l.unit_price) FROM returns r
              JOIN document_lines l ON l.id = r.line_id
              JOIN documents d ON d.id = l.document_id
             WHERE d.customer_id = c.id AND d.payment_method = 'veresiye' AND d.status = 'tamamlandi'), 0)
 - COALESCE((SELECT sum(amount) FROM payments WHERE customer_id = c.id), 0))::float`;

const SELECT_CUSTOMERS = `
  SELECT c.id, c.name, c.phone, c.address, c.note, ${BALANCE} AS balance FROM customers c`;

const searchCustomers = (search = '') => db.query(
  `${SELECT_CUSTOMERS}
    WHERE tr_fold(concat_ws(' ', c.name, c.phone)) LIKE '%' || tr_fold($1) || '%'
       OR EXISTS (SELECT 1 FROM vehicles h WHERE h.customer_id = c.id
                   AND tr_fold(concat_ws(' ', h.plate, h.serial_no)) LIKE '%' || tr_fold($1) || '%')
    ORDER BY c.name LIMIT 100`, [search]);

async function getCustomer(customerId) {
  const customer = await db.queryOne(`${SELECT_CUSTOMERS} WHERE c.id = $1`, [customerId]);
  if (!customer) throw new HttpError(404, 'Müşteri bulunamadı');
  const vehicles = await db.query(
    'SELECT id, model, plate, serial_no AS "serialNo" FROM vehicles WHERE customer_id = $1 ORDER BY id',
    [customerId]);
  const payments = await db.query(
    `SELECT id, amount::float AS amount, method, note, created_at AS "createdAt"
       FROM payments WHERE customer_id = $1 ORDER BY created_at DESC`, [customerId]);
  return { ...customer, vehicles, payments };
}

module.exports = { searchCustomers, getCustomer };
