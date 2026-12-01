import { useCallback, useEffect, useState } from 'react';
import { BriefcaseBusiness, Edit3, Plus, RefreshCw, Search, Trash2, Truck, UserRound, UsersRound } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { EmptyState } from '../components/Layout';
import Modal, { FormError, PageState, Toast } from '../components/Modal';
import {
  createCustomer,
  createSupplier,
  createWorker,
  deactivateCustomer,
  deactivateSupplier,
  deactivateWorker,
  listCustomers,
  listSuppliers,
  listWorkers,
  updateCustomer,
  updateSupplier,
  updateWorker,
} from '../lib/api';

const tabs = [
  { id: 'customers', label: 'Clientes', singular: 'cliente', icon: UsersRound },
  { id: 'suppliers', label: 'Proveedores', singular: 'proveedor', icon: Truck },
  { id: 'workers', label: 'Trabajadores', singular: 'trabajador', icon: BriefcaseBusiness },
];

const emptyForm = { name: '', phone: '' };

export default function ContactsPage() {
  const { canWork } = useOutletContext();
  const [activeTab, setActiveTab] = useState('customers');
  const [search, setSearch] = useState('');
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [toast, setToast] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const active = tabs.find((tab) => tab.id === activeTab);
  const ActiveIcon = active.icon;

  const loaders = { customers: listCustomers, suppliers: listSuppliers, workers: listWorkers };
  const creators = { customers: createCustomer, suppliers: createSupplier, workers: createWorker };
  const updaters = { customers: updateCustomer, suppliers: updateSupplier, workers: updateWorker };
  const deactivators = { customers: deactivateCustomer, suppliers: deactivateSupplier, workers: deactivateWorker };

  const loadRecords = useCallback(() => {
    let mounted = true;
    setLoading(true);
    setError('');
    loaders[activeTab]({ search, page: 1, limit: 100 })
      .then((result) => { if (mounted) setRecords(result.data || []); })
      .catch((loadError) => { if (mounted) setError(loadError.message); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [activeTab, search]);

  useEffect(() => loadRecords(), [loadRecords]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setFormError('');
    setModalOpen(true);
  }

  function changeTab(tabId) {
    setActiveTab(tabId);
    setSearch('');
  }

  function openEdit(record) {
    setEditing(record);
    setForm({ name: record.name || '', phone: record.phone || '' });
    setFormError('');
    setModalOpen(true);
  }

  async function save(event) {
    event.preventDefault();
    if (!form.name.trim()) { setFormError('Escribe el nombre para continuar.'); return; }
    setFormError('');
    setSaving(true);
    try {
      if (editing) await updaters[activeTab](editing.id, form);
      else await creators[activeTab](form);
      setModalOpen(false);
      setToast(editing ? 'Contacto actualizado.' : 'Contacto agregado.');
      loadRecords();
      window.setTimeout(() => setToast(''), 2600);
    } catch (saveError) { setFormError(saveError.message); }
    finally { setSaving(false); }
  }

  async function deactivate(record) {
    if (!window.confirm(`¿Deseas ocultar a ${record.name} de la lista?`)) return;
    try {
      await deactivators[activeTab](record.id);
      setToast('Registro archivado.');
      loadRecords();
      window.setTimeout(() => setToast(''), 2600);
    } catch (actionError) { setError(actionError.message); }
  }

  return (
    <div className="page-stack">
      <section className="page-heading">
        <div>
          <span className="eyebrow">Personas relacionadas</span>
          <h2>Contactos</h2>
          <p>Clientes, proveedores y trabajadores en un solo lugar.</p>
        </div>
        <button className="button button-primary" type="button" disabled={!canWork} onClick={openCreate}>
          <Plus size={18} aria-hidden="true" /> Agregar contacto
        </button>
      </section>

      <section className="tab-list" aria-label="Tipo de contacto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button className={'tab-button' + (activeTab === tab.id ? ' is-active' : '')} type="button" key={tab.id} aria-pressed={activeTab === tab.id} onClick={() => changeTab(tab.id)}>
              <Icon size={18} aria-hidden="true" /> {tab.label}
            </button>
          );
        })}
      </section>

      <section className="toolbar panel">
        <label className="search-field">
          <Search size={18} aria-hidden="true" />
          <span className="sr-only">Buscar contactos</span>
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={'Buscar ' + active.label.toLowerCase()} />
        </label>
        <button className="button button-ghost" type="button" onClick={loadRecords} aria-label="Actualizar contactos">
          <RefreshCw size={17} aria-hidden="true" /> Actualizar
        </button>
      </section>

      <section className="panel content-panel">
        <PageState loading={loading} error={error} onRetry={loadRecords} />
        {!loading && !error && records.length === 0 && (
          <EmptyState
            icon={activeTab === 'customers' ? UserRound : ActiveIcon}
            title={search ? 'No encontramos resultados' : 'Todavía no hay ' + active.label.toLowerCase()}
            description={search ? 'Prueba con otro nombre o limpia la búsqueda.' : 'Agrega el primer ' + active.singular + ' para comenzar a organizar la información.'}
            actionLabel={!search && canWork ? 'Agregar ' + active.singular : undefined}
            onAction={!search ? openCreate : undefined}
          />
        )}
        {!loading && !error && records.length > 0 && (
          <div className="data-list" aria-label={active.label}>
            {records.map((record) => (
              <article className="data-row" key={record.id}>
                <div className="data-row-main"><strong>{record.name}</strong><span>{record.phone || 'Sin teléfono registrado'}</span></div>
                <div className="data-row-actions">
                  <button className="icon-button" type="button" aria-label={`Editar ${record.name}`} disabled={!canWork} onClick={() => openEdit(record)}><Edit3 size={17} aria-hidden="true" /></button>
                  <button className="icon-button danger-button" type="button" aria-label={`Archivar ${record.name}`} disabled={!canWork} onClick={() => deactivate(record)}><Trash2 size={17} aria-hidden="true" /></button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <Toast message={toast} />
      <Modal open={modalOpen} title={(editing ? 'Editar ' : 'Agregar ') + active.singular} description="Puedes actualizar estos datos cuando lo necesites." onClose={() => setModalOpen(false)}>
        <form className="modal-form" onSubmit={save}>
          <label className="field"><span>Nombre completo o razón social</span><input autoFocus value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
          <label className="field"><span>Teléfono (opcional)</span><input type="tel" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} placeholder="Ej. 300 000 0000" /></label>
          <FormError message={formError} />
          <div className="modal-actions"><button className="button button-ghost" type="button" onClick={() => setModalOpen(false)}>Cancelar</button><button className="button button-primary" type="submit" disabled={saving}>{saving ? 'Guardando…' : editing ? 'Guardar cambios' : 'Agregar contacto'}</button></div>
        </form>
      </Modal>
    </div>
  );
}
