import React, { useState, useEffect, useRef, useCallback, useMemo, useReducer } from "react";
import "./PlotterLotes.css";

// ============================================
// CONFIGURACIÓN GLOBAL
// ============================================
const API_URL = 'http://localhost:5001/api';
const WS_URL = 'ws://localhost:5002';
const STORAGE_KEY = 'plotter_produccion_tiempos';
const STORAGE_HISTORIAL = 'plotter_historial_local';

const MAQUINA_ESTADOS = {
  DISPONIBLE: 'disponible',
  OCUPADA: 'ocupada',
  MANTENIMIENTO: 'mantenimiento',
  ERROR: 'error'
};

const COLORES_PRIORIDAD = {
  alta: '#ef4444',
  media: '#f59e0b',
  baja: '#10b981'
};

// ============================================
// REDUCER
// ============================================
const initialState = {
  maquinas: [],
  lotesPendientes: [],
  lotesEnProduccion: [],
  operadores: [],
  supervisores: [],
  historialProduccion: [],
  estadisticas: {
    maquinasActivas: 0,
    maquinasDisponibles: 0,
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
// COMPONENTE PRINCIPAL
// ============================================
const PlotterLotes = () => {
  const [state, dispatch] = useReducer(reducer, initialState);
  const { maquinas, lotesPendientes, lotesEnProduccion, operadores, supervisores, estadisticas, loading, ultimaActualizacion, historialProduccion } = state;

  // Auth
  const [auth, setAuth] = useState(() => {
    const saved = localStorage.getItem('plotterAuth');
    return saved ? JSON.parse(saved) : { usuario: null, tipo: null, modo: 'login' };
  });
  const [codigoEscaneado, setCodigoEscaneado] = useState('');
  const [escaneando, setEscaneando] = useState(false);
  const [mensajeError, setMensajeError] = useState('');
  const [mensajeExito, setMensajeExito] = useState('');
  const [carnetSupervisor, setCarnetSupervisor] = useState('');

  // UI
  const [modoOscuro, setModoOscuro] = useState(() => localStorage.getItem('modoOscuroPlotter') === 'true');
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

  // Cronómetros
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

  // Persistencia
  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(tiemposProduccion)); }, [tiemposProduccion]);
  useEffect(() => { if (historialProduccion.length > 0) localStorage.setItem(STORAGE_HISTORIAL, JSON.stringify(historialProduccion.slice(0, 100))); }, [historialProduccion]);
  useEffect(() => { localStorage.setItem('modoOscuroPlotter', modoOscuro); }, [modoOscuro]);

  // ============================================
  // UTILITARIAS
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

  // ============================================
  // API CALLS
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
      const data = await fetchAPI(`${API_URL}/plotter/maquinas`);
      if (data && Array.isArray(data) && data.length > 0) {
        dispatch({ type: 'SET_MAQUINAS', payload: data });
        setModoDemo(false);
      }
    } catch (error) {
      setModoDemo(true);
      console.log('Modo demo Plotter activado');
    }
  }, [fetchAPI]);

  const cargarTodosLosLotes = useCallback(async () => {
    try {
      let data = null;
      try { data = await fetchAPI(`${API_URL}/plotter/lotes`); } catch (e) {}
      
      if (data && data.success) {
        dispatch({ type: 'SET_LOTES_PENDIENTES', payload: data.pendientes || [] });
        const produccionFormateada = (data.enProduccion || []).map(lote => ({
          ...lote,
          id: lote.id,
          loteCodigo: lote.loteCodigo || lote.lote_codigo,
          maquinaId: lote.maquinaId || lote.maquina_id,
          maquinaNombre: lote.maquinaNombre || lote.maquina_nombre,
          cantidadTotal: lote.cantidadTotal || lote.cantidad_total || 0,
          cantidadProcesada: 0, progreso: 0,
          tiempoTranscurrido: 0, tiempoFormateado: '00:00:00'
        }));
        dispatch({ type: 'SET_LOTES_EN_PRODUCCION', payload: produccionFormateada });
      }
    } catch (error) { console.error('Error cargando lotes Plotter'); }
  }, [fetchAPI]);

  const cargarOperadores = useCallback(async () => {
    try { const data = await fetchAPI(`${API_URL}/plotter/operadores`); dispatch({ type: 'SET_OPERADORES', payload: Array.isArray(data) ? data : [] }); } catch (e) {}
  }, [fetchAPI]);

  const cargarSupervisores = useCallback(async () => {
    try { const data = await fetchAPI(`${API_URL}/plotter/supervisores`); dispatch({ type: 'SET_SUPERVISORES', payload: Array.isArray(data) ? data : [] }); } catch (e) {}
  }, [fetchAPI]);

  const cargarEstadisticas = useCallback(async () => {
    try { const data = await fetchAPI(`${API_URL}/plotter/estadisticas`); if (data) dispatch({ type: 'SET_ESTADISTICAS', payload: data }); } catch (e) {}
  }, [fetchAPI]);

  const cargarHistorialMaquina = useCallback(async (maquinaId) => {
    try { const data = await fetchAPI(`${API_URL}/plotter/produccion-maquina/${maquinaId}`); return Array.isArray(data) ? data : []; } catch (e) { return []; }
  }, [fetchAPI]);

  const validarCarnetSupervisor = useCallback(async (carnet) => {
    try {
      const response = await fetch(`${API_URL}/plotter/supervisor/login`, {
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
  // CRONÓMETROS INDEPENDIENTES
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
      }, 500);
    }
    
    return () => {
      if (cronometroIntervalRef.current) {
        clearInterval(cronometroIntervalRef.current);
        cronometroIntervalRef.current = null;
      }
    };
  }, [lotesEnProduccion.length, maquinas, formatTiempo, formatTiempoHumano, calcularEficiencia, tiemposProduccion]);

  // ============================================
  // WEBSOCKET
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
          console.log('✅ WebSocket Plotter conectado');
          setConectado(true);
          reconnectAttempts = 0;
          mostrarNotificacion('🟢 Conexión Plotter establecida', 'success', 3000);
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
              'LOTE_ASIGNADO_PLOTTER', 'PRODUCCION_FINALIZADA',
              'NUEVO_LOTE_PLOTTER', 'MAQUINA_ACTUALIZADA', 'MOVIMIENTO_LOTE'
            ];
            if (eventosImportantes.includes(data.type)) {
              refreshAllData(true);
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
  // TIMERS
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
  // LOGIN
  // ============================================
  const handleLogin = useCallback(async (tipo) => {
    if (!codigoEscaneado.trim()) { setMensajeError('⚠️ Ingrese un código válido'); return; }
    setEscaneando(true);
    setMensajeError('');
    setMensajeExito('');
    try {
      const endpoint = `${API_URL}/plotter/${tipo}/login`;
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo: codigoEscaneado.toUpperCase() })
      });
      const data = await response.json();
      if (data.success) {
        const authData = { usuario: data.supervisor || data.operador, tipo, modo: tipo };
        setAuth(authData);
        localStorage.setItem('plotterAuth', JSON.stringify(authData));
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
  // ESCANEAR LOTE
  // ============================================
  const escanearLote = useCallback((codigo) => {
    if (!codigo || loading) return;
    dispatch({ type: 'SET_LOADING', payload: true });
    try {
      const enProduccion = lotesEnProduccion.find(l => l.loteCodigo === codigo || l.codigo === codigo);
      const pendiente = lotesPendientes.find(l => l.codigo === codigo || l.loteCodigo === codigo);
      
      if (enProduccion) {
        setModal(prev => ({ ...prev, validarSupervisor: { abierto: true, lote: enProduccion, accion: 'finalizar' } }));
        setCarnetSupervisor('');
        mostrarNotificacion(`🔐 Valide supervisor para FINALIZAR ${codigo}`, 'info');
      } else if (pendiente) {
        setModal(prev => ({ ...prev, validarSupervisor: { abierto: true, lote: pendiente, accion: 'asignar' } }));
        setCarnetSupervisor('');
        mostrarNotificacion(`🔐 Valide supervisor para ASIGNAR ${codigo}`, 'info');
      } else {
        mostrarNotificacion(`❌ Lote ${codigo} no encontrado en Plotter`, 'error');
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
        await fetch(`${API_URL}/plotter/asignar-lote`, {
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
        await fetch(`${API_URL}/plotter/finalizar-produccion/${lote.id}`, {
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
  // HISTORIAL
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
  // FILTROS Y CÁLCULOS
  // ============================================
  const maquinasFiltradas = useMemo(() => {
    let f = [...maquinas];
    if (filtroEstado !== 'todas') f = f.filter(m => m.estado === filtroEstado);
    if (busqueda) {
      const b = busqueda.toLowerCase();
      f = f.filter(m => m.nombre?.toLowerCase().includes(b) || m.codigo?.toLowerCase().includes(b));
    }
    return f.sort((a, b) => (a.id || 0) - (b.id || 0));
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

  const scrollToTop = () => mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' });

  // ============================================
  // RENDER LOGIN
  // ============================================
  if (auth.modo === 'login') {
    return (
      <div className={`plotter-login ${modoOscuro ? 'dark-mode' : ''}`}>
        <div className="login-card-premium">
          <div className="login-header">
            <div className="login-icon animated">🖨️</div>
            <h1>Sistema de Plotter</h1>
            <p>Control de Producción en Tiempo Real</p>
            <div className="login-stats">
              <span>{maquinas.length || 'N'} Máquinas</span>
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
            <span>🖨️ Área de Plotter</span>
            <span>v2.0 PRO</span>
          </div>
        </div>
      </div>
    );
  }

  // ============================================
  // RENDER DASHBOARD
  // ============================================
  return (
    <div className={`plotter-app ${modoOscuro ? 'dark' : 'light'} ${vistaCompacta ? 'compact' : ''}`} ref={mainRef}>
      {/* HEADER */}
      <header className="app-header">
        <div className="header-left">
          <div className="logo">
            <span className="logo-icon pulse">🖨️</span>
            <div>
              <h1>Plotter <span className="version-badge">PRO</span></h1>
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
            <div className="user-avatar" style={{ background: auth.usuario?.color || '#8b5cf6' }}>
              {auth.usuario?.avatar || auth.usuario?.nombre?.charAt(0)}
            </div>
            <div>
              <div className="user-name">{auth.usuario?.nombre}</div>
              <div className="user-role">{auth.tipo === 'supervisor' ? '👔 SUPERVISOR PLOTTER' : '🔧 OPERADOR PLOTTER'}</div>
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
            localStorage.removeItem('plotterAuth');
            setAuth({ usuario: null, tipo: null, modo: 'login' });
            mostrarNotificacion('👋 Sesión cerrada', 'info');
          }} title="Salir">🚪</button>
        </div>
      </header>

      {/* SCANNER */}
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

      {/* KPIs */}
      <div className="kpi-grid">
        <div className="kpi-card"><div className="kpi-icon">🖨️</div><div className="kpi-value">{maquinasOcupadas.length}</div><div className="kpi-label">Activas</div></div>
        <div className="kpi-card"><div className="kpi-icon">✅</div><div className="kpi-value">{maquinasDisponibles.length}</div><div className="kpi-label">Disponibles</div></div>
        <div className="kpi-card"><div className="kpi-icon">📦</div><div className="kpi-value">{formatNumber(totalProducidoHoy)}</div><div className="kpi-label">Prod. Hoy</div></div>
        <div className="kpi-card"><div className="kpi-icon">⚡</div><div className="kpi-value">{eficienciaPromedioReal}%</div><div className="kpi-label">Eficiencia</div></div>
        <div className="kpi-card"><div className="kpi-icon">📋</div><div className="kpi-value">{lotesEnProduccion.length}</div><div className="kpi-label">En Proceso</div></div>
        <div className="kpi-card"><div className="kpi-icon">✅</div><div className="kpi-value">{lotesCompletadosHoy}</div><div className="kpi-label">Completados</div></div>
        <div className="kpi-card"><div className="kpi-icon">⏱️</div><div className="kpi-value">{formatTiempoHumano(tiempoPromedioProduccion)}</div><div className="kpi-label">T. Promedio</div></div>
      </div>

      {/* FILTROS */}
      <div className="filters-bar">
        <div className="filter-group">
          <span className="filter-label">Filtrar:</span>
          <div className="filter-buttons">
            <button className={`filter-btn ${filtroEstado === 'todas' ? 'active' : ''}`} onClick={() => setFiltroEstado('todas')}>📋 Todas ({maquinas.length})</button>
            <button className={`filter-btn ${filtroEstado === 'disponible' ? 'active' : ''}`} onClick={() => setFiltroEstado('disponible')}>✅ Disp ({maquinasDisponibles.length})</button>
            <button className={`filter-btn ${filtroEstado === 'ocupada' ? 'active' : ''}`} onClick={() => setFiltroEstado('ocupada')}>⚡ Ocup ({maquinasOcupadas.length})</button>
          </div>
        </div>
        <div className="search-box">
          <span className="search-icon">🔍</span>
          <input type="text" placeholder="Buscar máquina..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
          {busqueda && <button className="search-clear" onClick={() => setBusqueda('')}>✕</button>}
        </div>
      </div>

      {/* TABS */}
      <div className="lotes-tabs">
        <button className={`lotes-tab-btn ${vistaLotes === 'pendientes' ? 'active' : ''}`} onClick={() => setVistaLotes('pendientes')}>
          📋 Pendientes <span className="tab-count">{lotesPendientes.length}</span>
        </button>
        <button className={`lotes-tab-btn ${vistaLotes === 'proceso' ? 'active' : ''}`} onClick={() => setVistaLotes('proceso')}>
          ⚙️ En Producción <span className="tab-count">{lotesEnProduccion.length}</span>
        </button>
      </div>

      {/* MÁQUINAS */}
      <div className="section-title">
        <h2>🖨️ Panel de Plotters</h2>
        <div className="title-info">
          <span className="update-time">🔄 {ultimaActualizacion.toLocaleTimeString()}</span>
          <span className="refresh-auto">Auto: 10s</span>
        </div>
      </div>

      {loading && maquinas.length === 0 ? (
        <div className="loading-grid"><div className="spinner"></div><p>Cargando máquinas...</p></div>
      ) : (
        <div className="maquinas-grid">
          {maquinasFiltradas.map(maquina => {
            const produccion = lotesEnProduccion.find(p => p.maquinaId === maquina.id);
            return (
              <div key={maquina.id} className={`maquina-card ${maquina.estado} ${produccion ? 'produciendo' : ''}`}
                style={{ borderTop: `4px solid ${maquina.color_hex || maquina.color || '#8b5cf6'}` }}>
                <div className="card-header">
                  <div className="maquina-info">
                    <span className="maquina-icon">🖨️</span>
                    <div>
                      <span className="maquina-nombre">{maquina.nombre}</span>
                      <span className="maquina-codigo">{maquina.codigo}</span>
                    </div>
                  </div>
                  <div className={`maquina-status ${maquina.estado}`}>
                    <span className="status-dot"></span>
                    {maquina.estado === 'disponible' ? '✅ DISPONIBLE' : '⚡ PRODUCIENDO'}
                  </div>
                </div>
                <div className="card-stats">
                  <div className="stat"><span>🌡️</span><span>{maquina.temperatura || 42}°C</span></div>
                  <div className="stat"><span>⚡</span><span>{formatNumber(maquina.velocidad)} pz/h</span></div>
                  <div className="stat"><span>📊</span><span>{maquina.eficiencia || 92}%</span></div>
                  <div className="stat"><span>💧</span><span>{maquina.tinta || 85}%</span></div>
                </div>
                {produccion && (
                  <div className="produccion-info">
                    <div className="lote-codigo">📦 {produccion.loteCodigo}</div>
                    <div className="tiempo-real-display">
                      <span className="tiempo-icon">⏱️</span>
                      <span className="tiempo-valor-grande">{produccion.tiempoFormateado || '00:00:00'}</span>
                    </div>
                    <div className="progress-bar">
                      <div className="progress-fill animated" style={{ width: `${Math.min(100, produccion.progreso || 0)}%` }} />
                    </div>
                    <div className="cantidad-info">
                      <span>{formatNumber(produccion.cantidadProcesada)}</span><span>/</span>
                      <span>{formatNumber(produccion.cantidadTotal)} pz</span>
                      <span className="progreso-porcentaje">({Math.round(produccion.progreso || 0)}%)</span>
                    </div>
                    {produccion.supervisorNombre && <div className="supervisor-info">👔 {produccion.supervisorNombre}</div>}
                    {produccion.operadorNombre && <div className="operador-info">👤 {produccion.operadorNombre}</div>}
                  </div>
                )}
                <div className="card-footer">
                  <button className="btn-historial" onClick={() => verHistorialMaquina(maquina)}>📋 Historial</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* PENDIENTES */}
      {vistaLotes === 'pendientes' && (
        <div className="lotes-section">
          <div className="section-title"><h2>📋 Buzón Pendientes</h2><span className="badge">{lotesPendientes.length}</span></div>
          {lotesPendientes.length === 0 ? (
            <div className="empty-state"><span>📭</span><p>Sin lotes pendientes</p></div>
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
                  </div>
                  <div className="lote-footer">
                    <button className="btn-asignar" onClick={() => abrirAsignacionDesdeBuzon(lote)}>🔍 ASIGNAR</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* PRODUCCIÓN */}
      {vistaLotes === 'proceso' && (
        <div className="lotes-section">
          <div className="section-title"><h2>⚙️ Producción Activa</h2><span className="badge live">● {lotesEnProduccion.length}</span></div>
          {lotesEnProduccion.length === 0 ? (
            <div className="empty-state"><span>⚙️</span><p>Sin producción activa</p></div>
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
                      <div className="lote-row"><strong>🖨️ Máquina:</strong> <span>{p.maquinaNombre} ({maq?.codigo})</span></div>
                      <div className="lote-row"><strong>👔 Supervisor:</strong> <span>{p.supervisorNombre || '-'}</span></div>
                      <div className="lote-row"><strong>👤 Operador:</strong> <span>{p.operadorNombre || '-'}</span></div>
                      <div className="tiempo-real-produccion">
                        <span>⏱️</span>
                        <strong>{p.tiempoFormateado || '00:00:00'}</strong>
                      </div>
                      <div className="lote-row"><strong>📦 Avance:</strong> <span>{formatNumber(p.cantidadProcesada)} / {formatNumber(p.cantidadTotal)} pz</span></div>
                      <div className="lote-row"><strong>📅 Inicio:</strong> <span>{formatFecha(p.fechaInicio)}</span></div>
                      <div className="progress-section">
                        <div className="progress-header"><span>Progreso</span><span>{Math.round(p.progreso || 0)}%</span></div>
                        <div className="progress-bar large">
                          <div className="progress-fill animated" style={{ width: `${Math.max(1, p.progreso || 0)}%` }} />
                        </div>
                      </div>
                    </div>
                    <div className="lote-footer">
                      <button className="btn-finalizar" onClick={() => escanearLote(p.loteCodigo)}>🔍 FINALIZAR</button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* MODAL VALIDAR SUPERVISOR */}
      {modal.validarSupervisor.abierto && (
        <div className="modal-overlay" onClick={() => setModal(prev => ({ ...prev, validarSupervisor: { abierto: false, lote: null, accion: '' } }))}>
          <div className="modal-container" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setModal(prev => ({ ...prev, validarSupervisor: { abierto: false, lote: null, accion: '' } }))}>✕</button>
            <div className="modal-icon">🔐</div>
            <h2>Validar Supervisor</h2>
            <div className="modal-info">
              <div className="info-row"><span>📦 Lote:</span><strong>{modal.validarSupervisor.lote?.loteCodigo || modal.validarSupervisor.lote?.codigo}</strong></div>
              <div className="info-row"><span>🎯 Acción:</span><strong>{modal.validarSupervisor.accion === 'asignar' ? '📌 Asignar' : '✅ Finalizar'}</strong></div>
            </div>
            <div className="form-group">
              <label>🔑 Código Supervisor</label>
              <input type="text" className="form-input large" value={carnetSupervisor}
                onChange={(e) => setCarnetSupervisor(e.target.value.toUpperCase())}
                onKeyDown={(e) => e.key === 'Enter' && validarSupervisorYContinuar()}
                placeholder="INGRESE CÓDIGO" autoFocus />
            </div>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setModal(prev => ({ ...prev, validarSupervisor: { abierto: false, lote: null, accion: '' } }))}>Cancelar</button>
              <button className="btn-primary" onClick={validarSupervisorYContinuar}>✅ Validar</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ASIGNAR */}
      {modal.asignar.abierto && modal.asignar.lote && (
        <div className="modal-overlay" onClick={() => setModal(prev => ({ ...prev, asignar: { abierto: false, lote: null, supervisor: null } }))}>
          <div className="modal-container" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setModal(prev => ({ ...prev, asignar: { abierto: false, lote: null, supervisor: null } }))}>✕</button>
            <div className="modal-icon">📌</div>
            <h2>Asignar Lote a Plotter</h2>
            <div className="modal-info">
              <div className="info-row"><span>📦 Lote:</span><strong>{modal.asignar.lote.codigo}</strong></div>
              <div className="info-row"><span>🏢 Cliente:</span><span>{modal.asignar.lote.cliente || '-'}</span></div>
              <div className="info-row"><span>📊 Cantidad:</span><span>{formatNumber(modal.asignar.lote.cantidad)} uds</span></div>
              <div className="info-row"><span>👔 Supervisor:</span><strong>{modal.asignar.supervisor?.nombre}</strong></div>
            </div>
            <div className="form-group">
              <label>🖨️ Máquina</label>
              <select className="form-select large" value={maquinaSeleccionada?.id || ""}
                onChange={(e) => setMaquinaSeleccionada(maquinas.find(m => m.id === parseInt(e.target.value)))}>
                <option value="">-- SELECCIONAR --</option>
                {maquinasDisponibles.map(m => (
                  <option key={m.id} value={m.id}>{m.nombre} ({m.codigo}) - {m.velocidad} pz/h</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>👤 Operador</label>
              <select className="form-select" value={operadorSeleccionado} onChange={(e) => setOperadorSeleccionado(e.target.value)}>
                <option value="">-- Sin operador --</option>
                {operadores.map(o => <option key={o.id} value={o.id}>{o.nombre} ({o.codigo})</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>📝 Observaciones</label>
              <textarea className="form-textarea" rows="3" value={observaciones} onChange={(e) => setObservaciones(e.target.value)} />
            </div>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setModal(prev => ({ ...prev, asignar: { abierto: false, lote: null, supervisor: null } }))}>Cancelar</button>
              <button className="btn-primary large" onClick={asignarLote} disabled={!maquinaSeleccionada}>✅ ASIGNAR</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL HISTORIAL */}
      {modal.historial.abierto && modal.historial.maquina && (
        <div className="modal-overlay" onClick={() => setModal(prev => ({ ...prev, historial: { abierto: false, maquina: null, datos: [] } }))}>
          <div className="modal-container modal-xl" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setModal(prev => ({ ...prev, historial: { abierto: false, maquina: null, datos: [] } }))}>✕</button>
            <div className="modal-icon">📋</div>
            <h2>Historial de {modal.historial.maquina.nombre}</h2>
            <div className="historial-resumen">
              <div className="resumen-item"><span>📦 Total:</span><strong>{formatNumber(modal.historial.datos.reduce((acc, p) => acc + (p.cantidadProcesada || p.cantidad_procesada || 0), 0))} pz</strong></div>
              <div className="resumen-item"><span>🔄 Lotes:</span><strong>{modal.historial.datos.length}</strong></div>
              <div className="resumen-item"><span>⚡ Ef.:</span><strong>{Math.round(modal.historial.datos.reduce((acc, p) => acc + (p.eficiencia || 0), 0) / (modal.historial.datos.length || 1))}%</strong></div>
            </div>
            {modal.historial.datos.length === 0 ? <p className="no-data">Sin registros</p> : (
              <div className="historial-tabla-wrapper">
                <table className="historial-tabla">
                  <thead><tr><th>📦 Lote</th><th>📊 Cantidad</th><th>📅 Inicio</th><th>📅 Fin</th><th>⏱️ Tiempo</th><th>⚡ Ef.</th><th>👔 Supervisor</th><th>👤 Operador</th><th>📍 Destino</th></tr></thead>
                  <tbody>
                    {modal.historial.datos.map((prod, idx) => (
                      <tr key={prod.id || idx} className={idx % 2 === 0 ? 'even' : 'odd'}>
                        <td><strong>{prod.loteCodigo || prod.lote_codigo || '-'}</strong></td>
                        <td>{formatNumber(prod.cantidadProcesada || prod.cantidad_procesada)}/{formatNumber(prod.cantidadTotal || prod.cantidad_total)}</td>
                        <td>{formatFecha(prod.fechaInicio || prod.fecha_inicio)}</td>
                        <td>{formatFecha(prod.fechaFin || prod.fecha_fin)}</td>
                        <td className="tiempo-cell">{formatTiempo(prod.tiempoTotal || prod.tiempo_total || 0)}</td>
                        <td><span className={`eficiencia-badge ${(prod.eficiencia || 0) >= 90 ? 'alta' : (prod.eficiencia || 0) >= 70 ? 'media' : 'baja'}`}>{prod.eficiencia || 0}%</span></td>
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

      {/* NOTIFICACIONES */}
      <div className="notificaciones-wrapper">
        {notificaciones.map(n => (
          <div key={n.id} className={`notificacion ${n.tipo} slide-in`}>
            <span className="notificacion-icon">{n.tipo === 'success' ? '✅' : n.tipo === 'error' ? '❌' : 'ℹ️'}</span>
            <span className="notificacion-mensaje">{n.mensaje}</span>
          </div>
        ))}
      </div>

      <button className="scroll-top" onClick={scrollToTop}>↑</button>

      <div className="status-bar">
        <span>🖨️ Plotter PRO v2.0</span>
        <span>● {conectado ? 'Conectado' : 'Desconectado'}</span>
        <span>{maquinas.length} máquinas</span>
        <span>{lotesEnProduccion.length} en producción</span>
        <span>{ultimaActualizacion.toLocaleTimeString()}</span>
      </div>
    </div>
  );
};

export default PlotterLotes;