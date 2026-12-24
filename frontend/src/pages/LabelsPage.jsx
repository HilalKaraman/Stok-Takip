import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Printer } from 'lucide-react';
import QRCode from 'qrcode';
import { api } from '../lib/api';
import { formatMoney } from '../lib/format';
import { Field, Loading, PageHeader } from '../components/ui';

const MAX_COPIES = 100;

async function loadLabel(id) {
  const product = await api.get(`/products/${id}`);
  return { ...product, qr: await QRCode.toDataURL(product.barcode, { margin: 0, width: 240 }) };
}

export default function LabelsPage() {
  const [params] = useSearchParams();
  const ids = params.get('ids') ?? '';
  const [labels, setLabels] = useState(null);
  const [error, setError] = useState(null);
  const [copies, setCopies] = useState(1);

  useEffect(() => {
    Promise.all(ids.split(',').filter(Boolean).map(loadLabel)).then(setLabels).catch((e) => setError(e.message));
  }, [ids]);

  if (!labels) return <Loading error={error} />;
  return (
    <>
      <PageHeader title="QR etiket" subtitle={`${labels.length} ürün`} back>
        <Field label="Adet">
          <input type="number" min="1" max={MAX_COPIES} value={copies}
            onChange={(event) => setCopies(Math.min(MAX_COPIES, Math.max(1, Number(event.target.value) || 1)))} />
        </Field>
        <button className="btn primary" onClick={() => window.print()}><Printer /> Yazdır</button>
      </PageHeader>
      <div className="labels">
        {labels.flatMap((product) => Array.from({ length: copies }, (_, copy) => (
          <div className="label" key={`${product.id}-${copy}`}>
            <img src={product.qr} alt={product.barcode} />
            <div>
              <strong>{product.name}</strong>
              <span>{product.partNumber || product.barcode}</span>
              <b>{formatMoney(product.salePrice)}</b>
            </div>
          </div>
        )))}
      </div>
    </>
  );
}
