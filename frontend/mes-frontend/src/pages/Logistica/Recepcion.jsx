import React, { useState, useEffect, useCallback, useMemo, useRef, memo } from 'react';
import './Recepcion.css';
import { useWebSocket } from '../../context/WebSocketContext';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

// ============================================
// CONFIGURACIÓN
// ============================================
const CONFIG = {
  API_URL: 'http://localhost:5001/api',
  WS_URL: 'ws://localhost:5002',
  AUTO_REFRESH_INTERVAL: 30000,
  NOTIFICATION_DURATION: 3500,
  ANIMATION_DURATION: 300,
  DEFAULT_PRODUCT: 'Pendiente',
  DEFAULT_CLIENT: 'Pendiente',
  DEFAULT_QUANTITY: 0
};

// ============================================
// ÁREAS DISPONIBLES PARA ENVÍO
// ============================================
const AREAS_DESTINO = Object.freeze([
  { id: 1, nombre: 'Producción', codigo: '9003', icono: '🏭', color: '#3b82f6', descripcion: 'Línea de producción principal' },
  { id: 2, nombre: 'Diseño', codigo: '9002', icono: '🎨', color: '#8b5cf6', descripcion: 'Departamento de diseño' },
  { id: 3, nombre: 'Plotter', codigo: '9004', icono: '✂️', color: '#a855f7', descripcion: 'Corte de plotter' },
  { id: 4, nombre: 'Corte', codigo: '9005', icono: '🔪', color: '#f59e0b', descripcion: 'Área de corte' },
  { id: 5, nombre: 'Sublimado', codigo: '9006', icono: '🖨️', color: '#ec4899', descripcion: 'Sublimación' },
  { id: 6, nombre: 'Calidad', codigo: '9009', icono: '✅', color: '#10b981', descripcion: 'Control de calidad' },
  { id: 7, nombre: 'RH', codigo: '9001', icono: '👥', color: '#6366f1', descripcion: 'Recursos Humanos' },
  { id: 8, nombre: 'Almacén', codigo: '9011', icono: '📦', color: '#14b8a6', descripcion: 'Almacenamiento' }
]);

// ============================================
// PRIORIDADES
// ============================================
const PRIORIDADES = Object.freeze([
  { valor: 'alta', label: '🔴 Alta', color: '#ef4444' },
  { valor: 'media', label: '🟡 Media', color: '#f59e0b' },
  { valor: 'baja', label: '🟢 Baja', color: '#10b981' }
]);

// ============================================
// COMPONENTES MEMOIZADOS
// ============================================
const ToastNotification = memo(({ notification }) => {
  if (!notification.mostrar) return null;
  const icons = { exito: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
  return (
    <div className={`recepcion-toast ${notification.tipo} animate-slide-down`}>
      <span>{icons[notification.tipo] || 'ℹ️'}</span>
      <span>{notification.mensaje}</span>
      <div className="toast-progress" />
    </div>
  );
});

const AreaButton = memo(({ area, isSelected, onClick }) => (
  <button
    type="button"
    className={`area-btn ${isSelected ? 'selected' : ''}`}
    style={{ '--area-color': area.color }}
    onClick={onClick}
  >
    <span className="area-icon">{area.icono}</span>
    <span className="area-name">{area.nombre}</span>
    <span className="area-desc">{area.descripcion}</span>
  </button>
));

const PrioridadButton = memo(({ prioridad, isSelected, onClick }) => (
  <button
    type="button"
    className={`prioridad-btn ${isSelected ? 'selected' : ''}`}
    style={{ '--priority-color': prioridad.color }}
    onClick={onClick}
  >
    {prioridad.label}
  </button>
));

// ============================================
// HOOKS PERSONALIZADOS
// ============================================
const useKeyboardShortcuts = (handlers) => {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && handlers.onEscape) handlers.onEscape();
      if (e.key === '/' && !e.target.matches('input, textarea, select')) {
        e.preventDefault();
        handlers.onSlash?.();
      }
      if (e.key === 'Enter' && e.ctrlKey && handlers.onCtrlEnter) {
        e.preventDefault();
        handlers.onCtrlEnter();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handlers]);
};

const useAutoFocus = (inputRef, dependencies = []) => {
  useEffect(() => {
    const timer = setTimeout(() => inputRef.current?.focus(), 100);
    return () => clearTimeout(timer);
  }, dependencies);
};

// ============================================
// SERVICIO API
// ============================================
const createApiService = (apiUrl, showNotification) => ({
  async fetchLotes(limit = 50) {
    try {
      const res = await fetch(`${apiUrl}/lotes?limit=${limit}`);
      return res.ok ? await res.json() : [];
    } catch {
      return [];
    }
  },

  async crearLote(loteData) {
    try {
      const res = await fetch(`${apiUrl}/lotes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...loteData,
          fechaIngreso: new Date().toISOString(),
          recepcionista: localStorage.getItem('usuario') 
            ? JSON.parse(localStorage.getItem('usuario'))?.nombre 
            : 'Sistema'
        })
      });
      return { ok: res.ok, data: res.ok ? await res.json() : await res.json() };
    } catch (error) {
      return { ok: false, data: { error: 'Error de conexión' } };
    }
  },

  async verificarCodigo(codigo) {
    try {
      const res = await fetch(`${apiUrl}/lotes/buscar/${codigo}`);
      if (res.ok) return { existe: true, data: await res.json() };
      if (res.status === 404) return { existe: false, data: null };
      return { existe: false, error: true };
    } catch {
      return { existe: false, error: true };
    }
  }
});

// ============================================
// COMPONENTE PRINCIPAL
// ============================================
const Recepcion = () => {
  const { connected: wsConnected, lastMessage } = useWebSocket();
  
  // Estados
  const [loading, setLoading] = useState(false);
  const [conectado, setConectado] = useState(false);
  const [notificacion, setNotificacion] = useState({ mostrar: false, mensaje: '', tipo: '' });
  const [vista, setVista] = useState('registro');
  const [modoOscuro, setModoOscuro] = useState(() => {
    const saved = localStorage.getItem('recepcionDarkMode');
    return saved ? JSON.parse(saved) : false;
  });
  
  // Formulario de registro
  const [formData, setFormData] = useState({
    codigo: '',
    producto: '',
    cliente: '',
    cantidad: '',
    prioridad: 'media',
    areaDestino: AREAS_DESTINO[0].nombre,
    turno: 'Mañana',
    fechaEntrega: '',
    observaciones: ''
  });
  
  // Historial de ingresos
  const [lotesRecientes, setLotesRecientes] = useState([]);
  const [estadisticas, setEstadisticas] = useState({
    totalHoy: 0,
    totalSemana: 0,
    totalMes: 0,
    porArea: [],
    porPrioridad: []
  });
  
  // Escáner
  const [modoEscaneo, setModoEscaneo] = useState(false);
  const [codigoEscaneado, setCodigoEscaneado] = useState('');
  const [escaneando, setEscaneando] = useState(false);
  const [animacionEscaneo, setAnimacionEscaneo] = useState(false);
  
  // Filtros
  const [filtroBusqueda, setFiltroBusqueda] = useState('');
  const [filtroArea, setFiltroArea] = useState('todas');
  
  // Refs
  const wsRef = useRef(null);
  const scannerInputRef = useRef(null);
  const codigoInputRef = useRef(null);
  const cantidadInputRef = useRef(null);
  const formRef = useRef(null);
  const apiService = useRef(null);

  // ================ FUNCIONES ================
  const mostrarNotificacion = useCallback((mensaje, tipo = 'info') => {
    setNotificacion({ mostrar: true, mensaje, tipo });
    setTimeout(() => setNotificacion({ mostrar: false, mensaje: '', tipo: '' }), CONFIG.NOTIFICATION_DURATION);
  }, []);

  // Inicializar API Service
  useEffect(() => {
    apiService.current = createApiService(CONFIG.API_URL, mostrarNotificacion);
  }, [mostrarNotificacion]);

  // Cargar historial
  const cargarHistorial = useCallback(async () => {
    if (!apiService.current) return;
    
    const data = await apiService.current.fetchLotes(50);
    setLotesRecientes(data);
    
    // Calcular estadísticas
    const hoy = new Date().toDateString();
    const haceUnaSemana = new Date();
    haceUnaSemana.setDate(haceUnaSemana.getDate() - 7);
    const haceUnMes = new Date();
    haceUnMes.setMonth(haceUnMes.getMonth() - 1);
    
    const ingresosHoy = data.filter(l => {
      const fecha = l.fecha_inicio ? new Date(l.fecha_inicio).toDateString() : null;
      return fecha === hoy;
    }).length;
    
    const ingresosSemana = data.filter(l => {
      const fecha = l.fecha_inicio ? new Date(l.fecha_inicio) : null;
      return fecha && fecha >= haceUnaSemana;
    }).length;
    
    const ingresosMes = data.filter(l => {
      const fecha = l.fecha_inicio ? new Date(l.fecha_inicio) : null;
      return fecha && fecha >= haceUnMes;
    }).length;
    
    const porArea = AREAS_DESTINO.map(area => ({
      ...area,
      cantidad: data.filter(l => l.area_actual === area.nombre).length
    })).filter(a => a.cantidad > 0).sort((a, b) => b.cantidad - a.cantidad);
    
    const porPrioridad = PRIORIDADES.map(p => ({
      ...p,
      cantidad: data.filter(l => l.prioridad === p.valor).length
    })).filter(p => p.cantidad > 0);
    
    setEstadisticas({
      totalHoy: ingresosHoy,
      totalSemana: ingresosSemana,
      totalMes: ingresosMes,
      porArea,
      porPrioridad
    });
  }, []);

  // Validar formulario
  const validarFormulario = useCallback(() => {
    if (!formData.codigo.trim()) {
      mostrarNotificacion('❌ El código del lote es requerido', 'error');
      codigoInputRef.current?.focus();
      return false;
    }
    
    if (!formData.cantidad || parseInt(formData.cantidad) <= 0) {
      mostrarNotificacion('❌ La cantidad debe ser mayor a 0', 'error');
      cantidadInputRef.current?.focus();
      return false;
    }
    
    if (parseInt(formData.cantidad) > 10000) {
      mostrarNotificacion('⚠️ La cantidad parece muy alta. ¿Estás seguro?', 'warning');
    }
    
    return true;
  }, [formData.codigo, formData.cantidad, mostrarNotificacion]);

  // Registrar nuevo lote
  const handleRegistrarLote = useCallback(async (e) => {
    e.preventDefault();
    
    if (!validarFormulario()) return;
    
    setLoading(true);
    
    // Verificar si el código ya existe
    const verificacion = await apiService.current.verificarCodigo(formData.codigo.toUpperCase());
    
    if (verificacion.existe) {
      mostrarNotificacion(`⚠️ El código ${formData.codigo} ya existe en el sistema`, 'warning');
      setLoading(false);
      return;
    }
    
    const result = await apiService.current.crearLote({
      codigo: formData.codigo.toUpperCase(),
      producto: formData.producto || CONFIG.DEFAULT_PRODUCT,
      cliente: formData.cliente || CONFIG.DEFAULT_CLIENT,
      cantidad: parseInt(formData.cantidad) || CONFIG.DEFAULT_QUANTITY,
      prioridad: formData.prioridad,
      areaActual: formData.areaDestino,
      turno: formData.turno,
      fechaEntrega: formData.fechaEntrega || null,
      observaciones: formData.observaciones
    });
    
    if (result.ok) {
      mostrarNotificacion(`✅ Lote ${formData.codigo} registrado y enviado a ${formData.areaDestino}`, 'exito');
      
      // Limpiar formulario
      setFormData({
        codigo: '',
        producto: '',
        cliente: '',
        cantidad: '',
        prioridad: 'media',
        areaDestino: AREAS_DESTINO[0].nombre,
        turno: 'Mañana',
        fechaEntrega: '',
        observaciones: ''
      });
      
      await cargarHistorial();
      
      // Enfocar campo de código
      setTimeout(() => codigoInputRef.current?.focus(), 100);
    } else {
      mostrarNotificacion(`❌ ${result.data.error || 'Error al registrar lote'}`, 'error');
    }
    
    setLoading(false);
  }, [formData, validarFormulario, cargarHistorial, mostrarNotificacion]);

  // Manejar escaneo
  const handleEscanear = useCallback(async () => {
    if (!codigoEscaneado || escaneando) return;
    
    setEscaneando(true);
    setAnimacionEscaneo(true);
    setTimeout(() => setAnimacionEscaneo(false), 500);
    
    // Verificar si el código ya existe
    const verificacion = await apiService.current.verificarCodigo(codigoEscaneado.toUpperCase());
    
    if (verificacion.existe) {
      mostrarNotificacion(`⚠️ El código ${codigoEscaneado} ya está registrado`, 'warning');
      setCodigoEscaneado('');
      setEscaneando(false);
      scannerInputRef.current?.focus();
      return;
    }
    
    setFormData(prev => ({ ...prev, codigo: codigoEscaneado.toUpperCase() }));
    setCodigoEscaneado('');
    setModoEscaneo(false);
    setEscaneando(false);
    
    mostrarNotificacion(`📷 Código ${codigoEscaneado} escaneado`, 'info');
    
    setTimeout(() => cantidadInputRef.current?.focus(), 100);
  }, [codigoEscaneado, escaneando, mostrarNotificacion]);

  // Limpiar formulario
  const handleLimpiar = useCallback(() => {
    setFormData({
      codigo: '',
      producto: '',
      cliente: '',
      cantidad: '',
      prioridad: 'media',
      areaDestino: AREAS_DESTINO[0].nombre,
      turno: 'Mañana',
      fechaEntrega: '',
      observaciones: ''
    });
    codigoInputRef.current?.focus();
    mostrarNotificacion('🧹 Formulario limpiado', 'info');
  }, [mostrarNotificacion]);

  // Exportar a Excel
  const exportarExcel = useCallback(() => {
    const data = lotesFiltrados.length > 0 ? lotesFiltrados : lotesRecientes;
    
    const exportData = data.map(l => ({
      'Código': l.codigo || '-',
      'Producto': l.producto || '-',
      'Cliente': l.cliente || '-',
      'Cantidad': l.cantidad || 0,
      'Prioridad': l.prioridad || '-',
      'Área Destino': l.area_actual || '-',
      'Turno': l.turno || '-',
      'Fecha Ingreso': l.fecha_inicio ? new Date(l.fecha_inicio).toLocaleString() : '-',
      'Fecha Entrega': l.fecha_entrega ? new Date(l.fecha_entrega).toLocaleDateString() : '-',
      'Observaciones': l.observaciones || '-'
    }));
    
    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Recepcion');
    const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    saveAs(new Blob([buffer]), `recepcion_${new Date().toISOString().split('T')[0]}.xlsx`);
    mostrarNotificacion('📥 Reporte exportado', 'exito');
  }, [lotesRecientes, mostrarNotificacion]);

  // Filtros
  const lotesFiltrados = useMemo(() => {
    let filtrado = [...lotesRecientes];
    
    if (filtroBusqueda) {
      const term = filtroBusqueda.toLowerCase();
      filtrado = filtrado.filter(l => 
        l.codigo?.toLowerCase().includes(term) ||
        l.producto?.toLowerCase().includes(term) ||
        l.cliente?.toLowerCase().includes(term)
      );
    }
    
    if (filtroArea !== 'todas') {
      filtrado = filtrado.filter(l => l.area_actual === filtroArea);
    }
    
    return filtrado.sort((a, b) => new Date(b.fecha_inicio) - new Date(a.fecha_inicio));
  }, [lotesRecientes, filtroBusqueda, filtroArea]);

  // Toggle modo oscuro
  const toggleDarkMode = useCallback(() => {
    setModoOscuro(prev => {
      const newValue = !prev;
      localStorage.setItem('recepcionDarkMode', JSON.stringify(newValue));
      return newValue;
    });
  }, []);

  // Keyboard shortcuts
  useKeyboardShortcuts({
    onEscape: () => {
      if (modoEscaneo) setModoEscaneo(false);
    },
    onSlash: () => {
      if (!modoEscaneo) {
        setModoEscaneo(true);
        setTimeout(() => scannerInputRef.current?.focus(), 100);
      }
    },
    onCtrlEnter: () => {
      if (vista === 'registro' && formData.codigo) {
        handleRegistrarLote({ preventDefault: () => {} });
      }
    }
  });

  // Auto-focus
  useAutoFocus(codigoInputRef, [vista, modoEscaneo]);
  useEffect(() => {
    if (modoEscaneo) {
      scannerInputRef.current?.focus();
    }
  }, [modoEscaneo]);

  // Efectos iniciales
  useEffect(() => {
    cargarHistorial();
    
    const ws = new WebSocket(CONFIG.WS_URL);
    wsRef.current = ws;
    
    ws.onopen = () => setConectado(true);
    ws.onclose = () => setConectado(false);
    ws.onerror = () => setConectado(false);
    
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'NUEVO_LOTE' || data.type === 'MOVIMIENTO_LOTE') {
          cargarHistorial();
          if (data.type === 'NUEVO_LOTE') {
            mostrarNotificacion(`🆕 Nuevo lote: ${data.data.lote?.codigo || data.data.lote}`, 'info');
          }
        }
      } catch (error) {
        console.error('Error WebSocket:', error);
      }
    };
    
    const refreshInterval = setInterval(cargarHistorial, CONFIG.AUTO_REFRESH_INTERVAL);
    
    return () => {
      ws.close();
      clearInterval(refreshInterval);
    };
  }, [cargarHistorial, mostrarNotificacion]);

  // ================ RENDER ================
  return (
    <div className={`recepcion-container ${modoOscuro ? 'dark-mode' : ''}`}>
      
      <ToastNotification notification={notificacion} />

      {/* Header */}
      <header className="recepcion-header">
        <div className="header-left">
          <div className="logo animate-fade-in">
            <span>📦</span>
            <div>
              <h1>RECEPCIÓN</h1>
              <span>Registro y Control de Lotes</span>
            </div>
          </div>
          <div className={`connection-badge ${conectado ? 'online' : 'offline'}`}>
            <span className="dot" />
            <span>{conectado ? 'En línea' : 'Modo Local'}</span>
          </div>
        </div>
        
        <div className="header-center">
          <div className="stats-mini">
            <div className="stat animate-scale-in">
              <span className="value">{estadisticas.totalHoy}</span>
              <span className="label">Hoy</span>
            </div>
            <div className="stat animate-scale-in" style={{ animationDelay: '0.1s' }}>
              <span className="value">{estadisticas.totalSemana}</span>
              <span className="label">Semana</span>
            </div>
            <div className="stat animate-scale-in" style={{ animationDelay: '0.2s' }}>
              <span className="value">{estadisticas.totalMes}</span>
              <span className="label">Mes</span>
            </div>
          </div>
        </div>
        
        <div className="header-right">
          <div className="nav-tabs">
            <button 
              className={`tab ${vista === 'registro' ? 'active' : ''}`}
              onClick={() => setVista('registro')}
            >
              📝 Registro
            </button>
            <button 
              className={`tab ${vista === 'historial' ? 'active' : ''}`}
              onClick={() => setVista('historial')}
            >
              📋 Historial
            </button>
            <button 
              className={`tab ${vista === 'estadisticas' ? 'active' : ''}`}
              onClick={() => setVista('estadisticas')}
            >
              📊 Estadísticas
            </button>
          </div>
          <button className="theme-toggle" onClick={toggleDarkMode}>
            {modoOscuro ? '☀️' : '🌙'}
          </button>
        </div>
      </header>

      {/* Contenido Principal */}
      <main className="recepcion-main">
        
        {/* VISTA REGISTRO */}
        {vista === 'registro' && (
          <div className="registro-view">
            <div className="registro-card animate-fade-in">
              <h2>📝 Registrar Nuevo Lote</h2>
              <p>Ingresa los datos del lote para darle entrada al sistema</p>
              
              {/* Modo Escáner Toggle */}
              <div className="scanner-toggle">
                <button 
                  className={`scanner-btn ${modoEscaneo ? 'active' : ''}`}
                  onClick={() => setModoEscaneo(!modoEscaneo)}
                >
                  📷 {modoEscaneo ? 'Salir del modo escáner' : 'Activar escáner'}
                </button>
                <span className="shortcut-hint">
                  <kbd>/</kbd> para escáner
                </span>
              </div>
              
              {/* Input de Escáner */}
              {modoEscaneo && (
                <div className={`scanner-input-group animate-slide-down ${animacionEscaneo ? 'pulse' : ''}`}>
                  <div className="input-wrapper">
                    <span>🔍</span>
                    <input
                      ref={scannerInputRef}
                      type="text"
                      className="scanner-field"
                      value={codigoEscaneado}
                      onChange={(e) => setCodigoEscaneado(e.target.value.toUpperCase())}
                      onKeyPress={(e) => e.key === 'Enter' && handleEscanear()}
                      placeholder="Escanea el código de barras..."
                      autoFocus
                      disabled={escaneando}
                    />
                    {codigoEscaneado && (
                      <button className="clear-btn" onClick={() => setCodigoEscaneado('')}>✕</button>
                    )}
                  </div>
                  <button 
                    className="apply-btn" 
                    onClick={handleEscanear} 
                    disabled={!codigoEscaneado || escaneando}
                  >
                    {escaneando ? 'Verificando...' : 'Aplicar'}
                  </button>
                </div>
              )}
              
              {/* Formulario */}
              <form ref={formRef} onSubmit={handleRegistrarLote} className="registro-form">
                <div className="form-row">
                  <div className="form-group">
                    <label>🔖 Código del Lote *</label>
                    <input
                      ref={codigoInputRef}
                      type="text"
                      className="form-input"
                      value={formData.codigo}
                      onChange={(e) => setFormData({...formData, codigo: e.target.value.toUpperCase()})}
                      placeholder="Ej: LOTE-001"
                      required
                      disabled={modoEscaneo}
                    />
                  </div>
                  
                  <div className="form-group">
                    <label>📦 Cantidad de Piezas *</label>
                    <input
                      ref={cantidadInputRef}
                      type="number"
                      className="form-input"
                      value={formData.cantidad}
                      onChange={(e) => setFormData({...formData, cantidad: e.target.value})}
                      placeholder="0"
                      min="1"
                      max="10000"
                      required
                    />
                  </div>
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label>🏷️ Producto</label>
                    <input
                      type="text"
                      className="form-input"
                      value={formData.producto}
                      onChange={(e) => setFormData({...formData, producto: e.target.value})}
                      placeholder="Nombre del producto"
                    />
                  </div>
                  
                  <div className="form-group">
                    <label>👤 Cliente</label>
                    <input
                      type="text"
                      className="form-input"
                      value={formData.cliente}
                      onChange={(e) => setFormData({...formData, cliente: e.target.value})}
                      placeholder="Nombre del cliente"
                    />
                  </div>
                </div>
                
                <div className="form-row">
                  <div className="form-group full-width">
                    <label>📍 Área de Destino *</label>
                    <div className="areas-grid">
                      {AREAS_DESTINO.map(area => (
                        <AreaButton
                          key={area.id}
                          area={area}
                          isSelected={formData.areaDestino === area.nombre}
                          onClick={() => setFormData({...formData, areaDestino: area.nombre})}
                        />
                      ))}
                    </div>
                  </div>
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label>⚡ Prioridad</label>
                    <div className="prioridad-buttons">
                      {PRIORIDADES.map(p => (
                        <PrioridadButton
                          key={p.valor}
                          prioridad={p}
                          isSelected={formData.prioridad === p.valor}
                          onClick={() => setFormData({...formData, prioridad: p.valor})}
                        />
                      ))}
                    </div>
                  </div>
                  
                  <div className="form-group">
                    <label>⏰ Turno</label>
                    <select
                      className="form-select"
                      value={formData.turno}
                      onChange={(e) => setFormData({...formData, turno: e.target.value})}
                    >
                      <option value="Mañana">🌅 Mañana</option>
                      <option value="Tarde">☀️ Tarde</option>
                      <option value="Noche">🌙 Noche</option>
                    </select>
                  </div>
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label>📅 Fecha de Entrega Estimada</label>
                    <input
                      type="date"
                      className="form-input"
                      value={formData.fechaEntrega}
                      onChange={(e) => setFormData({...formData, fechaEntrega: e.target.value})}
                      min={new Date().toISOString().split('T')[0]}
                    />
                  </div>
                </div>
                
                <div className="form-group">
                  <label>📝 Observaciones</label>
                  <textarea
                    className="form-textarea"
                    rows="3"
                    value={formData.observaciones}
                    onChange={(e) => setFormData({...formData, observaciones: e.target.value})}
                    placeholder="Notas adicionales..."
                  />
                </div>
                
                <div className="form-actions">
                  <button type="button" className="btn-secondary" onClick={handleLimpiar}>
                    🧹 Limpiar
                  </button>
                  <button type="submit" className="btn-primary" disabled={loading}>
                    {loading ? (
                      <><span className="spinner-small"></span> Registrando...</>
                    ) : (
                      '✅ Registrar Lote'
                    )}
                  </button>
                </div>
                <div className="shortcut-info">
                  <span><kbd>Ctrl</kbd> + <kbd>Enter</kbd> para registrar</span>
                </div>
              </form>
            </div>
            
            {/* Resumen de Áreas */}
            <div className="areas-resumen animate-slide-up">
              <h3>📊 Distribución por Área</h3>
              <div className="areas-stats">
                {estadisticas.porArea.length > 0 ? (
                  estadisticas.porArea.slice(0, 5).map(area => (
                    <div key={area.id} className="area-stat-item">
                      <span className="area-icon">{area.icono}</span>
                      <span className="area-name">{area.nombre}</span>
                      <div className="area-bar">
                        <div 
                          className="area-fill" 
                          style={{ 
                            width: `${(area.cantidad / Math.max(...estadisticas.porArea.map(a => a.cantidad), 1)) * 100}%`,
                            background: area.color 
                          }}
                        />
                      </div>
                      <span className="area-count">{area.cantidad}</span>
                    </div>
                  ))
                ) : (
                  <p className="no-data">No hay datos disponibles</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* VISTA HISTORIAL */}
        {vista === 'historial' && (
          <div className="historial-view animate-fade-in">
            <div className="historial-header">
              <h2>📋 Historial de Ingresos</h2>
              <div className="historial-actions">
                <div className="search-box">
                  <span>🔍</span>
                  <input
                    type="text"
                    placeholder="Buscar..."
                    value={filtroBusqueda}
                    onChange={(e) => setFiltroBusqueda(e.target.value)}
                  />
                </div>
                <select 
                  className="filter-select"
                  value={filtroArea}
                  onChange={(e) => setFiltroArea(e.target.value)}
                >
                  <option value="todas">Todas las áreas</option>
                  {AREAS_DESTINO.map(a => (
                    <option key={a.id} value={a.nombre}>{a.icono} {a.nombre}</option>
                  ))}
                </select>
                <button className="export-btn" onClick={exportarExcel}>
                  📥 Exportar Excel
                </button>
              </div>
            </div>
            
            {lotesFiltrados.length === 0 ? (
              <div className="empty-state">
                <span>📭</span>
                <p>No hay lotes registrados</p>
              </div>
            ) : (
              <div className="historial-table-wrapper">
                <table className="historial-table">
                  <thead>
                    <tr>
                      <th>Código</th>
                      <th>Producto</th>
                      <th>Cliente</th>
                      <th>Cantidad</th>
                      <th>Prioridad</th>
                      <th>Área Destino</th>
                      <th>Turno</th>
                      <th>Fecha Ingreso</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lotesFiltrados.map((lote, index) => (
                      <tr key={lote.id} className="animate-fade-in" style={{ animationDelay: `${index * 0.02}s` }}>
                        <td className="code">{lote.codigo}</td>
                        <td>{lote.producto || '-'}</td>
                        <td>{lote.cliente || '-'}</td>
                        <td>{lote.cantidad || 0} pzas</td>
                        <td>
                          <span className={`priority-badge ${lote.prioridad}`}>
                            {lote.prioridad === 'alta' ? '🔴 Alta' : lote.prioridad === 'media' ? '🟡 Media' : '🟢 Baja'}
                          </span>
                        </td>
                        <td>
                          <span className="area-badge">
                            {AREAS_DESTINO.find(a => a.nombre === lote.area_actual)?.icono} {lote.area_actual}
                          </span>
                        </td>
                        <td>{lote.turno || '-'}</td>
                        <td>{lote.fecha_inicio ? new Date(lote.fecha_inicio).toLocaleString() : '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* VISTA ESTADÍSTICAS */}
        {vista === 'estadisticas' && (
          <div className="estadisticas-view animate-fade-in">
            <h2>📊 Estadísticas de Recepción</h2>
            
            <div className="stats-cards">
              <div className="stats-card">
                <span className="stats-icon">📦</span>
                <div>
                  <span className="stats-value">{estadisticas.totalHoy}</span>
                  <span className="stats-label">Ingresos Hoy</span>
                </div>
              </div>
              <div className="stats-card">
                <span className="stats-icon">📅</span>
                <div>
                  <span className="stats-value">{estadisticas.totalSemana}</span>
                  <span className="stats-label">Esta Semana</span>
                </div>
              </div>
              <div className="stats-card">
                <span className="stats-icon">📈</span>
                <div>
                  <span className="stats-value">{estadisticas.totalMes}</span>
                  <span className="stats-label">Este Mes</span>
                </div>
              </div>
              <div className="stats-card">
                <span className="stats-icon">🎯</span>
                <div>
                  <span className="stats-value">{lotesRecientes.length}</span>
                  <span className="stats-label">Total Registros</span>
                </div>
              </div>
            </div>
            
            <div className="stats-charts">
              <div className="chart-card">
                <h3>📍 Distribución por Área</h3>
                <div className="areas-stats-full">
                  {estadisticas.porArea.map(area => (
                    <div key={area.id} className="area-stat-full">
                      <span>{area.icono} {area.nombre}</span>
                      <div className="area-bar-full">
                        <div 
                          className="area-fill-full" 
                          style={{ 
                            width: `${(area.cantidad / Math.max(...estadisticas.porArea.map(a => a.cantidad), 1)) * 100}%`,
                            background: area.color 
                          }}
                        />
                      </div>
                      <span className="area-value">{area.cantidad}</span>
                    </div>
                  ))}
                </div>
              </div>
              
              <div className="chart-card">
                <h3>⚡ Distribución por Prioridad</h3>
                <div className="prioridad-stats">
                  {estadisticas.porPrioridad.map(p => (
                    <div key={p.valor} className="prioridad-stat">
                      <span>{p.label}</span>
                      <div className="prioridad-bar">
                        <div 
                          className="prioridad-fill" 
                          style={{ 
                            width: `${(p.cantidad / Math.max(...estadisticas.porPrioridad.map(pr => pr.cantidad), 1)) * 100}%`,
                            background: p.color 
                          }}
                        />
                      </div>
                      <span className="prioridad-value">{p.cantidad}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default Recepcion;