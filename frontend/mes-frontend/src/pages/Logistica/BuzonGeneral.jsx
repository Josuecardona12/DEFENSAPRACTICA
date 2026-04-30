import React, { useState, useEffect, useRef, useMemo, useCallback, useReducer } from 'react';
import './BuzonDiseno.css';
import { useProduccion } from '../../context/ProduccionContext';
import { useEvent } from '../../context/EventContext';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

// ============================================
// CONFIGURACIÓN EMPRESARIAL
// ============================================
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001/api/diseno';
const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:5002';

const MAX_LOTES_SIMULTANEOS = 5;
const AUTO_REFRESH_INTERVAL = 30000;
const RECONNECT_INTERVAL = 5000;
const MAX_RECONNECT_ATTEMPTS = 5;

// ============================================
// REDUCER
// ============================================
const initialState = {
  lotesPublicos: new Map(),
  lotesPrivados: new Map(),
  misLotes: new Map(),
  historial: new Map(),
  estadisticas: {
    totalTomados: 0,
    totalCompletados: 0,
    tiempoPromedio: 0,
    eficiencia: 0,
    pendientesPublicos: 0,
    pendientesPrivados: 0
  },
  loading: false,
  error: null,
  lastUpdate: null
};

function buzonReducer(state, action) {
  switch (action.type) {
    case 'SET_LOTES_PUBLICOS':
      return { ...state, lotesPublicos: new Map(action.payload.map(lote => [lote.id, lote])) };
    case 'ADD_LOTE_PUBLICO':
      if (state.lotesPublicos.has(action.payload.id)) return state;
      return { ...state, lotesPublicos: new Map([...state.lotesPublicos, [action.payload.id, action.payload]]) };
    case 'REMOVE_LOTE_PUBLICO':
      const newPublicos = new Map(state.lotesPublicos);
      newPublicos.delete(action.payload);
      return { ...state, lotesPublicos: newPublicos };
    case 'SET_LOTES_PRIVADOS':
      return { ...state, lotesPrivados: new Map(action.payload.map(lote => [lote.id, lote])) };
    case 'ADD_LOTE_PRIVADO':
      if (state.lotesPrivados.has(action.payload.id)) return state;
      return { ...state, lotesPrivados: new Map([...state.lotesPrivados, [action.payload.id, action.payload]]) };
    case 'REMOVE_LOTE_PRIVADO':
      const newPrivados = new Map(state.lotesPrivados);
      newPrivados.delete(action.payload);
      return { ...state, lotesPrivados: newPrivados };
    case 'SET_MIS_LOTES':
      return { ...state, misLotes: new Map(action.payload.map(lote => [lote.id, lote])) };
    case 'ADD_MIS_LOTES':
      if (state.misLotes.has(action.payload.id)) return state;
      return { ...state, misLotes: new Map([...state.misLotes, [action.payload.id, action.payload]]) };
    case 'REMOVE_MIS_LOTES':
      const newMisLotes = new Map(state.misLotes);
      newMisLotes.delete(action.payload);
      return { ...state, misLotes: newMisLotes };
    case 'UPDATE_MIS_LOTES':
      const updatedMisLotes = new Map(state.misLotes);
      if (updatedMisLotes.has(action.payload.id)) {
        updatedMisLotes.set(action.payload.id, { ...updatedMisLotes.get(action.payload.id), ...action.payload.data });
      }
      return { ...state, misLotes: updatedMisLotes };
    case 'SET_HISTORIAL':
      return { ...state, historial: new Map(action.payload.map(lote => [lote.id, lote])) };
    case 'ADD_HISTORIAL':
      if (state.historial.has(action.payload.id)) return state;
      return { ...state, historial: new Map([...state.historial, [action.payload.id, action.payload]]) };
    case 'SET_ESTADISTICAS':
      return { ...state, estadisticas: { ...state.estadisticas, ...action.payload } };
    case 'SET_LOADING':
      return { ...state, loading: action.payload };
    case 'SET_ERROR':
      return { ...state, error: action.payload };
    case 'SET_LAST_UPDATE':
      return { ...state, lastUpdate: action.payload };
    default:
      return state;
  }
}

const BuzonGeneral = () => {
  const { agregarEvento: agregarEventoGlobal } = useProduccion();
  const { agregarNotificacion } = useEvent();

  const [state, dispatch] = useReducer(buzonReducer, initialState);
  const { lotesPublicos, lotesPrivados, misLotes, historial, estadisticas, loading, error } = state;

  const [disenadorActual, setDisenadorActual] = useState(null);
  const [disenadoresRegistrados, setDisenadoresRegistrados] = useState([]);
  const [codigoDisenador, setCodigoDisenador] = useState('');
  const [codigoValidacion, setCodigoValidacion] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [tipoMensaje, setTipoMensaje] = useState('info');
  const [vistaActiva, setVistaActiva] = useState('buzon-publico');
  const [modoOscuro, setModoOscuro] = useState(false);
  const [vistaCompacta, setVistaCompacta] = useState(false);
  const [vista, setVista] = useState('grid');
  const [busqueda, setBusqueda] = useState('');
  const [filtroPrioridad, setFiltroPrioridad] = useState('todas');
  const [mostrarEstadisticas, setMostrarEstadisticas] = useState(false);
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [showModalValidar, setShowModalValidar] = useState(false);
  const [showModalFinalizar, setShowModalFinalizar] = useState(false);
  const [loteParaTomar, setLoteParaTomar] = useState(null);
  const [loteParaFinalizar, setLoteParaFinalizar] = useState(null);
  const [origenLote, setOrigenLote] = useState(null);
  const [notificacionesLlegada, setNotificacionesLlegada] = useState([]);
  const [filtrosAvanzados, setFiltrosAvanzados] = useState({ cliente: '', producto: '' });
  const [reconnectAttempts, setReconnectAttempts] = useState(0);

  const wsRef = useRef(null);
  const timersRef = useRef({ interval: null, loteTimers: new Map() });
  const abortControllerRef = useRef(null);

  const mostrarMensaje = useCallback((texto, tipo = 'info') => {
    setMensaje(texto);
    setTipoMensaje(tipo);
    setTimeout(() => setMensaje(''), 5000);
  }, []);

  const agregarNotificacionLlegada = useCallback((mensaje, tipo) => {
    const id = Date.now() + Math.random();
    setNotificacionesLlegada(prev => [...prev, { id, mensaje, tipo }]);
    setTimeout(() => setNotificacionesLlegada(prev => prev.filter(n => n.id !== id)), 5000);
  }, []);

  // ============================================
  // API SERVICE - CORREGIDO CON RUTAS CORRECTAS
  // ============================================
  const apiService = useMemo(() => ({
    async fetchDisenadores() {
      const response = await fetch(`${API_URL}/disenadores`);
      if (!response.ok) throw new Error('Error al obtener diseñadores');
      const data = await response.json();
      return Array.isArray(data) ? data : [];
    },
    
    async login(codigo) {
      const response = await fetch(`${API_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo: codigo.toUpperCase() })
      });
      if (!response.ok) throw new Error('Error en login');
      return response.json();
    },

    async fetchLotesPublicos() {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);
      try {
        // ✅ RUTA CORRECTA: GET /api/diseno/lotes-publicos
        const response = await fetch(`${API_URL}/lotes-publicos`, { signal: controller.signal });
        clearTimeout(timeoutId);
        if (!response.ok) throw new Error(`Error ${response.status}`);
        const data = await response.json();
        console.log('📦 Lotes públicos:', data?.length || 0);
        return Array.isArray(data) ? data : [];
      } catch (error) {
        clearTimeout(timeoutId);
        throw error;
      }
    },
    
    async fetchLotesPrivados(disenadorId) {
      try {
        // ✅ RUTA CORREGIDA: GET /api/diseno/buzon-privado/:id
        const response = await fetch(`${API_URL}/buzon-privado/${disenadorId}`);
        if (!response.ok) {
          console.warn(`⚠️ Lotes privados: ${response.status}`);
          return [];
        }
        const data = await response.json();
        console.log('🔒 Lotes privados:', data?.length || 0);
        return Array.isArray(data) ? data : [];
      } catch (error) {
        console.warn('⚠️ Error lotes privados:', error.message);
        return [];
      }
    },
    
    async fetchMisLotes(disenadorId) {
      try {
        // ✅ RUTA CORRECTA: GET /api/diseno/mis-lotes/:id
        const response = await fetch(`${API_URL}/mis-lotes/${disenadorId}`);
        if (!response.ok) throw new Error('Error al obtener mis lotes');
        const data = await response.json();
        console.log('⚡ Mis lotes:', data?.length || 0);
        return Array.isArray(data) ? data : [];
      } catch (error) {
        console.warn('⚠️ Error mis lotes:', error.message);
        return [];
      }
    },
    
    async fetchHistorial(disenadorId) {
      try {
        // ✅ RUTA CORRECTA: GET /api/diseno/historial/:id
        const response = await fetch(`${API_URL}/historial/${disenadorId}`);
        if (!response.ok) throw new Error('Error al obtener historial');
        const data = await response.json();
        console.log('📜 Historial:', data?.length || 0);
        return Array.isArray(data) ? data : [];
      } catch (error) {
        console.warn('⚠️ Error historial:', error.message);
        return [];
      }
    },
    
    async fetchEstadisticas(disenadorId) {
      try {
        // ✅ RUTA CORRECTA: GET /api/diseno/estadisticas/:id
        const response = await fetch(`${API_URL}/estadisticas/${disenadorId}`);
        if (!response.ok) throw new Error('Error al obtener estadísticas');
        const data = await response.json();
        return {
          totalTomados: data?.enProceso || 0,
          totalCompletados: data?.completados || 0,
          tiempoPromedio: data?.tiempoPromedio || 0,
          eficiencia: data?.eficiencia || 0
        };
      } catch (error) {
        console.warn('⚠️ Error estadísticas:', error.message);
        return { totalTomados: 0, totalCompletados: 0, tiempoPromedio: 0, eficiencia: 0 };
      }
    },
    
    async tomarLote(loteId, disenadorId, tipoAsignacion) {
      // ✅ RUTA CORRECTA: PUT /api/diseno/tomar-lote/:id
      const response = await fetch(`${API_URL}/tomar-lote/${loteId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ disenadorId, tipoAsignacion, fechaAsignacion: new Date().toISOString() })
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Error al tomar lote');
      }
      return response.json();
    },
    
    async finalizarLote(loteId, tiempoReal) {
      // ✅ RUTA CORRECTA: PUT /api/diseno/finalizar-lote/:id
      const response = await fetch(`${API_URL}/finalizar-lote/${loteId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          tiempoReal, 
          fechaFin: new Date().toISOString(), 
          areaActual: 'Calidad' 
        })
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Error al finalizar lote');
      }
      return response.json();
    },
    
    async registrarEvento(evento) {
      try {
        const response = await fetch(`http://localhost:5001/api/eventos`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(evento)
        });
        return response.ok ? response.json() : null;
      } catch (error) {
        console.warn('No se pudo registrar evento:', error);
        return null;
      }
    }
  }), []);

  // ============================================
  // CARGA DE DATOS
  // ============================================
  const cargarDatosCompletos = useCallback(async (disenadorId) => {
    if (abortControllerRef.current) abortControllerRef.current.abort();
    abortControllerRef.current = new AbortController();
    dispatch({ type: 'SET_LOADING', payload: true });

    try {
      const [publicos, privados, misLotesAsignados, historialCompletados, estadisticasData] = await Promise.all([
        apiService.fetchLotesPublicos(),
        apiService.fetchLotesPrivados(disenadorId),
        apiService.fetchMisLotes(disenadorId),
        apiService.fetchHistorial(disenadorId),
        apiService.fetchEstadisticas(disenadorId)
      ]);

      console.log('📦 Públicos:', publicos?.length, '🔒 Privados:', privados?.length, '⚡ Mis:', misLotesAsignados?.length);

      dispatch({ type: 'SET_LOTES_PUBLICOS', payload: publicos });
      dispatch({ type: 'SET_LOTES_PRIVADOS', payload: privados });
      dispatch({ type: 'SET_MIS_LOTES', payload: misLotesAsignados });
      dispatch({ type: 'SET_HISTORIAL', payload: historialCompletados });

      dispatch({
        type: 'SET_ESTADISTICAS',
        payload: {
          totalTomados: estadisticasData?.totalTomados || misLotesAsignados.length,
          totalCompletados: estadisticasData?.totalCompletados || historialCompletados.length,
          tiempoPromedio: estadisticasData?.tiempoPromedio || 0,
          eficiencia: estadisticasData?.eficiencia || 0,
          pendientesPublicos: publicos.length,
          pendientesPrivados: privados.length
        }
      });

      dispatch({ type: 'SET_LAST_UPDATE', payload: new Date() });
      dispatch({ type: 'SET_ERROR', payload: null });
    } catch (error) {
      if (error.name !== 'AbortError') {
        console.error('Error cargando datos:', error);
        dispatch({ type: 'SET_ERROR', payload: error.message });
      }
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, [apiService]);

  // ================ TIMERS ================
  const iniciarTimerLote = useCallback((loteId, fechaAsignacion) => {
    if (timersRef.current.loteTimers.has(loteId)) clearInterval(timersRef.current.loteTimers.get(loteId));
    const timer = setInterval(() => {
      const tiempoActual = Math.floor((Date.now() - new Date(fechaAsignacion).getTime()) / 60000);
      dispatch({ type: 'UPDATE_MIS_LOTES', payload: { id: loteId, data: { tiempoActual } } });
    }, 1000);
    timersRef.current.loteTimers.set(loteId, timer);
  }, []);

  const limpiarTimersLotes = useCallback(() => {
    timersRef.current.loteTimers.forEach(timer => clearInterval(timer));
    timersRef.current.loteTimers.clear();
  }, []);

  // ================ AUTENTICACIÓN ================
  const loginDisenador = useCallback(async (codigo) => {
    dispatch({ type: 'SET_LOADING', payload: true });
    try {
      const result = await apiService.login(codigo);
      if (result.success && result.disenador) {
        const disenador = result.disenador;
        setDisenadorActual(disenador);
        localStorage.setItem('disenador', JSON.stringify(disenador));
        if (result.token) localStorage.setItem('token', result.token);
        await cargarDatosCompletos(disenador.id);
        mostrarMensaje(`✅ Bienvenido ${disenador.nombre}`, 'exito');
        if (agregarNotificacion) agregarNotificacion(`👨‍🎨 ${disenador.nombre} ha iniciado sesión`, 'success');
        iniciarWebSocket();
      } else {
        mostrarMensaje('❌ Código de diseñador no válido', 'error');
      }
    } catch (error) {
      console.error('Error en login:', error);
      mostrarMensaje('❌ Error al conectar con el servidor', 'error');
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, [apiService, cargarDatosCompletos, agregarNotificacion, mostrarMensaje]);

  // ================ CARGAR DISEÑADORES ================
  const cargarDisenadores = useCallback(async () => {
    try {
      const disenadores = await apiService.fetchDisenadores();
      if (disenadores.length > 0) {
        setDisenadoresRegistrados(disenadores);
        console.log('👥 Diseñadores cargados:', disenadores.length);
      }
    } catch (error) {
      console.error('Error cargando diseñadores:', error);
    }
  }, [apiService]);

  // ================ CERRAR SESIÓN ================
  const cerrarSesion = useCallback(() => {
    setDisenadorActual(null);
    dispatch({ type: 'SET_LOTES_PUBLICOS', payload: [] });
    dispatch({ type: 'SET_LOTES_PRIVADOS', payload: [] });
    dispatch({ type: 'SET_MIS_LOTES', payload: [] });
    dispatch({ type: 'SET_HISTORIAL', payload: [] });
    setVistaActiva('buzon-publico');
    localStorage.removeItem('disenador');
    localStorage.removeItem('token');
    if (timersRef.current.interval) clearInterval(timersRef.current.interval);
    limpiarTimersLotes();
    if (wsRef.current) wsRef.current.close();
    mostrarMensaje('👋 Sesión cerrada', 'info');
  }, [limpiarTimersLotes, mostrarMensaje]);

  // ================ OPERACIONES DE LOTES ================
  const tomarLote = useCallback((lote, tipo, origen) => {
    if (!disenadorActual) return;
    if (estadisticas.totalTomados >= MAX_LOTES_SIMULTANEOS) {
      mostrarMensaje(`⚠️ Máximo ${MAX_LOTES_SIMULTANEOS} lotes en proceso`, 'warning');
      return;
    }
    setLoteParaTomar(lote);
    setOrigenLote(origen);
    setShowModalValidar(true);
    setCodigoValidacion('');
  }, [disenadorActual, estadisticas.totalTomados, mostrarMensaje]);

  const validarYTomalLote = useCallback(async () => {
    if (!loteParaTomar || !disenadorActual) return;
    if (codigoValidacion.toUpperCase() !== disenadorActual.codigo) {
      mostrarMensaje(`❌ Código incorrecto. Tu código es: ${disenadorActual.codigo}`, 'error');
      return;
    }
    dispatch({ type: 'SET_LOADING', payload: true });
    try {
      const tipoAsignacion = origenLote === 'publico' ? 'publica' : 'privada';
      const loteActualizado = await apiService.tomarLote(loteParaTomar.id, disenadorActual.id, tipoAsignacion);
      
      if (origenLote === 'publico') {
        dispatch({ type: 'REMOVE_LOTE_PUBLICO', payload: loteParaTomar.id });
      } else {
        dispatch({ type: 'REMOVE_LOTE_PRIVADO', payload: loteParaTomar.id });
      }
      
      dispatch({ type: 'ADD_MIS_LOTES', payload: loteActualizado });
      iniciarTimerLote(loteActualizado.id, loteActualizado.fechaAsignacion);
      
      dispatch({
        type: 'SET_ESTADISTICAS',
        payload: {
          totalTomados: estadisticas.totalTomados + 1,
          pendientesPublicos: origenLote === 'publico' ? estadisticas.pendientesPublicos - 1 : estadisticas.pendientesPublicos,
          pendientesPrivados: origenLote === 'privado' ? estadisticas.pendientesPrivados - 1 : estadisticas.pendientesPrivados
        }
      });
      
      mostrarMensaje(`✅ Lote ${loteParaTomar.codigo} tomado del buzón ${origenLote === 'publico' ? 'Público' : 'Privado'}`, 'exito');
      if (agregarNotificacion) agregarNotificacion(`📦 ${disenadorActual.nombre} tomó ${loteParaTomar.codigo}`, 'success');
      if (agregarEventoGlobal) {
        agregarEventoGlobal('movimiento', {
          lote: loteParaTomar.codigo,
          desde: `Buzón ${origenLote === 'publico' ? 'Público' : 'Privado'}`,
          hacia: 'Diseño',
          disenador: disenadorActual.nombre
        }, 'buzon');
      }
    } catch (error) {
      console.error('Error al tomar lote:', error);
      mostrarMensaje(`❌ Error: ${error.message}`, 'error');
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
      setShowModalValidar(false);
      setLoteParaTomar(null);
      setOrigenLote(null);
      setCodigoValidacion('');
    }
  }, [loteParaTomar, codigoValidacion, disenadorActual, origenLote, estadisticas, 
      apiService, iniciarTimerLote, agregarEventoGlobal, agregarNotificacion, mostrarMensaje]);

  const finalizarLote = useCallback((lote) => {
    setLoteParaFinalizar(lote);
    setShowModalFinalizar(true);
  }, []);

  const confirmarFinalizarLote = useCallback(async () => {
    if (!loteParaFinalizar || !disenadorActual) return;
    const tiempoTranscurrido = Math.floor((Date.now() - new Date(loteParaFinalizar.fechaAsignacion).getTime()) / 60000);
    dispatch({ type: 'SET_LOADING', payload: true });
    try {
      const loteFinalizado = await apiService.finalizarLote(loteParaFinalizar.id, tiempoTranscurrido);
      dispatch({ type: 'REMOVE_MIS_LOTES', payload: loteParaFinalizar.id });
      dispatch({ type: 'ADD_HISTORIAL', payload: loteFinalizado });
      if (timersRef.current.loteTimers.has(loteParaFinalizar.id)) {
        clearInterval(timersRef.current.loteTimers.get(loteParaFinalizar.id));
        timersRef.current.loteTimers.delete(loteParaFinalizar.id);
      }
      dispatch({
        type: 'SET_ESTADISTICAS',
        payload: {
          totalTomados: estadisticas.totalTomados - 1,
          totalCompletados: estadisticas.totalCompletados + 1
        }
      });
      mostrarMensaje(`🎉 Lote ${loteParaFinalizar.codigo} completado en ${tiempoTranscurrido} min → Calidad`, 'exito');
      if (agregarNotificacion) agregarNotificacion(`🏆 ${disenadorActual.nombre} completó ${loteParaFinalizar.codigo}`, 'success');
      if (agregarEventoGlobal) {
        agregarEventoGlobal('movimiento', {
          lote: loteParaFinalizar.codigo, desde: 'Diseño', hacia: 'Calidad',
          disenador: disenadorActual.nombre, tiempo: tiempoTranscurrido
        }, 'buzon');
      }
    } catch (error) {
      console.error('Error al finalizar:', error);
      mostrarMensaje(`❌ Error: ${error.message}`, 'error');
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
      setShowModalFinalizar(false);
      setLoteParaFinalizar(null);
    }
  }, [loteParaFinalizar, disenadorActual, estadisticas, apiService, agregarEventoGlobal, agregarNotificacion, mostrarMensaje]);

  // ================ WEB SOCKET ================
  const iniciarWebSocket = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;
    try {
      const ws = new WebSocket(WS_URL);
      wsRef.current = ws;
      ws.onopen = () => {
        console.log('✅ WebSocket conectado');
        setReconnectAttempts(0);
      };
      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'NUEVO_LOTE' || data.type === 'LOTE_ACTUALIZADO' || data.type === 'MOVIMIENTO_LOTE') {
            if (disenadorActual) cargarDatosCompletos(disenadorActual.id);
          }
        } catch (error) {}
      };
      ws.onclose = () => {
        if (reconnectAttempts < MAX_RECONNECT_ATTEMPTS && disenadorActual) {
          setTimeout(() => { setReconnectAttempts(prev => prev + 1); iniciarWebSocket(); }, RECONNECT_INTERVAL);
        }
      };
    } catch (error) {}
  }, [disenadorActual, cargarDatosCompletos, reconnectAttempts]);

  // ================ EXPORTAR REPORTE ================
  const exportarReporte = useCallback(() => {
    let dataToExport = [];
    switch (vistaActiva) {
      case 'buzon-publico': dataToExport = Array.from(lotesPublicos.values()); break;
      case 'buzon-privado': dataToExport = Array.from(lotesPrivados.values()); break;
      case 'mis-lotes': dataToExport = Array.from(misLotes.values()); break;
      case 'historial': dataToExport = Array.from(historial.values()); break;
      default: return;
    }
    if (dataToExport.length === 0) { mostrarMensaje('No hay datos para exportar', 'warning'); return; }
    const wsData = dataToExport.map(lote => ({
      'Código': lote.codigo, 'Producto': lote.producto || '-', 'Cliente': lote.cliente || '-',
      'Cantidad': lote.cantidad || 0, 'Prioridad': lote.prioridad || 'media',
      'Estado': vistaActiva === 'historial' ? 'Completado' : 'En Proceso',
      'Fecha': lote.fechaAsignacion?.split('T')[0] || '-',
      'Tiempo (min)': lote.tiempoReal || lote.tiempoActual || '-'
    }));
    const ws = XLSX.utils.json_to_sheet(wsData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Lotes');
    const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    saveAs(new Blob([excelBuffer]), `reporte_${vistaActiva}_${new Date().toISOString().split('T')[0]}.xlsx`);
    mostrarMensaje(`📥 Reporte exportado: ${dataToExport.length} registros`, 'exito');
  }, [vistaActiva, lotesPublicos, lotesPrivados, misLotes, historial, mostrarMensaje]);

  // ================ FILTROS ================
  const lotesFiltrados = useMemo(() => {
    let lotes = [];
    switch (vistaActiva) {
      case 'buzon-publico': lotes = Array.from(lotesPublicos.values()); break;
      case 'buzon-privado': lotes = Array.from(lotesPrivados.values()); break;
      case 'mis-lotes': lotes = Array.from(misLotes.values()); break;
      case 'historial': lotes = Array.from(historial.values()); break;
      default: return [];
    }
    return lotes.filter(lote => {
      if (busqueda && !lote.codigo?.toLowerCase().includes(busqueda.toLowerCase()) &&
          !lote.producto?.toLowerCase().includes(busqueda.toLowerCase()) &&
          !lote.cliente?.toLowerCase().includes(busqueda.toLowerCase())) return false;
      if (filtroPrioridad !== 'todas' && lote.prioridad !== filtroPrioridad) return false;
      if (filtrosAvanzados.cliente && !lote.cliente?.toLowerCase().includes(filtrosAvanzados.cliente.toLowerCase())) return false;
      if (filtrosAvanzados.producto && !lote.producto?.toLowerCase().includes(filtrosAvanzados.producto.toLowerCase())) return false;
      return true;
    });
  }, [vistaActiva, lotesPublicos, lotesPrivados, misLotes, historial, busqueda, filtroPrioridad, filtrosAvanzados]);

  // ================ EFECTOS ================
  useEffect(() => { cargarDisenadores(); }, [cargarDisenadores]);

  useEffect(() => {
    const usuarioGuardado = localStorage.getItem('disenador');
    if (usuarioGuardado) {
      try {
        const user = JSON.parse(usuarioGuardado);
        if (user && user.codigo) loginDisenador(user.codigo);
      } catch (error) { localStorage.removeItem('disenador'); }
    }
  }, [loginDisenador]);

  useEffect(() => { setModoOscuro(localStorage.getItem('modoOscuroBuzon') === 'true'); }, []);
  useEffect(() => { localStorage.setItem('modoOscuroBuzon', modoOscuro); }, [modoOscuro]);

  useEffect(() => {
    if (disenadorActual) {
      timersRef.current.interval = setInterval(() => cargarDatosCompletos(disenadorActual.id), AUTO_REFRESH_INTERVAL);
      return () => { if (timersRef.current.interval) clearInterval(timersRef.current.interval); };
    }
  }, [disenadorActual, cargarDatosCompletos]);

  useEffect(() => {
    return () => {
      if (abortControllerRef.current) abortControllerRef.current.abort();
      limpiarTimersLotes();
      if (wsRef.current) wsRef.current.close();
    };
  }, [limpiarTimersLotes]);

  const iniciarSesion = () => {
    const codigo = codigoDisenador.trim().toUpperCase();
    if (!codigo) { mostrarMensaje('❌ Ingresa tu código', 'error'); return; }
    loginDisenador(codigo);
  };

  if (loading && !disenadorActual) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>Cargando sistema...</p>
      </div>
    );
  }

  if (error && !disenadorActual) {
    return (
      <div className="error-container">
        <div className="error-icon">⚠️</div>
        <h3>Error de conexión</h3>
        <p>{error}</p>
        <button onClick={() => window.location.reload()}>Reintentar</button>
      </div>
    );
  }

  return (
    <div className={`buzon-diseno-empresarial ${modoOscuro ? 'dark-mode' : ''} ${vistaCompacta ? 'compact-view' : ''}`}>
      
      {/* NOTIFICACIONES FLOTANTES */}
      <div className="notificaciones-llegada">
        {notificacionesLlegada.map(notif => (
          <div key={notif.id} className={`notif-llegada ${notif.tipo} animate-slide-right`}>
            <span className="notif-icon">{notif.tipo === 'publico' ? '📋' : '🔒'}</span>
            <span className="notif-mensaje">{notif.mensaje}</span>
          </div>
        ))}
      </div>
      
      {/* MENSAJE FLOTANTE */}
      {mensaje && (
        <div className={`floating-message ${tipoMensaje} animate-slide-down`}>
          <span className="message-icon">{tipoMensaje === 'exito' ? '✅' : tipoMensaje === 'error' ? '❌' : 'ℹ️'}</span>
          <span className="message-text">{mensaje}</span>
        </div>
      )}
      
      {/* HEADER */}
      <div className="header-empresarial">
        <div className="header-container">
          <div className="logo-empresarial">
            <div className="logo-icon">🎨</div>
            <div className="logo-info">
              <h1>BUZÓN DE DISEÑO</h1>
              <span>Centro de Gestión Creativa | v4.0</span>
            </div>
            {disenadorActual && (
              <div className="status-badge">
                <span className="status-dot"></span>
                <span>{wsRef.current?.readyState === WebSocket.OPEN ? 'TIEMPO REAL' : 'OFFLINE'}</span>
              </div>
            )}
          </div>
          <div className="header-actions">
            <button className="action-btn" onClick={() => setModoOscuro(!modoOscuro)}>{modoOscuro ? '☀️' : '🌙'}</button>
            <button className="action-btn" onClick={() => setVistaCompacta(!vistaCompacta)}>{vistaCompacta ? '🔲' : '📱'}</button>
            <div className="time-info">
              <div className="time-digital">{new Date().toLocaleTimeString()}</div>
              <div className="date-info">{new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
            </div>
          </div>
        </div>
      </div>
      
      {/* LOGIN */}
      {!disenadorActual ? (
        <div className="login-empresarial">
          <div className="login-card">
            <div className="login-icon"><div className="icon-3d">🎨</div></div>
            <h2>Acceso Diseñadores</h2>
            <p>Ingresa tu código personal para acceder al buzón</p>
            <div className="login-form">
              <div className="input-group">
                <span className="input-icon">🔑</span>
                <input type="text" className={loading ? 'loading' : ''} value={codigoDisenador}
                  onChange={(e) => setCodigoDisenador(e.target.value.toUpperCase())}
                  onKeyDown={(e) => e.key === 'Enter' && iniciarSesion()}
                  placeholder="Ej: NHA25036" disabled={loading} autoFocus />
                {codigoDisenador && <button className="clear-btn" onClick={() => setCodigoDisenador('')}>✕</button>}
              </div>
              <button className="login-btn" onClick={iniciarSesion} disabled={loading}>
                {loading ? <div className="spinner"></div> : <>Ingresar <span className="arrow">→</span></>}
              </button>
            </div>
            {disenadoresRegistrados.length > 0 && (
              <div className="codigos-help">
                <span>CÓDIGOS DISPONIBLES</span>
                <div className="codigos-grid">
                  {disenadoresRegistrados.map(d => (
                    <div key={d.id} className="codigo-card" onClick={() => setCodigoDisenador(d.codigo)}>
                      <div className="codigo-avatar" style={{ background: d.color }}>{d.avatar || d.codigo?.substring(0, 2)}</div>
                      <div className="codigo-info"><strong>{d.nombre}</strong><span>{d.codigo}</span></div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* PERFIL */}
          <div className="perfil-empresarial">
            <div className="perfil-container">
              <div className="avatar-section">
                <div className="avatar" style={{ background: disenadorActual.color }}>
                  {disenadorActual.avatar || disenadorActual.codigo?.substring(0, 2)}
                </div>
                <div className="status online"><span className="dot"></span><span>Activo</span></div>
              </div>
              <div className="info-section">
                <h2>{disenadorActual.nombre}</h2>
                <div className="badges">
                  <span className="badge" style={{ background: `${disenadorActual.color}20`, color: disenadorActual.color }}>
                    🎯 {disenadorActual.especialidad || 'Diseñador'}
                  </span>
                  <span className="badge" style={{ background: `${disenadorActual.color}20`, color: disenadorActual.color }}>
                    🔑 {disenadorActual.codigo}
                  </span>
                </div>
              </div>
              <button className="logout-btn" onClick={cerrarSesion}>🚪 Cerrar Sesión</button>
            </div>
            {mostrarEstadisticas && (
              <div className="stats-panel">
                <div className="stat-card"><div className="stat-value">{estadisticas.totalTomados}</div><div className="stat-label">En Proceso</div></div>
                <div className="stat-card"><div className="stat-value">{estadisticas.totalCompletados}</div><div className="stat-label">Completados</div></div>
                <div className="stat-card"><div className="stat-value">{estadisticas.tiempoPromedio}min</div><div className="stat-label">Promedio</div></div>
                <div className="stat-card"><div className="stat-value">{estadisticas.eficiencia}%</div><div className="stat-label">Eficiencia</div></div>
              </div>
            )}
          </div>
          
          {/* TABS */}
          <div className="tabs-empresarial">
            <div className="tabs-container">
              <button className={`tab ${vistaActiva === 'buzon-publico' ? 'active' : ''}`} onClick={() => setVistaActiva('buzon-publico')}>
                🌐 Buzón Público {estadisticas.pendientesPublicos > 0 && <span className="badge">{estadisticas.pendientesPublicos}</span>}
              </button>
              <button className={`tab ${vistaActiva === 'buzon-privado' ? 'active' : ''}`} onClick={() => setVistaActiva('buzon-privado')}>
                🔒 Buzón Privado {estadisticas.pendientesPrivados > 0 && <span className="badge warning">{estadisticas.pendientesPrivados}</span>}
              </button>
              <button className={`tab ${vistaActiva === 'mis-lotes' ? 'active' : ''}`} onClick={() => setVistaActiva('mis-lotes')}>
                ⚡ Mis Lotes {estadisticas.totalTomados > 0 && <span className="badge warning">{estadisticas.totalTomados}</span>}
              </button>
              <button className={`tab ${vistaActiva === 'historial' ? 'active' : ''}`} onClick={() => setVistaActiva('historial')}>
                📜 Historial
              </button>
            </div>
            <div className="actions-container">
              <button className="export-btn" onClick={exportarReporte}>📥 Exportar</button>
              <div className="view-toggle">
                <button className={`view-btn ${vista === 'grid' ? 'active' : ''}`} onClick={() => setVista('grid')}>📱</button>
                <button className={`view-btn ${vista === 'lista' ? 'active' : ''}`} onClick={() => setVista('lista')}>📋</button>
              </div>
              <button className="stats-btn" onClick={() => setMostrarEstadisticas(!mostrarEstadisticas)}>📊</button>
              <button className="filter-btn" onClick={() => setMostrarFiltros(!mostrarFiltros)}>🔍</button>
            </div>
          </div>
          
          {/* FILTROS */}
          {mostrarFiltros && (
            <div className="filtros-empresarial">
              <div className="search-box">
                <span>🔍</span>
                <input type="text" placeholder="Buscar..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
              </div>
              <div className="filters">
                <select value={filtroPrioridad} onChange={(e) => setFiltroPrioridad(e.target.value)}>
                  <option value="todas">Todas</option>
                  <option value="alta">🔴 Alta</option>
                  <option value="media">🟡 Media</option>
                  <option value="baja">🟢 Baja</option>
                </select>
                <input type="text" placeholder="Cliente" value={filtrosAvanzados.cliente} onChange={(e) => setFiltrosAvanzados({...filtrosAvanzados, cliente: e.target.value})} />
                <input type="text" placeholder="Producto" value={filtrosAvanzados.producto} onChange={(e) => setFiltrosAvanzados({...filtrosAvanzados, producto: e.target.value})} />
              </div>
            </div>
          )}
          
          {/* CONTENIDO */}
          <div className="contenido-empresarial">
            {loading ? (
              <div className="loading-container"><div className="loading-spinner"></div><p>Cargando lotes...</p></div>
            ) : lotesFiltrados.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">📭</div>
                <h3>No hay lotes</h3>
                <p>{vistaActiva === 'buzon-publico' ? 'No hay lotes públicos' : vistaActiva === 'buzon-privado' ? 'No tienes lotes privados' : vistaActiva === 'mis-lotes' ? 'No tienes lotes en proceso' : 'No hay historial'}</p>
              </div>
            ) : vista === 'grid' ? (
              <div className="grid-container">
                {lotesFiltrados.map((lote, index) => (
                  <div key={lote.id} className={`lote-card ${lote.prioridad === 'alta' ? 'alta' : ''}`} style={{ animationDelay: `${index * 0.05}s` }}>
                    <div className="card-header">
                      <div className="lote-codigo">{lote.codigo}</div>
                      {lote.prioridad === 'alta' && <div className="priority-badge alta">🔴 Alta</div>}
                      {vistaActiva === 'mis-lotes' && <div className="status-badge proceso">⚡ En proceso</div>}
                      {vistaActiva === 'historial' && <div className="status-badge completado">✅ Completado</div>}
                    </div>
                    <div className="card-body">
                      <h4>{lote.producto || 'Producto'}</h4>
                      <div className="details">
                        <div>👤 Cliente: {lote.cliente || '-'}</div>
                        <div>📅 Fecha: {lote.fechaInicio?.split('T')[0] || '-'}</div>
                        <div>📦 Cantidad: {lote.cantidad || 0} uds</div>
                        {vistaActiva === 'mis-lotes' && lote.fechaAsignacion && (
                          <div>⏱️ {Math.floor((Date.now() - new Date(lote.fechaAsignacion).getTime()) / 60000)} min</div>
                        )}
                        {vistaActiva === 'historial' && lote.tiempoReal && <div>⏱️ {lote.tiempoReal} min</div>}
                      </div>
                    </div>
                    <div className="card-footer">
                      {(vistaActiva === 'buzon-publico' || vistaActiva === 'buzon-privado') && (
                        <button className="btn-tomar" onClick={() => tomarLote(lote, vistaActiva === 'buzon-publico' ? 'publico' : 'privado', vistaActiva === 'buzon-publico' ? 'publico' : 'privado')} disabled={loading}>
                          📌 Tomar Lote →
                        </button>
                      )}
                      {vistaActiva === 'mis-lotes' && (
                        <button className="btn-finalizar" onClick={() => finalizarLote(lote)} disabled={loading}>
                          ✅ Finalizar →
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="table-container">
                <table className="data-table">
                  <thead><tr><th>Código</th><th>Producto</th><th>Cliente</th><th>Cantidad</th><th>Prioridad</th><th>Estado</th><th>Tiempo</th><th>Acciones</th></tr></thead>
                  <tbody>
                    {lotesFiltrados.map(lote => (
                      <tr key={lote.id}>
                        <td className="code">{lote.codigo}</td>
                        <td>{lote.producto || '-'}</td>
                        <td>{lote.cliente || '-'}</td>
                        <td>{lote.cantidad || 0}</td>
                        <td>{lote.prioridad === 'alta' ? '🔴' : lote.prioridad === 'media' ? '🟡' : '🟢'}</td>
                        <td>{vistaActiva === 'mis-lotes' ? '⚡ En proceso' : vistaActiva === 'historial' ? '✅ Completado' : '📋 Pendiente'}</td>
                        <td>{vistaActiva === 'mis-lotes' && lote.fechaAsignacion ? `${Math.floor((Date.now() - new Date(lote.fechaAsignacion).getTime()) / 60000)} min` : vistaActiva === 'historial' ? `${lote.tiempoReal || 0} min` : '-'}</td>
                        <td>
                          {(vistaActiva === 'buzon-publico' || vistaActiva === 'buzon-privado') && (
                            <button className="action-btn tomar" onClick={() => tomarLote(lote, vistaActiva === 'buzon-publico' ? 'publico' : 'privado', vistaActiva === 'buzon-publico' ? 'publico' : 'privado')}>📌</button>
                          )}
                          {vistaActiva === 'mis-lotes' && (
                            <button className="action-btn finalizar" onClick={() => finalizarLote(lote)}>✅</button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
      
      {/* MODAL VALIDAR */}
      {showModalValidar && loteParaTomar && (
        <div className="modal-overlay" onClick={() => setShowModalValidar(false)}>
          <div className="modal-container" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowModalValidar(false)}>✕</button>
            <div className="modal-icon">🔐</div>
            <h2>Validar Identidad</h2>
            <p>Ingresa tu código para tomar el lote</p>
            <div className="modal-lote"><span>Lote:</span><strong>{loteParaTomar.codigo}</strong></div>
            <div className="input-validacion">
              <span className="input-icon">🔑</span>
              <input type="text" className="validacion-input" value={codigoValidacion} onChange={(e) => setCodigoValidacion(e.target.value.toUpperCase())} onKeyDown={(e) => e.key === 'Enter' && validarYTomalLote()} placeholder="Tu código" autoFocus />
            </div>
            <div className="modal-help">💡 Tu código: <strong>{disenadorActual?.codigo}</strong></div>
            <div className="modal-actions">
              <button className="btn-cancelar" onClick={() => setShowModalValidar(false)}>Cancelar</button>
              <button className="btn-confirmar" onClick={validarYTomalLote}>Validar y Tomar</button>
            </div>
          </div>
        </div>
      )}
      
      {/* MODAL FINALIZAR */}
      {showModalFinalizar && loteParaFinalizar && (
        <div className="modal-overlay" onClick={() => setShowModalFinalizar(false)}>
          <div className="modal-container" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowModalFinalizar(false)}>✕</button>
            <div className="modal-icon">✅</div>
            <h2>Finalizar Lote</h2>
            <p>¿Completaste el diseño?</p>
            <div className="modal-lote"><span>Lote:</span><strong>{loteParaFinalizar.codigo}</strong></div>
            <div className="modal-tiempo"><span>Tiempo:</span><strong>{Math.floor((Date.now() - new Date(loteParaFinalizar.fechaAsignacion).getTime()) / 60000)} min</strong></div>
            <div className="modal-destino"><span>Destino:</span><strong>✅ Calidad</strong></div>
            <div className="modal-actions">
              <button className="btn-cancelar" onClick={() => setShowModalFinalizar(false)}>Cancelar</button>
              <button className="btn-confirmar success" onClick={confirmarFinalizarLote}>Finalizar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BuzonGeneral;