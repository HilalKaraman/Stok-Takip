import { useParams, useSearchParams } from 'react-router-dom';
import { useLoad } from '../lib/hooks';
import { useSession } from '../lib/session';
import { Loading } from '../components/ui';
import DocumentEditor from '../components/DocumentEditor';
import Receipt from '../components/Receipt';

const CLOSED = ['tamamlandi', 'iptal'];

function ExistingDocument({ id }) {
  const { isAdmin, user } = useSession();
  const { data, error, reload } = useLoad(`/documents/${id}`);
  if (!data) return <Loading error={error} />;
  const canEdit = isAdmin || user.branchId === data.branchId;
  return CLOSED.includes(data.status) || !canEdit
    ? <Receipt document={data} canReturn={canEdit} onChanged={reload} />
    : <DocumentEditor key={data.id} document={data} onChanged={reload} />;
}

export default function DocumentPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  if (id) return <ExistingDocument key={id} id={id} />;
  const customerId = Number(params.get('customer')) || null;
  return <DocumentEditor document={{ kind: 'servis', status: 'acik', lines: [], customerId }} />;
}
