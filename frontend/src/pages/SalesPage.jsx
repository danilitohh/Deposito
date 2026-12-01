import { NavLink, useNavigate, useOutletContext } from 'react-router-dom';
import { ClipboardList, Plus, Search, ShoppingCart } from 'lucide-react';
import { EmptyState } from '../components/Layout';

export default function SalesPage() {
  const { canWork } = useOutletContext();
  const navigate = useNavigate();

  return (
    <div className="page-stack">
      <section className="page-heading">
        <div>
          <span className="eyebrow">Operación diaria</span>
          <h2>Ventas</h2>
          <p>Consulta ventas, pagos, cuotas y comprobantes internos.</p>
        </div>
        <NavLink
          className={'button button-primary' + (!canWork ? ' is-disabled' : '')}
          to={canWork ? '/ventas/nueva' : '/ventas'}
          aria-disabled={!canWork}
        >
          <Plus size={18} aria-hidden="true" />
          Registrar venta
        </NavLink>
      </section>

      <section className="toolbar panel">
        <label className="search-field">
          <Search size={18} aria-hidden="true" />
          <span className="sr-only">Buscar ventas</span>
          <input type="search" placeholder="Buscar por cliente o comprobante" />
        </label>
        <button className="button button-ghost" type="button" disabled>
          Este mes
        </button>
      </section>

      <section className="panel content-panel">
        <EmptyState
          icon={ShoppingCart}
          title="Todavía no hay ventas"
          description="Las ventas registradas aparecerán aquí con su cliente, total, pagos y saldo."
          actionLabel={canWork ? 'Registrar la primera venta' : undefined}
          onAction={() => navigate('/ventas/nueva')}
        />
      </section>
    </div>
  );
}
