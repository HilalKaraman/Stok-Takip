import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { api } from '../lib/api';
import { useAction, useLoad } from '../lib/hooks';
import { formatMoney, formValues } from '../lib/format';
import { Empty, Field, Loading, Modal, PageHeader } from '../components/ui';

function NewSupplierDialog({ onClose, onSaved }) {
  const [isBusy, run] = useAction();
  const submit = async (event) => {
    event.preventDefault();
    const values = formValues(event.currentTarget);
    let saved;
    const request = async () => { saved = await api.post('/suppliers', values); };
    if (await run(request, 'Tedarikçi eklendi')) onSaved(saved);
  };
  return (
    <Modal title="Yeni tedarikçi" onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="Firma adı"><input name="name" required autoFocus /></Field>
        <Field label="Telefon" hint="WhatsApp siparişi için"><input name="phone" type="tel" /></Field>
        <button className="btn primary block large" disabled={isBusy}>Kaydet</button>
      </form>
    </Modal>
  );
}

export default function SuppliersPage() {
  const { data, error } = useLoad('/suppliers');
  const [isCreating, setCreating] = useState(false);
  const navigate = useNavigate();
  return (
    <>
      <PageHeader title="Tedarikçiler" subtitle="Alışlar ve borçlar">
        <button className="btn primary" onClick={() => setCreating(true)}><Plus /> Yeni tedarikçi</button>
      </PageHeader>
      {!data && <Loading error={error} />}
      {data?.length === 0 && <Empty title="Henüz tedarikçi yok" />}
      <ul className="list">
        {data?.map((supplier) => (
          <li key={supplier.id}>
            <Link to={`/suppliers/${supplier.id}`} className="row">
              <div className="grow"><strong>{supplier.name}</strong><small>{supplier.phone}</small></div>
              {supplier.balance > 0 && <span className="badge danger">Borcumuz {formatMoney(supplier.balance)}</span>}
            </Link>
          </li>
        ))}
      </ul>
      {isCreating && (
        <NewSupplierDialog onClose={() => setCreating(false)} onSaved={({ id }) => navigate(`/suppliers/${id}`)} />
      )}
    </>
  );
}
