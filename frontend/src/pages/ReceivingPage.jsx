import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ScanLine } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../lib/api';
import { useAction, useLoad, useStoredState } from '../lib/hooks';
import { useScanTarget } from '../lib/scan';
import { useSession } from '../lib/session';
import { formatMoney } from '../lib/format';
import { addProduct, lineTotal } from '../lib/lines';
import { PAYMENT_LABELS } from '../lib/labels';
import { Empty, Field, PageHeader } from '../components/ui';
import LineEditor from '../components/LineEditor';

export default function ReceivingPage() {
  const { branchId, branches, isAdmin } = useSession();
  const [lines, setLines] = useStoredState('stok.receiving', []);
  const [note, setNote] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [method, setMethod] = useState('');
  const { data: suppliers } = useLoad(isAdmin ? '/suppliers' : null);
  const [isBusy, run] = useAction();
  const navigate = useNavigate();
  const branchName = branches.find((b) => b.id === branchId)?.name;

  useScanTarget((product) => {
    // Alınan mal o şubedeki mevcut stoktan bağımsızdır: stok uyarısı gösterilmez.
    setLines((current) => addProduct(current, { ...product, stocks: undefined }, 'purchasePrice'));
    toast.success(`${product.name} eklendi`, { id: 'scan' });
  });

  const receive = async () => {
    const body = {
      branchId, note, supplierId: Number(supplierId) || null, method: method || null,
      lines: lines.map(({ productId, quantity, unitPrice }) => ({ productId, quantity, unitCost: isAdmin ? unitPrice : 0 })),
    };
    if (!await run(() => api.post('/stock/receive', body), 'Mal kabul tamamlandı')) return;
    setLines([]);
    navigate(isAdmin ? '/movements' : '/');
  };

  return (
    <>
      <PageHeader title="Mal kabul" subtitle={`Gelen parçaları okutun; ${branchName} stoğuna eklenir.`} />
      <div className="checkout">
        <section>
          {lines.length
            ? <LineEditor lines={lines} onChange={setLines} priceLabel={isAdmin ? 'Alış fiyatı' : null} />
            : <Empty title="Liste boş"><p><ScanLine /> Gelen parçaları üstteki kutudan okutun.</p></Empty>}
        </section>
        <aside className="card summary">
          {isAdmin && (
            <>
              <Field label="Tedarikçi">
                <select name="supplier" value={supplierId} onChange={(event) => setSupplierId(event.target.value)}>
                  <option value="">Seçilmedi</option>
                  {suppliers?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </Field>
              <Field label="Ödeme" hint={method === 'veresiye' ? 'Tedarikçiye borç yazılır' : ''}>
                <select name="method" value={method} onChange={(event) => setMethod(event.target.value)}>
                  <option value="">Kaydetme (yalnızca stok)</option>
                  {Object.entries(PAYMENT_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select>
              </Field>
            </>
          )}
          <Field label="İrsaliye / not"><input value={note} onChange={(event) => setNote(event.target.value)} /></Field>
          {isAdmin && <div className="total"><span>Alış toplamı</span><strong>{formatMoney(lineTotal(lines))}</strong></div>}
          <button className="btn primary block large" disabled={isBusy || !lines.length} onClick={receive}>
            Stoğa ekle
          </button>
        </aside>
      </div>
    </>
  );
}
