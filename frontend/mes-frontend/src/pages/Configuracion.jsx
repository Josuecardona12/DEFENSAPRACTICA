import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useProduccion } from '../context/ProduccionContext';
import { useAuth } from '../context/AuthContext';
import './Configuracion.css';

// ============================================
// CONFIGURACIÓN
// ============================================
const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5001/api';
const CACHE_TTL = 60000; // 1 minuto

// ============================================
// COMPONENTES HIJO MEMOIZADOS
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
StatCard.displayName = 'StatCard';

const InfoRow = React.memo(({ label, value, icon }) => (
  <div className="info-row">
    <span className="info-label">
      <span className="info-icon">{icon}</span>
      {label}
    </span>
    <span className="info-value">{value || '—'}</span>
  </div>
));
InfoRow.displayName = 'InfoRow';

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
ToastNotification.displayName = 'ToastNotification';

// ============================================
// COMPONENTE PRINCIPAL
// ============================================
const Configuration = () => {
  // ===== CONTEXTOS =====
  const { 
    lotes: lotesGlobal,
    ultimoMovimiento: ultimoMovimientoGlobal,
    conectado: wsConectado,
    estadisticas: estadisticasGlobal,
    agregarEvento
  } = useProduccion();
  
  const { user: authUser, isAdmin, logout, hasPermission, token } = useAuth();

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
    fechaRegistro: '',
    horarioLaboral: { inicio: '08:00', fin: '17:00', diasLaborales: [1, 2, 3, 4, 5] }
  });

  // ===== DATOS DEL SISTEMA =====
  const [system, setSystem] = useState({
    version: '3.0.0',
    ultimaActualizacion: new Date().toLocaleDateString(),
    sincronizado: false,
    ultimaSincronizacion: '--:--:--',
    baseDatos: 'SQL Server',
    entorno: process.env.NODE_ENV || 'Producción',
    apiVersion: 'v1',
    uptime: '0d 0h 0m',
    memoriaUso: 0,
    conexionesActivas: 0,
    cacheSize: 0
  });

  // ===== ESTADÍSTICAS =====
  const [stats, setStats] = useState({
    totalLotes: 0,
    lotesActivos: 0,
    lotesCompletados: 0,
    lotesEnProceso: 0,
    totalAreas: 12,
    usuariosActivos: 1,
    eficienciaGlobal: 0,
    promedioTiempo: 0,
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

  // ============================================
  // API CALLS CON CACHÉ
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

  const invalidateCache = useCallback((keyPattern) => {
    for (const key of cacheRef.current.keys()) {
      if (key.includes(keyPattern)) {
        cacheRef.current.delete(key);
      }
    }
    setCacheVersion(prev => prev + 1);
  }, []);

  // ============================================
  // CARGAR DATOS
  // ============================================
  const cargarConfiguracion = useCallback(async () => {
    setIsLoading(true);
    try {
      const empresaData = await fetchWithCache('empresa', async () => {
        const response = await fetch(`${API_URL}/config/empresa`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (response.ok) return await response.json();
        return { nombre: 'TEGRA Manufacturing' };
      });
      
      setCompanyData(prev => ({ ...prev, ...empresaData }));
      
      const systemData = await fetchWithCache('sistema', async () => {
        const response = await fetch(`${API_URL}/config/sistema`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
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
  }, [token, fetchWithCache, addToast]);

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
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(companyData)
      });

      if (response.ok) {
        addToast('✅ Configuración guardada exitosamente', 'success');
        setIsEditing(false);
        invalidateCache('empresa');
        agregarEvento?.('configuracion_actualizada', { usuario: authUser?.nombre });
      } else {
        throw new Error('Error al guardar');
      }
    } catch (error) {
      console.error('Error guardando configuración:', error);
      addToast('❌ Error al guardar la configuración', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [companyData, isAdmin, token, addToast, invalidateCache, agregarEvento, authUser]);

  // ============================================
  // SINCRONIZAR CON SERVIDOR
  // ============================================
  const sincronizarConServidor = useCallback(async () => {
    addToast('🔄 Sincronizando con el servidor...', 'info');
    
    try {
      const response = await fetch(`${API_URL}/sync/estado`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        const syncData = await response.json();
        setSystem(prev => ({
          ...prev,
          sincronizado: true,
          ultimaSincronizacion: formatTime(new Date()),
          ...syncData
        }));
        invalidateCache('');
        addToast('✅ Sincronización completada', 'success');
        agregarEvento?.('sincronizacion', { timestamp: new Date() });
      } else {
        throw new Error('Error en sincronización');
      }
    } catch (error) {
      console.error('Error sincronizando:', error);
      addToast('❌ Error al sincronizar con el servidor', 'error');
      setSystem(prev => ({ ...prev, sincronizado: false }));
    }
  }, [token, addToast, invalidateCache, agregarEvento, formatTime]);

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
      const response = await fetch(`${API_URL}/config/limpiar-cache`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        cacheRef.current.clear();
        setCacheVersion(prev => prev + 1);
        addToast('✅ Caché limpiada exitosamente', 'success');
        agregarEvento?.('cache_limpiada', { usuario: authUser?.nombre });
      } else {
        throw new Error('Error al limpiar caché');
      }
    } catch (error) {
      console.error('Error limpiando caché:', error);
      addToast('❌ Error al limpiar la caché', 'error');
    }
  }, [isAdmin, token, addToast, agregarEvento, authUser]);

  // ============================================
  // REINICIAR CONFIGURACIÓN
  // ============================================
  const reiniciarConfiguracion = useCallback(async () => {
    if (!isAdmin) {
      addToast('No tienes permisos para reiniciar la configuración', 'error');
      return;
    }

    if (!window.confirm('⚠️ ¿Estás seguro de reiniciar la configuración a los valores por defecto? Esta acción no se puede deshacer.')) {
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch(`${API_URL}/config/reiniciar`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (response.ok) {
        addToast('✅ Configuración reiniciada exitosamente', 'success');
        await cargarConfiguracion();
        agregarEvento?.('configuracion_reiniciada', { usuario: authUser?.nombre });
      } else {
        throw new Error('Error al reiniciar');
      }
    } catch (error) {
      console.error('Error reiniciando configuración:', error);
      addToast('❌ Error al reiniciar la configuración', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [isAdmin, token, addToast, cargarConfiguracion, agregarEvento, authUser]);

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
      addToast(`🔄 ${ultimoMovimientoGlobal.lote || ultimoMovimientoGlobal.loteCodigo} → ${ultimoMovimientoGlobal.area || ultimoMovimientoGlobal.areaDestino}`, 'info');
    }
  }, [ultimoMovimientoGlobal, addToast]);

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
        memoriaUso: Math.round(performance.memory?.usedJSHeapSize / 1048576) || 0,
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

  const handleLogout = useCallback(async () => {
    addToast('🔄 Cerrando sesión...', 'info');
    await logout();
  }, [logout, addToast]);

  // ============================================
  // MEMOIZACIÓN
  // ============================================
  const statsItems = useMemo(() => [
    { value: stats.totalLotes, label: 'Total Lotes', icon: '📦', color: '#667eea' },
    { value: stats.lotesActivos, label: 'Lotes Activos', icon: '🟢', color: '#28a745' },
    { value: stats.lotesCompletados, label: 'Completados', icon: '✅', color: '#20c997' },
    { value: `${stats.eficienciaGlobal}%`, label: 'Eficiencia', icon: '📈', color: '#764ba2' },
    { value: stats.lotesHoy, label: 'Lotes Hoy', icon: '📅', color: '#f59e0b' },
    { value: stats.promedioTiempo, label: 'Tiempo Promedio', icon: '⏱️', color: '#ef4444' }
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
      {/* TOASTS */}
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

      {/* HEADER */}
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

      {/* NOTIFICACIÓN DE ÚLTIMO MOVIMIENTO */}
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

      {/* GRID PRINCIPAL */}
      <div className="config-grid premium">
        {/* TARJETA DE USUARIO */}
        <div className="config-card user-card premium">
          <div className="card-glow"></div>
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
            <InfoRow label="Último acceso" value={authUser?.ultimoAcceso || new Date().toLocaleString()} icon="🕐" />
          </div>

          <button className="logout-button premium" onClick={handleLogout}>
            <span className="btn-icon">🚪</span>
            <span>Cerrar Sesión</span>
          </button>
        </div>

        {/* TARJETA DE EMPRESA */}
        <div className="config-card company-card premium">
          <div className="card-header">
            <h2>🏢 Datos de la Empresa</h2>
            {isAdmin && !isEditing && (
              <button className="edit-icon-btn" onClick={() => setIsEditing(true)}>
                ✏️
              </button>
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
                <input
                  type="text"
                  name="nombre"
                  value={companyData.nombre}
                  onChange={handleInputChange}
                  placeholder="Ej: TEGRA Manufacturing"
                />
              </div>
              <div className="form-group">
                <label>Dirección</label>
                <input
                  type="text"
                  name="direccion"
                  value={companyData.direccion}
                  onChange={handleInputChange}
                  placeholder="Dirección completa"
                />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Teléfono</label>
                  <input
                    type="tel"
                    name="telefono"
                    value={companyData.telefono}
                    onChange={handleInputChange}
                    placeholder="+504 XXXX-XXXX"
                  />
                </div>
                <div className="form-group">
                  <label>Email</label>
                  <input
                    type="email"
                    name="email"
                    value={companyData.email}
                    onChange={handleInputChange}
                    placeholder="contacto@empresa.com"
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Sitio Web</label>
                  <input
                    type="text"
                    name="sitioWeb"
                    value={companyData.sitioWeb}
                    onChange={handleInputChange}
                    placeholder="www.empresa.com"
                  />
                </div>
                <div className="form-group">
                  <label>RTN</label>
                  <input
                    type="text"
                    name="rtn"
                    value={companyData.rtn}
                    onChange={handleInputChange}
                    placeholder="RTN de la empresa"
                  />
                </div>
              </div>
              <div className="form-actions-premium">
                <button className="cancel-btn" onClick={() => setIsEditing(false)}>
                  Cancelar
                </button>
                <button className="save-btn" onClick={guardarConfiguracion} disabled={isLoading}>
                  {isLoading ? 'Guardando...' : 'Guardar Cambios'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* TARJETA DE SISTEMA */}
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
            <InfoRow label="Conexiones Activas" value={system.conexionesActivas} icon="🔌" />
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
              <button className="sync-btn" onClick={sincronizarConServidor}>
                <span className="btn-icon">🔄</span>
                Sincronizar Ahora
              </button>
              
              {isAdmin && (
                <>
                  <button className="clear-cache-btn" onClick={limpiarCache}>
                    <span className="btn-icon">🗑️</span>
                    Limpiar Caché
                  </button>
                  <button className="reset-btn" onClick={reiniciarConfiguracion}>
                    <span className="btn-icon">⚠️</span>
                    Reiniciar Configuración
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* FOOTER */}
      <div className="config-footer-premium">
        <div className="footer-left">
          <span className="copyright">© {new Date().getFullYear()} {companyData.nombre || 'TEGRA Manufacturing'}</span>
          <span className="separator">•</span>
          <span className="version">Versión {system.version}</span>
        </div>
        <div className="footer-right">
          <span className="build">Build: {system.version}.{Math.floor(Math.random() * 1000)}</span>
          <span className="separator">•</span>
          <span className="cache-status">Caché: {cacheRef.current.size} items</span>
        </div>
      </div>

      <style>{`
        .config-container.premium {
          background: linear-gradient(135deg, #667eea20 0%, #764ba220 100%);
          min-height: 100vh;
        }

        .config-header.premium {
          background: rgba(255,255,255,0.95);
          backdrop-filter: blur(10px);
          border-radius: 20px;
        }

        .logo-header {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .logo-icon {
          font-size: 2rem;
        }

        .datetime-card {
          display: flex;
          gap: 20px;
          padding: 10px 20px;
          background: linear-gradient(135deg, #667eea, #764ba2);
          border-radius: 15px;
          color: white;
        }

        .datetime-card .date, .datetime-card .time {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .movimiento-flotante {
          position: fixed;
          bottom: 20px;
          right: 20px;
          background: linear-gradient(135deg, #667eea, #764ba2);
          color: white;
          padding: 12px 20px;
          border-radius: 50px;
          animation: slideInRight 0.3s ease;
          z-index: 1000;
          box-shadow: 0 5px 20px rgba(0,0,0,0.2);
        }

        @keyframes slideInRight {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }

        .user-avatar-premium {
          position: relative;
          width: 120px;
          height: 120px;
          margin: 0 auto 20px;
        }

        .avatar-ring {
          width: 100%;
          height: 100%;
          border-radius: 50%;
          background: linear-gradient(135deg, #667eea, #764ba2);
          display: flex;
          align-items: center;
          justify-content: center;
          animation: pulse 2s infinite;
        }

        .avatar-core {
          width: 100px;
          height: 100px;
          border-radius: 50%;
          background: white;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 3rem;
          font-weight: bold;
          color: #667eea;
        }

        .user-role-badge {
          display: inline-block;
          padding: 8px 20px;
          border-radius: 30px;
          color: white;
          font-weight: 600;
          margin-bottom: 20px;
        }

        .user-info-premium {
          background: #f8f9fa;
          border-radius: 15px;
          padding: 15px;
          margin: 20px 0;
        }

        .info-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
          gap: 15px;
        }

        .info-item {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px;
          background: #f8f9fa;
          border-radius: 12px;
          transition: all 0.2s ease;
        }

        .info-item:hover {
          background: #e9ecef;
          transform: translateX(5px);
        }

        .info-icon {
          font-size: 1.5rem;
        }

        .info-details {
          flex: 1;
        }

        .info-details label {
          display: block;
          font-size: 0.7rem;
          color: #6c757d;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        .info-details p {
          margin: 0;
          font-weight: 600;
          color: #333;
        }

        .stats-grid-premium {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 12px;
          margin: 20px 0;
        }

        .stat-item {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 15px;
          background: linear-gradient(135deg, #f8f9fa, #e9ecef);
          border-radius: 12px;
          transition: all 0.3s ease;
          cursor: pointer;
        }

        .stat-item:hover {
          transform: translateY(-3px);
          background: linear-gradient(135deg, var(--stat-color), var(--stat-color)dd);
        }

        .stat-item:hover .stat-value,
        .stat-item:hover .stat-label {
          color: white;
        }

        .stat-icon {
          font-size: 2rem;
        }

        .stat-content {
          flex: 1;
        }

        .stat-value {
          display: block;
          font-size: 1.5rem;
          font-weight: 700;
          color: var(--stat-color);
        }

        .stat-label {
          display: block;
          font-size: 0.7rem;
          color: #6c757d;
        }

        .system-info-premium {
          margin: 20px 0;
        }

        .info-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 12px 0;
          border-bottom: 1px solid #e9ecef;
        }

        .info-label {
          display: flex;
          align-items: center;
          gap: 8px;
          color: #6c757d;
          font-size: 0.85rem;
        }

        .info-value {
          font-weight: 600;
          color: #333;
        }

        .sync-status-premium {
          background: #f8f9fa;
          border-radius: 15px;
          padding: 20px;
          margin-top: 20px;
        }

        .status-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 20px;
          flex-wrap: wrap;
          gap: 15px;
        }

        .status-badge {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px 16px;
          border-radius: 30px;
          font-size: 0.85rem;
          font-weight: 600;
        }

        .status-badge.synced {
          background: #d4edda;
          color: #155724;
        }

        .status-badge.unsynced {
          background: #f8d7da;
          color: #721c24;
        }

        .sync-time {
          display: flex;
          gap: 10px;
          font-size: 0.85rem;
        }

        .sync-time .value {
          font-family: monospace;
          font-weight: 600;
          color: #667eea;
        }

        .action-buttons {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .sync-btn, .clear-cache-btn, .reset-btn {
          padding: 12px 20px;
          border: none;
          border-radius: 10px;
          font-weight: 600;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          transition: all 0.3s ease;
        }

        .sync-btn {
          background: linear-gradient(135deg, #28a745, #20c997);
          color: white;
        }

        .clear-cache-btn {
          background: linear-gradient(135deg, #f59e0b, #e67e22);
          color: white;
        }

        .reset-btn {
          background: linear-gradient(135deg, #ef4444, #dc2626);
          color: white;
        }

        .sync-btn:hover, .clear-cache-btn:hover, .reset-btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 5px 15px rgba(0,0,0,0.2);
        }

        .form-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 15px;
        }

        .form-actions-premium {
          display: flex;
          gap: 15px;
          margin-top: 25px;
        }

        .save-btn {
          flex: 2;
          padding: 12px;
          background: linear-gradient(135deg, #28a745, #20c997);
          color: white;
          border: none;
          border-radius: 10px;
          font-weight: 600;
          cursor: pointer;
        }

        .cancel-btn {
          flex: 1;
          padding: 12px;
          background: linear-gradient(135deg, #6c757d, #5a6268);
          color: white;
          border: none;
          border-radius: 10px;
          font-weight: 600;
          cursor: pointer;
        }

        .config-footer-premium {
          margin-top: 30px;
          padding: 20px;
          background: rgba(255,255,255,0.95);
          border-radius: 15px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 15px;
        }

        .footer-left, .footer-right {
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: 0.85rem;
          color: #6c757d;
        }

        .separator {
          color: #dee2e6;
        }

        .loading-spinner {
          display: flex;
          justify-content: center;
          align-items: center;
          gap: 8px;
          min-height: 400px;
        }

        .spinner-ring {
          width: 12px;
          height: 12px;
          border-radius: 50%;
          background: linear-gradient(135deg, #667eea, #764ba2);
          animation: bounce 0.5s ease infinite alternate;
        }

        .spinner-ring:nth-child(2) { animation-delay: 0.1s; }
        .spinner-ring:nth-child(3) { animation-delay: 0.2s; }

        @keyframes bounce {
          from { transform: translateY(0); opacity: 0.5; }
          to { transform: translateY(-20px); opacity: 1; }
        }

        .toast-container-premium {
          position: fixed;
          top: 20px;
          right: 20px;
          z-index: 10000;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .toast-premium {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px 20px;
          background: white;
          border-radius: 12px;
          box-shadow: 0 5px 20px rgba(0,0,0,0.15);
          animation: slideIn 0.3s ease;
          min-width: 280px;
          position: relative;
          overflow: hidden;
        }

        .toast-premium.success { border-left: 4px solid #28a745; }
        .toast-premium.error { border-left: 4px solid #dc3545; }
        .toast-premium.info { border-left: 4px solid #17a2b8; }
        .toast-premium.warning { border-left: 4px solid #ffc107; }

        .toast-progress-bar {
          position: absolute;
          bottom: 0;
          left: 0;
          height: 3px;
          background: linear-gradient(90deg, #667eea, #764ba2);
          animation: progress 5s linear forwards;
        }

        @keyframes progress {
          from { width: 100%; }
          to { width: 0%; }
        }

        .toast-close {
          background: none;
          border: none;
          font-size: 1.2rem;
          cursor: pointer;
          color: #999;
          margin-left: auto;
        }

        @media (max-width: 768px) {
          .form-row {
            grid-template-columns: 1fr;
          }
          
          .stats-grid-premium {
            grid-template-columns: repeat(2, 1fr);
          }
          
          .info-grid {
            grid-template-columns: 1fr;
          }
          
          .config-footer-premium {
            flex-direction: column;
            text-align: center;
          }
        }
      `}</style>
    </div>
  );
};

export default Configuration;