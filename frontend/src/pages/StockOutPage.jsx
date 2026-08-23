import { useState } from 'react';
import { HiOutlineMinusCircle, HiOutlineArrowUp } from 'react-icons/hi';
import toast from 'react-hot-toast';
import BarcodeScanner from '../components/BarcodeScanner';
import { lookupBarcode, stockOut } from '../services/api';

export default function StockOutPage({ onStockChange }) {
  const [product, setProduct] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const handleScan = async (barcode) => {
    try {
      setLoading(true);
      setNotFound(false);
      const result = await lookupBarcode(barcode);
      if (result.success) {
        setProduct(result.data.product);
        setQuantity(1);
        setNote('');
        toast.success(`"${result.data.product.name}" bulundu`);
      }
    } catch (err) {
      if (err.response?.status === 404) {
        setProduct(null);
        setNotFound(true);
        toast.error(`"${barcode}" barkodlu ürün bulunamadı`);
      } else {
        toast.error('Barkod sorgulama hatası');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleStockOut = async () => {
    if (!product || quantity < 1) return;

    try {
      setLoading(true);
      const result = await stockOut({
        product_id: product.id,
        quantity,
        note: note || `Stok çıkışı - ${quantity} adet`,
      });

      if (result.success) {
        toast.success(result.message);
        if (result.warning) {
          toast(result.warning, { icon: '⚠️', duration: 5000 });
        }
        setProduct(result.data.product);
        setQuantity(1);
        setNote('');
        onStockChange?.();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Stok çıkışı yapılamadı');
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

  const maxQuantity = product?.quantity || 1;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Stok Çıkış</h1>
          <p className="page-subtitle">Barkod okutarak stoktan ürün düşün</p>
        </div>
      </div>

      <div className="stock-action-layout">
        {/* Sol: Barkod ve Miktar */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">📤 Barkod Okut</h3>
          </div>

          <BarcodeScanner
            onScan={handleScan}
            placeholder="Barkod veya parça numarası girin..."
            disabled={loading}
          />

          {product && (
            <div style={{ marginTop: '24px' }}>
              <div className="form-group">
                <label className="form-label">
                  Çıkış Miktarı (Mevcut: {product.quantity})
                </label>
                <div className="quantity-input-wrapper">
                  <button
                    className="quantity-btn"
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    type="button"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    className="form-input quantity-input"
                    value={quantity}
                    onChange={(e) =>
                      setQuantity(Math.max(1, Math.min(maxQuantity, parseInt(e.target.value) || 1)))
                    }
                    min="1"
                    max={maxQuantity}
                    id="stock-out-quantity"
                  />
                  <button
                    className="quantity-btn"
                    onClick={() => setQuantity(Math.min(maxQuantity, quantity + 1))}
                    type="button"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Not (Opsiyonel)</label>
                <input
                  type="text"
                  className="form-input"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Örn: Müşteri satışı - Ali Yılmaz"
                  id="stock-out-note"
                />
              </div>

              {product.quantity === 0 ? (
                <div className="stock-warning" style={{ marginTop: '8px' }}>
                  <span className="stock-warning-icon">🚫</span>
                  Bu ürünün stoğu tükenmiş! Stok çıkışı yapılamaz.
                </div>
              ) : (
                <button
                  className="btn btn-danger w-full"
                  onClick={handleStockOut}
                  disabled={loading || product.quantity === 0}
                  id="stock-out-submit"
                  style={{ justifyContent: 'center', marginTop: '8px' }}
                >
                  <HiOutlineMinusCircle />
                  {loading ? 'İşleniyor...' : `${quantity} Adet Stok Çıkış Yap`}
                </button>
              )}
            </div>
          )}

          {notFound && (
            <div className="stock-warning" style={{ marginTop: '16px' }}>
              <span className="stock-warning-icon">❌</span>
              Bu barkoda ait ürün bulunamadı.
            </div>
          )}
        </div>

        {/* Sağ: Ürün Bilgisi */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">📦 Ürün Bilgisi</h3>
          </div>

          {product ? (
            <div className="product-result" style={{ marginTop: 0, border: 'none', padding: 0 }}>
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
                    fontSize: '1.5rem',
                    fontWeight: 800,
                    color: product.quantity <= product.min_stock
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
              </div>
              </div>

              {product.quantity <= product.min_stock && product.quantity > 0 && (
                <div className="stock-warning">
                  <span className="stock-warning-icon">⚠️</span>
                  Stok minimum seviyenin altında! (Min: {product.min_stock})
                </div>
              )}
            </div>
          ) : (
            <div className="empty-state">
              <div className="empty-state-icon"><HiOutlineArrowUp /></div>
              <div className="empty-state-title">Ürün bekleniyor</div>
              <div className="empty-state-text">
                Barkod okuttuğunuzda ürün bilgisi burada görünecek
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
