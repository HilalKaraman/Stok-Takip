// Açık iş emri veya teklif düzenleme ekranı.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Printer, ScanLine } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../lib/api';
import { useAction, useLoad } from '../lib/hooks';
import { useScanTarget } from '../lib/scan';
import { useSession } from '../lib/session';
import { formatMoney } from '../lib/format';
import { KIND_LABELS, PAYMENT_LABELS, STATUS } from '../lib/labels';
import { addLabor, addProduct, lineTotal, newKey, toPayload } from '../lib/lines';
import { Empty, Field, PageHeader, StatusBadge } from './ui';
import LineEditor from './LineEditor';
import CustomerPicker from './CustomerPicker';
import JobPhotos from './JobPhotos';
import Paper from './Paper';

const OPEN_STATUSES = ['teklif', 'acik', 'beklemede'];

const initialForm = (document) => ({
  status: document.status,
  customerId: document.customerId ?? null,
  vehicleId: document.vehicleId ?? null,
  note: document.note ?? '',
  technician: document.technician ?? '',
  lines: document.lines.map((line) => ({ ...line, key: newKey() })),
});

// Belge kayıtlı veriyi gösterir; kaydedilmemiş değişiklik varsa yazdırılmaz.
const savedFields = (form) => JSON.stringify({ ...form, lines: toPayload(form.lines) });

function VehicleField({ customerId, value, onChange }) {
  const { data } = useLoad(customerId ? `/customers/${customerId}` : null);
  if (!customerId) return null;
  return (
    <Field label="Traktör" hint={data?.vehicles.length ? '' : 'Müşteri sayfasından traktör ekleyebilirsiniz'}>
      <select value={value ?? ''} onChange={(event) => onChange(Number(event.target.value) || null)}>
        <option value="">Seçilmedi</option>
        {data?.vehicles.map((v) => <option key={v.id} value={v.id}>{[v.model, v.plate].filter(Boolean).join(' · ')}</option>)}
      </select>
    </Field>
  );
}

function TechnicianField({ value, onChange }) {
  const { data } = useLoad('/documents/technicians');
  return (
    <Field label="Usta">
      <input list="technicians" value={value} placeholder="İşi yapan usta" onChange={(event) => onChange(event.target.value)} />
      <datalist id="technicians">{data?.map((name) => <option key={name} value={name} />)}</datalist>
    </Field>
  );
}

function useDocumentActions(document, form) {
  const { branchId } = useSession();
  const navigate = useNavigate();
  const [isBusy, run] = useAction();
  const body = {
    ...form, lines: toPayload(form.lines), kind: document.kind, branchId: document.branchId ?? branchId,
  };
  const persist = async () => (document.id
    ? api.put(`/documents/${document.id}`, body)
    : api.post('/documents', body));

  const perform = async (next, message) => {
    let id;
    const request = async () => {
      ({ id } = await persist());
      await next?.(id);
    };
    if (await run(request, message)) navigate(`/documents/${id}`, { replace: true });
  };

  return {
    isBusy,
    save: () => perform(null, 'Kaydedildi'),
    complete: (paymentMethod) =>
      perform((id) => api.post(`/documents/${id}/complete`, { paymentMethod }), 'Tamamlandı'),
    cancel: async () => {
      if (!window.confirm('Belge iptal edilecek. Emin misiniz?')) return;
      if (await run(() => api.post(`/documents/${document.id}/cancel`), 'İptal edildi')) navigate(-1);
    },
  };
}

function Summary({ form, document, actions }) {
  const isEmpty = !form.lines.length;
  return (
    <aside className="card summary">
      <div className="total"><span>Toplam</span><strong>{formatMoney(lineTotal(form.lines))}</strong></div>
      <button className="btn primary block large" disabled={actions.isBusy} onClick={actions.save}>Kaydet</button>
      <h3>Teslim et ve tahsil et</h3>
      <div className="pay-grid">
        {Object.entries(PAYMENT_LABELS).map(([method, label]) => (
          <button key={method} className="btn" disabled={actions.isBusy || isEmpty}
            onClick={() => actions.complete(method)}>{label}</button>
        ))}
      </div>
      {document.id && (
        <button className="btn ghost danger block" disabled={actions.isBusy} onClick={actions.cancel}>İptal et</button>
      )}
    </aside>
  );
}

export default function DocumentEditor({ document, onChanged }) {
  const [form, setForm] = useState(() => initialForm(document));
  const change = (next) => setForm((current) => ({ ...current, ...next }));
  const setLines = (lines) => change({ lines });
  const actions = useDocumentActions(document, form);
  const isDirty = document.id && savedFields(form) !== savedFields(initialForm(document));
  const title = document.id ? `${KIND_LABELS[document.kind]} #${document.id}` : 'Yeni iş emri';

  useScanTarget((product) => {
    setForm((current) => ({ ...current, lines: addProduct(current.lines, product) }));
    toast.success(`${product.name} eklendi`, { id: 'scan' });
  });

  return (
    <>
      {document.id && <div className="print-only"><Paper document={document} /></div>}
      <PageHeader title={title} subtitle={document.branchName} back>
        <StatusBadge status={form.status} />
        {document.id && (
          <button className="btn" disabled={isDirty} onClick={() => window.print()}>
            <Printer /> {isDirty ? 'Yazdırmak için kaydedin' : 'Yazdır / PDF'}
          </button>
        )}
      </PageHeader>
      <div className={document.id ? 'checkout screen-only' : 'checkout'}>
        <section>
          <div className="card form-grid">
            <CustomerPicker value={form.customerId} onChange={(customerId) => change({ customerId, vehicleId: null })} />
            <VehicleField customerId={form.customerId} value={form.vehicleId} onChange={(vehicleId) => change({ vehicleId })} />
            <Field label="Durum">
              <select value={form.status} onChange={(event) => change({ status: event.target.value })}>
                {OPEN_STATUSES.map((status) => <option key={status} value={status}>{STATUS[status].label}</option>)}
              </select>
            </Field>
            {document.kind === 'servis' && (
              <TechnicianField value={form.technician} onChange={(technician) => change({ technician })} />
            )}
            <Field label="Şikayet / yapılacak iş" wide>
              <textarea rows="2" value={form.note} onChange={(event) => change({ note: event.target.value })} />
            </Field>
          </div>
          {form.lines.length
            ? <LineEditor lines={form.lines} onChange={setLines} />
            : <Empty title="Henüz parça veya işçilik yok"><p><ScanLine /> Parçaları üstteki kutudan ekleyin.</p></Empty>}
          <button type="button" className="btn action-gap" onClick={() => setLines(addLabor(form.lines))}><Plus /> İşçilik ekle</button>
          {document.kind === 'servis' && (document.id
            ? <JobPhotos document={document} canEdit onChanged={onChanged} />
            : <p className="muted">Fotoğraf eklemek için önce iş emrini kaydedin.</p>)}
        </section>
        <Summary form={form} document={document} actions={actions} />
      </div>
    </>
  );
}
