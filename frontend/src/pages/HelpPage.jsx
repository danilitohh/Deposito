import { CircleHelp, Compass, ShieldCheck } from 'lucide-react';
import { NavLink } from 'react-router-dom';

const steps = [
  ['1', 'Crea tus contactos', 'Agrega clientes y proveedores antes de registrar operaciones.'],
  ['2', 'Organiza el inventario', 'Define unidad, costo, precio y mínimo de cada producto.'],
  ['3', 'Registra movimientos', 'Ventas y compras actualizan existencias automáticamente.'],
  ['4', 'Revisa tus reportes', 'Consulta saldos, gastos y resultado por periodo.'],
];

export default function HelpPage() {
  return (
    <div className="page-stack">
      <section className="page-heading"><div><span className="eyebrow">Guía rápida</span><h2>Ayuda</h2><p>Un recorrido sencillo para trabajar en Depósito Lay.</p></div><CircleHelp size={56} className="page-heading-mark" strokeWidth={1.25} aria-hidden="true" /></section>
      <section className="help-grid">{steps.map(([number, title, description]) => <article className="panel help-card" key={number}><span className="step-number">{number}</span><h3>{title}</h3><p>{description}</p></article>)}</section>
      <section className="panel panel-tip help-tip"><ShieldCheck size={24} aria-hidden="true" /><div><h3>Un sistema privado y conectado</h3><p>Este enlace es privado y la aplicación necesita internet para consultar y guardar información. Si aparece “Sin conexión”, espera a que vuelva el servicio antes de reintentar.</p><NavLink className="text-link" to="/">Volver al inicio <Compass size={16} aria-hidden="true" /></NavLink></div></section>
    </div>
  );
}
