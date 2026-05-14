import React, { useState, useEffect, useRef, useCallback, useMemo, useReducer } from "react";
import "./MaquinasSublimado.css";

// ============================================
// DATOS MOCK PARA DEMO
// ============================================
const STORAGE_KEY = 'sublimado_demo_tiempos';
const STORAGE_HISTORIAL = 'sublimado_demo_historial';

const COLORES_PRIORIDAD = { alta: '#ef4444', media: '#f59e0b', baja: '#10b981' };

const MAQUINAS_PREDETERMINADAS = [
  { id: 1, codigo: 'SUB-001', nombre: 'Sublimadora 1', velocidad: 1800, color: '#3b82f6', estado: 'disponible', temperatura: 85, eficiencia: 92, tinta: 85 },
  { id: 2, codigo: 'SUB-002', nombre: 'Sublimadora 2', velocidad: 1850, color: '#10b981', estado: 'disponible', temperatura: 84, eficiencia: 91, tinta: 82 },
  { id: 3, codigo: 'SUB-003', nombre: 'Sublimadora 3', velocidad: 1900, color: '#f59e0b', estado: 'disponible', temperatura: 86, eficiencia: 90, tinta: 88 },
  { id: 4, codigo: 'SUB-004', nombre: 'Sublimadora 4', velocidad: 1750, color: '#ef4444', estado: 'disponible', temperatura: 83, eficiencia: 89, tinta: 75 },
  { id: 5, codigo: 'SUB-005', nombre: 'Sublimadora 5', velocidad: 2000, color: '#8b5cf6', estado: 'disponible', temperatura: 87, eficiencia: 94, tinta: 90 },
  { id: 6, codigo: 'SUB-006', nombre: 'Sublimadora 6', velocidad: 1700, color: '#ec4899', estado: 'disponible', temperatura: 82, eficiencia: 88, tinta: 78 },
];

const OPERADORES_DEMO = [
  { id: 1, codigo: 'OP-001', nombre: 'Carlos Mendoza', especialidad: 'Sublimación' },
  { id: 2, codigo: 'OP-002', nombre: 'Ana Rodríguez', especialidad: 'Calidad' },
  { id: 3, codigo: 'OP-003', nombre: 'Luis Fernández', especialidad: 'Mantenimiento' },
];

const SUPERVISORES_DEMO = [
  { id: 1, codigo: 'SUP-001', nombre: 'Roberto Díaz', area: 'Sublimado', nivel: 'Senior' },
  { id: 2, codigo: 'SUP-002', nombre: 'Patricia Gómez', area: 'Sublimado', nivel: 'Senior' },
];

const generarLotesPendientesDemo = () => {
  const ahora = new Date();
  return [
    { id: 101, codigo: 'LOTE-001', cliente: 'Gráficas del Norte', producto: 'Camisetas Premium', cantidad: 250, prioridad: 'alta', fechaInicio: new Date(ahora - 2*3600000), observaciones: 'Urgente' },
    { id: 102, codigo: 'LOTE-002', cliente: 'Publicidad Express', producto: 'Tazas Personalizadas', cantidad: 500, prioridad: 'media', fechaInicio: new Date(ahora - 5*3600000), observaciones: 'Envío express' },
    { id: 103, codigo: 'LOTE-003', cliente: 'Diseños Creativos', producto: 'Sudaderas', cantidad: 180, prioridad: 'alta', fechaInicio: new Date(ahora - 1*3600000), observaciones: '' },
    { id: 104, codigo: 'LOTE-004', cliente: 'Impresiones Digitales', producto: 'Lonas', cantidad: 320, prioridad: 'baja', fechaInicio: new Date(ahora - 8*3600000), observaciones: 'Material especial' },
    { id: 105, codigo: 'LOTE-005', cliente: 'Color Solutions', producto: 'Vinilos', cantidad: 95, prioridad: 'media', fechaInicio: new Date(ahora - 3*3600000), observaciones: '' },
    { id: 106, codigo: 'LOTE-006', cliente: 'Packaging Pro', producto: 'Etiquetas', cantidad: 750, prioridad: 'alta', fechaInicio: new Date(ahora - 6*3600000), observaciones: 'Entrega urgente' },
  ];
};

const generarHistorialDemo = () => {
  const hoy = new Date();
  return [
    { id: 1001, loteCodigo: 'LOTE-A1', loteId: 201, maquinaId: 1, maquinaNombre: 'Sublimadora 1', cantidadTotal: 200, cantidadProcesada: 200, fechaInicio: new Date(hoy - 5*3600000), fechaFin: new Date(hoy - 3*3600000), tiempoTotal: 7200, eficiencia: 95, supervisorNombre: 'Roberto Díaz', operadorNombre: 'Carlos Mendoza', destino: 'Calidad' },
    { id: 1002, loteCodigo: 'LOTE-B2', loteId: 202, maquinaId: 2, maquinaNombre: 'Sublimadora 2', cantidadTotal: 350, cantidadProcesada: 345, fechaInicio: new Date(hoy - 6*3600000), fechaFin: new Date(hoy - 4*3600000), tiempoTotal: 5400, eficiencia: 90, supervisorNombre: 'Patricia Gómez', operadorNombre: 'Ana Rodríguez', destino: 'Calidad' },
  ];
};

// ============================================
// REDUCER
// ============================================
const initialState = {
  maquinas: MAQUINAS_PREDETERMINADAS,
  lotesPendientes: [],
  lotesEnProduccion: [],
  historialProduccion: [],
  loading: false,
  ultimaActualizacion: new Date(),
};

function reducer(state, action) {
  switch (action.type) {
    case 'SET_LOADING': return { ...state, loading: action.payload };
    case 'SET_MAQUINAS': return { ...state, maquinas: action.payload };
    case 'SET_LOTES_PENDIENTES': return { ...state, lotesPendientes: action.payload };
    case 'SET_LOTES_EN_PRODUCCION': return { ...state, lotesEnProduccion: action.payload };
    case 'SET_HISTORIAL': return { ...state, historialProduccion: action.payload };
    case 'REMOVE_LOTE_PENDIENTE': return { ...state, lotesPendientes: state.lotesPendientes.filter(l => l.id !== action.payload) };
    case 'ADD_LOTE_PRODUCCION': return { ...state, lotesEnProduccion: [...state.lotesEnProduccion, action.payload] };
    case 'REMOVE_LOTE_PRODUCCION': return { ...state, lotesEnProduccion: state.lotesEnProduccion.filter(l => l.id !== action.payload) };
    case 'UPDATE_MAQUINA_ESTADO': {
      return { ...state, maquinas: state.maquinas.map(m => m.id === action.payload.id ? { ...m, ...action.payload } : m) };
    }
    case 'ADD_TO_HISTORIAL': return { ...state, historialProduccion: [action.payload, ...state.historialProduccion] };
    case 'SET_ULTIMA_ACTUALIZACION': return { ...state, ultimaActualizacion: action.payload };
    default: return state;
  }
}

// ============================================
// COMPONENTE PRINCIPAL
// ============================================
const MaquinasSublimado = () => {
  const [state, dispatch] = useReducer(reducer, initialState);
  const { maquinas, lotesPendientes, lotesEnProduccion, historialProduccion, loading, ultimaActualizacion } = state;

  // Auth
  const [auth, setAuth] = useState(() => {
    const saved = localStorage.getItem('sublimadoAuthDemo');
    return saved ? JSON.parse(saved) : { usuario: null, tipo: null, modo: 'login' };
  });
  const [codigoEscaneado, setCodigoEscaneado] = useState('');
  const [escaneando, setEscaneando] = useState(false);
  const [mensajeError, setMensajeError] = useState('');
  const [mensajeExito, setMensajeExito] = useState('');

  // UI
  const [modoOscuro, setModoOscuro] = useState(false);
  const [filtroEstado, setFiltroEstado] = useState('todas');
  const [busqueda, setBusqueda] = useState('');
  const [tiempoReal, setTiempoReal] = useState(new Date());
  const [notificaciones, setNotificaciones] = useState([]);
  const [vistaLotes, setVistaLotes] = useState('pendientes');
  const [ultimoMovimiento, setUltimoMovimiento] = useState(null);

  // Modales
  const [modalAsignar, setModalAsignar] = useState({ abierto: false, lote: null, supervisor: null });
  const [modalValidar, setModalValidar] = useState({ abierto: false, lote: null, accion: '' });
  const [modalHistorial, setModalHistorial] = useState({ abierto: false, maquina: null });
  const [maquinaSeleccionada, setMaquinaSeleccionada] = useState(null);
  const [operadorSeleccionado, setOperadorSeleccionado] = useState('');
  const [carnetSupervisor, setCarnetSupervisor] = useState('');
  const [observaciones, setObservaciones] = useState('');

  // Cronómetros
  const [tiemposProduccion, setTiemposProduccion] = useState(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; } catch { return {}; }
  });

  const scannerRef = useRef(null);
  const cronometroRef = useRef(null);

  // ============================================
  // UTILITARIAS
  // ============================================
  const mostrarNotificacion = useCallback((mensaje, tipo = 'info') => {
    const id = Date.now();
    setNotificaciones(prev => [...prev.slice(-4), { id, mensaje, tipo }]);
    setTimeout(() => setNotificaciones(prev => prev.filter(n => n.id !== id)), 4000);
  }, []);

  const formatTiempo = (segundos) => {
    if (!segundos || segundos < 0) return '00:00:00';
    const h = Math.floor(segundos / 3600);
    const m = Math.floor((segundos % 3600) / 60);
    const s = segundos % 60;
    return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  };

  const formatTiempoHumano = (segundos) => {
    if (!segundos || segundos < 0) return '0s';
    const h = Math.floor(segundos / 3600);
    const m = Math.floor((segundos % 3600) / 60);
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  };

  const formatNumber = (n) => (n || 0).toLocaleString('es-ES');
  
  const calcularEficiencia = (procesado, total) => {
    if (!total) return 85;
    return Math.min(100, Math.round((procesado / total) * 100));
  };

  // ============================================
  // CARGA DE DATOS
  // ============================================
  const cargarDatos = useCallback(async () => {
    dispatch({ type: 'SET_LOADING', payload: true });
    await new Promise(r => setTimeout(r, 300));
    
    const pendientes = generarLotesPendientesDemo();
    dispatch({ type: 'SET_LOTES_PENDIENTES', payload: pendientes });
    
    const histGuardado = localStorage.getItem(STORAGE_HISTORIAL);
    dispatch({ type: 'SET_HISTORIAL', payload: histGuardado ? JSON.parse(histGuardado) : generarHistorialDemo() });
    
    dispatch({ type: 'SET_ULTIMA_ACTUALIZACION', payload: new Date() });
    dispatch({ type: 'SET_LOADING', payload: false });
  }, []);

  // ============================================
  // LOGIN
  // ============================================
  const handleLogin = useCallback(async (tipo) => {
    if (!codigoEscaneado.trim()) { setMensajeError('⚠️ Ingrese un código válido'); return; }
    setEscaneando(true);
    await new Promise(r => setTimeout(r, 500));
    
    let usuario = null;
    if (tipo === 'supervisor') usuario = SUPERVISORES_DEMO.find(s => s.codigo === codigoEscaneado.toUpperCase());
    else usuario = OPERADORES_DEMO.find(o => o.codigo === codigoEscaneado.toUpperCase());
    
    if (usuario) {
      const authData = { usuario, tipo, modo: tipo };
      setAuth(authData);
      localStorage.setItem('sublimadoAuthDemo', JSON.stringify(authData));
      setMensajeExito(`✅ ¡Bienvenido ${usuario.nombre}!`);
      setTimeout(async () => { await cargarDatos(); setMensajeExito(''); }, 800);
    } else {
      setMensajeError(`❌ Código no válido para ${tipo}`);
    }
    setEscaneando(false);
    setCodigoEscaneado('');
  }, [codigoEscaneado, cargarDatos]);

  // ============================================
  // ESCANEAR LOTE
  // ============================================
  const escanearLote = useCallback((codigo) => {
    if (!codigo || loading) return;
    
    const enProduccion = lotesEnProduccion.find(l => l.loteCodigo === codigo || l.codigo === codigo);
    const pendiente = lotesPendientes.find(l => l.codigo === codigo);
    
    if (enProduccion) {
      setModalValidar({ abierto: true, lote: enProduccion, accion: 'finalizar' });
      setCarnetSupervisor('');
      mostrarNotificacion(`🔐 Valide supervisor para FINALIZAR ${codigo}`, 'info');
    } else if (pendiente) {
      setModalValidar({ abierto: true, lote: pendiente, accion: 'asignar' });
      setCarnetSupervisor('');
      mostrarNotificacion(`🔐 Valide supervisor para ASIGNAR ${codigo}`, 'info');
    } else {
      mostrarNotificacion(`❌ Lote ${codigo} no encontrado`, 'error');
    }
    setCodigoEscaneado('');
    setTimeout(() => scannerRef.current?.focus(), 100);
  }, [loading, lotesEnProduccion, lotesPendientes, mostrarNotificacion]);

  // ============================================
  // VALIDAR SUPERVISOR
  // ============================================
  const validarSupervisorYContinuar = useCallback(async () => {
    const { lote, accion } = modalValidar;
    if (!lote) return;
    if (!carnetSupervisor.trim()) { mostrarNotificacion('❌ Ingrese código de supervisor', 'error'); return; }

    dispatch({ type: 'SET_LOADING', payload: true });
    await new Promise(r => setTimeout(r, 500));
    
    const supervisor = SUPERVISORES_DEMO.find(s => s.codigo === carnetSupervisor.toUpperCase());
    if (!supervisor) {
      mostrarNotificacion('❌ Código de supervisor inválido', 'error');
      dispatch({ type: 'SET_LOADING', payload: false });
      return;
    }
    
    mostrarNotificacion(`✅ Supervisor ${supervisor.nombre} validado`, 'success');
    
    if (accion === 'asignar') {
      setModalValidar({ abierto: false, lote: null, accion: '' });
      setModalAsignar({ abierto: true, lote, supervisor });
    } else {
      setModalValidar({ abierto: false, lote: null, accion: '' });
      await ejecutarFinalizacion(lote, supervisor);
    }
    
    dispatch({ type: 'SET_LOADING', payload: false });
    setCarnetSupervisor('');
  }, [modalValidar, carnetSupervisor, mostrarNotificacion]);

  // ============================================
  // ASIGNAR LOTE A MÁQUINA
  // ============================================
  const asignarLote = useCallback(async () => {
    const { lote, supervisor } = modalAsignar;
    if (!lote || !maquinaSeleccionada) { mostrarNotificacion('❌ Seleccione una máquina', 'error'); return; }

    dispatch({ type: 'SET_LOADING', payload: true });
    await new Promise(r => setTimeout(r, 500));
    
    mostrarNotificacion(`✅ Lote ${lote.codigo} asignado a ${maquinaSeleccionada.nombre}`, 'success');
    
    dispatch({ type: 'REMOVE_LOTE_PENDIENTE', payload: lote.id });
    dispatch({ type: 'UPDATE_MAQUINA_ESTADO', payload: { id: maquinaSeleccionada.id, estado: 'ocupada', lote_actual: lote.codigo } });

    const nuevoId = Date.now();
    setTiemposProduccion(prev => ({
      ...prev,
      [nuevoId]: { tiempoInicio: Date.now(), tiempoAcumulado: 0, maquinaId: maquinaSeleccionada.id, loteCodigo: lote.codigo, fechaInicioReal: new Date().toISOString() }
    }));

    const operador = OPERADORES_DEMO.find(o => o.id === parseInt(operadorSeleccionado));
    
    dispatch({
      type: 'ADD_LOTE_PRODUCCION',
      payload: {
        id: nuevoId, loteId: lote.id, loteCodigo: lote.codigo,
        maquinaId: maquinaSeleccionada.id, maquinaNombre: maquinaSeleccionada.nombre,
        cantidadTotal: lote.cantidad, cantidadProcesada: 0, progreso: 0,
        tiempoTranscurrido: 0, tiempoFormateado: '00:00:00',
        fechaInicio: new Date().toISOString(), estado: 'en_produccion',
        supervisorNombre: supervisor?.nombre, supervisorId: supervisor?.id,
        operadorNombre: operador?.nombre, operadorId: operador?.id,
        observaciones, eficienciaActual: 0
      }
    });
    
    setModalAsignar({ abierto: false, lote: null, supervisor: null });
    setMaquinaSeleccionada(null);
    setOperadorSeleccionado('');
    setObservaciones('');
    
    setUltimoMovimiento({ mensaje: `📌 ${lote.codigo} → ${maquinaSeleccionada.nombre}`, tipo: 'success' });
    setTimeout(() => setUltimoMovimiento(null), 3000);
    
    dispatch({ type: 'SET_LOADING', payload: false });
  }, [modalAsignar, maquinaSeleccionada, operadorSeleccionado, observaciones, mostrarNotificacion]);

  // ============================================
  // FINALIZAR PRODUCCIÓN
  // ============================================
  const ejecutarFinalizacion = useCallback(async (lote, supervisor) => {
    if (!lote) return;
    dispatch({ type: 'SET_LOADING', payload: true });
    await new Promise(r => setTimeout(r, 500));
    
    const cantidadProcesada = lote.cantidadProcesada || Math.floor(lote.cantidadTotal * 0.95);
    const tiempoTotal = lote.tiempoTranscurrido || Math.floor(Math.random() * 7200);
    const eficiencia = calcularEficiencia(cantidadProcesada, lote.cantidadTotal);

    mostrarNotificacion(`✅ ${lote.loteCodigo} FINALIZADO - ${formatTiempoHumano(tiempoTotal)}`, 'success');
    
    setTiemposProduccion(prev => { const n = { ...prev }; delete n[lote.id]; return n; });
    
    dispatch({ type: 'REMOVE_LOTE_PRODUCCION', payload: lote.id });
    if (lote.maquinaId) {
      dispatch({ type: 'UPDATE_MAQUINA_ESTADO', payload: { id: lote.maquinaId, estado: 'disponible', lote_actual: null } });
    }
    
    dispatch({
      type: 'ADD_TO_HISTORIAL',
      payload: {
        id: Date.now(), loteCodigo: lote.loteCodigo, loteId: lote.loteId || lote.id,
        maquinaId: lote.maquinaId, maquinaNombre: lote.maquinaNombre,
        cantidadTotal: lote.cantidadTotal, cantidadProcesada: Math.round(cantidadProcesada),
        fechaInicio: lote.fechaInicio, fechaFin: new Date().toISOString(),
        tiempoTotal, eficiencia,
        supervisorNombre: supervisor?.nombre || lote.supervisorNombre,
        operadorNombre: lote.operadorNombre, destino: 'Calidad'
      }
    });
    
    setUltimoMovimiento({ mensaje: `✅ ${lote.loteCodigo} → Calidad (${formatTiempoHumano(tiempoTotal)})`, tipo: 'success' });
    setTimeout(() => setUltimoMovimiento(null), 3000);
    
    dispatch({ type: 'SET_LOADING', payload: false });
  }, [calcularEficiencia, formatTiempoHumano, mostrarNotificacion]);

  // ============================================
  // CRONÓMETROS
  // ============================================
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tiemposProduccion));
  }, [tiemposProduccion]);

  useEffect(() => {
    if (historialProduccion.length > 0) {
      localStorage.setItem(STORAGE_HISTORIAL, JSON.stringify(historialProduccion.slice(0, 100)));
    }
  }, [historialProduccion]);

  useEffect(() => {
    if (lotesEnProduccion.length > 0) {
      cronometroRef.current = setInterval(() => {
        const ahora = Date.now();
        const nuevosTiempos = { ...tiemposProduccion };
        
        const actualizados = lotesEnProduccion.map(lote => {
          if (!nuevosTiempos[lote.id]) {
            nuevosTiempos[lote.id] = { tiempoInicio: ahora, tiempoAcumulado: 0, maquinaId: lote.maquinaId, loteCodigo: lote.loteCodigo };
          }
          const reg = nuevosTiempos[lote.id];
          const tiempoTotal = reg.tiempoAcumulado + Math.floor((ahora - reg.tiempoInicio) / 1000);
          const maquina = maquinas.find(m => m.id === lote.maquinaId);
          const velocidad = maquina?.velocidad || 100;
          const cantidadProcesada = Math.min(lote.cantidadTotal, Math.floor((tiempoTotal / 3600) * velocidad));
          const progreso = lote.cantidadTotal > 0 ? (cantidadProcesada / lote.cantidadTotal) * 100 : 0;
          
          return {
            ...lote, cantidadProcesada, progreso: Math.min(100, progreso),
            tiempoTranscurrido: tiempoTotal, tiempoFormateado: formatTiempo(tiempoTotal),
            eficienciaActual: calcularEficiencia(cantidadProcesada, lote.cantidadTotal)
          };
        });
        
        setTiemposProduccion(nuevosTiempos);
        dispatch({ type: 'SET_LOTES_EN_PRODUCCION', payload: actualizados });
      }, 500);
    }
    return () => { if (cronometroRef.current) clearInterval(cronometroRef.current); };
  }, [lotesEnProduccion.length]);

  // ============================================
  // EFECTOS
  // ============================================
  useEffect(() => { if (auth.modo !== 'login') cargarDatos(); }, [auth.modo]);
  useEffect(() => { const r = setInterval(() => setTiempoReal(new Date()), 1000); return () => clearInterval(r); }, []);
  useEffect(() => { if (auth.modo !== 'login') { const t = setInterval(cargarDatos, 30000); return () => clearInterval(t); } }, [auth.modo]);

  // ============================================
  // CÁLCULOS
  // ============================================
  const maquinasFiltradas = useMemo(() => {
    let f = [...maquinas];
    if (filtroEstado !== 'todas') f = f.filter(m => m.estado === filtroEstado);
    if (busqueda) f = f.filter(m => m.nombre?.toLowerCase().includes(busqueda.toLowerCase()) || m.codigo?.toLowerCase().includes(busqueda.toLowerCase()));
    return f;
  }, [maquinas, filtroEstado, busqueda]);

  const maquinasDisponibles = useMemo(() => maquinas.filter(m => m.estado === 'disponible'), [maquinas]);
  const maquinasOcupadas = useMemo(() => maquinas.filter(m => m.estado === 'ocupada'), [maquinas]);
  
  const totalProducidoHoy = useMemo(() =>
    historialProduccion.filter(h => h.fechaFin && new Date(h.fechaFin).toDateString() === new Date().toDateString())
      .reduce((s, h) => s + (h.cantidadProcesada || 0), 0), [historialProduccion]
  );

  const cerrarSesion = () => {
    localStorage.removeItem('sublimadoAuthDemo');
    setAuth({ usuario: null, tipo: null, modo: 'login' });
    dispatch({ type: 'SET_LOTES_PENDIENTES', payload: [] });
    dispatch({ type: 'SET_LOTES_EN_PRODUCCION', payload: [] });
  };

  // ============================================
  // LOGIN SCREEN
  // ============================================
  if (auth.modo === 'login') {
    return (
      <div style={{ minHeight: '100vh', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'Inter', system-ui, sans-serif", padding: '20px' }}>
        <div style={{ background: 'white', borderRadius: '24px', padding: '40px', maxWidth: '480px', width: '100%', textAlign: 'center', boxShadow: '0 20px 60px rgba(0,0,0,0.1)' }}>
          <div style={{ fontSize: '56px', marginBottom: '16px' }}>🖨️</div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, marginBottom: '8px' }}>Sublimado</h1>
          <p style={{ color: '#94a3b8', marginBottom: '24px' }}>Control de Máquinas - DEMO</p>
          
          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#64748b', marginBottom: '8px' }}>🔑 Código de Acceso</label>
            <input ref={scannerRef} type="text" value={codigoEscaneado}
              onChange={(e) => setCodigoEscaneado(e.target.value.toUpperCase())}
              onKeyDown={(e) => e.key === 'Enter' && handleLogin('operador')}
              placeholder="CÓDIGO DE CARNET" autoFocus disabled={escaneando}
              style={{ width: '100%', padding: '14px 20px', borderRadius: '12px', border: '2px solid #e2e8f0', fontSize: '16px', textAlign: 'center', outline: 'none' }} />
          </div>
          
          <div style={{ display: 'flex', gap: '12px', marginBottom: '20px' }}>
            <button onClick={() => handleLogin('supervisor')} disabled={escaneando}
              style={{ flex: 1, padding: '14px', borderRadius: '12px', border: 'none', cursor: 'pointer', fontWeight: 700, background: '#8b5cf6', color: 'white', fontSize: '14px' }}>
              👔 SUPERVISOR
            </button>
            <button onClick={() => handleLogin('operador')} disabled={escaneando}
              style={{ flex: 1, padding: '14px', borderRadius: '12px', border: 'none', cursor: 'pointer', fontWeight: 700, background: '#3b82f6', color: 'white', fontSize: '14px' }}>
              🔧 OPERADOR
            </button>
          </div>
          
          <div style={{ background: '#f8fafc', borderRadius: '12px', padding: '16px', marginBottom: '16px', fontSize: '13px' }}>
            <div style={{ fontWeight: 700, marginBottom: '8px' }}>🎮 CÓDIGOS DEMO:</div>
            <div style={{ color: '#64748b' }}>👔 SUP: SUP-001, SUP-002</div>
            <div style={{ color: '#64748b' }}>🔧 OP: OP-001, OP-002, OP-003</div>
          </div>
          
          {mensajeError && <div style={{ padding: '12px', borderRadius: '12px', background: '#fee2e2', color: '#991b1b', fontWeight: 600, marginBottom: '12px' }}>{mensajeError}</div>}
          {mensajeExito && <div style={{ padding: '12px', borderRadius: '12px', background: '#d1fae5', color: '#065f46', fontWeight: 600, marginBottom: '12px' }}>{mensajeExito}</div>}
        </div>
      </div>
    );
  }

  // ============================================
  // RENDER DASHBOARD
  // ============================================
  return (
    <div style={{ minHeight: '100vh', background: modoOscuro ? '#0f172a' : '#f8fafc', color: modoOscuro ? '#e2e8f0' : '#1e293b', fontFamily: "'Inter', system-ui, sans-serif", padding: '20px' }}>
      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }
        
        .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin-bottom: 24px; }
        .kpi-card { background: ${modoOscuro ? '#1e293b' : 'white'}; border-radius: 14px; padding: 16px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; }
        .kpi-icon { font-size: 28px; }
        .kpi-value { font-size: 28px; font-weight: 800; display: block; }
        .kpi-label { font-size: 11px; color: #94a3b8; }
        
        .header-bar { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; margin-bottom: 20px; background: ${modoOscuro ? '#1e293b' : 'white'}; border-radius: 16px; padding: 16px 20px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; }
        .user-info { display: flex; align-items: center; gap: 10px; }
        .user-avatar { width: 44px; height: 44px; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-weight: 700; font-size: 20px; background: #3b82f6; }
        .btn-icon { padding: 10px 14px; border-radius: 10px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; cursor: pointer; background: ${modoOscuro ? '#1e293b' : 'white'}; color: inherit; font-size: 16px; transition: all 0.2s; }
        .btn-icon:hover { background: #3b82f6; color: white; border-color: #3b82f6; }
        
        .scanner-panel { background: ${modoOscuro ? '#1e293b' : 'white'}; border-radius: 16px; padding: 16px 20px; margin-bottom: 20px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
        .scanner-input { flex: 1; padding: 12px 18px; border-radius: 10px; border: 2px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; background: ${modoOscuro ? '#0f172a' : '#f8fafc'}; color: inherit; font-size: 15px; outline: none; min-width: 200px; }
        .scanner-input:focus { border-color: #3b82f6; }
        .btn-scanner { padding: 12px 24px; background: linear-gradient(135deg, #3b82f6, #8b5cf6); color: white; border: none; border-radius: 10px; cursor: pointer; font-weight: 700; font-size: 14px; }
        
        .filter-bar { display: flex; gap: 8px; margin-bottom: 16px; flex-wrap: wrap; }
        .filter-btn { padding: 8px 16px; border-radius: 8px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; cursor: pointer; background: ${modoOscuro ? '#1e293b' : 'white'}; color: inherit; font-size: 12px; font-weight: 600; transition: all 0.2s; }
        .filter-btn.active { background: #3b82f6; color: white; border-color: #3b82f6; }
        .filter-count { background: #e2e8f0; padding: 2px 8px; border-radius: 10px; font-size: 10px; margin-left: 4px; }
        .filter-btn.active .filter-count { background: rgba(255,255,255,0.3); }
        
        .lotes-tabs { display: flex; gap: 4px; margin-bottom: 16px; background: ${modoOscuro ? '#1e293b' : '#e2e8f0'}; padding: 4px; border-radius: 10px; }
        .lotes-tab { padding: 10px 20px; border: none; border-radius: 8px; cursor: pointer; font-weight: 600; font-size: 13px; background: transparent; color: ${modoOscuro ? '#94a3b8' : '#64748b'}; transition: all 0.2s; }
        .lotes-tab.active { background: #3b82f6; color: white; }
        .tab-count { background: rgba(0,0,0,0.15); padding: 2px 8px; border-radius: 8px; font-size: 11px; margin-left: 6px; }
        
        .maquinas-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px; margin-bottom: 24px; }
        .maquina-card { background: ${modoOscuro ? '#1e293b' : 'white'}; border-radius: 16px; padding: 18px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; position: relative; overflow: hidden; }
        .maquina-card.ocupada { border-left: 4px solid #f59e0b; }
        .maquina-card.disponible { border-left: 4px solid #10b981; }
        .card-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
        .maquina-nombre { font-weight: 800; font-size: 15px; }
        .maquina-codigo { font-size: 11px; color: #94a3b8; display: block; }
        .status-badge { padding: 4px 12px; border-radius: 12px; font-size: 11px; font-weight: 600; }
        .status-badge.disponible { background: #d1fae5; color: #065f46; }
        .status-badge.ocupada { background: #fef3c7; color: #92400e; }
        
        .stats-row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 10px 0; font-size: 12px; }
        .stat-item { display: flex; align-items: center; gap: 4px; }
        
        .produccion-info { background: ${modoOscuro ? '#0f172a' : '#f8fafc'}; border-radius: 10px; padding: 12px; margin-top: 10px; }
        .tiempo-display { display: flex; align-items: center; gap: 8px; margin: 8px 0; }
        .tiempo-valor { font-size: 22px; font-weight: 800; font-family: monospace; }
        .progress-bar { height: 6px; background: ${modoOscuro ? '#334155' : '#e2e8f0'}; border-radius: 6px; margin: 8px 0; overflow: hidden; }
        .progress-fill { height: 100%; background: #3b82f6; border-radius: 6px; transition: width 0.5s; }
        .cantidad-info { display: flex; gap: 12px; font-size: 12px; margin: 8px 0; }
        
        .lotes-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 12px; }
        .lote-card { background: ${modoOscuro ? '#1e293b' : 'white'}; border-radius: 14px; padding: 16px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; }
        .lote-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
        .lote-codigo { font-weight: 800; font-size: 14px; }
        .prioridad-badge { padding: 3px 10px; border-radius: 10px; font-size: 10px; font-weight: 700; color: white; }
        .lote-body { font-size: 12px; color: #64748b; display: grid; gap: 4px; margin: 8px 0; }
        .btn-asignar, .btn-finalizar { width: 100%; padding: 8px; margin-top: 8px; border: none; border-radius: 8px; cursor: pointer; font-weight: 600; font-size: 12px; color: white; }
        .btn-asignar { background: linear-gradient(135deg, #3b82f6, #8b5cf6); }
        .btn-finalizar { background: linear-gradient(135deg, #10b981, #059669); }
        .btn-historial { padding: 6px 14px; border: 1px solid #e2e8f0; border-radius: 8px; cursor: pointer; background: transparent; color: inherit; font-size: 11px; }
        
        .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 2000; backdrop-filter: blur(4px); }
        .modal-box { background: white; border-radius: 20px; padding: 28px; max-width: 500px; width: 90%; max-height: 80vh; overflow-y: auto; position: relative; }
        .modal-close { position: absolute; top: 12px; right: 12px; width: 32px; height: 32px; border-radius: 50%; border: none; cursor: pointer; background: #e2e8f0; font-size: 16px; }
        .modal-box h2 { font-size: 20px; margin-bottom: 16px; }
        .form-group { margin-bottom: 14px; }
        .form-group label { display: block; font-size: 12px; font-weight: 600; color: #64748b; margin-bottom: 6px; }
        .form-input { width: 100%; padding: 12px; border-radius: 10px; border: 1px solid #e2e8f0; font-size: 14px; outline: none; }
        .form-input:focus { border-color: #3b82f6; }
        .form-select { width: 100%; padding: 12px; border-radius: 10px; border: 1px solid #e2e8f0; font-size: 14px; background: white; }
        .modal-actions { display: flex; gap: 10px; justify-content: flex-end; margin-top: 20px; }
        .btn-cancel { padding: 10px 20px; border-radius: 10px; border: 1px solid #e2e8f0; cursor: pointer; background: transparent; font-weight: 600; }
        .btn-confirm { padding: 10px 20px; border-radius: 10px; border: none; cursor: pointer; font-weight: 600; background: #3b82f6; color: white; }
        .btn-confirm.success { background: #10b981; }
        .btn-confirm:disabled { opacity: 0.5; cursor: not-allowed; }
        
        .notificaciones { position: fixed; top: 80px; right: 20px; z-index: 1500; display: flex; flex-direction: column; gap: 8px; }
        .notif { padding: 12px 20px; border-radius: 30px; font-weight: 600; font-size: 13px; box-shadow: 0 8px 30px rgba(0,0,0,0.15); animation: slideIn 0.3s ease; display: flex; align-items: center; gap: 8px; color: white; }
        .notif.success { background: #10b981; }
        .notif.error { background: #ef4444; }
        .notif.info { background: #3b82f6; }
        @keyframes slideIn { from { transform: translateX(100px); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
        
        .movimiento-flotante { position: fixed; bottom: 20px; right: 20px; background: linear-gradient(135deg, #3b82f6, #8b5cf6); color: white; padding: 12px 20px; border-radius: 30px; z-index: 1000; animation: slideUp 0.3s ease; font-weight: 500; }
        @keyframes slideUp { from { transform: translateY(100px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
        
        .empty-state { text-align: center; padding: 40px; color: #94a3b8; }
        .empty-icon { font-size: 48px; display: block; margin-bottom: 12px; }
        
        table { width: 100%; border-collapse: collapse; font-size: 12px; }
        th { text-align: left; padding: 10px; background: #f8fafc; border-bottom: 2px solid #e2e8f0; font-size: 10px; text-transform: uppercase; color: #64748b; }
        td { padding: 8px 10px; border-bottom: 1px solid #f1f5f9; }
        
        @media (max-width: 768px) {
          .maquinas-grid, .lotes-grid { grid-template-columns: 1fr; }
        }
      `}</style>

      {/* BANNER DEMO */}
      <div style={{ background: 'linear-gradient(135deg, #667eea, #764ba2)', color: 'white', padding: '8px 16px', borderRadius: '10px', textAlign: 'center', fontWeight: 600, fontSize: '13px', marginBottom: '16px' }}>
        🎯 MODO DEMO · {maquinas.length} máquinas · {lotesPendientes.length} lotes pendientes
      </div>

      {/* NOTIFICACIONES */}
      <div className="notificaciones">
        {notificaciones.map(n => (
          <div key={n.id} className={`notif ${n.tipo}`}>
            <span>{n.tipo === 'success' ? '✅' : n.tipo === 'error' ? '❌' : 'ℹ️'}</span>
            <span>{n.mensaje}</span>
          </div>
        ))}
      </div>

      {/* MOVIMIENTO */}
      {ultimoMovimiento && <div className="movimiento-flotante">{ultimoMovimiento.mensaje}</div>}

      {/* HEADER */}
      <div className="header-bar">
        <div className="user-info">
          <div className="user-avatar">{auth.usuario?.nombre?.charAt(0)}</div>
          <div>
            <div style={{ fontWeight: 700 }}>{auth.usuario?.nombre}</div>
            <div style={{ fontSize: '11px', color: '#94a3b8' }}>{auth.tipo === 'supervisor' ? '👔 Supervisor' : '🔧 Operador'}</div>
          </div>
        </div>
        <div style={{ fontSize: '18px', fontWeight: 700, fontFamily: 'monospace' }}>{tiempoReal.toLocaleTimeString()}</div>
        <div style={{ display: 'flex', gap: '6px' }}>
          <button className="btn-icon" onClick={() => setModoOscuro(!modoOscuro)}>{modoOscuro ? '☀️' : '🌙'}</button>
          <button className="btn-icon" onClick={cerrarSesion}>🚪</button>
        </div>
      </div>

      {/* ESCÁNER */}
      <div className="scanner-panel">
        <span style={{ fontSize: '20px' }}>📷</span>
        <input ref={scannerRef} type="text" className="scanner-input"
          value={codigoEscaneado} onChange={(e) => setCodigoEscaneado(e.target.value.toUpperCase())}
          onKeyDown={(e) => e.key === 'Enter' && escanearLote(codigoEscaneado)}
          placeholder="ESCANEE CÓDIGO DE LOTE..." autoFocus />
        <button className="btn-scanner" onClick={() => escanearLote(codigoEscaneado)} disabled={loading || !codigoEscaneado}>
          ⚡ PROCESAR
        </button>
      </div>
      <div style={{ display: 'flex', gap: '12px', marginBottom: '16px', fontSize: '12px', color: '#94a3b8', paddingLeft: '8px' }}>
        <span>📦 1° Escaneo → Asignar a máquina</span>
        <span>✅ 2° Escaneo → Finalizar producción</span>
      </div>

      {/* KPIs */}
      <div className="kpi-grid">
        {[
          { icon: '🖨️', value: `${maquinasOcupadas.length}/${maquinas.length}`, label: 'Máquinas Activas' },
          { icon: '✅', value: maquinasDisponibles.length, label: 'Disponibles' },
          { icon: '📦', value: formatNumber(totalProducidoHoy), label: 'Prod. Hoy' },
          { icon: '⚡', value: `${Math.round(historialProduccion.reduce((s,h) => s+(h.eficiencia||0),0) / Math.max(historialProduccion.length,1))}%`, label: 'Eficiencia' },
          { icon: '📋', value: lotesEnProduccion.length, label: 'En Proceso' },
          { icon: '💧', value: `${Math.round(maquinas.reduce((s,m) => s+(m.tinta||85),0) / maquinas.length)}%`, label: 'Tinta Prom.' },
        ].map(kpi => (
          <div key={kpi.label} className="kpi-card">
            <span className="kpi-icon">{kpi.icon}</span>
            <span className="kpi-value">{kpi.value}</span>
            <span className="kpi-label">{kpi.label}</span>
          </div>
        ))}
      </div>

      {/* FILTROS */}
      <div className="filter-bar">
        <button className={`filter-btn ${filtroEstado === 'todas' ? 'active' : ''}`} onClick={() => setFiltroEstado('todas')}>
          Todas <span className="filter-count">{maquinas.length}</span>
        </button>
        <button className={`filter-btn ${filtroEstado === 'disponible' ? 'active' : ''}`} onClick={() => setFiltroEstado('disponible')}>
          ✅ Disponibles <span className="filter-count">{maquinasDisponibles.length}</span>
        </button>
        <button className={`filter-btn ${filtroEstado === 'ocupada' ? 'active' : ''}`} onClick={() => setFiltroEstado('ocupada')}>
          ⚡ Ocupadas <span className="filter-count">{maquinasOcupadas.length}</span>
        </button>
        <input type="text" placeholder="🔍 Buscar máquina..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)}
          style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '13px', marginLeft: 'auto', background: modoOscuro ? '#1e293b' : 'white', color: 'inherit' }} />
      </div>

      {/* TABS LOTES */}
      <div className="lotes-tabs">
        <button className={`lotes-tab ${vistaLotes === 'pendientes' ? 'active' : ''}`} onClick={() => setVistaLotes('pendientes')}>
          📋 Buzón <span className="tab-count">{lotesPendientes.length}</span>
        </button>
        <button className={`lotes-tab ${vistaLotes === 'proceso' ? 'active' : ''}`} onClick={() => setVistaLotes('proceso')}>
          ⚙️ Producción <span className="tab-count">{lotesEnProduccion.length}</span>
        </button>
      </div>

      {/* MÁQUINAS */}
      <h3 style={{ marginBottom: '12px' }}>🖨️ Panel de Máquinas</h3>
      <div className="maquinas-grid">
        {maquinasFiltradas.map(m => {
          const prod = lotesEnProduccion.find(p => p.maquinaId === m.id);
          return (
            <div key={m.id} className={`maquina-card ${m.estado}`} style={{ borderTop: `4px solid ${m.color}` }}>
              <div className="card-header">
                <div>
                  <span className="maquina-nombre">{m.nombre}</span>
                  <span className="maquina-codigo">{m.codigo}</span>
                </div>
                <span className={`status-badge ${m.estado}`}>
                  {m.estado === 'ocupada' ? '⚡ Ocupada' : '✅ Disponible'}
                </span>
              </div>
              <div className="stats-row">
                <div className="stat-item">🌡️ {m.temperatura}°C</div>
                <div className="stat-item">⚡ {formatNumber(m.velocidad)} pz/h</div>
                <div className="stat-item">📊 {m.eficiencia}%</div>
                <div className="stat-item">💧 {m.tinta}%</div>
              </div>
              
              {prod && (
                <div className="produccion-info">
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ fontWeight: 700 }}>📦 {prod.loteCodigo}</span>
                    <span style={{ color: '#10b981', fontWeight: 600, fontSize: '12px' }}>Produciendo</span>
                  </div>
                  <div className="tiempo-display">
                    <span>⏱️</span>
                    <span className="tiempo-valor" style={{ color: m.color }}>{prod.tiempoFormateado || '00:00:00'}</span>
                  </div>
                  <div className="progress-bar">
                    <div className="progress-fill" style={{ width: `${Math.min(100, prod.progreso || 0)}%`, background: `linear-gradient(90deg, ${m.color}, ${m.color}88)` }} />
                  </div>
                  <span style={{ fontSize: '11px' }}>{Math.round(prod.progreso || 0)}%</span>
                  <div className="cantidad-info">
                    <span>{formatNumber(prod.cantidadProcesada)} / {formatNumber(prod.cantidadTotal)} pz</span>
                    <span>⚡ {prod.eficienciaActual || 0}%</span>
                  </div>
                  <div style={{ fontSize: '11px', color: '#94a3b8', display: 'flex', gap: '8px' }}>
                    {prod.supervisorNombre && <span>👔 {prod.supervisorNombre}</span>}
                    {prod.operadorNombre && <span>👤 {prod.operadorNombre}</span>}
                  </div>
                </div>
              )}
              
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '10px' }}>
                <button className="btn-historial" onClick={() => setModalHistorial({ abierto: true, maquina: m })}>📋 Historial</button>
                <span style={{ fontSize: '10px', color: '#94a3b8' }}>ID: {m.id}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* BUZÓN PENDIENTES */}
      {vistaLotes === 'pendientes' && (
        <div>
          <h3 style={{ marginBottom: '12px' }}>📋 Buzón de Lotes Pendientes</h3>
          {lotesPendientes.length === 0 ? (
            <div className="empty-state"><span className="empty-icon">📭</span><p>No hay lotes pendientes</p></div>
          ) : (
            <div className="lotes-grid">
              {lotesPendientes.map(l => (
                <div key={l.id} className="lote-card">
                  <div className="lote-header">
                    <span className="lote-codigo">{l.codigo}</span>
                    <span className="prioridad-badge" style={{ background: COLORES_PRIORIDAD[l.prioridad] }}>
                      {l.prioridad === 'alta' ? '🔴 ALTA' : l.prioridad === 'media' ? '🟡 MEDIA' : '🟢 BAJA'}
                    </span>
                  </div>
                  <div className="lote-body">
                    <span>🏢 {l.cliente}</span>
                    <span>📦 {l.producto}</span>
                    <span>📊 {formatNumber(l.cantidad)} uds</span>
                    {l.observaciones && <span>📝 {l.observaciones}</span>}
                  </div>
                  <button className="btn-asignar" onClick={() => escanearLote(l.codigo)}>📌 ASIGNAR A MÁQUINA</button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* PRODUCCIÓN ACTIVA */}
      {vistaLotes === 'proceso' && (
        <div>
          <h3 style={{ marginBottom: '12px' }}>⚙️ Producción Activa</h3>
          {lotesEnProduccion.length === 0 ? (
            <div className="empty-state"><span className="empty-icon">⚙️</span><p>No hay producción activa</p></div>
          ) : (
            <div className="lotes-grid">
              {lotesEnProduccion.map(p => (
                <div key={p.id} className="lote-card" style={{ borderLeft: '3px solid #3b82f6' }}>
                  <div className="lote-header">
                    <span className="lote-codigo">{p.loteCodigo}</span>
                    <span style={{ background: '#dbeafe', color: '#1e40af', padding: '3px 10px', borderRadius: '10px', fontSize: '10px', fontWeight: 700 }}>⚡ PRODUCIENDO</span>
                  </div>
                  <div className="lote-body">
                    <span>🖨️ {p.maquinaNombre}</span>
                    <span>👔 {p.supervisorNombre || '-'} | 👤 {p.operadorNombre || '-'}</span>
                    <span>📦 {formatNumber(p.cantidadProcesada)} / {formatNumber(p.cantidadTotal)} pz</span>
                    <span>⏱️ {p.tiempoFormateado || '00:00:00'}</span>
                    <div className="progress-bar" style={{ margin: '6px 0' }}>
                      <div className="progress-fill" style={{ width: `${Math.max(1, p.progreso || 0)}%` }} />
                    </div>
                    <span style={{ fontSize: '11px' }}>{Math.round(p.progreso || 0)}%</span>
                  </div>
                  <button className="btn-finalizar" onClick={() => escanearLote(p.loteCodigo)}>✅ FINALIZAR PRODUCCIÓN</button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MODAL VALIDAR SUPERVISOR */}
      {modalValidar.abierto && (
        <div className="modal-overlay" onClick={() => setModalValidar({ abierto: false, lote: null, accion: '' })}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setModalValidar({ abierto: false, lote: null, accion: '' })}>✕</button>
            <h2>🔐 Validación de Supervisor</h2>
            <div style={{ marginBottom: '16px', padding: '10px', background: '#f8fafc', borderRadius: '8px' }}>
              <p><strong>📦 Lote:</strong> {modalValidar.lote?.loteCodigo || modalValidar.lote?.codigo}</p>
              <p><strong>🎯 Acción:</strong> <span style={{ color: modalValidar.accion === 'finalizar' ? '#ef4444' : '#10b981', fontWeight: 600 }}>
                {modalValidar.accion === 'asignar' ? '📌 Asignar a máquina' : '✅ Finalizar producción'}</span></p>
            </div>
            <div className="form-group">
              <label>🔑 Código de Supervisor</label>
              <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '6px' }}>💡 Códigos demo: SUP-001, SUP-002</div>
              <input className="form-input" type="text" value={carnetSupervisor}
                onChange={(e) => setCarnetSupervisor(e.target.value.toUpperCase())}
                onKeyDown={(e) => e.key === 'Enter' && validarSupervisorYContinuar()}
                placeholder="CÓDIGO DE SUPERVISOR" autoFocus />
            </div>
            <div className="modal-actions">
              <button className="btn-cancel" onClick={() => setModalValidar({ abierto: false, lote: null, accion: '' })}>Cancelar</button>
              <button className="btn-confirm" onClick={validarSupervisorYContinuar}>✅ Validar</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ASIGNAR */}
      {modalAsignar.abierto && modalAsignar.lote && (
        <div className="modal-overlay" onClick={() => setModalAsignar({ abierto: false, lote: null, supervisor: null })}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setModalAsignar({ abierto: false, lote: null, supervisor: null })}>✕</button>
            <h2>📌 Asignar Lote a Máquina</h2>
            <div style={{ marginBottom: '16px', padding: '10px', background: '#f8fafc', borderRadius: '8px' }}>
              <p><strong>📦 Lote:</strong> {modalAsignar.lote.codigo}</p>
              <p><strong>🏢 Cliente:</strong> {modalAsignar.lote.cliente}</p>
              <p><strong>📊 Cantidad:</strong> {formatNumber(modalAsignar.lote.cantidad)} uds</p>
              <p><strong>👔 Supervisor:</strong> {modalAsignar.supervisor?.nombre}</p>
            </div>
            <div className="form-group">
              <label>🖨️ Máquina Disponible</label>
              <select className="form-select" value={maquinaSeleccionada?.id || ''}
                onChange={(e) => setMaquinaSeleccionada(maquinas.find(m => m.id === parseInt(e.target.value)))}>
                <option value="">-- SELECCIONE --</option>
                {maquinasDisponibles.map(m => (
                  <option key={m.id} value={m.id}>{m.nombre} ({m.codigo}) - {m.velocidad} pz/h</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>👤 Operador (opcional)</label>
              <select className="form-select" value={operadorSeleccionado} onChange={(e) => setOperadorSeleccionado(e.target.value)}>
                <option value="">-- Sin operador --</option>
                {OPERADORES_DEMO.map(o => <option key={o.id} value={o.id}>{o.nombre} ({o.codigo})</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>📝 Observaciones</label>
              <textarea className="form-input" rows="2" value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)} placeholder="Notas..." />
            </div>
            <div className="modal-actions">
              <button className="btn-cancel" onClick={() => setModalAsignar({ abierto: false, lote: null, supervisor: null })}>Cancelar</button>
              <button className="btn-confirm" onClick={asignarLote} disabled={!maquinaSeleccionada}>✅ ASIGNAR</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL HISTORIAL */}
      {modalHistorial.abierto && modalHistorial.maquina && (
        <div className="modal-overlay" onClick={() => setModalHistorial({ abierto: false, maquina: null })}>
          <div className="modal-box" style={{ maxWidth: '700px' }} onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setModalHistorial({ abierto: false, maquina: null })}>✕</button>
            <h2>📋 {modalHistorial.maquina.nombre}</h2>
            <div style={{ display: 'flex', gap: '16px', margin: '12px 0', flexWrap: 'wrap' }}>
              {[
                { icon: '📦', label: 'Total', value: formatNumber(historialProduccion.filter(h => h.maquinaId === modalHistorial.maquina.id).reduce((s, h) => s + (h.cantidadProcesada || 0), 0)) + ' pz' },
                { icon: '🔄', label: 'Lotes', value: historialProduccion.filter(h => h.maquinaId === modalHistorial.maquina.id).length },
                { icon: '⚡', label: 'Efic.', value: `${Math.round(historialProduccion.filter(h => h.maquinaId === modalHistorial.maquina.id).reduce((s, h) => s + (h.eficiencia || 0), 0) / Math.max(historialProduccion.filter(h => h.maquinaId === modalHistorial.maquina.id).length, 1))}%` },
              ].map(s => (
                <div key={s.label} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#f8fafc', padding: '10px', borderRadius: '10px' }}>
                  <span>{s.icon}</span>
                  <div><span style={{ fontSize: '10px', color: '#94a3b8', display: 'block' }}>{s.label}</span><strong style={{ fontSize: '14px' }}>{s.value}</strong></div>
                </div>
              ))}
            </div>
            <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
              <table>
                <thead><tr><th>Lote</th><th>Cantidad</th><th>Inicio</th><th>Fin</th><th>Tiempo</th><th>Efic.</th><th>Destino</th></tr></thead>
                <tbody>
                  {historialProduccion.filter(h => h.maquinaId === modalHistorial.maquina.id).map(h => (
                    <tr key={h.id}>
                      <td><strong>{h.loteCodigo}</strong></td>
                      <td>{formatNumber(h.cantidadProcesada)}/{formatNumber(h.cantidadTotal)}</td>
                      <td>{new Date(h.fechaInicio).toLocaleTimeString()}</td>
                      <td>{new Date(h.fechaFin).toLocaleTimeString()}</td>
                      <td>{formatTiempoHumano(h.tiempoTotal)}</td>
                      <td>{h.eficiencia}%</td>
                      <td>{h.destino}</td>
                    </tr>
                  ))}
                  {historialProduccion.filter(h => h.maquinaId === modalHistorial.maquina.id).length === 0 && (
                    <tr><td colSpan="7" style={{ textAlign: 'center', color: '#94a3b8', padding: '20px' }}>Sin registros</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MaquinasSublimado;