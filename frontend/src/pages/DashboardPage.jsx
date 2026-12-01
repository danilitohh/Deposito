import { useEffect, useState } from 'react';
import { NavLink, useOutletContext } from 'react-router-dom';
import {
  ArrowUpRight,
  Boxes,
  ChartNoAxesCombined,
  ClipboardList,
  PackagePlus,
  ReceiptText,
  ShoppingCart,
  UserRoundPlus,
} from 'lucide-react';
import { ActionTile, EmptyState, MetricCard } from '../components/Layout';
import { getDashboardActivity, getDashboardSummary } from '../lib/api';

const emptySummary = {
  salesToday: 0,
  customerBalance: 0,
  lowStockProducts: 0,
  pendingSupplierBalance: 0,
};

function formatCop(value) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(value || 0);
}

export default function DashboardPage() {
  const { canWork, online, serverAvailable } = useOutletContext();
  const [summary, setSummary] = useState(emptySummary);
  const [activity, setActivity] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    Promise.all([getDashboardSummary(), getDashboardActivity()])
      .then(([data, activityResult]) => {
        if (!mounted) return;
        setSummary({ ...emptySummary, ...data });
        setActivity(activityResult.data || []);
      })
      .catch(() => {
        if (mounted) {
          setSummary(emptySummary);
          setActivity([]);
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div className="page-stack">
      <section className="welcome-section">
        <div>
          <span className="eyebrow">Resumen de hoy</span>
          <h2>Una vista clara de tu depósito.</h2>
          <p>
            Registra cada movimiento con calma y encuentra la información cuando
            la necesites.
          </p>
        </div>
        <div className="welcome-mark" aria-hidden="true">
          <ChartNoAxesCombined size={54} strokeWidth={1.25} />
        </div>
      </section>

      {!canWork && (
        <div className="connection-note" role="status">
          <ClipboardList size={18} aria-hidden="true" />
          <span>
            {!online
              ? 'Conecta el sistema a internet para consultar y registrar información.'
              : !serverAvailable
                ? 'El servidor del sistema no está disponible todavía. Intenta recargar en unos segundos.'
                : 'El sistema está verificando la conexión.'}
          </span>
        </div>
      )}

      <section className="metrics-grid" aria-label="Resumen del depósito">
        <MetricCard
          label="Ventas de hoy"
          value={loading ? '...' : formatCop(summary.salesToday)}
          detail="Total vendido hoy"
          icon={ShoppingCart}
          tone="red"
        />
        <MetricCard
          label="Por cobrar"
          value={loading ? '...' : formatCop(summary.customerBalance)}
          detail="Saldo de clientes"
          icon={ReceiptText}
          tone="dark"
        />
        <MetricCard
          label="Stock bajo"
          value={loading ? '...' : summary.lowStockProducts + ' productos'}
          detail="Revisar existencias"
          icon={Boxes}
          tone="steel"
        />
        <MetricCard
          label="Por pagar"
          value={loading ? '...' : formatCop(summary.pendingSupplierBalance)}
          detail="Saldo con proveedores"
          icon={ChartNoAxesCombined}
          tone="neutral"
        />
      </section>

      <section className="section-block">
        <div className="section-heading">
          <div>
            <span className="eyebrow">Acciones frecuentes</span>
            <h2>¿Qué necesitas registrar?</h2>
          </div>
        </div>
        <div className="action-grid">
          <ActionTile
            to="/ventas/nueva"
            icon={ShoppingCart}
            title="Registrar venta"
            description="Vende y actualiza el inventario"
          />
          <ActionTile
            to="/inventario"
            icon={PackagePlus}
            title="Agregar producto"
            description="Organiza tus existencias"
          />
          <ActionTile
            to="/contactos"
            icon={UserRoundPlus}
            title="Agregar contacto"
            description="Cliente, proveedor o trabajador"
          />
        </div>
      </section>

      <section className="dashboard-lower-grid">
        <article className="panel panel-activity">
          <div className="section-heading">
            <div>
              <span className="eyebrow">Seguimiento</span>
              <h2>Actividad reciente</h2>
            </div>
            <NavLink className="text-link" to="/ventas">
              Ver ventas <ArrowUpRight size={16} aria-hidden="true" />
            </NavLink>
          </div>
          {activity.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="Todavía no hay movimientos"
              description="Cuando registres una venta, compra o gasto, aparecerá aquí."
            />
          ) : (
            <div className="activity-list">
              {activity.map((sale) => (
                <div className="activity-row" key={sale.id}>
                  <span className="activity-dot" aria-hidden="true" />
                  <div><strong>Venta #{sale.receipt_number}</strong><span>{sale.customers?.name || 'Cliente'} · {sale.operation_date}</span></div>
                  <strong>{formatCop(sale.total)}</strong>
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="panel panel-tip">
          <span className="eyebrow">Una ayuda rápida</span>
          <h2>Registra primero tus productos.</h2>
          <p>
            Con el catálogo listo, las ventas podrán descontar existencias y
            mostrarte cuándo necesitas reponer.
          </p>
          <NavLink className="button button-secondary" to="/inventario">
            Abrir inventario <ArrowUpRight size={17} aria-hidden="true" />
          </NavLink>
        </article>
      </section>
    </div>
  );
}
