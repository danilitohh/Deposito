import { useEffect, useState } from 'react';
import { Check, Save, Settings2 } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { FormError, PageState, Toast } from '../components/Modal';
import { getSettings, listUnits, updateSettings } from '../lib/api';

export default function SettingsPage() {
  const { canWork } = useOutletContext();
  const [settings, setSettings] = useState({ business_name: '', timezone: 'America/Bogota' });
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [toast, setToast] = useState('');

  useEffect(() => {
    let mounted = true;
    Promise.all([getSettings(), listUnits()]).then(([current, unitResult]) => {
      if (!mounted) return;
      setSettings({ business_name: current.business_name || '', timezone: current.timezone || 'America/Bogota' });
      setUnits(unitResult.data || []);
    }).catch((loadError) => { if (mounted) setError(loadError.message); }).finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);

  async function save(event) {
    event.preventDefault();
    if (!settings.business_name.trim() || !settings.timezone.trim()) { setFormError('Completa el nombre y la zona horaria.'); return; }
    setFormError('');
    try {
      await updateSettings(settings);
      setToast('Configuración guardada.');
      window.setTimeout(() => setToast(''), 2600);
    } catch (saveError) { setFormError(saveError.message); }
  }

  if (loading) return <PageState loading />;
  if (error) return <PageState error={error} />;

  return (
    <div className="page-stack">
      <section className="page-heading"><div><span className="eyebrow">Preferencias del depósito</span><h2>Configuración</h2><p>Define el nombre y consulta las unidades disponibles para tus productos.</p></div><Settings2 size={56} className="page-heading-mark" strokeWidth={1.25} aria-hidden="true" /></section>
      <section className="settings-grid">
        <form className="panel form-panel" onSubmit={save}><div className="form-section"><div className="form-section-heading"><span className="step-number"><Settings2 size={15} aria-hidden="true" /></span><div><h3>Datos generales</h3><p>La moneda de trabajo es COP y la zona horaria del negocio es editable.</p></div></div><label className="field"><span>Nombre del negocio</span><input value={settings.business_name} onChange={(event) => setSettings({ ...settings, business_name: event.target.value })} /></label><label className="field"><span>Zona horaria</span><select value={settings.timezone} onChange={(event) => setSettings({ ...settings, timezone: event.target.value })}><option value="America/Bogota">Colombia (America/Bogota)</option><option value="America/Lima">Perú (America/Lima)</option><option value="America/Guayaquil">Ecuador (America/Guayaquil)</option></select></label><FormError message={formError} /><button className="button button-primary" type="submit" disabled={!canWork}><Save size={17} aria-hidden="true" /> Guardar configuración</button></div></form>
        <section className="panel units-panel"><div className="section-heading"><div><span className="eyebrow">Catálogo base</span><h2>Unidades</h2></div><Check size={20} aria-hidden="true" /></div><div className="unit-list">{units.map((unit) => <div className="unit-row" key={unit.id}><strong>{unit.name}</strong><span>{unit.symbol} · hasta {unit.decimal_places} decimales</span></div>)}</div></section>
      </section>
      <Toast message={toast} />
    </div>
  );
}
