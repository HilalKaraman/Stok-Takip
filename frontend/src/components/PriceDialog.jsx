// Toplu fiyat değişikliği: önce önizlenir, sonra uygulanır.
import { useState } from 'react';
import { api } from '../lib/api';
import { useAction, useLoad } from '../lib/hooks';
import { formatMoney, formValues } from '../lib/format';
import { blockEnter, Field, Modal } from './ui';

const readChange = (form) => {
  const values = formValues(form);
  return { ...values, percent: Number(values.percent), round: values.round === 'on' };
};

function Preview({ result }) {
  return (
    <>
      <p className="muted">{result.count} ürün değişecek.</p>
      <table>
        <tbody>
          {result.sample.map((item) => (
            <tr key={item.name}><td>{item.name}</td><td>{formatMoney(item.oldPrice)}</td><td>→ {formatMoney(item.newPrice)}</td></tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

export default function PriceDialog({ onClose, onDone }) {
  const { data: categories } = useLoad('/products/categories');
  const { data: suppliers } = useLoad('/suppliers');
  const [preview, setPreview] = useState(null);
  const [isBusy, run] = useAction();

  const submit = async (event) => {
    event.preventDefault();
    const change = { ...readChange(event.currentTarget), apply: Boolean(preview) };
    let result;
    const request = async () => { result = await api.post('/products/prices', change); };
    if (!await run(request, preview && 'Fiyatlar güncellendi')) return;
    if (preview) onDone();
    else setPreview(result);
  };

  return (
    <Modal title="Toplu fiyat güncelleme" onClose={onClose}>
      {/* Herhangi bir alan değişince önizleme geçersiz olur. */}
      <form onSubmit={submit} onKeyDown={blockEnter} onChange={() => setPreview(null)}>
        <Field label="Kategori">
          <select name="category">
            <option value="">Tümü</option>
            {categories?.map((category) => <option key={category}>{category}</option>)}
          </select>
        </Field>
        <Field label="Marka" hint="Boş bırakılırsa tüm markalar"><input name="brand" /></Field>
        <Field label="Tedarikçi">
          <select name="supplierId">
            <option value="">Tümü</option>
            {suppliers?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <Field label="Hangi fiyat">
          <select name="field"><option value="sale">Satış fiyatı</option><option value="purchase">Alış fiyatı</option></select>
        </Field>
        <Field label="Değişim (%)" hint="İndirim için eksi değer yazın">
          <input name="percent" type="number" step="0.1" min="-90" max="500" required />
        </Field>
        <label className="check"><input name="round" type="checkbox" /> Tam liraya yuvarla</label>
        {preview && <Preview result={preview} />}
        <button className="btn primary block large" disabled={isBusy || preview?.count === 0}>
          {preview ? 'Onayla ve uygula' : 'Önizle'}
        </button>
      </form>
    </Modal>
  );
}
