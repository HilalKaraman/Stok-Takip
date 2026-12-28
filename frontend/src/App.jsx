import { useCallback, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { api, UNAUTHORIZED_EVENT } from './lib/api';
import { useStoredState } from './lib/hooks';
import { SessionContext } from './lib/session';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import HomePage from './pages/HomePage';
import SalePage from './pages/SalePage';
import ProductsPage from './pages/ProductsPage';
import ProductPage from './pages/ProductPage';
import ProductFormPage from './pages/ProductFormPage';
import DocumentsPage from './pages/DocumentsPage';
import DocumentPage from './pages/DocumentPage';
import CustomersPage from './pages/CustomersPage';
import CustomerPage from './pages/CustomerPage';
import ReportsPage from './pages/ReportsPage';
import ReceivingPage from './pages/ReceivingPage';
import ReorderPage from './pages/ReorderPage';
import MovementsPage from './pages/MovementsPage';
import LabelsPage from './pages/LabelsPage';
import SettingsPage from './pages/SettingsPage';
import MorePage from './pages/MorePage';
import SuppliersPage from './pages/SuppliersPage';
import SupplierPage from './pages/SupplierPage';
import ExpensesPage from './pages/ExpensesPage';
import CountPage from './pages/CountPage';

const ROUTES = {
  '/': <HomePage />,
  '/sale': <SalePage />,
  '/products': <ProductsPage />,
  '/products/new': <ProductFormPage />,
  '/products/:id': <ProductPage />,
  '/products/:id/edit': <ProductFormPage />,
  '/service': <DocumentsPage kind="servis" />,
  '/service/new': <DocumentPage />,
  '/documents/:id': <DocumentPage />,
  '/customers': <CustomersPage />,
  '/customers/:id': <CustomerPage />,
  '/receiving': <ReceivingPage />,
  '/count': <CountPage />,
  '/labels': <LabelsPage />,
  '/settings': <SettingsPage />,
  '/more': <MorePage />,
};

const ADMIN_ROUTES = {
  '/sales': <DocumentsPage kind="satis" />,
  '/reports': <ReportsPage />,
  '/reorder': <ReorderPage />,
  '/movements': <MovementsPage />,
  '/suppliers': <SuppliersPage />,
  '/suppliers/:id': <SupplierPage />,
  '/expenses': <ExpensesPage />,
};

// Personel kendi şubesinde çalışır; yönetici çalıştığı şubeyi üstten seçer.
function useSessionState() {
  const [user, setUser] = useState(undefined);
  const [branches, setBranches] = useState([]);
  const [chosenBranchId, setBranchId] = useStoredState('stok.branch', null);

  const reloadBranches = useCallback(() => api.get('/branches').then(setBranches), []);
  const refresh = useCallback(async () => {
    try {
      const current = await api.get('/auth/me');
      await reloadBranches();
      setUser(current);
    } catch {
      setUser(null);
    }
  }, [reloadBranches]);

  useEffect(() => {
    refresh();
    const signOut = () => setUser(null);
    window.addEventListener(UNAUTHORIZED_EVENT, signOut);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, signOut);
  }, [refresh]);

  const isAdmin = user?.role === 'admin';
  const adminBranch = branches.some((b) => b.id === chosenBranchId) ? chosenBranchId : branches[0]?.id;
  const branchId = isAdmin ? adminBranch : user?.branchId;
  return { user, isAdmin, branches, branchId, setBranchId, refresh, reloadBranches };
}

export default function App() {
  const session = useSessionState();
  if (session.user === undefined) return null;
  if (!session.user) return <LoginPage onLogin={session.refresh} />;

  return (
    <SessionContext.Provider value={session}>
      <Layout>
        <Routes>
          {Object.entries({ ...ROUTES, ...(session.isAdmin && ADMIN_ROUTES) }).map(([path, element]) => <Route key={path} path={path} element={element} />)}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </SessionContext.Provider>
  );
}
