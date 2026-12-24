import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useLoad } from '../lib/hooks';
import { STATUS } from '../lib/labels';
import { Loading, PageHeader, Pagination, Segmented } from '../components/ui';
import DocumentList from '../components/DocumentList';

const PAGES = {
  servis: { title: 'Servis', subtitle: 'İş emirleri ve teklifler', action: ['/service/new', 'Yeni iş emri'] },
  satis: { title: 'Satış geçmişi', subtitle: 'Satışlar ve teklifler', action: ['/sale', 'Yeni satış'] },
};
const STATUS_FILTERS = {
  '': 'Tümü', ...Object.fromEntries(Object.entries(STATUS).map(([key, { label }]) => [key, label])),
};

export default function DocumentsPage({ kind }) {
  const [filter, setFilter] = useState({ status: '', page: 1 });
  const { data, error } = useLoad('/documents', { kind, ...filter });
  const { title, subtitle, action: [to, label] } = PAGES[kind];

  return (
    <>
      <PageHeader title={title} subtitle={subtitle}>
        <Link className="btn primary" to={to}><Plus /> {label}</Link>
      </PageHeader>
      <Segmented label="Durum" options={STATUS_FILTERS} value={filter.status}
        onChange={(status) => setFilter({ status, page: 1 })} />
      {data ? (
        <>
          <DocumentList documents={data.items} />
          <Pagination page={filter.page} totalPages={data.totalPages}
            onChange={(page) => setFilter({ ...filter, page })} />
        </>
      ) : <Loading error={error} />}
    </>
  );
}
