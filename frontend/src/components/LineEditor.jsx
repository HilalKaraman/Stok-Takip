import { Minus, Plus, Trash2 } from 'lucide-react';
import { changeLine, removeLine } from '../lib/lines';
import { useSession } from '../lib/session';
import { ProductImage } from './ui';

function Stepper({ value, onChange, label }) {
  return (
    <div className="stepper">
      <button type="button" onClick={() => onChange(Math.max(1, value - 1))} aria-label={`${label} azalt`}>
        <Minus />
      </button>
      <input type="number" min="1" inputMode="numeric" value={value} aria-label={`${label} adet`}
        onChange={(event) => onChange(Math.max(1, Math.floor(Number(event.target.value)) || 1))} />
      <button type="button" onClick={() => onChange(value + 1)} aria-label={`${label} artır`}><Plus /></button>
    </div>
  );
}

function StockWarning({ line, branchId }) {
  const stock = line.stocks?.find((item) => item.branchId === branchId);
  if (!stock || stock.quantity >= line.quantity) return null;
  return <small className="danger">Bu şubede yalnızca {stock.quantity} adet var</small>;
}

function Line({ line, priceLabel, onChange, onRemove }) {
  const { branchId } = useSession();
  const isProduct = Boolean(line.productId);
  return (
    <li className="line">
      {isProduct && <ProductImage src={line.imageUrl} />}
      <div className="line-name">
        {isProduct ? <strong>{line.description}</strong> : (
          <input value={line.description} aria-label="Açıklama"
            onChange={(event) => onChange({ description: event.target.value })} />
        )}
        <StockWarning line={line} branchId={branchId} />
      </div>
      <Stepper value={line.quantity} label={line.description} onChange={(quantity) => onChange({ quantity })} />
      {priceLabel && (
        <label className="line-price">
          <span>{priceLabel}</span>
          <input type="number" min="0" step="0.01" inputMode="decimal" value={line.unitPrice}
            onChange={(event) => onChange({ unitPrice: Number(event.target.value) })} />
        </label>
      )}
      <button type="button" className="btn icon ghost" onClick={onRemove} aria-label={`${line.description} sil`}>
        <Trash2 />
      </button>
    </li>
  );
}

export default function LineEditor({ lines, onChange, priceLabel = 'Birim fiyat' }) {
  return (
    <ul className="lines">
      {lines.map((line) => (
        <Line key={line.key} line={line} priceLabel={priceLabel}
          onChange={(change) => onChange(changeLine(lines, line.key, change))}
          onRemove={() => onChange(removeLine(lines, line.key))} />
      ))}
    </ul>
  );
}
