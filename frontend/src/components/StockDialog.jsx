import { api } from '../lib/api';
import { useAction } from '../lib/hooks';
import { useSession } from '../lib/session';
import { formValues } from '../lib/format';
import { blockEnter, Field, Modal } from './ui';

export const STOCK_ACTIONS = {
  giris: 'Stok girişi', cikis: 'Stok çıkışı', transfer: 'Transfer', sayim: 'Sayım', raf: 'Raf ve minimum',
};

function sendStockAction(action, { branchId, toBranchId, ...values }) {
  if (action === 'raf') return api.put('/stock/settings', { ...values, branchId });
  if (action === 'sayim') return api.post('/stock/count', { ...values, branchId });
  if (action === 'transfer') {
    return api.post('/stock/transfer', { ...values, fromBranchId: branchId, toBranchId });
  }
  return api.post('/stock/move', { ...values, branchId, type: action });
}

function ShelfFields({ stock }) {
  return (
    <>
      <Field label="Raf / konum"><input name="location" defaultValue={stock.location ?? ''} /></Field>
      <Field label="Minimum stok" hint="Bu adede düşünce sipariş listesine girer">
        <input name="minStock" type="number" min="0" required defaultValue={stock.minStock} />
      </Field>
    </>
  );
}

function QuantityFields({ action, stock, others }) {
  const isCount = action === 'sayim';
  return (
    <>
      {action === 'transfer' && (
        <Field label="Gönderilecek şube">
          <select name="toBranchId">
            {others.map((s) => <option key={s.branchId} value={s.branchId}>{s.branchName}</option>)}
          </select>
        </Field>
      )}
      <Field label={isCount ? 'Raftaki gerçek adet' : 'Adet'}>
        <input className="big" name="quantity" type="number" inputMode="numeric" required autoFocus
          min={isCount ? 0 : 1} defaultValue={isCount ? stock.quantity : 1} />
      </Field>
      <Field label="Not"><input name="note" maxLength={500} /></Field>
    </>
  );
}

export default function StockDialog({ action, product, onClose, onSaved }) {
  const { branchId } = useSession();
  const [isBusy, run] = useAction();
  const stock = product.stocks.find((item) => item.branchId === branchId);
  const others = product.stocks.filter((item) => item.branchId !== branchId);

  const submit = async (event) => {
    event.preventDefault();
    const values = { ...formValues(event.currentTarget), productId: product.id, branchId };
    if (await run(() => sendStockAction(action, values), 'Kaydedildi')) onSaved();
  };

  return (
    <Modal title={`${STOCK_ACTIONS[action]} · ${stock.branchName}`} onClose={onClose}>
      <p className="muted">{product.name} — mevcut {stock.quantity} adet</p>
      <form onSubmit={submit} onKeyDown={blockEnter}>
        {action === 'raf'
          ? <ShelfFields stock={stock} />
          : <QuantityFields action={action} stock={stock} others={others} />}
        <button className="btn primary block large" disabled={isBusy}>Kaydet</button>
      </form>
    </Modal>
  );
}
