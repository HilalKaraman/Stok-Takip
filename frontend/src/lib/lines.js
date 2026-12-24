// Sepet ve iş emri satırları üzerinde saf işlemler.
let lastKey = 0;
export const newKey = () => `${Date.now()}-${lastKey += 1}`;

export function addProduct(lines, product, priceField = 'salePrice') {
  const existing = lines.find((line) => line.productId === product.id);
  if (existing) {
    return lines.map((line) => (line === existing ? { ...line, quantity: line.quantity + 1 } : line));
  }
  return [...lines, {
    key: newKey(),
    productId: product.id,
    description: product.name,
    quantity: 1,
    unitPrice: product[priceField],
    imageUrl: product.imageUrl,
    stocks: product.stocks,
  }];
}

export const addLabor = (lines) => [...lines,
  { key: newKey(), productId: null, description: 'İşçilik', quantity: 1, unitPrice: 0 }];

export const changeLine = (lines, key, change) =>
  lines.map((line) => (line.key === key ? { ...line, ...change } : line));

export const removeLine = (lines, key) => lines.filter((line) => line.key !== key);

export const lineTotal = (lines) =>
  lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0);

export const toPayload = (lines) => lines.map(({ productId, description, quantity, unitPrice }) =>
  ({ productId, description, quantity, unitPrice }));
