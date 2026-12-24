const db = require('./db');
const { HttpError } = require('./errors');

async function assertActiveProduct(client, productId) {
  const { rowCount } = await client.query(
    'SELECT 1 FROM products WHERE id = $1 AND archived_at IS NULL FOR NO KEY UPDATE',
    [productId],
  );
  if (!rowCount) throw new HttpError(404, 'Ürün bulunamadı');
}

// Stok satırını yoksa oluşturur ve işlem bitene kadar kilitler.
async function lockStock(client, productId, branchId) {
  await client.query(
    'INSERT INTO stock (product_id, branch_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
    [productId, branchId],
  );
  const { rows } = await client.query(
    'SELECT quantity FROM stock WHERE product_id = $1 AND branch_id = $2 FOR UPDATE',
    [productId, branchId],
  );
  return rows[0].quantity;
}

async function applyChange(client, movement) {
  const { productId, branchId, change } = movement;
  const current = await lockStock(client, productId, branchId);
  if (current + change < 0) {
    throw new HttpError(409, `Yetersiz stok! Mevcut: ${current}, istenen: ${-change}`);
  }
  await client.query(
    'UPDATE stock SET quantity = quantity + $3 WHERE product_id = $1 AND branch_id = $2',
    [productId, branchId, change],
  );
  await client.query(
    `INSERT INTO stock_movements
       (product_id, branch_id, user_id, type, change, counterpart_branch_id, note, document_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [productId, branchId, movement.userId, movement.type, change,
      movement.counterpartBranchId ?? null, movement.note ?? null, movement.documentId ?? null],
  );
}

const inProductTransaction = (productId, work) => db.transaction(async (client) => {
  await assertActiveProduct(client, productId);
  await work(client);
});

function recordMovement({ productId, branchId, userId, type, quantity, note }) {
  const change = type === 'cikis' ? -quantity : quantity;
  return inProductTransaction(productId, (client) =>
    applyChange(client, { productId, branchId, userId, type, change, note }));
}

function transferStock({ productId, fromBranchId, toBranchId, userId, quantity, note }) {
  const shared = { productId, userId, note, type: 'transfer' };
  const moves = [
    { ...shared, branchId: fromBranchId, counterpartBranchId: toBranchId, change: -quantity },
    { ...shared, branchId: toBranchId, counterpartBranchId: fromBranchId, change: quantity },
  ];
  // Karşılıklı transferler kilitlenmesin diye satırlar hep aynı sırayla kilitlenir.
  moves.sort((first, second) => first.branchId - second.branchId);
  return inProductTransaction(productId, async (client) => {
    for (const move of moves) await applyChange(client, move);
  });
}

async function setQuantity(client, { productId, branchId, userId, quantity, note }) {
  const change = quantity - await lockStock(client, productId, branchId);
  if (change === 0) return;
  await applyChange(client, { productId, branchId, userId, change, note, type: 'sayim' });
}

const countStock = (input) =>
  inProductTransaction(input.productId, (client) => setQuantity(client, input));

// Mal kabul: stok girer ve alış fiyatı son alışa göre güncellenir. Ya hepsi ya hiçbiri.
function receiveGoods({ branchId, userId, note, lines, supplierId, method }) {
  if (method === 'veresiye' && !supplierId) throw new HttpError(400, 'Veresiye alış için tedarikçi seçin');
  const total = lines.reduce((sum, line) => sum + line.quantity * line.unitCost, 0);
  const ordered = [...lines].sort((first, second) => first.productId - second.productId);
  return db.transaction(async (client) => {
    for (const { productId, quantity, unitCost } of ordered) {
      await assertActiveProduct(client, productId);
      await applyChange(client, {
        productId, branchId, userId, change: quantity, type: 'giris', note: note || 'Mal kabul',
      });
      if (unitCost > 0) {
        await client.query('UPDATE products SET purchase_price = $2 WHERE id = $1', [productId, unitCost]);
      }
    }
    // Ödeme türü seçilmezse (ör. açılış stoğu) yalnızca stok girer, hesap kaydı oluşmaz.
    if (!method) return;
    await client.query(
      'INSERT INTO purchases (supplier_id, branch_id, user_id, total, method, note) VALUES ($1, $2, $3, $4, $5, $6)',
      [supplierId, branchId, userId, total, method, note]);
  });
}

function saveStockSettings({ productId, branchId, minStock, location }) {
  return inProductTransaction(productId, (client) => client.query(
    `INSERT INTO stock (product_id, branch_id, min_stock, location) VALUES ($1, $2, $3, $4)
     ON CONFLICT (product_id, branch_id) DO UPDATE SET min_stock = $3, location = $4`,
    [productId, branchId, minStock, location],
  ));
}

module.exports = {
  applyChange, setQuantity, recordMovement, transferStock, countStock, receiveGoods,
  saveStockSettings,
};
