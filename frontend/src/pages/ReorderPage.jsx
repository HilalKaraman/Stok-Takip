import { Link } from 'react-router-dom';
import { Copy, MessageCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { useLoad } from '../lib/hooks';
import { useSession } from '../lib/session';
import { Empty, Loading, PageHeader } from '../components/ui';

const TURKEY_CODE = '90';

const orderText = (items) => items
  .map((item) => `- ${item.productName}${item.partNumber ? ` (${item.partNumber})` : ''}: ${item.suggested} adet`)
  .join('\n');

// 05xx... biçimindeki numarayı WhatsApp'ın istediği ülke kodlu biçime çevirir.
const whatsappUrl = (phone, items) => {
  const digits = phone.replace(/\D/g, '').replace(/^0/, TURKEY_CODE);
  return `https://wa.me/${digits}?text=${encodeURIComponent(`Sipariş:\n${orderText(items)}`)}`;
};

function SupplierGroup({ name, items }) {
  const copy = () => navigator.clipboard.writeText(orderText(items)).then(() => toast.success('Liste kopyalandı'));
  const { supplierPhone } = items[0];
  return (
    <section className="card">
      <div className="card-title">
        <h2>{name}</h2>
        <button className="btn" onClick={copy}><Copy /> Kopyala</button>
        {supplierPhone && (
          <a className="btn" href={whatsappUrl(supplierPhone, items)} target="_blank" rel="noreferrer">
            <MessageCircle /> WhatsApp
          </a>
        )}
      </div>
      <ul className="list">
        {items.map((item) => (
          <li key={item.productId}>
            <Link to={`/products/${item.productId}`} className="row">
              <div className="grow"><strong>{item.productName}</strong><small>Stok {item.quantity} · minimum {item.minStock}</small></div>
              <span className="badge info">Öneri {item.suggested}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function ReorderPage() {
  const { branchId, branches } = useSession();
  const { data, error } = useLoad(branchId ? '/reports/reorder' : null, { branchId });
  const groups = Object.groupBy(data ?? [], (item) => item.supplierName ?? 'Tedarikçi belirtilmemiş');
  return (
    <>
      <PageHeader title="Sipariş listesi"
        subtitle={`${branches.find((b) => b.id === branchId)?.name}: minimum stoğa düşen parçalar`} />
      {!data && <Loading error={error} />}
      {data?.length === 0 && <Empty title="Sipariş gerektiren parça yok" />}
      {Object.entries(groups).map(([name, items]) => <SupplierGroup key={name} name={name} items={items} />)}
    </>
  );
}
