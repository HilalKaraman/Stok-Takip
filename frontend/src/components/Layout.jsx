import { useRef } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  BarChart3, ClipboardCheck, Factory, History, House, Menu, Package, PackagePlus, ReceiptText, Settings,
  ShoppingCart, Truck, Users, Wallet, Wrench,
} from 'lucide-react';
import logo from '../assets/logo.png';
import { useSession } from '../lib/session';
import { ScanContext } from '../lib/scan';
import ScanBar from './ScanBar';

const NAV_GROUPS = [
  { title: 'Günlük', links: [
    { to: '/', label: 'Ana sayfa', Icon: House, isMain: true },
    { to: '/sale', label: 'Satış', Icon: ShoppingCart, isMain: true },
    { to: '/products', label: 'Ürünler', Icon: Package, isMain: true },
    { to: '/service', label: 'Servis', Icon: Wrench, isMain: true },
    { to: '/customers', label: 'Müşteriler', Icon: Users },
  ] },
  { title: 'Depo', links: [
    { to: '/receiving', label: 'Mal kabul', Icon: PackagePlus },
    { to: '/reorder', label: 'Sipariş listesi', Icon: Truck, adminOnly: true },
    { to: '/count', label: 'Sayım', Icon: ClipboardCheck },
    { to: '/movements', label: 'Stok hareketleri', Icon: History, adminOnly: true },
    { to: '/suppliers', label: 'Tedarikçiler', Icon: Factory, adminOnly: true },
  ] },
  { title: 'Yönetim', links: [
    { to: '/sales', label: 'Satış geçmişi', Icon: ReceiptText, adminOnly: true },
    { to: '/expenses', label: 'Giderler', Icon: Wallet, adminOnly: true },
    { to: '/reports', label: 'Raporlar', Icon: BarChart3, adminOnly: true },
    { to: '/settings', label: 'Ayarlar', Icon: Settings },
  ] },
];

export const visibleGroups = (isAdmin) => NAV_GROUPS.map((group) =>
  ({ ...group, links: group.links.filter((link) => isAdmin || !link.adminOnly) }));

const MAIN_LINKS = [
  ...NAV_GROUPS.flatMap((group) => group.links).filter((link) => link.isMain),
  { to: '/more', label: 'Menü', Icon: Menu },
];

const NavItem = ({ to, label, Icon }) => (
  <NavLink to={to} end={to === '/'} className="nav-link"><Icon /> <span>{label}</span></NavLink>
);

function BranchSwitch() {
  const { isAdmin, branches, branchId, setBranchId } = useSession();
  if (!isAdmin) {
    return <span className="badge info">{branches.find((b) => b.id === branchId)?.name}</span>;
  }
  return (
    <select className="branch-switch" aria-label="Çalışılan şube" value={branchId ?? ''}
      onChange={(event) => setBranchId(Number(event.target.value))}>
      {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
    </select>
  );
}

export default function Layout({ children }) {
  const scanTarget = useRef(null);
  const { isAdmin } = useSession();
  return (
    <ScanContext.Provider value={scanTarget}>
      <div className="layout">
        <aside className="sidebar">
          <Link to="/"><img className="sidebar-logo" src={logo} alt="Ana sayfa" /></Link>
          {visibleGroups(isAdmin).map((group) => (
            <nav key={group.title} aria-label={group.title}>
              <p>{group.title}</p>
              {group.links.map((link) => <NavItem key={link.to} {...link} />)}
            </nav>
          ))}
        </aside>
        <header className="topbar">
          <ScanBar />
          <BranchSwitch />
        </header>
        <main className="content">{children}</main>
        <nav className="bottom-nav" aria-label="Alt menü">
          {MAIN_LINKS.map((link) => <NavItem key={link.to} {...link} />)}
        </nav>
      </div>
    </ScanContext.Provider>
  );
}
