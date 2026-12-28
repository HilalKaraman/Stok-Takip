import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Camera, Plus } from 'lucide-react';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { useAction, useLoad } from '../lib/hooks';
import { DEFAULT_VAT_RATE, VAT_RATES } from '../lib/labels';
import { blockEnter, Field, Loading, PageHeader, ProductImage } from '../components/ui';

const CATEGORIES = [
  'Genel', 'Motor', 'Şanzıman', 'Hidrolik', 'Elektrik', 'Aks', 'Direksiyon', 'Fren',
  'Yakıt', 'Soğutma', 'Egzoz', 'Şasi', 'Kabin', 'PTO', 'Dış Donanım',
];

function PhotoField({ product }) {
  const [preview, setPreview] = useState(null);
  const [isRemoved, setRemoved] = useState(false);
  const choose = (event) => {
    const [file] = event.target.files;
    setPreview(file ? URL.createObjectURL(file) : null);
    setRemoved(false);
  };
  return (
    <div className="photo-field wide">
      <ProductImage src={preview ?? (isRemoved ? null : product.imageUrl)} className="photo" />
      <label className="btn"><Camera /> Fotoğraf çek / seç
        <input name="image" type="file" accept="image/*" onChange={choose} hidden />
      </label>
      {product.imageUrl && !preview && (
        <label className="check">
          <input name="removeImage" type="checkbox" value="1" checked={isRemoved}
            onChange={(event) => setRemoved(event.target.checked)} />
          Fotoğrafı kaldır
        </label>
      )}
    </div>
  );
}

function SupplierField({ product }) {
  const { data: suppliers, reload } = useLoad('/suppliers');
  const [selected, setSelected] = useState(product.supplierId ?? '');
  const [, run] = useAction();
  const create = async () => {
    const name = window.prompt('Tedarikçi adı');
    if (!name) return;
    const phone = window.prompt('Telefon (WhatsApp siparişi için, isteğe bağlı)') ?? '';
    await run(async () => {
      const { id } = await api.post('/suppliers', { name, phone });
      setSelected(id);
      reload();
    }, 'Tedarikçi eklendi');
  };
  return (
    <div className="with-button">
      <Field label="Tedarikçi">
        <select name="supplierId" value={selected} onChange={(event) => setSelected(event.target.value)}>
          <option value="">Seçilmedi</option>
          {suppliers?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </Field>
      <button type="button" className="btn icon" onClick={create} aria-label="Yeni tedarikçi"><Plus /></button>
    </div>
  );
}

function ProductForm({ product, onSubmit, isBusy }) {
  const { isAdmin } = useSession();
  const input = (name, props) => <input name={name} defaultValue={product[name] ?? ''} {...props} />;
  const submit = (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (!form.get('image').size) form.delete('image');
    onSubmit(form);
  };

  return (
    <form className="form-grid" onSubmit={submit} onKeyDown={blockEnter}>
      <PhotoField product={product} />
      <Field label="Ürün adı *" wide>{input('name', { required: true })}</Field>
      <Field label="Barkod / QR kodu" hint="Boş bırakırsanız otomatik kod üretilir">{input('barcode')}</Field>
      <Field label="Parça numarası">{input('partNumber')}</Field>
      <Field label="Muadil / OEM kodlar" hint="Virgülle ayırın; aramada bulunur">
        <input name="altCodes" defaultValue={product.altCodes?.join(', ') ?? ''} />
      </Field>
      <Field label="Kategori">
        <select name="category" defaultValue={product.category ?? CATEGORIES[0]}>
          {[...new Set([...CATEGORIES, product.category ?? CATEGORIES[0]])].map((c) => <option key={c}>{c}</option>)}
        </select>
      </Field>
      <Field label="Marka">{input('brand')}</Field>
      <Field label="Uyumlu traktör modeli">{input('compatibleModel')}</Field>
      {isAdmin && (
        <>
          <SupplierField product={product} />
          <Field label="Alış fiyatı (₺)">{input('purchasePrice', { type: 'number', min: 0, step: '0.01' })}</Field>
        </>
      )}
      <Field label="Satış fiyatı (₺)">{input('salePrice', { type: 'number', min: 0, step: '0.01' })}</Field>
      <Field label="KDV oranı" hint="Fiyatlar KDV dahil girilir">
        <select name="vatRate" defaultValue={product.vatRate ?? DEFAULT_VAT_RATE}>
          {[...new Set([...VAT_RATES, product.vatRate ?? DEFAULT_VAT_RATE])].map((rate) => <option key={rate} value={rate}>%{rate}</option>)}
        </select>
      </Field>
      <Field label="Açıklama" wide>
        <textarea name="description" rows="3" defaultValue={product.description ?? ''} />
      </Field>
      <button className="btn primary block large wide" disabled={isBusy}>Kaydet</button>
    </form>
  );
}

function EditProduct({ id, ...formProps }) {
  const { data, error } = useLoad(`/products/${id}`);
  return data ? <ProductForm product={data} {...formProps} /> : <Loading error={error} />;
}

export default function ProductFormPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [isBusy, run] = useAction();

  const save = async (form) => {
    let saved;
    const request = async () => {
      saved = id ? await api.put(`/products/${id}`, form) : await api.post('/products', form);
    };
    if (await run(request, 'Ürün kaydedildi')) navigate(`/products/${saved.id}`, { replace: true });
  };

  return (
    <>
      <PageHeader title={id ? 'Ürünü düzenle' : 'Yeni ürün'} back />
      <section className="card">
        {id
          ? <EditProduct key={id} id={id} onSubmit={save} isBusy={isBusy} />
          : <ProductForm key={params.get('barcode')} product={{ barcode: params.get('barcode') }}
              onSubmit={save} isBusy={isBusy} />}
      </section>
    </>
  );
}
