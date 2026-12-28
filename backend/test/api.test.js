const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const sharp = require('sharp');
const writeXlsxFile = require('write-excel-file/node');

process.env.ADMIN_PASSWORD = 'admin-test-pass';
process.env.SECURE_COOKIES = 'false';
process.env.BRANCH_NAMES = 'A,B';
process.env.UPLOAD_DIR = path.join(os.tmpdir(), `stok-test-${process.pid}`);

const db = require('../src/db');
const { createApp } = require('../src/app');
const { prepareDatabase } = require('../src/seed');

let server;
let baseUrl;
let admin;
let staff;
let productId;
const [BRANCH_A, BRANCH_B] = [1, 2];

async function call(cookie, method, url, body) {
  const isForm = body instanceof FormData;
  const response = await fetch(baseUrl + url, {
    method,
    headers: { cookie: cookie || '', ...(body && !isForm && { 'content-type': 'application/json' }) },
    body: isForm || !body ? body : JSON.stringify(body),
  });
  const isJson = response.headers.get('content-type')?.includes('json');
  return {
    status: response.status,
    headers: response.headers,
    body: isJson ? await response.json() : null,
  };
}

async function login(username, password) {
  const { headers } = await call(null, 'POST', '/auth/login', { username, password });
  return headers.get('set-cookie').split(';')[0];
}

const productForm = (fields) => {
  const form = new FormData();
  Object.entries(fields).forEach(([key, value]) => form.append(key, value));
  return form;
};

const quantities = async () =>
  (await call(admin, 'GET', `/products/${productId}`)).body.stocks.map((s) => s.quantity);

const move = (cookie, branchId, type, quantity) =>
  call(cookie, 'POST', '/stock/move', { productId, branchId, type, quantity });

before(async () => {
  await db.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
  await prepareDatabase();
  server = createApp().listen(0);
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;
  admin = await login('admin', 'admin-test-pass');
  await call(admin, 'POST', '/users', { username: 'sube-b', password: 'sifre-1234', branchId: BRANCH_B });
  staff = await login('sube-b', 'sifre-1234');
});

after(async () => {
  server.close();
  await db.pool.end();
  await fs.rm(process.env.UPLOAD_DIR, { recursive: true, force: true });
});

test('oturum olmadan hiçbir veriye erişilemez', async () => {
  for (const url of ['/products', '/reports/overview', '/movements', '/users', '/uploads/x.webp', '/documents', '/customers']) {
    assert.equal((await call(null, 'GET', url)).status, 401, url);
  }
  const wrong = await call(null, 'POST', '/auth/login', { username: 'admin', password: 'yanlis' });
  assert.equal(wrong.status, 401);
});

test('ürün resimle eklenir ve Türkçe karaktersiz aranır', async () => {
  const image = await sharp({ create: { width: 2000, height: 1000, channels: 3, background: '#f00' } })
    .jpeg().toBuffer();
  const form = productForm({ barcode: 'https://x.com/p/1', name: 'Yağ Filtresi', partNumber: 'MF-1' });
  form.append('image', new Blob([image]), 'foto.jpg');
  const created = await call(staff, 'POST', '/products', form);
  assert.equal(created.status, 201);
  productId = created.body.id;

  const found = await call(staff, 'GET', '/products?search=filtre%20yag');
  assert.equal(found.body.items.length, 1);
  assert.match(found.body.items[0].imageUrl, /^\/api\/uploads\/.+\.webp$/);
  const picture = await call(staff, 'GET', found.body.items[0].imageUrl.replace('/api', ''));
  assert.equal(picture.headers.get('content-type'), 'image/webp');
});

test('adres içeren QR kodu ve parça numarası ile bulunur', async () => {
  for (const code of ['https://x.com/p/1', 'MF-1']) {
    const { body } = await call(staff, 'GET', `/products/lookup?code=${encodeURIComponent(code)}`);
    assert.equal(body[0].id, productId, code);
  }
});

test('resim olmayan dosya, negatif fiyat ve tekrar eden kod reddedilir', async () => {
  const html = productForm({ barcode: 'H1', name: 'html' });
  html.append('image', new Blob(['<script>alert(1)</script>'], { type: 'image/png' }), 'x.html');
  assert.equal((await call(admin, 'POST', '/products', html)).status, 400);
  const negative = productForm({ barcode: 'N1', name: 'eksi', salePrice: '-5' });
  assert.equal((await call(admin, 'POST', '/products', negative)).status, 400);
  const duplicate = productForm({ barcode: 'https://x.com/p/1', name: 'kopya' });
  assert.equal((await call(admin, 'POST', '/products', duplicate)).status, 409);
});

test('metin miktar sayı olarak toplanır', async () => {
  await move(admin, BRANCH_A, 'giris', 25);
  await move(admin, BRANCH_A, 'giris', '5');
  assert.deepEqual(await quantities(), [30, 0]);
});

test('şube personeli yalnızca kendi stoğunu değiştirir', async () => {
  assert.equal((await move(staff, BRANCH_A, 'cikis', 1)).status, 403);
  assert.equal((await move(staff, BRANCH_B, 'giris', 4)).status, 204);
  assert.equal((await call(staff, 'DELETE', `/products/${productId}`)).status, 403);
  assert.equal((await call(staff, 'GET', '/users')).status, 403);
});

test('eşzamanlı çıkışlar stoğu eksiye düşüremez', async () => {
  const responses = await Promise.all(Array.from({ length: 8 }, () => move(staff, BRANCH_B, 'cikis', 4)));
  assert.equal(responses.filter((r) => r.status === 204).length, 1);
  assert.deepEqual(await quantities(), [30, 0]);
});

test('transfer iki şubeyi birlikte günceller; yetersiz stokta hiçbirini', async () => {
  const transfer = (quantity, fromBranchId, toBranchId) =>
    call(admin, 'POST', '/stock/transfer', { productId, quantity, fromBranchId, toBranchId });
  assert.equal((await transfer(10, BRANCH_A, BRANCH_B)).status, 204);
  assert.deepEqual(await quantities(), [20, 10]);
  assert.equal((await transfer(99, BRANCH_B, BRANCH_A)).status, 409);
  assert.deepEqual(await quantities(), [20, 10]);
});

test('sayım düzeltmesi hareket olarak kaydedilir', async () => {
  await call(staff, 'POST', '/stock/count', { productId, branchId: BRANCH_B, quantity: 7 });
  const { body } = await call(admin, 'GET', '/movements?branchId=2');
  assert.deepEqual([body.items[0].type, body.items[0].change], ['sayim', -3]);
});

test('arşivlenen ürünün geçmişi kalır ve kodu yeniden kullanılır', async () => {
  const before = (await call(admin, 'GET', '/movements')).body.items.length;
  assert.equal((await call(admin, 'DELETE', `/products/${productId}`)).status, 204);
  assert.equal((await call(admin, 'GET', '/movements')).body.items.length, before);
  assert.equal((await move(admin, BRANCH_A, 'giris', 1)).status, 404);
  const again = productForm({ barcode: 'https://x.com/p/1', name: 'Yeni' });
  assert.equal((await call(admin, 'POST', '/products', again)).status, 201);
});

// ---- Satış, servis, müşteri, rapor ve aktarım ----

const addProduct = async (fields, quantity) => {
  const id = (await call(admin, 'POST', '/products', productForm(fields))).body.id;
  if (quantity) await call(admin, 'POST', '/stock/move', { productId: id, branchId: BRANCH_A, type: 'giris', quantity });
  return id;
};
const stockOf = async (id) =>
  (await call(admin, 'GET', `/products/${id}`)).body.stocks[0].quantity;
const line = (productId, quantity, unitPrice, description = 'Parça') =>
  ({ productId, quantity, unitPrice, description });
const today = async () => (await call(admin, 'GET', '/reports/overview')).body.today;

test('muadil kodla bulunur, kodsuz parçaya kod üretilir', async () => {
  const id = await addProduct({ name: 'Kodsuz Conta', altCodes: 'OEM-77, 3901' });
  assert.equal((await call(admin, 'GET', '/products/lookup?code=OEM-77')).body[0].id, id);
  assert.match((await call(admin, 'GET', `/products/${id}`)).body.barcode, /^STK/);
});

test('sepetli satış stoğu düşer; bir satır yetersizse hiçbiri kaydedilmez', async () => {
  const first = await addProduct({ name: 'S1', barcode: 'S1', purchasePrice: '10' }, 5);
  const second = await addProduct({ name: 'S2', barcode: 'S2' }, 1);
  const sale = (lines, extra) => call(admin, 'POST', '/documents',
    { kind: 'satis', branchId: BRANCH_A, lines, paymentMethod: 'nakit', ...extra });

  const failed = await sale([line(first, 2, 30), line(second, 2, 50)]);
  assert.equal(failed.status, 409);
  assert.deepEqual([await stockOf(first), await stockOf(second)], [5, 1]);
  assert.equal((await call(admin, 'GET', '/documents')).body.items.length, 0);

  assert.equal((await sale([line(first, 2, 30), line(second, 1, 50)])).status, 201);
  assert.deepEqual([await stockOf(first), await stockOf(second)], [3, 0]);
  assert.equal((await sale([line(first, 1, 30)], { paymentMethod: 'veresiye' })).status, 400);
});

test('servis iş emri tamamlanana kadar stok düşmez, sonra kilitlenir', async () => {
  const part = await addProduct({ name: 'Servis parçası', barcode: 'SRV' }, 4);
  const customer = (await call(admin, 'POST', '/customers', { name: 'Ahmet Çiftçi' })).body.id;
  const vehicle = (await call(admin, 'POST', `/customers/${customer}/vehicles`,
    { model: 'MF 240', plate: '42 ABC 1' })).body.id;
  const order = { kind: 'servis', status: 'teklif', branchId: BRANCH_A, customerId: customer,
    vehicleId: vehicle, lines: [line(part, 3, 100), line(null, 1, 500, 'İşçilik')] };

  const id = (await call(admin, 'POST', '/documents', order)).body.id;
  assert.equal(await stockOf(part), 4);
  assert.equal((await call(admin, 'PUT', `/documents/${id}`, { ...order, status: 'acik' })).status, 200);
  assert.equal((await call(admin, 'POST', `/documents/${id}/complete`, { paymentMethod: 'veresiye' })).status, 204);
  assert.equal(await stockOf(part), 1);
  assert.equal((await call(admin, 'PUT', `/documents/${id}`, order)).status, 409);
  assert.equal((await call(admin, 'POST', `/documents/${id}/complete`, { paymentMethod: 'nakit' })).status, 409);
  assert.equal(await stockOf(part), 1);

  // iade ve tahsilat bakiyeye yansır: 800 - 100 - 200 = 500
  const saved = (await call(admin, 'GET', `/documents/${id}`)).body;
  assert.equal(saved.total, 800);
  const back = (quantity) => call(admin, 'POST', `/documents/${id}/return`,
    { lines: [{ lineId: saved.lines[0].id, quantity }] });
  assert.equal((await back(1)).status, 204);
  assert.equal((await back(3)).status, 409);
  assert.equal(await stockOf(part), 2);
  await call(admin, 'POST', `/customers/${customer}/payments`, { branchId: BRANCH_A, amount: 200, method: 'nakit' });
  assert.equal((await call(admin, 'GET', `/customers/${customer}`)).body.balance, 500);
  assert.equal((await call(admin, 'GET', '/customers?search=42%20abc')).body[0].id, customer);
});

test('satış raporu ciro, iade ve kasayı doğru toplar; personel raporu göremez', async () => {
  const day = await today();
  const { body } = await call(admin, 'GET', `/reports/sales?from=${day}&to=${day}`);
  // nakit satış 110 (maliyet 20) + servis 800 - iade 100
  assert.equal(body.revenue, 810);
  assert.equal(body.profit, 658.33); // KDV hariç: 790 / 1,20
  assert.equal(body.vat, 135);
  assert.equal(body.labor, 500);
  assert.deepEqual(body.cashIn, [{ method: 'nakit', amount: 310 }]);
  assert.equal(body.daily.length, 2);
  const limited = await call(staff, 'GET', `/reports/sales?from=${day}&to=${day}`);
  assert.equal(limited.status, 403);
});

test('mal kabul stoğu artırır ve alış fiyatını günceller', async () => {
  const id = await addProduct({ name: 'Kabul', barcode: 'K1' });
  const response = await call(admin, 'POST', '/stock/receive',
    { branchId: BRANCH_A, lines: [{ productId: id, quantity: 6, unitCost: 42 }] });
  assert.equal(response.status, 204);
  const { body } = await call(admin, 'GET', `/products/${id}`);
  assert.deepEqual([body.stocks[0].quantity, body.purchasePrice], [6, 42]);
  const reorder = (await call(admin, 'GET', '/reports/reorder?branchId=1')).body;
  assert.ok(reorder.some((item) => item.productName === 'S2' && item.suggested === 10));
});

const upload = (name, content) => {
  const form = new FormData();
  form.append('file', new Blob([content]), name);
  return call(admin, 'POST', '/products/import', form);
};

test('CSV ve Excel ile toplu ürün yüklenir, hatalı dosyada hiçbir şey değişmez', async () => {
  const csv = 'Barkod;Ürün Adı;Satış Fiyatı;Stok A\nCSV1;"Kayış; V tipi";1.250,50;7\n';
  assert.deepEqual((await upload('a.csv', csv)).body, { created: 1, updated: 0 });
  const [product] = (await call(admin, 'GET', '/products/lookup?code=CSV1')).body;
  assert.deepEqual([product.name, product.salePrice, product.stocks[0].quantity], ['Kayış; V tipi', 1250.5, 7]);

  const bad = 'Barkod;Ürün Adı;Satış Fiyatı\nCSV1;Yeni ad;5\nCSV2;Kötü;abc\n';
  assert.equal((await upload('b.csv', bad)).status, 400);
  assert.equal((await call(admin, 'GET', '/products/lookup?code=CSV1')).body[0].name, 'Kayış; V tipi');

  const xlsx = await writeXlsxFile([['Barkod', 'Ürün Adı'], ['CSV1', 'Excel adı']].map(
    (row) => row.map((value) => ({ value, type: String })))).toBuffer();
  assert.deepEqual((await upload('c.xlsx', xlsx)).body, { created: 0, updated: 1 });

  const exported = await fetch(`${baseUrl}/products/export`, { headers: { cookie: admin } });
  assert.match(await exported.text(), /CSV1;Excel adı/);
});

test('süzgeç verilmeden tüm listeler açılır', async () => {
  for (const url of ['/products', '/products/categories', '/suppliers', '/customers', '/documents/technicians', '/documents',
    '/movements', '/reports/reorder', '/reports/dead-stock', '/reports/overview', '/branches', '/users']) {
    assert.equal((await call(admin, 'GET', url)).status, 200, url);
  }
});

test('yalnızca yönetici yeni şube ekler; yeni şube sıfır stokla başlar', async () => {
  assert.equal((await call(staff, 'POST', '/branches', { name: 'C' })).status, 403);
  const created = await call(admin, 'POST', '/branches', { name: 'C' });
  assert.equal(created.status, 201);
  assert.equal((await call(admin, 'POST', '/branches', { name: 'C' })).status, 409);
  const [product] = (await call(admin, 'GET', '/products/lookup?code=K1')).body;
  assert.deepEqual(product.stocks.map((s) => s.branchName), ['A', 'B', 'C']);
  assert.equal(product.stocks[2].quantity, 0);
});

test('yönetici yetki verir ve geri alır; kimse kendi yetkisini değiştiremez', async () => {
  const account = { username: 'ortak', password: 'sifre-1234', branchId: BRANCH_A, role: 'admin' };
  assert.equal((await call(staff, 'POST', '/users', account)).status, 403);
  assert.equal((await call(admin, 'POST', '/users', account)).status, 201);
  const partner = await login('ortak', 'sifre-1234');
  const users = (await call(partner, 'GET', '/users')).body;
  const idOf = (username) => users.find((u) => u.username === username).id;

  assert.equal((await call(partner, 'PATCH', `/users/${idOf('ortak')}`, { role: 'staff' })).status, 400);
  // Şubesi olmayan ilk yönetici personele çevrilirken şube verilmelidir.
  assert.equal((await call(partner, 'PATCH', `/users/${idOf('admin')}`, { role: 'staff' })).status, 400);

  assert.equal((await call(admin, 'PATCH', `/users/${idOf('ortak')}`, { role: 'staff' })).status, 204);
  assert.equal((await call(partner, 'GET', '/auth/me')).status, 401);
  const demoted = await login('ortak', 'sifre-1234');
  assert.equal((await call(demoted, 'GET', '/users')).status, 403);
});

test('KDV oranı üründen satışa taşınır', async () => {
  const id = await addProduct({ name: 'On KDV', barcode: 'V10', vatRate: '10' }, 2);
  const sale = await call(admin, 'POST', '/documents',
    { kind: 'satis', branchId: BRANCH_A, lines: [line(id, 1, 110)], paymentMethod: 'kart' });
  assert.equal((await call(admin, 'GET', `/documents/${sale.body.id}`)).body.lines[0].vatRate, 10);
});

test('toplu fiyat önizlenir, sonra yalnızca seçilen markaya uygulanır', async () => {
  await addProduct({ name: 'Zam1', barcode: 'Z1', brand: 'Bosch', salePrice: '100' });
  await addProduct({ name: 'Zam2', barcode: 'Z2', brand: 'Diğer', salePrice: '100' });
  const change = { brand: 'bosch', percent: 12.5, field: 'sale', round: false };
  const priceOf = async (code) => (await call(admin, 'GET', `/products/lookup?code=${code}`)).body[0].salePrice;
  assert.equal((await call(admin, 'POST', '/products/prices', change)).body.count, 1);
  assert.equal(await priceOf('Z1'), 100);
  await call(admin, 'POST', '/products/prices', { ...change, apply: true });
  assert.deepEqual([await priceOf('Z1'), await priceOf('Z2')], [112.5, 100]);
});

test('veresiye alış tedarikçi borcu yaratır; ödeme ve gider kasadan düşer', async () => {
  const supplierId = (await call(admin, 'POST', '/suppliers', { name: 'Parçacı A.Ş.' })).body.id;
  const id = await addProduct({ name: 'Alınan', barcode: 'AL1' });
  const receive = (extra) => call(admin, 'POST', '/stock/receive',
    { branchId: BRANCH_A, lines: [{ productId: id, quantity: 10, unitCost: 30 }], ...extra });
  assert.equal((await receive({ method: 'veresiye' })).status, 400);
  assert.equal(await stockOf(id), 0);
  assert.equal((await receive({ method: 'veresiye', supplierId })).status, 204);
  await call(admin, 'POST', `/suppliers/${supplierId}/payments`, { branchId: BRANCH_A, amount: 100, method: 'havale' });
  const account = (await call(admin, 'GET', `/suppliers/${supplierId}`)).body;
  assert.equal(account.balance, 200);
  const purchase = account.entries.find((entry) => entry.type === 'alis');
  assert.equal((await call(staff, 'DELETE', `/purchases/${purchase.id}`)).status, 403);

  await call(admin, 'POST', '/expenses', { branchId: BRANCH_A, category: 'Kira', amount: 50, method: 'nakit' });
  const day = await today();
  const { body } = await call(admin, 'GET', `/reports/sales?from=${day}&to=${day}`);
  assert.equal(body.expenses, 50);
  assert.deepEqual(body.cashOut, [{ method: 'havale', amount: 100 }, { method: 'nakit', amount: 50 }]);
  const [expense] = (await call(admin, 'GET', `/expenses?month=${day.slice(0, 7)}`)).body;
  assert.equal((await call(staff, 'DELETE', `/expenses/${expense.id}`)).status, 403);
  assert.equal((await call(admin, 'DELETE', `/expenses/${expense.id}`)).status, 204);
});

test('iş emrine usta ve fotoğraf eklenir', async () => {
  const id = (await call(admin, 'POST', '/documents',
    { kind: 'servis', branchId: BRANCH_A, technician: 'Usta Ali', lines: [] })).body.id;
  const form = new FormData();
  const image = await sharp({ create: { width: 10, height: 10, channels: 3, background: '#000' } }).png().toBuffer();
  form.append('image', new Blob([image]), 'is.png');
  assert.equal((await call(admin, 'POST', `/documents/${id}/photos`, form)).status, 201);
  const { body } = await call(admin, 'GET', `/documents/${id}`);
  assert.deepEqual([body.technician, body.photos.length], ['Usta Ali', 1]);
  assert.equal((await call(admin, 'DELETE', `/documents/${id}/photos/${body.photos[0].id}`)).status, 204);
  assert.deepEqual((await call(admin, 'GET', '/documents/technicians')).body, ['Usta Ali']);
});

test('firma ve şube bilgileri müşteri belgesinde yer alır', async () => {
  assert.equal((await call(staff, 'PUT', '/company', { name: 'X' })).status, 403);
  await call(admin, 'PUT', '/company', { name: 'Eski' });
  await call(admin, 'PUT', '/company', { name: 'Öz Traktör' });
  await call(admin, 'PUT', `/branches/${BRANCH_A}`, { name: 'A', address: 'Sanayi 1', phone: '0312' });
  const id = (await call(admin, 'POST', '/documents', { kind: 'servis', branchId: BRANCH_A, lines: [] })).body.id;
  const { body } = await call(admin, 'GET', `/documents/${id}`);
  assert.deepEqual([body.companyName, body.branchAddress, body.branchPhone], ['Öz Traktör', 'Sanayi 1', '0312']);
});

test('KDV kapatılınca yeni belge satırları KDV içermez', async () => {
  const newLineRate = async () => {
    const sale = await call(admin, 'POST', '/documents',
      { kind: 'servis', branchId: BRANCH_A, lines: [{ description: 'İşçilik', quantity: 1, unitPrice: 100 }] });
    return (await call(admin, 'GET', `/documents/${sale.body.id}`)).body.lines[0].vatRate;
  };
  await call(admin, 'PUT', '/company', { name: 'Öz', vatEnabled: false });
  assert.equal(await newLineRate(), 0);
  await call(admin, 'PUT', '/company', { name: 'Öz', vatEnabled: true });
  assert.equal(await newLineRate(), 20);
});

test('açık iş emri parçayı ayırır; teslimde kullanılır', async () => {
  const id = await addProduct({ name: 'Ayrılan', barcode: 'AY1' }, 3);
  const order = (status) => call(admin, 'POST', '/documents',
    { kind: 'servis', status, branchId: BRANCH_A, lines: [line(id, 2, 10)] });
  const sell = (quantity) => call(admin, 'POST', '/documents',
    { kind: 'satis', branchId: BRANCH_A, lines: [line(id, quantity, 10)], paymentMethod: 'nakit' });
  await order('teklif');
  const first = (await order('acik')).body.id;
  assert.equal((await call(admin, 'GET', `/products/${id}`)).body.stocks[0].reserved, 2);
  assert.equal((await sell(2)).status, 409);
  assert.equal((await sell(1)).status, 201);
  assert.equal(await stockOf(id), 2);
  await order('beklemede');
  assert.equal((await call(admin, 'POST', `/documents/${first}/complete`, { paymentMethod: 'nakit' })).status, 204);
  assert.equal(await stockOf(id), 0);
});

test('yönetici yanlış satışı iptal eder; stok, ciro ve bakiye geri döner', async () => {
  const id = await addProduct({ name: 'Yanlış', barcode: 'YN1' }, 5);
  const customerId = (await call(admin, 'POST', '/customers', { name: 'İptal Müşterisi' })).body.id;
  const day = await today();
  const revenue = async () => (await call(admin, 'GET', `/reports/sales?from=${day}&to=${day}`)).body.revenue;
  const before = await revenue();
  const sale = (await call(admin, 'POST', '/documents',
    { kind: 'satis', branchId: BRANCH_A, customerId, lines: [line(id, 3, 100)], paymentMethod: 'veresiye' })).body.id;
  const { lines } = (await call(admin, 'GET', `/documents/${sale}`)).body;
  await call(admin, 'POST', `/documents/${sale}/return`, { lines: [{ lineId: lines[0].id, quantity: 1 }] });
  assert.equal((await call(staff, 'POST', `/documents/${sale}/cancel`)).status, 403);
  assert.equal((await call(admin, 'POST', `/documents/${sale}/cancel`)).status, 204);
  assert.equal(await stockOf(id), 5);
  assert.equal(await revenue(), before);
  assert.equal((await call(admin, 'GET', `/customers/${customerId}`)).body.balance, 0);
  assert.equal((await call(admin, 'POST', `/documents/${sale}/cancel`)).status, 409);
});

test('toplu sayım hepsini birlikte uygular; arada stok değiştiyse hiçbirini', async () => {
  const first = await addProduct({ name: 'Say1', barcode: 'SY1' }, 4);
  const second = await addProduct({ name: 'Say2', barcode: 'SY2' }, 4);
  const count = (lines) => call(admin, 'POST', '/stock/count-bulk', { branchId: BRANCH_A, lines });
  const stale = await count([
    { productId: first, quantity: 9, expected: 4 }, { productId: second, quantity: 1, expected: 3 }]);
  assert.equal(stale.status, 409);
  assert.equal(await stockOf(first), 4);
  assert.equal((await count([
    { productId: first, quantity: 9, expected: 4 }, { productId: second, quantity: 0, expected: 4 }])).status, 204);
  assert.deepEqual([await stockOf(first), await stockOf(second)], [9, 0]);
  const sheet = (await call(admin, 'GET', `/stock/count-sheet?branchId=${BRANCH_A}`)).body;
  assert.equal(sheet.find((row) => row.id === first).quantity, 9);
});

test('pasifleştirilen kullanıcının oturumu kapanır', async () => {
  const users = (await call(admin, 'GET', '/users')).body;
  const staffId = users.find((u) => u.username === 'sube-b').id;
  await call(admin, 'PATCH', `/users/${staffId}`, { active: false });
  assert.equal((await call(staff, 'GET', '/auth/me')).status, 401);
});

test('yeniden başlatma şemayı ve verileri bozmaz', async () => {
  const count = () => db.queryOne('SELECT count(*)::int AS n FROM pg_constraint');
  const first = await count();
  await prepareDatabase();
  assert.deepEqual(await count(), first);
});

test('müşteri kartı yalnızca o müşterinin belgelerini listeler; personel de görür', async () => {
  const addCustomer = async (name) => (await call(admin, 'POST', '/customers', { name })).body.id;
  const [buyer, other] = [await addCustomer('Kart Sahibi'), await addCustomer('Başka Müşteri')];
  for (const customerId of [buyer, other]) {
    await call(admin, 'POST', '/documents', { kind: 'servis', branchId: BRANCH_A, customerId, lines: [] });
  }
  await call(admin, 'POST', '/users', { username: 'tezgah', password: 'sifre-1234', branchId: BRANCH_A });
  const clerk = await login('tezgah', 'sifre-1234');
  for (const session of [admin, clerk]) {
    const history = await call(session, 'GET', `/documents?customerId=${buyer}`);
    assert.equal(history.status, 200);
    assert.deepEqual(history.body.items.map((d) => d.customerId), [buyer]);
  }
});

test('ürün listesi şubeye göre süzülür; azalanlar seçili şubeye bakar', async () => {
  const id = await addProduct({ name: 'Şube süzgeci', barcode: 'SS1' }, 9);
  const names = async (query) => (await call(admin, 'GET', `/products?search=SS1&${query}`)).body.items.map((p) => p.id);
  assert.deepEqual(await names(`branchId=${BRANCH_A}`), [id]);
  assert.deepEqual(await names(`branchId=${BRANCH_B}`), []);
  assert.deepEqual(await names(`branchId=${BRANCH_A}&low=1`), []);
  await call(admin, 'POST', '/stock/move', { productId: id, branchId: BRANCH_B, type: 'giris', quantity: 2 });
  assert.deepEqual(await names(`branchId=${BRANCH_B}&low=1`), [id]);
});

test('personel günlük işleri yapar; hesap, geçmiş ve alış bilgisine erişemez', async () => {
  const account = { username: 'kasiyer', password: 'sifre-1234', branchId: BRANCH_B };
  await call(admin, 'POST', '/users', account);
  const cashier = await login('kasiyer', 'sifre-1234');
  const closed = ['/reports/overview', '/reports/reorder', '/movements', '/suppliers', '/documents',
    '/documents?kind=satis', '/products/export', '/expenses?month=2026-01'];
  for (const url of closed) assert.equal((await call(cashier, 'GET', url)).status, 403, url);
  for (const url of ['/products', '/documents?kind=servis', '/customers', `/stock/count-sheet?branchId=${BRANCH_B}`]) {
    assert.equal((await call(cashier, 'GET', url)).status, 200, url);
  }

  const id = await addProduct({ name: 'Gizli maliyet', barcode: 'G1', purchasePrice: '40', salePrice: '90' });
  const seen = (await call(cashier, 'GET', `/products/${id}`)).body;
  assert.equal('purchasePrice' in seen, false);
  assert.equal('movements' in seen, false);
  assert.equal('purchasePrice' in (await call(cashier, 'GET', '/products/lookup?code=G1')).body[0], false);

  const edit = productForm({ name: 'Yeni ad', salePrice: '95', purchasePrice: '1' });
  assert.equal((await call(cashier, 'PUT', `/products/${id}`, edit)).status, 200);
  await call(cashier, 'POST', '/stock/receive',
    { branchId: BRANCH_B, method: 'nakit', lines: [{ productId: id, quantity: 2, unitCost: 5 }] });
  assert.equal((await call(admin, 'GET', `/products/${id}`)).body.purchasePrice, 40);
});
