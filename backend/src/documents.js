// Satış ve servis iş emirleri. Stok yalnızca belge tamamlanırken düşer.
const db = require('./db');
const config = require('./config');
const { HttpError } = require('./errors');
const { applyChange } = require('./stock');
const { isReserving } = require('./reservations');

const CLOSED_STATUSES = new Set(['tamamlandi', 'iptal']);

const SELECT_DOCUMENTS = `
  SELECT d.id, d.kind, d.status, d.branch_id AS "branchId", b.name AS "branchName",
         b.address AS "branchAddress", b.phone AS "branchPhone", (SELECT name FROM company) AS "companyName",
         d.customer_id AS "customerId", c.name AS "customerName", c.phone AS "customerPhone",
         d.vehicle_id AS "vehicleId", concat_ws(' · ', h.model, h.plate) AS "vehicleName",
         d.note, d.technician, d.payment_method AS "paymentMethod", d.total::float AS total, u.username,
         d.created_at AS "createdAt", d.completed_at AS "completedAt"
    FROM documents d
    JOIN branches b ON b.id = d.branch_id
    JOIN users u ON u.id = d.user_id
    LEFT JOIN customers c ON c.id = d.customer_id
    LEFT JOIN vehicles h ON h.id = d.vehicle_id`;

async function listDocuments({ kind = null, status = null, customerId = null, branchId = null, page = 1 }) {
  const where = `WHERE ($1::text IS NULL OR d.kind = $1) AND ($2::text IS NULL OR d.status = $2)
                   AND ($3::int IS NULL OR d.customer_id = $3) AND ($4::int IS NULL OR d.branch_id = $4)`;
  const params = [kind, status, customerId, branchId];
  const { total } = await db.queryOne(`SELECT count(*)::int AS total FROM documents d ${where}`, params);
  const items = await db.query(
    `${SELECT_DOCUMENTS} ${where} ORDER BY d.created_at DESC, d.id DESC
     LIMIT ${config.pageSize} OFFSET ${(page - 1) * config.pageSize}`, params);
  return { items, page, totalPages: Math.max(1, Math.ceil(total / config.pageSize)) };
}

async function getDocument(documentId) {
  const document = await db.queryOne(`${SELECT_DOCUMENTS} WHERE d.id = $1`, [documentId]);
  if (!document) throw new HttpError(404, 'Belge bulunamadı');
  const lines = await db.query(
    `SELECT l.id, l.product_id AS "productId", l.description, l.quantity,
            l.unit_price::float AS "unitPrice", l.vat_rate AS "vatRate", l.returned_quantity AS "returnedQuantity",
            CASE WHEN p.image_file IS NOT NULL THEN '/api/uploads/' || p.image_file END AS "imageUrl"
       FROM document_lines l LEFT JOIN products p ON p.id = l.product_id
      WHERE l.document_id = $1 ORDER BY l.id`, [documentId]);
  const photos = await db.query(
    `SELECT id, '/api/uploads/' || image_file AS url FROM document_photos
      WHERE document_id = $1 ORDER BY id`, [documentId]);
  return { ...document, lines, photos };
}

async function lockDocument(client, documentId) {
  const { rows } = await client.query(
    `SELECT id, kind, status, branch_id AS "branchId", customer_id AS "customerId"
       FROM documents WHERE id = $1 FOR UPDATE`, [documentId]);
  if (!rows.length) throw new HttpError(404, 'Belge bulunamadı');
  return rows[0];
}

function assertOpen(document) {
  if (CLOSED_STATUSES.has(document.status)) throw new HttpError(409, 'Bu belge kapanmış, değiştirilemez');
}

async function assertVehicleOwner(client, { vehicleId, customerId }) {
  if (!vehicleId) return;
  const { rowCount } = await client.query(
    'SELECT 1 FROM vehicles WHERE id = $1 AND customer_id = $2', [vehicleId, customerId]);
  if (!rowCount) throw new HttpError(400, 'Araç bu müşteriye ait değil');
}

async function replaceLines(client, documentId, lines) {
  await client.query('DELETE FROM document_lines WHERE document_id = $1', [documentId]);
  for (const line of lines) {
    await client.query(
      // KDV oranı üründen alınır; işçilik ve serbest kalemde genel oran uygulanır.
      `INSERT INTO document_lines (document_id, product_id, description, quantity, unit_price, vat_rate)
       VALUES ($1, $2, $3, $4, $5,
         CASE WHEN EXISTS (SELECT 1 FROM company WHERE NOT vat_enabled) THEN 0
              ELSE COALESCE((SELECT vat_rate FROM products WHERE id = $2), 20) END)`,
      [documentId, line.productId, line.description, line.quantity, line.unitPrice]);
  }
  await client.query(
    `UPDATE documents SET total = COALESCE(
       (SELECT sum(quantity * unit_price) FROM document_lines WHERE document_id = $1), 0)
      WHERE id = $1`, [documentId]);
}

const headerValues = (input) =>
  [input.status, input.customerId, input.vehicleId, input.note, input.technician];

async function insertDocument(client, input, userId) {
  await assertVehicleOwner(client, input);
  const { rows } = await client.query(
    `INSERT INTO documents (status, customer_id, vehicle_id, note, technician, kind, branch_id, user_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
    [...headerValues(input), input.kind, input.branchId, userId]);
  await replaceLines(client, rows[0].id, input.lines);
  return rows[0].id;
}

// Ürün satırlarının stoğunu düşer ve o anki alış fiyatını maliyet olarak saklar.
async function consumeStock(client, document, userId) {
  const usesReservation = isReserving(document);
  const { rows } = await client.query(
    `SELECT id, product_id AS "productId", quantity FROM document_lines
      WHERE document_id = $1 AND product_id IS NOT NULL ORDER BY product_id`, [document.id]);
  for (const line of rows) {
    await applyChange(client, {
      productId: line.productId, branchId: document.branchId, userId,
      change: -line.quantity, type: 'satis', documentId: document.id, usesReservation,
    });
    await client.query(
      'UPDATE document_lines SET unit_cost = (SELECT purchase_price FROM products WHERE id = $2) WHERE id = $1',
      [line.id, line.productId]);
  }
}

async function finish(client, documentId, paymentMethod, userId) {
  const document = await lockDocument(client, documentId);
  assertOpen(document);
  if (paymentMethod === 'veresiye' && !document.customerId) {
    throw new HttpError(400, 'Veresiye satış için müşteri seçin');
  }
  const { rowCount } = await client.query('SELECT 1 FROM document_lines WHERE document_id = $1', [documentId]);
  if (!rowCount) throw new HttpError(400, 'Belgede satır yok');
  await consumeStock(client, document, userId);
  await client.query(
    "UPDATE documents SET status = 'tamamlandi', payment_method = $2, completed_at = now() WHERE id = $1",
    [documentId, paymentMethod]);
}

// Ödeme yöntemi verilirse belge aynı işlemde tamamlanır (hızlı satış).
const createDocument = (input, userId) => db.transaction(async (client) => {
  const documentId = await insertDocument(client, input, userId);
  if (input.paymentMethod) await finish(client, documentId, input.paymentMethod, userId);
  return documentId;
});

const updateDocument = (documentId, input) => db.transaction(async (client) => {
  assertOpen(await lockDocument(client, documentId));
  await assertVehicleOwner(client, input);
  await client.query(
    'UPDATE documents SET status = $2, customer_id = $3, vehicle_id = $4, note = $5, technician = $6 WHERE id = $1',
    [documentId, ...headerValues(input)]);
  await replaceLines(client, documentId, input.lines);
});

const completeDocument = (documentId, paymentMethod, userId) =>
  db.transaction((client) => finish(client, documentId, paymentMethod, userId));

// Tamamlanmış satışta iade edilmemiş parçalar stoğa geri döner.
async function restoreStock(client, document, userId) {
  const { rows } = await client.query(
    `SELECT product_id AS "productId", quantity - returned_quantity AS change FROM document_lines
      WHERE document_id = $1 AND product_id IS NOT NULL AND quantity > returned_quantity
      ORDER BY product_id`, [document.id]);
  for (const line of rows) {
    await applyChange(client, {
      ...line, branchId: document.branchId, userId,
      type: 'iade', note: 'Satış iptali', documentId: document.id,
    });
  }
}

// Açık belgeyi herkes, tamamlanmış (yanlış girilmiş) satışı yalnızca yönetici iptal eder.
const cancelDocument = (documentId, user) => db.transaction(async (client) => {
  const document = await lockDocument(client, documentId);
  if (document.status === 'tamamlandi') {
    if (user.role !== 'admin') throw new HttpError(403, 'Tamamlanan satışı yalnızca yönetici iptal eder');
    await restoreStock(client, document, user.id);
  } else {
    assertOpen(document);
  }
  await client.query(
    "UPDATE documents SET status = 'iptal', cancelled_at = now(), cancelled_by = $2 WHERE id = $1",
    [documentId, user.id]);
});

async function returnLine(client, document, { lineId, quantity }, userId) {
  const { rows } = await client.query(
    `UPDATE document_lines SET returned_quantity = returned_quantity + $3
      WHERE id = $1 AND document_id = $2 AND returned_quantity + $3 <= quantity
      RETURNING product_id AS "productId"`, [lineId, document.id, quantity]);
  if (!rows.length) throw new HttpError(409, 'İade adedi satılan adedi aşıyor');
  await client.query('INSERT INTO returns (line_id, user_id, quantity) VALUES ($1, $2, $3)',
    [lineId, userId, quantity]);
  if (!rows[0].productId) return;
  await applyChange(client, {
    productId: rows[0].productId, branchId: document.branchId, userId,
    change: quantity, type: 'iade', documentId: document.id,
  });
}

const returnItems = (documentId, lines, userId) => db.transaction(async (client) => {
  const document = await lockDocument(client, documentId);
  if (document.status !== 'tamamlandi') throw new HttpError(409, 'Yalnızca tamamlanan satış iade alınır');
  for (const line of lines) await returnLine(client, document, line, userId);
});

const listTechnicians = async () => (await db.query(
  'SELECT DISTINCT technician FROM documents WHERE technician IS NOT NULL ORDER BY technician',
)).map((row) => row.technician);

const addPhoto = (documentId, imageFile) =>
  db.query('INSERT INTO document_photos (document_id, image_file) VALUES ($1, $2)', [documentId, imageFile]);

const removePhoto = (documentId, photoId) =>
  db.query('DELETE FROM document_photos WHERE id = $2 AND document_id = $1', [documentId, photoId]);

async function getBranchId(documentId) {
  return (await getDocument(documentId)).branchId;
}

module.exports = {
  listDocuments, getDocument, getBranchId, createDocument, updateDocument, completeDocument,
  cancelDocument, returnItems, listTechnicians, addPhoto, removePhoto,
};
