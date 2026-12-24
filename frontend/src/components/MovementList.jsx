import { Link } from 'react-router-dom';
import { formatDate } from '../lib/format';
import { MOVEMENT_LABELS } from '../lib/labels';
import { Empty } from './ui';

function describeBranch({ type, change, branchName, counterpartBranchName }) {
  if (type !== 'transfer') return branchName;
  return `${branchName} ${change < 0 ? '→' : '←'} ${counterpartBranchName}`;
}

export default function MovementList({ movements, showProduct = true }) {
  if (!movements.length) return <Empty title="Henüz hareket yok" />;
  return (
    <ul className="list">
      {movements.map((movement) => (
        <li key={movement.id} className="row">
          <div className="grow">
            {showProduct && <Link to={`/products/${movement.productId}`}><strong>{movement.productName}</strong></Link>}
            <div>
              {MOVEMENT_LABELS[movement.type]} · {describeBranch(movement)}
              {movement.documentId && <> · <Link className="link" to={`/documents/${movement.documentId}`}>belge</Link></>}
            </div>
            <small>{formatDate(movement.createdAt)} · {movement.username}{movement.note && ` · ${movement.note}`}</small>
          </div>
          <strong className={movement.change < 0 ? 'danger' : 'success'}>
            {movement.change > 0 ? '+' : ''}{movement.change}
          </strong>
        </li>
      ))}
    </ul>
  );
}
