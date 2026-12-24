import { Link } from 'react-router-dom';
import { formatDate, formatMoney } from '../lib/format';
import { KIND_LABELS, PAYMENT_LABELS } from '../lib/labels';
import { Empty, StatusBadge } from './ui';

export default function DocumentList({ documents, emptyTitle = 'Kayıt yok' }) {
  if (!documents.length) return <Empty title={emptyTitle} />;
  return (
    <ul className="list">
      {documents.map((document) => (
        <li key={document.id}>
          <Link to={`/documents/${document.id}`} className="row">
            <div className="grow">
              <strong>{document.customerName ?? 'Perakende müşteri'}</strong>
              <small>
                {KIND_LABELS[document.kind]} #{document.id} · {document.branchName} · {formatDate(document.createdAt)}
                {document.vehicleName && ` · ${document.vehicleName}`}
                {document.technician && ` · ${document.technician}`}
              </small>
            </div>
            <div className="end">
              <strong>{formatMoney(document.total)}</strong>
              {document.status === 'tamamlandi'
                ? <small>{PAYMENT_LABELS[document.paymentMethod]}</small>
                : <StatusBadge status={document.status} />}
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
