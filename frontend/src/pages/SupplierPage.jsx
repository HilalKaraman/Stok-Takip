import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Banknote, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { useAction, useLoad } from '../lib/hooks';
import { useSession } from '../lib/session';
import { formatDate, formatMoney } from '../lib/format';
import { PAYMENT_LABELS } from '../lib/labels';
import { Empty, Loading, PageHeader, Tile } from '../components/ui';
import MoneyDialog from '../components/MoneyDialog';

function Entry({ entry, onRemoved }) {
  const { isAdmin } = useSession();
  const [isBusy, run] = useAction();
  const isPayment = entry.type === 'odeme';
  const remove = async () => {
    const question = isPayment ? 'Ödeme kaydı silinsin mi?' : 'Alış kaydı silinsin mi? Stok adedi değişmez.';
    if (!window.confirm(question)) return;
    const url = isPayment ? `/supplier-payments/${entry.id}` : `/purchases/${entry.id}`;
    if (await run(() => api.delete(url), 'Silindi')) onRemoved();
  };
  return (
    <li className="row">
      <div className="grow">
        <strong>{isPayment ? 'Ödeme' : 'Mal alışı'} · {PAYMENT_LABELS[entry.method]}</strong>
        <small>{formatDate(entry.createdAt)} {entry.note}</small>
      </div>
      <strong className={isPayment ? 'success' : ''}>{formatMoney(entry.amount)}</strong>
      {isAdmin && (
        <button className="btn icon danger" onClick={remove} disabled={isBusy} aria-label="Kaydı sil"><Trash2 /></button>
      )}
    </li>
  );
}

export default function SupplierPage() {
  const { id } = useParams();
  const { data: supplier, error, reload } = useLoad(`/suppliers/${id}`);
  const [isPaying, setPaying] = useState(false);
  if (!supplier) return <Loading error={error} />;
  return (
    <>
      <PageHeader title={supplier.name} subtitle={supplier.phone} back>
        <button className="btn primary" onClick={() => setPaying(true)}><Banknote /> Ödeme yap</button>
      </PageHeader>
      <div className="tiles">
        <Tile label="Borcumuz" value={formatMoney(supplier.balance)} tone={supplier.balance > 0 ? 'danger' : ''} />
      </div>
      <h2>Hesap hareketleri</h2>
      {!supplier.entries.length && <Empty title="Henüz alış veya ödeme yok" />}
      <ul className="list">
        {supplier.entries.map((entry) => <Entry key={`${entry.type}-${entry.id}`} entry={entry} onRemoved={reload} />)}
      </ul>
      {isPaying && (
        <MoneyDialog title="Tedarikçiye ödeme" url={`/suppliers/${id}/payments`}
          defaultAmount={supplier.balance > 0 ? supplier.balance : ''}
          onClose={() => setPaying(false)} onSaved={() => { setPaying(false); reload(); }} />
      )}
    </>
  );
}
