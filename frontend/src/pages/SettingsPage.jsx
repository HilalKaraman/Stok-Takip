import { KeyRound, LogOut, Moon, Sun } from 'lucide-react';
import { api } from '../lib/api';
import { useAction, useStoredState } from '../lib/hooks';
import { useSession } from '../lib/session';
import { formValues } from '../lib/format';
import { MIN_PASSWORD_LENGTH } from '../lib/labels';
import { Field, PageHeader, Segmented } from '../components/ui';
import AdminSettings from '../components/AdminSettings';
import { applyTheme, THEME_KEY } from '../lib/theme';

const THEMES = { auto: 'Cihaza göre', light: <><Sun /> Açık</>, dark: <><Moon /> Koyu</> };

function Appearance() {
  const [theme, setTheme] = useStoredState(THEME_KEY, 'auto');
  const choose = (next) => { setTheme(next); applyTheme(next); };
  return (
    <section className="card">
      <h2>Görünüm</h2>
      <Segmented label="Tema" options={THEMES} value={theme} onChange={choose} />
    </section>
  );
}

function PasswordForm() {
  const [isBusy, run] = useAction();
  const submit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (await run(() => api.put('/auth/password', formValues(form)), 'Şifre değiştirildi')) form.reset();
  };
  return (
    <form className="card" onSubmit={submit}>
      <h2>Şifre değiştir</h2>
      <Field label="Mevcut şifre">
        <input name="currentPassword" type="password" autoComplete="current-password" required />
      </Field>
      <Field label="Yeni şifre">
        <input name="newPassword" type="password" autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} required />
      </Field>
      <div className="form-actions">
        <button className="btn primary" disabled={isBusy}><KeyRound /> Şifreyi değiştir</button>
      </div>
    </form>
  );
}

export default function SettingsPage() {
  const { user, isAdmin, refresh } = useSession();
  const logout = () => api.post('/auth/logout').finally(refresh);
  return (
    <>
      <PageHeader title="Ayarlar" subtitle={user.username}>
        <button className="btn" onClick={logout}><LogOut /> Çıkış yap</button>
      </PageHeader>
      {isAdmin && <AdminSettings />}
      <Appearance />
      <PasswordForm />
    </>
  );
}
