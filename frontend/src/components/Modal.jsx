import { useEffect, useLayoutEffect, useRef } from 'react';
import { X } from 'lucide-react';

export default function Modal({ open, title, description, onClose, children }) {
  const onCloseRef = useRef(onClose);
  const lastFocusedControlRef = useRef(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return undefined;

    const closeOnEscape = (event) => {
      if (event.key === 'Escape') onCloseRef.current?.();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [open]);

  useLayoutEffect(() => {
    if (!open) {
      lastFocusedControlRef.current = null;
      return;
    }

    const control = lastFocusedControlRef.current;
    if (control?.isConnected && document.activeElement !== control) control.focus();
  });

  function rememberFormControl(event) {
    const element = event.target;
    if (element.matches?.('input, select, textarea')) lastFocusedControlRef.current = element;
  }

  if (!open) return null;

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" onFocusCapture={rememberFormControl}>
        <div className="modal-heading">
          <div>
            <h2 id="modal-title">{title}</h2>
            {description && <p>{description}</p>}
          </div>
          <button
            className="icon-button"
            type="button"
            aria-label="Cerrar ventana"
            tabIndex={-1}
            data-modal-close="true"
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

export function FormError({ message }) {
  if (!message) return null;
  return <div className="form-error" role="alert">{message}</div>;
}

export function PageState({ loading, error, onRetry }) {
  if (loading) return <div className="loading-state" role="status">Cargando información…</div>;
  if (!error) return null;
  return (
    <div className="error-state" role="alert">
      <strong>No pudimos cargar esta información.</strong>
      <span>{error}</span>
      {onRetry && <button className="button button-secondary" type="button" onClick={onRetry}>Intentar de nuevo</button>}
    </div>
  );
}

export function Toast({ message, tone = 'success' }) {
  if (!message) return null;
  return <div className={`toast toast-${tone}`} role="status">{message}</div>;
}
