import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, Edit3, Plus, Save, ShoppingCart, Trash2, Truck } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { EmptyState } from '../components/Layout';
import Modal, { FormError, PageState, Toast } from '../components/Modal';
import { createPurchase, listProducts, listPurchases, listSuppliers, voidPurchase } from '../lib/api';

const today = new Date().toISOString().slice(0, 10);
const emptyForm = { supplier_id: '', operation_date: today, payment_status: 'CONTADO', notes: '' };
const emptyItem = { id: '', product_id: '', quantity: '1', unit_cost: '' };

function cop(value) {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(value || 0));
}

export default function PurchasePage() {
  const { canWork } = useOutletContext();
  const [purchases, setPurchases] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [items, setItems] = useState([]);

  const loadData = useCallback(() => {
    let mounted = true;
    setLoading(true);
    setError('');
    Promise.all([listPurchases({ page: 1, limit: 100 }), listSuppliers({ page: 1, limit: 100 }), listProducts({ page: 1, limit: 100 })])
      .then(([purchaseResult, supplierResult, productResult]) => {
        if (!mounted) return;
        setPurchases(purchaseResult.data || []);
        setSuppliers(supplierResult.data || []);
        setProducts(productResult.data || []);
      })
      .catch((loadError) => { if (mounted) setError(loadError.message); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);

  useEffect(() => loadData(), [loadData]);
  const total = useMemo(() => items.reduce((sum, item) => sum + Number(item.quantity || 0) * Number(item.unit_cost || 0), 0), [items]);

  function openCreate() {
    const product = products[0];
    setForm({ ...emptyForm, supplier_id: suppliers[0]?.id || '' });
    setItems(product ? [{ ...emptyItem, id: crypto.randomUUID(), product_id: product.id, unit_cost: String(product.cost) }] : []);
    setFormError('');
    setModalOpen(true);
  }

  function changeItem(id, key, value) {
    setItems((current) => current.map((item) => {
      if (item.id !== id) return item;
      if (key === 'product_id') {
        const product = products.find((entry) => entry.id === value);
        return { ...item, product_id: value, unit_cost: product ? String(product.cost) : '' };
      }
      return { ...item, [key]: value };
    }));
  }

  async function save(event) {
    event.preventDefault();
    if (!form.supplier_id || !form.operation_date) { setFormError('Selecciona un proveedor y una fecha.'); return; }
    if (!items.length || items.some((item) => !item.product_id || !Number.isInteger(Number(item.quantity)) || Number(item.quantity) <= 0 || item.unit_cost === '' || Number(item.unit_cost) < 0)) { setFormError('Agrega productos. Las cantidades deben ser enteros mayores que cero y revisa los costos.'); return; }
    setSaving(true);
    setFormError('');
    try {
      await createPurchase({ ...form, items: items.map(({ id, ...item }) => item) });
      setModalOpen(false);
      setToast('Compra registrada y existencias actualizadas.');
      loadData();
      window.setTimeout(() => setToast(''), 3000);
    } catch (saveError) { setFormError(saveError.message); }
    finally { setSaving(false); }
  }

  async function cancelPurchase(purchase) {
    if (!window.confirm('¿Anular esta compra? Se descontarán del inventario las cantidades ingresadas.')) return;
    try {
      await voidPurchase(purchase.id, 'Anulación solicitada desde compras');
      setToast('Compra anulada.');
      loadData();
      window.setTimeout(() => setToast(''), 2600);
    } catch (actionError) { setError(actionError.message); }
  }

  return (
    <div className="page-stack">
      <section className="page-heading"><div><span className="eyebrow">Entradas de mercancía</span><h2>Compras</h2><p>Registra compras, actualiza existencias y controla saldos de proveedores.</p></div><button className="button button-primary" type="button" disabled={!canWork || !suppliers.length || !products.length} onClick={openCreate}><Plus size={18} aria-hidden="true" /> Registrar compra</button></section>
      <section className="panel content-panel"><PageState loading={loading} error={error} onRetry={loadData} />{!loading && !error && purchases.length === 0 && <EmptyState icon={Truck} title="Todavía no hay compras" description="Registra la primera entrada para actualizar tus existencias." actionLabel={canWork && suppliers.length && products.length ? 'Registrar la primera compra' : undefined} onAction={openCreate} />}{!loading && !error && purchases.length > 0 && <div className="data-list" aria-label="Compras registradas">{purchases.map((purchase) => <article className="data-row sale-row" key={purchase.id}><div className="data-row-main"><strong>Compra · {purchase.operation_date}</strong><span>{purchase.suppliers?.name || 'Proveedor'}</span></div><div className="sale-total"><strong>{cop(purchase.total)}</strong><span className={`status-badge status-${purchase.status.toLowerCase()}`}>{purchase.status === 'VOIDED' ? 'Anulada' : purchase.payment_status === 'FIADO' ? 'Fiado' : purchase.payment_status === 'PARCIAL' ? 'Pago parcial' : 'Contado'}</span></div><div className="data-row-actions">{purchase.status === 'ACTIVE' && <button className="icon-button danger-button" type="button" disabled={!canWork} aria-label="Anular compra" onClick={() => cancelPurchase(purchase)}><Trash2 size={17} aria-hidden="true" /></button>}</div></article>)}</div>}</section>
      <Toast message={toast} />
      <Modal open={modalOpen} title="Registrar compra" description="La fecha puede cambiarse para registrar una compra atrasada." onClose={() => setModalOpen(false)}>
        <form className="modal-form" onSubmit={save}>
          <div className="form-grid"><label className="field"><span>Proveedor</span><select autoFocus value={form.supplier_id} onChange={(event) => setForm({ ...form, supplier_id: event.target.value })}><option value="">Selecciona un proveedor</option>{suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}</select></label><label className="field"><span>Fecha de compra</span><span className="input-with-icon"><CalendarDays size={17} aria-hidden="true" /><input type="date" value={form.operation_date} onChange={(event) => setForm({ ...form, operation_date: event.target.value })} /></span></label></div>
          <label className="field"><span>Forma de pago</span><select value={form.payment_status} onChange={(event) => setForm({ ...form, payment_status: event.target.value })}><option value="CONTADO">Contado</option><option value="PARCIAL">Pago parcial</option><option value="FIADO">Fiado</option></select></label>
          <div className="modal-line-items"><div className="modal-section-title"><strong>Productos</strong><button className="button button-ghost" type="button" onClick={() => setItems([...items, { ...emptyItem, id: crypto.randomUUID(), product_id: products[0]?.id || '', unit_cost: products[0] ? String(products[0].cost) : '' }])}><Plus size={16} aria-hidden="true" /> Agregar línea</button></div>{items.map((item, index) => <div className="line-item" key={item.id}><label className="field"><span>Producto {index + 1}</span><select value={item.product_id} onChange={(event) => changeItem(item.id, 'product_id', event.target.value)}><option value="">Selecciona</option>{products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}</select></label><label className="field"><span>Cantidad</span><input type="number" min="1" step="1" value={item.quantity} onChange={(event) => changeItem(item.id, 'quantity', event.target.value)} /></label><label className="field"><span>Costo</span><input type="number" min="0" step="1" value={item.unit_cost} onChange={(event) => changeItem(item.id, 'unit_cost', event.target.value)} /></label><button className="icon-button danger-button" type="button" aria-label="Eliminar línea" onClick={() => setItems(items.filter((entry) => entry.id !== item.id))}><Trash2 size={17} aria-hidden="true" /></button></div>)}</div>
          <label className="field"><span>Observaciones (opcional)</span><textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></label>
          <div className="summary-total"><span>Total</span><strong>{cop(total)}</strong></div><FormError message={formError} /><div className="modal-actions"><button className="button button-ghost" type="button" onClick={() => setModalOpen(false)}>Cancelar</button><button className="button button-primary" type="submit" disabled={saving}><Save size={17} aria-hidden="true" /> {saving ? 'Guardando…' : 'Guardar compra'}</button></div>
        </form>
      </Modal>
    </div>
  );
}
