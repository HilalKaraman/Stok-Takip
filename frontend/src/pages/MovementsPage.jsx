import { useState, useEffect } from 'react';
import {
  HiOutlineArrowDown,
  HiOutlineArrowUp,
  HiOutlineClipboardList,
} from 'react-icons/hi';
import toast from 'react-hot-toast';
import { getMovements } from '../services/api';
import Pagination from '../components/Pagination';

export default function MovementsPage() {
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Filtre değiştiğinde sayfayı başa sar
  useEffect(() => {
    setCurrentPage(1);
  }, [typeFilter]);

  useEffect(() => {
    fetchMovements();
  }, [typeFilter, currentPage]);

  const fetchMovements = async () => {
    try {
      setLoading(true);
      const params = { page: currentPage, limit: 10 };
      if (typeFilter) params.type = typeFilter;
      const result = await getMovements(params);
      if (result.success) {
        setMovements(result.data);
        setTotalPages(result.totalPages || 1);
      }
    } catch (err) {
      toast.error('Hareketler yüklenemedi');
    } finally {
      setLoading(false);
    }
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

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Stok Hareketleri</h1>
          <p className="page-subtitle">Tüm giriş ve çıkış hareketlerinin geçmişi</p>
        </div>
        <div className="flex items-center gap-3">
          <select
            className="form-select"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            style={{ width: 'auto', minWidth: '160px' }}
            id="movement-type-filter"
          >
            <option value="">Tüm Hareketler</option>
            <option value="giris">Sadece Giriş</option>
            <option value="cikis">Sadece Çıkış</option>
          </select>
        </div>
      </div>

      <div className="card">
        {loading ? (
          <div className="loading-spinner">
            <div className="spinner" />
          </div>
        ) : movements.length > 0 ? (
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tip</th>
                  <th>Ürün</th>
                  <th>Barkod</th>
                  <th>Kategori</th>
                  <th>Miktar</th>
                  <th>Güncel Stok</th>
                  <th>Not</th>
                  <th>Tarih</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <div className={`movement-type ${m.type}`} style={{ width: '28px', height: '28px', fontSize: '0.8rem' }}>
                        {m.type === 'giris' ? <HiOutlineArrowDown /> : <HiOutlineArrowUp />}
                      </div>
                    </td>
                    <td style={{ fontWeight: 600 }}>{m.product?.name || '-'}</td>
                    <td>
                      <span className="table-barcode">{m.product?.barcode || '-'}</span>
                    </td>
                    <td>
                      <span className="table-category">{m.product?.category || '-'}</span>
                    </td>
                    <td>
                      <span className={`movement-qty ${m.type}`}>
                        {m.type === 'giris' ? '+' : '-'}{m.quantity}
                      </span>
                    </td>
                    <td>
                      <span className={`table-stock ${
                        m.product?.quantity <= 5 ? 'low' : 'ok'
                      }`}>
                        {m.product?.quantity ?? '-'}
                      </span>
                    </td>
                    <td style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {m.note || '-'}
                    </td>
                    <td style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      {formatDate(m.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-state-icon"><HiOutlineClipboardList /></div>
            <div className="empty-state-title">Henüz hareket yok</div>
            <div className="empty-state-text">
              Stok giriş veya çıkış yaptığınızda hareketler burada listelenecek
            </div>
          </div>
        )}

        {!loading && movements.length > 0 && (
          <Pagination 
            currentPage={currentPage} 
            totalPages={totalPages} 
            onPageChange={setCurrentPage} 
          />
        )}
      </div>
    </div>
  );
}
