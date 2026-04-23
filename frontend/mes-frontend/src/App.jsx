import React, { useState, useEffect, useCallback, lazy, Suspense, useRef, useMemo } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Link,
  Outlet,
  useLocation
} from "react-router-dom";

// ============================================
// IMPORTS DE CONTEXTOS
// ============================================
import { WebSocketProvider, useWebSocket } from "./context/WebSocketContext";
import { EventProvider, useEvent } from "./context/EventContext";
import { RoleProvider, useRole } from "./Routes/RoleContext"; 
import { ProduccionProvider } from "./context/ProduccionContext";

// ============================================
// COMPONENTES DE NAVEGACIÓN Y SEGURIDAD
// ============================================
import RoleBasedMenu from "./routes/RoleBasedMenu"; 
import ProtectedRoute from "./components/ProtectedRoute"; 

import "./App.css";

// ============================================
// LOGIC DE PREFETCH Y LAZY LOADING
// ============================================
const prefetchMap = new Map();

const prefetchRoute = (path, importFn) => {
  if (prefetchMap.has(path)) return;
  prefetchMap.set(path, true);
  const prefetchPromise = importFn();
  prefetchMap.set(`${path}_promise`, prefetchPromise);
  return prefetchPromise;
};

const createPrefetchedLazy = (importFn, routePath) => {
  const Component = lazy(() => {
    prefetchRoute(routePath, importFn);
    return importFn();
  });
  Component.displayName = `Prefetched_${routePath}`;
  return Component;
};

// ============================================
// IMPORTAR PÁGINAS
// ============================================

// Auth
const Login = createPrefetchedLazy(() => import("./pages/Auth/Login"), "/login");
const Unauthorized = createPrefetchedLazy(() => import("./pages/Auth/Unauthorized"), "/unauthorized");

// Dashboard
const Dashboard = createPrefetchedLazy(() => import("./pages/Dashboard/Dashboard"), "/dashboard");
const AtrasosDashboard = createPrefetchedLazy(() => import("./pages/Dashboard/AtrasosDashboard"), "/atrasos");
const PlanSemanal = createPrefetchedLazy(() => import("./pages/Dashboard/PlanSemanal"), "/plan-semanal");
const Configuracion = createPrefetchedLazy(() => import("./pages/Dashboard/Configuracion"), "/configuracion");

// Logistica
const Ordenes = createPrefetchedLazy(() => import("./pages/Logistica/Ordenes"), "/ordenes");
const Recepcion = createPrefetchedLazy(() => import("./pages/Logistica/Recepcion"), "/recepcion");
const BuzonDiseno = createPrefetchedLazy(() => import("./pages/Logistica/BuzonGeneral"), "/buzon-diseno");

// Produccion
const DisenoProduccion = createPrefetchedLazy(() => import("./pages/Produccion/DisenoProduccion"), "/diseno");
const MaquinasSublimado = createPrefetchedLazy(() => import("./pages/Produccion/MaquinasSublimado"), "/sublimado");
const Micelanios = createPrefetchedLazy(() => import("./pages/Produccion/Micelanios"), "/micelanios");
const PlotterLotes = createPrefetchedLazy(() => import("./pages/Produccion/PlotterLotes"), "/plotter");

// Calidad
const CalidadDashboard = createPrefetchedLazy(() => import("./pages/Calidad/CalidadDashboard"), "/calidad");
const FFTTquality = createPrefetchedLazy(() => import("./pages/Calidad/FFTTquality"), "/fftt-quality");

// Reportes
const Reportes = createPrefetchedLazy(() => import("./pages/Reportes/Reportes"), "/reportes");
const ReporteRH = createPrefetchedLazy(() => import("./pages/Reportes/ReporteRH"), "/reporte-rh");
const TrazabilidadLotes = createPrefetchedLazy(() => import("./pages/Reportes/trazabilidad-dashboard/TrazabilidadLotes"), "/trazabilidad");

// Admin
const AdminPanel = createPrefetchedLazy(() => import("./components/Admin/AdminPanel"), "/admin");

// ============================================
// COMPONENTES DE UI Y CARGA
// ============================================
const PremiumLoader = React.memo(() => (
  <div className="premium-loader">
    <div className="loader">
      <div className="loader-circle"></div>
      <div className="loader-circle"></div>
      <div className="loader-circle"></div>
      <p>Cargando Sistema Tegra 2.0</p>
      <div className="loader-progress">
        <div className="loader-progress-bar"></div>
      </div>
      <div className="loader-text">Inicializando módulos...</div>
    </div>
  </div>
));

const SkeletonLoader = React.memo(() => (
  <div className="skeleton-loader">
    <div className="skeleton-header"></div>
    <div className="skeleton-cards">
      {[1, 2, 3].map(i => <div key={i} className="skeleton-card"></div>)}
    </div>
    <div className="skeleton-chart"></div>
  </div>
));

class ErrorBoundary extends React.Component {
  constructor(props) { 
    super(props); 
    this.state = { hasError: false }; 
  }
  
  static getDerivedStateFromError() { 
    return { hasError: true }; 
  }
  
  render() {
    if (this.state.hasError) return (
      <div className="error-premium">
        <div className="error-card">
          <div className="error-icon">⚠️</div>
          <h2>Error al cargar la vista</h2>
          <p>Algo salió mal. Por favor, recarga la aplicación.</p>
          <button onClick={() => window.location.reload()}>Recargar Aplicación</button>
        </div>
      </div>
    );
    return this.props.children;
  }
}

const AccessDenied = React.memo(() => (
  <div className="access-denied-premium">
    <div className="denied-card">
      <div className="denied-icon">🚫</div>
      <h1>Acceso Denegado</h1>
      <p>No tienes permisos suficientes para acceder a esta sección.</p>
      <div className="denied-role">
        Tu rol actual no tiene autorización
      </div>
      <Link to="/dashboard" className="denied-button">Volver al Dashboard</Link>
    </div>
  </div>
));

const RoleBasedRoute = React.memo(({ children, requiredPermissions = [] }) => {
  const { hasModule, loading, user } = useRole();
  const usuario = JSON.parse(localStorage.getItem("usuario"));
  
  if (loading) return <SkeletonLoader />;
  if (!usuario) return <Navigate to="/login" replace />;
  if (user?.rol === 'admin' || usuario?.rol === 'admin') return children;
  
  const hasAccess = requiredPermissions.length === 0 || requiredPermissions.some(perm => hasModule(perm));
  return hasAccess ? children : <AccessDenied />;
});

const WebSocketStatus = React.memo(() => {
  const { connected } = useWebSocket();
  return (
    <div className={`websocket-status ${connected ? 'connected' : 'disconnected'}`}>
      <span className="websocket-dot"></span>
      <span className="websocket-text">{connected ? 'Conectado' : 'Desconectado'}</span>
    </div>
  );
});

// ============================================
// SIDEBAR TOGGLE BUTTON
// ============================================
const SidebarToggle = React.memo(({ isOpen, onClick }) => (
  <button 
    className={`sidebar-toggle-premium ${isOpen ? '' : 'closed'}`}
    onClick={onClick}
  >
    <span className="toggle-icon">{isOpen ? '◀' : '▶'}</span>
  </button>
));

// ============================================
// SCROLL TO TOP BUTTON
// ============================================
const ScrollToTop = React.memo(() => {
  const [visible, setVisible] = useState(false);
  
  useEffect(() => {
    const handleScroll = () => {
      setVisible(window.scrollY > 300);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);
  
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  
  if (!visible) return null;
  
  return (
    <button className="scroll-premium-top" onClick={scrollToTop}>
      ↑
    </button>
  );
});

// ============================================
// NOTIFICATION PANEL (CORREGIDO)
// ============================================
const NotificationPanel = React.memo(() => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('todas');
  const { notificaciones = [], marcarTodasComoLeidas, limpiarNotificaciones, notificacionesNoLeidas } = useEvent();
  
  // Asegurar que notificaciones es un array
  const notificacionesArray = Array.isArray(notificaciones) ? notificaciones : [];
  
  // Obtener notificaciones no leídas - CORREGIDO: llamar a la función si existe
  const obtenerNoLeidas = useCallback(() => {
    if (typeof notificacionesNoLeidas === 'function') {
      return notificacionesNoLeidas();
    }
    // Si no es función, filtrar manualmente
    return notificacionesArray.filter(n => !n.leida);
  }, [notificacionesNoLeidas, notificacionesArray]);
  
  const noLeidas = obtenerNoLeidas();
  const unreadCount = noLeidas.length;
  
  const filteredNotifications = useMemo(() => {
    if (activeTab === 'no_leidas') {
      return noLeidas;
    }
    return notificacionesArray;
  }, [notificacionesArray, noLeidas, activeTab]);
  
  const handleClearAll = () => {
    if (activeTab === 'no_leidas' && noLeidas.length > 0) {
      if (typeof marcarTodasComoLeidas === 'function') {
        marcarTodasComoLeidas();
      }
    } else {
      if (typeof limpiarNotificaciones === 'function') {
        limpiarNotificaciones();
      }
    }
  };
  
  return (
    <div className="notification-premium-wrapper">
      <button 
        className={`notification-premium-btn ${unreadCount > 0 ? 'has-notif' : ''}`}
        onClick={() => setIsOpen(!isOpen)}
      >
        🔔
        {unreadCount > 0 && (
          <span className="notification-premium-badge">{unreadCount}</span>
        )}
      </button>
      
      {isOpen && (
        <div className="notification-premium-panel animate-scale">
          <div className="panel-premium-header">
            <h4>Notificaciones</h4>
            {notificacionesArray.length > 0 && (
              <button onClick={handleClearAll}>
                {activeTab === 'no_leidas' ? 'Marcar todas leídas' : 'Limpiar todas'}
              </button>
            )}
          </div>
          
          <div className="panel-premium-tabs">
            <button 
              className={activeTab === 'todas' ? 'active' : ''}
              onClick={() => setActiveTab('todas')}
            >
              Todas ({notificacionesArray.length})
            </button>
            <button 
              className={activeTab === 'no_leidas' ? 'active' : ''}
              onClick={() => setActiveTab('no_leidas')}
            >
              No leídas ({unreadCount})
            </button>
          </div>
          
          <div className="notifications-premium-list">
            {filteredNotifications.length === 0 ? (
              <div className="empty-premium-notifications">
                <span>📭</span>
                <p>No hay notificaciones</p>
              </div>
            ) : (
              filteredNotifications.map(notif => (
                <div 
                  key={notif.id}
                  className={`notification-premium-item ${!notif.leida ? 'unread' : ''} ${notif.tipo || 'info'}`}
                >
                  <div className="notif-premium-icon">
                    {notif.tipo === 'success' && '✅'}
                    {notif.tipo === 'warning' && '⚠️'}
                    {notif.tipo === 'movimiento' && '📦'}
                    {notif.tipo === 'nuevo_lote' && '🆕'}
                    {notif.tipo === 'completado' && '✓'}
                    {(!notif.tipo || notif.tipo === 'info') && 'ℹ️'}
                  </div>
                  <div className="notif-premium-content">
                    <div className="notif-premium-message">{notif.mensaje}</div>
                    <div className="notif-premium-time">
                      {notif.timestamp ? new Date(notif.timestamp).toLocaleTimeString() : 'Ahora'}
                    </div>
                  </div>
                  {!notif.leida && <div className="notif-premium-dot"></div>}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
});

// ============================================
// USER DROPDOWN
// ============================================
const UserDropdown = React.memo(() => {
  const [isOpen, setIsOpen] = useState(false);
  const { user, roleInfo } = useRole();
  const usuario = JSON.parse(localStorage.getItem("usuario"));
  
  const handleLogout = () => {
    localStorage.clear();
    window.location.href = "/login";
  };
  
  return (
    <div className="user-premium-section" onClick={() => setIsOpen(!isOpen)}>
      <div 
        className="user-premium-avatar" 
        style={{ background: roleInfo?.color || 'var(--gradient-primary)' }}
      >
        {usuario?.nombre?.charAt(0) || 'U'}
      </div>
      <div className="user-premium-details">
        <div className="user-premium-name">{usuario?.nombre || 'Usuario'}</div>
        <div className="user-premium-role">{user?.rol || 'Cargando...'}</div>
      </div>
      <div className="user-premium-arrow">{isOpen ? '▲' : '▼'}</div>
      
      {isOpen && (
        <div className="user-premium-dropdown animate-fade-in">
          <button className="logout-premium-btn" onClick={handleLogout}>
            🚪 Cerrar Sesión
          </button>
        </div>
      )}
    </div>
  );
});

// ============================================
// FLOATING TOASTS
// ============================================
const FloatingToasts = React.memo(() => {
  const { toasts = [] } = useEvent();
  
  const toastsArray = Array.isArray(toasts) ? toasts : [];
  
  if (toastsArray.length === 0) return null;
  
  return (
    <div className="floating-premium-toasts">
      {toastsArray.map(toast => (
        <div 
          key={toast.id} 
          className={`toast-premium ${toast.tipo}`}
        >
          <div className="toast-premium-icon">
            {toast.tipo === 'success' && '✅'}
            {toast.tipo === 'warning' && '⚠️'}
            {toast.tipo === 'movimiento' && '📦'}
            {toast.tipo === 'nuevo_lote' && '🆕'}
            {toast.tipo === 'completado' && '✓'}
            {(!toast.tipo || toast.tipo === 'info') && 'ℹ️'}
          </div>
          <div className="toast-premium-message">{toast.mensaje}</div>
          <div className="toast-premium-progress"></div>
        </div>
      ))}
    </div>
  );
});

// ============================================
// LAYOUT PRINCIPAL
// ============================================
function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [darkMode, setDarkMode] = useState(() => JSON.parse(localStorage.getItem("darkMode")) || false);
  const [scrolled, setScrolled] = useState(false);
  const { roleInfo } = useRole();
  const location = useLocation();
  const mainContentRef = useRef(null);
  
  const usuario = JSON.parse(localStorage.getItem("usuario"));
  const currentDate = new Date().toLocaleDateString('es-ES', { 
    weekday: 'long', 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  });
  
  useEffect(() => {
    document.body.setAttribute("data-theme", darkMode ? "dark" : "light");
    localStorage.setItem("darkMode", JSON.stringify(darkMode));
  }, [darkMode]);
  
  useEffect(() => {
    const handleScroll = () => {
      if (mainContentRef.current) {
        setScrolled(mainContentRef.current.scrollTop > 20);
      }
    };
    const currentRef = mainContentRef.current;
    if (currentRef) {
      currentRef.addEventListener('scroll', handleScroll);
      return () => currentRef.removeEventListener('scroll', handleScroll);
    }
  }, []);
  
  const getPageTitle = () => {
    const path = location.pathname.replace("/", "");
    if (!path) return "DASHBOARD";
    const titles = {
      dashboard: "Dashboard",
      atrasos: "Atrasos",
      "plan-semanal": "Plan Semanal",
      configuracion: "Configuración",
      ordenes: "Órdenes",
      recepcion: "Recepción",
      "buzon-diseno": "Buzón Diseño",
      sublimado: "Máquinas Sublimado",
      diseno: "Diseño Producción",
      micelanios: "Micelanios",
      plotter: "Plotter Lotes",
      calidad: "Calidad",
      "fftt-quality": "FFTT Quality",
      trazabilidad: "Trazabilidad",
      reportes: "Reportes",
      "reporte-rh": "Reporte RH",
      admin: "Admin Panel"
    };
    return titles[path] || path.toUpperCase();
  };
  
  return (
    <div className={`app-premium ${darkMode ? "dark" : "light"}`}>
      <SidebarToggle isOpen={sidebarOpen} onClick={() => setSidebarOpen(!sidebarOpen)} />
      
      <aside className={`sidebar-premium ${sidebarOpen ? "" : "closed"}`}>
        <div className="sidebar-gradient"></div>
        
        <div className="sidebar-header-premium">
          <div className="system-status-premium">
            <span className="status-dot-premium"></span>
            <span className="status-text-premium">SISTEMA OPERATIVO</span>
            <span className="uptime-badge-premium">TEGRA 2.0</span>
          </div>
        </div>
        
        <div className="search-premium-container">
          <span className="search-premium-icon">🔍</span>
          <input 
            type="text" 
            className="search-premium-input" 
            placeholder="Buscar módulo..."
          />
        </div>
        
        <div className="role-premium-card">
          <div 
            className="role-premium-icon"
            style={{ background: roleInfo?.color || 'var(--gradient-primary)' }}
          >
            {roleInfo?.icon || '👤'}
          </div>
          <div className="role-premium-info">
            <div className="role-premium-label">ROL ACTIVO</div>
            <div className="role-premium-name">{roleInfo?.name || usuario?.rol || 'Usuario'}</div>
            <div className="role-premium-desc">{roleInfo?.description || 'Acceso a módulos asignados'}</div>
          </div>
        </div>
        
        <div className="websocket-status-container">
          <WebSocketStatus />
        </div>
        
        <nav className="sidebar-premium-nav">
          <RoleBasedMenu />
        </nav>
        
        <div className="sidebar-premium-footer">
          <UserDropdown />
          
          <div className="footer-premium-stats">
            <div className="stat-premium">
              <div className="stat-premium-value">✓</div>
              <div className="stat-premium-label">Módulos</div>
            </div>
            <div className="stat-premium">
              <div className="stat-premium-value">📊</div>
              <div className="stat-premium-label">Tiempo Real</div>
            </div>
            <div className="stat-premium">
              <div className="stat-premium-value">🔒</div>
              <div className="stat-premium-label">Seguro</div>
            </div>
          </div>
          
          <button 
            className="theme-premium-toggle" 
            onClick={() => setDarkMode(!darkMode)}
          >
            <span className="theme-premium-icon">{darkMode ? "☀️" : "🌙"}</span>
            <span>{darkMode ? "Modo Claro" : "Modo Oscuro"}</span>
          </button>
        </div>
      </aside>
      
      <main 
        ref={mainContentRef}
        className={`main-premium-content ${sidebarOpen ? "" : "expanded"}`}
      >
        <header className={`content-premium-header ${scrolled ? 'scrolled' : ''}`}>
          <div className="header-premium-title">
            <h1>{getPageTitle()}</h1>
            <div className="header-premium-date">
              <span className="date-premium-icon">📅</span>
              <span>{currentDate}</span>
            </div>
          </div>
          <div className="header-premium-actions">
            <NotificationPanel />
          </div>
        </header>
        
        <div className="content-premium-body">
          <Suspense fallback={<SkeletonLoader />}>
            <Outlet />
          </Suspense>
        </div>
        
        <ScrollToTop />
        <FloatingToasts />
      </main>
    </div>
  );
}

// ============================================
// COMPONENTE ROOT
// ============================================
function App() {
  return (
    <ErrorBoundary>
      <RoleProvider>
        <WebSocketProvider>
          <EventProvider>
            <ProduccionProvider>
              <BrowserRouter>
                <Routes>
                  {/* Rutas Públicas */}
                  <Route path="/login" element={
                    <Suspense fallback={<PremiumLoader />}>
                      <Login />
                    </Suspense>
                  } />
                  <Route path="/unauthorized" element={
                    <Suspense fallback={<PremiumLoader />}>
                      <Unauthorized />
                    </Suspense>
                  } />
                  
                  {/* Rutas Privadas Bajo Layout */}
                  <Route path="/" element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
                    <Route index element={<Navigate to="/dashboard" replace />} />
                    
                    {/* Dashboard y Planificación */}
                    <Route path="dashboard" element={
                      <Suspense fallback={<SkeletonLoader />}>
                        <Dashboard />
                      </Suspense>
                    } />
                    <Route path="atrasos" element={
                      <Suspense fallback={<SkeletonLoader />}>
                        <AtrasosDashboard />
                      </Suspense>
                    } />
                    <Route path="plan-semanal" element={
                      <Suspense fallback={<SkeletonLoader />}>
                        <PlanSemanal />
                      </Suspense>
                    } />
                    <Route path="configuracion" element={
                      <Suspense fallback={<SkeletonLoader />}>
                        <Configuracion />
                      </Suspense>
                    } />
                    
                    {/* Logística */}
                    <Route path="ordenes" element={
                      <RoleBasedRoute>
                        <Suspense fallback={<SkeletonLoader />}>
                          <Ordenes />
                        </Suspense>
                      </RoleBasedRoute>
                    } />
                    <Route path="recepcion" element={
                      <Suspense fallback={<SkeletonLoader />}>
                        <Recepcion />
                      </Suspense>
                    } />
                    <Route path="buzon-diseno" element={
                      <Suspense fallback={<SkeletonLoader />}>
                        <BuzonDiseno />
                      </Suspense>
                    } />
                    
                    {/* Producción */}
                    <Route path="sublimado" element={
                      <RoleBasedRoute requiredPermissions={["maquinas"]}>
                        <Suspense fallback={<SkeletonLoader />}>
                          <MaquinasSublimado />
                        </Suspense>
                      </RoleBasedRoute>
                    } />
                    <Route path="diseno" element={
                      <Suspense fallback={<SkeletonLoader />}>
                        <DisenoProduccion />
                      </Suspense>
                    } />
                    <Route path="micelanios" element={
                      <Suspense fallback={<SkeletonLoader />}>
                        <Micelanios />
                      </Suspense>
                    } />
                    <Route path="plotter" element={
                      <Suspense fallback={<SkeletonLoader />}>
                        <PlotterLotes />
                      </Suspense>
                    } />
                    
                    {/* Calidad y Reportes */}
                    <Route path="calidad" element={
                      <Suspense fallback={<SkeletonLoader />}>
                        <CalidadDashboard />
                      </Suspense>
                    } />
                    <Route path="fftt-quality" element={
                      <Suspense fallback={<SkeletonLoader />}>
                        <FFTTquality />
                      </Suspense>
                    } />
                    <Route path="trazabilidad" element={
                      <RoleBasedRoute requiredPermissions={["trazabilidad"]}>
                        <Suspense fallback={<SkeletonLoader />}>
                          <TrazabilidadLotes />
                        </Suspense>
                      </RoleBasedRoute>
                    } />
                    <Route path="reportes" element={
                      <RoleBasedRoute requiredPermissions={["reportes"]}>
                        <Suspense fallback={<SkeletonLoader />}>
                          <Reportes />
                        </Suspense>
                      </RoleBasedRoute>
                    } />
                    <Route path="reporte-rh" element={
                      <Suspense fallback={<SkeletonLoader />}>
                        <ReporteRH />
                      </Suspense>
                    } />
                    
                    {/* Admin */}
                    <Route path="admin" element={
                      <RoleBasedRoute requiredPermissions={["admin"]}>
                        <Suspense fallback={<SkeletonLoader />}>
                          <AdminPanel />
                        </Suspense>
                      </RoleBasedRoute>
                    } />
                    
                    {/* Fallback */}
                    <Route path="*" element={<Navigate to="/dashboard" replace />} />
                  </Route>
                </Routes>
              </BrowserRouter>
            </ProduccionProvider>
          </EventProvider>
        </WebSocketProvider>
      </RoleProvider>
    </ErrorBoundary>
  );
}

export default App;