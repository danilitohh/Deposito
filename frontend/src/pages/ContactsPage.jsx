import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { BriefcaseBusiness, Plus, Search, Truck, UserRound, UsersRound } from 'lucide-react';
import { EmptyState } from '../components/Layout';

const tabs = [
  { id: 'customers', label: 'Clientes', singular: 'cliente', icon: UsersRound },
  { id: 'suppliers', label: 'Proveedores', singular: 'proveedor', icon: Truck },
  { id: 'workers', label: 'Trabajadores', singular: 'trabajador', icon: BriefcaseBusiness },
];

export default function ContactsPage() {
  const { canWork } = useOutletContext();
  const [activeTab, setActiveTab] = useState('customers');
  const active = tabs.find((tab) => tab.id === activeTab);
  const ActiveIcon = active.icon;

  return (
    <div className="page-stack">
      <section className="page-heading">
        <div>
          <span className="eyebrow">Personas relacionadas</span>
          <h2>Contactos</h2>
          <p>Clientes, proveedores y trabajadores en un solo lugar.</p>
        </div>
        <button className="button button-primary" type="button" disabled={!canWork}>
          <Plus size={18} aria-hidden="true" />
          Agregar contacto
        </button>
      </section>

      <section className="tab-list" aria-label="Tipo de contacto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              className={'tab-button' + (activeTab === tab.id ? ' is-active' : '')}
              type="button"
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
            >
              <Icon size={18} aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </section>

      <section className="toolbar panel">
        <label className="search-field">
          <Search size={18} aria-hidden="true" />
          <span className="sr-only">Buscar contactos</span>
          <input
            type="search"
            placeholder={'Buscar ' + active.label.toLowerCase()}
          />
        </label>
      </section>

      <section className="panel content-panel">
        <EmptyState
          icon={activeTab === 'customers' ? UserRound : ActiveIcon}
          title={'Todavía no hay ' + active.label.toLowerCase()}
          description={
            'Agrega el primer registro para comenzar a organizar tus ' +
            active.label.toLowerCase() +
            '.'
          }
          actionLabel={canWork ? 'Agregar ' + active.singular : undefined}
        />
      </section>
    </div>
  );
}
