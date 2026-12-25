// Açık servis iş emrindeki parçalar ayrılmış sayılır: satış, çıkış ve transferde kullanılamaz.
// Teklifler parça ayırmaz; stok yine yalnızca iş teslim edilince düşer.

const RESERVING_STATUSES = ['acik', 'beklemede'];

const isReserving = (document) =>
  document.kind === 'servis' && RESERVING_STATUSES.includes(document.status);

// Ürün ve şube için ayrılmış adedi veren SQL ifadesi.
const reservedSql = (productId, branchId) => `
  (SELECT COALESCE(sum(l.quantity), 0)::int
     FROM document_lines l JOIN documents d ON d.id = l.document_id
    WHERE l.product_id = ${productId} AND d.branch_id = ${branchId}
      AND d.kind = 'servis' AND d.status IN ('${RESERVING_STATUSES.join("', '")}'))`;

module.exports = { isReserving, reservedSql };
