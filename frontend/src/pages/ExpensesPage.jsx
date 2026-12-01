import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Edit3, Plus, Save, Trash2, WalletCards } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { EmptyState } from '../components/Layout';
import Modal, { FormError, PageState, Toast } from '../components/Modal';
import { createExpense, deleteExpense, listExpenses, updateExpense } from '../lib/api';

const today = new Date().toISOString().slice(0, 10);
const emptyForm = { category: '', description: '', operation_date: today, amount: '', payment_method: 'EFECTIVO' };

function cop(value) {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(value || 0));
}

export default function ExpensesPage() {
  const { canWork } = useOutletContext();
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [formError, setFormError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const loadExpenses = useCallback(() => {
    let mounted = true;
    setLoading(true);
    setError('');
    listExpenses({ page: 1, limit: 100 })
      .then((result) => { if (mounted) setExpenses(result.data || []); })
      .catch((loadError) => { if (mounted) setError(loadError.message); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);

  useEffect(() => loadExpenses(), [loadExpenses]);

  function openForm(expense = null) {
    setEditing(expense);
    setForm(expense ? { category: expense.category, description: expense.description, operation_date: expense.operation_date, amount: expense.amount, payment_method: expense.payment_method } : { ...emptyForm });
    setFormError('');
    setModalOpen(true);
  }

  async function save(event) {
    event.preventDefault();
    if (!form.category.trim() || !form.description.trim() || !form.operation_date || Number(form.amount) <= 0) { setFormError('Completa categoría, descripción, fecha y un valor mayor que cero.'); return; }
    setFormError('');
    try {
      if (editing) await updateExpense(editing.id, form);
      else await createExpense(form);
      setModalOpen(false);
      setToast(editing ? 'Gasto actualizado.' : 'Gasto registrado.');
      loadExpenses();
      window.setTimeout(() => setToast(''), 2600);
    } catch (saveError) { setFormError(saveError.message); }
  }

  async function remove(expense) {
    if (!window.confirm(`¿Eliminar el gasto “${expense.description}”?`)) return;
    try {
      await deleteExpense(expense.id);
      setToast('Gasto eliminado.');
      loadExpenses();
      window.setTimeout(() => setToast(''), 2600);
    } catch (actionError) { setError(actionError.message); }
  }

  return (
    <div className="page-stack">
      <section className="page-heading"><div><span className="eyebrow">Salidas de dinero</span><h2>Gastos</h2><p>Registra arriendo, servicios, transporte y cualquier otro gasto del depósito.</p></div><button className="button button-primary" type="button" disabled={!canWork} onClick={() => openForm()}><Plus size={18} aria-hidden="true" /> Registrar gasto</button></section>
      <section className="panel content-panel"><PageState loading={loading} error={error} onRetry={loadExpenses} />{!loading && !error && expenses.length === 0 && <EmptyState icon={WalletCards} title="Todavía no hay gastos" description="Registra tus gastos para que los reportes muestren un resultado más completo." actionLabel={canWork ? 'Registrar el primer gasto' : undefined} onAction={() => openForm()} />}{!loading && !error && expenses.length > 0 && <div className="data-list" aria-label="Gastos registrados">{expenses.map((expense) => <article className="data-row sale-row" key={expense.id}><div className="data-row-main"><strong>{expense.category}</strong><span>{expense.description} · {expense.operation_date} · {expense.payment_method === 'OTRO' ? 'Otro medio' : expense.payment_method.toLowerCase()}</span></div><div className="sale-total"><strong>{cop(expense.amount)}</strong></div><div className="data-row-actions"><button className="icon-button" type="button" disabled={!canWork} aria-label="Editar gasto" onClick={() => openForm(expense)}><Edit3 size={17} aria-hidden="true" /></button><button className="icon-button danger-button" type="button" disabled={!canWork} aria-label="Eliminar gasto" onClick={() => remove(expense)}><Trash2 size={17} aria-hidden="true" /></button></div></article>)}</div>}</section>
      <Toast message={toast} />
      <Modal open={modalOpen} title={editing ? 'Editar gasto' : 'Registrar gasto'} description="También puedes registrar pagos hechos por otros medios." onClose={() => setModalOpen(false)}>
        <form className="modal-form" onSubmit={save}>
          <div className="form-grid"><label className="field"><span>Categoría</span><input autoFocus value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} placeholder="Ej. Servicios" /></label><label className="field"><span>Fecha</span><span className="input-with-icon"><CalendarDays size={17} aria-hidden="true" /><input type="date" value={form.operation_date} onChange={(event) => setForm({ ...form, operation_date: event.target.value })} /></span></label></div>
          <label className="field"><span>Descripción</span><input value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Ej. Factura de energía" /></label>
          <div className="form-grid"><label className="field"><span>Valor</span><input type="number" min="1" step="1" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} /></label><label className="field"><span>Forma de pago</span><select value={form.payment_method} onChange={(event) => setForm({ ...form, payment_method: event.target.value })}><option value="EFECTIVO">Efectivo</option><option value="TRANSFERENCIA">Transferencia</option><option value="OTRO">Otro</option></select></label></div>
          <FormError message={formError} /><div className="modal-actions"><button className="button button-ghost" type="button" onClick={() => setModalOpen(false)}>Cancelar</button><button className="button button-primary" type="submit"><Save size={17} aria-hidden="true" /> Guardar gasto</button></div>
        </form>
      </Modal>
    </div>
  );
}
