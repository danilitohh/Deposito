import { useCallback, useEffect, useState } from 'react';
import { BarChart3, CalendarDays, Download, Printer, RefreshCw } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { MetricCard } from '../components/Layout';
import { FormError, PageState } from '../components/Modal';
import { getReportSummary } from '../lib/api';
import { downloadReportPdf, openReportForPrinting } from '../lib/report';

function cop(value) {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(value || 0));
}

function monthStart() {
  const date = new Date();
  return new Date(date.getFullYear(), date.getMonth(), 1).toISOString().slice(0, 10);
}

const today = new Date().toISOString().slice(0, 10);

export default function ReportsPage() {
  const { canWork } = useOutletContext();
  const [dates, setDates] = useState({ start_date: monthStart(), end_date: today });
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reportAction, setReportAction] = useState('');
  const [reportActionError, setReportActionError] = useState('');

  const loadReport = useCallback(() => {
    setLoading(true);
    setError('');
    getReportSummary(dates)
      .then(setReport)
      .catch((loadError) => setError(loadError.message))
      .finally(() => setLoading(false));
  }, [dates]);

  useEffect(() => { loadReport(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function runReportAction(action) {
    setReportAction(action);
    setReportActionError('');
    try {
      if (action === 'download') await downloadReportPdf(report);
      if (action === 'print') await openReportForPrinting(report);
    } catch (actionError) {
      setReportActionError(actionError.message || 'No pudimos preparar el reporte.');
    } finally {
      setReportAction('');
    }
  }

  return (
    <div className="page-stack">
      <section className="page-heading"><div><span className="eyebrow">Lectura del negocio</span><h2>Reportes</h2><p>Compara ventas, compras y gastos en un periodo elegido.</p></div><BarChart3 size={56} className="page-heading-mark" strokeWidth={1.25} aria-hidden="true" /></section>
      <section className="panel report-filter"><div className="form-grid"><label className="field"><span>Desde</span><span className="input-with-icon"><CalendarDays size={17} aria-hidden="true" /><input type="date" value={dates.start_date} onChange={(event) => setDates({ ...dates, start_date: event.target.value })} /></span></label><label className="field"><span>Hasta</span><span className="input-with-icon"><CalendarDays size={17} aria-hidden="true" /><input type="date" value={dates.end_date} onChange={(event) => setDates({ ...dates, end_date: event.target.value })} /></span></label></div><div className="report-filter-actions"><button className="button button-primary" type="button" disabled={!canWork || loading} onClick={loadReport}><RefreshCw size={17} aria-hidden="true" /> Actualizar reporte</button><button className="button button-secondary" type="button" disabled={!canWork || loading || !report || Boolean(reportAction)} onClick={() => runReportAction('download')}><Download size={17} aria-hidden="true" /> {reportAction === 'download' ? 'Preparando…' : 'Descargar PDF'}</button><button className="button button-secondary" type="button" disabled={!canWork || loading || !report || Boolean(reportAction)} onClick={() => runReportAction('print')}><Printer size={17} aria-hidden="true" /> {reportAction === 'print' ? 'Preparando…' : 'Imprimir reporte'}</button></div></section>
      <FormError message={reportActionError} />
      <PageState loading={loading} error={error} onRetry={loadReport} />
      {!loading && !error && report && <><section className="metrics-grid"><MetricCard label="Ventas" value={cop(report.sales)} detail={`${report.salesCount} operaciones activas`} icon={BarChart3} tone="red" /><MetricCard label="Compras" value={cop(report.purchases)} detail="Entradas del periodo" icon={BarChart3} tone="steel" /><MetricCard label="Gastos" value={cop(report.expenses)} detail="Salidas registradas" icon={BarChart3} tone="neutral" /><MetricCard label="Resultado bruto" value={cop(report.grossResult)} detail="Ventas - compras - gastos" icon={BarChart3} tone="dark" /></section><section className="panel report-note"><strong>Periodo consultado</strong><span>{report.startDate} a {report.endDate}</span><p>Este resultado es una lectura operativa. No reemplaza una contabilidad formal ni incluye ajustes externos al sistema.</p></section></>}
    </div>
  );
}
