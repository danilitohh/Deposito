import { useCallback, useEffect, useState } from 'react';
import { ClipboardList, Edit3, FileText, Plus, Search, ShoppingCart, Trash2 } from 'lucide-react';
import { NavLink, useNavigate, useOutletContext } from 'react-router-dom';
import { EmptyState } from '../components/Layout';
import { PageState, Toast } from '../components/Modal';
import ReceiptModal from '../components/ReceiptModal';
import { downloadReceiptPdf, openReceiptForPrinting } from '../lib/receipt';
import { getSale, listSales, voidSale } from '../lib/api';

function cop(value) {
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(value || 0));
}

export default function SalesPage() {
  const { canWork } = useOutletContext();
  const navigate = useNavigate();
  const [sales, setSales] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [receiptLoadingId, setReceiptLoadingId] = useState('');
  const [receiptAction, setReceiptAction] = useState('');
  const [receiptError, setReceiptError] = useState('');

  const loadSales = useCallback(() => {
    let mounted = true;
    setLoading(true);
    setError('');
    listSales({ search, status, page: 1, limit: 100 })
      .then((result) => { if (mounted) setSales(result.data || []); })
      .catch((loadError) => { if (mounted) setError(loadError.message); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [search, status]);

  useEffect(() => loadSales(), [loadSales]);

  async function cancelSale(sale) {
    if (!window.confirm(`¿Anular la venta #${sale.receipt_number}? Esta acción conserva el historial y devuelve el stock.`)) return;
    try {
      await voidSale(sale.id, 'Anulación solicitada desde ventas');
      setToast('Venta anulada y existencias devueltas.');
      loadSales();
      window.setTimeout(() => setToast(''), 3000);
    } catch (actionError) { setError(actionError.message); }
  }

  async function showReceipt(sale) {
    setReceiptLoadingId(sale.id);
    setReceiptError('');
    try {
      setReceipt(await getSale(sale.id));
      setReceiptOpen(true);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setReceiptLoadingId('');
    }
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

  return (
    <div className="page-stack">
      <section className="page-heading">
        <div><span className="eyebrow">Operación diaria</span><h2>Ventas</h2><p>Consulta, edita o anula ventas sin perder el historial.</p></div>
        <NavLink className={'button button-primary' + (!canWork ? ' is-disabled' : '')} to={canWork ? '/ventas/nueva' : '/ventas'} aria-disabled={!canWork}><Plus size={18} aria-hidden="true" /> Registrar venta</NavLink>
      </section>

      <section className="toolbar panel">
        <label className="search-field"><Search size={18} aria-hidden="true" /><span className="sr-only">Buscar ventas</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por número de comprobante" /></label>
        <select className="toolbar-select" value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filtrar ventas por estado"><option value="ALL">Todas</option><option value="ACTIVE">Activas</option><option value="VOIDED">Anuladas</option></select>
      </section>

      <section className="panel content-panel">
        <PageState loading={loading} error={error} onRetry={loadSales} />
        {!loading && !error && sales.length === 0 && <EmptyState icon={ShoppingCart} title="Todavía no hay ventas" description="Las ventas registradas aparecerán aquí con su cliente, total, pagos y estado." actionLabel={canWork ? 'Registrar la primera venta' : undefined} onAction={() => navigate('/ventas/nueva')} />}
        {!loading && !error && sales.length > 0 && (
          <div className="data-list" aria-label="Ventas registradas">
            {sales.map((sale) => (
              <article className="data-row sale-row" key={sale.id}>
                <div className="data-row-main"><strong>Venta #{sale.receipt_number}</strong><span>{sale.customers?.name || 'Cliente'} · {sale.operation_date}</span></div>
                <div className="sale-total"><strong>{cop(sale.total)}</strong><span className={`status-badge status-${sale.status.toLowerCase()}`}>{sale.status === 'VOIDED' ? 'Anulada' : sale.payment_status === 'FIADO' ? 'Fiado' : sale.payment_status === 'PARCIAL' ? 'Pago parcial' : 'Contado'}</span></div>
                <div className="data-row-actions">
                  <button className="button button-secondary button-small receipt-list-button" type="button" aria-label={`Abrir recibo de la venta ${sale.receipt_number}`} disabled={!canWork || receiptLoadingId === sale.id} onClick={() => showReceipt(sale)}><FileText size={16} aria-hidden="true" /> {receiptLoadingId === sale.id ? 'Cargando…' : 'Recibo'}</button>
                  {sale.status === 'ACTIVE' && <button className="icon-button" type="button" aria-label={`Editar venta ${sale.receipt_number}`} disabled={!canWork} onClick={() => navigate(`/ventas/${sale.id}/editar`)}><Edit3 size={17} aria-hidden="true" /></button>}
                  {sale.status === 'ACTIVE' && <button className="icon-button danger-button" type="button" aria-label={`Anular venta ${sale.receipt_number}`} disabled={!canWork} onClick={() => cancelSale(sale)}><Trash2 size={17} aria-hidden="true" /></button>}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
      <Toast message={toast} />
      <ReceiptModal
        open={receiptOpen}
        receipt={receipt}
        busyAction={receiptAction}
        error={receiptError}
        onClose={() => { setReceiptOpen(false); setReceipt(null); }}
        onDownload={() => runReceiptAction('download')}
        onPrint={() => runReceiptAction('print')}
      />
    </div>
  );
}
