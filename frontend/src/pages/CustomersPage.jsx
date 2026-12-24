import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useDebounced, useLoad } from '../lib/hooks';
import { formatMoney } from '../lib/format';
import { Empty, Loading, Modal, PageHeader } from '../components/ui';
import CustomerForm from '../components/CustomerForm';

export default function CustomersPage() {
  const [search, setSearch] = useState('');
  const [isCreating, setCreating] = useState(false);
  const { data, error } = useLoad('/customers', { search: useDebounced(search) });
  const navigate = useNavigate();

  return (
    <>
      <PageHeader title="Müşteriler" subtitle="Cari hesaplar ve traktörler">
        <button className="btn primary" onClick={() => setCreating(true)}><Plus /> Yeni müşteri</button>
      </PageHeader>
      <input type="search" className="list-search" value={search} aria-label="Müşteri ara"
        placeholder="Ad, telefon, plaka veya şasi no" onChange={(event) => setSearch(event.target.value)} />
      {!data && <Loading error={error} />}
      {data?.length === 0 && <Empty title="Müşteri bulunamadı" />}
      <ul className="list">
        {data?.map((customer) => (
          <li key={customer.id}>
            <Link to={`/customers/${customer.id}`} className="row">
              <span className="avatar">{customer.name.slice(0, 1).toLocaleUpperCase('tr')}</span>
              <div className="grow"><strong>{customer.name}</strong><small>{customer.phone}</small></div>
              {customer.balance > 0 && <span className="badge danger">Borç {formatMoney(customer.balance)}</span>}
            </Link>
          </li>
        ))}
      </ul>
      {isCreating && (
        <Modal title="Yeni müşteri" onClose={() => setCreating(false)}>
          <CustomerForm onSaved={({ id }) => navigate(`/customers/${id}`)} />
        </Modal>
      )}
    </>
  );
}
