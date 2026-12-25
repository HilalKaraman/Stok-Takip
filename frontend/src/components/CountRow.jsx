// Sayım listesinde tek ürün: sistemdeki adet ve sayılan adet.
export default function CountRow({ row, count, onChange }) {
  const difference = count ? count.quantity - count.expected : 0;
  return (
    <li className="row">
      {row.imageUrl && <img className="count-thumb" src={row.imageUrl} alt="" loading="lazy" />}
      <div className="grow">
        <strong>{row.name}</strong>
        <small>{[row.location, row.partNumber, row.barcode].filter(Boolean).join(' · ')}</small>
        <small>
          Sistemde {row.quantity}
          {difference !== 0 && <span className="danger"> · fark {difference > 0 ? '+' : ''}{difference}</span>}
        </small>
        {count && count.expected !== row.quantity && (
          <small className="danger">Sayım sırasında stok değişti: adedi kontrol edip yeniden yazın.</small>
        )}
      </div>
      <input className="count-input" type="number" min="0" inputMode="numeric" placeholder="Sayılan"
        aria-label={`${row.name} sayılan adet`} value={count?.quantity ?? ''}
        onChange={(event) => onChange(event.target.value)} />
    </li>
  );
}
