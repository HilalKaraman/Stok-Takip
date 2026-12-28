const express = require('express');
const { assertOwnBranch, requireAdmin } = require('../auth');
const documents = require('../documents');
const { uploadImage, saveImage } = require('../images');
const { HttpError } = require('../errors');
const v = require('../validate');

const router = express.Router();

const KINDS = ['satis', 'servis'];
const OPEN_STATUSES = ['teklif', 'acik', 'beklemede'];
const paymentMethod = v.z.enum(['nakit', 'kart', 'havale', 'veresiye']);
const optionalId = v.id.nullish().transform((value) => value ?? null);

const line = v.z.object({
  productId: optionalId,
  description: v.requiredText('Açıklama', 300),
  quantity: v.quantity,
  unitPrice: v.price,
});

const documentFields = v.z.object({
  kind: v.z.enum(KINDS),
  status: v.z.enum(OPEN_STATUSES).default('acik'),
  branchId: v.id,
  customerId: optionalId,
  vehicleId: optionalId,
  note: v.optionalText,
  technician: v.optionalText,
  lines: v.z.array(line).max(200),
  paymentMethod: paymentMethod.optional(),
});

const listQuery = v.z.object({
  kind: v.z.enum(KINDS).optional(),
  status: v.z.enum([...OPEN_STATUSES, 'tamamlandi', 'iptal']).optional(),
  branchId: v.id.optional(),
  customerId: v.id.optional(),
  page: v.id.default(1),
});

const completion = v.z.object({ paymentMethod });
const returnRequest = v.z.object({
  lines: v.z.array(v.z.object({ lineId: v.id, quantity: v.quantity })).min(1, 'İade edilecek ürün seçin'),
});

// Personel yalnızca kendi şubesinin belgesini değiştirebilir.
async function ownDocumentId(req) {
  const documentId = v.parse(v.id, req.params.id);
  assertOwnBranch(req.user, await documents.getBranchId(documentId));
  return documentId;
}

// Genel satış geçmişi yöneticiye aittir; personel servis işlerini ve tek müşterinin geçmişini listeler.
function limitHistoryToAdmin(req, res, next) {
  if (req.query.kind === 'servis' || req.query.customerId) return next();
  requireAdmin(req, res, next);
}

router.get('/', limitHistoryToAdmin, async (req, res) => {
  res.json(await documents.listDocuments(v.parse(listQuery, req.query)));
});

router.get('/technicians', async (req, res) => {
  res.json(await documents.listTechnicians());
});

router.get('/:id', async (req, res) => {
  res.json(await documents.getDocument(v.parse(v.id, req.params.id)));
});

router.post('/', async (req, res) => {
  const input = v.parse(documentFields, req.body);
  assertOwnBranch(req.user, input.branchId);
  res.status(201).json({ id: await documents.createDocument(input, req.user.id) });
});

router.put('/:id', async (req, res) => {
  const documentId = await ownDocumentId(req);
  await documents.updateDocument(documentId, v.parse(documentFields, req.body));
  res.json({ id: documentId });
});

router.post('/:id/complete', async (req, res) => {
  const documentId = await ownDocumentId(req);
  const input = v.parse(completion, req.body);
  await documents.completeDocument(documentId, input.paymentMethod, req.user.id);
  res.status(204).end();
});

router.post('/:id/cancel', async (req, res) => {
  await documents.cancelDocument(await ownDocumentId(req), req.user);
  res.status(204).end();
});

router.post('/:id/return', async (req, res) => {
  const documentId = await ownDocumentId(req);
  await documents.returnItems(documentId, v.parse(returnRequest, req.body).lines, req.user.id);
  res.status(204).end();
});

router.post('/:id/photos', uploadImage, async (req, res) => {
  const documentId = await ownDocumentId(req);
  if (!req.file) throw new HttpError(400, 'Fotoğraf seçin');
  await documents.addPhoto(documentId, await saveImage(req.file));
  res.status(201).end();
});

router.delete('/:id/photos/:photoId', async (req, res) => {
  await documents.removePhoto(await ownDocumentId(req), v.parse(v.id, req.params.photoId));
  res.status(204).end();
});

module.exports = router;
