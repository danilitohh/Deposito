import { useCallback, useEffect, useState } from 'react';
import {
  Boxes,
  CalendarDays,
  Edit3,
  Info,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { EmptyState } from '../components/Layout';
import Modal, { FormError, PageState, Toast } from '../components/Modal';
import {
  createProduct,
  deactivateProduct,
  listInventoryMovements,
  listProducts,
  listUnits,
  recordInventoryMovement,
  updateProduct,
} from '../lib/api';

const today = new Date().toISOString().slice(0, 10);
const emptyForm = { name: '', unit_id: '', cost: '', sale_price: '', minimum_stock: '0' };
const emptyMovement = {
  product_id: '',
  operation_date: today,
  movement_type: 'ADJUSTMENT',
  quantity_delta: '',
  reason: '',
};

const movementTypes = [
  { value: 'ADJUSTMENT', label: 'Ajuste por conteo' },
  { value: 'DAMAGE', label: 'Daño o pérdida' },
  { value: 'OWN_USE', label: 'Uso propio' },
  { value: 'RETURN', label: 'Devolución' },
  { value: 'OTHER', label: 'Otro' },
];

function cop(value) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(Number(value || 0));
}

function quantity(value, unit) {
  const decimals = unit?.decimal_places ?? 0;
  return new Intl.NumberFormat('es-CO', { maximumFractionDigits: decimals }).format(Number(value || 0));
}

function movementLabel(value) {
  return movementTypes.find((type) => type.value === value)?.label || value;
}

export default function InventoryPage() {
  const { canWork } = useOutletContext();
  const [activeTab, setActiveTab] = useState('products');
  const [products, setProducts] = useState([]);
  const [units, setUnits] = useState([]);
  const [movements, setMovements] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [formError, setFormError] = useState('');
  const [productModal, setProductModal] = useState(false);
  const [movementModal, setMovementModal] = useState(false);
  const [movementInfoOpen, setMovementInfoOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [movement, setMovement] = useState(emptyMovement);

  const loadData = useCallback(() => {
    let mounted = true;
    setLoading(true);
    setError('');

    Promise.all([
      listProducts({ search, page: 1, limit: 100 }),
      listUnits(),
      listInventoryMovements({ page: 1, limit: 100 }),
    ])
      .then(([productResult, unitResult, movementResult]) => {
        if (!mounted) return;
        setProducts(productResult.data || []);
        setUnits(unitResult.data || []);
        setMovements(movementResult.data || []);
      })
      .catch((loadError) => {
        if (mounted) setError(loadError.message);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [search]);

  useEffect(() => loadData(), [loadData]);

  function showToast(message) {
    setToast(message);
    window.setTimeout(() => setToast(''), 2600);
  }

  function openProduct(product = null) {
    setEditing(product);
    setForm(product ? {
      name: product.name,
      unit_id: product.unit_id,
      cost: product.cost,
      sale_price: product.sale_price,
      minimum_stock: product.minimum_stock,
    } : { ...emptyForm, unit_id: units[0]?.id || '' });
    setFormError('');
    setProductModal(true);
  }

  function openMovement(product = null) {
    setMovement({
      ...emptyMovement,
      product_id: product?.id || '',
    });
    setFormError('');
    setMovementModal(true);
  }

  async function saveProduct(event) {
    event.preventDefault();
    if (!form.name.trim() || !form.unit_id) {
      setFormError('Completa el nombre y la unidad.');
      return;
    }
    if (form.minimum_stock === '' || !Number.isInteger(Number(form.minimum_stock)) || Number(form.minimum_stock) < 0) {
      setFormError('El mínimo de existencias debe ser un número entero igual o mayor que cero.');
      return;
    }
    setFormError('');
    try {
      if (editing) await updateProduct(editing.id, form);
      else await createProduct(form);
      setProductModal(false);
      showToast(editing ? 'Producto actualizado.' : 'Producto agregado.');
      loadData();
    } catch (saveError) {
      setFormError(saveError.message);
    }
  }

  async function saveMovement(event) {
    event.preventDefault();
    if (!movement.product_id || !movement.operation_date) {
      setFormError('Selecciona el producto y la fecha del movimiento.');
      return;
    }
    if (!Number.isInteger(Number(movement.quantity_delta)) || Number(movement.quantity_delta) === 0) {
      setFormError('Escribe una cantidad entera diferente de cero. Usa negativo para retirar existencias.');
      return;
    }
    if (!movement.reason.trim()) {
      setFormError('Escribe el motivo del movimiento.');
      return;
    }

    setFormError('');
    try {
      await recordInventoryMovement(movement);
      setMovementModal(false);
      showToast('Movimiento registrado y existencias actualizadas.');
      loadData();
    } catch (saveError) {
      setFormError(saveError.message);
    }
  }

  async function deactivate(product) {
    if (!window.confirm(`¿Deseas archivar ${product.name}?`)) return;
    try {
      await deactivateProduct(product.id);
      showToast('Producto archivado.');
      loadData();
    } catch (actionError) {
      setError(actionError.message);
    }
  }

  return (
    <div className="page-stack">
      <section className="page-heading">
        <div>
          <span className="eyebrow">Productos y existencias</span>
          <h2>Inventario</h2>
          <p>Controla productos, unidades, costos, precios y cada movimiento de existencias.</p>
        </div>
        <div className="heading-actions">
          <button className="button button-ghost" type="button" onClick={() => setMovementInfoOpen(true)}>
            <Info size={17} aria-hidden="true" /> Cómo usarlo
          </button>
          <button className="button button-ghost" type="button" disabled={!canWork || products.length === 0} onClick={() => openMovement()}>
            <SlidersHorizontal size={18} aria-hidden="true" /> Registrar movimiento
          </button>
          <button className="button button-primary" type="button" disabled={!canWork || units.length === 0} onClick={() => openProduct()}>
            <Plus size={18} aria-hidden="true" /> Agregar producto
          </button>
        </div>
      </section>

      <section className="toolbar panel">
        <div className="tab-list" aria-label="Sección de inventario">
          <button className={'tab-button' + (activeTab === 'products' ? ' is-active' : '')} type="button" onClick={() => setActiveTab('products')}>
            <Boxes size={18} aria-hidden="true" /> Productos ({products.length})
          </button>
          <button className={'tab-button' + (activeTab === 'movements' ? ' is-active' : '')} type="button" onClick={() => setActiveTab('movements')}>
            <SlidersHorizontal size={18} aria-hidden="true" /> Movimientos ({movements.length})
          </button>
        </div>
        {activeTab === 'products' && (
          <>
            <label className="search-field">
              <Search size={18} aria-hidden="true" />
              <span className="sr-only">Buscar productos</span>
              <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar producto" />
            </label>
            <span className="toolbar-hint">{products.length} visibles</span>
          </>
        )}
      </section>

      <section className="panel content-panel">
        <PageState loading={loading} error={error} onRetry={loadData} />

        {!loading && !error && activeTab === 'products' && products.length === 0 && (
          <EmptyState
            icon={Boxes}
            title={search ? 'No encontramos productos' : 'Tu inventario está vacío'}
            description={search ? 'Prueba con otro nombre o limpia la búsqueda.' : 'Agrega los productos que vendes para comenzar a controlar existencias.'}
            actionLabel={!search && canWork && units.length ? 'Agregar producto' : undefined}
            onAction={() => openProduct()}
          />
        )}

        {!loading && !error && activeTab === 'products' && products.length > 0 && (
          <div className="data-list" aria-label="Productos">
            {products.map((product) => {
              const unit = product.units;
              const low = Number(product.current_stock) <= Number(product.minimum_stock);
              return (
                <article className="data-row product-row" key={product.id}>
                  <div className="data-row-main"><strong>{product.name}</strong><span>{unit?.name || 'Sin unidad'} · Precio {cop(product.sale_price)}</span></div>
                  <div className="stock-cell"><strong className={low ? 'stock-low' : ''}>{quantity(product.current_stock, unit)} {unit?.symbol || ''}</strong><span>{low ? 'Stock bajo' : 'En existencia'}</span></div>
                  <div className="data-row-actions">
                    <button className="icon-button" type="button" aria-label={`Registrar movimiento para ${product.name}`} disabled={!canWork} onClick={() => openMovement(product)}><SlidersHorizontal size={17} aria-hidden="true" /></button>
                    <button className="icon-button" type="button" aria-label={`Editar ${product.name}`} disabled={!canWork} onClick={() => openProduct(product)}><Edit3 size={17} aria-hidden="true" /></button>
                    <button className="icon-button danger-button" type="button" aria-label={`Archivar ${product.name}`} disabled={!canWork} onClick={() => deactivate(product)}><Trash2 size={17} aria-hidden="true" /></button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {!loading && !error && activeTab === 'movements' && movements.length === 0 && (
          <EmptyState
            icon={SlidersHorizontal}
            title="Todavía no hay movimientos"
            description={products.length ? 'Registra ajustes, daños, devoluciones o consumos para mantener el historial.' : 'Primero agrega un producto y luego registra su primer movimiento.'}
            actionLabel={canWork && products.length ? 'Registrar movimiento' : undefined}
            onAction={() => openMovement()}
          />
        )}

        {!loading && !error && activeTab === 'movements' && movements.length > 0 && (
          <div className="data-list" aria-label="Movimientos de inventario">
            {movements.map((item) => {
              const delta = Number(item.quantity_delta);
              const product = item.products;
              const unit = products.find((candidate) => candidate.id === item.product_id)?.units;
              return (
                <article className="data-row" key={item.id}>
                  <div className="data-row-main"><strong>{product?.name || 'Producto'}</strong><span>{item.operation_date} · {movementLabel(item.movement_type)}</span><span>{item.reason || 'Sin motivo registrado'}</span></div>
                  <div className="stock-cell"><strong className={delta < 0 ? 'stock-low' : ''}>{delta > 0 ? '+' : ''}{quantity(delta, unit)} {unit?.symbol || ''}</strong><span>{delta > 0 ? 'Entrada' : 'Salida'}</span></div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <Toast message={toast} />

      <Modal open={productModal} title={editing ? 'Editar producto' : 'Agregar producto'} description="Los precios se guardan en pesos colombianos." onClose={() => setProductModal(false)}>
        <form className="modal-form" onSubmit={saveProduct}>
          <label className="field"><span>Nombre del producto</span><input autoFocus value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Ej. Cemento gris" /></label>
          <label className="field"><span>Unidad de medida</span><select value={form.unit_id} onChange={(event) => setForm({ ...form, unit_id: event.target.value })}><option value="">Selecciona una unidad</option>{units.map((unit) => <option key={unit.id} value={unit.id}>{unit.name} ({unit.symbol})</option>)}</select></label>
          <div className="form-grid">
            <label className="field"><span>Costo unitario</span><input type="number" min="0" step="1" value={form.cost} onChange={(event) => setForm({ ...form, cost: event.target.value })} /></label>
            <label className="field"><span>Precio de venta</span><input type="number" min="0" step="1" value={form.sale_price} onChange={(event) => setForm({ ...form, sale_price: event.target.value })} /></label>
            <label className="field"><span>Mínimo de existencias</span><input type="number" min="0" step="1" value={form.minimum_stock} onChange={(event) => setForm({ ...form, minimum_stock: event.target.value })} /></label>
          </div>
          <FormError message={formError} />
          <div className="modal-actions"><button className="button button-ghost" type="button" onClick={() => setProductModal(false)}>Cancelar</button><button className="button button-primary" type="submit">{editing ? 'Guardar cambios' : 'Agregar producto'}</button></div>
        </form>
      </Modal>

      <Modal open={movementModal} title="Registrar movimiento" description="Puedes usar una fecha anterior. Una cantidad positiva suma existencias y una negativa las descuenta." onClose={() => setMovementModal(false)}>
        <form className="modal-form" onSubmit={saveMovement}>
          <label className="field"><span>Producto</span><select autoFocus value={movement.product_id} onChange={(event) => setMovement({ ...movement, product_id: event.target.value })}><option value="">Selecciona un producto</option>{products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}</select></label>
          <div className="form-grid">
            <label className="field"><span>Fecha del movimiento</span><span className="input-with-icon"><CalendarDays size={17} aria-hidden="true" /><input type="date" value={movement.operation_date} onChange={(event) => setMovement({ ...movement, operation_date: event.target.value })} /></span></label>
            <label className="field"><span>Tipo de movimiento</span><select value={movement.movement_type} onChange={(event) => setMovement({ ...movement, movement_type: event.target.value })}>{movementTypes.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}</select></label>
          </div>
          <label className="field"><span>Cantidad</span><input type="number" step="1" value={movement.quantity_delta} onChange={(event) => setMovement({ ...movement, quantity_delta: event.target.value })} placeholder="Ej. 5 o -2" /></label>
          <label className="field"><span>Motivo</span><textarea value={movement.reason} onChange={(event) => setMovement({ ...movement, reason: event.target.value })} placeholder="Ej. Conteo físico del inventario" /></label>
          <FormError message={formError} />
          <div className="modal-actions"><button className="button button-ghost" type="button" onClick={() => setMovementModal(false)}>Cancelar</button><button className="button button-primary" type="submit"><SlidersHorizontal size={17} aria-hidden="true" /> Guardar movimiento</button></div>
        </form>
      </Modal>

      <Modal open={movementInfoOpen} title="Cómo usar un movimiento" description="Úsalo para corregir existencias o registrar entradas y salidas especiales." onClose={() => setMovementInfoOpen(false)}>
        <div className="info-modal-content">
          <section className="info-modal-section"><h3>Antes de registrarlo</h3><p>Las ventas y compras normales actualizan el inventario automáticamente. Usa este formulario solo cuando el cambio no provenga de una venta o una compra.</p></section>
          <section className="info-modal-section"><h3>La cantidad</h3><p><strong>Positiva:</strong> agrega existencias. Ejemplo: <strong>5</strong> suma cinco unidades.</p><p><strong>Negativa:</strong> retira existencias. Ejemplo: <strong>-2</strong> descuenta dos unidades.</p></section>
          <section className="info-modal-section"><h3>Tipos disponibles</h3><ul className="info-modal-list"><li><strong>Ajuste por conteo:</strong> corrige la diferencia encontrada al contar físicamente.</li><li><strong>Daño o pérdida:</strong> registra mercancía dañada o extraviada.</li><li><strong>Uso propio:</strong> descuenta mercancía utilizada por el depósito.</li><li><strong>Devolución:</strong> registra productos que regresan o salen por una devolución.</li><li><strong>Otro:</strong> cualquier caso especial.</li></ul></section>
          <div className="info-modal-callout"><Info size={19} aria-hidden="true" /><p>Escribe siempre el motivo y la fecha correcta. Así podrás entender después por qué cambió la existencia.</p></div>
        </div>
      </Modal>
    </div>
  );
}
