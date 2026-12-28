import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { useDebounced, useLoad } from '../lib/hooks';
import { Field, Modal } from './ui';
import CustomerForm from './CustomerForm';

// Sunucu listeyi sınırlı döndürür; seçili müşteri arama sonucunda olmasa da listede kalmalı.
function useCustomerOptions(search, selectedId) {
  const { data: matches, reload } = useLoad('/customers', { search: useDebounced(search) });
  const { data: selected } = useLoad(selectedId ? `/customers/${selectedId}` : null);
  const found = matches ?? [];
  const isMissing = selected?.id === selectedId && !found.some((c) => c.id === selectedId);
  return { options: isMissing ? [selected, ...found] : found, reload };
}

export default function CustomerPicker({ value, onChange }) {
  const [isCreating, setCreating] = useState(false);
  const [search, setSearch] = useState('');
  const { options, reload } = useCustomerOptions(search, value);

  const created = ({ id }) => {
    setCreating(false);
    reload();
    onChange(id);
  };

  return (
    <div>
      <Field label="Müşteri ara">
        <input type="search" value={search} placeholder="Ad, telefon veya plaka"
          onChange={(event) => setSearch(event.target.value)} />
      </Field>
      <div className="with-button">
        <Field label="Müşteri">
          <select name="customer" value={value ?? ''}
            onChange={(event) => onChange(Number(event.target.value) || null)}>
            <option value="">Perakende müşteri</option>
            {options.map((c) => <option key={c.id} value={c.id}>{c.name}{c.phone && ` · ${c.phone}`}</option>)}
          </select>
        </Field>
        <button type="button" className="btn icon" onClick={() => setCreating(true)} aria-label="Yeni müşteri">
          <UserPlus />
        </button>
      </div>
      {isCreating && (
        <Modal title="Yeni müşteri" onClose={() => setCreating(false)}>
          <CustomerForm onSaved={created} />
        </Modal>
      )}
    </div>
  );
}
