import { NavLink, useLocation } from 'react-router-dom';
import { 
  HiOutlineHome, 
  HiOutlineCube, 
  HiOutlineDownload, 
  HiOutlineUpload, 
  HiOutlineSearch, 
  HiOutlineClipboardList 
} from 'react-icons/hi';
import logoImg from '../../assets/logo.png';

const navItems = [
  {
    section: 'Ana Menü',
    items: [
      { to: '/', icon: HiOutlineHome, label: 'Dashboard' },
      { to: '/products', icon: HiOutlineCube, label: 'Ürünler' },
    ],
  },
  {
    section: 'Stok İşlemleri',
    items: [
      { to: '/stock-in', icon: HiOutlineDownload, label: 'Stok Giriş' },
      { to: '/stock-out', icon: HiOutlineUpload, label: 'Stok Çıkış' },
      { to: '/barcode', icon: HiOutlineSearch, label: 'Barkod Sorgula' },
    ],
  },
  {
    section: 'Raporlar',
    items: [
      { to: '/movements', icon: HiOutlineClipboardList, label: 'Hareketler' },
    ],
  },
];

export default function Sidebar({ lowStockCount }) {
  const location = useLocation();

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <div className="sidebar-logo-icon" style={{ background: 'transparent', boxShadow: 'none', padding: '0' }}>
          <img src={logoImg} alt="Erkunt Logo" style={{ width: '100%', height: '100%', objectFit: 'contain', borderRadius: '4px' }} />
        </div>
        <div className="sidebar-logo-text">
          <h1>Ömür Traktör</h1>
          <span>Parça Stok Takip</span>
        </div>
      </div>

      <nav className="sidebar-nav">
        {navItems.map((section) => (
          <div key={section.section}>
            <div className="sidebar-section-title">{section.section}</div>
            {section.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `sidebar-link ${isActive ? 'active' : ''}`
                }
                end={item.to === '/'}
              >
                <span className="sidebar-link-icon">
                  <item.icon />
                </span>
                {item.label}
                {item.to === '/products' && lowStockCount > 0 && (
                  <span className="sidebar-badge">{lowStockCount}</span>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
    </aside>
  );
}
