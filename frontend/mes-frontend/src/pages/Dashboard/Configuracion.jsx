import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useProduccion } from '../../context/ProduccionContext';
import './Configuracion.css';

// ============================================
// ✅ CORREGIDO: Usar import.meta.env en lugar de process.env
// ============================================
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001/api';
const CACHE_TTL = 60000;

// ============================================
// COMPONENTES HIJO
// ============================================
const StatCard = React.memo(({ value, label, icon, color }) => (
  <div className="stat-item" style={{ '--stat-color': color }}>
    <span className="stat-icon">{icon}</span>
    <div className="stat-content">
      <span className="stat-value">{value}</span>
      <span className="stat-label">{label}</span>
    </div>
  </div>
));

const InfoRow = React.memo(({ label, value, icon }) => (
  <div className="info-row">
    <span className="info-label">
      <span className="info-icon">{icon}</span>
      {label}
    </span>
    <span className="info-value">{value || '—'}</span>
  </div>
));

const ToastNotification = React.memo(({ message, type, onClose }) => {
  useEffect(() => {
    const timer = setTimeout(onClose, 5000);
    return () => clearTimeout(timer);
  }, [onClose]);

  const icons = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };

  return (
    <div className={`toast-premium ${type}`}>
      <span className="toast-icon">{icons[type] || 'ℹ️'}</span>
      <span className="toast-message">{message}</span>
      <button className="toast-close" onClick={onClose}>×</button>
      <div className="toast-progress-bar"></div>
    </div>
  );
});

// ============================================
// COMPONENTE PRINCIPAL
// ============================================
const Configuration = () => {
  // ===== OBTENER USUARIO DIRECTAMENTE DE LOCALSTORAGE =====
  const [authUser, setAuthUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const usuarioGuardado = localStorage.getItem('usuario');
    if (usuarioGuardado) {
      try {
        const user = JSON.parse(usuarioGuardado);
        setAuthUser(user);
        setIsAdmin(user?.rol === 'admin');
      } catch (e) {
        console.error('Error parsing user:', e);
      }
    }
  }, []);

  // ===== CONTEXTOS =====
  const { 
    lotes: lotesGlobal,
    ultimoMovimiento: ultimoMovimientoGlobal,
    conectado: wsConectado,
    estadisticas: estadisticasGlobal,
    agregarEvento
  } = useProduccion();

  // ===== ESTADOS =====
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [ultimoMovimiento, setUltimoMovimiento] = useState(null);
  const [cacheVersion, setCacheVersion] = useState(0);

  // ===== DATOS DE EMPRESA =====
  const [companyData, setCompanyData] = useState({
    id: null,
    nombre: 'Cargando...',
    direccion: '',
    telefono: '',
    email: '',
    sitioWeb: '',
    rtn: '',
    logo: null,
    fechaRegistro: ''
  });

  // ===== DATOS DEL SISTEMA =====
  const [system, setSystem] = useState({
    version: '4.0.0',
    ultimaActualizacion: new Date().toLocaleDateString(),
    sincronizado: false,
    ultimaSincronizacion: '--:--:--',
    baseDatos: 'SQL Server',
    entorno: import.meta.env.MODE || 'Producción', // ✅ CORREGIDO
    apiVersion: 'v1',
    uptime: '0d 0h 0m',
    memoriaUso: 0,
    cacheSize: 0
  });

  // ===== ESTADÍSTICAS =====
  const [stats, setStats] = useState({
    totalLotes: 0,
    lotesActivos: 0,
    lotesCompletados: 0,
    lotesEnProceso: 0,
    totalAreas: 12,
    eficienciaGlobal: 0,
    lotesHoy: 0
  });

  const [uptimeSegundos, setUptimeSegundos] = useState(0);
  const intervalRef = useRef(null);
  const cacheRef = useRef(new Map());

  // ============================================
  // FUNCIONES DE UTILIDAD
  // ============================================
  const addToast = useCallback((message, type = 'info') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
  }, []);

  const removeToast = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const formatDate = useCallback((date) => {
    return date.toLocaleDateString('es-ES', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    }).replace(/^\w/, c => c.toUpperCase());
  }, []);

  const formatTime = useCallback((date) => {
    return date.toLocaleTimeString('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  }, []);

  const handleLogout = useCallback(() => {
    localStorage.removeItem('usuario');
    localStorage.removeItem('token');
    window.location.href = '/login';
  }, []);

  // ============================================
  // API CALLS
  // ============================================
  const fetchWithCache = useCallback(async (key, fetchFn, ttl = CACHE_TTL) => {
    const cached = cacheRef.current.get(key);
    if (cached && Date.now() - cached.timestamp < ttl) {
      return cached.data;
    }
    const data = await fetchFn();
    cacheRef.current.set(key, { data, timestamp: Date.now() });
    setCacheVersion(prev => prev + 1);
    return data;
  }, []);

  // ============================================
  // CARGAR DATOS
  // ============================================
  const cargarConfiguracion = useCallback(async () => {
    setIsLoading(true);
    try {
      const empresaData = await fetchWithCache('empresa', async () => {
        const response = await fetch(`${API_URL}/config/empresa`);
        if (response.ok) return await response.json();
        return { nombre: 'TEGRA Manufacturing' };
      });
      setCompanyData(prev => ({ ...prev, ...empresaData }));
      
      const systemData = await fetchWithCache('sistema', async () => {
        const response = await fetch(`${API_URL}/config/sistema`);
        if (response.ok) return await response.json();
        return {};
      });
      setSystem(prev => ({ ...prev, ...systemData }));
    } catch (error) {
      console.error('Error cargando configuración:', error);
      addToast('Error al cargar la configuración', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [fetchWithCache, addToast]);

  // ============================================
  // GUARDAR CONFIGURACIÓN
  // ============================================
  const guardarConfiguracion = useCallback(async () => {
    if (!isAdmin) {
      addToast('No tienes permisos para modificar la configuración', 'error');
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(`${API_URL}/config/empresa`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(companyData)
      });

      if (response.ok) {
        addToast('✅ Configuración guardada exitosamente', 'success');
        setIsEditing(false);
      } else {
        throw new Error('Error al guardar');
      }
    } catch (error) {
      console.error('Error guardando configuración:', error);
      addToast('❌ Error al guardar la configuración', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [companyData, isAdmin, addToast]);

  // ============================================
  // LIMPIAR CACHÉ
  // ============================================
  const limpiarCache = useCallback(async () => {
    if (!isAdmin) {
      addToast('No tienes permisos para limpiar la caché', 'error');
      return;
    }
    addToast('🧹 Limpiando caché...', 'info');
    try {
      cacheRef.current.clear();
      setCacheVersion(prev => prev + 1);
      addToast('✅ Caché limpiada exitosamente', 'success');
    } catch (error) {
      console.error('Error limpiando caché:', error);
      addToast('❌ Error al limpiar la caché', 'error');
    }
  }, [isAdmin, addToast]);

  // ============================================
  // ACTUALIZAR ESTADÍSTICAS
  // ============================================
  useEffect(() => {
    if (lotesGlobal && lotesGlobal.length > 0) {
      const hoy = new Date().toISOString().split('T')[0];
      const lotesHoy = lotesGlobal.filter(l => l.fechaInicio?.split('T')[0] === hoy).length;
      const activos = lotesGlobal.filter(l => l.estado !== 'completado').length;
      const completados = lotesGlobal.filter(l => l.estado === 'completado').length;
      const enProceso = lotesGlobal.filter(l => l.estado === 'en_proceso').length;
      
      setStats(prev => ({
        ...prev,
        totalLotes: lotesGlobal.length,
        lotesActivos: activos,
        lotesCompletados: completados,
        lotesEnProceso: enProceso,
        lotesHoy,
        eficienciaGlobal: completados > 0 ? Math.round((completados / lotesGlobal.length) * 100) : 0
      }));
    }
  }, [lotesGlobal]);

  useEffect(() => {
    if (estadisticasGlobal) {
      setStats(prev => ({ ...prev, ...estadisticasGlobal }));
    }
  }, [estadisticasGlobal]);

  useEffect(() => {
    if (ultimoMovimientoGlobal) {
      setUltimoMovimiento(ultimoMovimientoGlobal);
    }
  }, [ultimoMovimientoGlobal]);

  useEffect(() => {
    if (wsConectado !== undefined) {
      setSystem(prev => ({
        ...prev,
        sincronizado: wsConectado,
        ultimaSincronizacion: wsConectado ? formatTime(new Date()) : prev.ultimaSincronizacion
      }));
    }
  }, [wsConectado, formatTime]);

  // ============================================
  // UPTIME
  // ============================================
  useEffect(() => {
    intervalRef.current = setInterval(() => {
      setUptimeSegundos(prev => prev + 1);
      setSystem(prev => ({
        ...prev,
        memoriaUso: window.performance?.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : 0,
        cacheSize: cacheRef.current.size
      }));
    }, 1000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  useEffect(() => {
    const dias = Math.floor(uptimeSegundos / 86400);
    const horas = Math.floor((uptimeSegundos % 86400) / 3600);
    const minutos = Math.floor((uptimeSegundos % 3600) / 60);
    setSystem(prev => ({
      ...prev,
      uptime: `${dias}d ${horas}h ${minutos}m`
    }));
  }, [uptimeSegundos]);

  // ============================================
  // TIEMPO REAL
  // ============================================
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // ============================================
  // CARGA INICIAL
  // ============================================
  useEffect(() => {
    cargarConfiguracion();
  }, [cargarConfiguracion]);

  // ============================================
  // HANDLERS
  // ============================================
  const handleInputChange = useCallback((e) => {
    const { name, value } = e.target;
    setCompanyData(prev => ({ ...prev, [name]: value }));
  }, []);

  // ============================================
  // MEMOIZACIÓN
  // ============================================
  const statsItems = useMemo(() => [
    { value: stats.totalLotes, label: 'Total Lotes', icon: '📦', color: '#667eea' },
    { value: stats.lotesActivos, label: 'Lotes Activos', icon: '🟢', color: '#28a745' },
    { value: stats.lotesCompletados, label: 'Completados', icon: '✅', color: '#20c997' },
    { value: `${stats.eficienciaGlobal}%`, label: 'Eficiencia', icon: '📈', color: '#764ba2' },
    { value: stats.lotesHoy, label: 'Lotes Hoy', icon: '📅', color: '#f59e0b' }
  ], [stats]);

  // ============================================
  // RENDER
  // ============================================
  if (isLoading && !companyData.nombre) {
    return (
      <div className="config-container loading">
        <div className="loading-spinner">
          <div className="spinner-ring"></div>
          <div className="spinner-ring"></div>
          <div className="spinner-ring"></div>
        </div>
        <p className="loading-text">Cargando configuración del sistema...</p>
      </div>
    );
  }

  return (
    <div className="config-container premium">
      <div className="toast-container-premium">
        {toasts.map(toast => (
          <ToastNotification
            key={toast.id}
            message={toast.message}
            type={toast.type}
            onClose={() => removeToast(toast.id)}
          />
        ))}
      </div>

      <div className="config-header premium">
        <div className="header-left">
          <div className="logo-header">
            <span className="logo-icon">⚙️</span>
            <h1>Configuración del Sistema</h1>
          </div>
          <div className={`connection-status ${wsConectado ? 'connected' : 'disconnected'}`}>
            <span className="status-dot"></span>
            <span>{wsConectado ? 'Conectado al servidor' : 'Sin conexión'}</span>
          </div>
        </div>
        <div className="header-right">
          <div className="datetime-card">
            <div className="date">
              <span className="icon">📅</span>
              {formatDate(currentTime)}
            </div>
            <div className="time">
              <span className="icon">⏰</span>
              {formatTime(currentTime)}
            </div>
          </div>
        </div>
      </div>

      {ultimoMovimiento && (
        <div className="movimiento-flotante">
          <div className="movimiento-content">
            <span className="movimiento-icon">🔄</span>
            <span className="movimiento-text">
              {ultimoMovimiento.lote || ultimoMovimiento.loteCodigo} → {ultimoMovimiento.area || ultimoMovimiento.areaDestino}
            </span>
          </div>
        </div>
      )}

      <div className="config-grid premium">
        {/* Tarjeta de Usuario */}
        <div className="config-card user-card premium">
          <div className="user-avatar-premium">
            <div className="avatar-ring">
              <div className="avatar-core">
                {authUser?.avatar || authUser?.nombre?.charAt(0) || 'U'}
              </div>
            </div>
          </div>
          <h2 className="user-name">{authUser?.nombre || 'Usuario'}</h2>
          <div className="user-role-badge" style={{ background: authUser?.color || 'linear-gradient(135deg, #667eea, #764ba2)' }}>
            {authUser?.rol || 'VISITANTE'}
          </div>
          
          <div className="user-info-premium">
            <InfoRow label="Email" value={authUser?.email} icon="📧" />
            <InfoRow label="Departamento" value={authUser?.departamento || 'No asignado'} icon="🏢" />
            <InfoRow label="Rol" value={authUser?.rol} icon="👑" />
          </div>

          <button className="logout-button premium" onClick={handleLogout}>
            <span className="btn-icon">🚪</span>
            <span>Cerrar Sesión</span>
          </button>
        </div>

        {/* Tarjeta de Empresa */}
        <div className="config-card company-card premium">
          <div className="card-header">
            <h2>🏢 Datos de la Empresa</h2>
            {isAdmin && !isEditing && (
              <button className="edit-icon-btn" onClick={() => setIsEditing(true)}>✏️</button>
            )}
          </div>
          
          {!isEditing ? (
            <div className="company-info-premium">
              <div className="info-grid">
                <div className="info-item">
                  <span className="info-icon">🏢</span>
                  <div className="info-details">
                    <label>Nombre</label>
                    <p>{companyData.nombre || 'No configurado'}</p>
                  </div>
                </div>
                <div className="info-item">
                  <span className="info-icon">📍</span>
                  <div className="info-details">
                    <label>Dirección</label>
                    <p>{companyData.direccion || 'No configurada'}</p>
                  </div>
                </div>
                <div className="info-item">
                  <span className="info-icon">📞</span>
                  <div className="info-details">
                    <label>Teléfono</label>
                    <p>{companyData.telefono || 'No configurado'}</p>
                  </div>
                </div>
                <div className="info-item">
                  <span className="info-icon">📧</span>
                  <div className="info-details">
                    <label>Email</label>
                    <p>{companyData.email || 'No configurado'}</p>
                  </div>
                </div>
                <div className="info-item">
                  <span className="info-icon">🌐</span>
                  <div className="info-details">
                    <label>Sitio Web</label>
                    <p>{companyData.sitioWeb || 'No configurado'}</p>
                  </div>
                </div>
                <div className="info-item">
                  <span className="info-icon">📄</span>
                  <div className="info-details">
                    <label>RTN</label>
                    <p>{companyData.rtn || 'No configurado'}</p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="edit-form-premium">
              <div className="form-group">
                <label>Nombre de la empresa *</label>
                <input type="text" name="nombre" value={companyData.nombre} onChange={handleInputChange} />
              </div>
              <div className="form-group">
                <label>Dirección</label>
                <input type="text" name="direccion" value={companyData.direccion} onChange={handleInputChange} />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Teléfono</label>
                  <input type="tel" name="telefono" value={companyData.telefono} onChange={handleInputChange} />
                </div>
                <div className="form-group">
                  <label>Email</label>
                  <input type="email" name="email" value={companyData.email} onChange={handleInputChange} />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Sitio Web</label>
                  <input type="text" name="sitioWeb" value={companyData.sitioWeb} onChange={handleInputChange} />
                </div>
                <div className="form-group">
                  <label>RTN</label>
                  <input type="text" name="rtn" value={companyData.rtn} onChange={handleInputChange} />
                </div>
              </div>
              <div className="form-actions-premium">
                <button className="cancel-btn" onClick={() => setIsEditing(false)}>Cancelar</button>
                <button className="save-btn" onClick={guardarConfiguracion} disabled={isLoading}>
                  {isLoading ? 'Guardando...' : 'Guardar Cambios'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Tarjeta de Sistema */}
        <div className="config-card system-card premium">
          <h2>🖥️ Sistema</h2>
          
          <div className="stats-grid-premium">
            {statsItems.map((stat, index) => (
              <StatCard key={index} {...stat} />
            ))}
          </div>

          <div className="system-info-premium">
            <InfoRow label="Versión" value={system.version} icon="📦" />
            <InfoRow label="API Version" value={system.apiVersion} icon="🔌" />
            <InfoRow label="Base de Datos" value={system.baseDatos} icon="🗄️" />
            <InfoRow label="Entorno" value={system.entorno} icon="🌍" />
            <InfoRow label="Uptime" value={system.uptime} icon="⏱️" />
            <InfoRow label="Memoria RAM" value={`${system.memoriaUso} MB`} icon="💾" />
            <InfoRow label="Caché" value={`${system.cacheSize} items`} icon="🗃️" />
          </div>

          <div className="sync-status-premium">
            <div className="status-header">
              <div className={`status-badge ${system.sincronizado ? 'synced' : 'unsynced'}`}>
                <span className="status-dot"></span>
                <span>{system.sincronizado ? 'Sincronizado' : 'No sincronizado'}</span>
              </div>
              <div className="sync-time">
                <span className="label">Última sincronización</span>
                <span className="value">{system.ultimaSincronizacion}</span>
              </div>
            </div>
            
            <div className="action-buttons">
              {isAdmin && (
                <button className="clear-cache-btn" onClick={limpiarCache}>
                  <span className="btn-icon">🗑️</span>
                  Limpiar Caché
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="config-footer-premium">
        <div className="footer-left">
          <span className="copyright">© {new Date().getFullYear()} {companyData.nombre || 'TEGRA Manufacturing'}</span>
          <span className="separator">•</span>
          <span className="version">Versión {system.version}</span>
        </div>
        <div className="footer-right">
          <span className="cache-status">Caché: {cacheRef.current.size} items</span>
        </div>
      </div>
    </div>
  );
};

export default Configuration;