import { useState, useEffect } from 'react';
import {
  HiOutlinePlus,
  HiOutlinePencil,
  HiOutlineTrash,
  HiOutlineCube,
  HiOutlineX,
} from 'react-icons/hi';
import toast from 'react-hot-toast';
import { getProducts, createProduct, updateProduct, deleteProduct } from '../services/api';
import ProductForm from '../components/ProductForm';
import Pagination from '../components/Pagination';

export default function ProductsPage({ globalSearch, onStockChange }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [selectedImage, setSelectedImage] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Filtreler değiştiğinde sayfayı 1'e sıfırla
  useEffect(() => {
    setCurrentPage(1);
  }, [globalSearch, categoryFilter]);

  useEffect(() => {
    fetchProducts();
  }, [globalSearch, categoryFilter, currentPage]);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const params = { page: currentPage, limit: 10 };
      if (globalSearch) params.search = globalSearch;
      if (categoryFilter) params.category = categoryFilter;
      const result = await getProducts(params);
      if (result.success) {
        setProducts(result.data);
        setTotalPages(result.totalPages || 1);
      }
    } catch (err) {
      toast.error('Ürünler yüklenemedi');
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (data) => {
    try {
      const result = await createProduct(data);
      if (result.success) {
        toast.success('Ürün başarıyla eklendi');
        setShowForm(false);
        fetchProducts();
        onStockChange?.();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Ürün eklenemedi');
    }
  };

  const handleUpdate = async (data) => {
    try {
      const result = await updateProduct(editingProduct.id, data);
      if (result.success) {
        toast.success('Ürün güncellendi');
        setEditingProduct(null);
        fetchProducts();
        onStockChange?.();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Ürün güncellenemedi');
    }
  };

  const handleDelete = async (id, name) => {
    if (!confirm(`"${name}" ürünü silinecek. Emin misiniz?`)) return;
    try {
      const result = await deleteProduct(id);
      if (result.success) {
        toast.success('Ürün silindi');
        fetchProducts();
        onStockChange?.();
      }
    } catch (err) {
      toast.error('Ürün silinemedi');
    }
  };

  const formatPrice = (price) => {
    return new Intl.NumberFormat('tr-TR', {
      style: 'currency',
      currency: 'TRY',
      minimumFractionDigits: 0,
    }).format(price);
  };

  const uniqueCategories = [...new Set(products.map((p) => p.category))].sort();

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Ürün Yönetimi</h1>
          <p className="page-subtitle">{products.length} ürün listeleniyor</p>
        </div>
        <div className="flex items-center gap-3">
          <select
            className="form-select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            style={{ width: 'auto', minWidth: '140px' }}
            id="category-filter"
          >
            <option value="">Tüm Kategoriler</option>
            {uniqueCategories.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
          <button
            className="btn btn-primary"
            onClick={() => setShowForm(true)}
            id="add-product-btn"
          >
            <HiOutlinePlus />
            Yeni Ürün
          </button>
        </div>
      </div>

      <div className="card">
        {loading ? (
          <div className="loading-spinner">
            <div className="spinner" />
          </div>
        ) : products.length > 0 ? (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Resim</th>
                  <th>Barkod</th>
                  <th>Parça No</th>
                  <th>Ürün Adı</th>
                  <th>Kategori</th>
                  <th>Marka</th>
                  <th>Model</th>
                  <th>Stok</th>
                  <th>Alış</th>
                  <th>Satış</th>
                  <th>Konum</th>
                  <th>İşlem</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.id}>
                    <td>
                      {product.image_url ? (
                        <div 
                          style={{ width: '40px', height: '40px', borderRadius: '4px', overflow: 'hidden', cursor: 'pointer', border: '1px solid var(--border-color)', transition: 'transform var(--transition-fast)' }}
                          onClick={() => setSelectedImage(import.meta.env.VITE_API_URL.replace('/api', '') + product.image_url)}
                          onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.1)'}
                          onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
                        >
                          <img src={import.meta.env.VITE_API_URL.replace('/api', '') + product.image_url} alt="Ürün" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        </div>
                      ) : (
                        <div style={{ width: '40px', height: '40px', borderRadius: '4px', background: 'var(--bg-input)', border: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
                          <HiOutlineCube />
                        </div>
                      )}
                    </td>
                    <td>
                      <span className="table-barcode">{product.barcode}</span>
                    </td>
                    <td style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                      {product.part_number || '-'}
                    </td>
                    <td style={{ fontWeight: 600 }}>{product.name}</td>
                    <td>
                      <span className="table-category">{product.category}</span>
                    </td>
                    <td>{product.brand || '-'}</td>
                    <td style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                      {product.compatible_model || '-'}
                    </td>
                    <td>
                      <span className={`table-stock ${product.quantity <= product.min_stock ? 'low' : 'ok'}`}>
                        {product.quantity}
                      </span>
                    </td>
                    <td className="table-price">{formatPrice(product.purchase_price)}</td>
                    <td className="table-price">{formatPrice(product.sale_price)}</td>
                    <td style={{ fontSize: '0.82rem' }}>{product.location || '-'}</td>
                    <td>
                      <div className="table-actions">
                        <button
                          className="btn-icon"
                          onClick={() => setEditingProduct(product)}
                          title="Düzenle"
                        >
                          <HiOutlinePencil />
                        </button>
                        <button
                          className="btn-icon danger"
                          onClick={() => handleDelete(product.id, product.name)}
                          title="Sil"
                        >
                          <HiOutlineTrash />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-state-icon"><HiOutlineCube /></div>
            <div className="empty-state-title">Ürün bulunamadı</div>
            <div className="empty-state-text">
              Yeni ürün eklemek için yukarıdaki butona tıklayın
            </div>
          </div>
        )}

        {!loading && products.length > 0 && (
          <Pagination 
            currentPage={currentPage} 
            totalPages={totalPages} 
            onPageChange={setCurrentPage} 
          />
        )}
      </div>

      {/* Yeni Ürün Formu */}
      {showForm && (
        <ProductForm
          onSubmit={handleCreate}
          onClose={() => setShowForm(false)}
        />
      )}

      {/* Ürün Düzenleme Formu */}
      {editingProduct && (
        <ProductForm
          product={editingProduct}
          onSubmit={handleUpdate}
          onClose={() => setEditingProduct(null)}
        />
      )}

      {/* Resim Büyütme Modalı */}
      {selectedImage && (
        <div 
          className="modal-overlay" 
          onClick={() => setSelectedImage(null)}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}
        >
          <div 
            style={{ position: 'relative', maxWidth: '90%', maxHeight: '90%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}
            onClick={(e) => e.stopPropagation()}
          >
            <button 
              className="modal-close" 
              onClick={() => setSelectedImage(null)}
              style={{ position: 'absolute', top: '-40px', right: '-40px', background: 'var(--bg-card)', color: 'var(--text-white)', border: 'none', borderRadius: '50%', width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontSize: '1.5rem', boxShadow: 'var(--shadow-lg)' }}
            >
              <HiOutlineX />
            </button>
            <img 
              src={selectedImage} 
              alt="Büyütülmüş Ürün" 
              style={{ maxWidth: '100%', maxHeight: '90vh', objectFit: 'contain', borderRadius: '12px', boxShadow: '0 10px 40px rgba(0,0,0,0.6)', border: '1px solid var(--border-color)' }} 
            />
          </div>
        </div>
      )}
    </div>
  );
}
