import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ScanLine } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../lib/api';
import { useAction, useStoredState } from '../lib/hooks';
import { useScanTarget } from '../lib/scan';
import { useSession } from '../lib/session';
import { formatMoney } from '../lib/format';
import { PAYMENT_LABELS } from '../lib/labels';
import { addProduct, lineTotal, toPayload } from '../lib/lines';
import { Empty, PageHeader } from '../components/ui';
import LineEditor from '../components/LineEditor';
import CustomerPicker from '../components/CustomerPicker';

function useCheckout(lines, customerId, clear) {
  const { branchId } = useSession();
  const [isBusy, run] = useAction();
  const navigate = useNavigate();

  const save = async (extra, message) => {
    let created;
    const request = async () => {
      created = await api.post('/documents',
        { kind: 'satis', branchId, customerId, lines: toPayload(lines), ...extra });
    };
    if (!await run(request, message)) return;
    clear();
    navigate(`/documents/${created.id}`);
  };
  return [isBusy, save];
}

export default function SalePage() {
  const [lines, setLines] = useStoredState('stok.cart', []);
  const [customerId, setCustomerId] = useState(null);
  const [isBusy, save] = useCheckout(lines, customerId, () => setLines([]));

  useScanTarget((product) => {
    setLines((current) => addProduct(current, product));
    toast.success(`${product.name} eklendi`, { id: 'scan' });
  });

  return (
    <>
      <PageHeader title="Satış" subtitle="Parçaları okutun veya arayın; hepsi sepete eklenir.">
        {lines.length > 0 && <button className="btn" onClick={() => setLines([])}>Sepeti boşalt</button>}
      </PageHeader>
      <div className="checkout">
        <section>
          {lines.length
            ? <LineEditor lines={lines} onChange={setLines} />
            : <Empty title="Sepet boş"><p><ScanLine /> Üstteki kutudan parça okutun.</p></Empty>}
        </section>
        <aside className="card summary">
          <CustomerPicker value={customerId} onChange={setCustomerId} />
          <div className="total"><span>Toplam</span><strong>{formatMoney(lineTotal(lines))}</strong></div>
          <div className="pay-grid">
            {Object.entries(PAYMENT_LABELS).map(([method, label]) => (
              <button key={method} className="btn large" disabled={isBusy || !lines.length}
                onClick={() => save({ paymentMethod: method }, 'Satış tamamlandı')}>
                {label}
              </button>
            ))}
          </div>
          <button className="btn ghost block" disabled={isBusy || !lines.length}
            onClick={() => save({ status: 'teklif' }, 'Teklif kaydedildi')}>
            Teklif olarak kaydet
          </button>
        </aside>
      </div>
    </>
  );
}
