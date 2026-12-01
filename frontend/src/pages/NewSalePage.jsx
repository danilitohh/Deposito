import { useState } from 'react';
import { NavLink, useOutletContext } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Plus, Save, ShoppingCart, Trash2 } from 'lucide-react';

const today = new Date().toISOString().slice(0, 10);

export default function NewSalePage() {
  const { canWork, online, serverAvailable } = useOutletContext();
  const [items, setItems] = useState([]);
  const [saleDate, setSaleDate] = useState(today);
  const [paymentType, setPaymentType] = useState('CONTADO');

  function addItem() {
    setItems((current) => [
      ...current,
      { id: crypto.randomUUID(), product: '', quantity: 1, unitPrice: '' },
    ]);
  }

  function removeItem(id) {
    setItems((current) => current.filter((item) => item.id !== id));
  }

  return (
    <div className="page-stack">
      <section className="page-heading">
        <div>
          <NavLink className="back-link" to="/ventas">
            <ArrowLeft size={16} aria-hidden="true" />
            Volver a ventas
          </NavLink>
          <span className="eyebrow">Nueva operación</span>
          <h2>Registrar venta</h2>
          <p>Todos los campos principales estarán en una sola pantalla.</p>
        </div>
        <button className="button button-primary" type="button" disabled>
          <Save size={18} aria-hidden="true" />
          Guardar venta
        </button>
      </section>

      {!canWork && (
        <div className="connection-note" role="status">
          <ShoppingCart size={18} aria-hidden="true" />
          {!online
            ? 'Conecta el sistema a internet antes de guardar una venta.'
            : !serverAvailable
              ? 'El servidor no está disponible todavía. Intenta recargar en unos segundos.'
              : 'El sistema está verificando la conexión.'}
        </div>
      )}

      <section className="form-layout">
        <form className="panel form-panel" onSubmit={(event) => event.preventDefault()}>
          <div className="form-section">
            <div className="form-section-heading">
              <span className="step-number">1</span>
              <div>
                <h3>Datos de la venta</h3>
                <p>La fecha puede cambiarse cuando registres una operación atrasada.</p>
              </div>
            </div>

            <div className="form-grid">
              <label className="field">
                <span>Cliente</span>
                <input required placeholder="Escribe el nombre del cliente" />
              </label>
              <label className="field">
                <span>Fecha de la venta</span>
                <span className="input-with-icon">
                  <CalendarDays size={17} aria-hidden="true" />
                  <input
                    type="date"
                    value={saleDate}
                    onChange={(event) => setSaleDate(event.target.value)}
                  />
                </span>
              </label>
              <label className="field">
                <span>Forma de pago</span>
                <select
                  value={paymentType}
                  onChange={(event) => setPaymentType(event.target.value)}
                >
                  <option value="CONTADO">Contado</option>
                  <option value="PARCIAL">Pago parcial</option>
                  <option value="FIADO">Fiado</option>
                </select>
              </label>
            </div>
          </div>

          <div className="form-section">
            <div className="form-section-heading">
              <span className="step-number">2</span>
              <div>
                <h3>Productos</h3>
                <p>Agrega cantidades enteras o decimales según la unidad del producto.</p>
              </div>
            </div>

            {items.length === 0 ? (
              <div className="inline-empty">
                <ShoppingCart size={20} aria-hidden="true" />
                <span>Aún no has agregado productos.</span>
              </div>
            ) : (
              <div className="line-items">
                {items.map((item, index) => (
                  <div className="line-item" key={item.id}>
                    <label className="field">
                      <span>Producto {index + 1}</span>
                      <input placeholder="Nombre del producto" />
                    </label>
                    <label className="field">
                      <span>Cantidad</span>
                      <input type="number" min="0" step="0.001" defaultValue={item.quantity} />
                    </label>
                    <label className="field">
                      <span>Precio unitario</span>
                      <input type="number" min="0" step="1" placeholder="0" />
                    </label>
                    <button
                      className="icon-button danger-button"
                      type="button"
                      aria-label={'Eliminar producto ' + (index + 1)}
                      onClick={() => removeItem(item.id)}
                    >
                      <Trash2 size={18} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <button className="button button-secondary" type="button" onClick={addItem}>
              <Plus size={18} aria-hidden="true" />
              Agregar producto
            </button>
          </div>

          <div className="form-section">
            <label className="field">
              <span>Observaciones (opcional)</span>
              <textarea rows="3" placeholder="Añade una nota si hace falta" />
            </label>
          </div>
        </form>

        <aside className="panel sale-summary">
          <span className="eyebrow">Resumen</span>
          <h3>Venta nueva</h3>
          <div className="summary-row">
            <span>Productos</span>
            <strong>{items.length}</strong>
          </div>
          <div className="summary-total">
            <span>Total</span>
            <strong>$ 0</strong>
          </div>
          <p>El total se calculará automáticamente al seleccionar productos y precios.</p>
        </aside>
      </section>
    </div>
  );
}
