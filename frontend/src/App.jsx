import { Routes, Route, Navigate } from 'react-router-dom';
import { AppShell } from './components/Layout';
import DashboardPage from './pages/DashboardPage';
import SalesPage from './pages/SalesPage';
import NewSalePage from './pages/NewSalePage';
import InventoryPage from './pages/InventoryPage';
import ContactsPage from './pages/ContactsPage';
import MorePage from './pages/MorePage';

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/ventas" element={<SalesPage />} />
        <Route path="/ventas/nueva" element={<NewSalePage />} />
        <Route path="/inventario" element={<InventoryPage />} />
        <Route path="/contactos" element={<ContactsPage />} />
        <Route path="/mas" element={<MorePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
