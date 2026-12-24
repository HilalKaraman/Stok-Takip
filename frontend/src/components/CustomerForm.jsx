import { api } from '../lib/api';
import { useAction } from '../lib/hooks';
import { formValues } from '../lib/format';
import { Field } from './ui';

export default function CustomerForm({ customer = {}, onSaved }) {
  const [isBusy, run] = useAction();
  const submit = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    const values = formValues(event.currentTarget);
    let saved;
    const save = async () => {
      saved = customer.id
        ? await api.put(`/customers/${customer.id}`, values)
        : await api.post('/customers', values);
    };
    if (await run(save, 'Müşteri kaydedildi')) onSaved(saved);
  };
  const input = (name, props) => <input name={name} defaultValue={customer[name] ?? ''} {...props} />;

  return (
    <form onSubmit={submit}>
      <Field label="Ad soyad / firma">{input('name', { required: true, autoFocus: true })}</Field>
      <Field label="Telefon">{input('phone', { type: 'tel' })}</Field>
      <Field label="Adres">{input('address')}</Field>
      <Field label="Not">{input('note')}</Field>
      <button className="btn primary block" disabled={isBusy}>Kaydet</button>
    </form>
  );
}
