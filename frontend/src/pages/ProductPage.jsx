import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, ClipboardCheck, MapPin, Pencil, QrCode,
  ShoppingCart, Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../lib/api';
import { useAction, useLoad, useStoredState } from '../lib/hooks';
import { useSession } from '../lib/session';
import { formatMoney } from '../lib/format';
import { addProduct } from '../lib/lines';
import { Loading, PageHeader, ProductImage, stockTone } from '../components/ui';
import MovementList from '../components/MovementList';
import StockDialog, { STOCK_ACTIONS } from '../components/StockDialog';

const ACTION_ICONS = {
  giris: ArrowDownToLine, cikis: ArrowUpFromLine, transfer: ArrowLeftRight, sayim: ClipboardCheck, raf: MapPin,
};

function StockPanel({ stocks }) {
  const { branchId } = useSession();
  return (
    <div className="stock-panel">
      {stocks.map((stock) => (
        <div key={stock.branchId} className={stock.branchId === branchId ? 'current' : ''}>
          <span>{stock.branchName}</span>
          <strong className={stockTone(stock)}>{stock.quantity}</strong>
          <small>{stock.location ? `Raf: ${stock.location}` : 'Raf belirtilmedi'}</small>
          {stock.reserved > 0 && <small className="danger">{stock.reserved} adet iş emrinde ayrılmış</small>}
        </div>
      ))}
    </div>
  );
}

function ActionBar({ product, onAction }) {
  const [, setCart] = useStoredState('stok.cart', []);
  const addToCart = () => {
    setCart((lines) => addProduct(lines, product));
    toast.success('Sepete eklendi');
  };
  return (
    <div className="action-bar">
      <button className="btn primary" onClick={addToCart}><ShoppingCart /> Sepete ekle</button>
      {Object.entries(STOCK_ACTIONS).map(([action, label]) => {
        const Icon = ACTION_ICONS[action];
        return <button key={action} className="btn" onClick={() => onAction(action)}><Icon /> {label}</button>;
      })}
    </div>
  );
}

function Details({ product }) {
  const details = {
    'Barkod / QR': product.barcode,
    'Parça no': product.partNumber,
    'Muadil kodlar': product.altCodes.join(', '),
    Kategori: product.category,
    Marka: product.brand,
    'Uyumlu model': product.compatibleModel,
    Tedarikçi: product.supplierName,
    'Alış fiyatı': product.purchasePrice !== undefined && formatMoney(product.purchasePrice),
    'Satış fiyatı': formatMoney(product.salePrice),
    KDV: `%${product.vatRate} (fiyata dahil)`,
    Açıklama: product.description,
  };
  return (
    <dl className="details">
      {Object.entries(details).map(([label, value]) => value && (
        <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
      ))}
    </dl>
  );
}

function ManageButtons({ product }) {
  const { isAdmin } = useSession();
  const navigate = useNavigate();
  const [isBusy, run] = useAction();
  const archive = async () => {
    if (!window.confirm(`"${product.name}" listeden kaldırılacak. Emin misiniz?`)) return;
    if (await run(() => api.delete(`/products/${product.id}`), 'Ürün kaldırıldı')) navigate('/products');
  };
  return (
    <>
      <Link to={`/labels?ids=${product.id}`} className="btn"><QrCode /> Etiket</Link>
      <Link to={`/products/${product.id}/edit`} className="btn"><Pencil /> Düzenle</Link>
      {isAdmin && (
        <button className="btn icon danger" onClick={archive} disabled={isBusy} aria-label="Ürünü kaldır"><Trash2 /></button>
      )}
    </>
  );
}

export default function ProductPage() {
  const { id } = useParams();
  const { data: product, error, reload } = useLoad(`/products/${id}`);
  const [action, setAction] = useState(null);
  if (!product) return <Loading error={error} />;

  const saved = () => { setAction(null); reload(); };
  return (
    <>
      <PageHeader title={product.name} subtitle={product.brand} back><ManageButtons product={product} /></PageHeader>
      <div className="product-hero">
        <ProductImage src={product.imageUrl} alt={product.name} className="photo" />
        <div>
          <span className="price big">{formatMoney(product.salePrice)}</span>
          <StockPanel stocks={product.stocks} />
          <ActionBar product={product} onAction={setAction} />
        </div>
      </div>
      <section className="card"><h2>Bilgiler</h2><Details product={product} /></section>
      {product.movements && (
        <>
          <h2>Son hareketler</h2>
          <MovementList movements={product.movements} showProduct={false} />
        </>
      )}
      {action && <StockDialog action={action} product={product} onClose={() => setAction(null)} onSaved={saved} />}
    </>
  );
}
