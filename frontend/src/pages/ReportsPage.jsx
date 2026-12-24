import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLoad } from '../lib/hooks';
import { useSession } from '../lib/session';
import { formatMoney, shiftDay } from '../lib/format';
import { PAYMENT_LABELS } from '../lib/labels';
import { Empty, Field, Loading, PageHeader, Segmented, Tile } from '../components/ui';
import BarChart from '../components/BarChart';

const PRESETS = { today: 'Bugün', week: '7 gün', month: '30 gün', thisMonth: 'Bu ay', custom: 'Tarih seç' };
const DEAD_STOCK_DAYS = 90;

function presetRange(preset, today) {
  if (preset === 'today') return { from: today, to: today };
  if (preset === 'week') return { from: shiftDay(today, -6), to: today };
  if (preset === 'thisMonth') return { from: `${today.slice(0, 8)}01`, to: today };
  return { from: shiftDay(today, -29), to: today };
}

function Breakdown({ title, rows, empty }) {
  const max = Math.max(1, ...rows.map((row) => row.value));
  return (
    <section className="card">
      <h2>{title}</h2>
      {!rows.length && <Empty title={empty} />}
      <ul className="breakdown">
        {rows.map((row) => (
          <li key={row.label}>
            <span>{row.to ? <Link to={row.to}>{row.label}</Link> : row.label}</span>
            <strong>{formatMoney(row.value)}</strong>
            <i style={{ width: `${Math.max(0, row.value / max) * 100}%` }} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function SalesReport({ report, branches }) {
  const methodRows = (items) => items.map((m) => ({ label: PAYMENT_LABELS[m.method], value: m.amount }));
  const hasProfit = report.profit !== undefined;
  return (
    <>
      <div className="tiles">
        <Tile label="Ciro" value={formatMoney(report.revenue)} />
        {hasProfit && <Tile label="Brüt kâr" value={formatMoney(report.profit)} hint="KDV hariç, parça maliyeti düşülmüş" />}
        {hasProfit && <Tile label="Tahmini net kâr" value={formatMoney(report.profit - report.expenses)} hint="Brüt kâr − giderler" />}
        <Tile label="Satışlardaki KDV" value={formatMoney(report.vat)} />
        <Tile label="Giderler" value={formatMoney(report.expenses)} to="/expenses" />
        <Tile label="İşçilik" value={formatMoney(report.labor)} />
      </div>
      <section className="card"><h2>Günlük satış</h2><BarChart rows={report.daily} branches={branches} /></section>
      <div className="columns">
        <Breakdown title="Kasaya giren" rows={methodRows(report.cashIn)} empty="Tahsilat yok" />
        <Breakdown title="Kasadan çıkan" rows={methodRows(report.cashOut)} empty="Ödeme yok" />
        <Breakdown title="Satışlar (ödeme türü)" rows={methodRows(report.byMethod)} empty="Satış yok" />
        <Breakdown title="En çok satan parçalar" empty="Satış yok"
          rows={report.topProducts.map((p) => ({ label: `${p.name} (${p.quantity})`, value: p.revenue, to: `/products/${p.productId}` }))} />
        <DeadStock />
      </div>
    </>
  );
}

function DeadStock() {
  const { data } = useLoad('/reports/dead-stock', { days: DEAD_STOCK_DAYS });
  const rows = (data ?? []).map((p) => ({ label: `${p.productName} (${p.quantity})`, value: p.tiedUp, to: `/products/${p.productId}` }));
  return <Breakdown title={`${DEAD_STOCK_DAYS} gündür satılmayan`} rows={rows} empty="Bekleyen stok yok" />;
}

function Report({ today }) {
  const { branches } = useSession();
  const [preset, setPreset] = useState('month');
  const [range, setRange] = useState(presetRange('month', today));
  const [branchId, setBranchId] = useState('');
  const { data, error } = useLoad('/reports/sales', { ...range, branchId });
  const choose = (next) => {
    setPreset(next);
    if (next !== 'custom') setRange(presetRange(next, today));
  };
  const shown = branches.filter((b) => !branchId || b.id === Number(branchId));
  const dateInput = (key) => (
    <input type="date" value={range[key]} onChange={(e) => e.target.value && setRange({ ...range, [key]: e.target.value })} />
  );

  return (
    <>
      <div className="filters">
        <Segmented label="Dönem" options={PRESETS} value={preset} onChange={choose} />
        <select aria-label="Şube" value={branchId} onChange={(event) => setBranchId(event.target.value)}>
          <option value="">Tüm şubeler</option>
          {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        {preset === 'custom' && <><Field label="Başlangıç">{dateInput('from')}</Field><Field label="Bitiş">{dateInput('to')}</Field></>}
      </div>
      {data
        ? <SalesReport report={data} branches={shown.length ? shown : branches} />
        : <Loading error={error} />}
    </>
  );
}

export default function ReportsPage() {
  const { data, error } = useLoad('/reports/overview');
  return (
    <>
      <PageHeader title="Raporlar" subtitle="Ciro, kasa ve stok durumu" />
      {data ? (
        <>
          <Report today={data.today} />
          <section className="card">
            <h2>Stok değeri</h2>
            <div className="tiles">
              {data.branches.map((b) => (
                <Tile key={b.branchId} label={b.branchName} value={formatMoney(b.totalValue)} hint={`${b.totalQuantity} adet (satış fiyatıyla)`} />
              ))}
            </div>
          </section>
        </>
      ) : <Loading error={error} />}
    </>
  );
}
