// Tutar + ödeme yöntemi soran pencere (tedarikçi ödemesi, gider).
import { api } from '../lib/api';
import { useAction } from '../lib/hooks';
import { useSession } from '../lib/session';
import { formValues } from '../lib/format';
import { PAYMENT_LABELS } from '../lib/labels';
import { Field, Modal } from './ui';

const METHODS = ['nakit', 'kart', 'havale'];

export default function MoneyDialog({ title, url, defaultAmount = '', onClose, onSaved, children }) {
  const { branchId } = useSession();
  const [isBusy, run] = useAction();
  const submit = async (event) => {
    event.preventDefault();
    const values = { ...formValues(event.currentTarget), branchId };
    if (await run(() => api.post(url, values), 'Kaydedildi')) onSaved();
  };
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit}>
        {children}
        <Field label="Tutar (₺)">
          <input className="big" name="amount" type="number" min="0.01" step="0.01" required defaultValue={defaultAmount} />
        </Field>
        <Field label="Ödeme yöntemi">
          <select name="method">{METHODS.map((m) => <option key={m} value={m}>{PAYMENT_LABELS[m]}</option>)}</select>
        </Field>
        <Field label="Not"><input name="note" /></Field>
        <button className="btn primary block large" disabled={isBusy}>Kaydet</button>
      </form>
    </Modal>
  );
}
