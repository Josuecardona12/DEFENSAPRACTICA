import React, { 
  useState, useEffect, useRef, useCallback, useMemo, memo, useReducer 
} from 'react';
import './ReporteRH.css';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import jsPDF from 'jspdf';
import 'jspdf-autotable';

// ============================================
// CONFIGURACIÓN GLOBAL DEMO
// ============================================
const CONFIG = {
  AUTO_REFRESH_INTERVAL: 30000,
  NOTIFICATION_DURATION: 3500,
  ANIMATION_DURATION: 300,
  DEFAULT_PRODUCT: 'Pendiente',
  DEFAULT_CLIENT: 'Pendiente',
  DEFAULT_QUANTITY: 100,
  DEFAULT_PRIORITY: 'media',
  TIME_WARNING_THRESHOLD: 30,
  TIME_DANGER_THRESHOLD: 45
};

// ============================================
// CONSTANTES DE ÁREAS
// ============================================
const AREAS_SALIDA = Object.freeze([
  { id: 1, nombre: 'Producción', codigo: '9003', icono: '🏭', color: '#3b82f6', descripcion: 'Línea de producción' },
  { id: 2, nombre: 'Diseño', codigo: '9002', icono: '🎨', color: '#8b5cf6', descripcion: 'Diseño gráfico' },
  { id: 3, nombre: 'Plotter', codigo: '9004', icono: '✂️', color: '#a855f7', descripcion: 'Corte de plotter' },
  { id: 4, nombre: 'Corte', codigo: '9005', icono: '🔪', color: '#f59e0b', descripcion: 'Área de corte' },
  { id: 5, nombre: 'Sublimado', codigo: '9006', icono: '🖨️', color: '#ec4899', descripcion: 'Sublimación' },
  { id: 6, nombre: 'Calidad', codigo: '9009', icono: '✅', color: '#10b981', descripcion: 'Control de calidad' },
  { id: 7, nombre: 'Almacén', codigo: '9011', icono: '📦', color: '#6366f1', descripcion: 'Almacenamiento' },
  { id: 8, nombre: 'Logística', codigo: '9012', icono: '🚚', color: '#14b8a6', descripcion: 'Envíos' }
]);

// ============================================
// MOTIVOS DE INGRESO (COMPLETOS)
// ============================================
const MOTIVOS_INGRESO_BASE = [
  'D4-1 - Color Incorrecto', 'D11 - Error de Impresión', 'P9 - Problema de Tono',
  'D4-11 - Talla Incorrecta', 'D1 - Papel Rayado', 'P1 - Bareteado',
  'P2 - Desalineado', 'T3 - Faltante de Tela', 'O6 - Rechazado por Calidad',
  'D2 - Faltante de Plotter', 'D3 - Defecto de Papel (Por Proveedor)',
  'D4-2 - Número Incorrecto', 'D4-3 - Fuente Incorrecta',
  'D4-4 - Gráfico Incorrecto', 'D4-5 - Decentrado de Embellecimiento',
  'D4-6 - Faltante de Embellecimiento', 'D4-7 - Tamaño de Swoosh Incorrecto',
  'D4-8 - Posición Incorrecta', 'D4-9 - Tamaño de Embellecimiento Incorrecto',
  'D4-10 - Faltante de Diseño', 'D4-12 - Nombre Incorrecto',
  'D4-13 - Master Incorrecto', 'D4-15 - Logo/Wordmark Incorrecto',
  'D5 - Contaminado por Tinta', 'D6 - Problema Electrónico (Cabezal)',
  'D8 - Pego Cabeza de Impresión', 'D9 - Error de Master',
  'D10 - Pérdida de Color', 'D12 - Porosidad',
  'D13 - Papel con Plises', 'D14 - Tono vs Labdip', 'D15 - Reformulado',
  'D16 - Fuera de Registro', 'D17 - Papel Dañado por Humedad',
  'D18 - Contaminado por Viejo', 'D19 - Asignación Incorrecta',
  'D20 - Combos Mezclado', 'D21 - Extraviado en Plotter',
  'D22 - Papel con Bloqueador', 'D23 - Outline Negro',
  'D24 - Reposición Incompleta', 'D25 - Impresión Dañada', 'D26 - Puntos Blancos',
  'C1 - Dañado en Corte', 'C2 - Contaminado en Corte', 'C3 - Faltante de Corte',
  'P3 - Contaminado por Tamo', 'P5 - Tela al Revés', 'P7 - Sombreado',
  'P8 - Pieza Doblada', 'P10 - Contaminado por Hebras', 'P11 - Quemado',
  'P12 - Marcas de Dedo', 'P13 - Faltante de Sublimado', 'P14 - Migración',
  'P15 - Extraviado en Sublimado', 'P16 - Backing Mal Fusionado',
  'B1 - Dañado en Bordado', 'B2 - Extraviado en Bordado', 'B3 - Dañado en Láser',
  'B4 - Extraviado en Láser', 'B5 - Error de Diseño',
  'T1 - Tela Luida', 'T2 - Tela Mal Cortada', 'T4 - Tela Sucia',
  'T5 - Traslape', 'T6 - Tela Picada', 'T7 - Tela con Tono',
  'T8 - Defecto Textil', 'T9 - Tela Incorrecta',
  'L1 - Dañado en Costura', 'L2 - Extraviado en Costura',
  'O1 - Dañado en Sublimado', 'O2 - Extraviado en Supermercado',
  'O3 - Extraviado en Sorteo', 'O4 - Extraviado en Muestra',
  'O5 - Extraviado en Empaque', 'O7 - Error de Mercadeo', 'O8 - Extraviado en Logística',
  'SU1 - Tela con Barre', 'SU2 - Tela con Pliegues', 'SU3 - Tela Luida',
  'SU4 - Tela Contaminada', 'SU5 - Encogimiento', 'SU6 - Dañado en Corte',
  // Motivos adicionales
  'REP - Reposición de Material', 'CAL - Control de Calidad', 'DEV - Devolución Cliente',
  'AJU - Ajuste de Producción', 'VER - Verificación Técnica', 'INS - Inspección Especial'
];

const MOTIVOS_SALIDA = Object.freeze([
  'Asignación a producción', 'Proceso completado', 'Revisión de calidad', 
  'Espera de materiales', 'Devolución a almacén', 'Reasignación de prioridad',
  'Espera de aprobación', 'Control de calidad final'
]);

// ============================================
// OPERADORES DEMO
// ============================================
const OPERADORES_DEMO = [
  { id: 1, codigo: 'RH001', nombre: 'Carlos Mendoza', turno: 'Matutino', color: '#3b82f6', avatar: '👨‍💼', email: 'carlos.mendoza@demo.com' },
  { id: 2, codigo: 'RH002', nombre: 'Ana Rodríguez', turno: 'Matutino', color: '#ec4899', avatar: '👩‍💼', email: 'ana.rodriguez@demo.com' },
  { id: 3, codigo: 'RH003', nombre: 'Luis Fernández', turno: 'Vespertino', color: '#f59e0b', avatar: '👨‍💻', email: 'luis.fernandez@demo.com' },
  { id: 4, codigo: 'RH004', nombre: 'María Torres', turno: 'Vespertino', color: '#10b981', avatar: '👩‍🔧', email: 'maria.torres@demo.com' },
  { id: 5, codigo: 'RH005', nombre: 'Jorge Ramírez', turno: 'Nocturno', color: '#8b5cf6', avatar: '👨‍🔧', email: 'jorge.ramirez@demo.com' }
];

// ============================================
// DATOS MOCK COMPLETOS
// ============================================
const generarLotesEnEsperaDemo = () => {
  const ahora = new Date();
  const horas = [15, 25, 45, 60, 90, 120, 180, 35, 50, 70];
  
  const productos = [
    'Camisetas Premium', 'Tazas Personalizadas', 'Sudaderas', 'Lonas Publicitarias',
    'Vinilos Decorativos', 'Etiquetas Textiles', 'Polos Deportivos', 'Bolsas Ecológicas',
    'Gorras Personalizadas', 'Mochilas Ejecutivas', 'Llaveros Promocionales', 'Calcomanías'
  ];
  
  const clientes = [
    'Gráficas del Norte', 'Publicidad Express', 'Diseños Creativos', 'Impresiones Digitales',
    'Color Solutions', 'Packaging Pro', 'Calidad Total', 'Logística Integrada',
    'Recepción Central', 'Diseños Modernos', 'Sublimación Total', 'Color Perfect'
  ];
  
  return Array.from({ length: 12 }, (_, i) => ({
    id: i + 1,
    codigo: `LOTE-${String(i + 1).padStart(3, '0')}`,
    producto: productos[i % productos.length],
    cliente: clientes[i % clientes.length],
    cantidad: Math.floor(Math.random() * 500) + 50,
    prioridad: ['alta', 'media', 'baja'][Math.floor(Math.random() * 3)],
    fechaIngresoRH: new Date(ahora - (horas[i % horas.length] * 60 * 1000)),
    motivoIngreso: MOTIVOS_INGRESO_BASE[i % MOTIVOS_INGRESO_BASE.length],
    observacionesIngreso: `Observación de ingreso para lote ${String(i + 1).padStart(3, '0')}`,
    operadorIngreso: OPERADORES_DEMO[i % OPERADORES_DEMO.length].nombre
  }));
};

const generarHistorialDemo = () => {
  const hoy = new Date();
  const historial = [];
  
  const destinos = ['Producción', 'Diseño', 'Plotter', 'Corte', 'Sublimado', 'Calidad', 'Almacén', 'Logística'];
  const operadores = OPERADORES_DEMO;
  
  for (let i = 0; i < 25; i++) {
    const fechaIngreso = new Date(hoy - (Math.random() * 7 * 24 * 60 * 60 * 1000));
    const tiempoEnRH = Math.floor(Math.random() * 180) + 15;
    const fechaSalida = new Date(fechaIngreso.getTime() + (tiempoEnRH * 60 * 1000));
    
    historial.push({
      id: 1000 + i,
      codigo: `LOTE-H${String(i + 1).padStart(3, '0')}`,
      producto: `Producto Demo ${i + 1}`,
      cliente: `Cliente Demo ${i + 1}`,
      cantidad: Math.floor(Math.random() * 500) + 50,
      fechaIngresoRH: fechaIngreso,
      fechaSalidaRH: fechaSalida,
      tiempoEnRH: tiempoEnRH,
      destinoSalida: destinos[i % destinos.length],
      motivoSalida: MOTIVOS_SALIDA[i % MOTIVOS_SALIDA.length],
      observacionesSalida: `Observación de salida para lote ${i + 1}`,
      operadorIngreso: operadores[i % operadores.length].nombre,
      operadorSalida: operadores[(i + 1) % operadores.length].nombre
    });
  }
  
  return historial.sort((a, b) => b.fechaSalidaRH - a.fechaSalidaRH);
};

const generarEstadisticasDemo = (lotesEnEspera, historial) => {
  const hoy = new Date().toDateString();
  const ingresosHoy = historial.filter(h => new Date(h.fechaIngresoRH).toDateString() === hoy).length;
  const salidasHoy = historial.filter(h => new Date(h.fechaSalidaRH).toDateString() === hoy).length;
  const tiempoPromedio = historial.length > 0 
    ? Math.round(historial.reduce((sum, h) => sum + (h.tiempoEnRH || 0), 0) / historial.length)
    : 0;
  
  // Estadísticas diarias (últimos 7 días)
  const diarias = [];
  for (let i = 6; i >= 0; i--) {
    const fecha = new Date();
    fecha.setDate(fecha.getDate() - i);
    const fechaStr = fecha.toDateString();
    diarias.push({
      fecha: fecha,
      ingresos: historial.filter(h => new Date(h.fechaIngresoRH).toDateString() === fechaStr).length,
      salidas: historial.filter(h => new Date(h.fechaSalidaRH).toDateString() === fechaStr).length
    });
  }
  
  // Estadísticas por destino
  const destinos = AREAS_SALIDA.map(area => ({
    ...area,
    cantidad: historial.filter(h => h.destinoSalida === area.nombre).length
  })).filter(d => d.cantidad > 0).sort((a, b) => b.cantidad - a.cantidad);
  
  return {
    estadisticas: {
      enEspera: lotesEnEspera.length,
      completadosHoy: historial.filter(h => new Date(h.fechaSalidaRH).toDateString() === hoy).length,
      tiempoPromedio,
      ingresosHoy,
      salidasHoy,
      totalProcesados: historial.length
    },
    diarias,
    destinos
  };
};

// ============================================
// TIPOS DE ACCIÓN
// ============================================
const ACTIONS = {
  SET_LOADING: 'SET_LOADING',
  SET_CONNECTED: 'SET_CONNECTED',
  SET_CURRENT_TIME: 'SET_CURRENT_TIME',
  SET_VISTA: 'SET_VISTA',
  SET_OPERADOR: 'SET_OPERADOR',
  SET_LOGIN: 'SET_LOGIN',
  SET_CODIGO_OPERADOR: 'SET_CODIGO_OPERADOR',
  SET_NOTIFICACION: 'SET_NOTIFICACION',
  SET_LOTES_ESPERA: 'SET_LOTES_ESPERA',
  SET_HISTORIAL: 'SET_HISTORIAL',
  SET_ESTADISTICAS: 'SET_ESTADISTICAS',
  TOGGLE_DARK_MODE: 'TOGGLE_DARK_MODE',
  TICK_TIMER: 'TICK_TIMER',
  SET_ULTIMA_ACTUALIZACION: 'SET_ULTIMA_ACTUALIZACION'
};

// ============================================
// ESTADO INICIAL
// ============================================
const initialState = {
  loading: true,
  conectado: true,
  currentTime: new Date(),
  vista: 'escaner',
  operadorActual: null,
  mostrarLogin: true,
  codigoOperador: '',
  modoOscuro: false,
  notificacion: { mostrar: false, mensaje: '', tipo: '' },
  lotesEnEspera: [],
  historial: [],
  estadisticas: {
    enEspera: 0, completadosHoy: 0, tiempoPromedio: 0,
    totalProcesados: 0, ingresosHoy: 0, salidasHoy: 0
  },
  estadisticasDiarias: [],
  destinosStats: [],
  timerTick: 0,
  ultimaActualizacion: new Date()
};

// ============================================
// REDUCER
// ============================================
const appReducer = (state, action) => {
  switch (action.type) {
    case ACTIONS.SET_LOADING:
      return { ...state, loading: action.payload };
    case ACTIONS.SET_CONNECTED:
      return { ...state, conectado: action.payload };
    case ACTIONS.SET_CURRENT_TIME:
      return { ...state, currentTime: action.payload };
    case ACTIONS.SET_VISTA:
      return { ...state, vista: action.payload };
    case ACTIONS.SET_OPERADOR:
      return { ...state, operadorActual: action.payload };
    case ACTIONS.SET_LOGIN:
      return { ...state, mostrarLogin: action.payload };
    case ACTIONS.SET_CODIGO_OPERADOR:
      return { ...state, codigoOperador: action.payload };
    case ACTIONS.SET_NOTIFICACION:
      return { ...state, notificacion: action.payload };
    case ACTIONS.SET_LOTES_ESPERA:
      return { ...state, lotesEnEspera: action.payload };
    case ACTIONS.SET_HISTORIAL:
      return { ...state, historial: action.payload };
    case ACTIONS.SET_ESTADISTICAS:
      return { ...state, 
        estadisticas: action.payload.estadisticas,
        estadisticasDiarias: action.payload.diarias || [],
        destinosStats: action.payload.destinos || []
      };
    case ACTIONS.TOGGLE_DARK_MODE:
      localStorage.setItem('rhModoOscuroDemo', !state.modoOscuro);
      return { ...state, modoOscuro: !state.modoOscuro };
    case ACTIONS.TICK_TIMER:
      return { ...state, timerTick: state.timerTick + 1 };
    case ACTIONS.SET_ULTIMA_ACTUALIZACION:
      return { ...state, ultimaActualizacion: action.payload };
    default:
      return state;
  }
};

// ============================================
// COMPONENTES MEMOIZADOS
// ============================================
const ToastNotification = memo(({ notification }) => {
  if (!notification.mostrar) return null;
  const icons = { exito: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
  return (
    <div className={`rh-toast ${notification.tipo} animate-slide-down`}>
      <span>{icons[notification.tipo] || 'ℹ️'}</span>
      <span>{notification.mensaje}</span>
      <div className="toast-progress" />
    </div>
  );
});

const StatCard = memo(({ icon, value, label, sublabel }) => (
  <div className="kpi-item animate-scale-in">
    <span className="icon">{icon}</span>
    <div>
      <span className="value">{value}</span>
      <span className="label">{label}</span>
      {sublabel && <span className="sublabel">{sublabel}</span>}
    </div>
  </div>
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
      if (e.ctrlKey && e.key === 'd' && handlers.onCtrlD) {
        e.preventDefault();
        handlers.onCtrlD?.();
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
// UTILIDADES
// ============================================
const formatTime = (minutes) => {
  if (!minutes && minutes !== 0) return '0m';
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${m}m`;
};

const formatHour = (date) => {
  if (!date) return '-';
  return new Date(date).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
};

const formatDate = (date) => {
  if (!date) return '-';
  return new Date(date).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: '2-digit' });
};

const formatDateShort = (date) => {
  if (!date) return '-';
  return new Date(date).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
};

const calculateWaitTime = (entryDate) => {
  if (!entryDate) return 0;
  return Math.floor((Date.now() - new Date(entryDate).getTime()) / 60000);
};

const getPriorityColor = (priority) => {
  switch(priority) {
    case 'alta': return '#ef4444';
    case 'media': return '#f59e0b';
    case 'baja': return '#10b981';
    default: return '#6b7280';
  }
};

const getPriorityIcon = (priority) => {
  switch(priority) {
    case 'alta': return '🔴';
    case 'media': return '🟡';
    case 'baja': return '🟢';
    default: return '⚪';
  }
};

// ============================================
// COMPONENTE PRINCIPAL - DEMO COMPLETA
// ============================================
const ReporteRH = () => {
  const [state, dispatch] = useReducer(appReducer, initialState);
  
  // Estados locales
  const [codigoEscaneado, setCodigoEscaneado] = useState('');
  const [loteSeleccionado, setLoteSeleccionado] = useState(null);
  const [mostrarModalSalida, setMostrarModalSalida] = useState(false);
  const [mostrarModalIngreso, setMostrarModalIngreso] = useState(false);
  const [mostrarModalDetalle, setMostrarModalDetalle] = useState(false);
  const [destinoSalida, setDestinoSalida] = useState(AREAS_SALIDA[0]);
  const [motivoIngreso, setMotivoIngreso] = useState(MOTIVOS_INGRESO_BASE[0]);
  const [motivoSalida, setMotivoSalida] = useState(MOTIVOS_SALIDA[0]);
  const [observacionesIngreso, setObservacionesIngreso] = useState('');
  const [observacionesSalida, setObservacionesSalida] = useState('');
  const [animacionEscaneo, setAnimacionEscaneo] = useState(false);
  const [escaneando, setEscaneando] = useState(false);
  const [busquedaMotivo, setBusquedaMotivo] = useState('');
  const [filtroBusqueda, setFiltroBusqueda] = useState('');
  const [filtroPrioridad, setFiltroPrioridad] = useState('todas');
  const [filtroFechaHistorial, setFiltroFechaHistorial] = useState('todos');
  const [filtroDestinoHistorial, setFiltroDestinoHistorial] = useState('todos');
  const [loteEscaneadoTemp, setLoteEscaneadoTemp] = useState(null);
  const [vistaCola, setVistaCola] = useState('grid');
  const [mostrarModalAgregarMotivo, setMostrarModalAgregarMotivo] = useState(false);
  const [nuevoMotivo, setNuevoMotivo] = useState('');
  const [motivosIngresoPersonalizados, setMotivosIngresoPersonalizados] = useState([]);
  
  // Refs
  const scannerInputRef = useRef(null);
  const timerIntervalRef = useRef(null);

  // Cargar modo oscuro guardado
  useEffect(() => {
    const savedDarkMode = localStorage.getItem('rhModoOscuroDemo');
    if (savedDarkMode === 'true') {
      dispatch({ type: ACTIONS.TOGGLE_DARK_MODE });
    }
  }, []);

  // Notificaciones
  const showNotification = useCallback((mensaje, tipo = 'info') => {
    dispatch({ type: ACTIONS.SET_NOTIFICACION, payload: { mostrar: true, mensaje, tipo } });
    setTimeout(() => {
      dispatch({ type: ACTIONS.SET_NOTIFICACION, payload: { mostrar: false, mensaje: '', tipo: '' } });
    }, CONFIG.NOTIFICATION_DURATION);
  }, []);

  // Cargar datos demo
  const refreshAllData = useCallback(async () => {
    const lotes = generarLotesEnEsperaDemo();
    const historial = generarHistorialDemo();
    const stats = generarEstadisticasDemo(lotes, historial);
    
    dispatch({ type: ACTIONS.SET_LOTES_ESPERA, payload: lotes });
    dispatch({ type: ACTIONS.SET_HISTORIAL, payload: historial });
    dispatch({ type: ACTIONS.SET_ESTADISTICAS, payload: stats });
    dispatch({ type: ACTIONS.SET_ULTIMA_ACTUALIZACION, payload: new Date() });
  }, []);

  // Buscar lote demo
  const buscarLoteDemo = useCallback((codigo) => {
    let lote = state.lotesEnEspera.find(l => l.codigo === codigo);
    if (lote) return { data: { ...lote, esNuevo: false }, status: 200 };
    
    lote = state.historial.find(l => l.codigo === codigo);
    if (lote) return { data: { ...lote, esNuevo: false, yaProcesado: true }, status: 200 };
    
    return { data: { codigo, esNuevo: true }, status: 404 };
  }, [state.lotesEnEspera, state.historial]);

  // Simular ingreso de lote
  const simularIngresoLote = useCallback((loteData, datosIngreso, operador) => {
    const nuevoLote = {
      id: Date.now(),
      codigo: loteData.codigo,
      producto: datosIngreso.producto || CONFIG.DEFAULT_PRODUCT,
      cliente: datosIngreso.cliente || CONFIG.DEFAULT_CLIENT,
      cantidad: datosIngreso.cantidad || CONFIG.DEFAULT_QUANTITY,
      prioridad: datosIngreso.prioridad || CONFIG.DEFAULT_PRIORITY,
      fechaIngresoRH: new Date().toISOString(),
      motivoIngreso: datosIngreso.motivo,
      observacionesIngreso: datosIngreso.observaciones,
      operadorIngreso: operador?.nombre
    };
    
    dispatch({ type: ACTIONS.SET_LOTES_ESPERA, payload: [nuevoLote, ...state.lotesEnEspera] });
    
    // Actualizar estadísticas
    const stats = generarEstadisticasDemo([nuevoLote, ...state.lotesEnEspera], state.historial);
    dispatch({ type: ACTIONS.SET_ESTADISTICAS, payload: stats });
    
    return { ok: true };
  }, [state.lotesEnEspera, state.historial]);

  // Simular salida de lote
  const simularSalidaLote = useCallback((lote, destino, datosSalida, operador) => {
    const nuevosLotes = state.lotesEnEspera.filter(l => l.id !== lote.id);
    dispatch({ type: ACTIONS.SET_LOTES_ESPERA, payload: nuevosLotes });
    
    const registroHistorial = {
      id: Date.now(),
      codigo: lote.codigo,
      producto: lote.producto,
      cliente: lote.cliente,
      cantidad: lote.cantidad,
      fechaIngresoRH: lote.fechaIngresoRH,
      fechaSalidaRH: new Date().toISOString(),
      tiempoEnRH: calculateWaitTime(lote.fechaIngresoRH),
      destinoSalida: destino.nombre,
      motivoSalida: datosSalida.motivo,
      observacionesSalida: datosSalida.observaciones,
      operadorIngreso: lote.operadorIngreso,
      operadorSalida: operador?.nombre
    };
    
    dispatch({ type: ACTIONS.SET_HISTORIAL, payload: [registroHistorial, ...state.historial] });
    
    const stats = generarEstadisticasDemo(nuevosLotes, [registroHistorial, ...state.historial]);
    dispatch({ type: ACTIONS.SET_ESTADISTICAS, payload: stats });
    
    return { ok: true };
  }, [state.lotesEnEspera, state.historial]);

  // Handlers principales
  const handleScan = useCallback(async () => {
    const codigo = codigoEscaneado.trim().toUpperCase();
    if (!codigo || !state.operadorActual || escaneando) return;
    
    setEscaneando(true);
    setAnimacionEscaneo(true);
    setTimeout(() => setAnimacionEscaneo(false), 500);
    
    await new Promise(resolve => setTimeout(resolve, 300));
    
    const { data: lote, status } = buscarLoteDemo(codigo);
    
    if (status === 200) {
      if (lote.yaProcesado) {
        showNotification(`⚠️ Lote ${codigo} ya fue procesado anteriormente`, 'warning');
        setCodigoEscaneado('');
        setEscaneando(false);
        scannerInputRef.current?.focus();
        return;
      }
      if (lote.fechaIngresoRH) {
        showNotification(`⚠️ Lote ${codigo} ya está en RH`, 'warning');
        setCodigoEscaneado('');
        setEscaneando(false);
        scannerInputRef.current?.focus();
        return;
      }
      setLoteEscaneadoTemp({ ...lote, esNuevo: false });
      setMostrarModalIngreso(true);
    } else if (status === 404) {
      setLoteEscaneadoTemp({ codigo, esNuevo: true });
      setMostrarModalIngreso(true);
    } else {
      showNotification('❌ Error al buscar lote', 'error');
      setCodigoEscaneado('');
      scannerInputRef.current?.focus();
    }
    
    setCodigoEscaneado('');
    setEscaneando(false);
  }, [codigoEscaneado, state.operadorActual, escaneando, showNotification, buscarLoteDemo]);

  const handleConfirmIngreso = useCallback(async () => {
    if (!loteEscaneadoTemp) return;
    
    setEscaneando(true);
    await new Promise(resolve => setTimeout(resolve, 500));
    
    const datosIngreso = {
      codigo: loteEscaneadoTemp.codigo,
      producto: loteEscaneadoTemp.producto,
      cliente: loteEscaneadoTemp.cliente,
      cantidad: loteEscaneadoTemp.cantidad,
      prioridad: loteEscaneadoTemp.prioridad,
      motivo: motivoIngreso,
      observaciones: observacionesIngreso
    };
    
    const result = simularIngresoLote(loteEscaneadoTemp, datosIngreso, state.operadorActual);
    
    if (result.ok) {
      setMostrarModalIngreso(false);
      setLoteEscaneadoTemp(null);
      setMotivoIngreso(MOTIVOS_INGRESO_BASE[0]);
      setObservacionesIngreso('');
      setBusquedaMotivo('');
      setCodigoEscaneado('');
      showNotification(`✅ Lote ${loteEscaneadoTemp.codigo} ingresado a RH`, 'exito');
      await refreshAllData();
    } else {
      showNotification(`❌ Error al ingresar`, 'error');
    }
    
    setEscaneando(false);
    setTimeout(() => scannerInputRef.current?.focus(), 100);
  }, [loteEscaneadoTemp, motivoIngreso, observacionesIngreso, state.operadorActual, showNotification, refreshAllData, simularIngresoLote]);

  const handleConfirmSalida = useCallback(async () => {
    if (!loteSeleccionado || !state.operadorActual || !destinoSalida) return;
    
    setEscaneando(true);
    await new Promise(resolve => setTimeout(resolve, 500));
    
    const datosSalida = { motivo: motivoSalida, observaciones: observacionesSalida };
    const result = simularSalidaLote(loteSeleccionado, destinoSalida, datosSalida, state.operadorActual);
    
    if (result.ok) {
      setMostrarModalSalida(false);
      setLoteSeleccionado(null);
      setDestinoSalida(AREAS_SALIDA[0]);
      setMotivoSalida(MOTIVOS_SALIDA[0]);
      setObservacionesSalida('');
      showNotification(`✅ Lote enviado a ${destinoSalida.nombre}`, 'exito');
      await refreshAllData();
    } else {
      showNotification(`❌ Error al mover`, 'error');
    }
    
    setEscaneando(false);
    setTimeout(() => scannerInputRef.current?.focus(), 100);
  }, [loteSeleccionado, state.operadorActual, destinoSalida, motivoSalida, observacionesSalida, showNotification, refreshAllData, simularSalidaLote]);

  // Login demo
  const handleLogin = useCallback(async () => {
    const codigo = state.codigoOperador.trim().toUpperCase();
    
    if (!codigo) {
      showNotification('❌ Ingresa tu código de carnet', 'error');
      return;
    }
    
    setEscaneando(true);
    await new Promise(resolve => setTimeout(resolve, 500));
    
    const operador = OPERADORES_DEMO.find(op => op.codigo === codigo);
    
    if (operador) {
      dispatch({ type: ACTIONS.SET_OPERADOR, payload: operador });
      dispatch({ type: ACTIONS.SET_LOGIN, payload: false });
      localStorage.setItem('operadorRHDemo', JSON.stringify(operador));
      showNotification(`✅ Bienvenido/a ${operador.nombre}`, 'exito');
      await refreshAllData();
      setTimeout(() => scannerInputRef.current?.focus(), 500);
    } else {
      showNotification('❌ Código inválido. Usa: RH001, RH002, RH003, RH004, RH005', 'error');
    }
    
    setEscaneando(false);
  }, [state.codigoOperador, showNotification, refreshAllData]);

  const handleLogout = useCallback(() => {
    dispatch({ type: ACTIONS.SET_OPERADOR, payload: null });
    dispatch({ type: ACTIONS.SET_LOGIN, payload: true });
    dispatch({ type: ACTIONS.SET_LOTES_ESPERA, payload: [] });
    dispatch({ type: ACTIONS.SET_HISTORIAL, payload: [] });
    localStorage.removeItem('operadorRHDemo');
    showNotification('👋 Sesión cerrada', 'info');
  }, [showNotification]);

  // Modales
  const closeModalIngreso = useCallback(() => {
    setMostrarModalIngreso(false);
    setLoteEscaneadoTemp(null);
    setCodigoEscaneado('');
    setBusquedaMotivo('');
    setTimeout(() => scannerInputRef.current?.focus(), 100);
  }, []);

  const closeModalSalida = useCallback(() => {
    setMostrarModalSalida(false);
    setLoteSeleccionado(null);
    setBusquedaMotivo('');
    setTimeout(() => scannerInputRef.current?.focus(), 100);
  }, []);

  // Agregar motivo
  const handleAgregarMotivo = useCallback(() => {
    if (!nuevoMotivo.trim()) {
      showNotification('❌ Ingrese un motivo válido', 'error');
      return;
    }
    setMotivosIngresoPersonalizados(prev => [...prev, nuevoMotivo]);
    showNotification(`✅ Motivo "${nuevoMotivo}" agregado`, 'exito');
    setMostrarModalAgregarMotivo(false);
    setNuevoMotivo('');
  }, [nuevoMotivo, showNotification]);

  // Filtros
  const todosMotivosIngreso = useMemo(() => {
    return [...MOTIVOS_INGRESO_BASE, ...motivosIngresoPersonalizados];
  }, [motivosIngresoPersonalizados]);

  const motivosIngresoFiltrados = useMemo(() => {
    if (!busquedaMotivo) return todosMotivosIngreso;
    const term = busquedaMotivo.toLowerCase();
    return todosMotivosIngreso.filter(m => m.toLowerCase().includes(term));
  }, [busquedaMotivo, todosMotivosIngreso]);

  const lotesFiltrados = useMemo(() => {
    let filtrado = state.lotesEnEspera.map(l => ({
      ...l,
      tiempoActual: calculateWaitTime(l.fechaIngresoRH)
    }));
    
    if (filtroBusqueda) {
      const term = filtroBusqueda.toLowerCase();
      filtrado = filtrado.filter(l => 
        l.codigo?.toLowerCase().includes(term) ||
        l.producto?.toLowerCase().includes(term) ||
        l.cliente?.toLowerCase().includes(term)
      );
    }
    
    if (filtroPrioridad !== 'todas') {
      filtrado = filtrado.filter(l => l.prioridad === filtroPrioridad);
    }
    
    return filtrado.sort((a, b) => new Date(b.fechaIngresoRH) - new Date(a.fechaIngresoRH));
  }, [state.lotesEnEspera, filtroBusqueda, filtroPrioridad, state.timerTick]);

  const historialFiltrado = useMemo(() => {
    let filtrado = [...state.historial];
    
    if (filtroBusqueda) {
      const term = filtroBusqueda.toLowerCase();
      filtrado = filtrado.filter(l => 
        l.codigo?.toLowerCase().includes(term) ||
        l.producto?.toLowerCase().includes(term) ||
        l.cliente?.toLowerCase().includes(term)
      );
    }
    
    if (filtroFechaHistorial === 'hoy') {
      const hoy = new Date().toDateString();
      filtrado = filtrado.filter(l => {
        const fecha = l.fechaSalidaRH ? new Date(l.fechaSalidaRH).toDateString() : null;
        return fecha === hoy;
      });
    } else if (filtroFechaHistorial === 'semana') {
      const haceUnaSemana = new Date();
      haceUnaSemana.setDate(haceUnaSemana.getDate() - 7);
      filtrado = filtrado.filter(l => {
        const fecha = l.fechaSalidaRH ? new Date(l.fechaSalidaRH) : null;
        return fecha && fecha >= haceUnaSemana;
      });
    }
    
    if (filtroDestinoHistorial !== 'todos') {
      filtrado = filtrado.filter(l => l.destinoSalida === filtroDestinoHistorial);
    }
    
    return filtrado.sort((a, b) => new Date(b.fechaSalidaRH) - new Date(a.fechaSalidaRH));
  }, [state.historial, filtroBusqueda, filtroFechaHistorial, filtroDestinoHistorial]);

  // Exportaciones
  const exportToExcel = useCallback(() => {
    const data = state.vista === 'cola' ? lotesFiltrados : historialFiltrado;
    const exportData = data.map(l => ({
      'Código': l.codigo || '-',
      'Producto': l.producto || '-',
      'Cliente': l.cliente || '-',
      'Cantidad': l.cantidad || 0,
      'Hora Ingreso': formatHour(l.fechaIngresoRH),
      'Tiempo en RH': formatTime(l.tiempoEnRH || calculateWaitTime(l.fechaIngresoRH)),
      'Motivo Ingreso': l.motivoIngreso || '-',
      'Destino': l.destinoSalida || '-',
      'Motivo Salida': l.motivoSalida || '-',
      'Operador Ingreso': l.operadorIngreso || '-',
      'Operador Salida': l.operadorSalida || '-',
      'Observaciones': l.observacionesIngreso || l.observacionesSalida || '-'
    }));
    
    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Reporte_RH_DEMO');
    const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    saveAs(new Blob([buffer]), `reporte_rh_demo_${new Date().toISOString().split('T')[0]}.xlsx`);
    showNotification('📥 Excel exportado', 'exito');
  }, [state.vista, lotesFiltrados, historialFiltrado, showNotification]);

  const exportToPDF = useCallback(() => {
    const doc = new jsPDF();
    const hoy = new Date().toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
    
    doc.setFontSize(20);
    doc.setTextColor(59, 130, 246);
    doc.text('REPORTE RH - CONTROL DE PERSONAL (DEMO)', 14, 20);
    doc.setFontSize(11);
    doc.setTextColor(100, 116, 139);
    doc.text(`Fecha: ${hoy}`, 14, 30);
    doc.text(`Operador: ${state.operadorActual?.nombre || 'Sistema'}`, 14, 38);
    doc.text(`Total registros: ${historialFiltrado.length}`, 14, 46);
    
    const tableData = historialFiltrado.slice(0, 30).map(l => [
      l.codigo || '-', l.producto || '-',
      formatHour(l.fechaIngresoRH), formatHour(l.fechaSalidaRH),
      formatTime(l.tiempoEnRH || 0), l.destinoSalida || '-', l.motivoSalida || '-'
    ]);
    
    doc.autoTable({
      head: [['Código', 'Producto', 'Ingreso', 'Salida', 'Tiempo', 'Destino', 'Motivo']],
      body: tableData,
      startY: 55,
      styles: { fontSize: 8 },
      headStyles: { fillColor: [59, 130, 246] }
    });
    
    doc.save(`reporte_rh_demo_${new Date().toISOString().split('T')[0]}.pdf`);
    showNotification('📄 PDF exportado', 'exito');
  }, [historialFiltrado, state.operadorActual, showNotification]);

  // Keyboard shortcuts
  useKeyboardShortcuts({
    onEscape: () => {
      if (mostrarModalIngreso) closeModalIngreso();
      if (mostrarModalSalida) closeModalSalida();
      if (mostrarModalDetalle) setMostrarModalDetalle(false);
      if (mostrarModalAgregarMotivo) setMostrarModalAgregarMotivo(false);
    },
    onSlash: () => {
      if (!state.mostrarLogin && !mostrarModalIngreso && !mostrarModalSalida) {
        dispatch({ type: ACTIONS.SET_VISTA, payload: 'escaner' });
        scannerInputRef.current?.focus();
      }
    },
    onCtrlD: () => {
      if (!state.mostrarLogin && state.vista === 'dashboard') {
        exportToPDF();
      }
    }
  });

  // Auto-focus
  useAutoFocus(scannerInputRef, [state.mostrarLogin, state.vista, mostrarModalIngreso, mostrarModalSalida]);

  // Efectos iniciales
  useEffect(() => {
    const init = async () => {
      const savedOp = localStorage.getItem('operadorRHDemo');
      if (savedOp) {
        try {
          const op = JSON.parse(savedOp);
          dispatch({ type: ACTIONS.SET_OPERADOR, payload: op });
          dispatch({ type: ACTIONS.SET_LOGIN, payload: false });
          await refreshAllData();
        } catch { localStorage.removeItem('operadorRHDemo'); }
      }
      dispatch({ type: ACTIONS.SET_LOADING, payload: false });
    };
    init();
    
    const clock = setInterval(() => {
      dispatch({ type: ACTIONS.SET_CURRENT_TIME, payload: new Date() });
    }, 1000);
    
    timerIntervalRef.current = setInterval(() => {
      dispatch({ type: ACTIONS.TICK_TIMER });
    }, 1000);
    
    const refreshInterval = setInterval(() => {
      if (state.operadorActual) refreshAllData();
    }, CONFIG.AUTO_REFRESH_INTERVAL);
    
    return () => {
      clearInterval(clock);
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      clearInterval(refreshInterval);
    };
  }, [refreshAllData]);

  if (state.loading) {
    return (
      <div className="rh-loading">
        <div className="rh-spinner"></div>
        <p>Cargando sistema RH DEMO...</p>
      </div>
    );
  }

  return (
    <div className={`rh-app ${state.modoOscuro ? 'dark' : ''}`}>
      
      {/* BANNER DEMO */}
      <div className="demo-banner" style={{
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        color: 'white',
        padding: '8px 16px',
        textAlign: 'center',
        fontSize: '13px',
        fontWeight: 'bold',
        position: 'sticky',
        top: 0,
        zIndex: 1000,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <span>🎮 MODO DEMO - Datos simulados</span>
        <span>🔄 Actualización automática cada 30 segundos</span>
        <span>💡 Presiona '/' para enfocar escáner</span>
      </div>

      <ToastNotification notification={state.notificacion} />

      {/* HEADER */}
      <header className="rh-topbar">
        <div className="topbar-left">
          <div className="logo animate-fade-in">
            <span>👥</span>
            <div>
              <h1>RH Control</h1>
              <span>Gestión de Personal - DEMO</span>
            </div>
          </div>
          <div className="connection online">
            <span className="dot"></span>
            <span>🟢 DEMO ACTIVA</span>
          </div>
        </div>
        <div className="topbar-center">
          <div className="clock">
            <span className="time">{state.currentTime.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
            <span className="date">{state.currentTime.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
          </div>
        </div>
        <div className="topbar-right">
          <button className="theme-btn" onClick={() => dispatch({ type: ACTIONS.TOGGLE_DARK_MODE })} title="Modo oscuro">
            {state.modoOscuro ? '☀️' : '🌙'}
          </button>
        </div>
      </header>

      {/* LOGIN */}
      {state.mostrarLogin ? (
        <div className="rh-login">
          <div className="login-box animate-scale-in">
            <div className="login-icon">👥</div>
            <h2>Acceso RH - DEMO</h2>
            <p>Ingresa tu código de carnet</p>
            <div className="demo-codes-hint" style={{
              fontSize: '12px',
              background: '#e0e7ff',
              padding: '10px 15px',
              borderRadius: '10px',
              marginBottom: '20px',
              textAlign: 'center'
            }}>
              💡 <strong>Códigos demo:</strong> RH001, RH002, RH003, RH004, RH005
            </div>
            <input
              type="text" 
              className="login-input"
              value={state.codigoOperador}
              onChange={(e) => dispatch({ type: ACTIONS.SET_CODIGO_OPERADOR, payload: e.target.value.toUpperCase() })}
              onKeyPress={(e) => e.key === 'Enter' && handleLogin()}
              placeholder="Ej: RH001" 
              autoFocus
            />
            <button className="login-btn" onClick={handleLogin} disabled={escaneando}>
              {escaneando ? 'Verificando...' : 'Ingresar con Carnet Demo'}
            </button>
            <div className="login-info">
              <span>🎮 Modo demostración - Todos los datos son simulados</span>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* PERFIL */}
          <div className="rh-profile animate-slide-down">
            <div className="profile-info">
              <div className="avatar" style={{ background: state.operadorActual?.color || '#3b82f6' }}>
                {state.operadorActual?.avatar || '👤'}
              </div>
              <div>
                <h3>{state.operadorActual?.nombre}</h3>
                <span>{state.operadorActual?.codigo} • {state.operadorActual?.turno || 'RH'}</span>
                <small>{state.operadorActual?.email}</small>
              </div>
            </div>
            <div className="profile-stats">
              <div className="stat">
                <span className="value">{state.estadisticas.enEspera}</span>
                <span className="label">En espera</span>
              </div>
              <div className="stat">
                <span className="value">{state.estadisticas.ingresosHoy}</span>
                <span className="label">Ingresos hoy</span>
              </div>
              <div className="stat">
                <span className="value">{state.estadisticas.salidasHoy}</span>
                <span className="label">Salidas hoy</span>
              </div>
              <button className="logout-btn" onClick={handleLogout} title="Cerrar sesión">🚪 Salir</button>
            </div>
          </div>

          {/* NAVEGACIÓN */}
          <nav className="rh-nav">
            <button className={`nav-item ${state.vista === 'escaner' ? 'active' : ''}`} 
                    onClick={() => { dispatch({ type: ACTIONS.SET_VISTA, payload: 'escaner' }); setTimeout(() => scannerInputRef.current?.focus(), 100); }}>
              <span>📷</span> Escáner
            </button>
            <button className={`nav-item ${state.vista === 'cola' ? 'active' : ''}`} 
                    onClick={() => dispatch({ type: ACTIONS.SET_VISTA, payload: 'cola' })}>
              <span>⏳</span> Cola 
              {state.lotesEnEspera.length > 0 && <span className="badge pulse">{state.lotesEnEspera.length}</span>}
            </button>
            <button className={`nav-item ${state.vista === 'historial' ? 'active' : ''}`} 
                    onClick={() => dispatch({ type: ACTIONS.SET_VISTA, payload: 'historial' })}>
              <span>📜</span> Historial
            </button>
            <button className={`nav-item ${state.vista === 'dashboard' ? 'active' : ''}`} 
                    onClick={() => dispatch({ type: ACTIONS.SET_VISTA, payload: 'dashboard' })}>
              <span>📊</span> Dashboard
            </button>
          </nav>

          <main className="rh-content">
            
            {/* VISTA ESCÁNER */}
            {state.vista === 'escaner' && (
              <div className="scanner-page">
                <div className={`scanner-card ${animacionEscaneo ? 'pulse' : ''} animate-fade-in`}>
                  <div className="scanner-icon">📷</div>
                  <h2>Escanear Lote</h2>
                  <p>Ingresa el código del lote para registrarlo en RH</p>
                  <div className="scanner-input-box">
                    <span>🔍</span>
                    <input 
                      ref={scannerInputRef} 
                      type="text" 
                      className="escaner-input"
                      value={codigoEscaneado} 
                      onChange={(e) => setCodigoEscaneado(e.target.value.toUpperCase())}
                      onKeyPress={(e) => e.key === 'Enter' && handleScan()}
                      placeholder="Código del lote (Ej: LOTE-001)" 
                      disabled={escaneando} 
                      autoComplete="off"
                    />
                    {codigoEscaneado && <button className="clear-btn" onClick={() => setCodigoEscaneado('')}>✕</button>}
                  </div>
                  <button className="scanner-btn" onClick={handleScan} disabled={!codigoEscaneado || escaneando}>
                    {escaneando ? 'Procesando...' : 'Ingresar Lote'}
                  </button>
                  <div className="scanner-stats-mini">
                    <div><span>⏳</span> {state.estadisticas.enEspera} en espera</div>
                    <div><span>📥</span> {state.estadisticas.ingresosHoy} ingresos hoy</div>
                    <div><span>📤</span> {state.estadisticas.salidasHoy} salidas hoy</div>
                  </div>
                </div>
                <div className="scanner-instructions">
                  <div className="step"><span>1</span> Escanea/Ingresa código</div>
                  <div className="step"><span>2</span> Selecciona motivo</div>
                  <div className="step"><span>3</span> Confirma ingreso</div>
                </div>
                <div className="shortcut-hint">
                  <span>💡 <kbd>/</kbd> para enfocar escáner</span>
                  <span>💡 <kbd>Esc</kbd> para cerrar modales</span>
                </div>
                
                {state.lotesEnEspera.length > 0 && (
                  <div className="recent-ingress animate-slide-up">
                    <h3>📋 Últimos ingresos</h3>
                    <div className="recent-list">
                      {state.lotesEnEspera.slice(0, 5).map(l => (
                        <div key={l.id} className="recent-item" onClick={() => { setLoteSeleccionado(l); setMostrarModalDetalle(true); }}>
                          <div className="recent-left">
                            <span className="code">{l.codigo}</span>
                            <span className="product">{l.producto || 'Pendiente'}</span>
                          </div>
                          <div className="recent-right">
                            <span className="time">{formatHour(l.fechaIngresoRH)}</span>
                            <span className="timer">{formatTime(calculateWaitTime(l.fechaIngresoRH))}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* VISTA COLA */}
            {state.vista === 'cola' && (
              <div className="queue-page animate-fade-in">
                <div className="page-header">
                  <h2>⏳ Cola de Espera RH</h2>
                  <div className="header-actions">
                    <div className="search-box">
                      <span>🔍</span>
                      <input 
                        type="text" 
                        placeholder="Buscar lote, producto o cliente..." 
                        value={filtroBusqueda} 
                        onChange={(e) => setFiltroBusqueda(e.target.value)} 
                      />
                    </div>
                    <select value={filtroPrioridad} onChange={(e) => setFiltroPrioridad(e.target.value)}>
                      <option value="todas">Todas las prioridades</option>
                      <option value="alta">🔴 Alta</option>
                      <option value="media">🟡 Media</option>
                      <option value="baja">🟢 Baja</option>
                    </select>
                    <div className="view-toggle">
                      <button className={`view-btn ${vistaCola === 'grid' ? 'active' : ''}`} onClick={() => setVistaCola('grid')}>📱 Grid</button>
                      <button className={`view-btn ${vistaCola === 'list' ? 'active' : ''}`} onClick={() => setVistaCola('list')}>📋 Lista</button>
                    </div>
                    <button className="export-btn" onClick={exportToExcel}>📥 Excel</button>
                  </div>
                </div>
                
                <div className="queue-stats-bar">
                  <div className="stat-badge"><span>⏳ Total:</span><strong>{lotesFiltrados.length}</strong></div>
                  <div className="stat-badge alta"><span>🔴 Alta:</span><strong>{lotesFiltrados.filter(l => l.prioridad === 'alta').length}</strong></div>
                  <div className="stat-badge media"><span>🟡 Media:</span><strong>{lotesFiltrados.filter(l => l.prioridad === 'media').length}</strong></div>
                  <div className="stat-badge baja"><span>🟢 Baja:</span><strong>{lotesFiltrados.filter(l => l.prioridad === 'baja').length}</strong></div>
                </div>
                
                {lotesFiltrados.length === 0 ? (
                  <div className="empty-state">
                    <span className="empty-icon">📭</span>
                    <p>No hay lotes en espera</p>
                    <span className="empty-sub">Los lotes aparecerán aquí cuando sean escaneados</span>
                  </div>
                ) : vistaCola === 'grid' ? (
                  <div className="queue-grid">
                    {lotesFiltrados.map((lote, idx) => {
                      const tiempo = calculateWaitTime(lote.fechaIngresoRH);
                      const tiempoPorcentaje = Math.min(100, (tiempo / 60) * 100);
                      return (
                        <div key={lote.id} className={`queue-card ${lote.prioridad || 'media'} animate-scale-in`} style={{ animationDelay: `${idx * 0.02}s` }}>
                          <div className="card-top">
                            <span className="code">{lote.codigo}</span>
                            <span className={`priority ${lote.prioridad || 'media'}`}>
                              {getPriorityIcon(lote.prioridad)} {lote.prioridad?.toUpperCase() || 'MEDIA'}
                            </span>
                          </div>
                          <div className="card-body">
                            <h4>{lote.producto || 'Pendiente'}</h4>
                            <div className="info-line"><span>👤 Cliente:</span><strong>{lote.cliente || 'Pendiente'}</strong></div>
                            <div className="info-line"><span>📦 Cantidad:</span><strong>{lote.cantidad?.toLocaleString() || 100} uds</strong></div>
                            <div className="info-line"><span>⏱️ Ingreso:</span><strong>{formatHour(lote.fechaIngresoRH)}</strong></div>
                            <div className="info-line timer-line">
                              <span>⏳ Tiempo espera:</span>
                              <strong className={`timer-value ${tiempo > 30 ? 'warning' : tiempo > 45 ? 'danger' : ''}`}>
                                {formatTime(tiempo)}
                              </strong>
                            </div>
                            <div className="info-line"><span>📋 Motivo:</span><span className="motive-text" title={lote.motivoIngreso}>{lote.motivoIngreso?.substring(0, 30)}...</span></div>
                          </div>
                          <div className="card-footer">
                            <button className="view-btn-mini" onClick={() => { setLoteSeleccionado(lote); setMostrarModalDetalle(true); }}>👁️ Ver</button>
                            <button className="primary" onClick={() => { setLoteSeleccionado(lote); setMostrarModalSalida(true); }}>📤 Enviar</button>
                          </div>
                          <div className="time-bar">
                            <div className="fill" style={{ width: `${tiempoPorcentaje}%`, background: tiempo > 45 ? '#ef4444' : tiempo > 30 ? '#f59e0b' : '#10b981' }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="queue-list">
                    <table className="queue-table">
                      <thead>
                        <tr>
                          <th>Código</th><th>Producto</th><th>Cliente</th><th>Cant.</th><th>Ingreso</th><th>Tiempo</th><th>Motivo</th><th>Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {lotesFiltrados.map(l => {
                          const tiempo = calculateWaitTime(l.fechaIngresoRH);
                          return (
                            <tr key={l.id} className={l.prioridad}>
                              <td className="code">{l.codigo}</td>
                              <td>{l.producto || 'Pendiente'}</td>
                              <td>{l.cliente || 'Pendiente'}</td>
                              <td>{l.cantidad?.toLocaleString() || 100}</td>
                              <td>{formatHour(l.fechaIngresoRH)}</td>
                              <td><span className={`time-badge ${tiempo > 30 ? 'warning' : ''}`}>{formatTime(tiempo)}</span></td>
                              <td className="motive-cell" title={l.motivoIngreso}>{l.motivoIngreso?.substring(0, 25)}...</td>
                              <td>
                                <button className="action-btn" onClick={() => { setLoteSeleccionado(l); setMostrarModalDetalle(true); }} title="Ver detalles">👁️</button>
                                <button className="action-btn primary" onClick={() => { setLoteSeleccionado(l); setMostrarModalSalida(true); }} title="Enviar a área">📤</button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* VISTA HISTORIAL */}
            {state.vista === 'historial' && (
              <div className="history-page animate-fade-in">
                <div className="page-header">
                  <h2>📜 Historial RH</h2>
                  <div className="header-actions">
                    <div className="search-box">
                      <span>🔍</span>
                      <input type="text" placeholder="Buscar..." value={filtroBusqueda} onChange={(e) => setFiltroBusqueda(e.target.value)} />
                    </div>
                    <select value={filtroFechaHistorial} onChange={(e) => setFiltroFechaHistorial(e.target.value)}>
                      <option value="todos">Todos los periodos</option>
                      <option value="hoy">Solo hoy</option>
                      <option value="semana">Última semana</option>
                    </select>
                    <select value={filtroDestinoHistorial} onChange={(e) => setFiltroDestinoHistorial(e.target.value)}>
                      <option value="todos">Todos los destinos</option>
                      {AREAS_SALIDA.map(a => <option key={a.id} value={a.nombre}>{a.icono} {a.nombre}</option>)}
                    </select>
                    <button className="export-btn" onClick={exportToExcel}>📥 Excel</button>
                    <button className="export-btn pdf" onClick={exportToPDF}>📄 PDF</button>
                  </div>
                </div>
                
                <div className="history-stats-bar">
                  <div className="stat-badge"><span>📊 Registros:</span><strong>{historialFiltrado.length}</strong></div>
                  <div className="stat-badge"><span>⏱️ Tiempo promedio:</span><strong>{formatTime(state.estadisticas.tiempoPromedio)}</strong></div>
                  <div className="stat-badge"><span>📦 Total piezas:</span><strong>{historialFiltrado.reduce((sum, l) => sum + (l.cantidad || 0), 0).toLocaleString()}</strong></div>
                </div>
                
                {historialFiltrado.length === 0 ? (
                  <div className="empty-state">
                    <span className="empty-icon">📭</span>
                    <p>No hay registros en el historial</p>
                  </div>
                ) : (
                  <div className="history-table-wrapper">
                    <table className="history-table">
                      <thead>
                        <tr>
                          <th>Código</th><th>Producto</th><th>Ingreso</th><th>Salida</th><th>Tiempo</th><th>Destino</th><th>Motivo</th><th>Operador</th>
                        </tr>
                      </thead>
                      <tbody>
                        {historialFiltrado.map((l, i) => (
                          <tr key={i} className="animate-fade-in" style={{ animationDelay: `${i * 0.01}s` }} 
                              onClick={() => { setLoteSeleccionado(l); setMostrarModalDetalle(true); }}>
                            <td className="code">{l.codigo}</td>
                            <td>{l.producto || '-'}</td>
                            <td>{formatHour(l.fechaIngresoRH)}</td>
                            <td>{formatHour(l.fechaSalidaRH)}</td>
                            <td><span className={`time-badge ${(l.tiempoEnRH || 0) > 30 ? 'warning' : ''}`}>{formatTime(l.tiempoEnRH || 0)}</span></td>
                            <td>{AREAS_SALIDA.find(a => a.nombre === l.destinoSalida)?.icono} {l.destinoSalida || '-'}</td>
                            <td className="motive-cell" title={l.motivoSalida}>{l.motivoSalida?.substring(0, 20)}...</td>
                            <td>{l.operadorSalida || '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* VISTA DASHBOARD */}
            {state.vista === 'dashboard' && (
              <div className="dashboard-page animate-fade-in">
                <div className="dashboard-header">
                  <h2>📊 Dashboard RH</h2>
                  <div>
                    <button className="refresh-btn" onClick={refreshAllData}>🔄 Actualizar</button>
                    <button className="export-btn pdf" onClick={exportToPDF} style={{ marginLeft: 10 }}>📄 PDF</button>
                  </div>
                </div>
                
                <div className="kpi-row">
                  <StatCard icon="⏳" value={state.estadisticas.enEspera} label="En espera" sublabel="Lotes pendientes" />
                  <StatCard icon="📥" value={state.estadisticas.ingresosHoy} label="Ingresos hoy" sublabel="Nuevos lotes" />
                  <StatCard icon="📤" value={state.estadisticas.salidasHoy} label="Salidas hoy" sublabel="Lotes enviados" />
                  <StatCard icon="⏱️" value={formatTime(state.estadisticas.tiempoPromedio)} label="Tiempo promedio" sublabel="Estadía en RH" />
                  <StatCard icon="📦" value={state.estadisticas.totalProcesados?.toLocaleString() || 0} label="Total procesados" sublabel="Histórico" />
                </div>
                
                <div className="daily-stats">
                  <h3>📊 Estadísticas por día</h3>
                  <div className="daily-grid">
                    {state.estadisticasDiarias.map((dia, i) => (
                      <div key={i} className={`daily-card ${new Date(dia.fecha).toDateString() === new Date().toDateString() ? 'today' : ''} animate-scale-in`} style={{ animationDelay: `${i * 0.05}s` }}>
                        <div className="daily-header">
                          <span>{formatDateShort(dia.fecha)}</span>
                          {new Date(dia.fecha).toDateString() === new Date().toDateString() && <span className="today-badge">HOY</span>}
                        </div>
                        <div className="daily-numbers">
                          <div className="num ingresos"><span>📥</span><strong>{dia.ingresos}</strong><small>ingresos</small></div>
                          <div className="num salidas"><span>📤</span><strong>{dia.salidas}</strong><small>salidas</small></div>
                        </div>
                        <div className="daily-bar">
                          <div className="bar-ingresos" style={{ width: `${Math.min(100, (dia.ingresos / 15) * 100)}%` }} />
                          <div className="bar-salidas" style={{ width: `${Math.min(100, (dia.salidas / 15) * 100)}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                
                <div className="destinos-mini">
                  <h3>📍 Destinos frecuentes</h3>
                  <div className="destinos-list">
                    {state.destinosStats.slice(0, 8).map((d, i) => (
                      <div key={i} className="destino-row animate-slide-right" style={{ animationDelay: `${i * 0.05}s` }}>
                        <span className="icon">{d.icono}</span>
                        <span className="name">{d.nombre}</span>
                        <div className="bar-container">
                          <div className="bar" style={{ width: `${(d.cantidad / (state.destinosStats[0]?.cantidad || 1)) * 100}%`, background: d.color }} />
                        </div>
                        <span className="count">{d.cantidad}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </main>
        </>
      )}

      {/* MODAL INGRESO */}
      {mostrarModalIngreso && loteEscaneadoTemp && (
        <div className="modal animate-fade-in" onClick={closeModalIngreso}>
          <div className="modal-box modal-large animate-scale-in" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={closeModalIngreso}>✕</button>
            <div className="modal-icon">📥</div>
            <h3>{loteEscaneadoTemp.esNuevo ? 'Nuevo Lote - Ingresar a RH' : 'Ingresar Lote a RH'}</h3>
            <p className="modal-code">{loteEscaneadoTemp.codigo}</p>
            
            {!loteEscaneadoTemp.esNuevo && (
              <div className="lote-preview">
                <div className="preview-row"><span>📦 Producto:</span> {loteEscaneadoTemp.producto || 'Pendiente'}</div>
                <div className="preview-row"><span>🏢 Cliente:</span> {loteEscaneadoTemp.cliente || 'Pendiente'}</div>
                <div className="preview-row"><span>📊 Cantidad:</span> {loteEscaneadoTemp.cantidad?.toLocaleString() || 100}</div>
              </div>
            )}
            
            <div className="form-group">
              <label>📋 Motivo de ingreso</label>
              <div className="motivo-search">
                <input type="text" placeholder="🔍 Buscar motivo..." value={busquedaMotivo} onChange={(e) => setBusquedaMotivo(e.target.value)} className="motivo-search-input" />
                <button className="btn-add-motivo" onClick={() => setMostrarModalAgregarMotivo(true)} title="Agregar nuevo motivo">➕</button>
              </div>
              <select value={motivoIngreso} onChange={(e) => setMotivoIngreso(e.target.value)} className="modal-select" size={8}>
                {motivosIngresoFiltrados.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            
            <div className="form-group">
              <label>📝 Observaciones</label>
              <textarea rows="3" value={observacionesIngreso} onChange={(e) => setObservacionesIngreso(e.target.value)} 
                        placeholder="Detalles adicionales sobre el motivo de ingreso..." className="modal-textarea" />
            </div>
            
            <div className="modal-actions">
              <button className="btn-cancel" onClick={closeModalIngreso}>Cancelar</button>
              <button className="btn-confirm" onClick={handleConfirmIngreso} disabled={escaneando}>
                {escaneando ? 'Procesando...' : '✅ Confirmar Ingreso'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL AGREGAR MOTIVO */}
      {mostrarModalAgregarMotivo && (
        <div className="modal animate-fade-in" onClick={() => setMostrarModalAgregarMotivo(false)}>
          <div className="modal-box animate-scale-in" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setMostrarModalAgregarMotivo(false)}>✕</button>
            <div className="modal-icon">➕</div>
            <h3>Agregar Nuevo Motivo</h3>
            <p>Ingresa el nuevo motivo de ingreso a RH</p>
            <div className="form-group">
              <label>Nuevo Motivo</label>
              <input type="text" className="modal-input" value={nuevoMotivo} 
                     onChange={(e) => setNuevoMotivo(e.target.value)} 
                     placeholder="Ej: D27 - Nuevo Defecto" autoFocus />
            </div>
            <div className="modal-actions">
              <button className="btn-cancel" onClick={() => setMostrarModalAgregarMotivo(false)}>Cancelar</button>
              <button className="btn-confirm" onClick={handleAgregarMotivo}>✅ Agregar Motivo</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL SALIDA */}
      {mostrarModalSalida && loteSeleccionado && (
        <div className="modal animate-fade-in" onClick={closeModalSalida}>
          <div className="modal-box modal-large animate-scale-in" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={closeModalSalida}>✕</button>
            <div className="modal-icon">📤</div>
            <h3>Enviar Lote a Área</h3>
            <p className="modal-code">{loteSeleccionado.codigo}</p>
            
            <div className="lote-preview">
              <div className="preview-row"><span>📦 Producto:</span> {loteSeleccionado.producto || 'Pendiente'}</div>
              <div className="preview-row"><span>🏢 Cliente:</span> {loteSeleccionado.cliente || 'Pendiente'}</div>
              <div className="preview-row"><span>📊 Cantidad:</span> {loteSeleccionado.cantidad?.toLocaleString() || 100}</div>
              <div className="preview-row highlight"><span>⏱️ Ingreso:</span> {formatHour(loteSeleccionado.fechaIngresoRH)}</div>
              <div className="preview-row highlight"><span>⏳ Tiempo en RH:</span> <strong className="time-highlight">{formatTime(calculateWaitTime(loteSeleccionado.fechaIngresoRH))}</strong></div>
              <div className="preview-row"><span>📋 Motivo ingreso:</span> {loteSeleccionado.motivoIngreso || '-'}</div>
            </div>
            
            <div className="form-group">
              <label>📍 Destino</label>
              <div className="destinos-grid-modal">
                {AREAS_SALIDA.map(d => (
                  <button key={d.id} className={`destino-btn ${destinoSalida?.id === d.id ? 'active' : ''}`} 
                          style={{ '--color': d.color }} onClick={() => setDestinoSalida(d)}>
                    <span className="destino-icon">{d.icono}</span>
                    <span className="destino-name">{d.nombre}</span>
                  </button>
                ))}
              </div>
            </div>
            
            <div className="form-group">
              <label>📋 Motivo de salida</label>
              <select value={motivoSalida} onChange={(e) => setMotivoSalida(e.target.value)} className="modal-select" size={5}>
                {MOTIVOS_SALIDA.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            
            <div className="form-group">
              <label>📝 Observaciones</label>
              <textarea rows="3" value={observacionesSalida} onChange={(e) => setObservacionesSalida(e.target.value)} 
                        placeholder="Instrucciones especiales, notas de calidad, etc..." className="modal-textarea" />
            </div>
            
            <div className="modal-actions">
              <button className="btn-cancel" onClick={closeModalSalida}>Cancelar</button>
              <button className="btn-confirm" onClick={handleConfirmSalida} disabled={escaneando}>
                {escaneando ? 'Procesando...' : '✅ Confirmar Envío'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DETALLE */}
      {mostrarModalDetalle && loteSeleccionado && (
        <div className="modal animate-fade-in" onClick={() => setMostrarModalDetalle(false)}>
          <div className="modal-box animate-scale-in" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setMostrarModalDetalle(false)}>✕</button>
            <div className="modal-icon">📦</div>
            <h3>{loteSeleccionado.codigo}</h3>
            
            <div className="detail-sections">
              <div className="section">
                <h4>📋 Información del Lote</h4>
                <div className="row"><span>Producto:</span> <strong>{loteSeleccionado.producto || 'Pendiente'}</strong></div>
                <div className="row"><span>Cliente:</span> <strong>{loteSeleccionado.cliente || 'Pendiente'}</strong></div>
                <div className="row"><span>Cantidad:</span> <strong>{loteSeleccionado.cantidad?.toLocaleString() || 100} uds</strong></div>
                <div className="row"><span>Prioridad:</span> <span className={`priority-tag ${loteSeleccionado.prioridad || 'media'}`}>
                  {getPriorityIcon(loteSeleccionado.prioridad)} {loteSeleccionado.prioridad?.toUpperCase() || 'MEDIA'}
                </span></div>
              </div>
              
              <div className="section">
                <h4>⏱️ Tiempos en RH</h4>
                <div className="row"><span>Ingreso:</span> <strong>{formatHour(loteSeleccionado.fechaIngresoRH)}</strong></div>
                <div className="row"><span>Fecha ingreso:</span> <strong>{formatDate(loteSeleccionado.fechaIngresoRH)}</strong></div>
                {loteSeleccionado.fechaSalidaRH && (
                  <>
                    <div className="row"><span>Salida:</span> <strong>{formatHour(loteSeleccionado.fechaSalidaRH)}</strong></div>
                    <div className="row"><span>Fecha salida:</span> <strong>{formatDate(loteSeleccionado.fechaSalidaRH)}</strong></div>
                  </>
                )}
                <div className="row"><span>Tiempo total:</span> <strong className="time-highlight">
                  {formatTime(loteSeleccionado.tiempoEnRH || calculateWaitTime(loteSeleccionado.fechaIngresoRH))}
                </strong></div>
                <div className="row"><span>Operador ingreso:</span> <strong>{loteSeleccionado.operadorIngreso || state.operadorActual?.nombre || '-'}</strong></div>
                {loteSeleccionado.operadorSalida && (
                  <div className="row"><span>Operador salida:</span> <strong>{loteSeleccionado.operadorSalida}</strong></div>
                )}
              </div>
              
              <div className="section full-width">
                <h4>📝 Detalles del Proceso</h4>
                <div className="row"><span>Motivo ingreso:</span> <span className="motive-full">{loteSeleccionado.motivoIngreso || '-'}</span></div>
                {loteSeleccionado.observacionesIngreso && (
                  <div className="row-full"><span>Observaciones ingreso:</span><p>{loteSeleccionado.observacionesIngreso}</p></div>
                )}
                {loteSeleccionado.destinoSalida && (
                  <>
                    <div className="row"><span>Destino:</span> {AREAS_SALIDA.find(a => a.nombre === loteSeleccionado.destinoSalida)?.icono} <strong>{loteSeleccionado.destinoSalida}</strong></div>
                    <div className="row"><span>Motivo salida:</span> {loteSeleccionado.motivoSalida || '-'}</div>
                    {loteSeleccionado.observacionesSalida && (
                      <div className="row-full"><span>Observaciones salida:</span><p>{loteSeleccionado.observacionesSalida}</p></div>
                    )}
                  </>
                )}
              </div>
            </div>
            
            <div className="modal-actions">
              <button className="btn-cancel" onClick={() => setMostrarModalDetalle(false)}>Cerrar</button>
              {!loteSeleccionado.destinoSalida && (
                <button className="btn-confirm" onClick={() => { setMostrarModalDetalle(false); setMostrarModalSalida(true); }}>📤 Enviar a Área</button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ReporteRH;