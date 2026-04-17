import React, { useState, useEffect, useCallback, lazy, Suspense, useRef, useMemo, startTransition } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Link,
  Outlet,
  useLocation,
  useNavigate
} from "react-router-dom";

// ============================================
// IMPORTS DE CONTEXTOS
// ============================================
import { WebSocketProvider, useWebSocket } from "./context/WebSocketContext";
import { EventProvider, useEvent } from "./context/EventContext";

const prefetchMap = new Map();

const prefetchRoute = (path, importFn) => {
  if (prefetchMap.has(path)) return;
  prefetchMap.set(path, true);
  const prefetchPromise = importFn();
  prefetchMap.set(`${path}_promise`, prefetchPromise);
  return prefetchPromise;
};

// Lazy loading con prefetch integrado
const createPrefetchedLazy = (importFn, routePath) => {
  const Component = lazy(() => {
    prefetchRoute(routePath, importFn);
    return importFn();
  });
  Component.displayName = `Prefetched_${routePath}`;
  return Component;
};

// Importar componentes con prefetch
const Micelanios = createPrefetchedLazy(() => import("./pages/Micelanios"), "/micelanios");
const AtrasosDashboard = createPrefetchedLazy(() => import("./pages/AtrasosDashboard"), "/atrasos");
const PlanSemanal = createPrefetchedLazy(() => import("./pages/PlanSemanal"), "/plan-semanal");
const Login = createPrefetchedLazy(() => import("./pages/Login"), "/login");
const Ordenes = createPrefetchedLazy(() => import("./pages/Ordenes"), "/ordenes");
const Configuracion = createPrefetchedLazy(() => import("./pages/Configuracion"), "/configuracion");
const Reportes = createPrefetchedLazy(() => import("./pages/Reportes"), "/reportes");
const ReporteRH = createPrefetchedLazy(() => import("./pages/ReporteRH"), "/reporte-rh");
const MaquinasSublimado = createPrefetchedLazy(() => import("./pages/MaquinasSublimado"), "/sublimado");
const TrazabilidadLotes = createPrefetchedLazy(() => import("./trazabilidad-dashboard/TrazabilidadLotes"), "/trazabilidad");
const FFTTquality = createPrefetchedLazy(() => import("./pages/FFTTquality"), "/fftt-quality");
const PlotterLotes = createPrefetchedLazy(() => import("./pages/PlotterLotes"), "/plotter");
const DisenoProduccion = createPrefetchedLazy(() => import("./pages/DisenoProduccion"), "/diseno");
const Dashboard = createPrefetchedLazy(() => import("./pages/Dashboard"), "/dashboard");
const Unauthorized = createPrefetchedLazy(() => import("./pages/Unauthorized"), "/unauthorized");
const BuzonDiseno = createPrefetchedLazy(() => import("./pages/BuzonGeneral"), "/buzon-diseno");
const CalidadDashboard = createPrefetchedLazy(() => import("./pages/CalidadDashboard"), "/calidad");
const Recepcion = createPrefetchedLazy(() => import("./pages/Recepcion"), "/recepcion");
// ===== ADMIN PANEL =====
const AdminPanel = createPrefetchedLazy(() => import("./components/Admin/AdminPanel"), "/admin");

import { RoleProvider, useRole } from "./RoleContext";
import { ProduccionProvider } from "./context/ProduccionContext";
import RoleBasedMenu from "./RoleBasedMenu";

import "./App.css";

// ============================================
// API URL
// ============================================
const API_URL = 'http://localhost:5001/api';

// ============================================
// LOADING SPINNER ULTRA PREMIUM
// ============================================
const LoadingSpinner = React.memo(() => (
  <div className="premium-loader">
    <div className="loader">
      <div className="loader-circle"></div>
      <div className="loader-circle"></div>
      <div className="loader-circle"></div>
      <p className="loader-text">Cargando experiencia premium</p>
      <div className="loader-progress">
        <div className="loader-progress-bar"></div>
      </div>
    </div>
  </div>
));
LoadingSpinner.displayName = 'LoadingSpinner';

// ============================================
// SKELETON LOADER - Para transiciones suaves
// ============================================
const SkeletonLoader = React.memo(() => (
  <div className="skeleton-loader">
    <div className="skeleton-header"></div>
    <div className="skeleton-cards">
      <div className="skeleton-card"></div>
      <div className="skeleton-card"></div>
      <div className="skeleton-card"></div>
      <div className="skeleton-card"></div>
    </div>
    <div className="skeleton-chart"></div>
  </div>
));
SkeletonLoader.displayName = 'SkeletonLoader';

// ============================================
// ERROR BOUNDARY MEJORADO
// ============================================
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Error capturado:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="error-premium">
          <div className="error-card">
            <div className="error-icon">💥</div>
            <h2>Error inesperado</h2>
            <p>{this.state.error?.message || "Ha ocurrido un error en la aplicación"}</p>
            <button onClick={() => window.location.reload()}>
              Recargar aplicación
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// ============================================
// COMPONENTES MEMOIZADOS
// ============================================
const ProtectedRoute = React.memo(({ children }) => {
  const usuario = JSON.parse(localStorage.getItem("usuario"));
  if (!usuario) {
    return <Navigate to="/login" replace />;
  }
  return children;
});
ProtectedRoute.displayName = 'ProtectedRoute';

const RoleBasedRoute = React.memo(({ children, requiredPermissions = [] }) => {
  const { hasModule, loading, user } = useRole();
  const usuario = JSON.parse(localStorage.getItem("usuario"));
  
  if (loading) return <SkeletonLoader />;
  if (!usuario) return <Navigate to="/login" replace />;
  
  // Si es admin, siempre tiene acceso
  if (user?.rol === 'admin' || usuario?.rol === 'admin') {
    return children;
  }
  
  if (requiredPermissions.length === 0) return children;
  
  const hasAccess = requiredPermissions.some(perm => hasModule(perm));
  
  if (!hasAccess) {
    return <Navigate to="/unauthorized" replace />;
  }
  
  return children;
});
RoleBasedRoute.displayName = 'RoleBasedRoute';

const AccesoDenegado = React.memo(() => {
  const { roleInfo } = useRole();
  
  return (
    <div className="access-denied-premium">
      <div className="denied-card">
        <div className="denied-icon">🔒</div>
        <h1>Acceso Restringido</h1>
        <p>No tienes permisos para acceder a esta página</p>
        <div className="denied-role">
          <span>Tu rol actual:</span>
          <strong style={{ color: roleInfo?.color }}>{roleInfo?.nombre}</strong>
        </div>
        <Link to="/dashboard" className="denied-button">
          Volver al Dashboard
        </Link>
      </div>
    </div>
  );
});
AccesoDenegado.displayName = 'AccesoDenegado';

// ============================================
// HOOK PERSONALIZADO PARA PREFETCH EN HOVER
// ============================================
const usePrefetchOnHover = (path, importFn) => {
  const prefetchedRef = useRef(false);
  
  const handleMouseEnter = useCallback(() => {
    if (!prefetchedRef.current) {
      prefetchedRef.current = true;
      const idleCallback = window.requestIdleCallback || ((cb) => setTimeout(cb, 100));
      idleCallback(() => {
        importFn().catch(console.error);
      });
    }
  }, [importFn]);
  
  return handleMouseEnter;
};

// ============================================
// COMPONENTE DE ENLACE CON PREFETCH
// ============================================
const PrefetchLink = React.memo(({ to, children, className, onClick }) => {
  const navigate = useNavigate();
  const prefetchOnHover = usePrefetchOnHover(to, () => {
    const routes = {
      dashboard: () => import("./pages/Dashboard"),
      atrasos: () => import("./pages/AtrasosDashboard"),
      "plan-semanal": () => import("./pages/PlanSemanal"),
      ordenes: () => import("./pages/Ordenes"),
      sublimado: () => import("./pages/MaquinasSublimado"),
      trazabilidad: () => import("./trazabilidad-dashboard/TrazabilidadLotes"),
      "fftt-quality": () => import("./pages/FFTTquality"),
      plotter: () => import("./pages/PlotterLotes"),
      diseno: () => import("./pages/DisenoProduccion"),
      reportes: () => import("./pages/Reportes"),
      configuracion: () => import("./pages/Configuracion"),
      "reporte-rh": () => import("./pages/ReporteRH"),
      micelanios: () => import("./pages/Micelanios"),
      "buzon-diseno": () => import("./pages/BuzonGeneral"),
      calidad: () => import("./pages/CalidadDashboard"),
      recepcion: () => import("./pages/Recepcion"),
      admin: () => import("./components/Admin/AdminPanel")
    };
    const routeKey = to.replace("/", "");
    return routes[routeKey] || (() => Promise.resolve());
  });
  
  const handleClick = useCallback((e) => {
    if (onClick) onClick(e);
    startTransition(() => {
      navigate(to);
    });
  }, [navigate, to, onClick]);
  
  return (
    <Link 
      to={to} 
      className={className} 
      onClick={handleClick}
      onMouseEnter={prefetchOnHover}
    >
      {children}
    </Link>
  );
});
PrefetchLink.displayName = 'PrefetchLink';

// ============================================
// COMPONENTE PARA MOSTRAR ESTADO DEL WEBSOCKET
// ============================================
const WebSocketStatus = React.memo(() => {
  const { connected } = useWebSocket();
  
  return (
    <div className={`websocket-status ${connected ? 'connected' : 'disconnected'}`}>
      <span className="websocket-dot"></span>
      <span className="websocket-text">
        {connected ? 'Tiempo Real Activo' : 'Conectando...'}
      </span>
    </div>
  );
});
WebSocketStatus.displayName = 'WebSocketStatus';

// ============================================
// NOTIFICACIÓN TOAST CON AUTO-DESCARGO
// ============================================
const ToastNotification = ({ notification, onClose }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose(notification.id);
    }, 5000);
    
    return () => clearTimeout(timer);
  }, [notification.id, onClose]);
  
  const getIcon = (tipo) => {
    switch(tipo) {
      case 'movimiento': return '📦';
      case 'nuevo_lote': return '🆕';
      case 'completado': return '✅';
      case 'error': return '❌';
      case 'warning': return '⚠️';
      default: return 'ℹ️';
    }
  };
  
  return (
    <div className={`toast-premium ${notification.tipo || 'info'}`}>
      <span className="toast-premium-icon">{getIcon(notification.tipo)}</span>
      <span className="toast-premium-message">{notification.mensaje}</span>
      <div className="toast-premium-progress"></div>
    </div>
  );
};

// ============================================
// COMPONENTE PRINCIPAL APP LAYOUT
// ============================================
function AppLayout() {
  // ================ ESTADOS ================
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem("darkMode");
    return saved ? JSON.parse(saved) : false;
  });
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [usuario, setUsuario] = useState(null);
  const [isScrolled, setIsScrolled] = useState(false);
  
  const location = useLocation();
  const navigate = useNavigate();
  const { getMenuItems, roleInfo } = useRole();
  const { connected: wsConnected, lastMessage } = useWebSocket();
  const mainContentRef = useRef(null);
  const searchTimeoutRef = useRef(null);
  let toastIdCounter = useRef(0);
  
  // ================ MEMOIZACIÓN DE VALORES ================
  const menuItems = useMemo(() => getMenuItems(), [getMenuItems]);
  
  // ================ FUNCIÓN PARA AGREGAR TOAST ================
  const addToast = useCallback((mensaje, tipo = 'info') => {
    const id = toastIdCounter.current++;
    setToasts(prev => [...prev, { id, mensaje, tipo }]);
  }, []);
  
  // ================ FUNCIÓN PARA REMOVER TOAST ================
  const removeToast = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);
  
  // ================ ESCUCHAR EVENTOS DE WEBSOCKET ================
  useEffect(() => {
    if (lastMessage) {
      console.log('📨 Evento WebSocket recibido:', lastMessage);
      
      switch(lastMessage.type) {
        case 'MOVIMIENTO_LOTE':
          addToast(`📦 Lote ${lastMessage.data.lote} → ${lastMessage.data.hacia}`, 'movimiento');
          break;
        case 'NUEVO_LOTE':
          addToast(`🆕 Nuevo lote creado: ${lastMessage.data.lote?.codigo || lastMessage.data.lote}`, 'nuevo_lote');
          break;
        case 'LOTE_FINALIZADO':
          addToast(`✅ Lote ${lastMessage.data.lote} finalizado y enviado a ${lastMessage.data.destino || 'Calidad'}`, 'completado');
          break;
        case 'LOTE_ELIMINADO':
          addToast(`🗑️ Lote ${lastMessage.data.lote} eliminado`, 'warning');
          break;
        case 'PRODUCCION_FINALIZADA':
          addToast(`🎉 Producción finalizada para lote ${lastMessage.data.lote}`, 'completado');
          break;
        case 'LOTE_ASIGNADO_PRIVADO':
          addToast(`📌 Lote privado asignado: ${lastMessage.data.lote?.codigo}`, 'info');
          break;
        case 'NUEVO_LOTE_CALIDAD':
          addToast(`🔍 Nuevo lote listo para inspección: ${lastMessage.data.lote}`, 'info');
          break;
        case 'LOTE_INGRESADO_RH':
          addToast(`📋 Lote ${lastMessage.data.lote} ingresado a RH`, 'info');
          break;
        case 'LOTE_SALIDA_RH':
          addToast(`🚀 Lote ${lastMessage.data.lote} salió de RH hacia ${lastMessage.data.destino}`, 'movimiento');
          break;
        default:
          if (lastMessage.type?.includes('LOTE')) {
            addToast(`📢 ${lastMessage.type}: ${JSON.stringify(lastMessage.data)}`, 'info');
          }
      }
    }
  }, [lastMessage, addToast]);
  
  // ================ FUNCIONES MEMOIZADAS ================
  const getPageTitle = useCallback(() => {
    const path = location.pathname;
    const titles = {
      dashboard: "✨ Dashboard Principal",
      atrasos: "⏱️ Control de Atrasos",
      "plan-semanal": "📅 Plan Semanal",
      ordenes: "📋 Gestión de Órdenes",
      sublimado: "🖨️ Sublimado - 12 Máquinas",
      trazabilidad: "🔍 Trazabilidad de Lotes",
      "reporte-rh": "👥 Reportes de RH",
      micelanios: "🎯 Miceláneos",
      "fftt-quality": "📊 FFTT Quality Control",
      plotter: "🖨️ Plotter - 17 Máquinas",
      diseno: "🎨 Diseño & Producción",
      reportes: "📈 Reportes",
      configuracion: "⚙️ Configuración",
      "buzon-diseno": "🎨 Buzón de Diseño",
      calidad: "🔍 Control de Calidad",
      recepcion: "📦 Recepción de Lotes",
      admin: "👑 Panel de Administración"
    };
    for (const [key, title] of Object.entries(titles)) {
      if (path.includes(key)) return title;
    }
    return "🏭 TEGRA";
  }, [location.pathname]);
  
  const filteredItems = useMemo(() => {
    if (searchTerm.length < 2) return [];
    return menuItems.filter(item => 
      item.name.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [searchTerm, menuItems]);
  
  // ================ EFECTOS ================
  useEffect(() => {
    localStorage.setItem("darkMode", JSON.stringify(darkMode));
    document.body.setAttribute("data-theme", darkMode ? "dark" : "light");
  }, [darkMode]);
  
  useEffect(() => {
    let ticking = false;
    
    const handleScroll = () => {
      if (!ticking && mainContentRef.current) {
        requestAnimationFrame(() => {
          setIsScrolled(mainContentRef.current.scrollTop > 50);
          ticking = false;
        });
        ticking = true;
      }
    };
    
    const currentRef = mainContentRef.current;
    if (currentRef) {
      currentRef.addEventListener("scroll", handleScroll, { passive: true });
    }
    return () => {
      if (currentRef) {
        currentRef.removeEventListener("scroll", handleScroll);
      }
    };
  }, []);
  
  useEffect(() => {
    const usuarioGuardado = JSON.parse(localStorage.getItem("usuario"));
    setUsuario(usuarioGuardado);
  }, []);
  
  useEffect(() => {
    let animationId;
    let lastUpdate = Date.now();
    
    const updateClock = () => {
      const now = Date.now();
      if (now - lastUpdate >= 1000) {
        setCurrentTime(new Date());
        lastUpdate = now;
      }
      animationId = requestAnimationFrame(updateClock);
    };
    
    animationId = requestAnimationFrame(updateClock);
    return () => cancelAnimationFrame(animationId);
  }, []);
  
  // ================ FUNCIONES ================
  const handleLogout = useCallback(() => {
    localStorage.removeItem("usuario");
    localStorage.removeItem("token");
    window.location.href = "/login";
  }, []);
  
  const toggleSidebar = useCallback(() => {
    startTransition(() => {
      setSidebarOpen(prev => !prev);
    });
  }, []);
  
  const toggleDarkMode = useCallback(() => {
    startTransition(() => {
      setDarkMode(prev => !prev);
    });
  }, []);
  
  const scrollToTop = useCallback(() => {
    if (mainContentRef.current) {
      mainContentRef.current.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);
  
  const handleSearchChange = useCallback((e) => {
    const value = e.target.value;
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    searchTimeoutRef.current = setTimeout(() => {
      startTransition(() => {
        setSearchTerm(value);
      });
    }, 150);
  }, []);
  
  const handleSearchFocus = useCallback(() => {
    setShowSearch(true);
  }, []);
  
  const handleSearchBlur = useCallback(() => {
    setTimeout(() => setShowSearch(false), 200);
  }, []);
  
  // ================ RENDER ================
  if (!usuario) return <LoadingSpinner />;
  
  return (
    <ErrorBoundary>
      <div className={`app-premium ${darkMode ? "dark" : "light"}`}>
        {/* Sidebar Toggle */}
        <button 
          className={`sidebar-toggle-premium ${sidebarOpen ? "open" : "closed"}`}
          onClick={toggleSidebar}
          aria-label={sidebarOpen ? "Cerrar menú" : "Abrir menú"}
        >
          <span className="toggle-icon">{sidebarOpen ? "◀" : "▶"}</span>
        </button>
        
        {/* Sidebar */}
        <aside className={`sidebar-premium ${sidebarOpen ? "open" : "closed"}`}>
          <div className="sidebar-gradient"></div>
          
          <div className="sidebar-header-premium">
            <div className="system-status-premium">
              <span className="status-dot-premium"></span>
              <span className="status-text-premium">SISTEMA OPERATIVO</span>
              <span className="uptime-badge-premium">99.99%</span>
            </div>
          </div>
          
          {/* WebSocket Status */}
          <div className="websocket-status-container">
            <WebSocketStatus />
          </div>
          
          {/* Search */}
          <div className="search-premium-container">
            <span className="search-premium-icon">🔍</span>
            <input
              type="text"
              placeholder="Buscar módulos..."
              className="search-premium-input"
              defaultValue={searchTerm}
              onChange={handleSearchChange}
              onFocus={handleSearchFocus}
              onBlur={handleSearchBlur}
              autoComplete="off"
            />
            
            {showSearch && filteredItems.length > 0 && (
              <div className="search-premium-results">
                {filteredItems.map(item => (
                  <PrefetchLink
                    key={item.path}
                    to={item.path}
                    className="search-premium-result"
                  >
                    <span className="result-premium-icon">{item.icon}</span>
                    <span className="result-premium-name">{item.name}</span>
                  </PrefetchLink>
                ))}
              </div>
            )}
          </div>
          
          {/* Role Card */}
          <div className="role-premium-card">
            <div className="role-premium-icon" style={{ background: roleInfo?.color || "#6366f1" }}>
              {roleInfo?.icono || "👑"}
            </div>
            <div className="role-premium-info">
              <span className="role-premium-label">ROL ACTUAL</span>
              <span className="role-premium-name">{roleInfo?.nombre || "Administrador"}</span>
              <span className="role-premium-desc">Acceso total al sistema</span>
            </div>
          </div>
          
          {/* Menu */}
          <nav className="sidebar-premium-nav">
            <RoleBasedMenu />
          </nav>
          
          {/* Footer */}
          <div className="sidebar-premium-footer">
            {/* User */}
            <div className="user-premium-section" onClick={() => setShowUserMenu(prev => !prev)}>
              <div className="user-premium-avatar" style={{ background: roleInfo?.color || "#6366f1" }}>
                {usuario?.avatar || "👤"}
              </div>
              <div className="user-premium-details">
                <div className="user-premium-name">{usuario?.nombre || "Administrador"}</div>
                <div className="user-premium-role">{roleInfo?.nombre || "Administrador"}</div>
              </div>
              <span className="user-premium-arrow">▼</span>
              
              {showUserMenu && (
                <div className="user-premium-dropdown">
                  <button onClick={handleLogout} className="logout-premium-btn">
                    🔒 Cerrar Sesión
                  </button>
                </div>
              )}
            </div>
            
            {/* Stats */}
            <div className="footer-premium-stats">
              <div className="stat-premium">
                <div className="stat-premium-value">v3.0.0</div>
                <div className="stat-premium-label">versión</div>
              </div>
              <div className="stat-premium">
                <div className="stat-premium-value">99.99%</div>
                <div className="stat-premium-label">uptime</div>
              </div>
              <div className="stat-premium">
                <div className="stat-premium-value">{currentTime.toLocaleTimeString().slice(0,5)}</div>
                <div className="stat-premium-label">hora</div>
              </div>
            </div>
            
            {/* Theme Toggle */}
            <button className="theme-premium-toggle" onClick={toggleDarkMode}>
              <span className="theme-premium-icon">{darkMode ? "☀️" : "🌙"}</span>
              <span>{darkMode ? "Modo Claro" : "Modo Oscuro"}</span>
            </button>
          </div>
        </aside>
        
        {/* Main Content */}
        <main 
          className={`main-premium-content ${sidebarOpen ? "" : "expanded"}`}
          ref={mainContentRef}
        >
          <div className={`content-premium-header ${isScrolled ? "scrolled" : ""}`}>
            <div className="header-premium-title">
              <h1 className="page-premium-title">{getPageTitle()}</h1>
              <div className="header-premium-date">
                <span className="date-premium-icon">📅</span>
                <span>
                  {currentTime.toLocaleDateString("es-ES", { 
                    weekday: "long", 
                    day: "numeric", 
                    month: "long", 
                    year: "numeric" 
                  })}
                </span>
              </div>
            </div>
          </div>
          
          <div className="content-premium-body">
            <Suspense fallback={<SkeletonLoader />}>
              <Outlet />
            </Suspense>
          </div>
          
          {/* Scroll to Top */}
          {isScrolled && (
            <button 
              className="scroll-premium-top"
              onClick={scrollToTop}
              aria-label="Volver arriba"
            >
              ↑
            </button>
          )}
        </main>
        
        {/* Floating Toasts - Notificaciones en tiempo real */}
        <div className="floating-premium-toasts">
          {toasts.map(toast => (
            <ToastNotification 
              key={toast.id} 
              notification={toast} 
              onClose={removeToast} 
            />
          ))}
        </div>
      </div>
    </ErrorBoundary>
  );
}

// ============================================
// APP PRINCIPAL CON TODOS LOS PROVIDERS EN ORDEN CORRECTO
// ============================================
function App() {
  const [usuario, setUsuario] = useState(null);

  useEffect(() => {
    const usuarioGuardado = JSON.parse(localStorage.getItem("usuario"));
    setUsuario(usuarioGuardado);
  }, []);

  return (
    <ErrorBoundary>
      <RoleProvider>
        <WebSocketProvider>
          <EventProvider>
            <ProduccionProvider>
              <BrowserRouter>
                <Suspense fallback={<LoadingSpinner />}>
                  <Routes>
                    <Route path="/login" element={<Login />} />
                    <Route path="/acceso-denegado" element={<AccesoDenegado />} />
                    <Route path="/unauthorized" element={<Unauthorized />} />
                    
                    <Route 
                      path="/" 
                      element={
                        usuario ? <Navigate to="/dashboard" replace /> : <Navigate to="/login" replace />
                      } 
                    />
                    
                    <Route 
                      path="/" 
                      element={
                        <ProtectedRoute>
                          <AppLayout />
                        </ProtectedRoute>
                      }
                    >
                      <Route index element={<Navigate to="/dashboard" replace />} />
                      <Route path="dashboard" element={<Dashboard />} />
                      <Route path="atrasos" element={<AtrasosDashboard />} />
                      <Route path="plan-semanal" element={<PlanSemanal />} />
                      <Route path="ordenes" element={<RoleBasedRoute><Ordenes /></RoleBasedRoute>} />
                      <Route path="sublimado" element={<RoleBasedRoute requiredPermissions={["maquinas"]}><MaquinasSublimado /></RoleBasedRoute>} />
                      <Route path="trazabilidad" element={<RoleBasedRoute requiredPermissions={["trazabilidad"]}><TrazabilidadLotes /></RoleBasedRoute>} />
                      <Route path="reporte-rh" element={<RoleBasedRoute requiredPermissions={["reporte-rh"]}><ReporteRH /></RoleBasedRoute>} />
                      <Route path="micelanios" element={<Micelanios />} />
                      <Route path="fftt-quality" element={<RoleBasedRoute requiredPermissions={["fftt-quality"]}><FFTTquality /></RoleBasedRoute>} />
                      <Route path="plotter" element={<RoleBasedRoute requiredPermissions={["plotter"]}><PlotterLotes /></RoleBasedRoute>} />
                      <Route path="diseno" element={<RoleBasedRoute requiredPermissions={["diseno"]}><DisenoProduccion /></RoleBasedRoute>} />
                      <Route path="reportes" element={<RoleBasedRoute requiredPermissions={["reportes"]}><Reportes /></RoleBasedRoute>} />
                      <Route path="configuracion" element={<RoleBasedRoute requiredPermissions={["configuracion"]}><Configuracion /></RoleBasedRoute>} />
                      <Route path="buzon-diseno" element={<BuzonDiseno />} />
                      {/* ===== RUTA DE CALIDAD - AHORA FUNCIONA ===== */}
                      <Route path="calidad" element={<CalidadDashboard />} />
                      <Route path="recepcion" element={<Recepcion />} />
                      {/* ===== RUTA ADMIN ===== */}
                      <Route path="admin" element={<RoleBasedRoute requiredPermissions={["admin"]}><AdminPanel /></RoleBasedRoute>} />
                      <Route path="*" element={<Navigate to="/dashboard" replace />} />
                    </Route>
                  </Routes>
                </Suspense>
              </BrowserRouter>
            </ProduccionProvider>
          </EventProvider>
        </WebSocketProvider>
      </RoleProvider>
    </ErrorBoundary>
  );
}

export default App;