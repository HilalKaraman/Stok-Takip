import { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Download, Percent, Plus, QrCode, Upload } from 'lucide-react';
import { api, withQuery } from '../lib/api';
import { useAction, useLoad } from '../lib/hooks';
import { useSession } from '../lib/session';
import { formatMoney } from '../lib/format';
import PriceDialog from '../components/PriceDialog';
import { Empty, Loading, PageHeader, Pagination, ProductImage, StockBadges } from '../components/ui';

function ProductCard({ product }) {
  return (
    <li>
      <Link to={`/products/${product.id}`} className="product-card">
        <ProductImage src={product.imageUrl} alt={product.name} className="cover" />
        <div>
          <strong>{product.name}</strong>
          <small>{[product.brand, product.partNumber || product.barcode].filter(Boolean).join(' · ')}</small>
          <span className="price">{formatMoney(product.salePrice)}</span>
          <StockBadges stocks={product.stocks} />
        </div>
      </Link>
    </li>
  );
}

function ImportButton({ onImported }) {
  const [isBusy, run] = useAction();
  const inputRef = useRef(null);
  const upload = async (event) => {
    const form = new FormData();
    form.append('file', event.target.files[0]);
    event.target.value = '';
    let result;
    const request = async () => { result = await api.post('/products/import', form); };
    if (await run(request)) {
      window.alert(`Aktarım tamam: ${result.created} yeni, ${result.updated} güncellenen ürün.`);
      onImported();
    }
  };
  return (
    <>
      <button className="btn" disabled={isBusy} onClick={() => inputRef.current.click()}
        title="Önce 'Dışa aktar' ile örnek dosyayı indirip doldurun">
        <Upload /> Excel yükle
      </button>
      <input ref={inputRef} type="file" accept=".xlsx,.csv" hidden onChange={upload} />
    </>
  );
}

function Filters({ filters, onChange }) {
  const { data: categories } = useLoad('/products/categories');
  const { branches } = useSession();
  return (
    <div className="filters">
      <select aria-label="Şube" value={filters.branchId}
        onChange={(event) => onChange({ branchId: event.target.value })}>
        <option value="">Tüm şubeler</option>
        {branches.map((branch) => <option key={branch.id} value={branch.id}>Stokta: {branch.name}</option>)}
      </select>
      <select aria-label="Kategori" value={filters.category}
        onChange={(event) => onChange({ category: event.target.value })}>
        <option value="">Tüm kategoriler</option>
        {categories?.map((category) => <option key={category}>{category}</option>)}
      </select>
      <label className="check">
        <input type="checkbox" checked={Boolean(filters.low)}
          onChange={(event) => onChange({ low: event.target.checked ? '1' : '' })} />
        Yalnızca azalanlar
      </label>
    </div>
  );
}

function useFilters() {
  const [params, setParams] = useSearchParams();
  const filters = {
    q: params.get('q') ?? '', category: params.get('category') ?? '',
    branchId: params.get('branchId') ?? '',
    low: params.get('low') ?? '', page: Number(params.get('page')) || 1,
  };
  const change = (next) => setParams(withQuery('', { ...filters, page: 1, ...next }).slice(1));
  return [filters, change];
}

export default function ProductsPage() {
  const { isAdmin } = useSession();
  const [filters, change] = useFilters();
  const { q, ...rest } = filters;
  const { data, error, reload } = useLoad('/products', { search: q, ...rest });
  const [isPricing, setPricing] = useState(false);

  return (
    <>
      <PageHeader title={q ? `“${q}” sonuçları` : 'Ürünler'} subtitle={data && `${data.total} ürün`}>
        {isAdmin && <button className="btn" onClick={() => setPricing(true)}><Percent /> Toplu fiyat</button>}
        {isAdmin && <ImportButton onImported={reload} />}
        {isAdmin && <a className="btn" href="/api/products/export"><Download /> Dışa aktar</a>}
        {data?.items.length > 0 && (
          <Link className="btn" to={`/labels?ids=${data.items.map((p) => p.id).join(',')}`}><QrCode /> Etiket</Link>
        )}
        <Link to="/products/new" className="btn primary"><Plus /> Yeni ürün</Link>
      </PageHeader>
      <Filters filters={filters} onChange={change} />
      {isPricing && <PriceDialog onClose={() => setPricing(false)} onDone={() => { setPricing(false); reload(); }} />}
      {!data && <Loading error={error} />}
      {data?.items.length === 0 && (
        <Empty title="Ürün bulunamadı">
          {q && <Link to={withQuery('/products/new', { barcode: q })} className="btn">Bu kodla yeni ürün ekle</Link>}
        </Empty>
      )}
      {data && <ul className="grid">{data.items.map((product) => <ProductCard key={product.id} product={product} />)}</ul>}
      {data && <Pagination page={filters.page} totalPages={data.totalPages} onChange={(page) => change({ page })} />}
    </>
  );
}
