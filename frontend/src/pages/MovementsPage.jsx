import { useState } from 'react';
import { useLoad } from '../lib/hooks';
import { useSession } from '../lib/session';
import { Loading, PageHeader, Pagination } from '../components/ui';
import MovementList from '../components/MovementList';

export default function MovementsPage() {
  const { branches } = useSession();
  const [filter, setFilter] = useState({ branchId: '', page: 1 });
  const { data, error } = useLoad('/movements', filter);

  return (
    <>
      <PageHeader title="Stok hareketleri" subtitle="Kim, ne zaman, ne yaptı">
        <select aria-label="Şube" value={filter.branchId}
          onChange={(event) => setFilter({ branchId: event.target.value, page: 1 })}>
          <option value="">Tüm şubeler</option>
          {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
        </select>
      </PageHeader>
      {data ? (
        <>
          <MovementList movements={data.items} />
          <Pagination page={filter.page} totalPages={data.totalPages}
            onChange={(page) => setFilter({ ...filter, page })} />
        </>
      ) : <Loading error={error} />}
    </>
  );
}
