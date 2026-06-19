import { useLocation } from 'react-router-dom';
import { HiOutlineSearch } from 'react-icons/hi';

const pageTitles = {
  '/': { title: 'Dashboard', subtitle: 'Genel stok durumu ve istatistikler' },
  '/products': { title: 'Ürünler', subtitle: 'Tüm traktör parçalarını yönet' },
  '/stock-in': { title: 'Stok Giriş', subtitle: 'Barkod okutarak stok ekle' },
  '/stock-out': { title: 'Stok Çıkış', subtitle: 'Barkod okutarak stok düş' },
  '/barcode': { title: 'Barkod Okut', subtitle: 'Barkod ile ürün sorgula' },
  '/movements': { title: 'Stok Hareketleri', subtitle: 'Tüm giriş ve çıkış geçmişi' },
};

export default function Header({ onSearch }) {
  const location = useLocation();
  const page = pageTitles[location.pathname] || { title: 'Sayfa', subtitle: '' };

  return (
    <header className="header">
      <div className="header-title">
        <h2>{page.title}</h2>
        <span>{page.subtitle}</span>
      </div>

      <div className="header-actions">
        <div className="header-search">
          <HiOutlineSearch className="header-search-icon" />
          <input
            type="text"
            placeholder="Ürün, barkod veya kategori ara..."
            onChange={(e) => onSearch?.(e.target.value)}
            id="global-search"
          />
        </div>
      </div>
    </header>
  );
}
