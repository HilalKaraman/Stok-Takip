import { Link } from 'react-router-dom';
import { visibleGroups } from '../components/Layout';
import { useSession } from '../lib/session';
import { PageHeader } from '../components/ui';

export default function MorePage() {
  const { isAdmin } = useSession();
  return (
    <>
      <PageHeader title="Menü" />
      {visibleGroups(isAdmin).map((group) => (
        <section key={group.title}>
          <h2>{group.title}</h2>
          <div className="quick-actions">
            {group.links.map(({ to, label, Icon }) => <Link key={to} to={to}><Icon />{label}</Link>)}
          </div>
        </section>
      ))}
    </>
  );
}
