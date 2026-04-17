import React, { useState, useEffect, useRef, useCallback, useMemo, useReducer } from "react";
import "./MaquinasSublimado.css";

// ============================================
// CONSTANTES Y CONFIGURACIÓN
// ============================================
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

// 12 Máquinas de Sublimado (fallback)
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
    eficienciaPromedio: 0
  },
  loading: false,
  ultimaActualizacion: new Date()
};

function reducer(state, action) {
  switch (action.type) {
    case 'SET_LOADING':
      return { ...state, loading: action.payload };
    case 'SET_MAQUINAS':
      return { ...state, maquinas: action.payload };
    case 'SET_LOTES_PENDIENTES':
      return { ...state, lotesPendientes: action.payload };
    case 'SET_LOTES_EN_PRODUCCION':
      return { ...state, lotesEnProduccion: action.payload };
    case 'SET_OPERADORES':
      return { ...state, operadores: action.payload };
    case 'SET_SUPERVISORES':
      return { ...state, supervisores: action.payload };
    case 'SET_HISTORIAL':
      return { ...state, historialProduccion: action.payload };
    case 'SET_ESTADISTICAS':
      return { ...state, estadisticas: action.payload };
    case 'REMOVE_LOTE_PENDIENTE':
      return { ...state, lotesPendientes: state.lotesPendientes.filter(l => l.id !== action.payload) };
    case 'ADD_LOTE_PRODUCCION':
      return { ...state, lotesEnProduccion: [...state.lotesEnProduccion, action.payload] };
    case 'REMOVE_LOTE_PRODUCCION':
      return { ...state, lotesEnProduccion: state.lotesEnProduccion.filter(l => l.id !== action.payload) };
    case 'UPDATE_LOTE_PRODUCCION': {
      const index = state.lotesEnProduccion.findIndex(l => l.id === action.payload.id);
      if (index === -1) return state;
      const nuevos = [...state.lotesEnProduccion];
      nuevos[index] = { ...nuevos[index], ...action.payload.data };
      return { ...state, lotesEnProduccion: nuevos };
    }
    case 'UPDATE_MAQUINA_ESTADO': {
      const nuevasMaquinas = state.maquinas.map(m =>
        m.id === action.payload.id ? { ...m, ...action.payload } : m
      );
      return { ...state, maquinas: nuevasMaquinas };
    }
    case 'ADD_TO_HISTORIAL':
      return { ...state, historialProduccion: [action.payload, ...state.historialProduccion] };
    case 'SET_ULTIMA_ACTUALIZACION':
      return { ...state, ultimaActualizacion: action.payload };
    default:
      return state;
  }
}

// ============================================
// COMPONENTE PRINCIPAL
// ============================================
const MaquinasSublimado = () => {
  const [state, dispatch] = useReducer(reducer, initialState);
  const { maquinas, lotesPendientes, lotesEnProduccion, operadores, supervisores, estadisticas, loading, ultimaActualizacion } = state;

  // Autenticación
  const [auth, setAuth] = useState(() => {
    const saved = localStorage.getItem('sublimadoAuth');
    return saved ? JSON.parse(saved) : { usuario: null, tipo: null, modo: 'login' };
  });
  const [codigoEscaneado, setCodigoEscaneado] = useState('');
  const [escaneando, setEscaneando] = useState(false);
  const [mensajeError, setMensajeError] = useState('');
  const [mensajeExito, setMensajeExito] = useState('');

  // Estados para el flujo de escaneo
  const [carnetSupervisor, setCarnetSupervisor] = useState('');
  const [loteEnValidacion, setLoteEnValidacion] = useState(null);
  const [accionValidacion, setAccionValidacion] = useState('');

  // UI
  const [modoOscuro, setModoOscuro] = useState(false);
  const [vistaCompacta, setVistaCompacta] = useState(false);
  const [filtroEstado, setFiltroEstado] = useState('todas');
  const [busqueda, setBusqueda] = useState('');
  const [tiempoReal, setTiempoReal] = useState(new Date());
  const [notificaciones, setNotificaciones] = useState([]);
  const [conectado, setConectado] = useState(false);
  const [vistaLotes, setVistaLotes] = useState('pendientes');

  // Modales
  const [modal, setModal] = useState({
    asignar: { abierto: false, lote: null, supervisor: null },
    validarSupervisor: { abierto: false, lote: null, accion: '' },
    historial: { abierto: false, maquina: null, datos: [] }
  });
  const [maquinaSeleccionada, setMaquinaSeleccionada] = useState(null);
  const [operadorSeleccionado, setOperadorSeleccionado] = useState('');
  const [observaciones, setObservaciones] = useState('');

  // Refs
  const scannerRef = useRef(null);
  const timerRef = useRef(null);
  const mainRef = useRef(null);
  const wsRef = useRef(null);
  const produccionTimerRef = useRef(null);

  // ============================================
  // FUNCIONES UTILITARIAS
  // ============================================
  const mostrarNotificacion = useCallback((mensaje, tipo = 'info') => {
    const id = Date.now() + Math.random();
    setNotificaciones(prev => [...prev, { id, mensaje, tipo }]);
    setTimeout(() => {
      setNotificaciones(prev => prev.filter(n => n.id !== id));
    }, 5000);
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
    return new Date(fecha).toLocaleString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  }, []);

  // ============================================
  // API CALLS
  // ============================================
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

  // Cargar todas las máquinas
  const cargarMaquinas = useCallback(async () => {
    try {
      const data = await fetchAPI(`${API_URL}/sublimado/maquinas`);
      if (data && data.length > 0) {
        dispatch({ type: 'SET_MAQUINAS', payload: data });
      } else {
        dispatch({ type: 'SET_MAQUINAS', payload: MAQUINAS_PREDETERMINADAS });
      }
    } catch (error) {
      console.error('Error cargando máquinas:', error);
      dispatch({ type: 'SET_MAQUINAS', payload: MAQUINAS_PREDETERMINADAS });
    }
  }, [fetchAPI]);

  // Cargar todos los lotes de Sublimado (pendientes + en producción)
  const cargarTodosLosLotes = useCallback(async () => {
    try {
      // Intentar con el endpoint unificado primero
      let data = null;
      try {
        data = await fetchAPI(`${API_URL}/sublimado/lotes`);
      } catch (e) {
        console.log('Endpoint /sublimado/lotes no disponible, usando separados');
      }
      
      if (data && data.success) {
        // Usar endpoint unificado
        dispatch({ type: 'SET_LOTES_PENDIENTES', payload: data.pendientes || [] });
        
        const produccionFormateada = (data.enProduccion || []).map(lote => ({
          id: lote.id,
          loteId: lote.loteId,
          loteCodigo: lote.loteCodigo,
          codigo: lote.loteCodigo,
          maquinaId: lote.maquinaId,
          maquinaNombre: lote.maquinaNombre,
          cantidadTotal: lote.cantidadTotal || 0,
          cantidadProcesada: lote.cantidadProcesada || 0,
          fechaInicio: lote.fechaInicio,
          estado: lote.estado,
          supervisorId: lote.supervisorId,
          supervisorNombre: lote.supervisorNombre,
          operadorId: lote.operadorId,
          operadorNombre: lote.operadorNombre,
          tiempoTranscurrido: lote.tiempoTranscurrido || 0,
          progreso: lote.progreso || 0,
          tiempoFormateado: formatTiempo(lote.tiempoTranscurrido || 0)
        }));
        dispatch({ type: 'SET_LOTES_EN_PRODUCCION', payload: produccionFormateada });
      } else {
        // Fallback: usar endpoints separados
        const pendientes = await fetchAPI(`${API_URL}/sublimado/lotes-pendientes`);
        const produccion = await fetchAPI(`${API_URL}/sublimado/produccion-activa`);
        
        dispatch({ type: 'SET_LOTES_PENDIENTES', payload: pendientes || [] });
        
        const produccionFormateada = (produccion || []).map(lote => ({
          id: lote.id,
          loteId: lote.lote_id || lote.loteId,
          loteCodigo: lote.lote_codigo || lote.loteCodigo,
          codigo: lote.lote_codigo || lote.loteCodigo,
          maquinaId: lote.maquina_id || lote.maquinaId,
          maquinaNombre: lote.maquina_nombre || lote.maquinaNombre,
          cantidadTotal: lote.cantidad_total || lote.cantidadTotal || 0,
          cantidadProcesada: lote.cantidad_procesada || lote.cantidadProcesada || 0,
          fechaInicio: lote.fecha_inicio || lote.fechaInicio,
          estado: lote.estado,
          supervisorId: lote.supervisor_id || lote.supervisorId,
          supervisorNombre: lote.supervisor_nombre || lote.supervisorNombre,
          operadorId: lote.operador_id || lote.operadorId,
          operadorNombre: lote.operador_nombre || lote.operadorNombre,
          tiempoTranscurrido: lote.tiempoTranscurrido || 0,
          progreso: lote.progreso || 0,
          tiempoFormateado: formatTiempo(lote.tiempoTranscurrido || 0)
        }));
        dispatch({ type: 'SET_LOTES_EN_PRODUCCION', payload: produccionFormateada });
      }
    } catch (error) {
      console.error('Error cargando lotes:', error);
      dispatch({ type: 'SET_LOTES_PENDIENTES', payload: [] });
      dispatch({ type: 'SET_LOTES_EN_PRODUCCION', payload: [] });
    }
  }, [fetchAPI, formatTiempo]);

  const cargarOperadores = useCallback(async () => {
    try {
      const data = await fetchAPI(`${API_URL}/sublimado/operadores`);
      dispatch({ type: 'SET_OPERADORES', payload: data || [] });
    } catch (error) {
      console.error('Error cargando operadores:', error);
      dispatch({ type: 'SET_OPERADORES', payload: [
        { id: 1, nombre: 'Juan Pérez', codigo: 'OP001' },
        { id: 2, nombre: 'María López', codigo: 'OP002' },
        { id: 3, nombre: 'Carlos Ruiz', codigo: 'OP003' }
      ]});
    }
  }, [fetchAPI]);

  const cargarSupervisores = useCallback(async () => {
    try {
      const data = await fetchAPI(`${API_URL}/sublimado/supervisores`);
      dispatch({ type: 'SET_SUPERVISORES', payload: data || [] });
    } catch (error) {
      console.error('Error cargando supervisores:', error);
      dispatch({ type: 'SET_SUPERVISORES', payload: [
        { id: 1, nombre: 'Ana García', codigo: 'SUP001' },
        { id: 2, nombre: 'Luis Martínez', codigo: 'SUP002' },
        { id: 3, nombre: 'Elena Sánchez', codigo: 'SUP003' }
      ]});
    }
  }, [fetchAPI]);

  const cargarEstadisticas = useCallback(async () => {
    try {
      const data = await fetchAPI(`${API_URL}/sublimado/estadisticas`);
      dispatch({ type: 'SET_ESTADISTICAS', payload: data || initialState.estadisticas });
    } catch (error) {
      console.error('Error cargando estadísticas:', error);
    }
  }, [fetchAPI]);

  const cargarHistorialMaquina = useCallback(async (maquinaId) => {
    try {
      const data = await fetchAPI(`${API_URL}/sublimado/produccion-maquina/${maquinaId}`);
      return data || [];
    } catch (error) {
      console.error('Error cargando historial:', error);
      return [];
    }
  }, [fetchAPI]);

  const validarCarnetSupervisor = useCallback(async (carnet) => {
    try {
      const response = await fetch(`${API_URL}/sublimado/supervisor/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo: carnet.toUpperCase() })
      });
      const data = await response.json();
      return data.success ? data.supervisor : null;
    } catch (error) {
      console.error('Error validando carnet:', error);
      const supervisoresPrueba = [
        { id: 1, nombre: 'Ana García', codigo: 'SUP001' },
        { id: 2, nombre: 'Luis Martínez', codigo: 'SUP002' },
        { id: 3, nombre: 'Elena Sánchez', codigo: 'SUP003' }
      ];
      return supervisoresPrueba.find(s => s.codigo === carnet.toUpperCase()) || null;
    }
  }, []);

  const refreshAllData = useCallback(async () => {
    dispatch({ type: 'SET_LOADING', payload: true });
    try {
      await Promise.allSettled([
        cargarMaquinas(),
        cargarTodosLosLotes(),
        cargarOperadores(),
        cargarSupervisores(),
        cargarEstadisticas()
      ]);
      dispatch({ type: 'SET_ULTIMA_ACTUALIZACION', payload: new Date() });
    } catch (error) {
      console.error('Error actualizando datos:', error);
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, [cargarMaquinas, cargarTodosLosLotes, cargarOperadores, cargarSupervisores, cargarEstadisticas]);

  // ============================================
  // TEMPORIZADOR EN TIEMPO REAL PARA PRODUCCIÓN
  // ============================================
  useEffect(() => {
    if (produccionTimerRef.current) {
      clearInterval(produccionTimerRef.current);
      produccionTimerRef.current = null;
    }

    if (lotesEnProduccion.length > 0) {
      produccionTimerRef.current = setInterval(() => {
        const ahora = new Date();
        const lotesActualizados = lotesEnProduccion.map(lote => {
          const inicio = new Date(lote.fechaInicio);
          const segundosTranscurridos = Math.max(0, Math.floor((ahora - inicio) / 1000));
          
          const maquina = maquinas.find(m => m.id === lote.maquinaId);
          const velocidad = maquina?.velocidad || 100;
          const horasTranscurridas = segundosTranscurridos / 3600;
          const cantidadProcesadaCalculada = Math.min(
            lote.cantidadTotal,
            Math.floor(horasTranscurridas * velocidad)
          );
          
          const progresoCalculado = lote.cantidadTotal > 0 
            ? (cantidadProcesadaCalculada / lote.cantidadTotal) * 100 
            : 0;
          
          return {
            ...lote,
            cantidadProcesada: cantidadProcesadaCalculada,
            progreso: Math.min(100, Math.max(0, progresoCalculado)),
            tiempoTranscurrido: segundosTranscurridos,
            tiempoFormateado: formatTiempo(segundosTranscurridos)
          };
        });
        
        lotesActualizados.forEach(lote => {
          dispatch({ type: 'UPDATE_LOTE_PRODUCCION', payload: { id: lote.id, data: lote } });
        });
      }, 1000);
    }
    
    return () => {
      if (produccionTimerRef.current) {
        clearInterval(produccionTimerRef.current);
        produccionTimerRef.current = null;
      }
    };
  }, [lotesEnProduccion, maquinas, formatTiempo]);

  // ============================================
  // WEBSOCKET
  // ============================================
  useEffect(() => {
    if (auth.modo === 'login') return;

    let reconnectTimer = null;
    let reconnectAttempts = 0;

    const connectWS = () => {
      try {
        if (wsRef.current?.readyState === WebSocket.OPEN) return;

        const ws = new WebSocket(WS_URL);
        wsRef.current = ws;

        ws.onopen = () => {
          console.log('✅ WebSocket conectado a Sublimado');
          setConectado(true);
          reconnectAttempts = 0;
        };

        ws.onclose = () => {
          console.log('❌ WebSocket desconectado');
          setConectado(false);
          
          if (reconnectAttempts < 10) {
            reconnectTimer = setTimeout(() => {
              reconnectAttempts++;
              connectWS();
            }, 5000);
          }
        };

        ws.onerror = (error) => {
          console.error('WebSocket error:', error);
          setConectado(false);
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            console.log('📨 Evento WebSocket:', data.type);
            
            if (data.type === 'LOTE_ASIGNADO_SUBLIMADO' || 
                data.type === 'PRODUCCION_FINALIZADA' ||
                data.type === 'NUEVO_LOTE_SUBLIMADO') {
              refreshAllData();
              mostrarNotificacion(`📦 ${data.data?.mensaje || 'Actualización en Sublimado'}`, 'info');
            }
          } catch (error) {
            console.error('Error procesando mensaje:', error);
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
  }, [auth.modo, refreshAllData, mostrarNotificacion]);

  // ============================================
  // TEMPORIZADORES
  // ============================================
  useEffect(() => {
    const reloj = setInterval(() => setTiempoReal(new Date()), 1000);
    return () => clearInterval(reloj);
  }, []);

  useEffect(() => {
    if (auth.modo !== 'login') {
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = setInterval(() => {
        cargarTodosLosLotes();
        cargarEstadisticas();
      }, 5000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [auth.modo, cargarTodosLosLotes, cargarEstadisticas]);

  // ============================================
  // LOGIN
  // ============================================
  const handleLogin = useCallback(async (tipo) => {
    if (!codigoEscaneado.trim()) {
      setMensajeError('Ingrese un código');
      return;
    }

    setEscaneando(true);
    setMensajeError('');
    setMensajeExito('');

    try {
      const endpoint = tipo === 'supervisor'
        ? `${API_URL}/sublimado/supervisor/login`
        : `${API_URL}/sublimado/operador/login`;

      let data;
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ codigo: codigoEscaneado.toUpperCase() })
        });
        data = await response.json();
      } catch (error) {
        const codigosValidos = tipo === 'supervisor' 
          ? ['SUP001', 'SUP002', 'SUP003']
          : ['OP001', 'OP002', 'OP003'];
        
        if (codigosValidos.includes(codigoEscaneado.toUpperCase())) {
          data = { 
            success: true, 
            [tipo === 'supervisor' ? 'supervisor' : 'operador']: {
              id: 1,
              nombre: tipo === 'supervisor' ? 'Supervisor Demo' : 'Operador Demo',
              codigo: codigoEscaneado.toUpperCase(),
              color: '#3b82f6',
              avatar: tipo === 'supervisor' ? '👔' : '🔧'
            }
          };
        } else {
          data = { success: false, message: 'Código inválido' };
        }
      }

      if (data.success) {
        const authData = {
          usuario: data.supervisor || data.operador,
          tipo: tipo,
          modo: tipo
        };
        setAuth(authData);
        localStorage.setItem('sublimadoAuth', JSON.stringify(authData));
        mostrarNotificacion(`✅ Bienvenido ${authData.usuario.nombre}`, 'success');
        await refreshAllData();
        setCodigoEscaneado('');
      } else {
        setMensajeError(data.message || 'Código inválido');
      }
    } catch (error) {
      console.error('Error en login:', error);
      setMensajeError('Error de conexión con el servidor');
    } finally {
      setEscaneando(false);
      setTimeout(() => scannerRef.current?.focus(), 100);
    }
  }, [codigoEscaneado, mostrarNotificacion, refreshAllData]);

  // ============================================
  // ESCANEAR LOTE
  // ============================================
  const escanearLote = useCallback(async (codigo) => {
    if (!codigo || loading) return;

    console.log('🔍 Escaneando lote:', codigo);
    dispatch({ type: 'SET_LOADING', payload: true });

    try {
      const enProduccion = lotesEnProduccion.find(l => 
        l.loteCodigo === codigo || 
        l.lote_codigo === codigo || 
        l.codigo === codigo
      );
      
      const pendiente = lotesPendientes.find(l => 
        l.codigo === codigo || 
        l.loteCodigo === codigo
      );
      
      console.log('📦 Lote en producción:', enProduccion);
      console.log('📦 Lote pendiente:', pendiente);
      
      if (enProduccion) {
        setLoteEnValidacion(enProduccion);
        setAccionValidacion('finalizar');
        setModal(prev => ({ 
          ...prev, 
          validarSupervisor: { 
            abierto: true, 
            lote: enProduccion, 
            accion: 'finalizar' 
          } 
        }));
        setCarnetSupervisor('');
        mostrarNotificacion(`🔐 Escanee su carnet de supervisor para FINALIZAR el lote ${codigo}`, 'info');
        
      } else if (pendiente) {
        setLoteEnValidacion(pendiente);
        setAccionValidacion('asignar');
        setModal(prev => ({ 
          ...prev, 
          validarSupervisor: { 
            abierto: true, 
            lote: pendiente, 
            accion: 'asignar' 
          } 
        }));
        setCarnetSupervisor('');
        mostrarNotificacion(`🔐 Escanee su carnet de supervisor para ASIGNAR el lote ${codigo}`, 'info');
        
      } else {
        mostrarNotificacion(`❌ Lote ${codigo} no está pendiente ni en producción`, 'error');
      }

      setCodigoEscaneado('');
      
    } catch (error) {
      console.error('Error al escanear lote:', error);
      mostrarNotificacion(`❌ Error al procesar lote ${codigo}`, 'error');
      setCodigoEscaneado('');
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
      setTimeout(() => scannerRef.current?.focus(), 100);
    }
  }, [loading, mostrarNotificacion, lotesEnProduccion, lotesPendientes]);

  // ============================================
  // VALIDAR SUPERVISOR Y CONTINUAR
  // ============================================
  const validarSupervisorYContinuar = useCallback(async () => {
    const { lote, accion } = modal.validarSupervisor;
    
    console.log('🔐 Validando supervisor:', { lote, accion, carnet: carnetSupervisor });
    
    if (!lote) {
      mostrarNotificacion('❌ No hay lote seleccionado', 'error');
      setModal(prev => ({ ...prev, validarSupervisor: { abierto: false, lote: null, accion: '' } }));
      return;
    }
    
    if (!carnetSupervisor.trim()) {
      mostrarNotificacion('❌ Ingrese un código de supervisor', 'error');
      return;
    }

    dispatch({ type: 'SET_LOADING', payload: true });

    try {
      const supervisor = await validarCarnetSupervisor(carnetSupervisor);
      console.log('👔 Supervisor validado:', supervisor);
      
      if (!supervisor) {
        mostrarNotificacion('❌ Código de supervisor inválido', 'error');
        setModal(prev => ({ ...prev, validarSupervisor: { abierto: false, lote: null, accion: '' } }));
        setCarnetSupervisor('');
        return;
      }

      mostrarNotificacion(`✅ Supervisor ${supervisor.nombre} validado`, 'success');

      if (accion === 'asignar') {
        setModal(prev => ({ 
          ...prev, 
          validarSupervisor: { abierto: false, lote: null, accion: '' },
          asignar: { abierto: true, lote, supervisor }
        }));
      } else if (accion === 'finalizar') {
        setModal(prev => ({ ...prev, validarSupervisor: { abierto: false, lote: null, accion: '' } }));
        await ejecutarFinalizacion(lote, supervisor);
      }
    } catch (error) {
      console.error('Error validando supervisor:', error);
      mostrarNotificacion('❌ Error al validar supervisor', 'error');
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
      setCarnetSupervisor('');
    }
  }, [modal.validarSupervisor, carnetSupervisor, validarCarnetSupervisor, mostrarNotificacion]);

  // ============================================
  // ASIGNAR LOTE A MÁQUINA
  // ============================================
  const asignarLote = useCallback(async () => {
    const lote = modal.asignar.lote;
    const supervisor = modal.asignar.supervisor;
    
    if (!lote || !maquinaSeleccionada) {
      mostrarNotificacion('❌ Seleccione una máquina', 'error');
      return;
    }

    dispatch({ type: 'SET_LOADING', payload: true });

    try {
      const payload = {
        loteId: lote.id,
        loteCodigo: lote.codigo,
        maquinaId: maquinaSeleccionada.id,
        maquinaNombre: maquinaSeleccionada.nombre,
        supervisorId: supervisor?.id || null,
        supervisorNombre: supervisor?.nombre || 'Sistema',
        operadorId: operadorSeleccionado ? parseInt(operadorSeleccionado) : null,
        observaciones
      };

      let success = false;
      try {
        const response = await fetch(`${API_URL}/sublimado/asignar-lote`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await response.json();
        success = data.success || response.ok;
      } catch (error) {
        console.warn('Backend no disponible, modo demo');
        success = true;
      }

      if (success) {
        mostrarNotificacion(`✅ Lote ${lote.codigo} asignado a ${maquinaSeleccionada.nombre}`, 'success');
        
        dispatch({ type: 'REMOVE_LOTE_PENDIENTE', payload: lote.id });
        
        dispatch({ type: 'UPDATE_MAQUINA_ESTADO', payload: { 
          id: maquinaSeleccionada.id, 
          estado: 'ocupada', 
          lote_actual: lote.codigo,
          operador_asignado: operadorSeleccionado ? parseInt(operadorSeleccionado) : null,
          supervisor_asignado: supervisor?.nombre,
          fecha_asignacion: new Date().toISOString(),
          tiempo_produccion: 0
        }});
        
        const nuevoProduccion = {
          id: Date.now(),
          loteId: lote.id,
          loteCodigo: lote.codigo,
          maquinaId: maquinaSeleccionada.id,
          maquinaNombre: maquinaSeleccionada.nombre,
          cantidadTotal: lote.cantidad || 0,
          cantidadProcesada: 0,
          progreso: 0,
          tiempoTranscurrido: 0,
          tiempoFormateado: '00:00:00',
          fechaInicio: new Date().toISOString(),
          supervisorNombre: supervisor?.nombre,
          supervisorId: supervisor?.id,
          operadorNombre: operadores.find(o => o.id === parseInt(operadorSeleccionado))?.nombre || null,
          operadorId: operadorSeleccionado || null,
          observaciones
        };
        dispatch({ type: 'ADD_LOTE_PRODUCCION', payload: nuevoProduccion });
        
        setModal(prev => ({ ...prev, asignar: { abierto: false, lote: null, supervisor: null } }));
        setMaquinaSeleccionada(null);
        setOperadorSeleccionado('');
        setObservaciones('');
        
        setTimeout(() => refreshAllData(), 500);
      } else {
        mostrarNotificacion(`❌ Error al asignar lote`, 'error');
      }
    } catch (error) {
      console.error('Error asignando lote:', error);
      mostrarNotificacion('❌ Error de conexión', 'error');
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, [modal.asignar.lote, modal.asignar.supervisor, maquinaSeleccionada, operadorSeleccionado, observaciones, mostrarNotificacion, refreshAllData, operadores]);

  // ============================================
  // FINALIZAR LOTE (ENVIAR A CALIDAD)
  // ============================================
  const ejecutarFinalizacion = useCallback(async (lote, supervisor) => {
    if (!lote) {
      mostrarNotificacion('❌ No hay lote para finalizar', 'error');
      return;
    }

    console.log('🏁 Finalizando lote:', lote);

    dispatch({ type: 'SET_LOADING', payload: true });

    try {
      const loteId = lote.id || lote.loteId;
      const loteCodigo = lote.loteCodigo || lote.codigo;
      const cantidadProcesada = lote.cantidadProcesada || 0;
      const cantidadTotal = lote.cantidadTotal || 0;
      const tiempoTranscurrido = lote.tiempoTranscurrido || 0;
      
      const eficienciaCalculada = cantidadTotal > 0 
        ? Math.min(100, Math.max(70, Math.floor((cantidadProcesada / cantidadTotal) * 100)))
        : 85;
      
      let success = false;
      try {
        const response = await fetch(`${API_URL}/sublimado/finalizar-produccion/${lote.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            cantidadFinal: cantidadProcesada,
            eficiencia: eficienciaCalculada,
            areaDestino: 'Calidad',
            tiempoTotal: tiempoTranscurrido,
            supervisorId: supervisor?.id,
            supervisorNombre: supervisor?.nombre
          })
        });
        const data = await response.json();
        success = data.success || response.ok;
      } catch (error) {
        console.warn('Backend no disponible, modo demo');
        success = true;
      }

      if (success) {
        const tiempoFormateado = formatTiempo(tiempoTranscurrido);
        mostrarNotificacion(`✅ Lote ${loteCodigo} FINALIZADO y enviado a CALIDAD`, 'success');
        mostrarNotificacion(`📊 Tiempo: ${tiempoFormateado} | Eficiencia: ${eficienciaCalculada}%`, 'info');
        
        dispatch({ type: 'REMOVE_LOTE_PRODUCCION', payload: lote.id });
        
        if (lote.maquinaId) {
          dispatch({ type: 'UPDATE_MAQUINA_ESTADO', payload: { 
            id: lote.maquinaId, 
            estado: 'disponible', 
            lote_actual: null,
            operador_asignado: null,
            supervisor_asignado: null,
            fecha_asignacion: null,
            tiempo_produccion: tiempoTranscurrido
          }});
        }
        
        const registroHistorial = {
          id: Date.now(),
          loteCodigo: loteCodigo,
          loteId: lote.loteId || lote.id,
          maquinaId: lote.maquinaId,
          maquinaNombre: lote.maquinaNombre,
          cantidadTotal: cantidadTotal,
          cantidadProcesada: cantidadProcesada,
          fechaInicio: lote.fechaInicio,
          fechaFin: new Date().toISOString(),
          tiempoTotal: tiempoTranscurrido,
          eficiencia: eficienciaCalculada,
          supervisorNombre: supervisor?.nombre || lote.supervisorNombre,
          operadorNombre: lote.operadorNombre,
          destino: 'Calidad'
        };
        dispatch({ type: 'ADD_TO_HISTORIAL', payload: registroHistorial });
        
        setTimeout(() => refreshAllData(), 500);
      } else {
        mostrarNotificacion(`❌ Error al finalizar lote`, 'error');
      }
    } catch (error) {
      console.error('Error finalizando lote:', error);
      mostrarNotificacion('❌ Error de conexión', 'error');
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, [mostrarNotificacion, refreshAllData, formatTiempo]);

  // ============================================
  // VER HISTORIAL DE MÁQUINA
  // ============================================
  const verHistorialMaquina = useCallback(async (maquina) => {
    dispatch({ type: 'SET_LOADING', payload: true });
    try {
      const historial = await cargarHistorialMaquina(maquina.id);
      setModal(prev => ({ ...prev, historial: { abierto: true, maquina, datos: historial } }));
    } catch (error) {
      console.error('Error al cargar historial:', error);
      mostrarNotificacion('❌ Error al cargar historial', 'error');
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, [cargarHistorialMaquina, mostrarNotificacion]);

  // ============================================
  // RENOVAR SESIÓN
  // ============================================
  useEffect(() => {
    if (auth.modo !== 'login') {
      refreshAllData();
    }
  }, [auth.modo, refreshAllData]);

  // ============================================
  // FILTROS
  // ============================================
  const maquinasFiltradas = useMemo(() => {
    let filtradas = [...maquinas];
    if (filtroEstado !== 'todas') {
      filtradas = filtradas.filter(m => m.estado === filtroEstado);
    }
    if (busqueda) {
      filtradas = filtradas.filter(m =>
        m.nombre?.toLowerCase().includes(busqueda.toLowerCase()) ||
        m.codigo?.toLowerCase().includes(busqueda.toLowerCase())
      );
    }
    return filtradas;
  }, [maquinas, filtroEstado, busqueda]);

  const maquinasDisponibles = maquinas.filter(m => m.estado === MAQUINA_ESTADOS.DISPONIBLE);
  const maquinasOcupadas = maquinas.filter(m => m.estado === MAQUINA_ESTADOS.OCUPADA);

  const totalProducidoHoy = state.historialProduccion
    .filter(h => h.fechaFin && new Date(h.fechaFin).toDateString() === new Date().toDateString())
    .reduce((sum, h) => sum + (h.cantidadProcesada || 0), 0);
  
  const lotesCompletadosHoy = state.historialProduccion
    .filter(h => h.fechaFin && new Date(h.fechaFin).toDateString() === new Date().toDateString()).length;
  
  const eficienciaPromedioReal = state.historialProduccion.length > 0
    ? Math.round(state.historialProduccion.reduce((sum, h) => sum + (h.eficiencia || 0), 0) / state.historialProduccion.length)
    : estadisticas.eficienciaPromedio || 0;

  // ============================================
  // SCROLL TOP
  // ============================================
  const scrollToTop = () => {
    mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // ============================================
  // RENDER LOGIN
  // ============================================
  if (auth.modo === 'login') {
    return (
      <div className={`sublimado-login ${modoOscuro ? 'dark-mode' : ''}`}>
        <div className="login-card-premium">
          <div className="login-header">
            <div className="login-icon">🖨️</div>
            <h1>Sistema de Sublimado</h1>
            <p>Control de Producción en Tiempo Real</p>
          </div>

          <div className="login-scanner">
            <input
              ref={scannerRef}
              type="text"
              className="login-input"
              value={codigoEscaneado}
              onChange={(e) => setCodigoEscaneado(e.target.value.toUpperCase())}
              placeholder="🔍 Escanea tu código de carnet"
              autoFocus
              disabled={escaneando}
            />
            <div className="login-buttons">
              <button className="btn-supervisor" onClick={() => handleLogin('supervisor')} disabled={escaneando}>
                <span>👔</span> Supervisor
              </button>
              <button className="btn-operador" onClick={() => handleLogin('operador')} disabled={escaneando}>
                <span>🔧</span> Operador
              </button>
            </div>
          </div>

          {mensajeError && <div className="login-error">{mensajeError}</div>}
          {mensajeExito && <div className="login-success">{mensajeExito}</div>}

          <div className="login-footer">
            <p>Códigos demo: SUP001, SUP002, SUP003 | OP001, OP002, OP003</p>
          </div>
        </div>
      </div>
    );
  }

  // ============================================
  // RENDER PRINCIPAL
  // ============================================
  return (
    <div className={`sublimado-app ${modoOscuro ? 'dark' : 'light'} ${vistaCompacta ? 'compact' : ''}`} ref={mainRef}>
      {/* HEADER */}
      <header className="app-header">
        <div className="header-left">
          <div className="logo">
            <span className="logo-icon">🖨️</span>
            <div>
              <h1>Sublimado</h1>
              <span className="subtitle">Control de Producción - 12 Máquinas</span>
            </div>
          </div>
          <div className={`connection-badge ${conectado ? 'connected' : 'disconnected'}`}>
            <span className="dot"></span>
            <span>{conectado ? '🟢 TIEMPO REAL' : '🔴 OFFLINE'}</span>
          </div>
        </div>

        <div className="header-center">
          <div className="user-card">
            <div className="user-avatar" style={{ background: auth.usuario?.color || '#3b82f6' }}>
              {auth.usuario?.avatar || auth.usuario?.nombre?.charAt(0)}
            </div>
            <div>
              <div className="user-name">{auth.usuario?.nombre}</div>
              <div className="user-role">{auth.tipo === 'supervisor' ? 'SUPERVISOR' : 'OPERADOR'}</div>
            </div>
          </div>
        </div>

        <div className="header-right">
          <div className="datetime">
            <div className="time">{tiempoReal.toLocaleTimeString()}</div>
            <div className="date">{tiempoReal.toLocaleDateString()}</div>
          </div>
          <div className="turno-badge">
            {new Date().getHours() >= 6 && new Date().getHours() < 14 ? '🌅 Matutino' :
             new Date().getHours() >= 14 && new Date().getHours() < 22 ? '☀️ Vespertino' : '🌙 Nocturno'}
          </div>
          <button className="btn-icon" onClick={() => setModoOscuro(!modoOscuro)}>{modoOscuro ? '☀️' : '🌙'}</button>
          <button className="btn-icon" onClick={() => setVistaCompacta(!vistaCompacta)}>{vistaCompacta ? '🔍' : '👁️'}</button>
          <button className="btn-icon" onClick={refreshAllData}>⟳</button>
          <button className="btn-icon logout" onClick={() => {
            localStorage.removeItem('sublimadoAuth');
            setAuth({ usuario: null, tipo: null, modo: 'login' });
            mostrarNotificacion('👋 Sesión cerrada', 'info');
          }}>🚪</button>
        </div>
      </header>

      {/* SCANNER PANEL */}
      <div className="scanner-panel">
        <div className="scanner-title">
          <span className="scanner-icon">📷</span>
          <h3>Escáner de Lotes</h3>
        </div>
        <div className="scanner-input-wrapper">
          <input
            ref={scannerRef}
            type="text"
            className="scanner-input"
            value={codigoEscaneado}
            onChange={(e) => setCodigoEscaneado(e.target.value.toUpperCase())}
            onKeyPress={(e) => e.key === 'Enter' && escanearLote(codigoEscaneado)}
            placeholder="🔍 Escanea el código del lote..."
            disabled={loading}
            autoFocus
          />
          <button className="scanner-btn" onClick={() => escanearLote(codigoEscaneado)} disabled={loading || !codigoEscaneado}>
            {loading ? 'Procesando...' : 'Procesar'}
          </button>
        </div>
        <div className="scanner-hints">
          <span className="hint primary">📦 1er escaneo = Validar supervisor y asignar máquina</span>
          <span className="hint success">✅ 2do escaneo = Validar supervisor y finalizar lote</span>
        </div>
      </div>

      {/* KPI CARDS */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-icon">🖨️</div>
          <div className="kpi-value">{maquinasOcupadas.length}</div>
          <div className="kpi-label">Máquinas Activas</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon">✅</div>
          <div className="kpi-value">{maquinasDisponibles.length}</div>
          <div className="kpi-label">Máquinas Disponibles</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon">📦</div>
          <div className="kpi-value">{totalProducidoHoy.toLocaleString()}</div>
          <div className="kpi-label">Producción Hoy (pz)</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon">⚡</div>
          <div className="kpi-value">{eficienciaPromedioReal}%</div>
          <div className="kpi-label">Eficiencia Promedio</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon">📋</div>
          <div className="kpi-value">{lotesEnProduccion.length}</div>
          <div className="kpi-label">Lotes en Proceso</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon">✅</div>
          <div className="kpi-value">{lotesCompletadosHoy}</div>
          <div className="kpi-label">Lotes Completados Hoy</div>
        </div>
      </div>

      {/* FILTROS */}
      <div className="filters-bar">
        <div className="filter-group">
          <span className="filter-label">Estado:</span>
          <div className="filter-buttons">
            <button className={`filter-btn ${filtroEstado === 'todas' ? 'active' : ''}`} onClick={() => setFiltroEstado('todas')}>
              Todas ({maquinas.length})
            </button>
            <button className={`filter-btn ${filtroEstado === 'disponible' ? 'active' : ''}`} onClick={() => setFiltroEstado('disponible')}>
              ✅ Disponibles ({maquinasDisponibles.length})
            </button>
            <button className={`filter-btn ${filtroEstado === 'ocupada' ? 'active' : ''}`} onClick={() => setFiltroEstado('ocupada')}>
              ⚡ Ocupadas ({maquinasOcupadas.length})
            </button>
          </div>
        </div>
        <div className="search-box">
          <input type="text" placeholder="🔍 Buscar máquina..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        </div>
      </div>

      {/* TABS PARA LOTES */}
      <div className="lotes-tabs">
        <button 
          className={`lotes-tab-btn ${vistaLotes === 'pendientes' ? 'active' : ''}`}
          onClick={() => setVistaLotes('pendientes')}
        >
          📋 Buzón de Pendientes ({lotesPendientes.length})
        </button>
        <button 
          className={`lotes-tab-btn ${vistaLotes === 'proceso' ? 'active' : ''}`}
          onClick={() => setVistaLotes('proceso')}
        >
          ⚙️ En Proceso ({lotesEnProduccion.length})
        </button>
      </div>

      {/* MÁQUINAS - TÍTULO */}
      <div className="section-title">
        <h2>🖨️ Máquinas de Sublimado (12 Unidades)</h2>
        <span className="update-time">🔄 Última actualización: {ultimaActualizacion.toLocaleTimeString()}</span>
      </div>

      {/* GRID DE MÁQUINAS */}
      {loading && !maquinas.length ? (
        <div className="loading-grid">
          <div className="spinner"></div>
          <p>Cargando máquinas...</p>
        </div>
      ) : (
        <div className="maquinas-grid">
          {maquinasFiltradas.map(maquina => {
            const produccion = lotesEnProduccion.find(p => p.maquinaId === maquina.id);
            const tiempoTranscurrido = produccion?.tiempoTranscurrido || 0;
            const progresoCalculado = produccion?.progreso || 0;
            
            return (
              <div key={maquina.id} className={`maquina-card ${maquina.estado}`} style={{ borderTopColor: maquina.color || '#3b82f6' }}>
                <div className="card-header">
                  <div className="maquina-info">
                    <span className="maquina-icon">🖨️</span>
                    <span className="maquina-nombre">{maquina.nombre}</span>
                    <span className="maquina-codigo">{maquina.codigo}</span>
                  </div>
                  <div className={`maquina-status ${maquina.estado}`}>
                    {maquina.estado === MAQUINA_ESTADOS.DISPONIBLE ? '✅ Disponible' : '⚡ Ocupada'}
                  </div>
                </div>
                
                <div className="card-stats">
                  <div className="stat">
                    <span>🌡️</span>
                    <span>{maquina.temperatura || 85}°C</span>
                  </div>
                  <div className="stat">
                    <span>⚡</span>
                    <span>{maquina.velocidad} pz/h</span>
                  </div>
                  <div className="stat">
                    <span>📊</span>
                    <span>{maquina.eficiencia || 92}%</span>
                  </div>
                </div>
                
                {produccion && (
                  <div className="produccion-info">
                    <div className="lote-codigo">📦 {produccion.loteCodigo}</div>
                    <div className="tiempo-real-display">
                      <span className="tiempo-icon">⏱️</span>
                      <span className="tiempo-valor-grande">{formatTiempo(tiempoTranscurrido)}</span>
                    </div>
                    <div className="progress-bar">
                      <div className="progress-fill" style={{ width: `${progresoCalculado}%`, background: maquina.color || '#3b82f6' }} />
                    </div>
                    <div className="cantidad-info">
                      <span>{Math.round(produccion.cantidadProcesada || 0)}</span>
                      <span>/</span>
                      <span>{produccion.cantidadTotal} pz</span>
                      <span className="progreso-porcentaje">({Math.round(progresoCalculado)}%)</span>
                    </div>
                    {produccion.supervisorNombre && (
                      <div className="supervisor-info">👔 Supervisor: {produccion.supervisorNombre}</div>
                    )}
                    {produccion.operadorNombre && (
                      <div className="operador-info">👤 Operador: {produccion.operadorNombre}</div>
                    )}
                  </div>
                )}
                
                <div className="card-footer">
                  <button className="btn-historial" onClick={() => verHistorialMaquina(maquina)}>
                    📋 Ver Historial
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* BUZÓN DE LOTES PENDIENTES */}
      {vistaLotes === 'pendientes' && (
        <>
          <div className="section-title">
            <h2>📋 Buzón de Lotes Pendientes en Sublimado</h2>
            <span className="badge">{lotesPendientes.length} lotes</span>
          </div>
          {lotesPendientes.length === 0 ? (
            <div className="empty-state">
              <span>📭</span>
              <p>No hay lotes pendientes en el área de Sublimado</p>
            </div>
          ) : (
            <div className="lotes-grid">
              {lotesPendientes.map(lote => (
                <div key={lote.id} className={`lote-card ${lote.prioridad || 'media'}`}>
                  <div className="lote-header">
                    <span className="lote-codigo">{lote.codigo}</span>
                    <span className="prioridad-badge" style={{ background: COLORES_PRIORIDAD[lote.prioridad] || COLORES_PRIORIDAD.media }}>
                      {lote.prioridad === PRIORIDADES.ALTA ? '🔴 Alta' : lote.prioridad === PRIORIDADES.MEDIA ? '🟡 Media' : '🟢 Baja'}
                    </span>
                  </div>
                  <div className="lote-body">
                    <p><strong>Cliente:</strong> {lote.cliente || '-'}</p>
                    <p><strong>Producto:</strong> {lote.producto || '-'}</p>
                    <p><strong>Cantidad:</strong> {lote.cantidad} uds</p>
                    <p><strong>Ingreso:</strong> {formatFecha(lote.fechaInicio)}</p>
                  </div>
                  <button className="btn-asignar" onClick={() => escanearLote(lote.codigo)}>
                    🔍 Escanear para Asignar
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* BUZÓN DE LOTES EN PROCESO */}
      {vistaLotes === 'proceso' && (
        <>
          <div className="section-title">
            <h2>⚙️ Lotes en Proceso - Tiempo Real</h2>
            <span className="badge">{lotesEnProduccion.length} lotes</span>
          </div>
          {lotesEnProduccion.length === 0 ? (
            <div className="empty-state">
              <span>⚙️</span>
              <p>No hay lotes en producción</p>
            </div>
          ) : (
            <div className="lotes-grid proceso-grid">
              {lotesEnProduccion.map(produccion => {
                const maquinaAsignada = maquinas.find(m => m.id === produccion.maquinaId);
                const tiempoEnMaquina = produccion.tiempoTranscurrido || 0;
                const horas = Math.floor(tiempoEnMaquina / 3600);
                const minutos = Math.floor((tiempoEnMaquina % 3600) / 60);
                const segundos = tiempoEnMaquina % 60;
                
                return (
                  <div key={produccion.id} className="lote-card en-proceso-card">
                    <div className="lote-header">
                      <span className="lote-codigo">{produccion.loteCodigo}</span>
                      <span className="estado-badge en-proceso">⚡ EN PROCESO</span>
                    </div>
                    <div className="lote-body">
                      <p><strong>🖨️ Máquina:</strong> {produccion.maquinaNombre} ({maquinaAsignada?.codigo})</p>
                      <p><strong>👔 Supervisor:</strong> {produccion.supervisorNombre || '-'}</p>
                      <p><strong>👤 Operador:</strong> {produccion.operadorNombre || '-'}</p>
                      <p><strong>📦 Cantidad:</strong> {Math.round(produccion.cantidadProcesada || 0)} / {produccion.cantidadTotal} pz</p>
                      <p><strong>📅 Inicio:</strong> {formatFecha(produccion.fechaInicio)}</p>
                      
                      <div className="tiempo-real-produccion">
                        <div className="tiempo-icon">⏱️</div>
                        <div className="tiempo-info">
                          <span className="tiempo-label">Tiempo en máquina:</span>
                          <strong className="tiempo-valor-grande">
                            {horas > 0 && `${horas}h `}
                            {minutos > 0 && `${minutos}m `}
                            {segundos}s
                          </strong>
                        </div>
                      </div>
                      
                      <div className="progress-section">
                        <div className="progress-label">
                          <span>Progreso de producción</span>
                          <span className="progress-percent">{Math.round(produccion.progreso || 0)}%</span>
                        </div>
                        <div className="progress-bar">
                          <div className="progress-fill" style={{ width: `${produccion.progreso || 0}%`, background: maquinaAsignada?.color || '#3b82f6' }} />
                        </div>
                      </div>
                    </div>
                    <button className="btn-finalizar" onClick={() => escanearLote(produccion.loteCodigo)}>
                      🔍 Escanear para Finalizar
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* MODAL VALIDAR SUPERVISOR */}
      {modal.validarSupervisor.abierto && (
        <div className="modal-overlay" onClick={() => setModal(prev => ({ ...prev, validarSupervisor: { abierto: false, lote: null, accion: '' } }))}>
          <div className="modal-container" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setModal(prev => ({ ...prev, validarSupervisor: { abierto: false, lote: null, accion: '' } }))}>✕</button>
            <h2>🔐 Validación de Supervisor</h2>
            <div className="modal-info">
              <div className="info-row">
                <span>📦 Lote:</span>
                <strong>{modal.validarSupervisor.lote?.loteCodigo || modal.validarSupervisor.lote?.codigo}</strong>
              </div>
              <div className="info-row">
                <span>🎯 Acción:</span>
                <strong>{modal.validarSupervisor.accion === 'asignar' ? '📌 Asignar a máquina' : '✅ Finalizar lote'}</strong>
              </div>
            </div>
            <div className="form-group">
              <label>🔑 Escanee su carnet de supervisor</label>
              <input
                type="text"
                className="form-input"
                value={carnetSupervisor}
                onChange={(e) => setCarnetSupervisor(e.target.value.toUpperCase())}
                onKeyPress={(e) => e.key === 'Enter' && validarSupervisorYContinuar()}
                placeholder="Ej: SUP001"
                autoFocus
              />
            </div>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setModal(prev => ({ ...prev, validarSupervisor: { abierto: false, lote: null, accion: '' } }))}>
                Cancelar
              </button>
              <button className="btn-primary" onClick={validarSupervisorYContinuar}>
                ✅ Validar y Continuar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ASIGNAR LOTE A MÁQUINA */}
      {modal.asignar.abierto && modal.asignar.lote && (
        <div className="modal-overlay" onClick={() => setModal(prev => ({ ...prev, asignar: { abierto: false, lote: null, supervisor: null } }))}>
          <div className="modal-container" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setModal(prev => ({ ...prev, asignar: { abierto: false, lote: null, supervisor: null } }))}>✕</button>
            <h2>📌 Asignar Lote a Máquina</h2>
            <div className="modal-info">
              <div className="info-row"><span>📦 Lote:</span><strong>{modal.asignar.lote.codigo}</strong></div>
              <div className="info-row"><span>🏢 Cliente:</span><span>{modal.asignar.lote.cliente}</span></div>
              <div className="info-row"><span>📊 Cantidad:</span><span>{modal.asignar.lote.cantidad} uds</span></div>
              <div className="info-row"><span>👔 Supervisor:</span><strong>{modal.asignar.supervisor?.nombre}</strong></div>
            </div>

            <div className="form-group">
              <label>🖨️ Seleccionar Máquina</label>
              <select className="form-select" value={maquinaSeleccionada?.id || ""} onChange={(e) => {
                const maquina = maquinas.find(m => m.id === parseInt(e.target.value));
                setMaquinaSeleccionada(maquina);
              }}>
                <option value="">-- Seleccione una máquina --</option>
                {maquinasDisponibles.map(m => (
                  <option key={m.id} value={m.id}>
                    {m.nombre} ({m.codigo}) - {m.velocidad} pz/h
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>👤 Operador (opcional)</label>
              <select className="form-select" value={operadorSeleccionado} onChange={(e) => setOperadorSeleccionado(e.target.value)}>
                <option value="">-- Sin operador --</option>
                {operadores.map(o => <option key={o.id} value={o.id}>{o.nombre} ({o.codigo})</option>)}
              </select>
            </div>

            <div className="form-group">
              <label>📝 Observaciones</label>
              <textarea className="form-textarea" rows="2" value={observaciones} onChange={(e) => setObservaciones(e.target.value)} placeholder="Instrucciones especiales..." />
            </div>

            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setModal(prev => ({ ...prev, asignar: { abierto: false, lote: null, supervisor: null } }))}>
                Cancelar
              </button>
              <button className="btn-primary" onClick={asignarLote} disabled={!maquinaSeleccionada}>
                ✅ Asignar Lote a Máquina
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL HISTORIAL DE MÁQUINA */}
      {modal.historial.abierto && modal.historial.maquina && (
        <div className="modal-overlay" onClick={() => setModal(prev => ({ ...prev, historial: { abierto: false, maquina: null, datos: [] } }))}>
          <div className="modal-container modal-lg" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setModal(prev => ({ ...prev, historial: { abierto: false, maquina: null, datos: [] } }))}>✕</button>
            <h2>📋 Historial de {modal.historial.maquina.nombre}</h2>
            
            <div className="historial-resumen">
              <div className="resumen-item">
                <span>📦 Total producido:</span>
                <strong>{modal.historial.datos.reduce((acc, p) => acc + (p.cantidad_procesada || 0), 0).toLocaleString()} pz</strong>
              </div>
              <div className="resumen-item">
                <span>🔄 Lotes procesados:</span>
                <strong>{modal.historial.datos.length}</strong>
              </div>
              <div className="resumen-item">
                <span>⚡ Eficiencia promedio:</span>
                <strong>{Math.round(modal.historial.datos.reduce((acc, p) => acc + (p.eficiencia || 0), 0) / (modal.historial.datos.length || 1))}%</strong>
              </div>
            </div>

            {modal.historial.datos.length === 0 ? (
              <p className="no-data">No hay producción registrada en esta máquina</p>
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
                      <th>⚡ Eficiencia</th>
                      <th>👔 Supervisor</th>
                      <th>👤 Operador</th>
                      <th>📍 Destino</th>
                    </tr>
                  </thead>
                  <tbody>
                    {modal.historial.datos.map(prod => (
                      <tr key={prod.id}>
                        <td><strong>{prod.loteCodigo}</strong></td>
                        <td>{Math.round(prod.cantidad_procesada)}/{prod.cantidadTotal}</td>
                        <td>{formatFecha(prod.fechaInicio)}</td>
                        <td>{formatFecha(prod.fechaFin)}</td>
                        <td>{formatTiempo(prod.tiempoTotal)}</td>
                        <td className={prod.eficiencia > 90 ? 'alta' : prod.eficiencia > 70 ? 'media' : 'baja'}>
                          {prod.eficiencia || 0}%
                        </td>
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

      {/* NOTIFICACIONES FLOTANTES */}
      <div className="notificaciones-wrapper">
        {notificaciones.map(n => (
          <div key={n.id} className={`notificacion ${n.tipo}`}>
            <span>{n.mensaje}</span>
          </div>
        ))}
      </div>

      {/* SCROLL TOP */}
      <button className="scroll-top" onClick={scrollToTop} title="Ir arriba">
        ↑
      </button>
    </div>
  );
};

export default MaquinasSublimado;