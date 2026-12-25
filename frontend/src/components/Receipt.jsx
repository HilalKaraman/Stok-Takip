// Kapanmış belgenin yazdırılabilir görünümü ve iade işlemi.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Ban, Printer, Undo2 } from 'lucide-react';
import { api } from '../lib/api';
import { useAction } from '../lib/hooks';
import { useSession } from '../lib/session';
import { formValues } from '../lib/format';
import { KIND_LABELS } from '../lib/labels';
import { blockEnter, Field, Modal, PageHeader, StatusBadge } from './ui';
import JobPhotos from './JobPhotos';
import Paper from './Paper';

const returnable = (line) => line.quantity - line.returnedQuantity;

function ReturnDialog({ document, onClose, onDone }) {
  const [isBusy, run] = useAction();
  const submit = async (event) => {
    event.preventDefault();
    const lines = Object.entries(formValues(event.currentTarget))
      .map(([lineId, quantity]) => ({ lineId: Number(lineId), quantity: Number(quantity) }))
      .filter((line) => line.quantity > 0);
    if (await run(() => api.post(`/documents/${document.id}/return`, { lines }), 'İade alındı')) onDone();
  };
  return (
    <Modal title="İade al" onClose={onClose}>
      <form onSubmit={submit} onKeyDown={blockEnter}>
        {document.lines.filter(returnable).map((line) => (
          <Field key={line.id} label={`${line.description} (en fazla ${returnable(line)})`}>
            <input name={line.id} type="number" min="0" max={returnable(line)} defaultValue="0" />
          </Field>
        ))}
        <button className="btn primary block large" disabled={isBusy}>İadeyi kaydet</button>
      </form>
    </Modal>
  );
}

// Yanlış girilen satışın iptali (yalnızca yönetici).
function CancelSaleButton({ document, onDone }) {
  const [isBusy, run] = useAction();
  const cancel = async () => {
    const question = 'Satış iptal edilsin mi? Parçalar stoğa döner, tutar ciro ve veresiyeden düşer.';
    if (!window.confirm(question)) return;
    if (await run(() => api.post(`/documents/${document.id}/cancel`), 'Satış iptal edildi')) onDone();
  };
  return <button className="btn danger" disabled={isBusy} onClick={cancel}><Ban /> Satışı iptal et</button>;
}

export default function Receipt({ document, canReturn, onChanged }) {
  const [isReturning, setReturning] = useState(false);
  const hasReturnable = document.status === 'tamamlandi' && document.lines.some(returnable);
  const { isAdmin } = useSession();
  return (
    <>
      <PageHeader title={`${KIND_LABELS[document.kind]} #${document.id}`} back>
        <StatusBadge status={document.status} />
        {canReturn && hasReturnable && <button className="btn" onClick={() => setReturning(true)}><Undo2 /> İade al</button>}
        {isAdmin && document.status === 'tamamlandi' && <CancelSaleButton document={document} onDone={onChanged} />}
        <button className="btn" onClick={() => window.print()}><Printer /> Yazdır / PDF</button>
        <Link className="btn primary" to="/sale">Yeni satış</Link>
      </PageHeader>
      <Paper document={document} />
      {document.kind === 'servis' && <JobPhotos document={document} canEdit={canReturn} onChanged={onChanged} />}
      {isReturning && (
        <ReturnDialog document={document} onClose={() => setReturning(false)}
          onDone={() => { setReturning(false); onChanged(); }} />
      )}
    </>
  );
}
