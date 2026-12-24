import { Link } from 'react-router-dom';
import { NAV_GROUPS } from '../components/Layout';
import { PageHeader } from '../components/ui';

export default function MorePage() {
  return (
    <>
      <PageHeader title="Menü" />
      {NAV_GROUPS.map((group) => (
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
