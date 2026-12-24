import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { useLoad } from '../lib/hooks';
import { Field, Modal } from './ui';
import CustomerForm from './CustomerForm';

export default function CustomerPicker({ value, onChange }) {
  const [isCreating, setCreating] = useState(false);
  const { data: customers, reload } = useLoad('/customers');

  const created = ({ id }) => {
    setCreating(false);
    reload();
    onChange(id);
  };

  return (
    <div className="with-button">
      <Field label="Müşteri">
        <select name="customer" value={value ?? ''}
          onChange={(event) => onChange(Number(event.target.value) || null)}>
          <option value="">Perakende müşteri</option>
          {customers?.map((c) => <option key={c.id} value={c.id}>{c.name}{c.phone && ` · ${c.phone}`}</option>)}
        </select>
      </Field>
      <button type="button" className="btn icon" onClick={() => setCreating(true)} aria-label="Yeni müşteri">
        <UserPlus />
      </button>
      {isCreating && (
        <Modal title="Yeni müşteri" onClose={() => setCreating(false)}>
          <CustomerForm onSaved={created} />
        </Modal>
      )}
    </div>
  );
}
