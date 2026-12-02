import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, CalendarDays, Plus, Save, ShoppingCart, Trash2, UserPlus } from 'lucide-react';
import { NavLink, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import Modal, { FormError, PageState, Toast } from '../components/Modal';
import ReceiptModal from '../components/ReceiptModal';
import { createCustomer, createSale, getSale, listCustomers, listProducts, updateSale } from '../lib/api';
import { downloadReceiptPdf, openReceiptForPrinting } from '../lib/receipt';

const today = new Date().toISOString().slice(0, 10);
const emptyItem = { id: '', product_id: '', quantity: '1', unit_price: '' };
const emptyCustomer = { name: '', phone: '' };

function cop(value) {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(value || 0));
}

export default function NewSalePage() {
  const { canWork, online, serverAvailable } = useOutletContext();
  const { saleId } = useParams();
  const navigate = useNavigate();
  const editing = Boolean(saleId);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [sale, setSale] = useState({ customer_id: '', operation_date: today, payment_status: 'CONTADO', notes: '' });
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [toast, setToast] = useState('');
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [customerForm, setCustomerForm] = useState(emptyCustomer);
  const [customerError, setCustomerError] = useState('');
  const [customerSaving, setCustomerSaving] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [receiptAction, setReceiptAction] = useState('');
  const [receiptError, setReceiptError] = useState('');

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    const requests = [listCustomers({ page: 1, limit: 100 }), listProducts({ page: 1, limit: 100 })];
    if (editing) requests.push(getSale(saleId));
    Promise.all(requests)
      .then(([customerResult, productResult, currentSale]) => {
        if (!mounted) return;
        setCustomers(customerResult.data || []);
        setProducts(productResult.data || []);
        if (currentSale) {
          setSale({ customer_id: currentSale.customer_id, operation_date: currentSale.operation_date, payment_status: currentSale.payment_status, notes: currentSale.notes || '' });
          setItems((currentSale.sale_items || []).map((item) => ({ id: item.id, product_id: item.product_id, quantity: String(item.quantity), unit_price: String(item.unit_price) })));
        }
      })
      .catch((loadError) => { if (mounted) setError(loadError.message); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [editing, saleId]);

  const total = useMemo(() => items.reduce((sum, item) => sum + Number(item.quantity || 0) * Number(item.unit_price || 0), 0), [items]);

  function addItem() {
    const product = products[0];
    setItems((current) => [...current, { ...emptyItem, id: crypto.randomUUID(), product_id: product?.id || '', unit_price: product ? String(product.sale_price) : '' }]);
  }

  function changeItem(id, key, value) {
    setItems((current) => current.map((item) => {
      if (item.id !== id) return item;
      if (key === 'product_id') {
        const product = products.find((entry) => entry.id === value);
        return { ...item, product_id: value, unit_price: product ? String(product.sale_price) : '' };
      }
      return { ...item, [key]: value };
    }));
  }

  function openCustomerModal() {
    setCustomerForm(emptyCustomer);
    setCustomerError('');
    setCustomerModalOpen(true);
  }

  async function saveCustomer(event) {
    event.preventDefault();
    if (!customerForm.name.trim()) {
      setCustomerError('Escribe el nombre del cliente para continuar.');
      return;
    }

    setCustomerSaving(true);
    setCustomerError('');
    try {
      const createdCustomer = await createCustomer({
        name: customerForm.name.trim(),
        phone: customerForm.phone.trim(),
      });
      setCustomers((current) => [createdCustomer, ...current]);
      setSale((current) => ({ ...current, customer_id: createdCustomer.id }));
      setCustomerModalOpen(false);
    } catch (saveError) {
      setCustomerError(saveError.message);
    } finally {
      setCustomerSaving(false);
    }
  }

  function fallbackReceipt(savedSale) {
    const selectedCustomer = customers.find((customer) => customer.id === sale.customer_id);
    return {
      ...savedSale,
      id: savedSale?.id || saleId,
      receipt_number: savedSale?.receipt_number || '—',
      operation_date: sale.operation_date,
      payment_status: sale.payment_status,
      total: Number(savedSale?.total ?? total),
      customers: selectedCustomer || { name: '—', phone: '' },
      sale_items: items.map((item) => {
        const product = products.find((entry) => entry.id === item.product_id);
        const quantity = Number(item.quantity || 0);
        const unitPrice = Number(item.unit_price || 0);
        return {
          quantity,
          unit_price: unitPrice,
          line_total: quantity * unitPrice,
          products: product || { name: 'Producto' },
        };
      }),
    };
  }

  async function runReceiptAction(action) {
    if (!receipt) return;
    setReceiptAction(action);
    setReceiptError('');
    try {
      if (action === 'download') await downloadReceiptPdf(receipt);
      else await openReceiptForPrinting(receipt);
    } catch (actionError) {
      setReceiptError(actionError.message);
    } finally {
      setReceiptAction('');
    }
  }

  function closeReceipt() {
    setReceiptOpen(false);
    navigate('/ventas');
  }

  async function submit(event) {
    event.preventDefault();
    if (!sale.customer_id) { setFieldError('Selecciona el cliente de la venta.'); return; }
    if (!sale.operation_date) { setFieldError('Selecciona la fecha de la operación.'); return; }
    if (!items.length || items.some((item) => !item.product_id || !Number.isInteger(Number(item.quantity)) || Number(item.quantity) <= 0 || Number(item.unit_price) < 0 || item.unit_price === '')) {
      setFieldError('Agrega al menos un producto. Las cantidades deben ser enteros mayores que cero y revisa los precios.');
      return;
    }
    setFieldError('');
    setSaving(true);
    try {
      const payload = { ...sale, items: items.map(({ id, ...item }) => item) };
      const savedSale = editing ? await updateSale(saleId, payload) : await createSale(payload);
      let savedReceipt = null;
      const savedSaleId = savedSale?.id || saleId;
      if (savedSaleId) {
        try {
          savedReceipt = await getSale(savedSaleId);
        } catch {
          // El recibo local conserva los datos de la venta si la lectura posterior falla.
        }
      }
      setReceipt(savedReceipt || fallbackReceipt(savedSale));
      setReceiptError('');
      setReceiptOpen(true);
      setToast(editing ? 'Venta actualizada.' : 'Venta registrada.');
    } catch (saveError) { setFieldError(saveError.message); }
    finally { setSaving(false); }
  }

  if (loading) return <PageState loading />;

  return (
    <div className="page-stack">
      <section className="page-heading">
        <div><NavLink className="back-link" to="/ventas"><ArrowLeft size={16} aria-hidden="true" /> Volver a ventas</NavLink><span className="eyebrow">{editing ? 'Editar operación' : 'Nueva operación'}</span><h2>{editing ? 'Editar venta' : 'Registrar venta'}</h2><p>La fecha se puede cambiar para registrar una operación atrasada.</p></div>
        <button className="button button-primary" type="submit" form="sale-form" disabled={!canWork || saving}><Save size={18} aria-hidden="true" /> {saving ? 'Guardando…' : 'Guardar venta'}</button>
      </section>

      {!canWork && <div className="connection-note" role="status"><ShoppingCart size={18} aria-hidden="true" />{!online ? 'Conecta el sistema a internet antes de guardar una venta.' : !serverAvailable ? 'El servidor no está disponible todavía. Intenta recargar en unos segundos.' : 'El sistema está verificando la conexión.'}</div>}
      {error && <div className="error-state" role="alert"><strong>No pudimos abrir la venta.</strong><span>{error}</span></div>}

      {!error && <section className="form-layout">
        <form id="sale-form" className="panel form-panel" onSubmit={submit}>
          <div className="form-section"><div className="form-section-heading"><span className="step-number">1</span><div><h3>Datos de la venta</h3><p>Todos los campos principales quedan guardados en la misma operación.</p></div></div>
            <div className="form-grid">
              <div className="field-group">
                <div className="field-label-row"><span>Cliente</span><button className="inline-field-action" type="button" disabled={!canWork} onClick={openCustomerModal}><UserPlus size={15} aria-hidden="true" /> Nuevo cliente</button></div>
                <select required value={sale.customer_id} onChange={(event) => setSale({ ...sale, customer_id: event.target.value })}><option value="">Selecciona un cliente</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select>
              </div>
              <label className="field"><span>Fecha de la venta</span><span className="input-with-icon"><CalendarDays size={17} aria-hidden="true" /><input type="date" value={sale.operation_date} onChange={(event) => setSale({ ...sale, operation_date: event.target.value })} /></span></label>
              <label className="field"><span>Forma de pago</span><select value={sale.payment_status} onChange={(event) => setSale({ ...sale, payment_status: event.target.value })}><option value="CONTADO">Contado</option><option value="PARCIAL">Pago parcial</option><option value="FIADO">Fiado</option></select></label>
            </div>
          </div>

          <div className="form-section"><div className="form-section-heading"><span className="step-number">2</span><div><h3>Productos</h3><p>Elige del inventario para usar su precio sugerido. Puedes cambiarlo antes de guardar.</p></div></div>
            {items.length === 0 ? <div className="inline-empty"><ShoppingCart size={20} aria-hidden="true" /><span>Aún no has agregado productos.</span></div> : <div className="line-items">{items.map((item, index) => <div className="line-item" key={item.id}>
              <label className="field"><span>Producto {index + 1}</span><select value={item.product_id} onChange={(event) => changeItem(item.id, 'product_id', event.target.value)}><option value="">Selecciona un producto</option>{products.map((product) => <option key={product.id} value={product.id}>{product.name} · {cop(product.sale_price)}</option>)}</select></label>
              <label className="field"><span>Cantidad</span><input type="number" min="1" step="1" value={item.quantity} onChange={(event) => changeItem(item.id, 'quantity', event.target.value)} /></label>
              <label className="field"><span>Precio unitario</span><input type="number" min="0" step="1" value={item.unit_price} onChange={(event) => changeItem(item.id, 'unit_price', event.target.value)} /></label>
              <button className="icon-button danger-button" type="button" aria-label={'Eliminar producto ' + (index + 1)} onClick={() => setItems((current) => current.filter((entry) => entry.id !== item.id))}><Trash2 size={18} aria-hidden="true" /></button>
            </div>)}</div>}
            <button className="button button-secondary" type="button" onClick={addItem} disabled={!products.length}><Plus size={18} aria-hidden="true" /> Agregar producto</button>
          </div>

          <div className="form-section"><label className="field"><span>Observaciones (opcional)</span><textarea rows="3" value={sale.notes} onChange={(event) => setSale({ ...sale, notes: event.target.value })} placeholder="Añade una nota si hace falta" /></label></div>
          <FormError message={fieldError} />
          {(!customers.length || !products.length) && <div className="inline-empty">Necesitas al menos un cliente y un producto para guardar esta venta.</div>}
        </form>
        <aside className="panel sale-summary"><span className="eyebrow">Resumen</span><h3>{editing ? 'Venta en edición' : 'Venta nueva'}</h3><div className="summary-row"><span>Productos</span><strong>{items.length}</strong></div><div className="summary-total"><span>Total</span><strong>{cop(total)}</strong></div><p>La existencia se descuenta automáticamente al guardar y se devuelve si anulas la venta.</p></aside>
      </section>}
      <Toast message={toast} />
      <ReceiptModal
        open={receiptOpen}
        receipt={receipt}
        busyAction={receiptAction}
        error={receiptError}
        onClose={closeReceipt}
        onDownload={() => runReceiptAction('download')}
        onPrint={() => runReceiptAction('print')}
      />
      <Modal open={customerModalOpen} title="Crear cliente" description="El cliente quedará disponible para esta venta y para las siguientes." onClose={() => setCustomerModalOpen(false)}>
        <form className="modal-form" onSubmit={saveCustomer}>
          <label className="field"><span>Nombre completo o razón social</span><input autoFocus value={customerForm.name} onChange={(event) => setCustomerForm({ ...customerForm, name: event.target.value })} placeholder="Ej. Ferretería El Roble" /></label>
          <label className="field"><span>Teléfono (opcional)</span><input type="tel" value={customerForm.phone} onChange={(event) => setCustomerForm({ ...customerForm, phone: event.target.value })} placeholder="Ej. 300 000 0000" /></label>
          <FormError message={customerError} />
          <div className="modal-actions"><button className="button button-ghost" type="button" onClick={() => setCustomerModalOpen(false)}>Cancelar</button><button className="button button-primary" type="submit" disabled={customerSaving}>{customerSaving ? 'Guardando…' : 'Crear cliente'}</button></div>
        </form>
      </Modal>
    </div>
  );
}
