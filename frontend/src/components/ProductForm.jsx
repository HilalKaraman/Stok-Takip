import { useState, useEffect } from 'react';
import { HiOutlineX } from 'react-icons/hi';

const categories = [
  'Genel', 'Motor', 'Şanzıman', 'Hidrolik', 'Elektrik',
  'Aks', 'Direksiyon', 'Fren', 'Yakıt', 'Soğutma',
  'Egzoz', 'Şasi', 'Kabin', 'PTO', 'Dış Donanım',
];

const emptyProduct = {
  barcode: '',
  part_number: '',
  name: '',
  category: 'Genel',
  brand: '',
  compatible_model: '',
  description: '',
  quantity: 0,
  purchase_price: 0,
  sale_price: 0,
  min_stock: 5,
  location: '',
};

export default function ProductForm({ product, onSubmit, onClose }) {
  const [formData, setFormData] = useState(emptyProduct);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const isEditing = !!product?.id;

  useEffect(() => {
    if (product) {
      setFormData({
        barcode: product.barcode || '',
        part_number: product.part_number || '',
        name: product.name || '',
        category: product.category || 'Genel',
        brand: product.brand || '',
        compatible_model: product.compatible_model || '',
        description: product.description || '',
        quantity: product.quantity || 0,
        purchase_price: product.purchase_price || 0,
        sale_price: product.sale_price || 0,
        min_stock: product.min_stock || 5,
        location: product.location || '',
      });
      if (product.image_url) {
        setImagePreview(import.meta.env.VITE_API_URL.replace('/api', '') + product.image_url);
      }
    }
  }, [product]);

  const handleChange = (e) => {
    const { name, value, type } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'number' ? (value === '' ? '' : Number(value)) : value,
    }));
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const data = new FormData();
    Object.keys(formData).forEach((key) => {
      data.append(key, formData[key]);
    });
    if (imageFile) {
      data.append('image', imageFile);
    }
    onSubmit(data);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">
            {isEditing ? 'Ürün Düzenle' : 'Yeni Ürün Ekle'}
          </h3>
          <button className="modal-close" onClick={onClose}>
            <HiOutlineX />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {/* Resim Yükleme Alanı */}
            <div className="form-group" style={{ marginBottom: '24px' }}>
              <label className="form-label">Ürün Resmi</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                {imagePreview ? (
                  <div style={{
                    width: '80px', height: '80px', borderRadius: '8px',
                    overflow: 'hidden', border: '1px solid var(--border-color)'
                  }}>
                    <img src={imagePreview} alt="Önizleme" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </div>
                ) : (
                  <div style={{
                    width: '80px', height: '80px', borderRadius: '8px',
                    background: 'var(--bg-input)', border: '1px dashed var(--border-color)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)'
                  }}>
                    Resim Yok
                  </div>
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="form-input"
                  style={{ flex: 1 }}
                />
              </div>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Barkod *</label>
                <input
                  type="text"
                  name="barcode"
                  className="form-input"
                  value={formData.barcode}
                  onChange={handleChange}
                  placeholder="Barkod numarası"
                  required
                  id="product-barcode"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Parça Numarası</label>
                <input
                  type="text"
                  name="part_number"
                  className="form-input"
                  value={formData.part_number}
                  onChange={handleChange}
                  placeholder="Örn: MF-240-YF-001"
                  id="product-part-number"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Parça Adı *</label>
                <input
                  type="text"
                  name="name"
                  className="form-input"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="Ürün adı"
                  required
                  id="product-name"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Kategori</label>
                <select
                  name="category"
                  className="form-select"
                  value={formData.category}
                  onChange={handleChange}
                  id="product-category"
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Marka</label>
                <input
                  type="text"
                  name="brand"
                  className="form-input"
                  value={formData.brand}
                  onChange={handleChange}
                  placeholder="Örn: Mann Filter, Bosch"
                  id="product-brand"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Uyumlu Traktör Modeli</label>
                <input
                  type="text"
                  name="compatible_model"
                  className="form-input"
                  value={formData.compatible_model}
                  onChange={handleChange}
                  placeholder="Örn: Massey Ferguson 240"
                  id="product-model"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Raf / Konum</label>
                <input
                  type="text"
                  name="location"
                  className="form-input"
                  value={formData.location}
                  onChange={handleChange}
                  placeholder="Örn: A-Raf-1"
                  id="product-location"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Alış Fiyatı (₺)</label>
                <input
                  type="number"
                  name="purchase_price"
                  className="form-input"
                  value={formData.purchase_price}
                  onChange={handleChange}
                  min="0"
                  step="0.01"
                  id="product-purchase-price"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Satış Fiyatı (₺)</label>
                <input
                  type="number"
                  name="sale_price"
                  className="form-input"
                  value={formData.sale_price}
                  onChange={handleChange}
                  min="0"
                  step="0.01"
                  id="product-sale-price"
                />
              </div>

              {!isEditing && (
                <div className="form-group">
                  <label className="form-label">Başlangıç Stok</label>
                  <input
                    type="number"
                    name="quantity"
                    className="form-input"
                    value={formData.quantity}
                    onChange={handleChange}
                    min="0"
                    id="product-quantity"
                  />
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Minimum Stok Uyarısı</label>
                <input
                  type="number"
                  name="min_stock"
                  className="form-input"
                  value={formData.min_stock}
                  onChange={handleChange}
                  min="0"
                  id="product-min-stock"
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Açıklama</label>
              <textarea
                name="description"
                className="form-textarea"
                value={formData.description}
                onChange={handleChange}
                placeholder="Ürün açıklaması..."
                id="product-description"
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-outline" onClick={onClose}>
              İptal
            </button>
            <button type="submit" className="btn btn-primary" id="product-submit">
              {isEditing ? 'Güncelle' : 'Ekle'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
