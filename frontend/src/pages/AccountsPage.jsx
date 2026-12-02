import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Info, Plus, Save, WalletCards } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { EmptyState } from '../components/Layout';
import Modal, { FormError, PageState, Toast } from '../components/Modal';
import {
  createCustomerPayment,
  createSupplierPayment,
  createWorkerPayment,
  listCustomerPayments,
  listCustomers,
  listSupplierPayments,
  listSuppliers,
  listWorkerPayments,
  listWorkers,
} from '../lib/api';

const tabs = [
  { id: 'customers', label: 'Cobros a clientes', contactLabel: 'cliente', list: listCustomerPayments, contacts: listCustomers, create: createCustomerPayment },
  { id: 'suppliers', label: 'Pagos a proveedores', contactLabel: 'proveedor', list: listSupplierPayments, contacts: listSuppliers, create: createSupplierPayment },
  { id: 'workers', label: 'Pagos a trabajadores', contactLabel: 'trabajador', list: listWorkerPayments, contacts: listWorkers, create: createWorkerPayment },
];

const today = new Date().toISOString().slice(0, 10);
const emptyForm = { contact_id: '', operation_date: today, amount: '', payment_method: 'EFECTIVO', notes: '' };

function cop(value) {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(value || 0));
}

export default function AccountsPage() {
  const { canWork } = useOutletContext();
  const [activeTab, setActiveTab] = useState('customers');
  const [records, setRecords] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [formError, setFormError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const active = tabs.find((tab) => tab.id === activeTab);

  const load = useCallback(() => {
    let mounted = true;
    setLoading(true);
    setError('');
    Promise.all([active.list({ page: 1, limit: 100 }), active.contacts({ page: 1, limit: 100 })])
      .then(([paymentResult, contactResult]) => {
        if (!mounted) return;
        setRecords(paymentResult.data || []);
        setContacts(contactResult.data || []);
      })
      .catch((loadError) => { if (mounted) setError(loadError.message); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [active]);

  useEffect(() => load(), [load]);

  function openCreate() {
    setForm({ ...emptyForm, contact_id: contacts[0]?.id || '' });
    setFormError('');
    setModalOpen(true);
  }

  async function save(event) {
    event.preventDefault();
    if (!form.contact_id || !form.operation_date || Number(form.amount) <= 0) { setFormError('Selecciona una persona, fecha y un valor mayor que cero.'); return; }
    try {
      await active.create(form);
      setModalOpen(false);
      setToast('Movimiento de cartera registrado.');
      load();
      window.setTimeout(() => setToast(''), 2600);
    } catch (saveError) { setFormError(saveError.message); }
  }

  return (
    <div className="page-stack">
      <section className="page-heading"><div><span className="eyebrow">Saldos y pagos</span><h2>Cartera</h2><p>Registra abonos de clientes, pagos a proveedores y pagos a trabajadores.</p></div><div className="heading-actions"><button className="button button-ghost" type="button" onClick={() => setInfoOpen(true)}><Info size={17} aria-hidden="true" /> Cómo funciona</button><button className="button button-primary" type="button" disabled={!canWork || !contacts.length} onClick={openCreate}><Plus size={18} aria-hidden="true" /> Registrar movimiento</button></div></section>
      <section className="tab-list" aria-label="Tipo de cartera">{tabs.map((tab) => <button className={'tab-button' + (activeTab === tab.id ? ' is-active' : '')} type="button" key={tab.id} onClick={() => setActiveTab(tab.id)}>{tab.label}</button>)}</section>
      <section className="panel content-panel"><PageState loading={loading} error={error} onRetry={load} />{!loading && !error && records.length === 0 && <EmptyState icon={WalletCards} title="Todavía no hay movimientos" description="Registra el primer pago para llevar un historial claro." actionLabel={canWork && contacts.length ? 'Registrar movimiento' : undefined} onAction={openCreate} />}{!loading && !error && records.length > 0 && <div className="data-list">{records.map((record) => <article className="data-row sale-row" key={record.id}><div className="data-row-main"><strong>{record.customers?.name || record.suppliers?.name || record.workers?.name || 'Contacto'}</strong><span>{record.operation_date} · {record.payment_method === 'OTRO' ? 'Otro medio' : record.payment_method.toLowerCase()}</span></div><div className="sale-total"><strong>{cop(record.amount)}</strong></div></article>)}</div>}</section>
      <Toast message={toast} />
      <Modal open={modalOpen} title="Registrar movimiento" description="Puedes elegir efectivo, transferencia u otro medio." onClose={() => setModalOpen(false)}>
        <form className="modal-form" onSubmit={save}><label className="field"><span>{active.contactLabel[0].toUpperCase() + active.contactLabel.slice(1)}</span><select autoFocus value={form.contact_id} onChange={(event) => setForm({ ...form, contact_id: event.target.value })}><option value="">Selecciona un registro</option>{contacts.map((contact) => <option key={contact.id} value={contact.id}>{contact.name}</option>)}</select></label><label className="field"><span>Fecha</span><span className="input-with-icon"><CalendarDays size={17} aria-hidden="true" /><input type="date" value={form.operation_date} onChange={(event) => setForm({ ...form, operation_date: event.target.value })} /></span></label><div className="form-grid"><label className="field"><span>Valor</span><input type="number" min="1" step="1" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} /></label><label className="field"><span>Forma de pago</span><select value={form.payment_method} onChange={(event) => setForm({ ...form, payment_method: event.target.value })}><option value="EFECTIVO">Efectivo</option><option value="TRANSFERENCIA">Transferencia</option><option value="OTRO">Otro</option></select></label></div><label className="field"><span>Observaciones (opcional)</span><textarea value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></label><FormError message={formError} /><div className="modal-actions"><button className="button button-ghost" type="button" onClick={() => setModalOpen(false)}>Cancelar</button><button className="button button-primary" type="submit"><Save size={17} aria-hidden="true" /> Guardar movimiento</button></div></form>
      </Modal>
      <Modal open={infoOpen} title="Cómo funciona la cartera" description="Aquí se controlan las deudas y los abonos de tus clientes y proveedores." onClose={() => setInfoOpen(false)}>
        <div className="info-modal-content">
          <section className="info-modal-section"><h3>Ventas a crédito</h3><p><strong>Fiado:</strong> queda pendiente el total de la venta.</p><p><strong>Pago parcial:</strong> queda pendiente el total menos el abono inicial.</p><p><strong>Contado:</strong> no genera una deuda.</p></section>
          <section className="info-modal-section"><h3>Registrar movimiento</h3><p>En “Cobros a clientes”, registra cada abono que recibas. Selecciona la persona, escribe el valor, elige la forma de pago y guarda.</p></section>
          <div className="info-modal-callout"><Info size={19} aria-hidden="true" /><p>Los abonos disminuyen el saldo pendiente del cliente. Usa la fecha real del pago para mantener el historial ordenado.</p></div>
        </div>
      </Modal>
    </div>
  );
}
