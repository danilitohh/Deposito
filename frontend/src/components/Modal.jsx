import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export default function Modal({ open, title, description, onClose, children }) {
  const modalRef = useRef(null);
  const closeButtonRef = useRef(null);
  const previousFocusRef = useRef(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) {
      if (previousFocusRef.current?.isConnected) previousFocusRef.current.focus();
      previousFocusRef.current = null;
      return undefined;
    }

    previousFocusRef.current = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;

    const firstControl = modalRef.current?.querySelector(
      'form input:not([disabled]), form select:not([disabled]), form textarea:not([disabled]), form button:not([disabled])',
    );
    (firstControl || closeButtonRef.current)?.focus();

    const closeOnEscape = (event) => {
      if (event.key === 'Escape') onCloseRef.current?.();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [open]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section ref={modalRef} className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal-heading">
          <div>
            <h2 id="modal-title">{title}</h2>
            {description && <p>{description}</p>}
          </div>
          <button
            ref={closeButtonRef}
            className="icon-button"
            type="button"
            aria-label="Cerrar ventana"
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
