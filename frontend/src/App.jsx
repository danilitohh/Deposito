import { Routes, Route, Navigate } from 'react-router-dom';
import { AppShell } from './components/Layout';
import DashboardPage from './pages/DashboardPage';
import SalesPage from './pages/SalesPage';
import NewSalePage from './pages/NewSalePage';
import InventoryPage from './pages/InventoryPage';
import ContactsPage from './pages/ContactsPage';
import MorePage from './pages/MorePage';
import PurchasePage from './pages/PurchasePage';
import ExpensesPage from './pages/ExpensesPage';
import ReportsPage from './pages/ReportsPage';
import SettingsPage from './pages/SettingsPage';
import HelpPage from './pages/HelpPage';
import AccountsPage from './pages/AccountsPage';

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/ventas" element={<SalesPage />} />
        <Route path="/ventas/nueva" element={<NewSalePage />} />
        <Route path="/ventas/:saleId/editar" element={<NewSalePage />} />
        <Route path="/compras" element={<PurchasePage />} />
        <Route path="/inventario" element={<InventoryPage />} />
        <Route path="/contactos" element={<ContactsPage />} />
        <Route path="/gastos" element={<ExpensesPage />} />
        <Route path="/cartera" element={<AccountsPage />} />
        <Route path="/reportes" element={<ReportsPage />} />
        <Route path="/configuracion" element={<SettingsPage />} />
        <Route path="/ayuda" element={<HelpPage />} />
        <Route path="/mas" element={<MorePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
