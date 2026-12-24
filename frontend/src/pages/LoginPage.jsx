import logo from '../assets/logo.png';
import { api } from '../lib/api';
import { useAction } from '../lib/hooks';
import { formValues } from '../lib/format';
import { Field } from '../components/ui';

export default function LoginPage({ onLogin }) {
  const [isBusy, run] = useAction();
  const submit = async (event) => {
    event.preventDefault();
    const credentials = formValues(event.currentTarget);
    if (await run(() => api.post('/auth/login', credentials))) await onLogin();
  };

  return (
    <div className="login">
      <form className="card" onSubmit={submit}>
        <img src={logo} alt="Logo" />
        <h1>Parça ve servis takibi</h1>
        <Field label="Kullanıcı adı">
          <input name="username" autoComplete="username" autoCapitalize="none" required />
        </Field>
        <Field label="Şifre">
          <input name="password" type="password" autoComplete="current-password" required />
        </Field>
        <button className="btn primary block large" disabled={isBusy}>Giriş yap</button>
      </form>
    </div>
  );
}
