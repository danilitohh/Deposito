import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Boxes,
  CircleHelp,
  LayoutDashboard,
  MoreHorizontal,
  PackagePlus,
  ReceiptText,
  RefreshCw,
  Settings2,
  ShoppingCart,
  Truck,
  UsersRound,
  WalletCards,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { getHealth } from '../lib/api';

const primaryNavigation = [
  { to: '/', label: 'Inicio', icon: LayoutDashboard },
  { to: '/ventas', label: 'Ventas', icon: ShoppingCart },
  { to: '/inventario', label: 'Inventario', icon: Boxes },
  { to: '/contactos', label: 'Contactos', icon: UsersRound },
  { to: '/mas', label: 'Más', icon: MoreHorizontal },
];

function NavigationItem({ item, mobile = false }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.to === '/'}
      className={({ isActive }) =>
        [
          'navigation-item',
          isActive ? 'is-active' : '',
          mobile ? 'is-mobile' : '',
        ]
          .filter(Boolean)
          .join(' ')
      }
    >
      <Icon aria-hidden="true" size={mobile ? 20 : 19} strokeWidth={1.9} />
      <span>{item.label}</span>
    </NavLink>
  );
}

function ConnectionStatus({ online, serverAvailable, checking }) {
  if (checking) {
    return (
      <span className="connection-status is-checking">
        <RefreshCw size={15} aria-hidden="true" />
        Verificando conexión
      </span>
    );
  }

  if (!online) {
    return (
      <span className="connection-status is-offline">
        <WifiOff size={15} aria-hidden="true" />
        Sin conexión
      </span>
    );
  }

  if (!serverAvailable) {
    return (
      <span className="connection-status is-offline">
        <WifiOff size={15} aria-hidden="true" />
        Servidor no disponible
      </span>
    );
  }

  return (
    <span className="connection-status is-online">
      <Wifi size={15} aria-hidden="true" />
      Conectado
    </span>
  );
}

function OfflineBanner() {
  return (
    <div className="offline-banner" role="alert">
      <WifiOff size={18} aria-hidden="true" />
      <div>
        <strong>Necesitas conexión a internet</strong>
        <span>Vuelve a conectarte para consultar o guardar información.</span>
      </div>
    </div>
  );
}

function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="brand-block">
        <img className="brand-logo" src="/branding/logo.png" alt="Depósito Lay" />
        <div className="brand-copy">
          <span className="brand-name">Depósito Lay</span>
          <span className="brand-tagline">Todo para la construcción</span>
        </div>
      </div>

      <nav className="sidebar-navigation" aria-label="Navegación principal">
        <span className="navigation-label">Menú principal</span>
        {primaryNavigation.map((item) => (
          <NavigationItem key={item.to} item={item} />
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="sidebar-help">
          <CircleHelp size={18} aria-hidden="true" />
          <div>
            <strong>¿Necesitas ayuda?</strong>
            <span>Consulta las opciones del sistema.</span>
          </div>
        </div>
        <span className="sidebar-version">Depósito Lay · COP</span>
      </div>
    </aside>
  );
}

function MobileHeader({ online, serverAvailable, checking }) {
  return (
    <header className="mobile-header">
      <div className="mobile-brand">
        <img src="/branding/logo.png" alt="Depósito Lay" />
        <span>Depósito Lay</span>
      </div>
      <ConnectionStatus
        online={online}
        serverAvailable={serverAvailable}
        checking={checking}
      />
    </header>
  );
}

function MobileNavigation() {
  return (
    <nav className="mobile-navigation" aria-label="Navegación móvil">
      {primaryNavigation.map((item) => (
        <NavigationItem key={item.to} item={item} mobile />
      ))}
    </nav>
  );
}

export function AppShell() {
  const [online, setOnline] = useState(navigator.onLine);
  const [checking, setChecking] = useState(true);
  const [serverAvailable, setServerAvailable] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const updateBrowserStatus = () => setOnline(navigator.onLine);
    window.addEventListener('online', updateBrowserStatus);
    window.addEventListener('offline', updateBrowserStatus);
    return () => {
      window.removeEventListener('online', updateBrowserStatus);
      window.removeEventListener('offline', updateBrowserStatus);
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    setChecking(true);
    getHealth()
      .then(() => {
        if (mounted) setServerAvailable(true);
      })
      .catch(() => {
        if (mounted) setServerAvailable(false);
      })
      .finally(() => {
        if (mounted) setChecking(false);
      });
    return () => {
      mounted = false;
    };
  }, [location.pathname]);

  const canWork = online && serverAvailable;

  return (
    <div className="app-frame">
      <Sidebar />
      <div className="app-content">
        <MobileHeader
          online={online}
          serverAvailable={serverAvailable}
          checking={checking}
        />
        <header className="desktop-topbar">
          <div>
            <span className="eyebrow">Administración del depósito</span>
            <h1>Todo en orden, paso a paso.</h1>
          </div>
          <div className="topbar-actions">
            <ConnectionStatus
              online={online}
              serverAvailable={serverAvailable}
              checking={checking}
            />
            <button
              className="button button-primary"
              type="button"
              disabled={!canWork}
              onClick={() => navigate('/ventas/nueva')}
            >
              <ShoppingCart size={18} aria-hidden="true" />
              Registrar venta
            </button>
          </div>
        </header>

        {!online && <OfflineBanner />}

        <main className="main-content">
          <Outlet context={{ canWork, online, serverAvailable }} />
        </main>
        <MobileNavigation />
      </div>
    </div>
  );
}

export function MetricCard({ label, value, detail, icon: Icon, tone = 'neutral' }) {
  return (
    <article className={'metric-card tone-' + tone}>
      <div className="metric-card-heading">
        <span>{label}</span>
        <Icon size={19} aria-hidden="true" />
      </div>
      <strong>{value}</strong>
      <span className="metric-detail">{detail}</span>
    </article>
  );
}

export function EmptyState({ icon: Icon, title, description, actionLabel, onAction }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <Icon size={28} strokeWidth={1.8} aria-hidden="true" />
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      {actionLabel && (
        <button className="button button-secondary" type="button" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ActionTile({ to, icon: Icon, title, description }) {
  return (
    <NavLink className="action-tile" to={to} aria-label={`${title}: ${description}`}>
      <span className="action-tile-icon">
        <Icon size={21} aria-hidden="true" />
      </span>
      <span className="action-tile-copy">
        <strong>{title}</strong>
        <span>{description}</span>
      </span>
      <span className="action-tile-arrow" aria-hidden="true">↗</span>
    </NavLink>
  );
}

export const moduleIcons = {
  purchases: Truck,
  expenses: WalletCards,
  reports: ReceiptText,
  settings: Settings2,
  product: PackagePlus,
};
