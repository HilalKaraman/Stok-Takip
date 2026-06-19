import { useState, useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import Sidebar from './components/Layout/Sidebar';
import Header from './components/Layout/Header';
import DashboardPage from './pages/DashboardPage';
import ProductsPage from './pages/ProductsPage';
import StockInPage from './pages/StockInPage';
import StockOutPage from './pages/StockOutPage';
import BarcodeScanPage from './pages/BarcodeScanPage';
import MovementsPage from './pages/MovementsPage';
import { getStats } from './services/api';

export default function App() {
  const [lowStockCount, setLowStockCount] = useState(0);
  const [globalSearch, setGlobalSearch] = useState('');

  const fetchLowStockCount = async () => {
    try {
      const result = await getStats();
      if (result.success) {
        setLowStockCount(result.data.lowStockCount);
      }
    } catch (err) {
      console.error('İstatistik alınamadı:', err);
    }
  };

  useEffect(() => {
    fetchLowStockCount();
  }, []);

  return (
    <div className="app-layout">
      <Sidebar lowStockCount={lowStockCount} />
      <div className="main-wrapper">
        <Header onSearch={setGlobalSearch} />
        <main className="main-content">
          <Routes>
            <Route
              path="/"
              element={<DashboardPage onStockChange={fetchLowStockCount} />}
            />
            <Route
              path="/products"
              element={
                <ProductsPage
                  globalSearch={globalSearch}
                  onStockChange={fetchLowStockCount}
                />
              }
            />
            <Route
              path="/stock-in"
              element={<StockInPage onStockChange={fetchLowStockCount} />}
            />
            <Route
              path="/stock-out"
              element={<StockOutPage onStockChange={fetchLowStockCount} />}
            />
            <Route path="/barcode" element={<BarcodeScanPage />} />
            <Route path="/movements" element={<MovementsPage />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
