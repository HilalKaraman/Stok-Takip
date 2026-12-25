// Toplu sayım: rafı seç, sayılan adetleri yaz veya okut, hepsini birden uygula.
import { useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../lib/api';
import { useAction, useLoad, useStoredState } from '../lib/hooks';
import { useScanTarget } from '../lib/scan';
import { useSession } from '../lib/session';
import { Empty, Loading, PageHeader } from '../components/ui';
import CountRow from '../components/CountRow';

// Büyük katalogda ekran yavaşlamasın diye bir seferde gösterilen satır sayısı.
const VISIBLE_ROWS = 200;

const matches = (row, { shelf, text }) => {
  const haystack = [row.name, row.barcode, row.partNumber].join(' ').toLocaleLowerCase('tr');
  return (!shelf || row.location === shelf) && haystack.includes(text.trim().toLocaleLowerCase('tr'));
};

function Filters({ rows, filter, onChange }) {
  const shelves = [...new Set(rows.map((row) => row.location).filter(Boolean))];
  return (
    <div className="filters">
      <select aria-label="Raf" value={filter.shelf} onChange={(e) => onChange({ ...filter, shelf: e.target.value })}>
        <option value="">Tüm raflar</option>
        {shelves.map((shelf) => <option key={shelf}>{shelf}</option>)}
      </select>
      <input aria-label="Listede ara" placeholder="Listede ara" value={filter.text}
        onChange={(e) => onChange({ ...filter, text: e.target.value })} />
    </div>
  );
}

function CountSheet({ branchId, branchName }) {
  const { data: rows, error, reload } = useLoad('/stock/count-sheet', { branchId });
  // Ürün başına: sayılan adet ve sayıldığı andaki sistem adedi.
  const [counts, setCounts] = useStoredState(`stok.count.${branchId}`, {});
  const [filter, setFilter] = useState({ shelf: '', text: '' });
  const [isBusy, run] = useAction();

  const setCount = (row, value) => setCounts((current) => {
    const { [row.id]: previous, ...rest } = current;
    if (value === '') return rest;
    return { ...rest, [row.id]: { quantity: Number(value), expected: row.quantity } };
  });

  useScanTarget((product) => {
    const row = rows?.find((item) => item.id === product.id);
    if (!row) return;
    setCounts((current) => {
      const previous = current[row.id] ?? { quantity: 0, expected: row.quantity };
      return { ...current, [row.id]: { ...previous, quantity: previous.quantity + 1 } };
    });
    toast.success(`${row.name} sayıldı`, { id: 'scan' });
  });

  const lines = Object.entries(counts).map(([productId, count]) => ({ productId: Number(productId), ...count }));
  const apply = async () => {
    if (!window.confirm(`${lines.length} ürünün stoğu sayılan adede eşitlenecek. Onaylıyor musunuz?`)) return;
    if (await run(() => api.post('/stock/count-bulk', { branchId, lines }), 'Sayım uygulandı')) setCounts({});
    reload();
  };
  const discard = () => window.confirm('Girilen sayım silinsin mi?') && setCounts({});

  if (!rows) return <Loading error={error} />;
  const visible = rows.filter((row) => matches(row, filter));
  return (
    <>
      <PageHeader title="Sayım" subtitle={`${branchName}: her okutma 1 adet sayar; adedi elle de yazabilirsiniz.`}>
        {lines.length > 0 && <button className="btn" onClick={discard}>Vazgeç</button>}
        <button className="btn primary" disabled={isBusy || !lines.length} onClick={apply}>
          <ClipboardCheck /> Sayımı uygula ({lines.length})
        </button>
      </PageHeader>
      <Filters rows={rows} filter={filter} onChange={setFilter} />
      {!visible.length && <Empty title="Ürün bulunamadı" />}
      <ul className="list">
        {visible.slice(0, VISIBLE_ROWS).map((row) => (
          <CountRow key={row.id} row={row} count={counts[row.id]} onChange={(value) => setCount(row, value)} />
        ))}
      </ul>
      {visible.length > VISIBLE_ROWS && <p className="muted">İlk {VISIBLE_ROWS} ürün gösteriliyor; raf seçin veya arayın.</p>}
    </>
  );
}

export default function CountPage() {
  const { branchId, branches } = useSession();
  const branchName = branches.find((branch) => branch.id === branchId)?.name;
  return <CountSheet key={branchId} branchId={branchId} branchName={branchName} />;
}
