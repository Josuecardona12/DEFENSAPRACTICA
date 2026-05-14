import React, { useState, useEffect, useRef, useMemo, useCallback, useReducer } from 'react';
import './BuzonDiseno.css';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

// ============================================
// DATOS DEMO
// ============================================
const DEMO_DISENADORES = [
  { id: 1, codigo: 'NHA25036', nombre: 'Carlos Mendoza', avatar: 'CM', color: '#3b82f6', especialidad: 'Diseño Textil', email: 'carlos@tegra.com' },
  { id: 2, codigo: 'DIS002', nombre: 'Ana Rodríguez', avatar: 'AR', color: '#8b5cf6', especialidad: 'Ilustración Digital', email: 'ana@tegra.com' },
  { id: 3, codigo: 'DIS003', nombre: 'Pedro López', avatar: 'PL', color: '#f59e0b', especialidad: 'Diseño Gráfico', email: 'pedro@tegra.com' },
];

const generarLotesDemo = () => {
  const ahora = new Date();
  return {
    publicos: [
      { id: 101, codigo: 'LOT-201', producto: 'Camiseta Selección', cliente: 'Federación Deportiva', cantidad: 500, prioridad: 'alta', fechaInicio: new Date(ahora - 2*3600000).toISOString(), areaActual: 'Diseño', estado: 'pendiente' },
      { id: 102, codigo: 'LOT-202', producto: 'Taza Promocional', cliente: 'Empresa ABC', cantidad: 1000, prioridad: 'media', fechaInicio: new Date(ahora - 4*3600000).toISOString(), areaActual: 'Diseño', estado: 'pendiente' },
      { id: 103, codigo: 'LOT-203', producto: 'Lona Evento', cliente: 'Conciertos MX', cantidad: 25, prioridad: 'alta', fechaInicio: new Date(ahora - 1*3600000).toISOString(), areaActual: 'Diseño', estado: 'pendiente' },
      { id: 104, codigo: 'LOT-204', producto: 'Gorra Corporativa', cliente: 'Tech Solutions', cantidad: 300, prioridad: 'baja', fechaInicio: new Date(ahora - 6*3600000).toISOString(), areaActual: 'Diseño', estado: 'pendiente' },
      { id: 105, codigo: 'LOT-205', producto: 'Playera Running', cliente: 'Maratón CDMX', cantidad: 2000, prioridad: 'alta', fechaInicio: new Date(ahora - 3*3600000).toISOString(), areaActual: 'Diseño', estado: 'pendiente' },
      { id: 106, codigo: 'LOT-206', producto: 'Mousepad Gaming', cliente: 'GameZone', cantidad: 450, prioridad: 'media', fechaInicio: new Date(ahora - 5*3600000).toISOString(), areaActual: 'Diseño', estado: 'pendiente' },
    ],
    privados: {
      1: [
        { id: 201, codigo: 'LOT-301', producto: 'Jersey Personalizado', cliente: 'VIP Clientes', cantidad: 50, prioridad: 'alta', fechaInicio: new Date(ahora - 1*3600000).toISOString(), areaActual: 'Diseño', estado: 'asignado' },
        { id: 202, codigo: 'LOT-302', producto: 'Edición Limitada', cliente: 'Coleccionistas', cantidad: 100, prioridad: 'media', fechaInicio: new Date(ahora - 2*3600000).toISOString(), areaActual: 'Diseño', estado: 'asignado' },
      ],
      2: [
        { id: 203, codigo: 'LOT-303', producto: 'Ilustración Digital', cliente: 'Editorial Sur', cantidad: 300, prioridad: 'alta', fechaInicio: new Date(ahora - 3*3600000).toISOString(), areaActual: 'Diseño', estado: 'asignado' },
      ],
      3: [
        { id: 204, codigo: 'LOT-304', producto: 'Banner Web', cliente: 'E-Commerce Pro', cantidad: 50, prioridad: 'media', fechaInicio: new Date(ahora - 1*3600000).toISOString(), areaActual: 'Diseño', estado: 'asignado' },
        { id: 205, codigo: 'LOT-305', producto: 'Catálogo 2026', cliente: 'Retail Plus', cantidad: 500, prioridad: 'alta', fechaInicio: new Date(ahora - 4*3600000).toISOString(), areaActual: 'Diseño', estado: 'asignado' },
      ],
    },
    misLotes: {
      1: [
        { id: 301, codigo: 'LOT-401', producto: 'Uniforme Escolar', cliente: 'Colegio Bilingüe', cantidad: 800, prioridad: 'alta', fechaInicio: new Date(ahora - 4*3600000).toISOString(), fechaAsignacion: new Date(ahora - 3*3600000).toISOString(), tiempoReal: 45, estado: 'en_proceso' },
        { id: 302, codigo: 'LOT-402', producto: 'Bolsa Reutilizable', cliente: 'EcoMarket', cantidad: 2000, prioridad: 'media', fechaInicio: new Date(ahora - 6*3600000).toISOString(), fechaAsignacion: new Date(ahora - 4*3600000).toISOString(), tiempoReal: 120, estado: 'en_proceso' },
      ],
      2: [
        { id: 303, codigo: 'LOT-403', producto: 'Poster Artístico', cliente: 'Galería Moderna', cantidad: 150, prioridad: 'alta', fechaInicio: new Date(ahora - 2*3600000).toISOString(), fechaAsignacion: new Date(ahora - 1*3600000).toISOString(), tiempoReal: 30, estado: 'en_proceso' },
      ],
      3: [],
    },
    historial: {
      1: [
        { id: 401, codigo: 'LOT-501', producto: 'Camiseta Retro', cliente: 'Vintage Store', cantidad: 300, prioridad: 'media', fechaInicio: '2026-05-10T08:00:00', fechaAsignacion: '2026-05-10T08:30:00', fechaFin: '2026-05-10T10:45:00', tiempoReal: 135, estado: 'completado', areaActual: 'Calidad' },
        { id: 402, codigo: 'LOT-502', producto: 'Gorra Snapback', cliente: 'Urban Wear', cantidad: 500, prioridad: 'alta', fechaInicio: '2026-05-09T14:00:00', fechaAsignacion: '2026-05-09T15:00:00', fechaFin: '2026-05-09T17:30:00', tiempoReal: 150, estado: 'completado', areaActual: 'Calidad' },
        { id: 403, codigo: 'LOT-503', producto: 'Mochila Sublimada', cliente: 'School Plus', cantidad: 200, prioridad: 'baja', fechaInicio: '2026-05-08T10:00:00', fechaAsignacion: '2026-05-08T10:30:00', fechaFin: '2026-05-08T13:00:00', tiempoReal: 150, estado: 'completado', areaActual: 'Calidad' },
      ],
      2: [
        { id: 404, codigo: 'LOT-504', producto: 'Tarjetas Presentación', cliente: 'Corp Office', cantidad: 1000, prioridad: 'media', fechaInicio: '2026-05-10T09:00:00', fechaAsignacion: '2026-05-10T09:30:00', fechaFin: '2026-05-10T11:00:00', tiempoReal: 90, estado: 'completado', areaActual: 'Calidad' },
      ],
      3: [
        { id: 405, codigo: 'LOT-505', producto: 'Flyer Promocional', cliente: 'Eventos Fest', cantidad: 5000, prioridad: 'alta', fechaInicio: '2026-05-11T08:00:00', fechaAsignacion: '2026-05-11T08:30:00', fechaFin: '2026-05-11T12:00:00', tiempoReal: 210, estado: 'completado', areaActual: 'Calidad' },
      ],
    }
  };
};

const DEMO_DATA = generarLotesDemo();

// ============================================
// REDUCER
// ============================================
const initialState = {
  lotesPublicos: [],
  lotesPrivados: [],
  misLotes: [],
  historial: [],
  estadisticas: { totalTomados: 0, totalCompletados: 0, tiempoPromedio: 0, eficiencia: 0, pendientesPublicos: 0, pendientesPrivados: 0 },
  loading: false,
  error: null,
};

function buzonReducer(state, action) {
  switch (action.type) {
    case 'SET_LOTES_PUBLICOS': return { ...state, lotesPublicos: action.payload };
    case 'REMOVE_LOTE_PUBLICO': return { ...state, lotesPublicos: state.lotesPublicos.filter(l => l.id !== action.payload) };
    case 'SET_LOTES_PRIVADOS': return { ...state, lotesPrivados: action.payload };
    case 'REMOVE_LOTE_PRIVADO': return { ...state, lotesPrivados: state.lotesPrivados.filter(l => l.id !== action.payload) };
    case 'SET_MIS_LOTES': return { ...state, misLotes: action.payload };
    case 'ADD_MIS_LOTES': return { ...state, misLotes: [...state.misLotes, action.payload] };
    case 'REMOVE_MIS_LOTES': return { ...state, misLotes: state.misLotes.filter(l => l.id !== action.payload) };
    case 'SET_HISTORIAL': return { ...state, historial: action.payload };
    case 'ADD_HISTORIAL': return { ...state, historial: [...state.historial, action.payload] };
    case 'SET_ESTADISTICAS': return { ...state, estadisticas: { ...state.estadisticas, ...action.payload } };
    case 'SET_LOADING': return { ...state, loading: action.payload };
    case 'SET_ERROR': return { ...state, error: action.payload };
    default: return state;
  }
}

const BuzonGeneral = () => {
  const [state, dispatch] = useReducer(buzonReducer, initialState);
  const { lotesPublicos, lotesPrivados, misLotes, historial, estadisticas, loading, error } = state;

  const [disenadorActual, setDisenadorActual] = useState(null);
  const [codigoDisenador, setCodigoDisenador] = useState('');
  const [codigoValidacion, setCodigoValidacion] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [tipoMensaje, setTipoMensaje] = useState('info');
  const [vistaActiva, setVistaActiva] = useState('buzon-publico');
  const [modoOscuro, setModoOscuro] = useState(false);
  const [vista, setVista] = useState('grid');
  const [busqueda, setBusqueda] = useState('');
  const [filtroPrioridad, setFiltroPrioridad] = useState('todas');
  const [mostrarEstadisticas, setMostrarEstadisticas] = useState(false);
  const [showModalValidar, setShowModalValidar] = useState(false);
  const [showModalFinalizar, setShowModalFinalizar] = useState(false);
  const [loteParaTomar, setLoteParaTomar] = useState(null);
  const [loteParaFinalizar, setLoteParaFinalizar] = useState(null);
  const [origenLote, setOrigenLote] = useState(null);
  const [notificacionesLlegada, setNotificacionesLlegada] = useState([]);
  const [ultimoMovimiento, setUltimoMovimiento] = useState(null);

  const mostrarMensaje = useCallback((texto, tipo = 'info') => {
    setMensaje(texto);
    setTipoMensaje(tipo);
    setTimeout(() => setMensaje(''), 4000);
  }, []);

  // ============================================
  // CARGAR DATOS DEMO
  // ============================================
  const cargarDatosDemo = useCallback((disenadorId) => {
    dispatch({ type: 'SET_LOADING', payload: true });
    
    setTimeout(() => {
      const publicos = DEMO_DATA.publicos;
      const privados = DEMO_DATA.privados[disenadorId] || [];
      const misLotesData = DEMO_DATA.misLotes[disenadorId] || [];
      const historialData = DEMO_DATA.historial[disenadorId] || [];
      
      dispatch({ type: 'SET_LOTES_PUBLICOS', payload: publicos });
      dispatch({ type: 'SET_LOTES_PRIVADOS', payload: privados });
      dispatch({ type: 'SET_MIS_LOTES', payload: misLotesData });
      dispatch({ type: 'SET_HISTORIAL', payload: historialData });
      
      dispatch({
        type: 'SET_ESTADISTICAS',
        payload: {
          totalTomados: misLotesData.length,
          totalCompletados: historialData.length,
          tiempoPromedio: historialData.length > 0 ? Math.round(historialData.reduce((s, l) => s + (l.tiempoReal || 0), 0) / historialData.length) : 0,
          eficiencia: historialData.length > 0 ? Math.round((historialData.length / (historialData.length + misLotesData.length || 1)) * 100) : 0,
          pendientesPublicos: publicos.length,
          pendientesPrivados: privados.length
        }
      });
      
      dispatch({ type: 'SET_LOADING', payload: false });
    }, 500);
  }, []);

  // ============================================
  // LOGIN DEMO
  // ============================================
  const loginDisenador = useCallback(async (codigo) => {
    dispatch({ type: 'SET_LOADING', payload: true });
    
    await new Promise(resolve => setTimeout(resolve, 600));
    
    const disenador = DEMO_DISENADORES.find(d => d.codigo === codigo.toUpperCase());
    
    if (disenador) {
      setDisenadorActual(disenador);
      localStorage.setItem('disenador', JSON.stringify(disenador));
      cargarDatosDemo(disenador.id);
      mostrarMensaje(`✅ Bienvenido ${disenador.nombre}`, 'exito');
    } else {
      mostrarMensaje('❌ Código no válido. Usa: NHA25036, DIS002, DIS003', 'error');
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, [cargarDatosDemo, mostrarMensaje]);

  // ============================================
  // CERRAR SESIÓN
  // ============================================
  const cerrarSesion = useCallback(() => {
    setDisenadorActual(null);
    dispatch({ type: 'SET_LOTES_PUBLICOS', payload: [] });
    dispatch({ type: 'SET_LOTES_PRIVADOS', payload: [] });
    dispatch({ type: 'SET_MIS_LOTES', payload: [] });
    dispatch({ type: 'SET_HISTORIAL', payload: [] });
    setVistaActiva('buzon-publico');
    localStorage.removeItem('disenador');
    setCodigoDisenador('');
  }, []);

  // ============================================
  // TOMAR LOTE
  // ============================================
  const tomarLote = useCallback((lote, origen) => {
    if (!disenadorActual) return;
    setLoteParaTomar(lote);
    setOrigenLote(origen);
    setShowModalValidar(true);
    setCodigoValidacion('');
  }, [disenadorActual]);

  const validarYTomalLote = useCallback(() => {
    if (!loteParaTomar || !disenadorActual) return;
    
    if (codigoValidacion.toUpperCase() !== disenadorActual.codigo) {
      mostrarMensaje(`❌ Código incorrecto. Tu código es: ${disenadorActual.codigo}`, 'error');
      return;
    }
    
    dispatch({ type: 'SET_LOADING', payload: true });
    
    setTimeout(() => {
      const loteTomado = {
        ...loteParaTomar,
        fechaAsignacion: new Date().toISOString(),
        tiempoReal: 0,
        estado: 'en_proceso'
      };
      
      if (origenLote === 'publico') {
        dispatch({ type: 'REMOVE_LOTE_PUBLICO', payload: loteParaTomar.id });
      } else {
        dispatch({ type: 'REMOVE_LOTE_PRIVADO', payload: loteParaTomar.id });
      }
      
      dispatch({ type: 'ADD_MIS_LOTES', payload: loteTomado });
      
      dispatch({
        type: 'SET_ESTADISTICAS',
        payload: {
          totalTomados: estadisticas.totalTomados + 1,
          pendientesPublicos: origenLote === 'publico' ? estadisticas.pendientesPublicos - 1 : estadisticas.pendientesPublicos,
          pendientesPrivados: origenLote === 'privado' ? estadisticas.pendientesPrivados - 1 : estadisticas.pendientesPrivados
        }
      });
      
      setUltimoMovimiento({ lote: loteParaTomar.codigo, accion: 'tomado', origen: origenLote });
      setTimeout(() => setUltimoMovimiento(null), 3000);
      
      mostrarMensaje(`✅ Lote ${loteParaTomar.codigo} tomado del buzón ${origenLote === 'publico' ? 'Público' : 'Privado'}`, 'exito');
      
      dispatch({ type: 'SET_LOADING', payload: false });
      setShowModalValidar(false);
      setLoteParaTomar(null);
      setOrigenLote(null);
      setCodigoValidacion('');
    }, 400);
  }, [loteParaTomar, codigoValidacion, disenadorActual, origenLote, estadisticas, mostrarMensaje]);

  // ============================================
  // FINALIZAR LOTE
  // ============================================
  const finalizarLote = useCallback((lote) => {
    setLoteParaFinalizar(lote);
    setShowModalFinalizar(true);
  }, []);

  const confirmarFinalizarLote = useCallback(() => {
    if (!loteParaFinalizar) return;
    
    dispatch({ type: 'SET_LOADING', payload: true });
    
    setTimeout(() => {
      const tiempoTranscurrido = Math.floor((Date.now() - new Date(loteParaFinalizar.fechaAsignacion).getTime()) / 60000);
      const loteFinalizado = {
        ...loteParaFinalizar,
        tiempoReal: tiempoTranscurrido,
        fechaFin: new Date().toISOString(),
        estado: 'completado',
        areaActual: 'Calidad'
      };
      
      dispatch({ type: 'REMOVE_MIS_LOTES', payload: loteParaFinalizar.id });
      dispatch({ type: 'ADD_HISTORIAL', payload: loteFinalizado });
      
      dispatch({
        type: 'SET_ESTADISTICAS',
        payload: {
          totalTomados: Math.max(0, estadisticas.totalTomados - 1),
          totalCompletados: estadisticas.totalCompletados + 1
        }
      });
      
      setUltimoMovimiento({ lote: loteParaFinalizar.codigo, accion: 'finalizado', destino: 'Calidad' });
      setTimeout(() => setUltimoMovimiento(null), 3000);
      
      mostrarMensaje(`🎉 Lote ${loteParaFinalizar.codigo} completado en ${tiempoTranscurrido} min → Calidad`, 'exito');
      
      dispatch({ type: 'SET_LOADING', payload: false });
      setShowModalFinalizar(false);
      setLoteParaFinalizar(null);
    }, 400);
  }, [loteParaFinalizar, estadisticas, mostrarMensaje]);

  // ============================================
  // EXPORTAR
  // ============================================
  const exportarReporte = useCallback(() => {
    let dataToExport = [];
    switch (vistaActiva) {
      case 'buzon-publico': dataToExport = lotesPublicos; break;
      case 'buzon-privado': dataToExport = lotesPrivados; break;
      case 'mis-lotes': dataToExport = misLotes; break;
      case 'historial': dataToExport = historial; break;
      default: return;
    }
    if (dataToExport.length === 0) { mostrarMensaje('No hay datos para exportar', 'warning'); return; }
    
    const wsData = dataToExport.map(l => ({
      'Código': l.codigo, 'Producto': l.producto || '-', 'Cliente': l.cliente || '-',
      'Cantidad': l.cantidad || 0, 'Prioridad': l.prioridad || 'media',
      'Estado': vistaActiva === 'historial' ? 'Completado' : 'En Proceso',
    }));
    
    const ws = XLSX.utils.json_to_sheet(wsData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Lotes');
    XLSX.writeFile(wb, `reporte_${vistaActiva}_${new Date().toISOString().split('T')[0]}.xlsx`);
    mostrarMensaje(`📥 Exportado: ${dataToExport.length} registros`, 'exito');
  }, [vistaActiva, lotesPublicos, lotesPrivados, misLotes, historial, mostrarMensaje]);

  // ============================================
  // FILTROS
  // ============================================
  const lotesFiltrados = useMemo(() => {
    let lotes = [];
    switch (vistaActiva) {
      case 'buzon-publico': lotes = lotesPublicos; break;
      case 'buzon-privado': lotes = lotesPrivados; break;
      case 'mis-lotes': lotes = misLotes; break;
      case 'historial': lotes = historial; break;
      default: return [];
    }
    return lotes.filter(l => {
      if (busqueda && !l.codigo?.toLowerCase().includes(busqueda.toLowerCase()) &&
          !l.producto?.toLowerCase().includes(busqueda.toLowerCase()) &&
          !l.cliente?.toLowerCase().includes(busqueda.toLowerCase())) return false;
      if (filtroPrioridad !== 'todas' && l.prioridad !== filtroPrioridad) return false;
      return true;
    });
  }, [vistaActiva, lotesPublicos, lotesPrivados, misLotes, historial, busqueda, filtroPrioridad]);

  // ============================================
  // EFECTOS
  // ============================================
  useEffect(() => {
    const usuarioGuardado = localStorage.getItem('disenador');
    if (usuarioGuardado) {
      try {
        const user = JSON.parse(usuarioGuardado);
        if (user?.codigo) loginDisenador(user.codigo);
      } catch { localStorage.removeItem('disenador'); }
    }
  }, [loginDisenador]);

  useEffect(() => {
    setModoOscuro(localStorage.getItem('modoOscuroBuzon') === 'true');
  }, []);

  useEffect(() => {
    localStorage.setItem('modoOscuroBuzon', modoOscuro);
  }, [modoOscuro]);

  // ============================================
  // RENDER
  // ============================================
  const iniciarSesion = () => {
    const codigo = codigoDisenador.trim().toUpperCase();
    if (!codigo) { mostrarMensaje('❌ Ingresa tu código', 'error'); return; }
    loginDisenador(codigo);
  };

  if (loading && !disenadorActual) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: '#f8fafc' }}>
        <div style={{ textAlign: 'center' }}>
          <div className="loading-spinner"></div>
          <p style={{ color: '#64748b', marginTop: '16px' }}>Cargando Buzón de Diseño...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`buzon-diseno-empresarial ${modoOscuro ? 'dark-mode' : ''}`}>
      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'Inter', system-ui, sans-serif; }
        .buzon-diseno-empresarial { min-height: 100vh; background: ${modoOscuro ? '#0f172a' : '#f8fafc'}; color: ${modoOscuro ? '#e2e8f0' : '#1e293b'}; padding: 24px; transition: all 0.3s; }
        .buzon-diseno-empresarial.dark-mode { background: #0f172a; color: #e2e8f0; }
        
        .header-empresarial { background: ${modoOscuro ? '#1e293b' : 'white'}; border-radius: 16px; padding: 20px 24px; margin-bottom: 24px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; }
        .header-container { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px; }
        .logo-empresarial { display: flex; align-items: center; gap: 12px; }
        .logo-icon { font-size: 32px; }
        .logo-info h1 { font-size: 20px; font-weight: 800; }
        .logo-info span { font-size: 12px; color: #94a3b8; }
        .time-digital { font-size: 20px; font-weight: 700; font-family: monospace; }
        .date-info { font-size: 12px; color: #94a3b8; }
        
        .action-btn { padding: 10px 16px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; border-radius: 10px; cursor: pointer; background: ${modoOscuro ? '#1e293b' : 'white'}; font-size: 16px; transition: all 0.2s; }
        .action-btn:hover { background: ${modoOscuro ? '#334155' : '#f1f5f9'}; }
        
        .login-empresarial { display: flex; justify-content: center; padding: 60px 20px; }
        .login-card { background: ${modoOscuro ? '#1e293b' : 'white'}; border-radius: 20px; padding: 40px; max-width: 500px; width: 100%; text-align: center; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; box-shadow: 0 4px 20px rgba(0,0,0,0.08); }
        .login-card h2 { font-size: 24px; margin-bottom: 8px; }
        .login-card p { color: #94a3b8; margin-bottom: 24px; font-size: 14px; }
        .login-icon { font-size: 56px; margin-bottom: 16px; }
        .input-group { display: flex; align-items: center; background: ${modoOscuro ? '#0f172a' : '#f1f5f9'}; border-radius: 12px; padding: 4px; margin-bottom: 16px; border: 2px solid transparent; transition: all 0.2s; }
        .input-group:focus-within { border-color: #3b82f6; }
        .input-icon { padding: 0 12px; font-size: 18px; }
        .input-group input { flex: 1; padding: 14px; border: none; background: transparent; font-size: 16px; color: inherit; outline: none; }
        .login-btn { width: 100%; padding: 14px; background: linear-gradient(135deg, #3b82f6, #8b5cf6); color: white; border: none; border-radius: 12px; font-size: 16px; font-weight: 600; cursor: pointer; transition: all 0.2s; }
        .login-btn:hover { transform: translateY(-1px); box-shadow: 0 8px 25px rgba(59,130,246,0.3); }
        .login-btn:disabled { opacity: 0.6; cursor: not-allowed; }
        
        .codigos-help { margin-top: 24px; padding-top: 16px; border-top: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; }
        .codigos-help > span { font-size: 11px; color: #94a3b8; font-weight: 600; display: block; margin-bottom: 12px; }
        .codigos-grid { display: flex; flex-direction: column; gap: 8px; }
        .codigo-card { display: flex; align-items: center; gap: 12px; padding: 10px; border-radius: 10px; cursor: pointer; transition: all 0.2s; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; }
        .codigo-card:hover { background: ${modoOscuro ? '#334155' : '#f1f5f9'}; transform: translateX(4px); }
        .codigo-avatar { width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-weight: 700; font-size: 14px; }
        .codigo-info strong { display: block; font-size: 14px; }
        .codigo-info span { font-size: 12px; color: #94a3b8; }
        
        .perfil-empresarial { background: ${modoOscuro ? '#1e293b' : 'white'}; border-radius: 16px; padding: 20px 24px; margin-bottom: 24px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; }
        .perfil-container { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; }
        .avatar { width: 56px; height: 56px; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-weight: 700; font-size: 22px; }
        .info-section h2 { font-size: 18px; font-weight: 700; }
        .badges { display: flex; gap: 8px; margin-top: 6px; }
        .badge { padding: 4px 12px; border-radius: 20px; font-size: 11px; font-weight: 600; }
        .logout-btn { margin-left: auto; padding: 10px 20px; background: #ef4444; color: white; border: none; border-radius: 10px; cursor: pointer; font-weight: 600; transition: all 0.2s; }
        .logout-btn:hover { background: #dc2626; }
        
        .stats-panel { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-top: 16px; }
        .stat-card { background: ${modoOscuro ? '#0f172a' : '#f1f5f9'}; padding: 12px; border-radius: 12px; text-align: center; }
        .stat-value { font-size: 22px; font-weight: 800; }
        .stat-label { font-size: 11px; color: #94a3b8; }
        
        .tabs-empresarial { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; margin-bottom: 20px; }
        .tabs-container { display: flex; gap: 4px; background: ${modoOscuro ? '#1e293b' : '#e2e8f0'}; padding: 4px; border-radius: 12px; }
        .tab { padding: 10px 20px; border: none; background: transparent; border-radius: 10px; cursor: pointer; font-weight: 600; font-size: 13px; color: ${modoOscuro ? '#94a3b8' : '#64748b'}; transition: all 0.2s; display: flex; align-items: center; gap: 6px; }
        .tab.active { background: #3b82f6; color: white; }
        .tab .badge { background: #ef4444; color: white; min-width: 20px; height: 20px; border-radius: 10px; display: flex; align-items: center; justify-content: center; font-size: 10px; }
        .tab .badge.warning { background: #f59e0b; }
        
        .actions-container { display: flex; gap: 8px; align-items: center; }
        .export-btn { padding: 8px 16px; background: #10b981; color: white; border: none; border-radius: 8px; cursor: pointer; font-weight: 600; font-size: 12px; }
        .view-toggle { display: flex; gap: 4px; background: ${modoOscuro ? '#1e293b' : '#e2e8f0'}; padding: 4px; border-radius: 8px; }
        .view-btn { padding: 6px 12px; border: none; background: transparent; border-radius: 6px; cursor: pointer; }
        .view-btn.active { background: #3b82f6; color: white; }
        
        .filtros-empresarial { display: flex; gap: 12px; margin-bottom: 20px; flex-wrap: wrap; }
        .search-box { display: flex; align-items: center; gap: 8px; padding: 10px 16px; background: ${modoOscuro ? '#1e293b' : 'white'}; border-radius: 10px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; }
        .search-box input { border: none; background: transparent; outline: none; color: inherit; font-size: 14px; width: 200px; }
        .filters { display: flex; gap: 8px; flex-wrap: wrap; }
        .filters select, .filters input { padding: 10px 16px; border-radius: 10px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; background: ${modoOscuro ? '#1e293b' : 'white'}; color: inherit; font-size: 13px; }
        
        .grid-container { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px; }
        .lote-card { background: ${modoOscuro ? '#1e293b' : 'white'}; border-radius: 16px; padding: 20px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; transition: all 0.3s; animation: fadeIn 0.4s ease; }
        .lote-card:hover { transform: translateY(-4px); box-shadow: 0 12px 40px rgba(0,0,0,0.1); }
        .lote-card.alta { border-left: 4px solid #ef4444; }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
        .card-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
        .lote-codigo { font-weight: 800; font-size: 16px; }
        .priority-badge { padding: 4px 10px; border-radius: 12px; font-size: 11px; font-weight: 600; }
        .priority-badge.alta { background: #fee2e2; color: #991b1b; }
        .card-body h4 { font-size: 15px; margin-bottom: 8px; }
        .details { font-size: 13px; color: #64748b; display: grid; gap: 4px; }
        .dark-mode .details { color: #94a3b8; }
        .btn-tomar, .btn-finalizar { width: 100%; padding: 10px; margin-top: 12px; border: none; border-radius: 10px; font-weight: 600; cursor: pointer; transition: all 0.2s; }
        .btn-tomar { background: linear-gradient(135deg, #3b82f6, #8b5cf6); color: white; }
        .btn-finalizar { background: linear-gradient(135deg, #10b981, #059669); color: white; }
        .btn-tomar:hover, .btn-finalizar:hover { transform: translateY(-1px); }
        
        .table-container { overflow-x: auto; }
        table { width: 100%; border-collapse: collapse; font-size: 13px; }
        th { text-align: left; padding: 14px 12px; border-bottom: 2px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; color: #94a3b8; font-weight: 600; font-size: 11px; text-transform: uppercase; }
        td { padding: 12px; border-bottom: 1px solid ${modoOscuro ? '#1e293b' : '#f1f5f9'}; }
        .code { font-weight: 700; }
        .action-btn-tabla { padding: 6px 12px; border: none; border-radius: 8px; cursor: pointer; font-size: 16px; background: transparent; }
        .action-btn-tabla.tomar { color: #3b82f6; }
        .action-btn-tabla.finalizar { color: #10b981; }
        
        .floating-message { position: fixed; top: 80px; right: 20px; z-index: 1000; padding: 14px 24px; border-radius: 30px; font-weight: 600; box-shadow: 0 8px 30px rgba(0,0,0,0.15); animation: slideDown 0.3s ease; display: flex; align-items: center; gap: 8px; }
        .floating-message.exito { background: #10b981; color: white; }
        .floating-message.error { background: #ef4444; color: white; }
        .floating-message.info { background: #3b82f6; color: white; }
        @keyframes slideDown { from { transform: translateY(-20px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
        
        .movimiento-notificacion { position: fixed; bottom: 20px; right: 20px; background: linear-gradient(135deg, #3b82f6, #8b5cf6); color: white; padding: 12px 20px; border-radius: 30px; z-index: 1000; animation: slideUp 0.3s ease; font-weight: 500; }
        @keyframes slideUp { from { transform: translateY(100px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
        
        .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 2000; backdrop-filter: blur(4px); }
        .modal-container { background: ${modoOscuro ? '#1e293b' : 'white'}; border-radius: 20px; padding: 32px; max-width: 450px; width: 90%; position: relative; }
        .modal-close { position: absolute; top: 12px; right: 12px; width: 32px; height: 32px; border-radius: 50%; border: none; cursor: pointer; font-size: 16px; background: ${modoOscuro ? '#334155' : '#e2e8f0'}; color: inherit; }
        .modal-icon { font-size: 40px; text-align: center; margin-bottom: 12px; }
        .modal-container h2 { font-size: 20px; text-align: center; margin-bottom: 8px; }
        .modal-container > p { text-align: center; color: #94a3b8; font-size: 13px; margin-bottom: 20px; }
        .modal-lote { display: flex; justify-content: space-between; padding: 12px; background: ${modoOscuro ? '#0f172a' : '#f1f5f9'}; border-radius: 10px; margin-bottom: 16px; }
        .modal-tiempo, .modal-destino { display: flex; justify-content: space-between; padding: 8px 12px; margin-bottom: 8px; }
        .input-validacion { display: flex; align-items: center; background: ${modoOscuro ? '#0f172a' : '#f1f5f9'}; border-radius: 10px; padding: 4px; margin-bottom: 8px; border: 2px solid transparent; }
        .input-validacion:focus-within { border-color: #3b82f6; }
        .validacion-input { flex: 1; padding: 12px; border: none; background: transparent; font-size: 16px; outline: none; color: inherit; }
        .modal-help { text-align: center; font-size: 12px; color: #94a3b8; margin-bottom: 20px; }
        .modal-actions { display: flex; gap: 12px; }
        .btn-cancelar { flex: 1; padding: 12px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; border-radius: 10px; cursor: pointer; background: transparent; color: inherit; font-weight: 600; }
        .btn-confirmar { flex: 1; padding: 12px; border: none; border-radius: 10px; cursor: pointer; font-weight: 600; background: #3b82f6; color: white; }
        .btn-confirmar.success { background: #10b981; }
        
        .loading-spinner { width: 40px; height: 40px; border: 3px solid #e2e8f0; border-top-color: #3b82f6; border-radius: 50%; animation: spin 0.8s linear infinite; margin: 0 auto; }
        @keyframes spin { to { transform: rotate(360deg); } }
        
        @media (max-width: 768px) {
          .buzon-diseno-empresarial { padding: 12px; }
          .grid-container { grid-template-columns: 1fr; }
          .stats-panel { grid-template-columns: repeat(2, 1fr); }
          .filtros-empresarial { flex-direction: column; }
        }
      `}</style>

      {/* BANNER DEMO */}
      <div style={{ background: 'linear-gradient(135deg, #667eea, #764ba2)', color: 'white', padding: '10px 20px', borderRadius: '12px', marginBottom: '16px', textAlign: 'center', fontWeight: 600, fontSize: '14px' }}>
        🎯 MODO DEMO · Buzón de Diseño · Códigos: NHA25036, DIS002, DIS003
      </div>

      {/* NOTIFICACIÓN FLOTANTE */}
      {mensaje && (
        <div className={`floating-message ${tipoMensaje}`}>
          <span>{tipoMensaje === 'exito' ? '✅' : tipoMensaje === 'error' ? '❌' : 'ℹ️'}</span>
          <span>{mensaje}</span>
        </div>
      )}

      {/* ÚLTIMO MOVIMIENTO */}
      {ultimoMovimiento && (
        <div className="movimiento-notificacion">
          {ultimoMovimiento.accion === 'tomado' ? '📌' : '✅'} {ultimoMovimiento.lote} {ultimoMovimiento.accion === 'tomado' ? 'tomado' : '→ Calidad'}
        </div>
      )}

      {/* HEADER */}
      <div className="header-empresarial">
        <div className="header-container">
          <div className="logo-empresarial">
            <div className="logo-icon">🎨</div>
            <div className="logo-info">
              <h1>BUZÓN DE DISEÑO</h1>
              <span>Centro de Gestión Creativa | v5.0 DEMO</span>
            </div>
          </div>
          <div className="header-actions">
            <button className="action-btn" onClick={() => setModoOscuro(!modoOscuro)}>{modoOscuro ? '☀️' : '🌙'}</button>
            <div className="time-info">
              <div className="time-digital">{new Date().toLocaleTimeString()}</div>
              <div className="date-info">{new Date().toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })}</div>
            </div>
          </div>
        </div>
      </div>

      {/* LOGIN */}
      {!disenadorActual ? (
        <div className="login-empresarial">
          <div className="login-card">
            <div className="login-icon">🎨</div>
            <h2>Acceso Diseñadores</h2>
            <p>Ingresa tu código para acceder al buzón</p>
            <div className="login-form">
              <div className="input-group">
                <span className="input-icon">🔑</span>
                <input
                  type="text"
                  value={codigoDisenador}
                  onChange={(e) => setCodigoDisenador(e.target.value.toUpperCase())}
                  onKeyDown={(e) => e.key === 'Enter' && iniciarSesion()}
                  placeholder="Ej: NHA25036"
                  disabled={loading}
                  autoFocus
                />
                {codigoDisenador && <button className="action-btn" onClick={() => setCodigoDisenador('')}>✕</button>}
              </div>
              <button className="login-btn" onClick={iniciarSesion} disabled={loading}>
                {loading ? 'Verificando...' : 'Ingresar →'}
              </button>
            </div>
            <div className="codigos-help">
              <span>CÓDIGOS DISPONIBLES (DEMO)</span>
              <div className="codigos-grid">
                {DEMO_DISENADORES.map(d => (
                  <div key={d.id} className="codigo-card" onClick={() => setCodigoDisenador(d.codigo)}>
                    <div className="codigo-avatar" style={{ background: d.color }}>{d.avatar}</div>
                    <div className="codigo-info"><strong>{d.nombre}</strong><span>{d.codigo} · {d.especialidad}</span></div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* PERFIL */}
          <div className="perfil-empresarial">
            <div className="perfil-container">
              <div className="avatar" style={{ background: disenadorActual.color }}>
                {disenadorActual.avatar}
              </div>
              <div className="info-section">
                <h2>{disenadorActual.nombre}</h2>
                <div className="badges">
                  <span className="badge" style={{ background: `${disenadorActual.color}20`, color: disenadorActual.color }}>🎯 {disenadorActual.especialidad}</span>
                  <span className="badge" style={{ background: `${disenadorActual.color}20`, color: disenadorActual.color }}>🔑 {disenadorActual.codigo}</span>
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
                🌐 Público {estadisticas.pendientesPublicos > 0 && <span className="badge">{estadisticas.pendientesPublicos}</span>}
              </button>
              <button className={`tab ${vistaActiva === 'buzon-privado' ? 'active' : ''}`} onClick={() => setVistaActiva('buzon-privado')}>
                🔒 Privado {estadisticas.pendientesPrivados > 0 && <span className="badge warning">{estadisticas.pendientesPrivados}</span>}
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
              <button className="action-btn" onClick={() => setMostrarEstadisticas(!mostrarEstadisticas)}>📊</button>
            </div>
          </div>

          {/* FILTROS */}
          <div className="filtros-empresarial">
            <div className="search-box">
              <span>🔍</span>
              <input type="text" placeholder="Buscar lote, producto, cliente..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
            </div>
            <div className="filters">
              <select value={filtroPrioridad} onChange={(e) => setFiltroPrioridad(e.target.value)}>
                <option value="todas">Todas las prioridades</option>
                <option value="alta">🔴 Alta</option>
                <option value="media">🟡 Media</option>
                <option value="baja">🟢 Baja</option>
              </select>
            </div>
          </div>

          {/* CONTENIDO */}
          <div className="contenido-empresarial">
            {loading ? (
              <div style={{ textAlign: 'center', padding: '60px' }}>
                <div className="loading-spinner"></div>
                <p style={{ color: '#94a3b8', marginTop: '16px' }}>Cargando lotes...</p>
              </div>
            ) : lotesFiltrados.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '60px' }}>
                <div style={{ fontSize: '56px', marginBottom: '16px' }}>📭</div>
                <h3>No hay lotes</h3>
                <p style={{ color: '#94a3b8', marginTop: '8px' }}>
                  {vistaActiva === 'buzon-publico' ? 'No hay lotes en el buzón público' :
                   vistaActiva === 'buzon-privado' ? 'No tienes lotes privados asignados' :
                   vistaActiva === 'mis-lotes' ? 'No tienes lotes en proceso' :
                   'No hay historial de lotes completados'}
                </p>
              </div>
            ) : vista === 'grid' ? (
              <div className="grid-container">
                {lotesFiltrados.map(lote => (
                  <div key={lote.id} className={`lote-card ${lote.prioridad === 'alta' ? 'alta' : ''}`}>
                    <div className="card-header">
                      <div className="lote-codigo">{lote.codigo}</div>
                      {lote.prioridad === 'alta' && <div className="priority-badge alta">🔴 Alta</div>}
                    </div>
                    <div className="card-body">
                      <h4>{lote.producto || 'Producto sin nombre'}</h4>
                      <div className="details">
                        <div>👤 Cliente: {lote.cliente || '-'}</div>
                        <div>📦 Cantidad: {(lote.cantidad || 0).toLocaleString()} uds</div>
                        {vistaActiva === 'mis-lotes' && lote.fechaAsignacion && (
                          <div>⏱️ Tiempo: {Math.floor((Date.now() - new Date(lote.fechaAsignacion).getTime()) / 60000)} min</div>
                        )}
                        {vistaActiva === 'historial' && lote.tiempoReal && (
                          <div>⏱️ Completado en: {lote.tiempoReal} min</div>
                        )}
                      </div>
                    </div>
                    <div className="card-footer">
                      {(vistaActiva === 'buzon-publico' || vistaActiva === 'buzon-privado') && (
                        <button className="btn-tomar" onClick={() => tomarLote(lote, vistaActiva === 'buzon-publico' ? 'publico' : 'privado')}>
                          📌 Tomar Lote →
                        </button>
                      )}
                      {vistaActiva === 'mis-lotes' && (
                        <button className="btn-finalizar" onClick={() => finalizarLote(lote)}>
                          ✅ Finalizar Diseño →
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="table-container">
                <table>
                  <thead>
                    <tr><th>Código</th><th>Producto</th><th>Cliente</th><th>Cantidad</th><th>Prioridad</th><th>Estado</th><th>Tiempo</th><th>Acción</th></tr>
                  </thead>
                  <tbody>
                    {lotesFiltrados.map(lote => (
                      <tr key={lote.id}>
                        <td className="code">{lote.codigo}</td>
                        <td>{lote.producto || '-'}</td>
                        <td>{lote.cliente || '-'}</td>
                        <td>{(lote.cantidad || 0).toLocaleString()}</td>
                        <td>{lote.prioridad === 'alta' ? '🔴 Alta' : lote.prioridad === 'media' ? '🟡 Media' : '🟢 Baja'}</td>
                        <td>{vistaActiva === 'historial' ? '✅ Completado' : '📋 Pendiente'}</td>
                        <td>
                          {vistaActiva === 'mis-lotes' && lote.fechaAsignacion 
                            ? `${Math.floor((Date.now() - new Date(lote.fechaAsignacion).getTime()) / 60000)} min`
                            : vistaActiva === 'historial' ? `${lote.tiempoReal || 0} min` : '-'}
                        </td>
                        <td>
                          {(vistaActiva === 'buzon-publico' || vistaActiva === 'buzon-privado') && (
                            <button className="action-btn-tabla tomar" onClick={() => tomarLote(lote, vistaActiva === 'buzon-publico' ? 'publico' : 'privado')}>📌</button>
                          )}
                          {vistaActiva === 'mis-lotes' && (
                            <button className="action-btn-tabla finalizar" onClick={() => finalizarLote(lote)}>✅</button>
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
              <input
                type="text"
                className="validacion-input"
                value={codigoValidacion}
                onChange={(e) => setCodigoValidacion(e.target.value.toUpperCase())}
                onKeyDown={(e) => e.key === 'Enter' && validarYTomalLote()}
                placeholder="Tu código"
                autoFocus
              />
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
            <div className="modal-tiempo">
              <span>Tiempo transcurrido:</span>
              <strong>{Math.floor((Date.now() - new Date(loteParaFinalizar.fechaAsignacion).getTime()) / 60000)} min</strong>
            </div>
            <div className="modal-destino"><span>Destino:</span><strong>✅ Calidad</strong></div>
            <div className="modal-actions">
              <button className="btn-cancelar" onClick={() => setShowModalFinalizar(false)}>Cancelar</button>
              <button className="btn-confirmar success" onClick={confirmarFinalizarLote}>✅ Finalizar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BuzonGeneral;