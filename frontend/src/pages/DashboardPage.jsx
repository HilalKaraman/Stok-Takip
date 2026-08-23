import { useState, useEffect } from 'react';
import {
  HiOutlineCube,
  HiOutlineCurrencyDollar,
  HiOutlineExclamation,
  HiOutlineTrendingUp,
  HiOutlineArrowUp,
  HiOutlineArrowDown,
} from 'react-icons/hi';
import { getStats, getMovements } from '../services/api';

export default function DashboardPage({ onStockChange }) {
  const [stats, setStats] = useState(null);
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [statsResult, movementsResult] = await Promise.all([
        getStats(),
        getMovements({ limit: 10 }),
      ]);

      if (statsResult.success) setStats(statsResult.data);
      if (movementsResult.success) setMovements(movementsResult.data);
    } catch (err) {
      console.error('Dashboard veri yüklenemedi:', err);
    } finally {
      setLoading(false);
    }
  };

  const formatPrice = (price) => {
    return new Intl.NumberFormat('tr-TR', {
      style: 'currency',
      currency: 'TRY',
      minimumFractionDigits: 0,
    }).format(price);
  };

  const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleString('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (loading) {
    return (
      <div className="loading-spinner">
        <div className="spinner" />
      </div>
    );
  }

  return (
    <div>
      {/* İstatistik Kartları */}
      <div className="stats-grid">
        <div className="stat-card blue">
          <div className="stat-icon blue">
            <HiOutlineCube />
          </div>
          <div className="stat-info">
            <span className="stat-label">Toplam Ürün</span>
            <span className="stat-value">{stats?.totalProducts || 0}</span>
            <span className="stat-subtitle">farklı parça</span>
          </div>
        </div>

        <div className="stat-card green">
          <div className="stat-icon green">
            <HiOutlineCurrencyDollar />
          </div>
          <div className="stat-info">
            <span className="stat-label">Toplam Stok Değeri</span>
            <span className="stat-value">{formatPrice(stats?.totalStockValue || 0)}</span>
            <span className="stat-subtitle">satış fiyatı üzerinden</span>
          </div>
        </div>

        <div className="stat-card orange">
          <div className="stat-icon orange">
            <HiOutlineTrendingUp />
          </div>
          <div className="stat-info">
            <span className="stat-label">Kategori</span>
            <span className="stat-value">{stats?.categories?.length || 0}</span>
            <span className="stat-subtitle">farklı kategori</span>
          </div>
        </div>

        <div className="stat-card red">
          <div className="stat-icon red">
            <HiOutlineExclamation />
          </div>
          <div className="stat-info">
            <span className="stat-label">Düşük Stok</span>
            <span className="stat-value">{stats?.lowStockCount || 0}</span>
            <span className="stat-subtitle">ürün minimum altında</span>
          </div>
        </div>
      </div>

      <div className="stock-action-layout">
        {/* Düşük Stok Uyarıları */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">⚠️ Düşük Stok Uyarıları</h3>
          </div>
          {stats?.lowStockProducts?.length > 0 ? (
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Ürün</th>
                    <th>Stok</th>
                    <th>Min</th>
                    <th>Konum</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.lowStockProducts.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{p.name}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          {p.brand}{p.part_number ? ` • ${p.part_number}` : ''}
                        </div>
                      </td>
                      <td>
                        <span className="table-stock low">{p.quantity}</span>
                      </td>
                      <td style={{ color: 'var(--text-muted)' }}>{p.min_stock}</td>
                      <td style={{ fontSize: '0.82rem' }}>{p.location || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">
              <div className="empty-state-icon">✅</div>
              <div className="empty-state-title">Tüm stoklar yeterli</div>
              <div className="empty-state-text">Minimum seviyenin altında ürün yok</div>
            </div>
          )}
        </div>

        {/* Son Stok Hareketleri */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">📋 Son Hareketler</h3>
          </div>
          {movements.length > 0 ? (
            <div className="movement-list">
              {movements.map((m) => (
                <div className="movement-item" key={m.id}>
                  <div className={`movement-type ${m.type}`}>
                    {m.type === 'giris' ? <HiOutlineArrowDown /> : <HiOutlineArrowUp />}
                  </div>
                  <div className="movement-info">
                    <div className="movement-product">
                      {m.product?.name || 'Ürün'}
                    </div>
                    <div className="movement-note">{m.note || '-'}</div>
                  </div>
                  <div className={`movement-qty ${m.type}`}>
                    {m.type === 'giris' ? '+' : '-'}{m.quantity}
                  </div>
                  <div className="movement-date">
                    {formatDate(m.created_at)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <div className="empty-state-icon">📦</div>
              <div className="empty-state-title">Henüz hareket yok</div>
              <div className="empty-state-text">Stok giriş veya çıkış yapıldığında burada görünecek</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
