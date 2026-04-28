import React, { useState, useEffect, useRef, useCallback } from 'react';
import './Micelanios.css';

// ============================================
// CONFIGURACIÓN API
// ============================================
const API_URL = 'http://localhost:5001/api';
const WS_URL = 'ws://localhost:5002';

const Micelanios = () => {
  // ================ ESTADOS PRINCIPALES ================
  const [currentTime, setCurrentTime] = useState(new Date());
  const [codigo, setCodigo] = useState('');
  const [tipo, setTipo] = useState('');
  const [areaOrigen, setAreaOrigen] = useState('Recepción');
  const [areaDestino, setAreaDestino] = useState('');
  const [cantidad, setCantidad] = useState(1);
  const [observaciones, setObservaciones] = useState('');
  const [loteActivo, setLoteActivo] = useState(null);
  const [loteDetalle, setLoteDetalle] = useState(null);
  const [mensaje, setMensaje] = useState('');
  const [tipoMensaje, setTipoMensaje] = useState('');
  const [mostrarModalLote, setMostrarModalLote] = useState(false);
  const [mostrarModalDetalle, setMostrarModalDetalle] = useState(false);
  const [nuevoLoteNombre, setNuevoLoteNombre] = useState('');
  const [vista, setVista] = useState('dashboard');
  const [loading, setLoading] = useState(false);
  
  // ================ DATOS DEL BACKEND ================
  const [lotes, setLotes] = useState([]);
  const [registros, setRegistros] = useState([]);
  const [areas, setAreas] = useState([]);
  const [estadisticas, setEstadisticas] = useState({
    totalLotes: 0,
    totalRegistros: 0,
    registrosHoy: 0,
    lotesActivos: 0,
    topAreas: [],
    topTipos: []
  });
  
  // ================ CONEXIÓN WEBSOCKET ================
  const [conectado, setConectado] = useState(false);
  const wsRef = useRef(null);
  const scannerRef = useRef(null);

  // ================ TIPOS Y ÁREAS ================
  const tiposMicelanio = [
    'Twill', 'Logos', 'Paneles', 'Mangas', 'Insert', 'Especiales', 'Personalizado'
  ];

  const areasDisponibles = [
    'Recepción', 'Diseño', 'Plotter', 'Corte', 'Sublimado', 
    'Colorimetría', 'Preparacion', 'Calidad', 'RH', 'Logística', 'Almacén', 'Incompleto'
  ];

  // ================ FUNCIONES UTILITARIAS ================
  const mostrarMensaje = useCallback((texto, tipo = 'info') => {
    setMensaje(texto);
    setTipoMensaje(tipo);
    setTimeout(() => setMensaje(''), 3000);
  }, []);

  const formatDate = (date) => {
    return date.toLocaleDateString('es-ES', {
      weekday: 'long',
      day: 'numeric',
      month: 'long'
    }).replace(/^\w/, c => c.toUpperCase());
  };

  const formatTime = (date) => {
    return date.toLocaleTimeString('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  const formatFechaCompleta = (fecha) => {
    if (!fecha) return '-';
    return new Date(fecha).toLocaleString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // ================ API CALLS ================
  const fetchAPI = useCallback(async (url, options = {}) => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);
      const response = await fetch(url, { ...options, signal: controller.signal });
      clearTimeout(timeoutId);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (error) {
      console.error(`Error en ${url}:`, error);
      throw error;
    }
  }, []);

  // Cargar áreas
  const cargarAreas = useCallback(async () => {
    try {
      const data = await fetchAPI(`${API_URL}/areas`);
      setAreas(data || []);
    } catch (error) {
      console.error('Error cargando áreas:', error);
      setAreas([]);
    }
  }, [fetchAPI]);

  // Cargar lotes
  const cargarLotes = useCallback(async () => {
    try {
      const data = await fetchAPI(`${API_URL}/micelanios/lotes`);
      console.log('📦 Lotes cargados:', data);
      
      if (data.success && data.lotes) {
        setLotes(data.lotes);
        
        const totalRegistros = data.lotes.reduce((acc, l) => acc + (l.registros_count || 0), 0);
        const registrosHoy = data.lotes.reduce((acc, l) => {
          if (l.ultimo_registro && new Date(l.ultimo_registro.fecha).toDateString() === new Date().toDateString()) {
            return acc + 1;
          }
          return acc;
        }, 0);
        const lotesActivos = data.lotes.filter(l => (l.registros_count || 0) > 0).length;
        
        setEstadisticas(prev => ({
          ...prev,
          totalLotes: data.lotes.length,
          totalRegistros: totalRegistros,
          registrosHoy: registrosHoy,
          lotesActivos: lotesActivos
        }));
        
        if (data.lotes.length > 0 && !loteActivo) {
          setLoteActivo(data.lotes[0].id.toString());
        }
      }
    } catch (error) {
      console.error('Error cargando lotes:', error);
      setLotes([]);
    }
  }, [fetchAPI, loteActivo]);

  // Cargar registros del lote activo
  const cargarRegistros = useCallback(async () => {
    if (!loteActivo) return;
    
    try {
      const data = await fetchAPI(`${API_URL}/micelanios/registros/${loteActivo}`);
      if (data.success) {
        setRegistros(data.registros || []);
        
        const areasCount = {};
        const tiposCount = {};
        
        (data.registros || []).forEach(reg => {
          areasCount[reg.area_destino] = (areasCount[reg.area_destino] || 0) + 1;
          tiposCount[reg.tipo] = (tiposCount[reg.tipo] || 0) + 1;
        });
        
        setEstadisticas(prev => ({
          ...prev,
          topAreas: Object.entries(areasCount).sort((a, b) => b[1] - a[1]).slice(0, 5),
          topTipos: Object.entries(tiposCount).sort((a, b) => b[1] - a[1]).slice(0, 5)
        }));
      }
    } catch (error) {
      console.error('Error cargando registros:', error);
      setRegistros([]);
    }
  }, [fetchAPI, loteActivo]);

  // Crear nuevo lote
  const crearNuevoLote = async () => {
    const nombreLote = nuevoLoteNombre.trim() || `LOTE-${Date.now()}`;
    
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/micelanios/lotes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo: nombreLote, nombre: nombreLote })
      });
      
      const data = await response.json();
      
      if (data.success) {
        await cargarLotes();
        setLoteActivo(data.lote.id.toString());
        setMostrarModalLote(false);
        setNuevoLoteNombre('');
        mostrarMensaje(`✅ Lote ${nombreLote} creado`, 'exito');
        setVista('registrar');
      } else {
        mostrarMensaje(`❌ Error: ${data.error || 'No se pudo crear'}`, 'error');
      }
    } catch (error) {
      console.error('Error creando lote:', error);
      mostrarMensaje('❌ Error de conexión', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Registrar miceláneo
  const registrarMicelanio = async () => {
    if (!codigo.trim()) {
      mostrarMensaje('Escanea o escribe un código', 'error');
      scannerRef.current?.focus();
      return;
    }

    if (!tipo) {
      mostrarMensaje('Selecciona un tipo', 'error');
      return;
    }

    if (!areaDestino) {
      mostrarMensaje('Selecciona un destino', 'error');
      return;
    }

    if (!loteActivo) {
      mostrarMensaje('Crea o selecciona un lote primero', 'error');
      setMostrarModalLote(true);
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/micelanios/registros`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          loteId: parseInt(loteActivo),
          codigo: codigo.trim().toUpperCase(),
          tipo,
          areaOrigen,
          areaDestino,
          cantidad,
          observaciones: observaciones || null,
          operador: 'Sistema'
        })
      });
      
      const data = await response.json();
      console.log('📝 Registro creado:', data);
      
      if (data.success) {
        await cargarRegistros();
        await cargarLotes();
        mostrarMensaje(`✅ Registro agregado`, 'exito');
        
        setCodigo('');
        setTipo('');
        setAreaDestino('');
        setCantidad(1);
        setObservaciones('');
        scannerRef.current?.focus();
        
        if (navigator.vibrate) navigator.vibrate(100);
      } else {
        mostrarMensaje(`❌ Error: ${data.error || 'No se pudo registrar'}`, 'error');
      }
    } catch (error) {
      console.error('Error registrando:', error);
      mostrarMensaje('❌ Error de conexión', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Eliminar registro
  const eliminarRegistro = async (registroId) => {
    if (!window.confirm('¿Eliminar este registro?')) return;
    
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/micelanios/registros/${registroId}`, {
        method: 'DELETE'
      });
      
      const data = await response.json();
      
      if (data.success) {
        await cargarRegistros();
        await cargarLotes();
        mostrarMensaje(`🗑️ Registro eliminado`, 'info');
      } else {
        mostrarMensaje(`❌ Error: ${data.error}`, 'error');
      }
    } catch (error) {
      console.error('Error eliminando:', error);
      mostrarMensaje('❌ Error de conexión', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Ver detalle del lote
  const verDetalleLote = async (loteId) => {
    const lote = lotes.find(l => l.id.toString() === loteId);
    if (lote) {
      setLoteDetalle(lote);
      setMostrarModalDetalle(true);
    }
  };

  // Cambiar lote activo
  const cambiarLoteActivo = (loteId) => {
    setLoteActivo(loteId);
    mostrarMensaje(`📦 Lote cambiado`, 'info');
  };

  // Simular escaneo
  const simularEscaneo = () => {
    const codigoBarras = `890${Math.floor(Math.random() * 10000000000)}`;
    setCodigo(codigoBarras);
    mostrarMensaje(`📷 Código: ${codigoBarras}`, 'info');
    if (navigator.vibrate) navigator.vibrate(50);
  };

  // ================ WEBSOCKET ================
  useEffect(() => {
    let reconnectTimer = null;

    const connectWS = () => {
      try {
        if (wsRef.current?.readyState === WebSocket.OPEN) return;

        const ws = new WebSocket(WS_URL);
        wsRef.current = ws;

        ws.onopen = () => {
          console.log('✅ WebSocket Micelanios conectado');
          setConectado(true);
        };

        ws.onclose = () => {
          console.log('❌ WebSocket desconectado');
          setConectado(false);
          reconnectTimer = setTimeout(connectWS, 5000);
        };

        ws.onerror = (error) => {
          console.error('WebSocket error:', error);
          setConectado(false);
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            console.log('📨 Evento:', data.type);
            
            if (data.type === 'NUEVO_LOTE_MICELANEO' || data.type === 'NUEVO_LOTE') {
              cargarLotes();
              mostrarMensaje(`📦 Nuevo lote creado`, 'info');
            }
            
            if (data.type === 'NUEVO_REGISTRO_MICELANEO') {
              if (data.data?.loteId == loteActivo) cargarRegistros();
              cargarLotes();
              mostrarMensaje(`📝 Nuevo registro`, 'exito');
            }
          } catch (error) {
            console.error('Error:', error);
          }
        };
      } catch (error) {
        console.error('Error creando WebSocket:', error);
      }
    };

    connectWS();

    return () => {
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.close();
      }
    };
  }, [loteActivo, cargarLotes, cargarRegistros]);

  // ================ EFECTOS ================
  useEffect(() => {
    cargarAreas();
    cargarLotes();
  }, [cargarAreas, cargarLotes]);

  useEffect(() => {
    if (loteActivo) cargarRegistros();
  }, [loteActivo, cargarRegistros]);

  useEffect(() => {
    scannerRef.current?.focus();
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // ================ RENDER ================
  return (
    <div className="micelanios-container">
      
      {/* Modal crear lote */}
      {mostrarModalLote && (
        <div className="modal-overlay" onClick={() => setMostrarModalLote(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>📦 Crear Lote</h3>
              <button className="modal-close" onClick={() => setMostrarModalLote(false)}>✕</button>
            </div>
            <input
              type="text"
              placeholder="Nombre del lote (opcional)"
              value={nuevoLoteNombre}
              onChange={(e) => setNuevoLoteNombre(e.target.value)}
              className="modal-input"
              autoFocus
            />
            <div className="modal-actions">
              <button className="modal-btn secondary" onClick={() => setMostrarModalLote(false)}>Cancelar</button>
              <button className="modal-btn primary" onClick={crearNuevoLote} disabled={loading}>
                {loading ? 'Creando...' : 'Crear'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal detalle lote */}
      {mostrarModalDetalle && loteDetalle && (
        <div className="modal-overlay" onClick={() => setMostrarModalDetalle(false)}>
          <div className="modal-content modal-large" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>📋 Detalle del Lote</h3>
              <button className="modal-close" onClick={() => setMostrarModalDetalle(false)}>✕</button>
            </div>
            <div className="lote-detalle">
              <div className="detalle-row"><span className="detalle-label">Código:</span><span>{loteDetalle.codigo}</span></div>
              <div className="detalle-row"><span className="detalle-label">Registros:</span><span>{loteDetalle.registros_count || 0}</span></div>
              <div className="detalle-row"><span className="detalle-label">Creado:</span><span>{formatFechaCompleta(loteDetalle.created_at)}</span></div>
              {loteDetalle.ultimo_registro && (
                <div className="detalle-row"><span className="detalle-label">Último:</span><span>{loteDetalle.ultimo_registro.area_origen} → {loteDetalle.ultimo_registro.area_destino}</span></div>
              )}
            </div>
            <div className="modal-actions">
              <button className="modal-btn primary" onClick={() => {
                setMostrarModalDetalle(false);
                cambiarLoteActivo(loteDetalle.id.toString());
                setVista('registrar');
              }}>Usar este lote</button>
            </div>
          </div>
        </div>
      )}

      {/* Indicador conexión */}
      <div className={`connection-status ${conectado ? 'connected' : 'disconnected'}`}>
        <span className="status-dot"></span>
        <span>{conectado ? 'Conectado' : 'Reconectando...'}</span>
      </div>

      {/* Mensaje flotante */}
      {mensaje && (
        <div className={`micelanios-mensaje ${tipoMensaje}`}>
          <span>{tipoMensaje === 'exito' ? '✅' : tipoMensaje === 'error' ? '❌' : 'ℹ️'}</span>
          <span>{mensaje}</span>
        </div>
      )}

      {/* HEADER */}
      <div className="micelanios-header">
        <div className="header-content">
          <div className="header-left">
            <h1 className="title"><span className="title-icon">📦</span> Miceláneos</h1>
            <div className="date-badge">📅 {formatDate(currentTime)}</div>
          </div>
          <div className="header-right">
            <div className="live-indicator">
              <span className="live-pulse"></span>
              <span className="live-text">EN VIVO</span>
              <span className="live-time">{formatTime(currentTime)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* NAVEGACIÓN */}
      <div className="vistas-nav">
        <button className={`vista-btn ${vista === 'dashboard' ? 'active' : ''}`} onClick={() => setVista('dashboard')}>📊 Dashboard</button>
        <button className={`vista-btn ${vista === 'registrar' ? 'active' : ''}`} onClick={() => setVista('registrar')}>✏️ Registrar</button>
        <button className={`vista-btn ${vista === 'lotes' ? 'active' : ''}`} onClick={() => setVista('lotes')}>📋 Lotes</button>
      </div>

      {/* ========== VISTA DASHBOARD ========== */}
      {vista === 'dashboard' && (
        <div className="dashboard-container">
          <div className="stats-grid">
            <div className="stat-card"><div className="stat-icon">📦</div><div className="stat-info"><span className="stat-value">{estadisticas.totalLotes}</span><span className="stat-label">Lotes</span></div></div>
            <div className="stat-card"><div className="stat-icon">📝</div><div className="stat-info"><span className="stat-value">{estadisticas.totalRegistros}</span><span className="stat-label">Registros</span></div></div>
            <div className="stat-card"><div className="stat-icon">📅</div><div className="stat-info"><span className="stat-value">{estadisticas.registrosHoy}</span><span className="stat-label">Hoy</span></div></div>
            <div className="stat-card"><div className="stat-icon">⚡</div><div className="stat-info"><span className="stat-value">{estadisticas.lotesActivos}</span><span className="stat-label">Activos</span></div></div>
          </div>

          <div className="card">
            <h3 className="card-title">📋 Lotes Recientes</h3>
            <div className="lotes-dashboard-grid">
              {lotes.slice(0, 6).map(lote => (
                <div key={lote.id} className="lote-dashboard-card" style={{ borderLeftColor: lote.color_hex || '#3b82f6' }}>
                  <div className="lote-dashboard-header"><span>{lote.icono || '📦'}</span><span>{lote.codigo}</span><span className="lote-count">{lote.registros_count || 0}</span></div>
                  <button className="lote-select-btn" onClick={() => { cambiarLoteActivo(lote.id.toString()); setVista('registrar'); }}>Usar</button>
                </div>
              ))}
            </div>
          </div>

          <div className="dashboard-grid">
            <div className="card"><h3 className="card-title">📍 Top Áreas</h3><div className="top-list">{estadisticas.topAreas.map(([area, count]) => (<div key={area} className="top-item"><span className="top-name">{area}</span><div className="top-bar-container"><div className="top-bar" style={{ width: `${(count / estadisticas.totalRegistros) * 100}%`, background: '#3b82f6' }}></div></div><span className="top-count">{count}</span></div>))}</div></div>
            <div className="card"><h3 className="card-title">🔖 Tipos</h3><div className="top-list">{estadisticas.topTipos.map(([tipo, count]) => (<div key={tipo} className="top-item"><span className="top-name">{tipo}</span><div className="top-bar-container"><div className="top-bar" style={{ width: `${(count / estadisticas.totalRegistros) * 100}%`, background: '#10b981' }}></div></div><span className="top-count">{count}</span></div>))}</div></div>
          </div>

          <div className="card"><h3 className="card-title">📝 Últimos Registros</h3><div className="ultimos-registros">{registros.slice(0, 10).map(reg => (<div key={reg.id} className="registro-item"><span>#{reg.registro_id}</span><span className="tipo-badge">{reg.tipo}</span><span>{reg.area_origen} → {reg.area_destino}</span><span>{reg.cantidad}</span></div>))}</div></div>
        </div>
      )}

      {/* ========== VISTA REGISTRAR - SIMPLIFICADA ========== */}
      {vista === 'registrar' && (
        <div className="registrar-container-simple">
          <div className="registro-panel-simple">
            
            {/* Selector de lote */}
            <div className="lote-selector-simple">
              <div className="lote-info-simple">
                <span className="lote-label">Lote activo:</span>
                <span className="lote-nombre-simple">{lotes.find(l => l.id.toString() === loteActivo)?.codigo || 'Ninguno'}</span>
                <button className="btn-cambiar-lote" onClick={() => setMostrarModalLote(true)}>+ Nuevo</button>
              </div>
              <select value={loteActivo || ''} onChange={(e) => cambiarLoteActivo(e.target.value)} className="lote-select-simple">
                <option value="">Seleccionar lote</option>
                {lotes.map(lote => (<option key={lote.id} value={lote.id}>{lote.codigo} ({lote.registros_count || 0})</option>))}
              </select>
            </div>

            {/* Escáner */}
            <div className="escaner-section-simple">
              <div className="escaner-icon">📷</div>
              <input ref={scannerRef} type="text" value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase())} onKeyPress={(e) => e.key === 'Enter' && registrarMicelanio()} placeholder="Escanea o escribe el código de barras" className="escaner-input-simple" autoFocus />
              <button className="escaner-simular-btn" onClick={simularEscaneo}>Simular</button>
              <div className="escaner-hint">Presiona ENTER después de escanear</div>
            </div>

            {/* Campos rápidos */}
            <div className="campos-rapidos">
              <div className="campo"><label>Tipo</label><select value={tipo} onChange={(e) => setTipo(e.target.value)} className="campo-select"><option value="">Seleccionar</option>{tiposMicelanio.map(t => (<option key={t} value={t}>{t}</option>))}</select></div>
              <div className="campo"><label>Cantidad</label><div className="cantidad-simple"><button onClick={() => setCantidad(Math.max(1, cantidad - 1))}>-</button><span>{cantidad}</span><button onClick={() => setCantidad(cantidad + 1)}>+</button></div></div>
              <div className="campo"><label>Destino</label><select value={areaDestino} onChange={(e) => setAreaDestino(e.target.value)} className="campo-select"><option value="">Seleccionar</option>{areasDisponibles.map(area => (<option key={area} value={area}>{area}</option>))}</select></div>
            </div>

            {/* Origen */}
            <div className="origen-simple"><span className="origen-label">Desde:</span><select value={areaOrigen} onChange={(e) => setAreaOrigen(e.target.value)} className="origen-select">{areasDisponibles.map(area => (<option key={area} value={area}>{area}</option>))}</select></div>

            {/* Botón registrar */}
            <button className="registrar-btn-simple" onClick={registrarMicelanio} disabled={loading || !loteActivo}>{loading ? 'Registrando...' : '✅ Registrar'}</button>
          </div>
        </div>
      )}

      {/* ========== VISTA LOTES ========== */}
      {vista === 'lotes' && (
        <div className="lotes-container">
          <div className="card"><div className="lotes-header"><h3 className="card-title">📋 Todos los Lotes</h3><button className="btn-nuevo-lote-small" onClick={() => setMostrarModalLote(true)}>+ Nuevo</button></div>
            <div className="lotes-grid">{lotes.map(lote => (<div key={lote.id} className={`lote-card ${lote.id.toString() === loteActivo ? 'activo' : ''}`} style={{ borderLeftColor: lote.color_hex || '#3b82f6' }}><div className="lote-card-header"><div className="lote-titulo"><span>{lote.icono || '📦'}</span><span className="lote-nombre">{lote.codigo}</span></div><span className="lote-badge" style={{ backgroundColor: lote.color_hex || '#3b82f6' }}>{lote.registros_count || 0}</span></div><div className="lote-fecha">📅 {new Date(lote.created_at).toLocaleDateString()}</div><div className="lote-actions"><button className="lote-btn ver" onClick={() => verDetalleLote(lote.id.toString())}>Ver</button><button className="lote-btn usar" onClick={() => cambiarLoteActivo(lote.id.toString())}>Usar</button></div>{lote.id.toString() === loteActivo && <div className="lote-activo-indicador">ACTIVO</div>}</div>))}</div>
          </div>
          {loteActivo && (<div className="card"><h3 className="card-title">📝 Registros de {lotes.find(l => l.id.toString() === loteActivo)?.codigo}</h3><div className="registros-grid">{registros.map(reg => (<div key={reg.id} className="registro-card"><div className="registro-header"><span className="registro-id">#{reg.registro_id}</span><span className={`registro-prioridad ${(reg.prioridad || 'media').toLowerCase()}`}>{reg.prioridad || 'Media'}</span></div><div className="registro-tipo">{reg.tipo}</div><div className="registro-ruta"><span className="ruta-origen">{reg.area_origen}</span>→<span className="ruta-destino">{reg.area_destino}</span></div><div className="registro-footer"><span>Cant: {reg.cantidad}</span><span>{new Date(reg.created_at || reg.fecha_registro).toLocaleDateString()}</span></div><div className="registro-actions"><button className="action-delete" onClick={() => eliminarRegistro(reg.id)}>🗑️</button></div></div>))}</div></div>)}
        </div>
      )}

      {/* FOOTER */}
      <div className="micelanios-footer"><div className="footer-left"><span className={`status-dot ${conectado ? 'online' : 'offline'}`}></span><span>{conectado ? 'Conectado' : 'Sin conexión'}</span></div><div className="footer-right"><span>Miceláneos v4.0</span><span className="footer-separator">•</span><span>{estadisticas.totalRegistros} registros</span><span className="footer-separator">•</span><span>{estadisticas.totalLotes} lotes</span></div></div>
    </div>
  );
};

export default Micelanios;