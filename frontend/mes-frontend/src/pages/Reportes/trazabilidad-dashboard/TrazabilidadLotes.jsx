import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import './TrazabilidadLotes.css';
import TrackingLote from './TrackingLote';
import { useWebSocket } from '../../../context/WebSocketContext';
import { useProduccion } from '../../../context/ProduccionContext';

const API_URL = 'http://localhost:5001/api';

const AREAS_CON_CODIGOS = [
  { id: 1, nombre: 'Recepción', codigo: '9001', icono: '📥', color: '#6366f1', orden: 1 },
  { id: 2, nombre: 'RH', codigo: '9002', icono: '👥', color: '#ef4444', orden: 2 },
  { id: 3, nombre: 'Diseño', codigo: '9003', icono: '🎨', color: '#8b5cf6', orden: 3 },
  { id: 4, nombre: 'Plotter', codigo: '9004', icono: '✂️', color: '#a855f7', orden: 4 },
  { id: 5, nombre: 'Sublimado', codigo: '9006', icono: '🖨️', color: '#ec4899', orden: 5 },
  { id: 6, nombre: 'Colorimetría', codigo: '9007', icono: '🎨', color: '#14b8a6', orden: 6 },
  { id: 7, nombre: 'Preparación', codigo: '9008', icono: '⚙️', color: '#64748b', orden: 7 },
  { id: 8, nombre: 'Calidad', codigo: '9009', icono: '✅', color: '#10b981', orden: 8 },
  { id: 9, nombre: 'Incompleto', codigo: '9012', icono: '⚠️', color: '#ef4444', orden: 9 }
];

const TrazabilidadLotes = () => {
  const { connected: wsConnected, lastMessage } = useWebSocket();
  const { agregarEvento: agregarEventoGlobal } = useProduccion();

  const [lotes, setLotes] = useState([]);
  const [areas, setAreas] = useState(AREAS_CON_CODIGOS);
  const [loteSeleccionado, setLoteSeleccionado] = useState(null);
  const [codigoEscaneado, setCodigoEscaneado] = useState('');
  const [mensajeEscaner, setMensajeEscaner] = useState('📡 Escanea un ÁREA (9001-9009)');
  const [tipoMensaje, setTipoMensaje] = useState('info');
  const [animacionActiva, setAnimacionActiva] = useState(false);
  const [modoEscaner, setModoEscaner] = useState(true);
  const [eventos, setEventos] = useState([]);
  const [ultimoEscaneo, setUltimoEscaneo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [conectado, setConectado] = useState(false);
  const [movimientosLote, setMovimientosLote] = useState([]);
  const [estadisticasMovimientos, setEstadisticasMovimientos] = useState(null);
  const [cargandoMovimientos, setCargandoMovimientos] = useState(false);
  const [areaEnCola, setAreaEnCola] = useState(null);
  
  const isUpdatingRef = useRef(false);
  const lastUpdateRef = useRef(0);
  
  const [scannerMinimizado, setScannerMinimizado] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [ultimaPosicionScroll, setUltimaPosicionScroll] = useState(0);
  const [vistaLotes, setVistaLotes] = useState('activos');
  const [filtroArea, setFiltroArea] = useState('todas');
  const [modoOscuro, setModoOscuro] = useState(false);
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [vistaCompacta, setVistaCompacta] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [filtrosAvanzados, setFiltrosAvanzados] = useState({
    prioridad: 'todas',
    cliente: '',
    producto: ''
  });
  
  const inputRef = useRef(null);
  const mainContentRef = useRef(null);
  const [notificaciones, setNotificaciones] = useState([]);
  const [stats, setStats] = useState({
    totalLotes: 0,
    lotesActivos: 0,
    lotesCompletados: 0,
    eficienciaGlobal: 0,
    tiempoPromedio: 0
  });

  const cargarLotes = useCallback(async () => {
    const now = Date.now();
    if (isUpdatingRef.current || (now - lastUpdateRef.current < 500)) return;
    
    isUpdatingRef.current = true;
    lastUpdateRef.current = now;
    
    try {
      setLoading(true);
      const response = await fetch(`${API_URL}/lotes`);
      if (response.ok) {
        const data = await response.json();
        setLotes(data);
        
        const activos = data.filter(l => l.estado !== 'completado').length;
        const completados = data.filter(l => l.estado === 'completado').length;
        const eficiencia = data.length > 0 ? Math.round((completados / data.length) * 100) : 0;
        
        setStats({
          totalLotes: data.length,
          lotesActivos: activos,
          lotesCompletados: completados,
          eficienciaGlobal: eficiencia,
          tiempoPromedio: Math.round(data.reduce((acc, l) => acc + (l.progreso || 0), 0) / (data.length || 1))
        });
        
        return data;
      }
      return [];
    } catch (error) {
      console.error('Error cargando lotes:', error);
      return [];
    } finally {
      setLoading(false);
      isUpdatingRef.current = false;
    }
  }, []);

  const cargarMovimientosLote = useCallback(async (loteId) => {
    if (!loteId) return;
    setCargandoMovimientos(true);
    try {
      const response = await fetch(`${API_URL}/lotes/${loteId}/movimientos`);
      if (response.ok) {
        const data = await response.json();
        setMovimientosLote(data.movimientos || []);
        setEstadisticasMovimientos(data.estadisticas || null);
      } else {
        setMovimientosLote([]);
        setEstadisticasMovimientos(null);
      }
    } catch (error) {
      console.error('Error cargando movimientos:', error);
      setMovimientosLote([]);
      setEstadisticasMovimientos(null);
    } finally {
      setCargandoMovimientos(false);
    }
  }, []);

  const crearLote = async (loteData) => {
    try {
      const response = await fetch(`${API_URL}/lotes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loteData)
      });
      if (response.ok) {
        const nuevoLote = await response.json();
        agregarNotificacion(`✅ Lote ${nuevoLote.codigo} creado en ${nuevoLote.areaActual}`, 'success');
        await cargarLotes();
        return nuevoLote;
      }
      return null;
    } catch (error) {
      console.error('Error creando lote:', error);
      return null;
    }
  };

  const moverLote = async (loteId, areaId, loteCodigo, areaOrigen, areaDestino) => {
    try {
      const response = await fetch(`${API_URL}/lotes/${loteId}/mover`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ areaId: parseInt(areaId), areaNombre: areaDestino, operador: 'Escáner' })
      });
      
      if (response.ok) {
        const loteActualizado = await response.json();
        agregarNotificacion(`✅ Lote ${loteCodigo} movido a ${areaDestino}`, 'success');
        await cargarLotes();
        
        if (loteSeleccionado?.id === loteId) {
          await cargarMovimientosLote(loteId);
        }
        
        return loteActualizado;
      } else {
        const error = await response.json();
        agregarNotificacion(`❌ ${error.error || 'Error al mover lote'}`, 'error');
        return null;
      }
    } catch (error) {
      console.error('Error moviendo lote:', error);
      agregarNotificacion('❌ Error de conexión', 'error');
      return null;
    }
  };

  const eliminarLoteAPI = async (loteId, loteCodigo) => {
    try {
      const response = await fetch(`${API_URL}/lotes/${loteId}`, { method: 'DELETE' });
      if (response.ok) {
        agregarNotificacion(`🗑️ Lote ${loteCodigo} eliminado`, 'info');
        await cargarLotes();
        if (loteSeleccionado?.id === loteId) {
          setLoteSeleccionado(null);
          setMovimientosLote([]);
          setEstadisticasMovimientos(null);
        }
        return true;
      }
      return false;
    } catch (error) {
      console.error('Error eliminando lote:', error);
      return false;
    }
  };

  useEffect(() => {
    if (lastMessage && lastMessage.type) {
      setTimeout(() => cargarLotes(), 100);
      
      if (lastMessage.type === 'MOVIMIENTO_LOTE') {
        agregarEventoLocal('lote', `📦 Lote ${lastMessage.data.lote} → ${lastMessage.data.hacia}`);
        setUltimoEscaneo({ lote: lastMessage.data.lote, area: lastMessage.data.hacia, timestamp: new Date() });
        setTimeout(() => setUltimoEscaneo(null), 3000);
        
        if (loteSeleccionado?.codigo === lastMessage.data.lote) {
          cargarMovimientosLote(loteSeleccionado.id);
        }
      } else if (lastMessage.type === 'NUEVO_LOTE') {
        agregarEventoLocal('success', `🆕 Nuevo lote: ${lastMessage.data.lote.codigo}`);
      } else if (lastMessage.type === 'LOTE_ELIMINADO') {
        agregarEventoLocal('info', `🗑️ Lote ${lastMessage.data.lote} eliminado`);
      }
    }
  }, [lastMessage, cargarLotes, loteSeleccionado, cargarMovimientosLote]);

  useEffect(() => {
    const init = async () => {
      await cargarLotes();
      setConectado(true);
      agregarNotificacion('✅ Conectado al servidor', 'success');
    };
    init();
  }, [cargarLotes]);

  useEffect(() => {
    if (loteSeleccionado?.id) {
      cargarMovimientosLote(loteSeleccionado.id);
    } else {
      setMovimientosLote([]);
      setEstadisticasMovimientos(null);
    }
  }, [loteSeleccionado, cargarMovimientosLote]);

  useEffect(() => {
    if (areas.length > 0 && lotes.length > 0) {
      const areasActualizadas = areas.map(area => ({
        ...area,
        lotesActuales: lotes.filter(l => l.areaActual === area.nombre).length
      }));
      setAreas(areasActualizadas);
    }
  }, [lotes]);

  useEffect(() => {
    const handleScroll = () => {
      if (mainContentRef.current) {
        const scrollTop = mainContentRef.current.scrollTop;
        setShowScrollTop(scrollTop > 400);
        if (scrollTop > 100 && scrollTop > ultimaPosicionScroll) {
          setScannerMinimizado(true);
        } else if (scrollTop < ultimaPosicionScroll - 10 && scrollTop < 100) {
          setScannerMinimizado(false);
        }
        setUltimaPosicionScroll(scrollTop);
      }
    };
    const currentRef = mainContentRef.current;
    if (currentRef) currentRef.addEventListener('scroll', handleScroll);
    return () => { if (currentRef) currentRef.removeEventListener('scroll', handleScroll); };
  }, [ultimaPosicionScroll]);

  useEffect(() => {
    if (!scannerMinimizado && modoEscaner && inputRef.current) {
      inputRef.current.focus();
    }
  }, [scannerMinimizado, modoEscaner]);

  useEffect(() => {
    const modoGuardado = localStorage.getItem('modoOscuro') === 'true';
    setModoOscuro(modoGuardado);
  }, []);

  useEffect(() => {
    localStorage.setItem('modoOscuro', modoOscuro);
  }, [modoOscuro]);

  const agregarNotificacion = (mensaje, tipo = 'info') => {
    const id = Date.now();
    setNotificaciones(prev => [...prev, { id, mensaje, tipo }]);
    setTimeout(() => {
      setNotificaciones(prev => prev.filter(n => n.id !== id));
    }, 3000);
  };

  const agregarEventoLocal = (tipo, mensaje, loteRef = '') => {
    const nuevoEvento = {
      id: Date.now() + Math.random(),
      tipo,
      mensaje,
      loteRef,
      timestamp: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    };
    setEventos(prev => [nuevoEvento, ...prev.slice(0, 49)]);
  };

  const scrollToTop = () => {
    if (mainContentRef.current) {
      mainContentRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      setScannerMinimizado(false);
    }
  };

  const procesarEscaneo = async () => {
    const codigo = codigoEscaneado.trim().toUpperCase();
    if (!codigo) return;

    setAnimacionActiva(true);
    setTimeout(() => setAnimacionActiva(false), 500);
    setMensajeEscaner(`⏳ Procesando: ${codigo}...`);
    setTipoMensaje('info');

    const areaEscaneada = AREAS_CON_CODIGOS.find(a => a.codigo === codigo);
    
    if (areaEscaneada) {
      setAreaEnCola(areaEscaneada);
      setMensajeEscaner(`✅ Área: ${areaEscaneada.nombre} seleccionada. AHORA escanea el LOTE`);
      setTipoMensaje('success');
      agregarEventoLocal('area', `📍 Área seleccionada: ${areaEscaneada.nombre} - Esperando lote`);
      if (navigator.vibrate) navigator.vibrate(30);
      setCodigoEscaneado('');
      return;
    }

    if (!areaEnCola) {
      setMensajeEscaner(`⚠️ PRIMERO debes escanear un ÁREA (9001-9009) antes de escanear el lote`);
      setTipoMensaje('error');
      setTimeout(() => {
        setMensajeEscaner('📡 Escanea un ÁREA primero (9001-9009)');
        setTipoMensaje('info');
      }, 2000);
      setCodigoEscaneado('');
      return;
    }

    const areaDestino = areaEnCola;
    const loteExistente = lotes.find(l => l.codigo === codigo || l.id === codigo);

    if (loteExistente) {
      setMensajeEscaner(`✅ Moviendo lote ${loteExistente.codigo} a ${areaDestino.nombre}...`);
      setTipoMensaje('success');
      agregarEventoLocal('lote', `📦 Lote ${loteExistente.codigo} → ${areaDestino.nombre}`, loteExistente.id);
      
      await moverLote(loteExistente.id, areaDestino.id, loteExistente.codigo, loteExistente.areaActual, areaDestino.nombre);
      
      setAreaEnCola(null);
      setTimeout(() => {
        setMensajeEscaner('📡 Escanea un ÁREA (9001-9009) para el próximo movimiento');
        setTipoMensaje('info');
      }, 2000);
      
    } else {
      setMensajeEscaner(`🆕 Creando nuevo lote: ${codigo} en ${areaDestino.nombre}...`);
      
      await crearLote({
        codigo: codigo,
        producto: 'Pendiente',
        cliente: 'Pendiente',
        cantidad: 100,
        prioridad: 'media',
        areaActual: areaDestino.nombre
      });
      
      setAreaEnCola(null);
      setTimeout(() => {
        setMensajeEscaner('📡 Escanea un ÁREA (9001-9009) para el próximo movimiento');
        setTipoMensaje('info');
      }, 2000);
    }
    
    setCodigoEscaneado('');
  };

  const eliminarLote = async (loteId, loteCodigo) => {
    if (window.confirm(`¿Eliminar el lote ${loteCodigo}?`)) {
      await eliminarLoteAPI(loteId, loteCodigo);
      if (loteSeleccionado?.id === loteId) {
        setLoteSeleccionado(null);
      }
    }
  };

  const lotesFiltrados = useMemo(() => {
    return lotes
      .filter(lote => {
        if (vistaLotes === 'activos') return lote.estado !== 'completado';
        if (vistaLotes === 'completados') return lote.estado === 'completado';
        return true;
      })
      .filter(lote => {
        if (filtroArea === 'todas') return true;
        return lote.areaActual === filtroArea;
      })
      .filter(lote => {
        if (filtrosAvanzados.prioridad !== 'todas') return lote.prioridad === filtrosAvanzados.prioridad;
        return true;
      })
      .filter(lote => {
        if (filtrosAvanzados.cliente) return lote.cliente?.toLowerCase().includes(filtrosAvanzados.cliente.toLowerCase());
        return true;
      })
      .filter(lote => {
        if (busqueda) {
          const busquedaLower = busqueda.toLowerCase();
          return (lote.codigo || '').toLowerCase().includes(busquedaLower) || 
                 (lote.producto || '').toLowerCase().includes(busquedaLower);
        }
        return true;
      });
  }, [lotes, vistaLotes, filtroArea, filtrosAvanzados, busqueda]);

  return (
    <div className={`trazabilidad-container ${modoOscuro ? 'dark-mode' : ''} ${vistaCompacta ? 'compact-view' : ''}`} ref={mainContentRef}>
      
      <div className={`connection-status ${conectado ? 'connected' : 'disconnected'}`}>
        <span className="status-dot"></span>
        <span>{conectado ? '🟢 Servidor Conectado' : '🔴 Sin Conexión'}</span>
        {wsConnected && <span className="connection-badge">LIVE</span>}
      </div>

      <div className="floating-premium-toasts">
        {notificaciones.slice(0, 3).map(notif => (
          <div key={notif.id} className={`toast-premium ${notif.tipo}`}>
            <span className="toast-icon">{notif.tipo === 'success' ? '✅' : notif.tipo === 'error' ? '❌' : 'ℹ️'}</span>
            <span className="toast-message">{notif.mensaje}</span>
            <div className="toast-progress"></div>
          </div>
        ))}
      </div>

      {ultimoEscaneo && (
        <div className="movimiento-notificacion">
          <span className="movimiento-icon">🔄</span>
          <span className="movimiento-text">{ultimoEscaneo.lote} → {ultimoEscaneo.area}</span>
          <span className="movimiento-time">ahora</span>
          <div className="movimiento-progress"></div>
        </div>
      )}

      {scannerMinimizado && (
        <button className="expand-scanner-btn" onClick={() => setScannerMinimizado(false)} title="Mostrar escáner">
          <span className="expand-icon">📷</span>
          <span className="expand-tooltip">Mostrar escáner</span>
        </button>
      )}

      <header className="app-header">
        <div className="header-top">
          <div className="header-left">
            <div className="logo-area">
              <div className="logo-icon-wrapper">
                <span className="logo-icon">🏭</span>
                <div className="logo-glow"></div>
              </div>
              <div className="logo-text">
                <h1 className="app-title">TEGRA ERP <span className="title-badge">PRO</span></h1>
                <span className="app-subtitle">Trazabilidad - Centro de Control</span>
              </div>
            </div>
            <div className="header-date">
              <span className="date-icon">📅</span>
              <div className="date-info">
                <span className="date-full">{new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^\w/, c => c.toUpperCase())}</span>
                <span className="time-full">{new Date().toLocaleTimeString('es-ES')}</span>
              </div>
            </div>
          </div>

          <div className="header-right">
            <button className="theme-toggle" onClick={() => setModoOscuro(!modoOscuro)} title={modoOscuro ? 'Modo claro' : 'Modo oscuro'}>
              {modoOscuro ? '☀️' : '🌙'}
            </button>
            <button className="compact-toggle" onClick={() => setVistaCompacta(!vistaCompacta)} title={vistaCompacta ? 'Vista normal' : 'Vista compacta'}>
              {vistaCompacta ? '🔲' : '📱'}
            </button>

            <div className="stats-badge">
              <div className="stat-item">
                <span className="stat-value">{stats.lotesActivos}</span>
                <span className="stat-label">Activos</span>
              </div>
              <div className="stat-divider"></div>
              <div className="stat-item">
                <span className="stat-value">{stats.eficienciaGlobal}%</span>
                <span className="stat-label">Eficiencia</span>
              </div>
            </div>

            <div className={`scanner-status ${modoEscaner ? 'active' : ''}`}>
              <div className="status-indicator">
                <span className="status-pulse"></span>
                <span className="status-text">{modoEscaner ? 'Escáner activo' : 'Inactivo'}</span>
              </div>
            </div>

            <button className={`scanner-toggle ${modoEscaner ? 'active' : ''}`} onClick={() => setModoEscaner(!modoEscaner)}>
              <span className="toggle-icon">{modoEscaner ? '🔴' : '🟢'}</span>
              <span className="toggle-text">{modoEscaner ? 'Desactivar' : 'Activar'}</span>
            </button>

            <div className="user-profile">
              <div className="user-avatar">
                <span>OP</span>
                <div className="avatar-status online"></div>
              </div>
              <div className="user-info">
                <span className="user-name">Operador</span>
                <span className="user-role">Sistema</span>
              </div>
            </div>
          </div>
        </div>

        <div className={`scanner-panel ${scannerMinimizado ? 'minimizado' : ''}`}>
          <div className="scanner-container">
            <div className="scanner-header">
              <h3><span className="title-icon">📷</span> Escáner de Trazabilidad</h3>
              <div className="formatos-ayuda">
                {AREAS_CON_CODIGOS.slice(0, 5).map(area => (
                  <span key={area.codigo} className="formato-badge area" style={{ background: area.color + '20', color: area.color }}>
                    {area.codigo}
                  </span>
                ))}
                <span className="formato-badge lote">Código de lote</span>
              </div>
              <button className="minimize-scanner-btn" onClick={() => setScannerMinimizado(true)} title="Minimizar escáner">−</button>
            </div>

            <div className="scanner-input-group">
              <div className="input-wrapper">
                <span className="input-icon">🔍</span>
                <input
                  ref={inputRef}
                  type="text"
                  className={`scanner-input ${animacionActiva ? 'pulse' : ''}`}
                  value={codigoEscaneado}
                  onChange={(e) => setCodigoEscaneado(e.target.value.toUpperCase())}
                  onKeyPress={(e) => e.key === 'Enter' && procesarEscaneo()}
                  placeholder="1. ESCANEA ÁREA (9001-9009) → 2. ESCANEA LOTE"
                  disabled={!modoEscaner}
                  autoComplete="off"
                />
                {codigoEscaneado && <button className="input-clear" onClick={() => setCodigoEscaneado('')}>✕</button>}
              </div>
              <button className={`scanner-button ${animacionActiva ? 'pulse' : ''}`} onClick={procesarEscaneo} disabled={!codigoEscaneado}>
                <span className="btn-text">Procesar</span>
                <span className="btn-arrow">→</span>
              </button>
            </div>

            <div className={`scanner-message ${tipoMensaje}`}>
              <span className="message-icon">
                {tipoMensaje === 'success' && '✅'}
                {tipoMensaje === 'error' && '❌'}
                {tipoMensaje === 'info' && 'ℹ️'}
              </span>
              <span className="message-text">{mensajeEscaner}</span>
              <div className="message-progress"></div>
            </div>

            <div className="queue-indicator">
              <div className="queue-title">
                <span className="queue-icon">📋</span>
                <span>Cola de escaneo</span>
              </div>
              <div className="queue-items">
                <div className={`queue-step ${areaEnCola ? 'active' : 'pending'}`}>
                  <div className="step-number">1</div>
                  <div className="step-content">
                    <strong>Área</strong>
                    <span>{areaEnCola ? areaEnCola.nombre : 'Esperando área...'}</span>
                  </div>
                  {areaEnCola && <div className="step-check">✓</div>}
                </div>
                <div className="queue-arrow">→</div>
                <div className={`queue-step ${areaEnCola ? 'ready' : 'pending'}`}>
                  <div className="step-number">2</div>
                  <div className="step-content">
                    <strong>Lote</strong>
                    <span>{areaEnCola ? 'Listo para escanear' : 'Esperando área primero'}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="scanner-instrucciones">
              <div className="instruccion-paso active">
                <div className="paso-numero">1</div>
                <div className="paso-contenido">
                  <strong>ESCANEAR ÁREA</strong>
                  <span>Códigos: 9001 (Recepción), 9002 (RH), 9003 (Diseño), 9004 (Plotter), 9006 (Sublimado), 9007 (Colorimetría), 9008 (Prep.), 9009 (Calidad), 9012 (Incompleto)</span>
                </div>
              </div>
              <div className="instruccion-paso">
                <div className="paso-numero">2</div>
                <div className="paso-contenido">
                  <strong>ESCANEAR LOTE</strong>
                  <span>Código del lote (ej: V132274/IF2128)</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="kpi-tiempo-real">
          <div className="kpi-item"><span className="kpi-icon">📊</span><div className="kpi-content"><span className="kpi-label">En proceso</span><span className="kpi-valor">{stats.lotesActivos}</span></div></div>
          <div className="kpi-item"><span className="kpi-icon">✅</span><div className="kpi-content"><span className="kpi-label">Completados</span><span className="kpi-valor">{stats.lotesCompletados}</span></div></div>
          <div className="kpi-item"><span className="kpi-icon">⚡</span><div className="kpi-content"><span className="kpi-label">Eficiencia</span><span className="kpi-valor">{stats.eficienciaGlobal}%</span></div></div>
          <div className="kpi-item"><span className="kpi-icon">📈</span><div className="kpi-content"><span className="kpi-label">Progreso</span><span className="kpi-valor">{stats.tiempoPromedio}%</span></div></div>
        </div>
      </header>

      <main className="app-main">
        <div className="tabs-container">
          <div className="tabs-header">
            <div className="lotes-tabs">
              <button className={`tab-btn ${vistaLotes === 'activos' ? 'active' : ''}`} onClick={() => setVistaLotes('activos')}>
                <span className="tab-icon">📋</span> Activos
                <span className="tab-count">{lotes.filter(l => l.estado !== 'completado').length}</span>
              </button>
              <button className={`tab-btn ${vistaLotes === 'completados' ? 'active' : ''}`} onClick={() => setVistaLotes('completados')}>
                <span className="tab-icon">✅</span> Completados
                <span className="tab-count">{lotes.filter(l => l.estado === 'completado').length}</span>
              </button>
              <button className={`tab-btn ${vistaLotes === 'todos' ? 'active' : ''}`} onClick={() => setVistaLotes('todos')}>
                <span className="tab-icon">📊</span> Todos
                <span className="tab-count">{lotes.length}</span>
              </button>
            </div>

            <div className="filters-actions">
              <button className={`filter-toggle-btn ${mostrarFiltros ? 'active' : ''}`} onClick={() => setMostrarFiltros(!mostrarFiltros)}>
                <span className="btn-icon">🔍</span> Filtros
              </button>
              <select className="area-filter" value={filtroArea} onChange={(e) => setFiltroArea(e.target.value)}>
                <option value="todas">🌐 Todas las áreas</option>
                {AREAS_CON_CODIGOS.map(area => (
                  <option key={area.id} value={area.nombre}>{area.icono} {area.nombre} ({area.codigo})</option>
                ))}
              </select>
            </div>
          </div>

          {mostrarFiltros && (
            <div className="filtros-avanzados">
              <div className="filtro-group"><label>Buscar</label><input type="text" placeholder="🔍 Buscar lote..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)} /></div>
              <div className="filtro-group"><label>Cliente</label><input type="text" placeholder="Buscar cliente..." value={filtrosAvanzados.cliente} onChange={(e) => setFiltrosAvanzados({...filtrosAvanzados, cliente: e.target.value})} /></div>
              <div className="filtro-group"><label>Prioridad</label>
                <select value={filtrosAvanzados.prioridad} onChange={(e) => setFiltrosAvanzados({...filtrosAvanzados, prioridad: e.target.value})}>
                  <option value="todas">Todas</option><option value="alta">🔴 Alta</option><option value="media">🟡 Media</option><option value="baja">🟢 Baja</option>
                </select>
              </div>
            </div>
          )}

          {loading ? (
            <div className="loading-state"><div className="loading-spinner"></div><p>Cargando lotes...</p></div>
          ) : lotesFiltrados.length > 0 ? (
            <div className="lotes-horizontal">
              {lotesFiltrados.map(lote => {
                const areaActual = AREAS_CON_CODIGOS.find(a => a.nombre === lote.areaActual);
                return (
                  <div key={lote.id} className={`lote-card ${loteSeleccionado?.id === lote.id ? 'selected' : ''} ${lote.estado} ${lote.prioridad === 'alta' ? 'prioridad-alta' : ''}`} onClick={() => setLoteSeleccionado(lote)} style={{ borderLeftColor: areaActual?.color }}>
                    {lote.prioridad === 'alta' && <span className="prioridad-alta-badge">🔴</span>}
                    <div className="card-header"><div className="lote-info"><span className="lote-id">{lote.id}</span><span className="lote-codigo">{lote.codigo?.slice(0, 20)}</span></div><span className={`status-badge ${lote.estado}`}>{lote.estado === 'completado' ? '✅' : lote.estado === 'incompleto' ? '⚠️' : '⚙️'}</span></div>
                    <div className="card-body"><span className="lote-producto">{lote.producto || 'Producto'}</span><div className="lote-cliente"><span className="cliente-nombre">{lote.cliente || 'Cliente'}</span><span className="lote-cantidad">{lote.cantidad || 0}uds</span></div></div>
                    <div className="card-area" style={{ background: areaActual?.color + '15' }}><span className="area-icon">{areaActual?.icono}</span><span className="area-nombre">{lote.areaActual}</span><span className="area-codigo-mini">{areaActual?.codigo}</span></div>
                    <div className="progress-container"><div className="progress-bar"><div className="progress-fill" style={{ width: `${lote.progreso || 0}%`, background: `linear-gradient(90deg, ${areaActual?.color}, ${areaActual?.color}dd)` }}></div></div><span className="progress-text">{lote.progreso || 0}%</span></div>
                    <div className="card-footer"><span className="lote-tiempo">⏱️ {lote.tiempoRestante || '--'}</span><button className="btn-eliminar" onClick={(e) => { e.stopPropagation(); eliminarLote(lote.id, lote.codigo); }} title="Eliminar lote">🗑️</button></div>
                    {loteSeleccionado?.id === lote.id && <span className="selected-glow"></span>}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="no-lotes-message"><div className="empty-state"><span className="empty-icon">📦</span><h3>No hay lotes</h3><p>Escanea un ÁREA (9001-9009) y luego un LOTE para comenzar</p><div className="formatos-ejemplos">{AREAS_CON_CODIGOS.slice(0, 4).map(a => <code key={a.codigo}>{a.codigo}</code>)}<code>V132274/IF2128</code></div></div></div>
          )}
        </div>

        <div className="main-grid" style={{ gridTemplateColumns: '320px 1fr' }}>
          <div className="areas-column">
            <div className="areas-header"><h2><span className="title-icon">🏭</span> Áreas de Producción</h2><div className="header-stats"><span className="areas-count">{AREAS_CON_CODIGOS.length}</span></div></div>
            <div className="areas-list">
              {AREAS_CON_CODIGOS.map(area => {
                const lotesEnArea = lotes.filter(l => l.areaActual === area.nombre);
                const esAreaEnCola = areaEnCola?.nombre === area.nombre;
                return (
                  <div key={area.id} className={`area-item ${esAreaEnCola ? 'en-cola' : ''}`} style={{ borderLeftColor: area.color }} onClick={() => { setCodigoEscaneado(area.codigo); inputRef.current?.focus(); }}>
                    <div className="area-icon-wrapper" style={{ background: area.color + '15' }}><span className="area-icon">{area.icono}</span>{lotesEnArea.length > 0 && <span className="area-badge" style={{ background: area.color }}>{lotesEnArea.length}</span>}</div>
                    <div className="area-details">
                      <div className="area-header"><span className="area-name">{area.nombre}</span><span className="area-code" style={{ color: area.color }}>{area.codigo}</span></div>
                      <div className="area-metrics"><div className="metric"><span className="metric-label">Ocupación</span><div className="metric-bar"><div className="metric-fill" style={{ width: `${Math.min(100, (lotesEnArea.length / 20) * 100)}%`, background: area.color }}></div></div><span className="metric-value">{lotesEnArea.length}/20</span></div></div>
                    </div>
                    {esAreaEnCola && <div className="cola-badge">⏳ En cola</div>}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="tracking-column">
            <TrackingLote 
              loteSeleccionado={loteSeleccionado} 
              areas={AREAS_CON_CODIGOS}
              movimientosReales={movimientosLote}
              estadisticasMovimientos={estadisticasMovimientos}
              cargandoMovimientos={cargandoMovimientos}
            />
          </div>
        </div>
      </main>

      <button className={`scroll-to-top ${showScrollTop ? 'visible' : ''}`} onClick={scrollToTop} title="Volver arriba">↑</button>
    </div>
  );
};

export default TrazabilidadLotes;