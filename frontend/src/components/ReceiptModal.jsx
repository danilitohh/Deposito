import { CheckCircle2, Download, Printer } from 'lucide-react';
import Modal, { FormError } from './Modal';
import { formatReceiptCurrency, formatReceiptDate, getReceiptItems } from '../lib/receipt';

function customerFromReceipt(receipt) {
  return receipt?.customers || receipt?.customer || {};
}

export default function ReceiptModal({
  open,
  receipt,
  busyAction,
  error,
  onClose,
  onDownload,
  onPrint,
}) {
  if (!receipt) return null;

  const customer = customerFromReceipt(receipt);
  const items = getReceiptItems(receipt);
  const visibleItems = items.slice(0, 5);

  return (
    <Modal
      open={open}
      title="Venta registrada"
      description="Tu recibo está listo. Puedes descargarlo en PDF o abrirlo para imprimirlo."
      onClose={onClose}
    >
      <div className="receipt-success-heading">
        <CheckCircle2 size={22} aria-hidden="true" />
        <div>
          <strong>Recibo #{receipt.receipt_number || '—'}</strong>
          <span>La venta quedó guardada correctamente.</span>
        </div>
      </div>

      <div className="receipt-preview" aria-label="Resumen del recibo">
        <div className="receipt-preview-brand">
          <img src="/branding/logo.png" alt="Depósito Lay" />
          <div><strong>DEPOSITO LA Y</strong><span>Todo para la construcción</span></div>
        </div>
        <div className="receipt-preview-meta">
          <span><strong>Cliente</strong>{customer.name || '—'}</span>
          <span><strong>Fecha</strong>{formatReceiptDate(receipt.operation_date)}</span>
        </div>
        <div className="receipt-preview-items">
          {visibleItems.map((item, index) => (
            <div key={`${item.description}-${index}`}>
              <span>{item.quantity} · {item.description}</span>
              <strong>{formatReceiptCurrency(item.total)}</strong>
            </div>
          ))}
          {items.length > visibleItems.length && <small>+ {items.length - visibleItems.length} productos más</small>}
        </div>
        <div className="receipt-preview-total"><span>Total</span><strong>{formatReceiptCurrency(receipt.total)}</strong></div>
      </div>

      <FormError message={error} />
      <div className="modal-actions receipt-actions">
        <button className="button button-secondary" type="button" onClick={onDownload} disabled={Boolean(busyAction)}>
          <Download size={17} aria-hidden="true" /> {busyAction === 'download' ? 'Preparando…' : 'Descargar PDF'}
        </button>
        <button className="button button-primary" type="button" onClick={onPrint} disabled={Boolean(busyAction)}>
          <Printer size={17} aria-hidden="true" /> {busyAction === 'print' ? 'Abriendo…' : 'Imprimir recibo'}
        </button>
      </div>
      <button className="button button-ghost receipt-close-action" type="button" onClick={onClose}>Volver a ventas</button>
    </Modal>
  );
}
