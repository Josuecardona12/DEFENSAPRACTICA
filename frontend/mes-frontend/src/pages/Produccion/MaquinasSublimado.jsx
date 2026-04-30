import React, { useState, useEffect, useRef, useCallback, useMemo, useReducer } from "react";
import "./MaquinasSublimado.css";

// ============================================
// CONFIGURACIÓN GLOBAL
// ============================================
const API_URL = 'http://localhost:5001/api';
const WS_URL = 'ws://localhost:5002';
const STORAGE_KEY = 'sublimado_produccion_tiempos';
const STORAGE_HISTORIAL = 'sublimado_historial_local';

const MAQUINA_ESTADOS = {
  DISPONIBLE: 'disponible',
  OCUPADA: 'ocupada',
  MANTENIMIENTO: 'mantenimiento',
  ERROR: 'error'
};

const PRIORIDADES = {
  ALTA: 'alta',
  MEDIA: 'media',
  BAJA: 'baja'
};

const COLORES_PRIORIDAD = {
  alta: '#ef4444',
  media: '#f59e0b',
  baja: '#10b981'
};

const MAQUINAS_PREDETERMINADAS = [
  { id: 1, codigo: 'SUB-001', nombre: 'Sublimadora 1', velocidad: 1800, color: '#3b82f6', estado: 'disponible', temperatura: 85, eficiencia: 92, tinta: 85 },
  { id: 2, codigo: 'SUB-002', nombre: 'Sublimadora 2', velocidad: 1850, color: '#10b981', estado: 'disponible', temperatura: 84, eficiencia: 91, tinta: 82 },
  { id: 3, codigo: 'SUB-003', nombre: 'Sublimadora 3', velocidad: 1900, color: '#f59e0b', estado: 'disponible', temperatura: 86, eficiencia: 90, tinta: 88 },
  { id: 4, codigo: 'SUB-004', nombre: 'Sublimadora 4', velocidad: 1750, color: '#ef4444', estado: 'disponible', temperatura: 83, eficiencia: 89, tinta: 75 },
  { id: 5, codigo: 'SUB-005', nombre: 'Sublimadora 5', velocidad: 2000, color: '#8b5cf6', estado: 'disponible', temperatura: 87, eficiencia: 94, tinta: 90 },
  { id: 6, codigo: 'SUB-006', nombre: 'Sublimadora 6', velocidad: 1700, color: '#ec4899', estado: 'disponible', temperatura: 82, eficiencia: 88, tinta: 78 },
  { id: 7, codigo: 'SUB-007', nombre: 'Sublimadora 7', velocidad: 1950, color: '#06b6d4', estado: 'disponible', temperatura: 85, eficiencia: 93, tinta: 86 },
  { id: 8, codigo: 'SUB-008', nombre: 'Sublimadora 8', velocidad: 1880, color: '#84cc16', estado: 'disponible', temperatura: 84, eficiencia: 91, tinta: 84 },
  { id: 9, codigo: 'SUB-009', nombre: 'Sublimadora 9', velocidad: 1820, color: '#f97316', estado: 'disponible', temperatura: 86, eficiencia: 90, tinta: 80 },
  { id: 10, codigo: 'SUB-010', nombre: 'Sublimadora 10', velocidad: 1920, color: '#6366f1', estado: 'disponible', temperatura: 85, eficiencia: 92, tinta: 87 },
  { id: 11, codigo: 'SUB-011', nombre: 'Sublimadora 11', velocidad: 1780, color: '#14b8a6', estado: 'disponible', temperatura: 83, eficiencia: 89, tinta: 76 },
  { id: 12, codigo: 'SUB-012', nombre: 'Sublimadora 12', velocidad: 2100, color: '#d946ef', estado: 'disponible', temperatura: 88, eficiencia: 95, tinta: 92 }
];

// ============================================
// REDUCER
// ============================================
const initialState = {
  maquinas: MAQUINAS_PREDETERMINADAS,
  lotesPendientes: [],
  lotesEnProduccion: [],
  operadores: [],
  supervisores: [],
  historialProduccion: [],
  estadisticas: {
    maquinasActivas: 0,
    maquinasDisponibles: 12,
    produccionHoy: 0,
    lotesEnProceso: 0,
    lotesCompletadosHoy: 0,
    eficienciaPromedio: 0,
    tiempoPromedio: 0
  },
  loading: false,
  ultimaActualizacion: new Date(),
  error: null
};

function reducer(state, action) {
  switch (action.type) {
    case 'SET_LOADING': return { ...state, loading: action.payload };
    case 'SET_ERROR': return { ...state, error: action.payload };
    case 'CLEAR_ERROR': return { ...state, error: null };
    case 'SET_MAQUINAS': return { ...state, maquinas: action.payload };
    case 'SET_LOTES_PENDIENTES': return { ...state, lotesPendientes: action.payload };
    case 'SET_LOTES_EN_PRODUCCION': return { ...state, lotesEnProduccion: action.payload };
    case 'SET_OPERADORES': return { ...state, operadores: action.payload };
    case 'SET_SUPERVISORES': return { ...state, supervisores: action.payload };
    case 'SET_HISTORIAL': return { ...state, historialProduccion: action.payload };
    case 'SET_ESTADISTICAS': return { ...state, estadisticas: { ...state.estadisticas, ...action.payload } };
    case 'REMOVE_LOTE_PENDIENTE': return { ...state, lotesPendientes: state.lotesPendientes.filter(l => l.id !== action.payload) };
    case 'ADD_LOTE_PRODUCCION': return { ...state, lotesEnProduccion: [...state.lotesEnProduccion, action.payload] };
    case 'REMOVE_LOTE_PRODUCCION': return { ...state, lotesEnProduccion: state.lotesEnProduccion.filter(l => l.id !== action.payload) };
    case 'UPDATE_LOTE_PRODUCCION': {
      const index = state.lotesEnProduccion.findIndex(l => l.id === action.payload.id);
      if (index === -1) return state;
      const nuevos = [...state.lotesEnProduccion];
      nuevos[index] = { ...nuevos[index], ...action.payload.data };
      return { ...state, lotesEnProduccion: nuevos };
    }
    case 'UPDATE_MAQUINA_ESTADO': {
      const nuevasMaquinas = state.maquinas.map(m => m.id === action.payload.id ? { ...m, ...action.payload } : m);
      return { ...state, maquinas: nuevasMaquinas };
    }
    case 'ADD_TO_HISTORIAL': return { ...state, historialProduccion: [action.payload, ...state.historialProduccion] };
    case 'SET_ULTIMA_ACTUALIZACION': return { ...state, ultimaActualizacion: action.payload };
    default: return state;
  }
}

// ============================================
// COMPONENTE PRINCIPAL ULTRA PRO
// ============================================
const MaquinasSublimado = () => {
  const [state, dispatch] = useReducer(reducer, initialState);
  const { maquinas, lotesPendientes, lotesEnProduccion, operadores, supervisores, estadisticas, loading, ultimaActualizacion, historialProduccion } = state;

  // Auth
  const [auth, setAuth] = useState(() => {
    const saved = localStorage.getItem('sublimadoAuth');
    return saved ? JSON.parse(saved) : { usuario: null, tipo: null, modo: 'login' };
  });
  const [codigoEscaneado, setCodigoEscaneado] = useState('');
  const [escaneando, setEscaneando] = useState(false);
  const [mensajeError, setMensajeError] = useState('');
  const [mensajeExito, setMensajeExito] = useState('');
  const [carnetSupervisor, setCarnetSupervisor] = useState('');

  // UI States
  const [modoOscuro, setModoOscuro] = useState(() => localStorage.getItem('modoOscuroSublimado') === 'true');
  const [vistaCompacta, setVistaCompacta] = useState(false);
  const [filtroEstado, setFiltroEstado] = useState('todas');
  const [busqueda, setBusqueda] = useState('');
  const [tiempoReal, setTiempoReal] = useState(new Date());
  const [notificaciones, setNotificaciones] = useState([]);
  const [conectado, setConectado] = useState(false);
  const [vistaLotes, setVistaLotes] = useState('pendientes');
  const [modoDemo, setModoDemo] = useState(false);

  // Modales
  const [modal, setModal] = useState({
    asignar: { abierto: false, lote: null, supervisor: null },
    validarSupervisor: { abierto: false, lote: null, accion: '' },
    historial: { abierto: false, maquina: null, datos: [] },
    detalleLote: { abierto: false, lote: null },
    confirmacion: { abierto: false, mensaje: '', onConfirm: null }
  });
  const [maquinaSeleccionada, setMaquinaSeleccionada] = useState(null);
  const [operadorSeleccionado, setOperadorSeleccionado] = useState('');
  const [observaciones, setObservaciones] = useState('');

  // Cronómetros independientes con localStorage
  const [tiemposProduccion, setTiemposProduccion] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch { return {}; }
  });

  const cronometroIntervalRef = useRef(null);
  const scannerRef = useRef(null);
  const mainRef = useRef(null);
  const wsRef = useRef(null);

  // Guardar tiempos
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tiemposProduccion));
  }, [tiemposProduccion]);

  // Guardar historial local
  useEffect(() => {
    if (historialProduccion.length > 0) {
      localStorage.setItem(STORAGE_HISTORIAL, JSON.stringify(historialProduccion.slice(0, 100)));
    }
  }, [historialProduccion]);

  // Guardar modo oscuro
  useEffect(() => {
    localStorage.setItem('modoOscuroSublimado', modoOscuro);
  }, [modoOscuro]);

  // ============================================
  // UTILITARIAS AVANZADAS
  // ============================================
  const mostrarNotificacion = useCallback((mensaje, tipo = 'info', duracion = 5000) => {
    const id = Date.now() + Math.random();
    setNotificaciones(prev => [...prev.slice(-4), { id, mensaje, tipo }]);
    setTimeout(() => setNotificaciones(prev => prev.filter(n => n.id !== id)), duracion);
  }, []);

  const formatTiempo = useCallback((segundos) => {
    if (!segundos || segundos < 0) return '00:00:00';
    const s = Math.floor(segundos);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }, []);

  const formatTiempoHumano = useCallback((segundos) => {
    if (!segundos || segundos < 0) return '0s';
    const s = Math.floor(segundos);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    const partes = [];
    if (h > 0) partes.push(`${h}h`);
    if (m > 0) partes.push(`${m}m`);
    if (sec > 0 || partes.length === 0) partes.push(`${sec}s`);
    return partes.join(' ');
  }, []);

  const formatFecha = useCallback((fecha) => {
    if (!fecha) return '-';
    return new Date(fecha).toLocaleString('es-ES', {
      day: '2-digit', month: '2-digit', year: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    });
  }, []);

  const formatNumber = useCallback((num) => {
    if (num === null || num === undefined) return '0';
    return Math.round(num).toLocaleString('es-ES');
  }, []);

  const calcularEficiencia = useCallback((procesado, total) => {
    if (!total || total === 0) return 85;
    return Math.min(100, Math.max(70, Math.floor((procesado / total) * 100)));
  }, []);

  const getColorEstado = useCallback((estado) => {
    switch (estado) {
      case 'disponible': return '#10b981';
      case 'ocupada': return '#f59e0b';
      case 'mantenimiento': return '#ef4444';
      case 'error': return '#dc2626';
      default: return '#6b7280';
    }
  }, []);

  // ============================================
  // API CALLS CON RETRY Y TIMEOUT
  // ============================================
  const fetchAPI = useCallback(async (url, options = {}, retries = 2) => {
    for (let i = 0; i <= retries; i++) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 8000);
        const response = await fetch(url, { ...options, signal: controller.signal });
        clearTimeout(timeoutId);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return await response.json();
      } catch (error) {
        if (i === retries) throw error;
        await new Promise(r => setTimeout(r, 1000 * (i + 1)));
      }
    }
  }, []);

  const cargarMaquinas = useCallback(async () => {
    try {
      const data = await fetchAPI(`${API_URL}/sublimado/maquinas`);
      if (data && Array.isArray(data) && data.length > 0) {
        dispatch({ type: 'SET_MAQUINAS', payload: data });
        setModoDemo(false);
      }
    } catch (error) {
      setModoDemo(true);
      console.log('Modo demo activado - usando datos locales');
    }
  }, [fetchAPI]);

  const cargarTodosLosLotes = useCallback(async () => {
    try {
      let data = null;
      try { data = await fetchAPI(`${API_URL}/sublimado/lotes`); } catch (e) {}
      
      if (data && data.success) {
        dispatch({ type: 'SET_LOTES_PENDIENTES', payload: data.pendientes || [] });
        const produccionFormateada = (data.enProduccion || []).map(lote => ({
          ...lote,
          id: lote.id, loteCodigo: lote.loteCodigo || lote.lote_codigo,
          maquinaId: lote.maquinaId || lote.maquina_id,
          maquinaNombre: lote.maquinaNombre || lote.maquina_nombre,
          cantidadTotal: lote.cantidadTotal || lote.cantidad_total || 0,
          cantidadProcesada: 0, progreso: 0,
          tiempoTranscurrido: 0, tiempoFormateado: '00:00:00'
        }));
        dispatch({ type: 'SET_LOTES_EN_PRODUCCION', payload: produccionFormateada });
      }
    } catch (error) { console.error('Error cargando lotes'); }
  }, [fetchAPI]);

  const cargarOperadores = useCallback(async () => {
    try { const data = await fetchAPI(`${API_URL}/sublimado/operadores`); dispatch({ type: 'SET_OPERADORES', payload: Array.isArray(data) ? data : [] }); } catch (e) {}
  }, [fetchAPI]);

  const cargarSupervisores = useCallback(async () => {
    try { const data = await fetchAPI(`${API_URL}/sublimado/supervisores`); dispatch({ type: 'SET_SUPERVISORES', payload: Array.isArray(data) ? data : [] }); } catch (e) {}
  }, [fetchAPI]);

  const cargarEstadisticas = useCallback(async () => {
    try { const data = await fetchAPI(`${API_URL}/sublimado/estadisticas`); if (data) dispatch({ type: 'SET_ESTADISTICAS', payload: data }); } catch (e) {}
  }, [fetchAPI]);

  const cargarHistorialMaquina = useCallback(async (maquinaId) => {
    try { const data = await fetchAPI(`${API_URL}/sublimado/produccion-maquina/${maquinaId}`); return Array.isArray(data) ? data : []; } catch (e) { return []; }
  }, [fetchAPI]);

  const validarCarnetSupervisor = useCallback(async (carnet) => {
    try {
      const response = await fetch(`${API_URL}/sublimado/supervisor/login`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo: carnet.toUpperCase() })
      });
      const data = await response.json();
      return data.success ? data.supervisor : null;
    } catch (error) { return null; }
  }, []);

  const refreshAllData = useCallback(async (silencioso = false) => {
    if (!silencioso) dispatch({ type: 'SET_LOADING', payload: true });
    try {
      await Promise.allSettled([
        cargarMaquinas(), cargarTodosLosLotes(), cargarOperadores(),
        cargarSupervisores(), cargarEstadisticas()
      ]);
      dispatch({ type: 'SET_ULTIMA_ACTUALIZACION', payload: new Date() });
      dispatch({ type: 'CLEAR_ERROR' });
    } catch (error) { console.error('Error actualizando'); }
    finally { if (!silencioso) dispatch({ type: 'SET_LOADING', payload: false }); }
  }, [cargarMaquinas, cargarTodosLosLotes, cargarOperadores, cargarSupervisores, cargarEstadisticas]);

  // ============================================
  // CRONÓMETROS INDEPENDIENTES ULTRA PRECISOS
  // ============================================
  useEffect(() => {
    if (cronometroIntervalRef.current) {
      clearInterval(cronometroIntervalRef.current);
      cronometroIntervalRef.current = null;
    }

    if (lotesEnProduccion.length > 0) {
      cronometroIntervalRef.current = setInterval(() => {
        const ahora = Date.now();
        const nuevosTiempos = { ...tiemposProduccion };
        let huboCambios = false;

        const lotesActualizados = lotesEnProduccion.map(lote => {
          const loteId = lote.id;
          
          if (!nuevosTiempos[loteId]) {
            nuevosTiempos[loteId] = {
              tiempoInicio: ahora,
              tiempoAcumulado: 0,
              maquinaId: lote.maquinaId,
              loteCodigo: lote.loteCodigo,
              fechaInicioReal: new Date().toISOString()
            };
            huboCambios = true;
          }

          const registro = nuevosTiempos[loteId];
          const tiempoDesdeInicio = Math.floor((ahora - registro.tiempoInicio) / 1000);
          const tiempoTotal = registro.tiempoAcumulado + tiempoDesdeInicio;
          
          const maquina = maquinas.find(m => m.id === lote.maquinaId);
          const velocidad = maquina?.velocidad || 100;
          const horas = tiempoTotal / 3600;
          const cantidadProcesada = Math.min(lote.cantidadTotal, Math.floor(horas * velocidad));
          const progreso = lote.cantidadTotal > 0 ? (cantidadProcesada / lote.cantidadTotal) * 100 : 0;
          const eficiencia = calcularEficiencia(cantidadProcesada, lote.cantidadTotal);
          
          return {
            ...lote,
            cantidadProcesada,
            progreso: Math.min(100, Math.max(0, progreso)),
            tiempoTranscurrido: tiempoTotal,
            tiempoFormateado: formatTiempo(tiempoTotal),
            tiempoHumano: formatTiempoHumano(tiempoTotal),
            eficienciaActual: eficiencia
          };
        });

        if (huboCambios) setTiemposProduccion(nuevosTiempos);
        dispatch({ type: 'SET_LOTES_EN_PRODUCCION', payload: lotesActualizados });
      }, 500); // Actualización cada 500ms para mayor precisión
    }
    
    return () => {
      if (cronometroIntervalRef.current) {
        clearInterval(cronometroIntervalRef.current);
        cronometroIntervalRef.current = null;
      }
    };
  }, [lotesEnProduccion.length, maquinas, formatTiempo, formatTiempoHumano, calcularEficiencia, tiemposProduccion]);

  // ============================================
  // WEBSOCKET CON RECONEXIÓN INTELIGENTE
  // ============================================
  useEffect(() => {
    if (auth.modo === 'login') return;
    let reconnectTimer = null;
    let reconnectAttempts = 0;
    const maxAttempts = 20;

    const connectWS = () => {
      try {
        if (wsRef.current?.readyState === WebSocket.OPEN) return;
        const ws = new WebSocket(WS_URL);
        wsRef.current = ws;

        ws.onopen = () => {
          console.log('✅ WebSocket conectado');
          setConectado(true);
          reconnectAttempts = 0;
          mostrarNotificacion('🟢 Conexión en tiempo real establecida', 'success', 3000);
        };

        ws.onclose = () => {
          setConectado(false);
          if (reconnectAttempts < maxAttempts) {
            const delay = Math.min(1000 * Math.pow(1.5, reconnectAttempts), 30000);
            reconnectTimer = setTimeout(() => { reconnectAttempts++; connectWS(); }, delay);
          }
        };

        ws.onerror = () => setConectado(false);

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            const eventosImportantes = [
              'LOTE_ASIGNADO_SUBLIMADO', 'PRODUCCION_FINALIZADA',
              'NUEVO_LOTE_SUBLIMADO', 'MAQUINA_ACTUALIZADA', 'MOVIMIENTO_LOTE'
            ];
            if (eventosImportantes.includes(data.type)) {
              refreshAllData(true);
              if (data.type === 'PRODUCCION_FINALIZADA') {
                mostrarNotificacion(`✅ ${data.data?.mensaje || 'Lote finalizado'}`, 'success');
              }
            }
          } catch (error) {}
        };
      } catch (error) {}
    };

    connectWS();
    return () => {
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.close();
    };
  }, [auth.modo, refreshAllData, mostrarNotificacion]);

  // ============================================
  // TIMERS Y RELOJ
  // ============================================
  useEffect(() => {
    const reloj = setInterval(() => setTiempoReal(new Date()), 1000);
    return () => clearInterval(reloj);
  }, []);

  useEffect(() => {
    if (auth.modo !== 'login') {
      const timer = setInterval(() => {
        cargarTodosLosLotes();
        cargarEstadisticas();
      }, 10000);
      return () => clearInterval(timer);
    }
  }, [auth.modo, cargarTodosLosLotes, cargarEstadisticas]);

  useEffect(() => {
    if (auth.modo !== 'login') refreshAllData();
  }, [auth.modo]);

  // ============================================
  // LOGIN CON ANIMACIÓN
  // ============================================
  const handleLogin = useCallback(async (tipo) => {
    if (!codigoEscaneado.trim()) { setMensajeError('⚠️ Ingrese un código válido'); return; }
    setEscaneando(true);
    setMensajeError('');
    setMensajeExito('');
    try {
      const endpoint = `${API_URL}/sublimado/${tipo}/login`;
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo: codigoEscaneado.toUpperCase() })
      });
      const data = await response.json();
      if (data.success) {
        const authData = { usuario: data.supervisor || data.operador, tipo, modo: tipo };
        setAuth(authData);
        localStorage.setItem('sublimadoAuth', JSON.stringify(authData));
        setMensajeExito(`✅ ¡Bienvenido ${authData.usuario.nombre}!`);
        setTimeout(async () => {
          await refreshAllData();
          setCodigoEscaneado('');
          setMensajeExito('');
        }, 800);
      } else {
        setMensajeError(data.message || '❌ Código inválido');
      }
    } catch (error) {
      setMensajeError('🔌 Error de conexión con el servidor');
    } finally {
      setEscaneando(false);
      setTimeout(() => scannerRef.current?.focus(), 100);
    }
  }, [codigoEscaneado, refreshAllData]);

  // ============================================
  // ESCANEAR LOTE CON DOBLE CLICK
  // ============================================
  const escanearLote = useCallback((codigo) => {
    if (!codigo || loading) return;
    dispatch({ type: 'SET_LOADING', payload: true });
    try {
      let enProduccion = lotesEnProduccion.find(l => l.loteCodigo === codigo || l.codigo === codigo);
      let pendiente = lotesPendientes.find(l => l.codigo === codigo || l.loteCodigo === codigo);
      
      if (enProduccion) {
        setModal(prev => ({ ...prev, validarSupervisor: { abierto: true, lote: enProduccion, accion: 'finalizar' } }));
        setCarnetSupervisor('');
        mostrarNotificacion(`🔐 Valide supervisor para FINALIZAR ${codigo}`, 'info');
      } else if (pendiente) {
        setModal(prev => ({ ...prev, validarSupervisor: { abierto: true, lote: pendiente, accion: 'asignar' } }));
        setCarnetSupervisor('');
        mostrarNotificacion(`🔐 Valide supervisor para ASIGNAR ${codigo}`, 'info');
      } else {
        mostrarNotificacion(`❌ Lote ${codigo} no encontrado en Sublimado`, 'error');
      }
      setCodigoEscaneado('');
    } catch (error) {
      mostrarNotificacion('❌ Error al procesar lote', 'error');
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
      setTimeout(() => scannerRef.current?.focus(), 100);
    }
  }, [loading, mostrarNotificacion, lotesEnProduccion, lotesPendientes]);

  const abrirAsignacionDesdeBuzon = useCallback((lote) => {
    setModal(prev => ({ ...prev, validarSupervisor: { abierto: true, lote, accion: 'asignar' } }));
    setCarnetSupervisor('');
  }, []);

  // ============================================
  // FLUJO DE ASIGNACIÓN
  // ============================================
  const validarSupervisorYContinuar = useCallback(async () => {
    const { lote, accion } = modal.validarSupervisor;
    if (!lote) { setModal(prev => ({ ...prev, validarSupervisor: { abierto: false, lote: null, accion: '' } })); return; }
    if (!carnetSupervisor.trim()) { mostrarNotificacion('❌ Ingrese código de supervisor', 'error'); return; }

    dispatch({ type: 'SET_LOADING', payload: true });
    try {
      const supervisor = await validarCarnetSupervisor(carnetSupervisor);
      if (!supervisor) {
        mostrarNotificacion('❌ Código de supervisor inválido', 'error');
        setCarnetSupervisor('');
        dispatch({ type: 'SET_LOADING', payload: false });
        return;
      }
      mostrarNotificacion(`✅ Supervisor ${supervisor.nombre} validado`, 'success');
      if (accion === 'asignar') {
        setModal(prev => ({ ...prev, validarSupervisor: { abierto: false, lote: null, accion: '' }, asignar: { abierto: true, lote, supervisor } }));
      } else {
        setModal(prev => ({ ...prev, validarSupervisor: { abierto: false, lote: null, accion: '' } }));
        await ejecutarFinalizacion(lote, supervisor);
      }
    } catch (error) {
      mostrarNotificacion('❌ Error al validar supervisor', 'error');
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
      setCarnetSupervisor('');
    }
  }, [modal.validarSupervisor, carnetSupervisor, validarCarnetSupervisor, mostrarNotificacion]);

  const asignarLote = useCallback(async () => {
    const lote = modal.asignar.lote;
    const supervisor = modal.asignar.supervisor;
    if (!lote || !maquinaSeleccionada) { mostrarNotificacion('❌ Seleccione una máquina', 'error'); return; }

    dispatch({ type: 'SET_LOADING', payload: true });
    try {
      try {
        await fetch(`${API_URL}/sublimado/asignar-lote`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            loteId: lote.id, loteCodigo: lote.codigo,
            maquinaId: maquinaSeleccionada.id, maquinaNombre: maquinaSeleccionada.nombre,
            supervisorId: supervisor?.id, supervisorNombre: supervisor?.nombre || 'Sistema',
            operadorId: operadorSeleccionado ? parseInt(operadorSeleccionado) : null, observaciones
          })
        });
      } catch (e) {}

      mostrarNotificacion(`✅ Lote ${lote.codigo} asignado a ${maquinaSeleccionada.nombre}`, 'success');
      dispatch({ type: 'REMOVE_LOTE_PENDIENTE', payload: lote.id });
      dispatch({ type: 'UPDATE_MAQUINA_ESTADO', payload: { id: maquinaSeleccionada.id, estado: 'ocupada', lote_actual: lote.codigo } });

      const nuevoId = Date.now();
      setTiemposProduccion(prev => ({
        ...prev,
        [nuevoId]: {
          tiempoInicio: Date.now(),
          tiempoAcumulado: 0,
          maquinaId: maquinaSeleccionada.id,
          loteCodigo: lote.codigo,
          fechaInicioReal: new Date().toISOString()
        }
      }));

      const nuevoProduccion = {
        id: nuevoId, loteId: lote.id, loteCodigo: lote.codigo, codigo: lote.codigo,
        maquinaId: maquinaSeleccionada.id, maquinaNombre: maquinaSeleccionada.nombre,
        cantidadTotal: lote.cantidad || 0, cantidadProcesada: 0, progreso: 0,
        tiempoTranscurrido: 0, tiempoFormateado: '00:00:00', tiempoHumano: '0s',
        fechaInicio: new Date().toISOString(), estado: 'en_produccion',
        supervisorNombre: supervisor?.nombre, supervisorId: supervisor?.id,
        operadorNombre: operadores.find(o => o.id === parseInt(operadorSeleccionado))?.nombre,
        operadorId: operadorSeleccionado ? parseInt(operadorSeleccionado) : null,
        observaciones, eficienciaActual: 0
      };
      dispatch({ type: 'ADD_LOTE_PRODUCCION', payload: nuevoProduccion });
      setModal(prev => ({ ...prev, asignar: { abierto: false, lote: null, supervisor: null } }));
      setMaquinaSeleccionada(null); setOperadorSeleccionado(''); setObservaciones('');
    } catch (error) {
      mostrarNotificacion('❌ Error al asignar lote', 'error');
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, [modal.asignar.lote, modal.asignar.supervisor, maquinaSeleccionada, operadorSeleccionado, observaciones, mostrarNotificacion, operadores]);

  const ejecutarFinalizacion = useCallback(async (lote, supervisor) => {
    if (!lote) return;
    dispatch({ type: 'SET_LOADING', payload: true });
    try {
      const loteCodigo = lote.loteCodigo || lote.codigo;
      const cantidadProcesada = lote.cantidadProcesada || 0;
      const cantidadTotal = lote.cantidadTotal || 0;
      const tiempoTotal = lote.tiempoTranscurrido || 0;
      const eficiencia = calcularEficiencia(cantidadProcesada, cantidadTotal);

      try {
        await fetch(`${API_URL}/sublimado/finalizar-produccion/${lote.id}`, {
          method: 'PUT', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            cantidadFinal: Math.round(cantidadProcesada), eficiencia,
            areaDestino: 'Calidad', tiempoTotal,
            supervisorId: supervisor?.id, supervisorNombre: supervisor?.nombre
          })
        });
      } catch (e) {}

      mostrarNotificacion(`✅ ${loteCodigo} FINALIZADO - ${formatTiempoHumano(tiempoTotal)}`, 'success');
      
      setTiemposProduccion(prev => {
        const nuevo = { ...prev };
        delete nuevo[lote.id];
        return nuevo;
      });

      dispatch({ type: 'REMOVE_LOTE_PRODUCCION', payload: lote.id });
      if (lote.maquinaId) {
        dispatch({ type: 'UPDATE_MAQUINA_ESTADO', payload: { id: lote.maquinaId, estado: 'disponible', lote_actual: null } });
      }
      dispatch({ type: 'ADD_TO_HISTORIAL', payload: {
        id: Date.now(), loteCodigo, loteId: lote.loteId || lote.id,
        maquinaId: lote.maquinaId, maquinaNombre: lote.maquinaNombre,
        cantidadTotal, cantidadProcesada: Math.round(cantidadProcesada),
        fechaInicio: lote.fechaInicio, fechaFin: new Date().toISOString(),
        tiempoTotal, eficiencia,
        supervisorNombre: supervisor?.nombre || lote.supervisorNombre,
        operadorNombre: lote.operadorNombre, destino: 'Calidad'
      }});
    } catch (error) {
      mostrarNotificacion('❌ Error al finalizar lote', 'error');
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, [calcularEficiencia, formatTiempoHumano, mostrarNotificacion]);

  // ============================================
  // HISTORIAL MEJORADO
  // ============================================
  const verHistorialMaquina = useCallback(async (maquina) => {
    dispatch({ type: 'SET_LOADING', payload: true });
    try {
      const [historialAPI, historialLocalData] = await Promise.all([
        cargarHistorialMaquina(maquina.id).catch(() => []),
        Promise.resolve(historialProduccion.filter(h => h.maquinaId === maquina.id))
      ]);
      const ids = new Set(historialLocalData.map(h => h.id));
      const completo = [...historialLocalData, ...historialAPI.filter(h => !ids.has(h.id))];
      completo.sort((a, b) => new Date(b.fechaFin || b.fecha_fin || 0) - new Date(a.fechaFin || a.fecha_fin || 0));
      setModal(prev => ({ ...prev, historial: { abierto: true, maquina, datos: completo } }));
    } catch (error) {
      setModal(prev => ({ ...prev, historial: { abierto: true, maquina, datos: historialProduccion.filter(h => h.maquinaId === maquina.id) } }));
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, [cargarHistorialMaquina, historialProduccion]);

  // ============================================
  // CÁLCULOS Y ESTADÍSTICAS EN TIEMPO REAL
  // ============================================
  const maquinasFiltradas = useMemo(() => {
    let f = [...maquinas];
    if (filtroEstado !== 'todas') f = f.filter(m => m.estado === filtroEstado);
    if (busqueda) {
      const b = busqueda.toLowerCase();
      f = f.filter(m => m.nombre?.toLowerCase().includes(b) || m.codigo?.toLowerCase().includes(b));
    }
    return f.sort((a, b) => (a.orden || a.id || 0) - (b.orden || b.id || 0));
  }, [maquinas, filtroEstado, busqueda]);

  const maquinasDisponibles = useMemo(() => maquinas.filter(m => m.estado === 'disponible'), [maquinas]);
  const maquinasOcupadas = useMemo(() => maquinas.filter(m => m.estado === 'ocupada'), [maquinas]);
  
  const totalProducidoHoy = useMemo(() => 
    historialProduccion.filter(h => h.fechaFin && new Date(h.fechaFin).toDateString() === new Date().toDateString())
      .reduce((s, h) => s + (h.cantidadProcesada || 0), 0),
    [historialProduccion]
  );
  
  const lotesCompletadosHoy = useMemo(() => 
    historialProduccion.filter(h => h.fechaFin && new Date(h.fechaFin).toDateString() === new Date().toDateString()).length,
    [historialProduccion]
  );
  
  const eficienciaPromedioReal = useMemo(() => 
    historialProduccion.length > 0
      ? Math.round(historialProduccion.reduce((s, h) => s + (h.eficiencia || 0), 0) / historialProduccion.length)
      : estadisticas.eficienciaPromedio || 0,
    [historialProduccion, estadisticas]
  );

  const tiempoPromedioProduccion = useMemo(() => 
    historialProduccion.length > 0
      ? Math.round(historialProduccion.reduce((s, h) => s + (h.tiempoTotal || 0), 0) / historialProduccion.length)
      : 0,
    [historialProduccion]
  );

  const tintaPromedio = useMemo(() => 
    maquinas.length > 0
      ? Math.round(maquinas.reduce((s, m) => s + (m.tinta || 85), 0) / maquinas.length)
      : 0,
    [maquinas]
  );

  const scrollToTop = () => mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' });

  // ============================================
  // RENDER LOGIN PREMIUM
  // ============================================
  if (auth.modo === 'login') {
    return (
      <div className={`sublimado-login ${modoOscuro ? 'dark-mode' : ''}`}>
        <div className="login-card-premium">
          <div className="login-header">
            <div className="login-icon animated">🖨️</div>
            <h1>Sistema de Sublimado</h1>
            <p>Control de Producción en Tiempo Real</p>
            <div className="login-stats">
              <span>12 Máquinas</span>
              <span>•</span>
              <span>Monitoreo 24/7</span>
            </div>
          </div>
          <div className="login-scanner">
            <div className="scanner-label">🔍 Escanee su código de acceso</div>
            <input ref={scannerRef} type="text" className="login-input"
              value={codigoEscaneado} onChange={(e) => setCodigoEscaneado(e.target.value.toUpperCase())}
              placeholder="CÓDIGO DE CARNET" autoFocus disabled={escaneando}
              onKeyDown={(e) => e.key === 'Enter' && handleLogin('operador')} />
            <div className="login-buttons">
              <button className="btn-supervisor" onClick={() => handleLogin('supervisor')} disabled={escaneando}>
                <span>👔</span> SUPERVISOR
              </button>
              <button className="btn-operador" onClick={() => handleLogin('operador')} disabled={escaneando}>
                <span>🔧</span> OPERADOR
              </button>
            </div>
          </div>
          {mensajeError && <div className="login-error shake">{mensajeError}</div>}
          {mensajeExito && <div className="login-success fadeIn">{mensajeExito}</div>}
          <div className="login-footer">
            <span>🖨️ Área de Sublimado</span>
            <span>v2.0 PRO</span>
          </div>
        </div>
      </div>
    );
  }

  // ============================================
  // RENDER DASHBOARD ULTRA PRO
  // ============================================
  return (
    <div className={`sublimado-app ${modoOscuro ? 'dark' : 'light'} ${vistaCompacta ? 'compact' : ''}`} ref={mainRef}>
      {/* HEADER PREMIUM */}
      <header className="app-header">
        <div className="header-left">
          <div className="logo">
            <span className="logo-icon pulse">🖨️</span>
            <div>
              <h1>Sublimado <span className="version-badge">PRO</span></h1>
              <span className="subtitle">{maquinas.length} Máquinas • {maquinasOcupadas.length} Activas</span>
            </div>
          </div>
          <div className={`connection-badge ${conectado ? 'connected' : 'disconnected'}`}>
            <span className="dot"></span>
            <span>{conectado ? '🟢 EN VIVO' : '🔴 OFFLINE'}</span>
          </div>
          {modoDemo && <div className="demo-badge">⚠️ MODO DEMO</div>}
        </div>
        <div className="header-center">
          <div className="user-card">
            <div className="user-avatar" style={{ background: auth.usuario?.color || '#3b82f6' }}>
              {auth.usuario?.avatar || auth.usuario?.nombre?.charAt(0)}
            </div>
            <div>
              <div className="user-name">{auth.usuario?.nombre}</div>
              <div className="user-role">{auth.tipo === 'supervisor' ? '👔 SUPERVISOR' : '🔧 OPERADOR'}</div>
            </div>
          </div>
        </div>
        <div className="header-right">
          <div className="datetime">
            <div className="time">{tiempoReal.toLocaleTimeString('es-ES', { hour12: false })}</div>
            <div className="date">{tiempoReal.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })}</div>
          </div>
          <div className="turno-badge">
            {new Date().getHours() >= 6 && new Date().getHours() < 14 ? '🌅 MATUTINO' :
             new Date().getHours() >= 14 && new Date().getHours() < 22 ? '☀️ VESPERTINO' : '🌙 NOCTURNO'}
          </div>
          <button className="btn-icon" onClick={() => setModoOscuro(!modoOscuro)} title="Modo oscuro">{modoOscuro ? '☀️' : '🌙'}</button>
          <button className="btn-icon" onClick={() => setVistaCompacta(!vistaCompacta)} title="Vista">{vistaCompacta ? '📋' : '🗂️'}</button>
          <button className="btn-icon refresh" onClick={() => refreshAllData()} title="Actualizar">🔄</button>
          <button className="btn-icon logout" onClick={() => {
            localStorage.removeItem('sublimadoAuth');
            setAuth({ usuario: null, tipo: null, modo: 'login' });
            mostrarNotificacion('👋 Sesión cerrada', 'info');
          }} title="Salir">🚪</button>
        </div>
      </header>

      {/* SCANNER PANEL PRO */}
      <div className="scanner-panel">
        <div className="scanner-title">
          <span className="scanner-icon">📷</span>
          <h3>Escáner de Códigos</h3>
          <span className="scanner-badge">{loading ? '⏳' : '✅'} Listo</span>
        </div>
        <div className="scanner-input-wrapper">
          <input ref={scannerRef} type="text" className="scanner-input"
            value={codigoEscaneado} onChange={(e) => setCodigoEscaneado(e.target.value.toUpperCase())}
            onKeyDown={(e) => e.key === 'Enter' && escanearLote(codigoEscaneado)}
            placeholder="ESCANEE EL CÓDIGO DEL LOTE AQUÍ..." disabled={loading} autoFocus />
          <button className="scanner-btn" onClick={() => escanearLote(codigoEscaneado)} disabled={loading || !codigoEscaneado}>
            {loading ? '⏳ Procesando...' : '⚡ PROCESAR'}
          </button>
        </div>
        <div className="scanner-hints">
          <span className="hint primary">📦 1° ESCANEO → Validar y asignar máquina</span>
          <span className="hint success">✅ 2° ESCANEO → Validar y finalizar producción</span>
        </div>
      </div>

      {/* KPI GRID AVANZADO */}
      <div className="kpi-grid">
        <div className="kpi-card activas">
          <div className="kpi-icon">🖨️</div>
          <div className="kpi-value">{maquinasOcupadas.length}<span className="kpi-total">/{maquinas.length}</span></div>
          <div className="kpi-label">Máquinas Activas</div>
          <div className="kpi-bar"><div className="kpi-bar-fill" style={{ width: `${(maquinasOcupadas.length / Math.max(1, maquinas.length)) * 100}%` }} /></div>
        </div>
        <div className="kpi-card disponibles">
          <div className="kpi-icon">✅</div>
          <div className="kpi-value">{maquinasDisponibles.length}</div>
          <div className="kpi-label">Disponibles</div>
        </div>
        <div className="kpi-card produccion">
          <div className="kpi-icon">📦</div>
          <div className="kpi-value">{formatNumber(totalProducidoHoy)}</div>
          <div className="kpi-label">Producción Hoy</div>
          <div className="kpi-subtitle">piezas</div>
        </div>
        <div className="kpi-card eficiencia">
          <div className="kpi-icon">⚡</div>
          <div className="kpi-value">{eficienciaPromedioReal}%</div>
          <div className="kpi-label">Eficiencia</div>
        </div>
        <div className="kpi-card proceso">
          <div className="kpi-icon">📋</div>
          <div className="kpi-value">{lotesEnProduccion.length}</div>
          <div className="kpi-label">En Proceso</div>
        </div>
        <div className="kpi-card completados">
          <div className="kpi-icon">✅</div>
          <div className="kpi-value">{lotesCompletadosHoy}</div>
          <div className="kpi-label">Completados Hoy</div>
        </div>
        <div className="kpi-card tiempo">
          <div className="kpi-icon">⏱️</div>
          <div className="kpi-value">{formatTiempoHumano(tiempoPromedioProduccion)}</div>
          <div className="kpi-label">Tiempo Promedio</div>
        </div>
        <div className="kpi-card tinta">
          <div className="kpi-icon">💧</div>
          <div className="kpi-value">{tintaPromedio}%</div>
          <div className="kpi-label">Tinta Promedio</div>
        </div>
      </div>

      {/* FILTROS MEJORADOS */}
      <div className="filters-bar">
        <div className="filter-group">
          <span className="filter-label">Filtrar por estado:</span>
          <div className="filter-buttons">
            <button className={`filter-btn ${filtroEstado === 'todas' ? 'active' : ''}`} onClick={() => setFiltroEstado('todas')}>
              📋 Todas <span className="count">{maquinas.length}</span>
            </button>
            <button className={`filter-btn disponible ${filtroEstado === 'disponible' ? 'active' : ''}`} onClick={() => setFiltroEstado('disponible')}>
              ✅ Disponibles <span className="count">{maquinasDisponibles.length}</span>
            </button>
            <button className={`filter-btn ocupada ${filtroEstado === 'ocupada' ? 'active' : ''}`} onClick={() => setFiltroEstado('ocupada')}>
              ⚡ Ocupadas <span className="count">{maquinasOcupadas.length}</span>
            </button>
          </div>
        </div>
        <div className="search-box">
          <span className="search-icon">🔍</span>
          <input type="text" placeholder="Buscar máquina por nombre o código..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
          {busqueda && <button className="search-clear" onClick={() => setBusqueda('')}>✕</button>}
        </div>
      </div>

      {/* TABS DE LOTES */}
      <div className="lotes-tabs">
        <button className={`lotes-tab-btn ${vistaLotes === 'pendientes' ? 'active' : ''}`} onClick={() => setVistaLotes('pendientes')}>
          📋 Buzón Pendientes <span className="tab-count">{lotesPendientes.length}</span>
        </button>
        <button className={`lotes-tab-btn ${vistaLotes === 'proceso' ? 'active' : ''}`} onClick={() => setVistaLotes('proceso')}>
          ⚙️ En Producción <span className="tab-count">{lotesEnProduccion.length}</span>
        </button>
      </div>

      {/* MÁQUINAS GRID */}
      <div className="section-title">
        <h2>🖨️ Panel de Máquinas</h2>
        <div className="title-info">
          <span className="update-time">🔄 Actualizado: {ultimaActualizacion.toLocaleTimeString()}</span>
          <span className="refresh-auto">Auto: 10s</span>
        </div>
      </div>

      {loading && maquinas.length === 0 ? (
        <div className="loading-grid">
          <div className="spinner"></div>
          <p>Cargando máquinas...</p>
        </div>
      ) : (
        <div className="maquinas-grid">
          {maquinasFiltradas.map(maquina => {
            const produccion = lotesEnProduccion.find(p => p.maquinaId === maquina.id);
            const estaOcupada = maquina.estado === 'ocupada';
            
            return (
              <div key={maquina.id} className={`maquina-card ${maquina.estado} ${produccion ? 'produciendo' : ''}`}
                style={{ 
                  borderTop: `4px solid ${maquina.color || '#3b82f6'}`,
                  boxShadow: produccion ? `0 0 20px ${maquina.color || '#3b82f6'}33` : ''
                }}>
                <div className="card-header">
                  <div className="maquina-info">
                    <span className="maquina-icon" style={{ color: maquina.color }}>🖨️</span>
                    <div>
                      <span className="maquina-nombre">{maquina.nombre}</span>
                      <span className="maquina-codigo">{maquina.codigo}</span>
                    </div>
                  </div>
                  <div className={`maquina-status ${maquina.estado}`}>
                    <span className="status-dot"></span>
                    {estaOcupada ? '⚡ PRODUCIENDO' : '✅ DISPONIBLE'}
                  </div>
                </div>
                
                <div className="card-stats">
                  <div className="stat" title="Temperatura">
                    <span className="stat-icon">🌡️</span>
                    <span className="stat-value">{maquina.temperatura || 85}°C</span>
                  </div>
                  <div className="stat" title="Velocidad">
                    <span className="stat-icon">⚡</span>
                    <span className="stat-value">{formatNumber(maquina.velocidad)} pz/h</span>
                  </div>
                  <div className="stat" title="Eficiencia">
                    <span className="stat-icon">📊</span>
                    <span className="stat-value">{maquina.eficiencia || 92}%</span>
                  </div>
                  <div className="stat" title="Nivel de tinta">
                    <span className="stat-icon">💧</span>
                    <span className="stat-value">{maquina.tinta || 85}%</span>
                    <div className="stat-minibar">
                      <div className="stat-minibar-fill" style={{ width: `${maquina.tinta || 85}%`, background: (maquina.tinta || 85) > 50 ? '#10b981' : (maquina.tinta || 85) > 25 ? '#f59e0b' : '#ef4444' }} />
                    </div>
                  </div>
                </div>
                
                {produccion && (
                  <div className="produccion-info">
                    <div className="produccion-header">
                      <span className="lote-codigo">📦 {produccion.loteCodigo}</span>
                      <span className="produccion-estado">Produciendo</span>
                    </div>
                    <div className="tiempo-real-display">
                      <span className="tiempo-icon">⏱️</span>
                      <span className="tiempo-valor-grande" style={{ color: maquina.color }}>
                        {produccion.tiempoFormateado || '00:00:00'}
                      </span>
                    </div>
                    <div className="progress-bar-container">
                      <div className="progress-bar">
                        <div className="progress-fill animated" style={{ 
                          width: `${Math.min(100, produccion.progreso || 0)}%`, 
                          background: `linear-gradient(90deg, ${maquina.color || '#3b82f6'}, ${maquina.color || '#3b82f6'}88)` 
                        }} />
                      </div>
                      <span className="progress-text">{Math.round(produccion.progreso || 0)}%</span>
                    </div>
                    <div className="cantidad-info">
                      <div className="cantidad-item">
                        <span className="cantidad-label">Procesado</span>
                        <span className="cantidad-valor">{formatNumber(produccion.cantidadProcesada)}</span>
                      </div>
                      <div className="cantidad-separador">/</div>
                      <div className="cantidad-item">
                        <span className="cantidad-label">Total</span>
                        <span className="cantidad-valor">{formatNumber(produccion.cantidadTotal)}</span>
                      </div>
                      <div className="cantidad-item">
                        <span className="cantidad-label">Eficiencia</span>
                        <span className="cantidad-valor eficiencia">{produccion.eficienciaActual || calcularEficiencia(produccion.cantidadProcesada, produccion.cantidadTotal)}%</span>
                      </div>
                    </div>
                    <div className="produccion-footer">
                      {produccion.supervisorNombre && (
                        <span className="supervisor-info" title="Supervisor">👔 {produccion.supervisorNombre}</span>
                      )}
                      {produccion.operadorNombre && (
                        <span className="operador-info" title="Operador">👤 {produccion.operadorNombre}</span>
                      )}
                    </div>
                  </div>
                )}
                
                <div className="card-footer">
                  <button className="btn-historial" onClick={() => verHistorialMaquina(maquina)}>
                    📋 Historial
                  </button>
                  <span className="card-id">ID: {maquina.id}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* BUZÓN PENDIENTES */}
      {vistaLotes === 'pendientes' && (
        <div className="lotes-section">
          <div className="section-title">
            <h2>📋 Buzón de Lotes Pendientes</h2>
            <span className="badge">{lotesPendientes.length} lotes</span>
          </div>
          {lotesPendientes.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon">📭</span>
              <p>No hay lotes pendientes</p>
              <span className="empty-sub">Los lotes aparecerán aquí cuando ingresen al área</span>
            </div>
          ) : (
            <div className="lotes-grid">
              {lotesPendientes.map(lote => (
                <div key={lote.id} className={`lote-card prioridad-${lote.prioridad || 'media'}`}>
                  <div className="lote-header">
                    <span className="lote-codigo">{lote.codigo}</span>
                    <span className="prioridad-badge" style={{ background: COLORES_PRIORIDAD[lote.prioridad] || '#f59e0b' }}>
                      {lote.prioridad === 'alta' ? '🔴 ALTA' : lote.prioridad === 'media' ? '🟡 MEDIA' : '🟢 BAJA'}
                    </span>
                  </div>
                  <div className="lote-body">
                    <div className="lote-row"><strong>🏢 Cliente:</strong> <span>{lote.cliente || '-'}</span></div>
                    <div className="lote-row"><strong>📦 Producto:</strong> <span>{lote.producto || '-'}</span></div>
                    <div className="lote-row"><strong>📊 Cantidad:</strong> <span className="lote-cantidad">{formatNumber(lote.cantidad)} uds</span></div>
                    <div className="lote-row"><strong>📅 Ingreso:</strong> <span>{formatFecha(lote.fechaInicio || lote.fecha_ingreso)}</span></div>
                    {lote.observaciones && (
                      <div className="lote-row"><strong>📝 Obs:</strong> <span className="lote-obs">{lote.observaciones}</span></div>
                    )}
                  </div>
                  <div className="lote-footer">
                    <button className="btn-asignar" onClick={() => abrirAsignacionDesdeBuzon(lote)}>
                      🔍 ASIGNAR A MÁQUINA
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* LOTES EN PRODUCCIÓN */}
      {vistaLotes === 'proceso' && (
        <div className="lotes-section">
          <div className="section-title">
            <h2>⚙️ Producción Activa - Tiempo Real</h2>
            <span className="badge live">● {lotesEnProduccion.length} activos</span>
          </div>
          {lotesEnProduccion.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon">⚙️</span>
              <p>No hay producción activa</p>
              <span className="empty-sub">Asigne lotes desde el buzón de pendientes</span>
            </div>
          ) : (
            <div className="lotes-grid proceso-grid">
              {lotesEnProduccion.map(p => {
                const maq = maquinas.find(m => m.id === p.maquinaId);
                return (
                  <div key={p.id} className="lote-card en-proceso-card">
                    <div className="lote-header">
                      <span className="lote-codigo">{p.loteCodigo}</span>
                      <span className="estado-badge en-proceso">⚡ PRODUCIENDO</span>
                    </div>
                    <div className="lote-body">
                      <div className="lote-row"><strong>🖨️ Máquina:</strong> <span style={{ color: maq?.color }}>{p.maquinaNombre} ({maq?.codigo})</span></div>
                      <div className="lote-row"><strong>👔 Supervisor:</strong> <span>{p.supervisorNombre || '-'}</span></div>
                      <div className="lote-row"><strong>👤 Operador:</strong> <span>{p.operadorNombre || '-'}</span></div>
                      <div className="tiempo-real-produccion">
                        <span className="cronometro-icon">⏱️</span>
                        <div>
                          <span className="cronometro-label">Tiempo transcurrido</span>
                          <strong className="cronometro-valor">{p.tiempoFormateado || '00:00:00'}</strong>
                        </div>
                      </div>
                      <div className="lote-row"><strong>📦 Avance:</strong> <span>{formatNumber(p.cantidadProcesada)} / {formatNumber(p.cantidadTotal)} pz</span></div>
                      <div className="lote-row"><strong>📅 Inicio:</strong> <span>{formatFecha(p.fechaInicio)}</span></div>
                      <div className="progress-section">
                        <div className="progress-header">
                          <span>Progreso</span>
                          <span className="progress-percent">{Math.round(p.progreso || 0)}%</span>
                        </div>
                        <div className="progress-bar large">
                          <div className="progress-fill animated" style={{ width: `${Math.max(1, p.progreso || 0)}%`, background: `linear-gradient(90deg, ${maq?.color || '#3b82f6'}, ${maq?.color || '#3b82f6'}88)` }} />
                        </div>
                      </div>
                    </div>
                    <div className="lote-footer">
                      <button className="btn-finalizar" onClick={() => escanearLote(p.loteCodigo)}>
                        🔍 FINALIZAR PRODUCCIÓN
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* MODALES */}
      {modal.validarSupervisor.abierto && (
        <div className="modal-overlay" onClick={() => setModal(prev => ({ ...prev, validarSupervisor: { abierto: false, lote: null, accion: '' } }))}>
          <div className="modal-container" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setModal(prev => ({ ...prev, validarSupervisor: { abierto: false, lote: null, accion: '' } }))}>✕</button>
            <div className="modal-icon">🔐</div>
            <h2>Validación de Supervisor</h2>
            <div className="modal-info">
              <div className="info-row"><span>📦 Lote:</span><strong>{modal.validarSupervisor.lote?.loteCodigo || modal.validarSupervisor.lote?.codigo}</strong></div>
              <div className="info-row"><span>🎯 Acción:</span><strong className={modal.validarSupervisor.accion === 'finalizar' ? 'text-red' : 'text-green'}>
                {modal.validarSupervisor.accion === 'asignar' ? '📌 Asignar a máquina' : '✅ Finalizar producción'}</strong></div>
            </div>
            <div className="form-group">
              <label>🔑 Código de Supervisor</label>
              <input type="text" className="form-input large" value={carnetSupervisor}
                onChange={(e) => setCarnetSupervisor(e.target.value.toUpperCase())}
                onKeyDown={(e) => e.key === 'Enter' && validarSupervisorYContinuar()}
                placeholder="ESCANEE O INGRESE EL CÓDIGO" autoFocus />
            </div>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setModal(prev => ({ ...prev, validarSupervisor: { abierto: false, lote: null, accion: '' } }))}>Cancelar</button>
              <button className="btn-primary" onClick={validarSupervisorYContinuar}>✅ Validar y Continuar</button>
            </div>
          </div>
        </div>
      )}

      {modal.asignar.abierto && modal.asignar.lote && (
        <div className="modal-overlay" onClick={() => setModal(prev => ({ ...prev, asignar: { abierto: false, lote: null, supervisor: null } }))}>
          <div className="modal-container" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setModal(prev => ({ ...prev, asignar: { abierto: false, lote: null, supervisor: null } }))}>✕</button>
            <div className="modal-icon">📌</div>
            <h2>Asignar Lote a Máquina</h2>
            <div className="modal-info">
              <div className="info-row"><span>📦 Lote:</span><strong>{modal.asignar.lote.codigo}</strong></div>
              <div className="info-row"><span>🏢 Cliente:</span><span>{modal.asignar.lote.cliente || '-'}</span></div>
              <div className="info-row"><span>📊 Cantidad:</span><span>{formatNumber(modal.asignar.lote.cantidad)} uds</span></div>
              <div className="info-row"><span>👔 Supervisor:</span><strong>{modal.asignar.supervisor?.nombre || 'No asignado'}</strong></div>
            </div>
            <div className="form-group">
              <label>🖨️ Seleccionar Máquina Disponible</label>
              <select className="form-select large" value={maquinaSeleccionada?.id || ""}
                onChange={(e) => setMaquinaSeleccionada(maquinas.find(m => m.id === parseInt(e.target.value)))}>
                <option value="">-- SELECCIONE UNA MÁQUINA --</option>
                {maquinasDisponibles.map(m => (
                  <option key={m.id} value={m.id}>{m.nombre} ({m.codigo}) - {m.velocidad} pz/h - Efic: {m.eficiencia}%</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>👤 Asignar Operador (opcional)</label>
              <select className="form-select" value={operadorSeleccionado}
                onChange={(e) => setOperadorSeleccionado(e.target.value)}>
                <option value="">-- Sin operador asignado --</option>
                {operadores.map(o => (
                  <option key={o.id} value={o.id}>{o.nombre} ({o.codigo})</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>📝 Observaciones de Producción</label>
              <textarea className="form-textarea" rows="3" value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                placeholder="Instrucciones especiales, notas de calidad, etc..." />
            </div>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setModal(prev => ({ ...prev, asignar: { abierto: false, lote: null, supervisor: null } }))}>Cancelar</button>
              <button className="btn-primary large" onClick={asignarLote} disabled={!maquinaSeleccionada}>
                ✅ ASIGNAR LOTE A MÁQUINA
              </button>
            </div>
          </div>
        </div>
      )}

      {modal.historial.abierto && modal.historial.maquina && (
        <div className="modal-overlay" onClick={() => setModal(prev => ({ ...prev, historial: { abierto: false, maquina: null, datos: [] } }))}>
          <div className="modal-container modal-xl" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setModal(prev => ({ ...prev, historial: { abierto: false, maquina: null, datos: [] } }))}>✕</button>
            <div className="modal-icon">📋</div>
            <h2>Historial de {modal.historial.maquina.nombre}</h2>
            <span className="modal-subtitle">{modal.historial.maquina.codigo}</span>
            
            <div className="historial-resumen">
              <div className="resumen-item">
                <span className="resumen-icon">📦</span>
                <div>
                  <span className="resumen-label">Total Producido</span>
                  <strong>{formatNumber(modal.historial.datos.reduce((acc, p) => acc + (p.cantidadProcesada || p.cantidad_procesada || 0), 0))} pz</strong>
                </div>
              </div>
              <div className="resumen-item">
                <span className="resumen-icon">🔄</span>
                <div>
                  <span className="resumen-label">Lotes Procesados</span>
                  <strong>{modal.historial.datos.length}</strong>
                </div>
              </div>
              <div className="resumen-item">
                <span className="resumen-icon">⚡</span>
                <div>
                  <span className="resumen-label">Eficiencia Promedio</span>
                  <strong>{Math.round(modal.historial.datos.reduce((acc, p) => acc + (p.eficiencia || 0), 0) / (modal.historial.datos.length || 1))}%</strong>
                </div>
              </div>
              <div className="resumen-item">
                <span className="resumen-icon">⏱️</span>
                <div>
                  <span className="resumen-label">Tiempo Total</span>
                  <strong>{formatTiempoHumano(modal.historial.datos.reduce((acc, p) => acc + (p.tiempoTotal || p.tiempo_total || 0), 0))}</strong>
                </div>
              </div>
            </div>

            {modal.historial.datos.length === 0 ? (
              <div className="no-data">
                <span>📭</span>
                <p>No hay registros de producción para esta máquina</p>
              </div>
            ) : (
              <div className="historial-tabla-wrapper">
                <table className="historial-tabla">
                  <thead>
                    <tr>
                      <th>📦 Lote</th>
                      <th>📊 Cantidad</th>
                      <th>📅 Inicio</th>
                      <th>📅 Fin</th>
                      <th>⏱️ Tiempo</th>
                      <th>⚡ Ef.</th>
                      <th>👔 Supervisor</th>
                      <th>👤 Operador</th>
                      <th>📍 Destino</th>
                    </tr>
                  </thead>
                  <tbody>
                    {modal.historial.datos.map((prod, idx) => (
                      <tr key={prod.id || idx} className={idx % 2 === 0 ? 'even' : 'odd'}>
                        <td><strong>{prod.loteCodigo || prod.lote_codigo || '-'}</strong></td>
                        <td>{formatNumber(prod.cantidadProcesada || prod.cantidad_procesada)}/{formatNumber(prod.cantidadTotal || prod.cantidad_total)}</td>
                        <td>{formatFecha(prod.fechaInicio || prod.fecha_inicio)}</td>
                        <td>{formatFecha(prod.fechaFin || prod.fecha_fin)}</td>
                        <td className="tiempo-cell">{formatTiempo(prod.tiempoTotal || prod.tiempo_total || 0)}</td>
                        <td>
                          <span className={`eficiencia-badge ${(prod.eficiencia || 0) >= 90 ? 'alta' : (prod.eficiencia || 0) >= 70 ? 'media' : 'baja'}`}>
                            {prod.eficiencia || 0}%
                          </span>
                        </td>
                        <td>{prod.supervisorNombre || prod.supervisor_nombre || '-'}</td>
                        <td>{prod.operadorNombre || prod.operador_nombre || '-'}</td>
                        <td><span className="destino-badge">{prod.destino || 'Calidad'}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* NOTIFICACIONES TOAST */}
      <div className="notificaciones-wrapper">
        {notificaciones.map(n => (
          <div key={n.id} className={`notificacion ${n.tipo} slide-in`}>
            <span className="notificacion-icon">
              {n.tipo === 'success' ? '✅' : n.tipo === 'error' ? '❌' : n.tipo === 'warning' ? '⚠️' : 'ℹ️'}
            </span>
            <span className="notificacion-mensaje">{n.mensaje}</span>
          </div>
        ))}
      </div>

      {/* BOTÓN SCROLL TOP */}
      <button className="scroll-top" onClick={scrollToTop} title="Ir arriba">
        ↑
      </button>

      {/* BARRA DE ESTADO INFERIOR */}
      <div className="status-bar">
        <span>🖨️ Sublimado PRO v2.0</span>
        <span>● {conectado ? 'Conectado' : 'Desconectado'}</span>
        <span>{maquinas.length} máquinas</span>
        <span>{lotesEnProduccion.length} en producción</span>
        <span>Actualizado: {ultimaActualizacion.toLocaleTimeString()}</span>
      </div>
    </div>
  );
};

export default MaquinasSublimado;