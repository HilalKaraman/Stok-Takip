const { z } = require('zod');
const { HttpError } = require('./errors');

const MAX_QUANTITY = 1_000_000;

const id = z.coerce.number().int().positive();
const count = z.coerce.number().int().min(0).max(MAX_QUANTITY);
const quantity = count.min(1, 'Miktar en az 1 olmalıdır');
const price = z.coerce.number().min(0, 'Fiyat negatif olamaz').max(9_999_999_999);
const requiredText = (label, max = 500) =>
  z.string({ error: `${label} gerekli` }).trim().min(1, `${label} gerekli`).max(max);
const optionalText = z.string().trim().max(2000).optional().transform((value) => value || null);

function parse(schema, input) {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const [issue] = result.error.issues;
  throw new HttpError(400, `${issue.path.join('.')}: ${issue.message}`);
}

module.exports = { z, parse, id, count, quantity, price, requiredText, optionalText };
