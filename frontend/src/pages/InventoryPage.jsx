import { NavLink, useOutletContext } from 'react-router-dom';
import { Boxes, Plus, Search } from 'lucide-react';
import { EmptyState } from '../components/Layout';

export default function InventoryPage() {
  const { canWork } = useOutletContext();

  return (
    <div className="page-stack">
      <section className="page-heading">
        <div>
          <span className="eyebrow">Productos y existencias</span>
          <h2>Inventario</h2>
          <p>Controla productos, unidades, costos, precios y mínimos de existencias.</p>
        </div>
        <button className="button button-primary" type="button" disabled={!canWork}>
          <Plus size={18} aria-hidden="true" />
          Agregar producto
        </button>
      </section>

      <section className="toolbar panel">
        <label className="search-field">
          <Search size={18} aria-hidden="true" />
          <span className="sr-only">Buscar productos</span>
          <input type="search" placeholder="Buscar producto" />
        </label>
        <button className="button button-ghost" type="button" disabled>
          Todos
        </button>
      </section>

      <section className="panel content-panel">
        <EmptyState
          icon={Boxes}
          title="Tu inventario está vacío"
          description="Agrega los productos que vendes para comenzar a controlar existencias."
        />
      </section>
    </div>
  );
}
