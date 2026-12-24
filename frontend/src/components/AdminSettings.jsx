import { Ban, Check, KeyRound, Plus, Save, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { api } from '../lib/api';
import { useAction, useLoad } from '../lib/hooks';
import { useSession } from '../lib/session';
import { formValues } from '../lib/format';
import { MIN_PASSWORD_LENGTH } from '../lib/labels';
import { Field, Loading, Modal } from './ui';

function CompanyForm() {
  const { data } = useLoad('/company');
  const [isBusy, run] = useAction();
  const submit = (event) => {
    event.preventDefault();
    const values = formValues(event.currentTarget);
    run(() => api.put('/company', { ...values, vatEnabled: values.vatEnabled === 'on' }), 'Firma ayarları kaydedildi');
  };
  if (!data) return null;
  return (
    <form onSubmit={submit}>
      <Field label="Firma adı"><input name="name" defaultValue={data.name ?? ''} maxLength={100} /></Field>
      <label className="check">
        <input name="vatEnabled" type="checkbox" defaultChecked={data.vatEnabled} /> KDV uygula (fiyatlar KDV dahil)
      </label>
      <div className="form-actions">
        <button className="btn primary" disabled={isBusy}><Save /> Firma ayarlarını kaydet</button>
      </div>
    </form>
  );
}

function BranchForm({ branch }) {
  const { reloadBranches } = useSession();
  const [isBusy, run] = useAction();
  const submit = async (event) => {
    event.preventDefault();
    const values = formValues(event.currentTarget);
    if (await run(() => api.put(`/branches/${branch.id}`, values), 'Şube bilgileri kaydedildi')) reloadBranches();
  };
  return (
    <form className="form-grid sub-card" onSubmit={submit}>
      <Field label="Şube adı"><input name="name" defaultValue={branch.name} required maxLength={60} /></Field>
      <Field label="Telefon"><input name="phone" type="tel" defaultValue={branch.phone ?? ''} /></Field>
      <Field label="Adres" wide><input name="address" defaultValue={branch.address ?? ''} /></Field>
      <div className="form-actions wide">
        <button className="btn primary" disabled={isBusy}><Save /> {branch.name} bilgilerini kaydet</button>
      </div>
    </form>
  );
}

function NewBranchForm() {
  const { reloadBranches } = useSession();
  const [isBusy, run] = useAction();
  const submit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!await run(() => api.post('/branches', formValues(form)), 'Şube eklendi')) return;
    form.reset();
    reloadBranches();
  };
  return (
    <form className="with-button" onSubmit={submit}>
      <input name="name" placeholder="Yeni şube adı" required maxLength={60} aria-label="Yeni şube adı" />
      <button className="btn" disabled={isBusy}><Plus /> Yeni şube ekle</button>
    </form>
  );
}

function PasswordDialog({ user, onClose, onSave }) {
  const submit = (event) => {
    event.preventDefault();
    onSave(formValues(event.currentTarget));
  };
  return (
    <Modal title={`${user.username} için yeni şifre`} onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="Yeni şifre">
          <input name="password" type="password" minLength={MIN_PASSWORD_LENGTH} autoComplete="new-password" required autoFocus />
        </Field>
        <button className="btn primary block">Kaydet</button>
      </form>
    </Modal>
  );
}

const ROLES = { staff: 'Personel', admin: 'Admin (tam yetki)' };

function RoleFields({ user = {} }) {
  const { branches } = useSession();
  return (
    <>
      <Field label="Yetki">
        <select name="role" defaultValue={user.role ?? 'staff'}>
          {Object.entries(ROLES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </Field>
      <Field label="Şube" hint="Admin tüm şubelerde çalışır">
        <select name="branchId" defaultValue={user.branchId ?? branches[0]?.id}>
          {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
        </select>
      </Field>
    </>
  );
}

function RoleDialog({ user, onClose, onSave }) {
  const submit = (event) => {
    event.preventDefault();
    const values = formValues(event.currentTarget);
    onSave({ ...values, branchId: Number(values.branchId) });
  };
  return (
    <Modal title={`${user.username} yetkisi`} onClose={onClose}>
      <form onSubmit={submit}>
        <RoleFields user={user} />
        <button className="btn primary block">Kaydet</button>
      </form>
    </Modal>
  );
}

function UserRow({ user, onSaved }) {
  const { user: me } = useSession();
  const [isBusy, run] = useAction();
  const [dialog, setDialog] = useState(null);
  const close = () => setDialog(null);
  const change = async (values, message) => {
    if (!await run(() => api.patch(`/users/${user.id}`, values), message)) return;
    close();
    onSaved();
  };
  return (
    <li className="row wrap">
      <div className="grow">
        <strong>{user.username}</strong>
        <small>{user.role === 'admin' ? 'Admin' : user.branchName}{!user.active && ' · pasif'}</small>
      </div>
      {user.id !== me.id && (
        <>
          <button className="btn" disabled={isBusy} onClick={() => setDialog('role')}><ShieldCheck /> Yetki</button>
          <button className="btn" disabled={isBusy} onClick={() => setDialog('password')}><KeyRound /> Şifre</button>
          <button className="btn" disabled={isBusy} onClick={() => change({ active: !user.active }, 'Kaydedildi')}>
            {user.active ? <Ban /> : <Check />} {user.active ? 'Pasifleştir' : 'Etkinleştir'}
          </button>
        </>
      )}
      {dialog === 'password' && (
        <PasswordDialog user={user} onClose={close} onSave={(values) => change(values, 'Şifre değiştirildi')} />
      )}
      {dialog === 'role' && (
        <RoleDialog user={user} onClose={close} onSave={(values) => change(values, 'Yetki güncellendi')} />
      )}
    </li>
  );
}

function NewUserForm({ onSaved }) {
  const [isBusy, run] = useAction();
  const submit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!await run(() => api.post('/users', formValues(form)), 'Kullanıcı eklendi')) return;
    form.reset();
    onSaved();
  };
  return (
    <form onSubmit={submit} className="form-grid">
      <h3 className="wide">Yeni kullanıcı</h3>
      <Field label="Kullanıcı adı"><input name="username" autoCapitalize="none" required /></Field>
      <Field label="Şifre">
        <input name="password" type="password" minLength={MIN_PASSWORD_LENGTH} autoComplete="new-password" required />
      </Field>
      <RoleFields />
      <div className="form-actions wide">
        <button className="btn primary" disabled={isBusy}><Plus /> Kullanıcı ekle</button>
      </div>
    </form>
  );
}

export default function AdminSettings() {
  const { branches } = useSession();
  const users = useLoad('/users');
  return (
    <>
      <section className="card">
        <h2>Firma</h2>
        <p className="muted">Firma adı, şube adresi ve telefonu müşteriye verilen belgede görünür.</p>
        <CompanyForm />
      </section>
      <section className="card">
        <h2>Şubeler</h2>
        {branches.map((branch) => <BranchForm key={branch.id} branch={branch} />)}
        <NewBranchForm />
      </section>
      <section className="card">
        <h2>Kullanıcılar</h2>
        {!users.data && <Loading error={users.error} />}
        <ul className="list">
          {users.data?.map((user) => <UserRow key={user.id} user={user} onSaved={users.reload} />)}
        </ul>
        <NewUserForm onSaved={users.reload} />
      </section>
    </>
  );
}
