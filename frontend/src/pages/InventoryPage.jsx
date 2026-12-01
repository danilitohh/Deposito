import { useCallback, useEffect, useState } from 'react';
import { Boxes, Edit3, Minus, Plus, Search, SlidersHorizontal, Trash2 } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { EmptyState } from '../components/Layout';
import Modal, { FormError, PageState, Toast } from '../components/Modal';
import {
  adjustInventory,
  createProduct,
  deactivateProduct,
  listProducts,
  listUnits,
  updateProduct,
} from '../lib/api';

const emptyForm = { name: '', unit_id: '', cost: '', sale_price: '', minimum_stock: '0' };
const emptyAdjustment = { product_id: '', quantity_delta: '', reason: '' };

function cop(value) {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(value || 0));
}

function quantity(value, unit) {
  const decimals = unit?.decimal_places ?? 0;
  return new Intl.NumberFormat('es-CO', { maximumFractionDigits: decimals }).format(Number(value || 0));
}

export default function InventoryPage() {
  const { canWork } = useOutletContext();
  const [products, setProducts] = useState([]);
  const [units, setUnits] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [formError, setFormError] = useState('');
  const [productModal, setProductModal] = useState(false);
  const [adjustmentModal, setAdjustmentModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [adjustment, setAdjustment] = useState(emptyAdjustment);

  const loadProducts = useCallback(() => {
    let mounted = true;
    setLoading(true);
    setError('');
    Promise.all([listProducts({ search, page: 1, limit: 100 }), listUnits()])
      .then(([productResult, unitResult]) => {
        if (!mounted) return;
        setProducts(productResult.data || []);
        setUnits(unitResult.data || []);
      })
      .catch((loadError) => { if (mounted) setError(loadError.message); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [search]);

  useEffect(() => loadProducts(), [loadProducts]);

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

  function openAdjustment(product) {
    setAdjustment({ ...emptyAdjustment, product_id: product.id });
    setFormError('');
    setAdjustmentModal(true);
  }

  async function saveProduct(event) {
    event.preventDefault();
    if (!form.name.trim() || !form.unit_id) { setFormError('Completa el nombre y la unidad.'); return; }
    setFormError('');
    try {
      if (editing) await updateProduct(editing.id, form);
      else await createProduct(form);
      setProductModal(false);
      setToast(editing ? 'Producto actualizado.' : 'Producto agregado.');
      loadProducts();
      window.setTimeout(() => setToast(''), 2600);
    } catch (saveError) { setFormError(saveError.message); }
  }

  async function saveAdjustment(event) {
    event.preventDefault();
    if (!Number(adjustment.quantity_delta) || !adjustment.reason.trim()) { setFormError('Escribe una cantidad diferente de cero y el motivo.'); return; }
    setFormError('');
    try {
      await adjustInventory(adjustment);
      setAdjustmentModal(false);
      setToast('Existencias actualizadas.');
      loadProducts();
      window.setTimeout(() => setToast(''), 2600);
    } catch (saveError) { setFormError(saveError.message); }
  }

  async function deactivate(product) {
    if (!window.confirm(`¿Deseas archivar ${product.name}?`)) return;
    try {
      await deactivateProduct(product.id);
      setToast('Producto archivado.');
      loadProducts();
      window.setTimeout(() => setToast(''), 2600);
    } catch (actionError) { setError(actionError.message); }
  }

  return (
    <div className="page-stack">
      <section className="page-heading">
        <div><span className="eyebrow">Productos y existencias</span><h2>Inventario</h2><p>Controla productos, unidades, costos, precios y mínimos de existencias.</p></div>
        <button className="button button-primary" type="button" disabled={!canWork || units.length === 0} onClick={() => openProduct()}><Plus size={18} aria-hidden="true" /> Agregar producto</button>
      </section>

      <section className="toolbar panel">
        <label className="search-field"><Search size={18} aria-hidden="true" /><span className="sr-only">Buscar productos</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar producto" /></label>
        <span className="toolbar-hint"><SlidersHorizontal size={16} aria-hidden="true" /> {products.length} visibles</span>
      </section>

      <section className="panel content-panel">
        <PageState loading={loading} error={error} onRetry={loadProducts} />
        {!loading && !error && products.length === 0 && <EmptyState icon={Boxes} title="Tu inventario está vacío" description="Agrega los productos que vendes para comenzar a controlar existencias." actionLabel={canWork && units.length ? 'Agregar producto' : undefined} onAction={() => openProduct()} />}
        {!loading && !error && products.length > 0 && (
          <div className="data-list" aria-label="Productos">
            {products.map((product) => {
              const unit = product.units;
              const low = Number(product.current_stock) <= Number(product.minimum_stock);
              return (
                <article className="data-row product-row" key={product.id}>
                  <div className="data-row-main"><strong>{product.name}</strong><span>{unit?.name || 'Sin unidad'} · Precio {cop(product.sale_price)}</span></div>
                  <div className="stock-cell"><strong className={low ? 'stock-low' : ''}>{quantity(product.current_stock, unit)} {unit?.symbol || ''}</strong><span>{low ? 'Stock bajo' : 'En existencia'}</span></div>
                  <div className="data-row-actions">
                    <button className="icon-button" type="button" aria-label={`Ajustar ${product.name}`} disabled={!canWork} onClick={() => openAdjustment(product)}><SlidersHorizontal size={17} aria-hidden="true" /></button>
                    <button className="icon-button" type="button" aria-label={`Editar ${product.name}`} disabled={!canWork} onClick={() => openProduct(product)}><Edit3 size={17} aria-hidden="true" /></button>
                    <button className="icon-button danger-button" type="button" aria-label={`Archivar ${product.name}`} disabled={!canWork} onClick={() => deactivate(product)}><Trash2 size={17} aria-hidden="true" /></button>
                  </div>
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
            <label className="field"><span>Mínimo de existencias</span><input type="number" min="0" step="0.001" value={form.minimum_stock} onChange={(event) => setForm({ ...form, minimum_stock: event.target.value })} /></label>
          </div>
          <FormError message={formError} />
          <div className="modal-actions"><button className="button button-ghost" type="button" onClick={() => setProductModal(false)}>Cancelar</button><button className="button button-primary" type="submit">{editing ? 'Guardar cambios' : 'Agregar producto'}</button></div>
        </form>
      </Modal>

      <Modal open={adjustmentModal} title="Ajustar existencias" description="Usa una cantidad positiva para sumar o negativa para restar." onClose={() => setAdjustmentModal(false)}>
        <form className="modal-form" onSubmit={saveAdjustment}>
          <label className="field"><span>Cantidad a ajustar</span><input autoFocus type="number" step="0.001" value={adjustment.quantity_delta} onChange={(event) => setAdjustment({ ...adjustment, quantity_delta: event.target.value })} placeholder="Ej. 5 o -2" /></label>
          <label className="field"><span>Motivo</span><textarea value={adjustment.reason} onChange={(event) => setAdjustment({ ...adjustment, reason: event.target.value })} placeholder="Ej. Conteo físico del inventario" /></label>
          <FormError message={formError} />
          <div className="modal-actions"><button className="button button-ghost" type="button" onClick={() => setAdjustmentModal(false)}>Cancelar</button><button className="button button-primary" type="submit"><SlidersHorizontal size={17} aria-hidden="true" /> Guardar ajuste</button></div>
        </form>
      </Modal>
    </div>
  );
}
