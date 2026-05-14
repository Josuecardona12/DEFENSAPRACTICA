import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import './DisenoProduccion.css';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

// ============================================
// DATOS DEMO
// ============================================
const DEMO_DISENADORES = [
  { id: 1, nombre: 'Carlos Mendoza', avatar: 'CM', color: '#3b82f6', especialidad: 'Diseño Textil', experiencia: 5, eficiencia: 92, estado: 'ocupado', email: 'carlos@tegra.com' },
  { id: 2, nombre: 'Ana Rodríguez', avatar: 'AR', color: '#8b5cf6', especialidad: 'Ilustración Digital', experiencia: 8, eficiencia: 88, estado: 'disponible', email: 'ana@tegra.com' },
  { id: 3, nombre: 'Pedro López', avatar: 'PL', color: '#f59e0b', especialidad: 'Diseño Gráfico', experiencia: 3, eficiencia: 85, estado: 'ocupado', email: 'pedro@tegra.com' },
  { id: 4, nombre: 'María Torres', avatar: 'MT', color: '#10b981', especialidad: 'Arte Final', experiencia: 6, eficiencia: 90, estado: 'disponible', email: 'maria@tegra.com' },
  { id: 5, nombre: 'Luis García', avatar: 'LG', color: '#ef4444', especialidad: 'Diseño 3D', experiencia: 4, eficiencia: 87, estado: 'disponible', email: 'luis@tegra.com' },
];

const generarLotesDemo = () => {
  const ahora = new Date();
  const hace1h = new Date(ahora - 3600000);
  const hace2h = new Date(ahora - 7200000);
  const hace4h = new Date(ahora - 14400000);
  const hace6h = new Date(ahora - 21600000);
  const hace12h = new Date(ahora - 43200000);
  const hace24h = new Date(ahora - 86400000);
  const hace48h = new Date(ahora - 172800000);

  return [
    { id: 1, codigo: 'LOT-201', producto: 'Camiseta Nike Running', cliente: 'Nike Sportswear', cantidad: 500, prioridad: 'alta', estado: 'en_proceso', progreso: 75, area_actual: 'Diseño', turno: 'mañana', disenadorNombre: 'Carlos Mendoza', disenadorAsignado: 1, tipoAsignacion: 'publica', fechaInicio: hace2h.toISOString(), fechaAsignacion: hace1h.toISOString(), tiempoReal: 60 },
    { id: 2, codigo: 'LOT-202', producto: 'Taza Starbucks 2026', cliente: 'Starbucks MX', cantidad: 1000, prioridad: 'media', estado: 'completado', progreso: 100, area_actual: 'Diseño', turno: 'mañana', disenadorNombre: 'Ana Rodríguez', disenadorAsignado: 2, tipoAsignacion: 'privada', fechaInicio: hace6h.toISOString(), fechaAsignacion: hace4h.toISOString(), fechaFin: hace1h.toISOString(), tiempoReal: 180 },
    { id: 3, codigo: 'LOT-203', producto: 'Lona Publicitaria 3x2', cliente: 'Eventos Corp', cantidad: 25, prioridad: 'alta', estado: 'pendiente', progreso: 0, area_actual: 'Diseño', turno: 'tarde', disenadorNombre: null, disenadorAsignado: null, tipoAsignacion: 'publica', fechaInicio: hace1h.toISOString() },
    { id: 4, codigo: 'LOT-204', producto: 'Gorra Corporativa', cliente: 'Coca-Cola FEMSA', cantidad: 2000, prioridad: 'alta', estado: 'en_proceso', progreso: 45, area_actual: 'Diseño', turno: 'tarde', disenadorNombre: 'Pedro López', disenadorAsignado: 3, tipoAsignacion: 'publica', fechaInicio: hace12h.toISOString(), fechaAsignacion: hace6h.toISOString(), tiempoReal: 360 },
    { id: 5, codigo: 'LOT-205', producto: 'Playera Dry-Fit', cliente: 'Adidas México', cantidad: 3000, prioridad: 'media', estado: 'en_proceso', progreso: 60, area_actual: 'Diseño', turno: 'noche', disenadorNombre: 'María Torres', disenadorAsignado: 4, tipoAsignacion: 'privada', fechaInicio: hace24h.toISOString(), fechaAsignacion: hace12h.toISOString(), tiempoReal: 720 },
    { id: 6, codigo: 'LOT-206', producto: 'Mousepad Gaming', cliente: 'GameZone', cantidad: 5000, prioridad: 'baja', estado: 'pendiente', progreso: 0, area_actual: 'Diseño', turno: 'mañana', disenadorNombre: null, disenadorAsignado: null, tipoAsignacion: 'publica', fechaInicio: hace4h.toISOString() },
    { id: 7, codigo: 'LOT-207', producto: 'Calendario Corporativo', cliente: 'OfficeMax', cantidad: 1500, prioridad: 'media', estado: 'completado', progreso: 100, area_actual: 'Diseño', turno: 'mañana', disenadorNombre: 'Luis García', disenadorAsignado: 5, tipoAsignacion: 'publica', fechaInicio: hace48h.toISOString(), fechaAsignacion: hace24h.toISOString(), fechaFin: hace6h.toISOString(), tiempoReal: 1080 },
    { id: 8, codigo: 'LOT-208', producto: 'Termo Personalizado', cliente: 'Brindes SA', cantidad: 750, prioridad: 'baja', estado: 'pendiente', progreso: 0, area_actual: 'Diseño', turno: 'tarde', disenadorNombre: null, disenadorAsignado: null, tipoAsignacion: 'privada', fechaInicio: hace2h.toISOString() },
    { id: 9, codigo: 'LOT-209', producto: 'Bandera Institucional', cliente: 'Gobierno Federal', cantidad: 150, prioridad: 'alta', estado: 'en_proceso', progreso: 30, area_actual: 'Diseño', turno: 'noche', disenadorNombre: 'Carlos Mendoza', disenadorAsignado: 1, tipoAsignacion: 'privada', fechaInicio: hace48h.toISOString(), fechaAsignacion: hace24h.toISOString(), tiempoReal: 1440 },
    { id: 10, codigo: 'LOT-210', producto: 'Puzzle 1000 piezas', cliente: 'Juguetes MX', cantidad: 8000, prioridad: 'media', estado: 'pendiente', progreso: 0, area_actual: 'Diseño', turno: 'mañana', disenadorNombre: null, disenadorAsignado: null, tipoAsignacion: 'publica', fechaInicio: hace1h.toISOString() },
    { id: 11, codigo: 'LOT-211', producto: 'Delantal Chef', cliente: 'Restaurantes Top', cantidad: 400, prioridad: 'baja', estado: 'en_proceso', progreso: 90, area_actual: 'Diseño', turno: 'tarde', disenadorNombre: 'Ana Rodríguez', disenadorAsignado: 2, tipoAsignacion: 'publica', fechaInicio: hace6h.toISOString(), fechaAsignacion: hace4h.toISOString(), tiempoReal: 120 },
    { id: 12, codigo: 'LOT-212', producto: 'Cojín Decorativo', cliente: 'Home Decor', cantidad: 300, prioridad: 'baja', estado: 'completado', progreso: 100, area_actual: 'Diseño', turno: 'mañana', disenadorNombre: 'Pedro López', disenadorAsignado: 3, tipoAsignacion: 'privada', fechaInicio: hace12h.toISOString(), fechaAsignacion: hace6h.toISOString(), fechaFin: hace2h.toISOString(), tiempoReal: 240 },
  ];
};

const DisenoProduccion = () => {
  const [loading, setLoading] = useState(true);
  const [vista, setVista] = useState('tablero');
  const [turnoSeleccionado, setTurnoSeleccionado] = useState('todos');
  const [disenadorSeleccionado, setDisenadorSeleccionado] = useState('todos');
  const [busqueda, setBusqueda] = useState('');
  const [showModalDetalle, setShowModalDetalle] = useState(false);
  const [showModalAsignar, setShowModalAsignar] = useState(false);
  const [showModalFinalizar, setShowModalFinalizar] = useState(false);
  const [showModalHoraDetalle, setShowModalHoraDetalle] = useState(false);
  const [disenoSeleccionado, setDisenoSeleccionado] = useState(null);
  const [horaSeleccionada, setHoraSeleccionada] = useState(null);
  const [loteParaFinalizar, setLoteParaFinalizar] = useState(null);
  const [modoOscuro, setModoOscuro] = useState(false);
  const [tiempoReal, setTiempoReal] = useState(new Date());
  const [vistaDisenos, setVistaDisenos] = useState('grid');
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [ordenDireccion, setOrdenDireccion] = useState('desc');
  const [notificaciones, setNotificaciones] = useState([]);
  const [modoEscaner, setModoEscaner] = useState(true);
  const [codigoEscaneado, setCodigoEscaneado] = useState('');
  const [mensajeEscaner, setMensajeEscaner] = useState('📡 Escáner listo - Escanea un código de lote');
  const [escaneando, setEscaneando] = useState(false);
  const [ultimoMovimiento, setUltimoMovimiento] = useState(null);
  
  const [disenadores] = useState(DEMO_DISENADORES);
  const [lotesDiseno, setLotesDiseno] = useState(generarLotesDemo());
  const [loteParaAsignar, setLoteParaAsignar] = useState(null);
  const [disenadorDestino, setDisenadorDestino] = useState('');
  
  const scannerInputRef = useRef(null);

  // ================ ESTADÍSTICAS ================
  const estadisticas = useMemo(() => {
    const completados = lotesDiseno.filter(l => l.estado === 'completado').length;
    const enProceso = lotesDiseno.filter(l => l.estado === 'en_proceso').length;
    const tiempos = lotesDiseno.filter(l => l.tiempoReal).map(l => l.tiempoReal);
    const tiempoPromedio = tiempos.length > 0 ? Math.round(tiempos.reduce((a, b) => a + b, 0) / tiempos.length) : 0;
    return {
      totalLotes: lotesDiseno.length, enProceso, completados,
      tiempoPromedio, eficiencia: lotesDiseno.length > 0 ? Math.round((completados / lotesDiseno.length) * 100) : 0
    };
  }, [lotesDiseno]);

  const lotesPublicos = useMemo(() => lotesDiseno.filter(l => l.tipoAsignacion === 'publica' || !l.disenadorAsignado), [lotesDiseno]);
  const lotesPrivados = useMemo(() => lotesDiseno.filter(l => l.tipoAsignacion === 'privada'), [lotesDiseno]);

  // ================ PRODUCCIÓN POR HORA ================
  const produccionPorHora = useMemo(() => {
    const ahora = new Date();
    const horas = [];
    for (let i = 23; i >= 0; i--) {
      const horaFecha = new Date(ahora);
      horaFecha.setHours(ahora.getHours() - i, 0, 0, 0);
      const horaFin = new Date(horaFecha);
      horaFin.setHours(horaFin.getHours() + 1);
      
      const lotesEnHora = lotesDiseno.filter(l => {
        const fi = l.fechaInicio || l.fecha_inicio;
        if (!fi) return false;
        const d = new Date(fi);
        return d >= horaFecha && d < horaFin;
      });
      
      const finalizados = lotesDiseno.filter(l => {
        const ff = l.fechaFin;
        if (!ff) return false;
        const d = new Date(ff);
        return d >= horaFecha && d < horaFin;
      });
      
      horas.push({
        rango: `${String(horaFecha.getHours()).padStart(2,'0')}:00 - ${String(horaFecha.getHours()+1).padStart(2,'0')}:00`,
        total: lotesEnHora.length,
        iniciados: lotesEnHora.length,
        finalizados: finalizados.length,
        tiempoPromedio: finalizados.length > 0 ? Math.round(finalizados.reduce((a, l) => a + (l.tiempoReal || 0), 0) / finalizados.length) : 0,
        eficiencia: lotesEnHora.length > 0 ? Math.round((finalizados.length / lotesEnHora.length) * 100) : 0,
        lotes: [...lotesEnHora, ...finalizados]
      });
    }
    return horas;
  }, [lotesDiseno]);

  const picoProduccion = useMemo(() => {
    return produccionPorHora.reduce((max, h) => h.total > max.cantidad ? { hora: h.rango, cantidad: h.total } : max, { hora: '--:--', cantidad: 0 });
  }, [produccionPorHora]);

  const turnos = useMemo(() => {
    const turnosData = [
      { id: 'mañana', nombre: 'Turno Mañana', horario: '06:00 - 14:00', color: '#3b82f6' },
      { id: 'tarde', nombre: 'Turno Tarde', horario: '14:00 - 22:00', color: '#f59e0b' },
      { id: 'noche', nombre: 'Turno Noche', horario: '22:00 - 06:00', color: '#8b5cf6' }
    ];
    return turnosData.map(t => {
      const lt = lotesDiseno.filter(l => l.turno === t.id);
      const completados = lt.filter(l => l.estado === 'completado').length;
      return { ...t, total: lt.length, completados, enProceso: lt.filter(l => l.estado === 'en_proceso').length, eficiencia: lt.length > 0 ? Math.round((completados / lt.length) * 100) : 0 };
    });
  }, [lotesDiseno]);

  // ================ FUNCIONES ================
  const mostrarNotificacion = useCallback((mensaje, tipo = 'info') => {
    const id = Date.now();
    setNotificaciones(prev => [...prev.slice(-4), { id, mensaje, tipo }]);
    setTimeout(() => setNotificaciones(prev => prev.filter(n => n.id !== id)), 4000);
  }, []);

  const formatTiempo = (min) => {
    if (!min) return '0min';
    if (min < 60) return `${min}min`;
    const h = Math.floor(min / 60);
    const m = min % 60;
    return `${h}h ${m}m`;
  };

  const formatNumber = (n) => (n || 0).toLocaleString('es-ES');

  // ================ ASIGNAR LOTE ================
  const asignarLotePrivado = useCallback(() => {
    if (!loteParaAsignar) { mostrarNotificacion('Selecciona un lote', 'error'); return; }
    if (!disenadorDestino) { mostrarNotificacion('Selecciona un diseñador', 'error'); return; }
    
    const disenador = disenadores.find(d => d.id === parseInt(disenadorDestino));
    if (!disenador) { mostrarNotificacion('Diseñador no encontrado', 'error'); return; }
    
    setLotesDiseno(prev => prev.map(l => 
      l.id === loteParaAsignar.id 
        ? { ...l, disenadorNombre: disenador.nombre, disenadorAsignado: disenador.id, tipoAsignacion: 'privada', estado: 'en_proceso', fechaAsignacion: new Date().toISOString() }
        : l
    ));
    
    setUltimoMovimiento({ mensaje: `✅ ${loteParaAsignar.codigo} asignado a ${disenador.nombre}` });
    setTimeout(() => setUltimoMovimiento(null), 3000);
    
    mostrarNotificacion(`✅ Lote ${loteParaAsignar.codigo} asignado a ${disenador.nombre}`, 'exito');
    setShowModalAsignar(false);
    setLoteParaAsignar(null);
    setDisenadorDestino('');
  }, [loteParaAsignar, disenadorDestino, disenadores, mostrarNotificacion]);

  // ================ FINALIZAR LOTE ================
  const finalizarLote = useCallback(() => {
    if (!loteParaFinalizar) return;
    const tiempoTotal = Math.floor((Date.now() - new Date(loteParaFinalizar.fechaAsignacion || Date.now()).getTime()) / 60000);
    
    setLotesDiseno(prev => prev.map(l => 
      l.id === loteParaFinalizar.id 
        ? { ...l, estado: 'completado', progreso: 100, fechaFin: new Date().toISOString(), tiempoReal: tiempoTotal, area_actual: 'Calidad' }
        : l
    ));
    
    setUltimoMovimiento({ mensaje: `🎉 ${loteParaFinalizar.codigo} completado → Calidad (${formatTiempo(tiempoTotal)})` });
    setTimeout(() => setUltimoMovimiento(null), 3000);
    
    mostrarNotificacion(`🎉 Lote ${loteParaFinalizar.codigo} completado en ${formatTiempo(tiempoTotal)}`, 'exito');
    setShowModalFinalizar(false);
    setLoteParaFinalizar(null);
  }, [loteParaFinalizar, mostrarNotificacion]);

  // ================ ESCANEAR ================
  const handleEscanearLote = useCallback(() => {
    const codigo = codigoEscaneado.trim().toUpperCase();
    if (!codigo || escaneando) return;
    
    setEscaneando(true);
    setTimeout(() => {
      const lote = lotesDiseno.find(l => l.codigo === codigo);
      
      if (lote) {
        if (lote.estado === 'en_proceso') {
          setLoteParaFinalizar(lote);
          setShowModalFinalizar(true);
          setMensajeEscaner(`🔐 Lote ${codigo} - Finalizar`);
        } else if (!lote.disenadorAsignado) {
          setLoteParaAsignar(lote);
          setShowModalAsignar(true);
          setMensajeEscaner(`🎨 Lote ${codigo} - Asignar diseñador`);
        } else {
          setMensajeEscaner(`ℹ️ Lote ${codigo} ya está asignado`);
        }
      } else {
        setMensajeEscaner(`❌ Lote ${codigo} no encontrado`);
      }
      
      setCodigoEscaneado('');
      setEscaneando(false);
      setTimeout(() => scannerInputRef.current?.focus(), 100);
    }, 400);
  }, [codigoEscaneado, escaneando, lotesDiseno]);

  // ================ FILTROS ================
  const lotesFiltrados = useMemo(() => {
    let filtrados = [...lotesDiseno];
    if (turnoSeleccionado !== 'todos') filtrados = filtrados.filter(l => l.turno === turnoSeleccionado);
    if (disenadorSeleccionado !== 'todos') filtrados = filtrados.filter(l => l.disenadorAsignado === parseInt(disenadorSeleccionado));
    if (filtroEstado !== 'todos') filtrados = filtrados.filter(l => l.estado === filtroEstado);
    if (busqueda) {
      const t = busqueda.toLowerCase();
      filtrados = filtrados.filter(l => l.codigo?.toLowerCase().includes(t) || l.producto?.toLowerCase().includes(t) || l.cliente?.toLowerCase().includes(t));
    }
    return filtrados.sort((a, b) => ordenDireccion === 'desc' ? new Date(b.fechaInicio) - new Date(a.fechaInicio) : new Date(a.fechaInicio) - new Date(b.fechaInicio));
  }, [lotesDiseno, turnoSeleccionado, disenadorSeleccionado, filtroEstado, busqueda, ordenDireccion]);

  // ================ EFECTOS ================
  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 600);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const reloj = setInterval(() => setTiempoReal(new Date()), 1000);
    return () => clearInterval(reloj);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      const areas = ['Diseño', 'Calidad', 'Producción'];
      const area = areas[Math.floor(Math.random() * areas.length)];
      const lote = lotesDiseno[Math.floor(Math.random() * lotesDiseno.length)];
      if (lote) {
        setUltimoMovimiento({ mensaje: `📍 ${lote.codigo} → ${area}` });
        setTimeout(() => setUltimoMovimiento(null), 3000);
      }
    }, 15000);
    return () => clearInterval(interval);
  }, [lotesDiseno]);

  useEffect(() => {
    if (modoEscaner && scannerInputRef.current) scannerInputRef.current.focus();
  }, [modoEscaner]);

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', background: '#f8fafc' }}>
        <div className="loading-spinner"></div>
        <p style={{ color: '#64748b', marginTop: '16px' }}>Cargando Diseño & Producción...</p>
      </div>
    );
  }

  return (
    <div style={{ padding: '24px', background: modoOscuro ? '#0f172a' : '#f8fafc', minHeight: '100vh', color: modoOscuro ? '#e2e8f0' : '#1e293b', fontFamily: "'Inter', system-ui, sans-serif" }}>
      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }
        
        .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; margin-bottom: 24px; }
        .kpi-card { background: ${modoOscuro ? '#1e293b' : 'white'}; border-radius: 14px; padding: 16px; display: flex; align-items: center; gap: 12px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; }
        .kpi-icon { font-size: 28px; }
        .kpi-value { font-size: 24px; font-weight: 800; display: block; }
        .kpi-label { font-size: 11px; color: #94a3b8; display: block; }
        
        .scanner-panel { background: ${modoOscuro ? '#1e293b' : 'white'}; border-radius: 16px; padding: 20px; margin-bottom: 24px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
        .scanner-input { flex: 1; padding: 14px 20px; border-radius: 12px; border: 2px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; background: ${modoOscuro ? '#0f172a' : '#f8fafc'}; color: inherit; font-size: 16px; outline: none; min-width: 250px; }
        .scanner-input:focus { border-color: #3b82f6; }
        .scanner-btn-action { padding: 14px 28px; background: linear-gradient(135deg, #3b82f6, #8b5cf6); color: white; border: none; border-radius: 12px; cursor: pointer; font-weight: 700; font-size: 14px; transition: all 0.2s; }
        .scanner-message { padding: 8px 16px; border-radius: 20px; font-size: 13px; font-weight: 600; }
        
        .produccion-hora-section, .turnos-section { background: ${modoOscuro ? '#1e293b' : 'white'}; border-radius: 16px; padding: 20px; margin-bottom: 24px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; }
        .section-header { display: flex; justify-content: space-between; margin-bottom: 16px; }
        .section-header h2 { font-size: 18px; }
        
        .produccion-hora-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 10px; }
        .hora-card { background: ${modoOscuro ? '#0f172a' : '#f8fafc'}; border-radius: 12px; padding: 14px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; transition: all 0.2s; }
        .hora-card:hover { transform: translateY(-2px); box-shadow: 0 8px 25px rgba(0,0,0,0.1); }
        .hora-card.activa { border-left: 3px solid #3b82f6; }
        .hora-rango { font-weight: 700; font-size: 13px; }
        .hora-total { float: right; font-weight: 600; color: #3b82f6; }
        .hora-stats { display: flex; justify-content: space-between; margin: 8px 0; font-size: 12px; }
        .hora-barra { height: 4px; background: ${modoOscuro ? '#334155' : '#e2e8f0'}; border-radius: 4px; margin: 8px 0; }
        .hora-barra-fill { height: 100%; background: #3b82f6; border-radius: 4px; }
        .hora-footer { display: flex; justify-content: space-between; font-size: 11px; color: #94a3b8; }
        .hora-hint { font-size: 10px; color: #3b82f6; text-align: center; margin-top: 4px; }
        
        .turnos-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; }
        .turno-card { background: ${modoOscuro ? '#0f172a' : '#f8fafc'}; border-radius: 14px; padding: 18px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; border-left: 4px solid #3b82f6; }
        .turno-header { display: flex; justify-content: space-between; margin-bottom: 8px; }
        .turno-nombre { font-weight: 700; }
        .turno-stats { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 10px 0; font-size: 12px; }
        .turno-stat strong { display: block; font-size: 16px; }
        
        .filtros-panel { display: flex; gap: 10px; margin-bottom: 20px; flex-wrap: wrap; align-items: center; }
        .filtro-input, .filtro-select { padding: 10px 16px; border-radius: 10px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; background: ${modoOscuro ? '#1e293b' : 'white'}; color: inherit; font-size: 13px; }
        .filtro-input { flex: 1; min-width: 200px; }
        .btn-icon { padding: 10px 14px; border-radius: 10px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; cursor: pointer; background: ${modoOscuro ? '#1e293b' : 'white'}; color: inherit; font-size: 16px; transition: all 0.2s; }
        .btn-icon:hover, .btn-icon.active { background: #3b82f6; color: white; border-color: #3b82f6; }
        
        .lotes-tabs { display: flex; gap: 4px; margin-bottom: 20px; background: ${modoOscuro ? '#1e293b' : '#e2e8f0'}; padding: 4px; border-radius: 12px; }
        .tab { padding: 10px 20px; border: none; border-radius: 10px; cursor: pointer; font-weight: 600; font-size: 13px; background: transparent; color: ${modoOscuro ? '#94a3b8' : '#64748b'}; transition: all 0.2s; }
        .tab.active { background: #3b82f6; color: white; }
        
        .lotes-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px; }
        .lote-card { background: ${modoOscuro ? '#1e293b' : 'white'}; border-radius: 16px; padding: 20px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; cursor: pointer; transition: all 0.3s; }
        .lote-card:hover { transform: translateY(-4px); box-shadow: 0 12px 40px rgba(0,0,0,0.1); }
        .lote-card::before { content: ''; position: absolute; top: 0; left: 0; right: 0; height: 3px; border-radius: 16px 16px 0 0; }
        .lote-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
        .lote-codigo { font-weight: 800; font-size: 15px; }
        .lote-body h4 { font-size: 14px; margin-bottom: 8px; }
        .lote-info { font-size: 12px; color: #64748b; display: grid; gap: 4px; }
        .progreso-bar { height: 6px; background: #e2e8f0; border-radius: 10px; margin: 10px 0; overflow: hidden; }
        .progreso-fill { height: 100%; background: #3b82f6; border-radius: 10px; }
        .lote-footer { display: flex; justify-content: space-between; align-items: center; margin-top: 8px; }
        .btn-asignar { padding: 6px 14px; border: none; border-radius: 8px; cursor: pointer; background: #8b5cf6; color: white; font-weight: 600; font-size: 12px; }
        
        .disenadores-container { margin-top: 32px; }
        .disenadores-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 16px; margin-top: 16px; }
        .disenador-card { background: ${modoOscuro ? '#1e293b' : 'white'}; border-radius: 16px; padding: 20px; display: flex; align-items: center; gap: 14px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; }
        .disenador-avatar { width: 50px; height: 50px; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-weight: 700; font-size: 20px; }
        .disenador-info h3 { font-size: 15px; }
        .disenador-info span { font-size: 12px; color: #94a3b8; display: block; }
        .disenador-estado { font-weight: 600; }
        
        .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 2000; backdrop-filter: blur(4px); }
        .modal-content { background: white; border-radius: 20px; padding: 32px; max-width: 550px; width: 90%; max-height: 80vh; overflow-y: auto; position: relative; }
        .dark-mode .modal-content { background: #1e293b; color: #e2e8f0; }
        .modal-close { position: absolute; top: 12px; right: 12px; width: 32px; height: 32px; border-radius: 50%; border: none; cursor: pointer; background: #e2e8f0; }
        .modal-content h2 { margin-bottom: 16px; }
        .form-group { margin-bottom: 14px; }
        .form-group label { display: block; font-size: 12px; font-weight: 600; color: #64748b; margin-bottom: 6px; }
        .form-select { width: 100%; padding: 10px; border-radius: 8px; border: 1px solid #e2e8f0; font-size: 14px; }
        .modal-acciones { display: flex; gap: 10px; justify-content: flex-end; margin-top: 20px; }
        .btn-cancelar, .btn-confirmar { padding: 10px 20px; border-radius: 10px; cursor: pointer; font-weight: 600; border: none; }
        .btn-cancelar { background: #e2e8f0; }
        .btn-confirmar { background: #3b82f6; color: white; }
        .btn-confirmar.success { background: #10b981; }
        
        .notificaciones-wrapper { position: fixed; top: 80px; right: 20px; z-index: 1500; display: flex; flex-direction: column; gap: 8px; }
        .notificacion { padding: 12px 20px; border-radius: 30px; font-weight: 600; font-size: 13px; box-shadow: 0 8px 30px rgba(0,0,0,0.15); animation: slideIn 0.3s ease; display: flex; align-items: center; gap: 8px; }
        .notificacion.exito { background: #10b981; color: white; }
        .notificacion.error { background: #ef4444; color: white; }
        .notificacion.info { background: #3b82f6; color: white; }
        @keyframes slideIn { from { transform: translateX(100px); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
        
        .movimiento-flotante { position: fixed; bottom: 20px; right: 20px; background: linear-gradient(135deg, #3b82f6, #8b5cf6); color: white; padding: 12px 20px; border-radius: 30px; z-index: 1000; animation: slideUp 0.3s ease; font-weight: 500; }
        @keyframes slideUp { from { transform: translateY(100px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
        
        table { width: 100%; border-collapse: collapse; font-size: 13px; }
        th { text-align: left; padding: 12px; background: ${modoOscuro ? '#0f172a' : '#f8fafc'}; border-bottom: 2px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; font-size: 11px; text-transform: uppercase; color: #94a3b8; }
        td { padding: 10px 12px; border-bottom: 1px solid ${modoOscuro ? '#1e293b' : '#f1f5f9'}; }
        tr:hover td { background: ${modoOscuro ? 'rgba(59,130,246,0.05)' : 'rgba(59,130,246,0.02)'}; }
        
        .empty-state { text-align: center; padding: 60px; color: #94a3b8; }
        .empty-icon { font-size: 56px; display: block; margin-bottom: 12px; }
        
        @media (max-width: 768px) {
          .kpi-grid { grid-template-columns: repeat(3, 1fr); }
          .lotes-grid { grid-template-columns: 1fr; }
        }
      `}</style>

      {/* BANNER DEMO */}
      <div style={{ background: 'linear-gradient(135deg, #667eea, #764ba2)', color: 'white', padding: '10px 20px', borderRadius: '12px', marginBottom: '16px', textAlign: 'center', fontWeight: 600, fontSize: '14px' }}>
        🎯 MODO DEMO · Diseño & Producción · {estadisticas.totalLotes} lotes · {disenadores.length} diseñadores
      </div>

      {/* NOTIFICACIONES */}
      <div className="notificaciones-wrapper">
        {notificaciones.map(n => (
          <div key={n.id} className={`notificacion ${n.tipo}`}>
            <span>{n.tipo === 'exito' ? '✅' : n.tipo === 'error' ? '❌' : 'ℹ️'}</span>
            <span>{n.mensaje}</span>
          </div>
        ))}
      </div>

      {/* MOVIMIENTO */}
      {ultimoMovimiento && (
        <div className="movimiento-flotante">{ultimoMovimiento.mensaje}</div>
      )}

      {/* HEADER */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 800 }}>🎨 Diseño & Producción</h1>
          <p style={{ color: '#94a3b8', fontSize: '13px' }}>
            {tiempoReal.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })} · {tiempoReal.toLocaleTimeString()}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button className="btn-icon" onClick={() => setModoOscuro(!modoOscuro)}>{modoOscuro ? '☀️' : '🌙'}</button>
          <button className={`btn-icon ${modoEscaner ? 'active' : ''}`} onClick={() => setModoEscaner(!modoEscaner)}>📷</button>
        </div>
      </div>

      {/* ESCÁNER */}
      <div className="scanner-panel">
        <input
          ref={scannerInputRef}
          type="text"
          className="scanner-input"
          value={codigoEscaneado}
          onChange={(e) => setCodigoEscaneado(e.target.value.toUpperCase())}
          onKeyDown={(e) => e.key === 'Enter' && handleEscanearLote()}
          placeholder="ESCANEA CÓDIGO DE LOTE..."
          autoFocus={modoEscaner}
          disabled={escaneando}
        />
        <button className="scanner-btn-action" onClick={handleEscanearLote} disabled={!codigoEscaneado || escaneando}>
          {escaneando ? '⏳' : '⚡ PROCESAR'}
        </button>
        <span className="scanner-message">{mensajeEscaner}</span>
      </div>

      {/* KPIs */}
      <div className="kpi-grid">
        {[
          { icon: '📦', value: estadisticas.totalLotes, label: 'Total Lotes' },
          { icon: '⚡', value: estadisticas.enProceso, label: 'En Proceso' },
          { icon: '✅', value: estadisticas.completados, label: 'Completados' },
          { icon: '⏱️', value: formatTiempo(estadisticas.tiempoPromedio), label: 'Tiempo Promedio' },
          { icon: '📊', value: `${estadisticas.eficiencia}%`, label: 'Eficiencia' },
          { icon: '👥', value: disenadores.length, label: 'Diseñadores' },
        ].map(kpi => (
          <div key={kpi.label} className="kpi-card">
            <span className="kpi-icon">{kpi.icon}</span>
            <div><span className="kpi-value">{kpi.value}</span><span className="kpi-label">{kpi.label}</span></div>
          </div>
        ))}
      </div>

      {/* PRODUCCIÓN POR HORA */}
      <div className="produccion-hora-section">
        <div className="section-header">
          <h2>📊 Producción por Hora (Últimas 24h)</h2>
          <span style={{ fontSize: '12px', color: '#94a3b8' }}>Pico: {picoProduccion.hora} ({picoProduccion.cantidad} lotes)</span>
        </div>
        <div className="produccion-hora-grid">
          {produccionPorHora.slice(-12).map((hora, idx) => (
            <div key={idx} className={`hora-card ${hora.total > 0 ? 'activa' : ''}`}
              onClick={() => { if (hora.lotes?.length > 0) { setHoraSeleccionada(hora); setShowModalHoraDetalle(true); } }}
              style={{ cursor: hora.lotes?.length > 0 ? 'pointer' : 'default' }}>
              <div className="hora-rango">{hora.rango}</div>
              <div className="hora-total">{hora.total} lotes</div>
              <div className="hora-stats">
                <span>📥 {hora.iniciados}</span>
                <span>📤 {hora.finalizados}</span>
              </div>
              <div className="hora-barra"><div className="hora-barra-fill" style={{ width: `${Math.min(100, (hora.total / Math.max(...produccionPorHora.map(h => h.total), 1)) * 100)}%` }} /></div>
              <div className="hora-footer">
                <span>⏱️ {formatTiempo(hora.tiempoPromedio)}</span>
                <span>⚡ {hora.eficiencia}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* TURNOS */}
      <div className="turnos-section">
        <div className="section-header"><h2>🕒 Turnos</h2></div>
        <div className="turnos-grid">
          {turnos.map(t => (
            <div key={t.id} className="turno-card" style={{ borderLeftColor: t.color }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ fontWeight: 700 }}>{t.nombre}</span>
                <span style={{ fontSize: '12px', color: '#94a3b8' }}>🕐 {t.horario}</span>
              </div>
              <div className="turno-stats">
                <div className="turno-stat"><span style={{ fontSize: '10px', color: '#94a3b8' }}>Total</span><strong>{t.total}</strong></div>
                <div className="turno-stat"><span style={{ fontSize: '10px', color: '#94a3b8' }}>Proceso</span><strong>{t.enProceso}</strong></div>
                <div className="turno-stat"><span style={{ fontSize: '10px', color: '#94a3b8' }}>Listos</span><strong>{t.completados}</strong></div>
                <div className="turno-stat"><span style={{ fontSize: '10px', color: '#94a3b8' }}>Efic.</span><strong>{t.eficiencia}%</strong></div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* FILTROS */}
      <div className="filtros-panel">
        <input className="filtro-input" type="text" placeholder="🔍 Buscar..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        <select className="filtro-select" value={turnoSeleccionado} onChange={(e) => setTurnoSeleccionado(e.target.value)}>
          <option value="todos">Turnos</option>
          <option value="mañana">🌅 Mañana</option>
          <option value="tarde">☀️ Tarde</option>
          <option value="noche">🌙 Noche</option>
        </select>
        <select className="filtro-select" value={disenadorSeleccionado} onChange={(e) => setDisenadorSeleccionado(e.target.value)}>
          <option value="todos">Diseñadores</option>
          {disenadores.map(d => <option key={d.id} value={d.id}>{d.nombre}</option>)}
        </select>
        <select className="filtro-select" value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)}>
          <option value="todos">Estados</option>
          <option value="en_proceso">⚡ En Proceso</option>
          <option value="completado">✅ Completado</option>
          <option value="pendiente">📋 Pendiente</option>
        </select>
        <button className="btn-icon" onClick={() => setOrdenDireccion(prev => prev === 'desc' ? 'asc' : 'desc')}>{ordenDireccion === 'desc' ? '↓' : '↑'}</button>
        <button className={`btn-icon ${vistaDisenos === 'grid' ? 'active' : ''}`} onClick={() => setVistaDisenos('grid')}>📱</button>
        <button className={`btn-icon ${vistaDisenos === 'lista' ? 'active' : ''}`} onClick={() => setVistaDisenos('lista')}>📋</button>
      </div>

      {/* TABS */}
      <div className="lotes-tabs">
        <button className={`tab ${vista === 'publicos' ? 'active' : ''}`} onClick={() => setVista('publicos')}>🌐 Públicos ({lotesPublicos.length})</button>
        <button className={`tab ${vista === 'privados' ? 'active' : ''}`} onClick={() => setVista('privados')}>🔒 Privados ({lotesPrivados.length})</button>
        <button className={`tab ${vista === 'tablero' ? 'active' : ''}`} onClick={() => setVista('tablero')}>📊 Todos ({lotesDiseno.length})</button>
      </div>

      {/* LOTES */}
      {lotesFiltrados.length === 0 ? (
        <div className="empty-state"><span className="empty-icon">📭</span><h3>No hay lotes</h3></div>
      ) : vistaDisenos === 'grid' ? (
        <div className="lotes-grid">
          {lotesFiltrados.map(l => (
            <div key={l.id} className="lote-card" onClick={() => { setDisenoSeleccionado(l); setShowModalDetalle(true); }}>
              <div className="lote-header">
                <span className="lote-codigo">{l.codigo}</span>
                <span>{l.prioridad === 'alta' ? '🔴' : l.prioridad === 'media' ? '🟡' : '🟢'}</span>
              </div>
              <div className="lote-body">
                <h4>{l.producto}</h4>
                <div className="lote-info">
                  <span>👤 {l.cliente}</span>
                  <span>📦 {formatNumber(l.cantidad)} uds</span>
                  <span>🎨 {l.disenadorNombre || 'No asignado'}</span>
                </div>
                <div className="progreso-bar"><div className="progreso-fill" style={{ width: `${l.progreso || 0}%` }} /></div>
              </div>
              <div className="lote-footer">
                <span>{l.estado === 'en_proceso' ? '⚡ En proceso' : l.estado === 'completado' ? '✅ Listo' : '📋 Pendiente'}</span>
                {!l.disenadorAsignado && (
                  <button className="btn-asignar" onClick={(e) => { e.stopPropagation(); setLoteParaAsignar(l); setShowModalAsignar(true); }}>📌 Asignar</button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <table>
          <thead><tr><th>Código</th><th>Producto</th><th>Cliente</th><th>Cant</th><th>Diseñador</th><th>Progreso</th><th>Estado</th></tr></thead>
          <tbody>
            {lotesFiltrados.map(l => (
              <tr key={l.id} onClick={() => { setDisenoSeleccionado(l); setShowModalDetalle(true); }} style={{ cursor: 'pointer' }}>
                <td><strong>{l.codigo}</strong></td>
                <td>{l.producto}</td>
                <td>{l.cliente}</td>
                <td>{formatNumber(l.cantidad)}</td>
                <td>{l.disenadorNombre || '-'}</td>
                <td><div style={{ width: '60px', height: '4px', background: '#e2e8f0', borderRadius: '4px' }}><div style={{ height: '100%', background: '#3b82f6', borderRadius: '4px', width: `${l.progreso}%` }} /></div></td>
                <td>{l.estado === 'en_proceso' ? '⚡' : l.estado === 'completado' ? '✅' : '📋'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* DISEÑADORES */}
      <div className="disenadores-container">
        <h2>👥 Diseñadores</h2>
        <div className="disenadores-grid">
          {disenadores.map(d => (
            <div key={d.id} className="disenador-card">
              <div className="disenador-avatar" style={{ backgroundColor: d.color }}>{d.avatar}</div>
              <div className="disenador-info">
                <h3>{d.nombre}</h3>
                <span>{d.especialidad}</span>
                <span className="disenador-estado" style={{ color: d.estado === 'ocupado' ? '#f59e0b' : '#10b981' }}>
                  {d.estado === 'ocupado' ? '⏳ Ocupado' : '✅ Disponible'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* MODAL ASIGNAR */}
      {showModalAsignar && (
        <div className="modal-overlay" onClick={() => setShowModalAsignar(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowModalAsignar(false)}>✕</button>
            <h2>📌 Asignar Lote</h2>
            {loteParaAsignar && <p style={{ marginBottom: '16px', padding: '10px', background: '#f8fafc', borderRadius: '8px' }}><strong>{loteParaAsignar.codigo}</strong> - {loteParaAsignar.producto}</p>}
            {!loteParaAsignar && (
              <div className="form-group">
                <label>📦 Selecciona un lote</label>
                <select className="form-select" onChange={(e) => setLoteParaAsignar(lotesPublicos.find(l => l.id === parseInt(e.target.value)))}>
                  <option value="">-- Lotes disponibles --</option>
                  {lotesPublicos.filter(l => l.estado === 'pendiente').map(l => <option key={l.id} value={l.id}>{l.codigo} - {l.producto}</option>)}
                </select>
              </div>
            )}
            <div className="form-group">
              <label>👤 Diseñador</label>
              <select className="form-select" value={disenadorDestino} onChange={(e) => setDisenadorDestino(e.target.value)}>
                <option value="">-- Selecciona --</option>
                {disenadores.map(d => <option key={d.id} value={d.id}>{d.nombre} ({d.especialidad})</option>)}
              </select>
            </div>
            <div className="modal-acciones">
              <button className="btn-cancelar" onClick={() => { setShowModalAsignar(false); setLoteParaAsignar(null); setDisenadorDestino(''); }}>Cancelar</button>
              <button className="btn-confirmar" onClick={asignarLotePrivado} disabled={!disenadorDestino || !loteParaAsignar}>✅ Asignar</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL FINALIZAR */}
      {showModalFinalizar && loteParaFinalizar && (
        <div className="modal-overlay" onClick={() => setShowModalFinalizar(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowModalFinalizar(false)}>✕</button>
            <h2>✅ Finalizar Lote</h2>
            <p style={{ margin: '12px 0' }}><strong>{loteParaFinalizar.codigo}</strong> - {loteParaFinalizar.producto}</p>
            <p style={{ margin: '8px 0', color: '#94a3b8' }}>
              Tiempo: {formatTiempo(Math.floor((Date.now() - new Date(loteParaFinalizar.fechaAsignacion || Date.now()).getTime()) / 60000))}
            </p>
            <p style={{ margin: '8px 0' }}>Destino: <strong>✅ Calidad</strong></p>
            <div className="modal-acciones">
              <button className="btn-cancelar" onClick={() => setShowModalFinalizar(false)}>Cancelar</button>
              <button className="btn-confirmar success" onClick={finalizarLote}>✅ Finalizar → Calidad</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DETALLE */}
      {showModalDetalle && disenoSeleccionado && (
        <div className="modal-overlay" onClick={() => setShowModalDetalle(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowModalDetalle(false)}>✕</button>
            <h2>{disenoSeleccionado.codigo}</h2>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '16px' }}>
              {[
                ['Producto', disenoSeleccionado.producto],
                ['Cliente', disenoSeleccionado.cliente],
                ['Cantidad', `${formatNumber(disenoSeleccionado.cantidad)} uds`],
                ['Diseñador', disenoSeleccionado.disenadorNombre || 'No asignado'],
                ['Estado', disenoSeleccionado.estado],
                ['Tipo', disenoSeleccionado.tipoAsignacion],
                ['Turno', disenoSeleccionado.turno],
                ['Tiempo', disenoSeleccionado.tiempoReal ? formatTiempo(disenoSeleccionado.tiempoReal) : '-'],
              ].map(([label, value]) => (
                <div key={label}><label style={{ fontSize: '11px', color: '#94a3b8', display: 'block' }}>{label}</label><span style={{ fontWeight: 600 }}>{value}</span></div>
              ))}
            </div>
            <div className="modal-acciones">
              <button className="btn-cancelar" onClick={() => setShowModalDetalle(false)}>Cerrar</button>
              {!disenoSeleccionado.disenadorAsignado && (
                <button className="btn-confirmar" onClick={() => { setShowModalDetalle(false); setLoteParaAsignar(disenoSeleccionado); setShowModalAsignar(true); }}>📌 Asignar</button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL HORA DETALLE */}
      {showModalHoraDetalle && horaSeleccionada && (
        <div className="modal-overlay" onClick={() => setShowModalHoraDetalle(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '700px' }}>
            <button className="modal-close" onClick={() => setShowModalHoraDetalle(false)}>✕</button>
            <h2>📊 Lotes en {horaSeleccionada.rango}</h2>
            <div style={{ display: 'flex', gap: '20px', margin: '16px 0' }}>
              <span>📥 Iniciados: <strong>{horaSeleccionada.iniciados}</strong></span>
              <span>📤 Finalizados: <strong>{horaSeleccionada.finalizados}</strong></span>
              <span>⏱️ Promedio: <strong>{formatTiempo(horaSeleccionada.tiempoPromedio)}</strong></span>
            </div>
            {horaSeleccionada.lotes?.length > 0 ? (
              <table>
                <thead><tr><th>Código</th><th>Producto</th><th>Cliente</th><th>Estado</th></tr></thead>
                <tbody>
                  {horaSeleccionada.lotes.map(l => (
                    <tr key={l.id} style={{ cursor: 'pointer' }} onClick={() => { setShowModalHoraDetalle(false); setDisenoSeleccionado(l); setTimeout(() => setShowModalDetalle(true), 100); }}>
                      <td><strong>{l.codigo}</strong></td>
                      <td>{l.producto || '-'}</td>
                      <td>{l.cliente || '-'}</td>
                      <td>{l.estado === 'completado' ? '✅' : l.estado === 'en_proceso' ? '⚡' : '📋'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <p style={{ textAlign: 'center', color: '#94a3b8', padding: '20px' }}>No hay lotes</p>}
          </div>
        </div>
      )}
    </div>
  );
};

export default DisenoProduccion;