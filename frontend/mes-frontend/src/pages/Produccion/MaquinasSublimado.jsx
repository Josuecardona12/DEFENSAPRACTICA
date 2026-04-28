import React, { useState, useEffect, useRef, useCallback, useMemo, useReducer } from "react";
import "./MaquinasSublimado.css";

const API_URL = 'http://localhost:5001/api';
const WS_URL = 'ws://localhost:5002';

const MAQUINA_ESTADOS = {
  DISPONIBLE: 'disponible',
  OCUPADA: 'ocupada',
  MANTENIMIENTO: 'mantenimiento'
};

const PRIORIDADES = {
  ALTA: 'alta',
  MEDIA: 'media',
  BAJA: 'baja'
};

const COLORES_PRIORIDAD = {
  [PRIORIDADES.ALTA]: '#ef4444',
  [PRIORIDADES.MEDIA]: '#f59e0b',
  [PRIORIDADES.BAJA]: '#10b981'
};

const MAQUINAS_PREDETERMINADAS = [
  { id: 1, codigo: 'SUB-001', nombre: 'Sublimadora 1', velocidad: 1800, color: '#3b82f6', estado: 'disponible', temperatura: 85, eficiencia: 92 },
  { id: 2, codigo: 'SUB-002', nombre: 'Sublimadora 2', velocidad: 1850, color: '#10b981', estado: 'disponible', temperatura: 84, eficiencia: 91 },
  { id: 3, codigo: 'SUB-003', nombre: 'Sublimadora 3', velocidad: 1900, color: '#f59e0b', estado: 'disponible', temperatura: 86, eficiencia: 90 },
  { id: 4, codigo: 'SUB-004', nombre: 'Sublimadora 4', velocidad: 1750, color: '#ef4444', estado: 'disponible', temperatura: 83, eficiencia: 89 },
  { id: 5, codigo: 'SUB-005', nombre: 'Sublimadora 5', velocidad: 2000, color: '#8b5cf6', estado: 'disponible', temperatura: 87, eficiencia: 94 },
  { id: 6, codigo: 'SUB-006', nombre: 'Sublimadora 6', velocidad: 1700, color: '#ec4899', estado: 'disponible', temperatura: 82, eficiencia: 88 },
  { id: 7, codigo: 'SUB-007', nombre: 'Sublimadora 7', velocidad: 1950, color: '#06b6d4', estado: 'disponible', temperatura: 85, eficiencia: 93 },
  { id: 8, codigo: 'SUB-008', nombre: 'Sublimadora 8', velocidad: 1880, color: '#84cc16', estado: 'disponible', temperatura: 84, eficiencia: 91 },
  { id: 9, codigo: 'SUB-009', nombre: 'Sublimadora 9', velocidad: 1820, color: '#f97316', estado: 'disponible', temperatura: 86, eficiencia: 90 },
  { id: 10, codigo: 'SUB-010', nombre: 'Sublimadora 10', velocidad: 1920, color: '#6366f1', estado: 'disponible', temperatura: 85, eficiencia: 92 },
  { id: 11, codigo: 'SUB-011', nombre: 'Sublimadora 11', velocidad: 1780, color: '#14b8a6', estado: 'disponible', temperatura: 83, eficiencia: 89 },
  { id: 12, codigo: 'SUB-012', nombre: 'Sublimadora 12', velocidad: 2100, color: '#d946ef', estado: 'disponible', temperatura: 88, eficiencia: 95 }
];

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
    eficienciaPromedio: 0
  },
  loading: false,
  ultimaActualizacion: new Date()
};

function reducer(state, action) {
  switch (action.type) {
    case 'SET_LOADING': return { ...state, loading: action.payload };
    case 'SET_MAQUINAS': return { ...state, maquinas: action.payload };
    case 'SET_LOTES_PENDIENTES': return { ...state, lotesPendientes: action.payload };
    case 'SET_LOTES_EN_PRODUCCION': return { ...state, lotesEnProduccion: action.payload };
    case 'SET_OPERADORES': return { ...state, operadores: action.payload };
    case 'SET_SUPERVISORES': return { ...state, supervisores: action.payload };
    case 'SET_HISTORIAL': return { ...state, historialProduccion: action.payload };
    case 'SET_ESTADISTICAS': return { ...state, estadisticas: action.payload };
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

const MaquinasSublimado = () => {
  const [state, dispatch] = useReducer(reducer, initialState);
  const { maquinas, lotesPendientes, lotesEnProduccion, operadores, supervisores, estadisticas, loading, ultimaActualizacion } = state;

  const [auth, setAuth] = useState(() => {
    const saved = localStorage.getItem('sublimadoAuth');
    return saved ? JSON.parse(saved) : { usuario: null, tipo: null, modo: 'login' };
  });
  const [codigoEscaneado, setCodigoEscaneado] = useState('');
  const [escaneando, setEscaneando] = useState(false);
  const [mensajeError, setMensajeError] = useState('');
  const [mensajeExito, setMensajeExito] = useState('');
  const [carnetSupervisor, setCarnetSupervisor] = useState('');
  const [modoOscuro, setModoOscuro] = useState(false);
  const [vistaCompacta, setVistaCompacta] = useState(false);
  const [filtroEstado, setFiltroEstado] = useState('todas');
  const [busqueda, setBusqueda] = useState('');
  const [tiempoReal, setTiempoReal] = useState(new Date());
  const [notificaciones, setNotificaciones] = useState([]);
  const [conectado, setConectado] = useState(false);
  const [vistaLotes, setVistaLotes] = useState('pendientes');

  const [modal, setModal] = useState({
    asignar: { abierto: false, lote: null, supervisor: null },
    validarSupervisor: { abierto: false, lote: null, accion: '' },
    historial: { abierto: false, maquina: null, datos: [] }
  });
  const [maquinaSeleccionada, setMaquinaSeleccionada] = useState(null);
  const [operadorSeleccionado, setOperadorSeleccionado] = useState('');
  const [observaciones, setObservaciones] = useState('');

  const scannerRef = useRef(null);
  const timerRef = useRef(null);
  const mainRef = useRef(null);
  const wsRef = useRef(null);

  const mostrarNotificacion = useCallback((mensaje, tipo = 'info') => {
    const id = Date.now() + Math.random();
    setNotificaciones(prev => [...prev, { id, mensaje, tipo }]);
    setTimeout(() => setNotificaciones(prev => prev.filter(n => n.id !== id)), 5000);
  }, []);

  const formatTiempo = useCallback((segundos) => {
    if (!segundos && segundos !== 0) return '00:00:00';
    const horas = Math.floor(segundos / 3600);
    const minutos = Math.floor((segundos % 3600) / 60);
    const segs = segundos % 60;
    return `${String(horas).padStart(2, '0')}:${String(minutos).padStart(2, '0')}:${String(segs).padStart(2, '0')}`;
  }, []);

  const formatFecha = useCallback((fecha) => {
    if (!fecha) return '-';
    return new Date(fecha).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  }, []);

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

  const cargarMaquinas = useCallback(async () => {
    try {
      const data = await fetchAPI(`${API_URL}/sublimado/maquinas`);
      dispatch({ type: 'SET_MAQUINAS', payload: (data && data.length > 0) ? data : MAQUINAS_PREDETERMINADAS });
    } catch (error) {
      dispatch({ type: 'SET_MAQUINAS', payload: MAQUINAS_PREDETERMINADAS });
    }
  }, [fetchAPI]);

  
  const cargarOperadores = useCallback(async () => {
    try {
      const data = await fetchAPI(`${API_URL}/sublimado/operadores`);
      dispatch({ type: 'SET_OPERADORES', payload: data || [] });
    } catch (error) { dispatch({ type: 'SET_OPERADORES', payload: [] }); }
  }, [fetchAPI]);

  const cargarSupervisores = useCallback(async () => {
    try {
      const data = await fetchAPI(`${API_URL}/sublimado/supervisores`);
      dispatch({ type: 'SET_SUPERVISORES', payload: data || [] });
    } catch (error) { dispatch({ type: 'SET_SUPERVISORES', payload: [] }); }
  }, [fetchAPI]);

  const cargarEstadisticas = useCallback(async () => {
    try {
      const data = await fetchAPI(`${API_URL}/sublimado/estadisticas`);
      dispatch({ type: 'SET_ESTADISTICAS', payload: data || initialState.estadisticas });
    } catch (error) {}
  }, [fetchAPI]);

  const cargarHistorialMaquina = useCallback(async (maquinaId) => {
    try {
      return await fetchAPI(`${API_URL}/sublimado/produccion-maquina/${maquinaId}`);
    } catch (error) { return []; }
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
const cargarTodosLosLotes = useCallback(async () => {
    try {
      const data = await fetchAPI(`${API_URL}/sublimado/lotes`);
      console.log('📦 Sublimado lotes:', data);
      if (data && data.success) {
        dispatch({ type: 'SET_LOTES_PENDIENTES', payload: data.pendientes || [] });
        const produccionFormateada = (data.enProduccion || []).map(lote => ({
          id: lote.id,
          loteId: lote.loteId || lote.lote_id,
          loteCodigo: lote.loteCodigo || lote.lote_codigo,
          codigo: lote.loteCodigo || lote.lote_codigo,
          maquinaId: lote.maquinaId || lote.maquina_id,
          maquinaNombre: lote.maquinaNombre || lote.maquina_nombre,
          cantidadTotal: lote.cantidadTotal || lote.cantidad_total || 0,
          cantidadProcesada: lote.cantidadProcesada || lote.cantidad_procesada || 0,
          fechaInicio: lote.fechaInicio || lote.fecha_inicio,
          estado: lote.estado,
          supervisorId: lote.supervisorId || lote.supervisor_id,
          supervisorNombre: lote.supervisorNombre || lote.supervisor_nombre,
          operadorId: lote.operadorId || lote.operador_id,
          operadorNombre: lote.operadorNombre || lote.operador_nombre,
          tiempoTranscurrido: lote.tiempoTranscurrido || 0,
          progreso: lote.progreso || 0,
          tiempoFormateado: formatTiempo(lote.tiempoTranscurrido || 0)
        }));
        dispatch({ type: 'SET_LOTES_EN_PRODUCCION', payload: produccionFormateada });
      }
    } catch (error) {
      console.error('Error cargando lotes:', error);
    }
  }, [fetchAPI, formatTiempo]);
  const refreshAllData = useCallback(async () => {
    dispatch({ type: 'SET_LOADING', payload: true });
    try {
      await Promise.allSettled([cargarMaquinas(), cargarTodosLosLotes(), cargarOperadores(), cargarSupervisores(), cargarEstadisticas()]);
      dispatch({ type: 'SET_ULTIMA_ACTUALIZACION', payload: new Date() });
    } catch (error) {}
    finally { dispatch({ type: 'SET_LOADING', payload: false }); }
  }, [cargarMaquinas, cargarTodosLosLotes, cargarOperadores, cargarSupervisores, cargarEstadisticas]);

  // ============================================
  // TEMPORIZADOR INDEPENDIENTE POR LOTE - CORREGIDO
  // ============================================
  // Estado local para tiempos en tiempo real
  const [tiemposLocales, setTiemposLocales] = useState({});

  // Timer que actualiza los tiempos locales cada segundo
  useEffect(() => {
    const interval = setInterval(() => {
      if (lotesEnProduccion.length === 0) return;
      
      const nuevosTiempos = {};
      const ahora = new Date();
      
      lotesEnProduccion.forEach(lote => {
        // Asegurar que fechaInicio sea válido
        let fechaInicio = new Date(lote.fechaInicio);
        if (isNaN(fechaInicio.getTime())) {
          console.warn('Fecha inválida para lote:', lote.loteCodigo, 'usando fecha actual');
          fechaInicio = new Date();
        }
        
        const diffSegundos = Math.max(0, Math.floor((ahora - fechaInicio) / 1000));
        const horas = Math.floor(diffSegundos / 3600);
        const minutos = Math.floor((diffSegundos % 3600) / 60);
        const segundos = diffSegundos % 60;
        
        nuevosTiempos[lote.id] = {
          tiempoTranscurrido: diffSegundos,
          tiempoFormateado: `${String(horas).padStart(2, '0')}:${String(minutos).padStart(2, '0')}:${String(segundos).padStart(2, '0')}`,
          // Calcular cantidad procesada basada en velocidad
          cantidadProcesada: Math.min(lote.cantidadTotal, Math.floor((lote.cantidadTotal / 100) * (diffSegundos / 3600 * (maquinas.find(m => m.id === lote.maquinaId)?.velocidad || 100))))
        };
      });
      
      setTiemposLocales(nuevosTiempos);
    }, 1000);
    
    return () => clearInterval(interval);
  }, [lotesEnProduccion, maquinas]);

  // ============================================
  // WEBSOCKET
  // ============================================
  useEffect(() => {
    if (auth.modo === 'login') return;
    let reconnectTimer = null, reconnectAttempts = 0;
    const connectWS = () => {
      try {
        if (wsRef.current?.readyState === WebSocket.OPEN) return;
        const ws = new WebSocket(WS_URL);
        wsRef.current = ws;
        ws.onopen = () => { setConectado(true); reconnectAttempts = 0; };
        ws.onclose = () => {
          setConectado(false);
          if (reconnectAttempts < 10) reconnectTimer = setTimeout(() => { reconnectAttempts++; connectWS(); }, 5000);
        };
        ws.onerror = () => setConectado(false);
        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (['LOTE_ASIGNADO_SUBLIMADO', 'PRODUCCION_FINALIZADA', 'NUEVO_LOTE_SUBLIMADO'].includes(data.type)) {
              refreshAllData();
              mostrarNotificacion(`📦 ${data.data?.mensaje || 'Actualización en Sublimado'}`, 'info');
            }
          } catch (error) {}
        };
      } catch (error) {}
    };
    connectWS();
    return () => { if (reconnectTimer) clearTimeout(reconnectTimer); if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.close(); };
  }, [auth.modo]); // Solo depende de auth.modo

  useEffect(() => {
    const reloj = setInterval(() => setTiempoReal(new Date()), 1000);
    return () => clearInterval(reloj);
  }, []);

  useEffect(() => {
    if (auth.modo !== 'login') {
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = setInterval(() => { cargarTodosLosLotes(); cargarEstadisticas(); }, 5000);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [auth.modo]); // Solo depende de auth.modo

  useEffect(() => {
    if (auth.modo !== 'login') refreshAllData();
  }, [auth.modo]); // Solo depende de auth.modo

  const handleLogin = useCallback(async (tipo) => {
    if (!codigoEscaneado.trim()) { setMensajeError('Ingrese un código'); return; }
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
        mostrarNotificacion(`✅ Bienvenido ${authData.usuario.nombre}`, 'success');
        await refreshAllData();
        setCodigoEscaneado('');
      } else setMensajeError(data.message || 'Código inválido');
    } catch (error) { setMensajeError('Error de conexión'); }
    finally { setEscaneando(false); setTimeout(() => scannerRef.current?.focus(), 100); }
  }, [codigoEscaneado, mostrarNotificacion, refreshAllData]);

  const escanearLote = useCallback(async (codigo) => {
    if (!codigo || loading) return;
    dispatch({ type: 'SET_LOADING', payload: true });
    try {
      const enProduccion = lotesEnProduccion.find(l => l.loteCodigo === codigo || l.codigo === codigo);
      const pendiente = lotesPendientes.find(l => l.codigo === codigo);
      if (enProduccion) {
        setModal(prev => ({ ...prev, validarSupervisor: { abierto: true, lote: enProduccion, accion: 'finalizar' } }));
        mostrarNotificacion(`🔐 Escanee su carnet para FINALIZAR el lote ${codigo}`, 'info');
      } else if (pendiente) {
        setModal(prev => ({ ...prev, validarSupervisor: { abierto: true, lote: pendiente, accion: 'asignar' } }));
        mostrarNotificacion(`🔐 Escanee su carnet para ASIGNAR el lote ${codigo}`, 'info');
      } else mostrarNotificacion(`❌ Lote ${codigo} no encontrado`, 'error');
      setCodigoEscaneado('');
    } catch (error) { mostrarNotificacion(`❌ Error al procesar lote`, 'error'); }
    finally { dispatch({ type: 'SET_LOADING', payload: false }); setTimeout(() => scannerRef.current?.focus(), 100); }
  }, [loading, mostrarNotificacion, lotesEnProduccion, lotesPendientes]);

  const validarSupervisorYContinuar = useCallback(async () => {
    const { lote, accion } = modal.validarSupervisor;
    if (!lote || !carnetSupervisor.trim()) { mostrarNotificacion('❌ Complete los datos', 'error'); return; }
    dispatch({ type: 'SET_LOADING', payload: true });
    try {
      const supervisor = await validarCarnetSupervisor(carnetSupervisor);
      if (!supervisor) { mostrarNotificacion('❌ Supervisor inválido', 'error'); return; }
      mostrarNotificacion(`✅ Supervisor ${supervisor.nombre} validado`, 'success');
      if (accion === 'asignar') {
        setModal(prev => ({ ...prev, validarSupervisor: { abierto: false, lote: null, accion: '' }, asignar: { abierto: true, lote, supervisor } }));
      } else if (accion === 'finalizar') {
        setModal(prev => ({ ...prev, validarSupervisor: { abierto: false, lote: null, accion: '' } }));
        await ejecutarFinalizacion(lote, supervisor);
      }
    } catch (error) { mostrarNotificacion('❌ Error al validar', 'error'); }
    finally { dispatch({ type: 'SET_LOADING', payload: false }); setCarnetSupervisor(''); }
  }, [modal.validarSupervisor, carnetSupervisor, validarCarnetSupervisor, mostrarNotificacion]);

  const asignarLote = useCallback(async () => {
    const lote = modal.asignar.lote, supervisor = modal.asignar.supervisor;
    if (!lote || !maquinaSeleccionada) { mostrarNotificacion('❌ Seleccione una máquina', 'error'); return; }
    dispatch({ type: 'SET_LOADING', payload: true });
    try {
      const payload = {
        loteId: lote.id, loteCodigo: lote.codigo,
        maquinaId: maquinaSeleccionada.id, maquinaNombre: maquinaSeleccionada.nombre,
        supervisorId: supervisor?.id, supervisorNombre: supervisor?.nombre,
        operadorId: operadorSeleccionado ? parseInt(operadorSeleccionado) : null, observaciones
      };
      const response = await fetch(`${API_URL}/sublimado/asignar-lote`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const data = await response.json();
      if (data.success) {
        mostrarNotificacion(`✅ Lote ${lote.codigo} asignado a ${maquinaSeleccionada.nombre}`, 'success');
        dispatch({ type: 'REMOVE_LOTE_PENDIENTE', payload: lote.id });
        dispatch({ type: 'UPDATE_MAQUINA_ESTADO', payload: { id: maquinaSeleccionada.id, estado: 'ocupada', lote_actual: lote.codigo } });
        const nuevoProduccion = {
          id: Date.now(), loteId: lote.id, loteCodigo: lote.codigo,
          maquinaId: maquinaSeleccionada.id, maquinaNombre: maquinaSeleccionada.nombre,
          cantidadTotal: lote.cantidad, cantidadProcesada: 0, progreso: 0, tiempoTranscurrido: 0,
          tiempoFormateado: '00:00:00', fechaInicio: new Date().toISOString(),
          supervisorNombre: supervisor?.nombre, supervisorId: supervisor?.id,
          operadorNombre: operadores.find(o => o.id === parseInt(operadorSeleccionado))?.nombre
        };
        dispatch({ type: 'ADD_LOTE_PRODUCCION', payload: nuevoProduccion });
        setModal(prev => ({ ...prev, asignar: { abierto: false, lote: null, supervisor: null } }));
        setMaquinaSeleccionada(null); setOperadorSeleccionado(''); setObservaciones('');
        setTimeout(() => refreshAllData(), 500);
      } else mostrarNotificacion(`❌ Error al asignar lote`, 'error');
    } catch (error) { mostrarNotificacion('❌ Error de conexión', 'error'); }
    finally { dispatch({ type: 'SET_LOADING', payload: false }); }
  }, [modal.asignar, maquinaSeleccionada, operadorSeleccionado, observaciones, mostrarNotificacion, refreshAllData, operadores]);

  const ejecutarFinalizacion = useCallback(async (lote, supervisor) => {
    if (!lote) return;
    dispatch({ type: 'SET_LOADING', payload: true });
    try {
      const cantidadProcesada = lote.cantidadProcesada || 0, cantidadTotal = lote.cantidadTotal || 0;
      const tiempoTranscurrido = lote.tiempoTranscurrido || 0;
      const eficienciaCalculada = cantidadTotal > 0 ? Math.min(100, Math.floor((cantidadProcesada / cantidadTotal) * 100)) : 85;
      const response = await fetch(`${API_URL}/sublimado/finalizar-produccion/${lote.id}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cantidadFinal: cantidadProcesada, eficiencia: eficienciaCalculada, areaDestino: 'Calidad', tiempoTotal: tiempoTranscurrido })
      });
      const data = await response.json();
      if (data.success) {
        mostrarNotificacion(`✅ Lote ${lote.loteCodigo} FINALIZADO y enviado a CALIDAD`, 'success');
        dispatch({ type: 'REMOVE_LOTE_PRODUCCION', payload: lote.id });
        if (lote.maquinaId) {
          dispatch({ type: 'UPDATE_MAQUINA_ESTADO', payload: { id: lote.maquinaId, estado: 'disponible', lote_actual: null } });
        }
        setTimeout(() => refreshAllData(), 500);
      } else mostrarNotificacion(`❌ Error al finalizar lote`, 'error');
    } catch (error) { mostrarNotificacion('❌ Error de conexión', 'error'); }
    finally { dispatch({ type: 'SET_LOADING', payload: false }); }
  }, [mostrarNotificacion, refreshAllData]);

  const verHistorialMaquina = useCallback(async (maquina) => {
    dispatch({ type: 'SET_LOADING', payload: true });
    try {
      const historial = await cargarHistorialMaquina(maquina.id);
      setModal(prev => ({ ...prev, historial: { abierto: true, maquina, datos: historial } }));
    } catch (error) { mostrarNotificacion('❌ Error al cargar historial', 'error'); }
    finally { dispatch({ type: 'SET_LOADING', payload: false }); }
  }, [cargarHistorialMaquina, mostrarNotificacion]);

  const maquinasFiltradas = useMemo(() => {
    let filtradas = [...maquinas];
    if (filtroEstado !== 'todas') filtradas = filtradas.filter(m => m.estado === filtroEstado);
    if (busqueda) filtradas = filtradas.filter(m => m.nombre?.toLowerCase().includes(busqueda.toLowerCase()) || m.codigo?.toLowerCase().includes(busqueda.toLowerCase()));
    return filtradas;
  }, [maquinas, filtroEstado, busqueda]);

  const maquinasDisponibles = maquinas.filter(m => m.estado === MAQUINA_ESTADOS.DISPONIBLE);
  const maquinasOcupadas = maquinas.filter(m => m.estado === MAQUINA_ESTADOS.OCUPADA);
  const totalProducidoHoy = state.historialProduccion.filter(h => h.fechaFin && new Date(h.fechaFin).toDateString() === new Date().toDateString()).reduce((sum, h) => sum + (h.cantidadProcesada || 0), 0);
  const lotesCompletadosHoy = state.historialProduccion.filter(h => h.fechaFin && new Date(h.fechaFin).toDateString() === new Date().toDateString()).length;
  const eficienciaPromedioReal = state.historialProduccion.length > 0 ? Math.round(state.historialProduccion.reduce((sum, h) => sum + (h.eficiencia || 0), 0) / state.historialProduccion.length) : estadisticas.eficienciaPromedio || 0;

  const scrollToTop = () => mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' });

  if (auth.modo === 'login') {
    return (
      <div className={`sublimado-login ${modoOscuro ? 'dark-mode' : ''}`}>
        <div className="login-card-premium">
          <div className="login-header"><div className="login-icon">🖨️</div><h1>Sistema de Sublimado</h1><p>Control de Producción en Tiempo Real</p></div>
          <div className="login-scanner">
            <input ref={scannerRef} type="text" className="login-input" value={codigoEscaneado} onChange={(e) => setCodigoEscaneado(e.target.value.toUpperCase())} placeholder="🔍 Escanea tu código de carnet" autoFocus disabled={escaneando} />
            <div className="login-buttons">
              <button className="btn-supervisor" onClick={() => handleLogin('supervisor')} disabled={escaneando}>👔 Supervisor</button>
              <button className="btn-operador" onClick={() => handleLogin('operador')} disabled={escaneando}>🔧 Operador</button>
            </div>
          </div>
          {mensajeError && <div className="login-error">{mensajeError}</div>}
          {mensajeExito && <div className="login-success">{mensajeExito}</div>}
        </div>
      </div>
    );
  }

  return (
    <div className={`sublimado-app ${modoOscuro ? 'dark' : 'light'} ${vistaCompacta ? 'compact' : ''}`} ref={mainRef}>
      <header className="app-header">
        <div className="header-left">
          <div className="logo"><span className="logo-icon">🖨️</span><div><h1>Sublimado</h1><span className="subtitle">Control de Producción - 12 Máquinas</span></div></div>
          <div className={`connection-badge ${conectado ? 'connected' : 'disconnected'}`}><span className="dot"></span><span>{conectado ? '🟢 TIEMPO REAL' : '🔴 OFFLINE'}</span></div>
        </div>
        <div className="header-center">
          <div className="user-card">
            <div className="user-avatar" style={{ background: auth.usuario?.color || '#3b82f6' }}>{auth.usuario?.avatar || auth.usuario?.nombre?.charAt(0)}</div>
            <div><div className="user-name">{auth.usuario?.nombre}</div><div className="user-role">{auth.tipo === 'supervisor' ? 'SUPERVISOR' : 'OPERADOR'}</div></div>
          </div>
        </div>
        <div className="header-right">
          <div className="datetime"><div className="time">{tiempoReal.toLocaleTimeString()}</div><div className="date">{tiempoReal.toLocaleDateString()}</div></div>
          <div className="turno-badge">{new Date().getHours() >= 6 && new Date().getHours() < 14 ? '🌅 Matutino' : new Date().getHours() >= 14 && new Date().getHours() < 22 ? '☀️ Vespertino' : '🌙 Nocturno'}</div>
          <button className="btn-icon" onClick={() => setModoOscuro(!modoOscuro)}>{modoOscuro ? '☀️' : '🌙'}</button>
          <button className="btn-icon" onClick={() => setVistaCompacta(!vistaCompacta)}>{vistaCompacta ? '🔍' : '👁️'}</button>
          <button className="btn-icon" onClick={refreshAllData}>⟳</button>
          <button className="btn-icon logout" onClick={() => { localStorage.removeItem('sublimadoAuth'); setAuth({ usuario: null, tipo: null, modo: 'login' }); mostrarNotificacion('👋 Sesión cerrada', 'info'); }}>🚪</button>
        </div>
      </header>

      <div className="scanner-panel">
        <div className="scanner-title"><span className="scanner-icon">📷</span><h3>Escáner de Lotes</h3></div>
        <div className="scanner-input-wrapper">
          <input ref={scannerRef} type="text" className="scanner-input" value={codigoEscaneado} onChange={(e) => setCodigoEscaneado(e.target.value.toUpperCase())} onKeyPress={(e) => e.key === 'Enter' && escanearLote(codigoEscaneado)} placeholder="🔍 Escanea el código del lote..." disabled={loading} autoFocus />
          <button className="scanner-btn" onClick={() => escanearLote(codigoEscaneado)} disabled={loading || !codigoEscaneado}>{loading ? 'Procesando...' : 'Procesar'}</button>
        </div>
        <div className="scanner-hints"><span className="hint primary">📦 1er escaneo = Validar supervisor y asignar máquina</span><span className="hint success">✅ 2do escaneo = Validar supervisor y finalizar lote</span></div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card"><div className="kpi-icon">🖨️</div><div className="kpi-value">{maquinasOcupadas.length}</div><div className="kpi-label">Máquinas Activas</div></div>
        <div className="kpi-card"><div className="kpi-icon">✅</div><div className="kpi-value">{maquinasDisponibles.length}</div><div className="kpi-label">Máquinas Disponibles</div></div>
        <div className="kpi-card"><div className="kpi-icon">📦</div><div className="kpi-value">{totalProducidoHoy.toLocaleString()}</div><div className="kpi-label">Producción Hoy (pz)</div></div>
        <div className="kpi-card"><div className="kpi-icon">⚡</div><div className="kpi-value">{eficienciaPromedioReal}%</div><div className="kpi-label">Eficiencia Promedio</div></div>
        <div className="kpi-card"><div className="kpi-icon">📋</div><div className="kpi-value">{lotesEnProduccion.length}</div><div className="kpi-label">Lotes en Proceso</div></div>
        <div className="kpi-card"><div className="kpi-icon">✅</div><div className="kpi-value">{lotesCompletadosHoy}</div><div className="kpi-label">Lotes Completados Hoy</div></div>
      </div>

      <div className="filters-bar">
        <div className="filter-group">
          <span className="filter-label">Estado:</span>
          <div className="filter-buttons">
            <button className={`filter-btn ${filtroEstado === 'todas' ? 'active' : ''}`} onClick={() => setFiltroEstado('todas')}>Todas ({maquinas.length})</button>
            <button className={`filter-btn ${filtroEstado === 'disponible' ? 'active' : ''}`} onClick={() => setFiltroEstado('disponible')}>✅ Disponibles ({maquinasDisponibles.length})</button>
            <button className={`filter-btn ${filtroEstado === 'ocupada' ? 'active' : ''}`} onClick={() => setFiltroEstado('ocupada')}>⚡ Ocupadas ({maquinasOcupadas.length})</button>
          </div>
        </div>
        <div className="search-box"><input type="text" placeholder="🔍 Buscar máquina..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)} /></div>
      </div>

      <div className="lotes-tabs">
        <button className={`lotes-tab-btn ${vistaLotes === 'pendientes' ? 'active' : ''}`} onClick={() => setVistaLotes('pendientes')}>📋 Buzón de Pendientes ({lotesPendientes.length})</button>
        <button className={`lotes-tab-btn ${vistaLotes === 'proceso' ? 'active' : ''}`} onClick={() => setVistaLotes('proceso')}>⚙️ En Proceso ({lotesEnProduccion.length})</button>
      </div>

      <div className="section-title"><h2>🖨️ Máquinas de Sublimado (12 Unidades)</h2><span className="update-time">🔄 Última actualización: {ultimaActualizacion.toLocaleTimeString()}</span></div>

      {loading && !maquinas.length ? (
        <div className="loading-grid"><div className="spinner"></div><p>Cargando máquinas...</p></div>
      ) : (
        <div className="maquinas-grid">
          {maquinasFiltradas.map(maquina => {
            const produccion = lotesEnProduccion.find(p => p.maquinaId === maquina.id);
            // Usar tiempos locales para mostrar el tiempo real
            const tiempoLocal = produccion ? (tiemposLocales[produccion.id]?.tiempoTranscurrido || produccion.tiempoTranscurrido || 0) : 0;
            const tiempoFormateadoLocal = produccion ? (tiemposLocales[produccion.id]?.tiempoFormateado || produccion.tiempoFormateado || '00:00:00') : '00:00:00';
            const cantidadProcesadaLocal = produccion ? (tiemposLocales[produccion.id]?.cantidadProcesada || produccion.cantidadProcesada || 0) : 0;
            const progresoCalculado = produccion?.cantidadTotal > 0 ? (cantidadProcesadaLocal / produccion.cantidadTotal) * 100 : 0;
            
            return (
              <div key={maquina.id} className={`maquina-card ${maquina.estado}`} style={{ borderTopColor: maquina.color || '#3b82f6' }}>
                <div className="card-header">
                  <div className="maquina-info"><span className="maquina-icon">🖨️</span><span className="maquina-nombre">{maquina.nombre}</span><span className="maquina-codigo">{maquina.codigo}</span></div>
                  <div className={`maquina-status ${maquina.estado}`}>{maquina.estado === MAQUINA_ESTADOS.DISPONIBLE ? '✅ Disponible' : '⚡ Ocupada'}</div>
                </div>
                <div className="card-stats">
                  <div className="stat"><span>🌡️</span><span>{maquina.temperatura || 85}°C</span></div>
                  <div className="stat"><span>⚡</span><span>{maquina.velocidad} pz/h</span></div>
                  <div className="stat"><span>📊</span><span>{maquina.eficiencia || 92}%</span></div>
                </div>
                {produccion && (
                  <div className="produccion-info">
                    <div className="lote-codigo">📦 {produccion.loteCodigo}</div>
                    <div className="tiempo-real-display">
                      <div className="tiempo-icon">⏱️</div>
                      <div className="tiempo-valor-grande" style={{ fontFamily: 'monospace', fontSize: '24px', fontWeight: 'bold' }}>{tiempoFormateadoLocal}</div>
                    </div>
                    <div className="progress-bar"><div className="progress-fill" style={{ width: `${Math.min(100, progresoCalculado)}%`, background: maquina.color || '#3b82f6' }} /></div>
                    <div className="cantidad-info"><span>{Math.round(cantidadProcesadaLocal).toLocaleString()}</span><span>/</span><span>{produccion.cantidadTotal?.toLocaleString()} pz</span><span className="progreso-porcentaje">({Math.round(progresoCalculado)}%)</span></div>
                    {produccion.supervisorNombre && <div className="supervisor-info">👔 Supervisor: {produccion.supervisorNombre}</div>}
                    {produccion.operadorNombre && <div className="operador-info">👤 Operador: {produccion.operadorNombre}</div>}
                  </div>
                )}
                <div className="card-footer"><button className="btn-historial" onClick={() => verHistorialMaquina(maquina)}>📋 Ver Historial</button></div>
              </div>
            );
          })}
        </div>
      )}

      {vistaLotes === 'pendientes' && (
        <>
          <div className="section-title"><h2>📋 Buzón de Lotes Pendientes en Sublimado</h2><span className="badge">{lotesPendientes.length} lotes</span></div>
          {lotesPendientes.length === 0 ? (
            <div className="empty-state"><span>📭</span><p>No hay lotes pendientes en el área de Sublimado</p></div>
          ) : (
            <div className="lotes-grid">
              {lotesPendientes.map(lote => (
                <div key={lote.id} className={`lote-card ${lote.prioridad || 'media'}`}>
                  <div className="lote-header"><span className="lote-codigo">{lote.codigo}</span><span className="prioridad-badge" style={{ background: COLORES_PRIORIDAD[lote.prioridad] || COLORES_PRIORIDAD.media }}>{lote.prioridad === PRIORIDADES.ALTA ? '🔴 Alta' : lote.prioridad === PRIORIDADES.MEDIA ? '🟡 Media' : '🟢 Baja'}</span></div>
                  <div className="lote-body"><p><strong>Cliente:</strong> {lote.cliente || '-'}</p><p><strong>Producto:</strong> {lote.producto || '-'}</p><p><strong>Cantidad:</strong> {lote.cantidad} uds</p><p><strong>Ingreso:</strong> {formatFecha(lote.fechaInicio)}</p></div>
                  <button className="btn-asignar" onClick={() => escanearLote(lote.codigo)}>🔍 Escanear para Asignar</button>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {vistaLotes === 'proceso' && (
        <>
          <div className="section-title"><h2>⚙️ Lotes en Proceso - Tiempo Real</h2><span className="badge">{lotesEnProduccion.length} lotes</span></div>
          {lotesEnProduccion.length === 0 ? (
            <div className="empty-state"><span>⚙️</span><p>No hay lotes en producción</p></div>
          ) : (
            <div className="lotes-grid proceso-grid">
              {lotesEnProduccion.map(produccion => {
                const maquinaAsignada = maquinas.find(m => m.id === produccion.maquinaId);
                const tiempoLocal = tiemposLocales[produccion.id]?.tiempoTranscurrido || produccion.tiempoTranscurrido || 0;
                const horas = Math.floor(tiempoLocal / 3600);
                const minutos = Math.floor((tiempoLocal % 3600) / 60);
                const segundos = tiempoLocal % 60;
                const cantidadProcesadaLocal = tiemposLocales[produccion.id]?.cantidadProcesada || produccion.cantidadProcesada || 0;
                const progresoCalculado = produccion.cantidadTotal > 0 ? (cantidadProcesadaLocal / produccion.cantidadTotal) * 100 : 0;
                
                return (
                  <div key={produccion.id} className="lote-card en-proceso-card">
                    <div className="lote-header"><span className="lote-codigo">{produccion.loteCodigo}</span><span className="estado-badge en-proceso">⚡ EN PROCESO</span></div>
                    <div className="lote-body">
                      <p><strong>🖨️ Máquina:</strong> {produccion.maquinaNombre} ({maquinaAsignada?.codigo})</p>
                      <p><strong>👔 Supervisor:</strong> {produccion.supervisorNombre || '-'}</p>
                      <p><strong>👤 Operador:</strong> {produccion.operadorNombre || '-'}</p>
                      <div className="tiempo-real-produccion">
                        <div className="tiempo-icon">⏱️</div>
                        <div className="tiempo-info">
                          <span className="tiempo-label">Tiempo en máquina:</span>
                          <strong className="tiempo-valor-grande" style={{ fontFamily: 'monospace', fontSize: '20px' }}>{horas > 0 && `${horas}h `}{minutos > 0 && `${minutos}m `}{segundos}s</strong>
                        </div>
                      </div>
                      <p><strong>📦 Cantidad:</strong> {Math.round(cantidadProcesadaLocal).toLocaleString()} / {produccion.cantidadTotal?.toLocaleString()} pz</p>
                      <p><strong>📅 Inicio:</strong> {formatFecha(produccion.fechaInicio)}</p>
                      <div className="progress-section">
                        <div className="progress-label"><span>Progreso de producción</span><span className="progress-percent">{Math.round(progresoCalculado)}%</span></div>
                        <div className="progress-bar"><div className="progress-fill" style={{ width: `${Math.min(100, progresoCalculado)}%`, background: maquinaAsignada?.color || '#3b82f6' }} /></div>
                      </div>
                    </div>
                    <button className="btn-finalizar" onClick={() => escanearLote(produccion.loteCodigo)}>🔍 Escanear para Finalizar</button>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {modal.validarSupervisor.abierto && (
        <div className="modal-overlay" onClick={() => setModal(prev => ({ ...prev, validarSupervisor: { abierto: false, lote: null, accion: '' } }))}>
          <div className="modal-container" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setModal(prev => ({ ...prev, validarSupervisor: { abierto: false, lote: null, accion: '' } }))}>✕</button>
            <h2>🔐 Validación de Supervisor</h2>
            <div className="modal-info"><div className="info-row"><span>📦 Lote:</span><strong>{modal.validarSupervisor.lote?.loteCodigo || modal.validarSupervisor.lote?.codigo}</strong></div><div className="info-row"><span>🎯 Acción:</span><strong>{modal.validarSupervisor.accion === 'asignar' ? '📌 Asignar a máquina' : '✅ Finalizar lote'}</strong></div></div>
            <div className="form-group"><label>🔑 Escanee su carnet de supervisor</label><input type="text" className="form-input" value={carnetSupervisor} onChange={(e) => setCarnetSupervisor(e.target.value.toUpperCase())} onKeyPress={(e) => e.key === 'Enter' && validarSupervisorYContinuar()} placeholder="Ej: SUP001" autoFocus /></div>
            <div className="modal-actions"><button className="btn-secondary" onClick={() => setModal(prev => ({ ...prev, validarSupervisor: { abierto: false, lote: null, accion: '' } }))}>Cancelar</button><button className="btn-primary" onClick={validarSupervisorYContinuar}>✅ Validar y Continuar</button></div>
          </div>
        </div>
      )}

      {modal.asignar.abierto && modal.asignar.lote && (
        <div className="modal-overlay" onClick={() => setModal(prev => ({ ...prev, asignar: { abierto: false, lote: null, supervisor: null } }))}>
          <div className="modal-container" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setModal(prev => ({ ...prev, asignar: { abierto: false, lote: null, supervisor: null } }))}>✕</button>
            <h2>📌 Asignar Lote a Máquina</h2>
            <div className="modal-info"><div className="info-row"><span>📦 Lote:</span><strong>{modal.asignar.lote.codigo}</strong></div><div className="info-row"><span>🏢 Cliente:</span><span>{modal.asignar.lote.cliente}</span></div><div className="info-row"><span>📊 Cantidad:</span><span>{modal.asignar.lote.cantidad} uds</span></div><div className="info-row"><span>👔 Supervisor:</span><strong>{modal.asignar.supervisor?.nombre}</strong></div></div>
            <div className="form-group"><label>🖨️ Seleccionar Máquina</label><select className="form-select" value={maquinaSeleccionada?.id || ""} onChange={(e) => { setMaquinaSeleccionada(maquinas.find(m => m.id === parseInt(e.target.value))); }}><option value="">-- Seleccione una máquina --</option>{maquinasDisponibles.map(m => (<option key={m.id} value={m.id}>{m.nombre} ({m.codigo}) - {m.velocidad} pz/h</option>))}</select></div>
            <div className="form-group"><label>👤 Operador (opcional)</label><select className="form-select" value={operadorSeleccionado} onChange={(e) => setOperadorSeleccionado(e.target.value)}><option value="">-- Sin operador --</option>{operadores.map(o => <option key={o.id} value={o.id}>{o.nombre} ({o.codigo})</option>)}</select></div>
            <div className="form-group"><label>📝 Observaciones</label><textarea className="form-textarea" rows="2" value={observaciones} onChange={(e) => setObservaciones(e.target.value)} placeholder="Instrucciones especiales..." /></div>
            <div className="modal-actions"><button className="btn-secondary" onClick={() => setModal(prev => ({ ...prev, asignar: { abierto: false, lote: null, supervisor: null } }))}>Cancelar</button><button className="btn-primary" onClick={asignarLote} disabled={!maquinaSeleccionada}>✅ Asignar Lote a Máquina</button></div>
          </div>
        </div>
      )}

      {modal.historial.abierto && modal.historial.maquina && (
        <div className="modal-overlay" onClick={() => setModal(prev => ({ ...prev, historial: { abierto: false, maquina: null, datos: [] } }))}>
          <div className="modal-container modal-lg" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setModal(prev => ({ ...prev, historial: { abierto: false, maquina: null, datos: [] } }))}>✕</button>
            <h2>📋 Historial de {modal.historial.maquina.nombre}</h2>
            <div className="historial-resumen"><div className="resumen-item"><span>📦 Total producido:</span><strong>{modal.historial.datos.reduce((acc, p) => acc + (p.cantidad_procesada || 0), 0).toLocaleString()} pz</strong></div><div className="resumen-item"><span>🔄 Lotes procesados:</span><strong>{modal.historial.datos.length}</strong></div><div className="resumen-item"><span>⚡ Eficiencia promedio:</span><strong>{Math.round(modal.historial.datos.reduce((acc, p) => acc + (p.eficiencia || 0), 0) / (modal.historial.datos.length || 1))}%</strong></div></div>
            {modal.historial.datos.length === 0 ? <p className="no-data">No hay producción registrada en esta máquina</p> : (
              <div className="historial-tabla-wrapper">
                <table className="historial-tabla">
                  <thead><tr><th>📦 Lote</th><th>📊 Cantidad</th><th>📅 Inicio</th><th>📅 Fin</th><th>⏱️ Tiempo</th><th>⚡ Eficiencia</th><th>👔 Supervisor</th><th>👤 Operador</th><th>📍 Destino</th></tr></thead>
                  <tbody>
                    {modal.historial.datos.map(prod => (
                      <tr key={prod.id}>
                        <td><strong>{prod.loteCodigo}</strong></td>
                        <td>{Math.round(prod.cantidad_procesada)}/{prod.cantidadTotal}</td>
                        <td>{formatFecha(prod.fechaInicio)}</td>
                        <td>{formatFecha(prod.fechaFin)}</td>
                        <td>{formatTiempo(prod.tiempoTotal)}</td>
                        <td className={prod.eficiencia > 90 ? 'alta' : prod.eficiencia > 70 ? 'media' : 'baja'}>{prod.eficiencia || 0}%</td>
                        <td>{prod.supervisorNombre || '-'}</td>
                        <td>{prod.operadorNombre || '-'}</td>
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

      <div className="notificaciones-wrapper">{notificaciones.map(n => (<div key={n.id} className={`notificacion ${n.tipo}`}><span>{n.mensaje}</span></div>))}</div>
      <button className="scroll-top" onClick={scrollToTop} title="Ir arriba">↑</button>
    </div>
  );
};

export default MaquinasSublimado;