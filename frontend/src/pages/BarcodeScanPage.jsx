import { useState } from 'react';
import { HiOutlineArrowDown, HiOutlineArrowUp } from 'react-icons/hi';
import toast from 'react-hot-toast';
import BarcodeScanner from '../components/BarcodeScanner';
import { lookupBarcode } from '../services/api';

export default function BarcodeScanPage() {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const handleScan = async (barcode) => {
    try {
      setLoading(true);
      setNotFound(false);
      const data = await lookupBarcode(barcode);
      if (data.success) {
        setResult(data.data);
        toast.success(`"${data.data.product.name}" bulundu`);
      }
    } catch (err) {
      if (err.response?.status === 404) {
        setResult(null);
        setNotFound(true);
        toast.error(`"${barcode}" barkodlu ürün bulunamadı`);
      } else {
        toast.error('Sorgulama hatası');
      }
    } finally {
      setLoading(false);
    }
  };

  const formatPrice = (price) => {
    return new Intl.NumberFormat('tr-TR', {
      style: 'currency',
      currency: 'TRY',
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

  const product = result?.product;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Barkod / Parça No Sorgula</h1>
          <p className="page-subtitle">Barkod veya parça numarası ile ürün bilgisini ve stok durumunu öğrenin</p>
        </div>
      </div>

      <div className="card" style={{ marginBottom: '24px' }}>
        <div className="card-header">
          <h3 className="card-title">🔍 Barkod / Parça No Okut</h3>
        </div>
        <BarcodeScanner
          onScan={handleScan}
          placeholder="Barkod veya parça numarası girin..."
          disabled={loading}
        />
      </div>

      {notFound && (
        <div className="stock-warning">
          <span className="stock-warning-icon">❌</span>
          Bu barkoda ait ürün bulunamadı. Ürünü sisteme eklemek için "Ürünler" sayfasına gidin.
        </div>
      )}

      {product && (
        <>
          <div className="product-result">
            <div className="product-result-header">
              <h3 className="product-result-name">{product.name}</h3>
              <span className="product-result-barcode">{product.barcode}</span>
              {product.part_number && (
                <span className="product-result-barcode" style={{ marginLeft: '8px' }}>Parça No: {product.part_number}</span>
              )}
            </div>

            <div style={{ display: 'flex', gap: '24px', flexWrap: 'wrap' }}>
              <div style={{ width: '140px', height: '140px', borderRadius: '12px', overflow: 'hidden', border: '1px solid var(--border-color)', flexShrink: 0 }}>
                {product.image_url ? (
                  <img src={import.meta.env.VITE_API_URL.replace('/api', '') + product.image_url} alt="Ürün" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <div style={{ width: '100%', height: '100%', background: 'var(--bg-input)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>Resim Yok</div>
                )}
              </div>

              <div className="product-result-grid" style={{ flex: 1, minWidth: '240px' }}>
              <div className="product-result-item">
                <label>Parça No</label>
                <span>{product.part_number || '-'}</span>
              </div>
              <div className="product-result-item">
                <label>Kategori</label>
                <span>{product.category}</span>
              </div>
              <div className="product-result-item">
                <label>Marka</label>
                <span>{product.brand || '-'}</span>
              </div>
              <div className="product-result-item">
                <label>Uyumlu Model</label>
                <span>{product.compatible_model || '-'}</span>
              </div>
              <div className="product-result-item">
                <label>Mevcut Stok</label>
                <span style={{
                  fontSize: '1.8rem',
                  fontWeight: 800,
                  color: result.isLowStock
                    ? 'var(--accent-red)' : 'var(--accent-green)',
                }}>
                  {product.quantity}
                </span>
              </div>
              <div className="product-result-item">
                <label>Alış Fiyatı</label>
                <span>{formatPrice(product.purchase_price)}</span>
              </div>
              <div className="product-result-item">
                <label>Satış Fiyatı</label>
                <span>{formatPrice(product.sale_price)}</span>
              </div>
              <div className="product-result-item">
                <label>Min. Stok</label>
                <span>{product.min_stock}</span>
              </div>
              <div className="product-result-item">
                <label>Konum</label>
                <span>{product.location || '-'}</span>
              </div>
              {product.description && (
                <div className="product-result-item" style={{ gridColumn: '1 / -1' }}>
                  <label>Açıklama</label>
                  <span>{product.description}</span>
                </div>
              )}
              </div>
            </div>

            {result.isLowStock && (
              <div className="stock-warning">
                <span className="stock-warning-icon">⚠️</span>
                Düşük stok uyarısı! Mevcut: {product.quantity} — Minimum: {product.min_stock}
              </div>
            )}
          </div>

          {/* Son Hareketler */}
          {result.recentMovements?.length > 0 && (
            <div className="card" style={{ marginTop: '20px' }}>
              <div className="card-header">
                <h3 className="card-title">📋 Son Stok Hareketleri</h3>
              </div>
              <div className="movement-list">
                {result.recentMovements.map((m) => (
                  <div className="movement-item" key={m.id}>
                    <div className={`movement-type ${m.type}`}>
                      {m.type === 'giris' ? <HiOutlineArrowDown /> : <HiOutlineArrowUp />}
                    </div>
                    <div className="movement-info">
                      <div className="movement-product">
                        {m.type === 'giris' ? 'Stok Giriş' : 'Stok Çıkış'}
                      </div>
                      <div className="movement-note">{m.note || '-'}</div>
                    </div>
                    <div className={`movement-qty ${m.type}`}>
                      {m.type === 'giris' ? '+' : '-'}{m.quantity}
                    </div>
                    <div className="movement-date">{formatDate(m.created_at)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
