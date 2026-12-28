import { Link } from 'react-router-dom';
import { PackagePlus, Plus, ShoppingCart, TrendingUp, TriangleAlert, Wallet, Wrench } from 'lucide-react';
import { useLoad } from '../lib/hooks';
import { useSession } from '../lib/session';
import { formatMoney, shiftDay } from '../lib/format';
import { Loading, PageHeader, Tile } from '../components/ui';
import BarChart from '../components/BarChart';
import DocumentList from '../components/DocumentList';

const CHART_DAYS = 14;
const RECENT_COUNT = 5;

const QUICK_ACTIONS = [
  { to: '/sale', label: 'Yeni satış', Icon: ShoppingCart },
  { to: '/service/new', label: 'Servis aç', Icon: Wrench },
  { to: '/receiving', label: 'Mal kabul', Icon: PackagePlus },
  { to: '/products/new', label: 'Yeni ürün', Icon: Plus },
];

function Dashboard({ overview }) {
  const { branches } = useSession();
  const { today } = overview;
  const todayReport = useLoad('/reports/sales', { from: today, to: today });
  const recentReport = useLoad('/reports/sales', { from: shiftDay(today, 1 - CHART_DAYS), to: today });
  const documents = useLoad('/documents');

  return (
    <>
      <div className="tiles">
        <Tile label="Bugünkü satış" icon={Wallet} to="/reports" value={formatMoney(todayReport.data?.revenue)} />
        <Tile label={`Son ${CHART_DAYS} gün`} icon={TrendingUp} to="/reports" value={formatMoney(recentReport.data?.revenue)} />
        <Tile label="Açık servis" icon={Wrench} to="/service" value={overview.openServiceCount} />
        <Tile label="Azalan stok" icon={TriangleAlert} to="/reorder" value={overview.lowStockCount}
          tone={overview.lowStockCount ? 'danger' : ''} />
      </div>
      <section className="card">
        <h2>Günlük satış</h2>
        {recentReport.data
          ? <BarChart rows={recentReport.data.daily} branches={branches} />
          : <Loading error={recentReport.error} />}
      </section>
      <h2>Son işlemler</h2>
      {documents.data
        ? <DocumentList documents={documents.data.items.slice(0, RECENT_COUNT)} emptyTitle="Henüz satış veya servis yok" />
        : <Loading error={documents.error} />}
    </>
  );
}

// Ciro ve istatistikler yalnızca yöneticiye gösterilir.
function Overview() {
  const { data, error } = useLoad('/reports/overview');
  return data ? <Dashboard overview={data} /> : <Loading error={error} />;
}

export default function HomePage() {
  const { user, isAdmin } = useSession();
  return (
    <>
      <PageHeader title={`Merhaba, ${user.username}`} subtitle="Bugün ne yapıyoruz?" />
      <div className="quick-actions">
        {QUICK_ACTIONS.map(({ to, label, Icon }) => <Link key={to} to={to}><Icon />{label}</Link>)}
      </div>
      {isAdmin && <Overview />}
    </>
  );
}
