import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { useAction, useLoad } from '../lib/hooks';
import { useSession } from '../lib/session';
import { formatDate, formatMoney } from '../lib/format';
import { PAYMENT_LABELS } from '../lib/labels';
import { Empty, Field, Loading, PageHeader, Tile } from '../components/ui';
import MoneyDialog from '../components/MoneyDialog';

const CATEGORIES = ['Kira', 'Maaş', 'Elektrik / Su', 'Yakıt', 'Kargo', 'Yemek', 'Vergi', 'Diğer'];

function Expense({ expense, onRemoved }) {
  const { isAdmin } = useSession();
  const [isBusy, run] = useAction();
  const remove = async () => {
    if (!window.confirm('Gider kaydı silinsin mi?')) return;
    if (await run(() => api.delete(`/expenses/${expense.id}`), 'Silindi')) onRemoved();
  };
  return (
    <li className="row">
      <div className="grow">
        <strong>{expense.category}</strong>
        <small>{formatDate(expense.createdAt)} · {expense.branchName} · {PAYMENT_LABELS[expense.method]} {expense.note}</small>
      </div>
      <strong>{formatMoney(expense.amount)}</strong>
      {isAdmin && (
        <button className="btn icon danger" onClick={remove} disabled={isBusy} aria-label="Gideri sil"><Trash2 /></button>
      )}
    </li>
  );
}

const currentMonth = () => new Date().toLocaleDateString('sv-SE').slice(0, 7);

export default function ExpensesPage() {
  const { branches } = useSession();
  const [filter, setFilter] = useState({ month: currentMonth(), branchId: '' });
  const [isAdding, setAdding] = useState(false);
  const { data, error, reload } = useLoad('/expenses', filter);
  const total = data?.reduce((sum, expense) => sum + expense.amount, 0);

  return (
    <>
      <PageHeader title="Giderler" subtitle="Kira, maaş ve diğer harcamalar">
        <button className="btn primary" onClick={() => setAdding(true)}><Plus /> Gider ekle</button>
      </PageHeader>
      <div className="filters">
        <input type="month" aria-label="Ay" value={filter.month}
          onChange={(e) => e.target.value && setFilter({ ...filter, month: e.target.value })} />
        <select aria-label="Şube" value={filter.branchId} onChange={(e) => setFilter({ ...filter, branchId: e.target.value })}>
          <option value="">Tüm şubeler</option>
          {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </div>
      {!data && <Loading error={error} />}
      {data && <div className="tiles"><Tile label="Ay toplamı" value={formatMoney(total)} /></div>}
      {data?.length === 0 && <Empty title="Bu ayda gider yok" />}
      <ul className="list">
        {data?.map((expense) => <Expense key={expense.id} expense={expense} onRemoved={reload} />)}
      </ul>
      {isAdding && (
        <MoneyDialog title="Gider ekle" url="/expenses" onClose={() => setAdding(false)}
          onSaved={() => { setAdding(false); reload(); }}>
          <Field label="Gider türü">
            <select name="category">{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
          </Field>
        </MoneyDialog>
      )}
    </>
  );
}
