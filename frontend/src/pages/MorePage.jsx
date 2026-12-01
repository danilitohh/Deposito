import { NavLink } from 'react-router-dom';
import {
  ChartNoAxesCombined,
  CircleHelp,
  ReceiptText,
  Settings2,
  Truck,
  WalletCards,
} from 'lucide-react';
import { ActionTile } from '../components/Layout';

export default function MorePage() {
  return (
    <div className="page-stack">
      <section className="page-heading">
        <div>
          <span className="eyebrow">Más herramientas</span>
          <h2>Otros módulos</h2>
          <p>Accede a compras, gastos, reportes y configuración.</p>
        </div>
      </section>

      <section className="action-grid action-grid-wide">
        <ActionTile
          to="/compras"
          icon={Truck}
          title="Compras"
          description="Registra entradas y saldos de proveedores"
        />
        <ActionTile
          to="/gastos"
          icon={WalletCards}
          title="Gastos"
          description="Arriendo, servicios, transporte y otros"
        />
        <ActionTile
          to="/cartera"
          icon={WalletCards}
          title="Cartera"
          description="Registra cobros y pagos pendientes"
        />
        <ActionTile
          to="/reportes"
          icon={ChartNoAxesCombined}
          title="Reportes"
          description="Consulta ganancias y pérdidas por periodo"
        />
        <ActionTile
          to="/ventas"
          icon={ReceiptText}
          title="Comprobantes"
          description="Revisa los comprobantes internos"
        />
        <ActionTile
          to="/configuracion"
          icon={Settings2}
          title="Configuración"
          description="Ajusta moneda, unidades y preferencias"
        />
        <NavLink className="action-tile action-tile-muted" to="/ayuda" aria-label="Ayuda: conoce cómo usar el sistema">
          <span className="action-tile-icon">
            <CircleHelp size={21} aria-hidden="true" />
          </span>
          <span className="action-tile-copy">
            <strong>Ayuda</strong>
            <span>Conoce cómo usar el sistema</span>
          </span>
          <span className="action-tile-arrow" aria-hidden="true">↗</span>
        </NavLink>
      </section>
    </div>
  );
}
