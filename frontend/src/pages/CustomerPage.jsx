import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Banknote, Pencil, Phone, Plus, Tractor, Wrench } from 'lucide-react';
import { api } from '../lib/api';
import { useAction, useLoad } from '../lib/hooks';
import { useSession } from '../lib/session';
import { formatDate, formatMoney, formValues } from '../lib/format';
import { PAYMENT_LABELS } from '../lib/labels';
import { Field, Loading, Modal, PageHeader, Tile, Pagination } from '../components/ui';
import CustomerForm from '../components/CustomerForm';
import DocumentList from '../components/DocumentList';

function SubmitForm({ url, extra, message, onSaved, children }) {
  const [isBusy, run] = useAction();
  const submit = async (event) => {
    event.preventDefault();
    const values = { ...formValues(event.currentTarget), ...extra };
    if (await run(() => api.post(url, values), message)) onSaved();
  };
  return (
    <form onSubmit={submit}>
      {children}
      <button className="btn primary block large" disabled={isBusy}>Kaydet</button>
    </form>
  );
}

function PaymentDialog({ customer, onClose, onSaved }) {
  const { branchId } = useSession();
  return (
    <Modal title="Tahsilat al" onClose={onClose}>
      <SubmitForm url={`/customers/${customer.id}/payments`} extra={{ branchId }} message="Tahsilat kaydedildi" onSaved={onSaved}>
        <Field label="Tutar (₺)">
          <input className="big" name="amount" type="number" min="0.01" step="0.01" required autoFocus
            defaultValue={customer.balance > 0 ? customer.balance : ''} />
        </Field>
        <Field label="Ödeme yöntemi">
          <select name="method">
            {['nakit', 'kart', 'havale'].map((m) => <option key={m} value={m}>{PAYMENT_LABELS[m]}</option>)}
          </select>
        </Field>
        <Field label="Not"><input name="note" /></Field>
      </SubmitForm>
    </Modal>
  );
}

function VehicleDialog({ customer, onClose, onSaved }) {
  return (
    <Modal title="Traktör ekle" onClose={onClose}>
      <SubmitForm url={`/customers/${customer.id}/vehicles`} message="Traktör eklendi" onSaved={onSaved}>
        <Field label="Marka / model"><input name="model" required autoFocus /></Field>
        <Field label="Plaka"><input name="plate" /></Field>
        <Field label="Şasi / seri no"><input name="serialNo" /></Field>
      </SubmitForm>
    </Modal>
  );
}

function History({ customerId }) {
  const [page, setPage] = useState(1);
  const { data, error } = useLoad('/documents', { customerId, page });
  if (!data) return <Loading error={error} />;
  return (
    <>
      <DocumentList documents={data.items} />
      <Pagination page={page} totalPages={data.totalPages} onChange={setPage} />
    </>
  );
}

function Lists({ customer }) {
  return (
    <>
      <h2>Traktörler</h2>
      <ul className="list">
        {customer.vehicles.map((v) => (
          <li key={v.id} className="row">
            <Tractor />
            <div className="grow"><strong>{v.model}</strong><small>{[v.plate, v.serialNo].filter(Boolean).join(' · ')}</small></div>
          </li>
        ))}
      </ul>
      <h2>Satış ve servis geçmişi</h2>
      <History customerId={customer.id} />
      {customer.payments.length > 0 && <h2>Tahsilatlar</h2>}
      <ul className="list">
        {customer.payments.map((p) => (
          <li key={p.id} className="row">
            <div className="grow"><strong>{PAYMENT_LABELS[p.method]}</strong><small>{formatDate(p.createdAt)} {p.note}</small></div>
            <strong className="success">{formatMoney(p.amount)}</strong>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function CustomerPage() {
  const { id } = useParams();
  const { data: customer, error, reload } = useLoad(`/customers/${id}`);
  const [dialog, setDialog] = useState(null);
  if (!customer) return <Loading error={error} />;
  const close = () => setDialog(null);
  const saved = () => { close(); reload(); };
  const dialogProps = { customer, onClose: close, onSaved: saved };

  return (
    <>
      <PageHeader title={customer.name} subtitle={[customer.phone, customer.address].filter(Boolean).join(' · ')} back>
        {customer.phone && <a className="btn icon" href={`tel:${customer.phone}`} aria-label="Ara"><Phone /></a>}
        <button className="btn icon" onClick={() => setDialog('edit')} aria-label="Müşteriyi düzenle"><Pencil /></button>
      </PageHeader>
      <div className="tiles">
        <Tile label="Borç bakiyesi" value={formatMoney(customer.balance)} tone={customer.balance > 0 ? 'danger' : ''} />
      </div>
      <div className="action-bar">
        <button className="btn primary" onClick={() => setDialog('payment')}><Banknote /> Tahsilat al</button>
        <Link className="btn" to={`/service/new?customer=${customer.id}`}><Wrench /> İş emri aç</Link>
        <button className="btn" onClick={() => setDialog('vehicle')}><Plus /> Traktör ekle</button>
      </div>
      <Lists key={customer.payments.length} customer={customer} />
      {dialog === 'payment' && <PaymentDialog {...dialogProps} />}
      {dialog === 'vehicle' && <VehicleDialog {...dialogProps} />}
      {dialog === 'edit' && (
        <Modal title="Müşteriyi düzenle" onClose={close}><CustomerForm customer={customer} onSaved={saved} /></Modal>
      )}
    </>
  );
}
