import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import './Ordenes.css';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

// ============================================
// DATOS DEMO COMPLETOS
// ============================================
const generarOrdenesDemo = () => {
  const ahora = new Date();
  return [
    {
      id: 'ORD-001', idNum: 1, codigo: 'LOT-001', producto: 'Camiseta Premium Algodón', cliente: 'Moda Sport SA',
      cantidad: 250, area: 'Sublimado', turno: 'Mañana', estado: 'completado', prioridad: 'alta',
      progreso: 100, responsable: 'Carlos Mendoza', tipoResponsable: '🎨 Diseñador',
      minutosEnArea: 45, fechaInicioRaw: new Date(ahora - 2*3600000).toISOString(),
      fechaAsignacionRaw: new Date(ahora - 2.5*3600000).toISOString(),
      fechaFinRaw: new Date(ahora - 1*3600000).toISOString(),
      disenador: 'Carlos Mendoza', fechaEntrega: '2026-05-15', notas: 'Diseño aprobado por cliente'
    },
    {
      id: 'ORD-002', idNum: 2, codigo: 'LOT-002', producto: 'Taza Cerámica 11oz', cliente: 'Regalos Express',
      cantidad: 500, area: 'Sublimado', turno: 'Tarde', estado: 'completado', prioridad: 'media',
      progreso: 100, responsable: 'Ana Rodríguez', tipoResponsable: '🎨 Diseñador',
      minutosEnArea: 55, fechaInicioRaw: new Date(ahora - 5*3600000).toISOString(),
      fechaAsignacionRaw: new Date(ahora - 5.5*3600000).toISOString(),
      fechaFinRaw: new Date(ahora - 3*3600000).toISOString(),
      disenador: 'Ana Rodríguez', fechaEntrega: '2026-05-16', notas: ''
    },
    {
      id: 'ORD-003', idNum: 3, codigo: 'LOT-003', producto: 'Lona Publicitaria 3x2m', cliente: 'Eventos del Norte',
      cantidad: 12, area: 'Plotter', turno: 'Mañana', estado: 'en_proceso', prioridad: 'alta',
      progreso: 65, responsable: 'Pedro López', tipoResponsable: '📋 Sistema',
      minutosEnArea: 180, fechaInicioRaw: new Date(ahora - 48*3600000).toISOString(),
      fechaAsignacionRaw: new Date(ahora - 48*3600000).toISOString(),
      fechaFinRaw: null, disenador: null, fechaEntrega: '2026-05-14', notas: 'Urgente - Cliente VIP'
    },
    {
      id: 'ORD-004', idNum: 4, codigo: 'LOT-004', producto: 'Gorra Trucker Bordada', cliente: 'Promociones MX',
      cantidad: 320, area: 'Diseño', turno: 'Noche', estado: 'pendiente', prioridad: 'alta',
      progreso: 10, responsable: 'María Torres', tipoResponsable: '🎨 Diseñador',
      minutosEnArea: 240, fechaInicioRaw: new Date(ahora - 72*3600000).toISOString(),
      fechaAsignacionRaw: new Date(ahora - 72*3600000).toISOString(),
      fechaFinRaw: null, disenador: 'María Torres', fechaEntrega: '2026-05-13', notas: 'Requiere aprobación de color'
    },
    {
      id: 'ORD-005', idNum: 5, codigo: 'LOT-005', producto: 'Playera Dry-Fit Running', cliente: 'Deportes Total',
      cantidad: 180, area: 'Sublimado', turno: 'Mañana', estado: 'completado', prioridad: 'media',
      progreso: 100, responsable: 'Luis Fernández', tipoResponsable: '📋 Sistema',
      minutosEnArea: 40, fechaInicioRaw: new Date(ahora - 6*3600000).toISOString(),
      fechaAsignacionRaw: new Date(ahora - 6.5*3600000).toISOString(),
      fechaFinRaw: new Date(ahora - 4*3600000).toISOString(),
      disenador: null, fechaEntrega: '2026-05-17', notas: ''
    },
    {
      id: 'ORD-006', idNum: 6, codigo: 'LOT-006', producto: 'Mousepad Gaming 90x40', cliente: 'TechGear Inc',
      cantidad: 750, area: 'Plotter', turno: 'Tarde', estado: 'en_proceso', prioridad: 'baja',
      progreso: 45, responsable: 'Elena Sánchez', tipoResponsable: '📋 Sistema',
      minutosEnArea: 90, fechaInicioRaw: new Date(ahora - 12*3600000).toISOString(),
      fechaAsignacionRaw: new Date(ahora - 12*3600000).toISOString(),
      fechaFinRaw: null, disenador: null, fechaEntrega: '2026-05-20', notas: 'Producción en lote'
    },
    {
      id: 'ORD-007', idNum: 7, codigo: 'LOT-007', producto: 'Calendario Corporativo 2026', cliente: 'Corporativo Global',
      cantidad: 200, area: 'Diseño', turno: 'Mañana', estado: 'completado', prioridad: 'media',
      progreso: 100, responsable: 'Roberto Díaz', tipoResponsable: '🎨 Diseñador',
      minutosEnArea: 50, fechaInicioRaw: new Date(ahora - 8*3600000).toISOString(),
      fechaAsignacionRaw: new Date(ahora - 8.5*3600000).toISOString(),
      fechaFinRaw: new Date(ahora - 6*3600000).toISOString(),
      disenador: 'Roberto Díaz', fechaEntrega: '2026-05-18', notas: 'Aprobado'
    },
    {
      id: 'ORD-008', idNum: 8, codigo: 'LOT-008', producto: 'Termo Acero 750ml', cliente: 'Brindes Empresariales',
      cantidad: 430, area: 'Sublimado', turno: 'Noche', estado: 'pendiente', prioridad: 'alta',
      progreso: 0, responsable: 'Fernando López', tipoResponsable: '📋 Sistema',
      minutosEnArea: 300, fechaInicioRaw: new Date(ahora - 96*3600000).toISOString(),
      fechaAsignacionRaw: new Date(ahora - 96*3600000).toISOString(),
      fechaFinRaw: null, disenador: null, fechaEntrega: '2026-05-12', notas: 'RETRASADO - Atención urgente'
    },
    {
      id: 'ORD-009', idNum: 9, codigo: 'LOT-009', producto: 'Bandera Nacional 150x90', cliente: 'Gobierno Municipal',
      cantidad: 95, area: 'Plotter', turno: 'Mañana', estado: 'completado', prioridad: 'baja',
      progreso: 100, responsable: 'Patricia Gómez', tipoResponsable: '📋 Sistema',
      minutosEnArea: 70, fechaInicioRaw: new Date(ahora - 10*3600000).toISOString(),
      fechaAsignacionRaw: new Date(ahora - 10.5*3600000).toISOString(),
      fechaFinRaw: new Date(ahora - 7*3600000).toISOString(),
      disenador: null, fechaEntrega: '2026-05-22', notas: ''
    },
    {
      id: 'ORD-010', idNum: 10, codigo: 'LOT-010', producto: 'Puzzle Personalizado 1000pz', cliente: 'Juguetes Didácticos',
      cantidad: 310, area: 'Plotter', turno: 'Tarde', estado: 'en_proceso', prioridad: 'media',
      progreso: 55, responsable: 'Andrés Navarro', tipoResponsable: '📋 Sistema',
      minutosEnArea: 150, fechaInicioRaw: new Date(ahora - 24*3600000).toISOString(),
      fechaAsignacionRaw: new Date(ahora - 24*3600000).toISOString(),
      fechaFinRaw: null, disenador: null, fechaEntrega: '2026-05-19', notas: ''
    },
    {
      id: 'ORD-011', idNum: 11, codigo: 'LOT-011', producto: 'Cojín Decorativo 45x45', cliente: 'Home Decor SA',
      cantidad: 165, area: 'Sublimado', turno: 'Mañana', estado: 'pendiente', prioridad: 'alta',
      progreso: 0, responsable: 'Sofía Herrera', tipoResponsable: '🎨 Diseñador',
      minutosEnArea: 360, fechaInicioRaw: new Date(ahora - 120*3600000).toISOString(),
      fechaAsignacionRaw: new Date(ahora - 120*3600000).toISOString(),
      fechaFinRaw: null, disenador: 'Sofía Herrera', fechaEntrega: '2026-05-10', notas: 'CRÍTICO - 5 días de retraso'
    },
    {
      id: 'ORD-012', idNum: 12, codigo: 'LOT-012', producto: 'Delantal Chef Profesional', cliente: 'Restaurantes Unidos',
      cantidad: 280, area: 'Diseño', turno: 'Tarde', estado: 'en_proceso', prioridad: 'media',
      progreso: 35, responsable: 'Daniel Ruiz', tipoResponsable: '📋 Sistema',
      minutosEnArea: 60, fechaInicioRaw: new Date(ahora - 4*3600000).toISOString(),
      fechaAsignacionRaw: new Date(ahora - 4*3600000).toISOString(),
      fechaFinRaw: null, disenador: null, fechaEntrega: '2026-05-21', notas: ''
    },
  ];
};

const Ordenes = () => {
  const [vista, setVista] = useState('tablero');
  const [filtroEstado, setFiltroEstado] = useState('todas');
  const [busqueda, setBusqueda] = useState('');
  const [paginaActual, setPaginaActual] = useState(1);
  const [ordenSeleccionada, setOrdenSeleccionada] = useState(null);
  const [mostrarPanelDetalle, setMostrarPanelDetalle] = useState(false);
  const [modoCompacto, setModoCompacto] = useState(false);
  const [ordenamiento, setOrdenamiento] = useState({ campo: 'fechaInicioRaw', direccion: 'desc' });
  const [filtrosAvanzados, setFiltrosAvanzados] = useState({ area: 'todas', turno: 'todos', prioridad: 'todas' });
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [favoritos, setFavoritos] = useState([]);
  const [tiempoReal, setTiempoReal] = useState(new Date());
  const [loading, setLoading] = useState(true);
  const [ultimoMovimiento, setUltimoMovimiento] = useState(null);
  const [ordenes] = useState(generarOrdenesDemo());

  // ========== ESTADÍSTICAS ==========
  const stats = useMemo(() => {
    const completadas = ordenes.filter(o => o.estado === 'completado').length;
    const pendientes = ordenes.filter(o => o.estado === 'pendiente').length;
    const enProceso = ordenes.filter(o => o.estado === 'en_proceso').length;
    const criticas = ordenes.filter(o => o.prioridad === 'alta' && o.estado !== 'completado').length;
    const retrasadas = ordenes.filter(o => o.estado !== 'completado' && o.minutosEnArea > 120).length;
    return { total: ordenes.length, completadas, pendientes, enProceso, criticas, retrasadas };
  }, [ordenes]);

  // ========== FORMATO DE TIEMPO ==========
  const formatTiempo = (minutos) => {
    if (!minutos || minutos < 0) return '0 min';
    if (minutos < 60) return `${minutos} min`;
    const horas = Math.floor(minutos / 60);
    const mins = minutos % 60;
    return mins === 0 ? `${horas}h` : `${horas}h ${mins}m`;
  };

  const formatFechaRelativa = (fechaStr) => {
    if (!fechaStr) return '--';
    const fecha = new Date(fechaStr);
    const ahora = new Date();
    const diffMins = Math.floor((ahora - fecha) / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);
    if (diffMins < 1) return 'Ahora';
    if (diffMins < 60) return `Hace ${diffMins}m`;
    if (diffHours < 24) return `Hace ${diffHours}h`;
    if (diffDays === 1) return 'Ayer';
    if (diffDays < 7) return `Hace ${diffDays}d`;
    return fecha.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
  };

  const formatFechaHora = (fechaStr) => {
    if (!fechaStr) return '--';
    return new Date(fechaStr).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  };

  // ========== EFECTOS ==========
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
      const areas = ['Sublimado', 'Plotter', 'Diseño', 'Calidad'];
      const area = areas[Math.floor(Math.random() * areas.length)];
      const orden = ordenes[Math.floor(Math.random() * ordenes.length)];
      setUltimoMovimiento({ mensaje: `📍 ${orden.codigo} → ${area}`, timestamp: new Date() });
      setTimeout(() => setUltimoMovimiento(null), 3000);
    }, 15000);
    return () => clearInterval(interval);
  }, [ordenes]);

  // ========== FILTROS ==========
  const ordenesFiltradas = useMemo(() =>
    ordenes
      .filter(o => {
        if (busqueda && !o.codigo?.toLowerCase().includes(busqueda.toLowerCase()) &&
            !o.producto?.toLowerCase().includes(busqueda.toLowerCase()) &&
            !o.cliente?.toLowerCase().includes(busqueda.toLowerCase())) return false;
        if (filtroEstado !== 'todas' && o.estado !== filtroEstado) return false;
        if (filtrosAvanzados.area !== 'todas' && o.area !== filtrosAvanzados.area) return false;
        if (filtrosAvanzados.turno !== 'todos' && o.turno !== filtrosAvanzados.turno) return false;
        if (filtrosAvanzados.prioridad !== 'todas' && o.prioridad !== filtrosAvanzados.prioridad) return false;
        return true;
      })
      .sort((a, b) => {
        const valA = a[ordenamiento.campo];
        const valB = b[ordenamiento.campo];
        return ordenamiento.direccion === 'asc' ? (valA > valB ? 1 : -1) : (valA < valB ? 1 : -1);
      }),
    [ordenes, busqueda, filtroEstado, filtrosAvanzados, ordenamiento]
  );

  const itemsPorPagina = 8;
  const totalPaginas = Math.ceil(ordenesFiltradas.length / itemsPorPagina) || 1;
  const ordenesPaginadas = ordenesFiltradas.slice((paginaActual - 1) * itemsPorPagina, paginaActual * itemsPorPagina);

  // ========== EXPORTAR ==========
  const exportarExcel = () => {
    const data = ordenesFiltradas.map(o => ({
      'Código': o.codigo, 'Producto': o.producto, 'Cliente': o.cliente,
      'Cantidad': o.cantidad, 'Área': o.area, 'Turno': o.turno,
      'Prioridad': o.prioridad, 'Estado': o.estado, 'Progreso': `${o.progreso}%`,
      'Responsable': o.responsable, 'Tiempo': formatTiempo(o.minutosEnArea)
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Órdenes');
    XLSX.writeFile(wb, `ordenes_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  // ========== COLORES ==========
  const getColor = (tipo, valor) => {
    const colores = {
      estado: { completado: '#10b981', en_proceso: '#3b82f6', pendiente: '#f59e0b' },
      prioridad: { alta: '#ef4444', media: '#f59e0b', baja: '#10b981' }
    };
    return colores[tipo]?.[valor] || '#6b7280';
  };

  const getIcono = (tipo, valor) => {
    const iconos = {
      estado: { completado: '✅', en_proceso: '⚙️', pendiente: '⏳' },
      prioridad: { alta: '🔴', media: '🟡', baja: '🟢' }
    };
    return iconos[tipo]?.[valor] || '📋';
  };

  // ========== LOADING ==========
  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh', background: '#f8fafc' }}>
        <div className="loading-spinner"></div>
        <p style={{ color: '#64748b', marginTop: '16px' }}>Cargando órdenes...</p>
      </div>
    );
  }

  // ========== RENDER ==========
  return (
    <div className="ordenes-container" style={{ padding: '24px', background: '#f8fafc', minHeight: '100vh', fontFamily: "'Inter', system-ui, sans-serif" }}>
      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }
        
        .connection-status { display: flex; align-items: center; gap: 8px; padding: 10px 16px; background: white; border-radius: 12px; margin-bottom: 16px; font-size: 13px; border: 1px solid #e2e8f0; }
        .status-dot { width: 8px; height: 8px; border-radius: 50%; background: #10b981; animation: pulse 2s infinite; }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.3} }
        
        .movimiento-notificacion { position: fixed; bottom: 20px; right: 20px; background: linear-gradient(135deg, #3b82f6, #8b5cf6); color: white; padding: 12px 20px; border-radius: 30px; z-index: 1000; animation: slideUp 0.3s ease; font-weight: 500; }
        @keyframes slideUp { from{transform:translateY(100px);opacity:0} to{transform:translateY(0);opacity:1} }
        
        .ordenes-header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px; margin-bottom: 24px; }
        .header-titulo { font-size: 26px; font-weight: 800; display: flex; align-items: center; gap: 12px; color: #1e293b; }
        .header-badge { background: #3b82f6; color: white; padding: 4px 14px; border-radius: 20px; font-size: 14px; }
        .header-fecha { color: #64748b; font-size: 14px; }
        .header-actions { display: flex; gap: 8px; align-items: center; }
        .action-btn { padding: 10px 14px; border: 1px solid #e2e8f0; border-radius: 10px; cursor: pointer; background: white; font-size: 16px; transition: all 0.2s; }
        .action-btn:hover, .action-btn.active { background: #3b82f6; color: white; border-color: #3b82f6; }
        .search-box { display: flex; align-items: center; gap: 8px; padding: 8px 16px; background: white; border-radius: 10px; border: 1px solid #e2e8f0; }
        .search-box input { border: none; outline: none; font-size: 14px; width: 200px; color: #1e293b; }
        .search-box input::placeholder { color: #94a3b8; }
        
        .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; margin-bottom: 24px; }
        .kpi-card { background: white; border-radius: 14px; padding: 16px; display: flex; align-items: center; gap: 12px; cursor: pointer; transition: all 0.3s; border: 1px solid #e2e8f0; }
        .kpi-card:hover { transform: translateY(-3px); box-shadow: 0 10px 30px rgba(0,0,0,0.1); }
        .kpi-icon { font-size: 28px; }
        .kpi-value { font-size: 26px; font-weight: 800; display: block; color: #1e293b; }
        .kpi-label { font-size: 12px; color: #64748b; }
        
        .filtros-rapidos { display: flex; gap: 8px; margin-bottom: 20px; flex-wrap: wrap; }
        .filtro-btn { padding: 10px 18px; border: 1px solid #e2e8f0; border-radius: 10px; cursor: pointer; background: white; font-size: 13px; font-weight: 600; color: #64748b; transition: all 0.2s; display: flex; align-items: center; gap: 6px; }
        .filtro-btn.active { background: #3b82f6; color: white; border-color: #3b82f6; }
        .filtro-count { background: #e2e8f0; padding: 2px 8px; border-radius: 10px; font-size: 11px; }
        .filtro-btn.active .filtro-count { background: rgba(255,255,255,0.3); }
        
        .filtros-avanzados { background: white; border-radius: 14px; padding: 20px; margin-bottom: 20px; border: 1px solid #e2e8f0; }
        .filtros-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; }
        .filtro-grupo label { display: block; font-size: 11px; font-weight: 600; color: #64748b; margin-bottom: 6px; text-transform: uppercase; }
        .filtro-grupo select { width: 100%; padding: 10px; border-radius: 8px; border: 1px solid #e2e8f0; font-size: 13px; color: #1e293b; background: white; }
        
        .ordenes-tablero { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 16px; margin-bottom: 24px; }
        .orden-card { background: white; border-radius: 16px; padding: 20px; border: 1px solid #e2e8f0; transition: all 0.3s; cursor: pointer; position: relative; overflow: hidden; }
        .orden-card:hover { transform: translateY(-4px); box-shadow: 0 15px 40px rgba(0,0,0,0.1); }
        .orden-card::before { content: ''; position: absolute; top: 0; left: 0; right: 0; height: 4px; }
        .orden-card.completado::before { background: #10b981; }
        .orden-card.en_proceso::before { background: #3b82f6; }
        .orden-card.pendiente::before { background: #f59e0b; }
        
        .card-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
        .card-id { font-weight: 800; font-size: 16px; color: #1e293b; }
        .favorito-btn { background: none; border: none; font-size: 20px; cursor: pointer; color: #f59e0b; }
        .card-producto { font-size: 15px; font-weight: 600; color: #334155; margin-bottom: 4px; }
        .card-cliente { font-size: 13px; color: #64748b; margin-bottom: 12px; }
        
        .card-area-turno, .card-fecha-info, .card-responsable, .card-tiempo-area, .card-cantidad { margin-bottom: 10px; }
        .area-label, .turno-label, .fecha-label, .hora-label, .responsable-label, .tiempo-label, .cantidad-label { font-size: 10px; color: #94a3b8; display: block; text-transform: uppercase; font-weight: 600; margin-bottom: 2px; }
        .area-valor, .turno-valor, .fecha-valor, .hora-valor, .responsable-valor, .tiempo-valor, .cantidad-valor { font-size: 13px; font-weight: 600; color: #1e293b; }
        .tipo-responsable { font-size: 10px; color: #94a3b8; margin-left: 6px; }
        
        .progreso-container { display: flex; align-items: center; gap: 8px; margin: 10px 0; }
        .progreso-barra { flex: 1; height: 6px; background: #e2e8f0; border-radius: 10px; overflow: hidden; }
        .progreso-llenado { height: 100%; background: #3b82f6; border-radius: 10px; transition: width 0.5s; }
        .progreso-porcentaje { font-size: 12px; font-weight: 600; color: #64748b; }
        
        .card-badges { display: flex; gap: 8px; margin-top: 12px; }
        .prioridad-badge, .estado-badge { padding: 4px 10px; border-radius: 12px; font-size: 11px; font-weight: 600; color: white; }
        
        .tabla-container { overflow-x: auto; background: white; border-radius: 16px; border: 1px solid #e2e8f0; }
        table { width: 100%; border-collapse: collapse; font-size: 13px; }
        th { text-align: left; padding: 14px 12px; background: #f8fafc; border-bottom: 2px solid #e2e8f0; color: #64748b; font-size: 11px; text-transform: uppercase; font-weight: 600; }
        td { padding: 12px; border-bottom: 1px solid #f1f5f9; color: #334155; }
        tr:hover td { background: #f8fafc; }
        
        .paginacion { display: flex; justify-content: center; gap: 8px; margin: 24px 0; }
        .paginacion-btn { padding: 8px 16px; border: 1px solid #e2e8f0; border-radius: 8px; cursor: pointer; background: white; font-size: 13px; font-weight: 600; color: #64748b; transition: all 0.2s; }
        .paginacion-btn:hover, .paginacion-btn.activo { background: #3b82f6; color: white; border-color: #3b82f6; }
        .paginacion-btn:disabled { opacity: 0.4; cursor: not-allowed; }
        
        .ordenes-footer { display: flex; justify-content: space-between; align-items: center; padding: 16px 0; border-top: 1px solid #e2e8f0; font-size: 13px; color: #94a3b8; }
        
        .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 2000; backdrop-filter: blur(4px); }
        .modal-detalle { background: white; border-radius: 20px; padding: 32px; max-width: 600px; width: 90%; max-height: 80vh; overflow-y: auto; position: relative; }
        .modal-close { position: absolute; top: 12px; right: 12px; width: 32px; height: 32px; border-radius: 50%; border: none; cursor: pointer; background: #e2e8f0; font-size: 16px; }
        .modal-detalle h2 { font-size: 20px; margin-bottom: 20px; color: #1e293b; }
        .detalle-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
        .detalle-item { display: flex; flex-direction: column; gap: 4px; }
        .detalle-item label { font-size: 11px; color: #94a3b8; font-weight: 600; text-transform: uppercase; }
        .detalle-item span { font-size: 14px; color: #1e293b; font-weight: 600; }
        .detalle-item.full-width { grid-column: 1 / -1; }
        
        @media (max-width: 768px) {
          .ordenes-tablero { grid-template-columns: 1fr; }
          .detalle-grid { grid-template-columns: 1fr; }
          .kpi-grid { grid-template-columns: repeat(3, 1fr); }
        }
      `}</style>

      {/* BANNER DEMO */}
      <div style={{ background: 'linear-gradient(135deg, #667eea, #764ba2)', color: 'white', padding: '10px 20px', borderRadius: '12px', marginBottom: '16px', textAlign: 'center', fontWeight: 600, fontSize: '14px' }}>
        🎯 MODO DEMO · {ordenes.length} órdenes · Datos simulados
      </div>

      {/* CONEXIÓN */}
      <div className="connection-status">
        <span className="status-dot"></span>
        <span>🟢 MODO DEMO · Simulación activa</span>
      </div>

      {/* NOTIFICACIÓN */}
      {ultimoMovimiento && (
        <div className="movimiento-notificacion">{ultimoMovimiento.mensaje}</div>
      )}

      {/* HEADER */}
      <div className="ordenes-header">
        <div>
          <h1 className="header-titulo">
            📋 Gestión de Órdenes
            <span className="header-badge">{stats.total}</span>
          </h1>
          <div className="header-fecha">
            {tiempoReal.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^\w/, c => c.toUpperCase())}
          </div>
        </div>
        <div className="header-actions">
          <div className="search-box">
            <span>🔍</span>
            <input type="text" placeholder="Buscar orden..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
            {busqueda && <button onClick={() => setBusqueda('')} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>✕</button>}
          </div>
          <button className={`action-btn ${mostrarFiltros ? 'active' : ''}`} onClick={() => setMostrarFiltros(!mostrarFiltros)}>🎯</button>
          <button className={`action-btn ${vista === 'tabla' ? 'active' : ''}`} onClick={() => setVista('tabla')}>📋</button>
          <button className={`action-btn ${vista === 'tablero' ? 'active' : ''}`} onClick={() => setVista('tablero')}>🃏</button>
          <button className={`action-btn ${modoCompacto ? 'active' : ''}`} onClick={() => setModoCompacto(!modoCompacto)}>📏</button>
          <button className="action-btn" onClick={exportarExcel}>📥</button>
        </div>
      </div>

      {/* FILTROS AVANZADOS */}
      {mostrarFiltros && (
        <div className="filtros-avanzados">
          <div className="filtros-grid">
            <div className="filtro-grupo">
              <label>📍 Área</label>
              <select value={filtrosAvanzados.area} onChange={(e) => setFiltrosAvanzados({...filtrosAvanzados, area: e.target.value})}>
                <option value="todas">Todas</option>
                <option value="Sublimado">🔥 Sublimado</option>
                <option value="Plotter">🖨️ Plotter</option>
                <option value="Diseño">🎨 Diseño</option>
              </select>
            </div>
            <div className="filtro-grupo">
              <label>⏰ Turno</label>
              <select value={filtrosAvanzados.turno} onChange={(e) => setFiltrosAvanzados({...filtrosAvanzados, turno: e.target.value})}>
                <option value="todos">Todos</option>
                <option value="Mañana">🌅 Mañana</option>
                <option value="Tarde">🌇 Tarde</option>
                <option value="Noche">🌙 Noche</option>
              </select>
            </div>
            <div className="filtro-grupo">
              <label>⚠️ Prioridad</label>
              <select value={filtrosAvanzados.prioridad} onChange={(e) => setFiltrosAvanzados({...filtrosAvanzados, prioridad: e.target.value})}>
                <option value="todas">Todas</option>
                <option value="alta">🔴 Alta</option>
                <option value="media">🟡 Media</option>
                <option value="baja">🟢 Baja</option>
              </select>
            </div>
            <div className="filtro-grupo">
              <label>🔄 Ordenar</label>
              <select value={`${ordenamiento.campo}-${ordenamiento.direccion}`} onChange={(e) => {
                const [campo, dir] = e.target.value.split('-');
                setOrdenamiento({ campo, direccion: dir });
              }}>
                <option value="fechaInicioRaw-desc">Más recientes</option>
                <option value="fechaInicioRaw-asc">Más antiguos</option>
                <option value="minutosEnArea-desc">Más tiempo</option>
                <option value="progreso-asc">Menor progreso</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* KPIs */}
      <div className="kpi-grid">
        {[
          { icon: '📦', value: stats.total, label: 'Total', estado: 'todas' },
          { icon: '✅', value: stats.completadas, label: 'Completadas', estado: 'completado' },
          { icon: '⏳', value: stats.pendientes, label: 'Pendientes', estado: 'pendiente' },
          { icon: '⚙️', value: stats.enProceso, label: 'En Proceso', estado: 'en_proceso' },
          { icon: '🔴', value: stats.criticas, label: 'Alta Prioridad' },
          { icon: '⚠️', value: stats.retrasadas, label: 'Retrasadas' },
        ].map(kpi => (
          <div key={kpi.label} className="kpi-card" onClick={() => kpi.estado && setFiltroEstado(kpi.estado)}>
            <div className="kpi-icon">{kpi.icon}</div>
            <div>
              <span className="kpi-value">{kpi.value}</span>
              <span className="kpi-label">{kpi.label}</span>
            </div>
          </div>
        ))}
      </div>

      {/* FILTROS RÁPIDOS */}
      <div className="filtros-rapidos">
        {[
          { label: 'Todas', icon: '📋', estado: 'todas', count: stats.total },
          { label: 'En Proceso', icon: '⚙️', estado: 'en_proceso', count: stats.enProceso },
          { label: 'Pendiente', icon: '⏳', estado: 'pendiente', count: stats.pendientes },
          { label: 'Completado', icon: '✅', estado: 'completado', count: stats.completadas },
        ].map(f => (
          <button key={f.estado} className={`filtro-btn ${filtroEstado === f.estado ? 'active' : ''}`} onClick={() => setFiltroEstado(f.estado)}>
            {f.icon} {f.label} <span className="filtro-count">{f.count}</span>
          </button>
        ))}
      </div>

      {/* VISTA TABLERO */}
      {vista === 'tablero' && (
        <div className="ordenes-tablero">
          {ordenesPaginadas.map(o => (
            <div key={o.id} className={`orden-card ${o.estado}`} onClick={() => { setOrdenSeleccionada(o); setMostrarPanelDetalle(true); }}>
              <div className="card-header">
                <span className="card-id">{o.codigo}</span>
                <button className="favorito-btn" onClick={(e) => { e.stopPropagation(); setFavoritos(prev => prev.includes(o.id) ? prev.filter(f => f !== o.id) : [...prev, o.id]); }}>
                  {favoritos.includes(o.id) ? '★' : '☆'}
                </button>
              </div>
              <div className="card-producto">{o.producto}</div>
              <div className="card-cliente">{o.cliente}</div>
              <div className="card-area-turno">
                <span className="area-label">📍 ÁREA</span>
                <span className="area-valor">{o.area}</span>
              </div>
              <div className="card-fecha-info">
                <span className="fecha-label">📅 INICIO</span>
                <span className="fecha-valor">{formatFechaRelativa(o.fechaInicioRaw)}</span>
              </div>
              <div className="card-responsable">
                <span className="responsable-label">👤 RESPONSABLE</span>
                <span className="responsable-valor">{o.responsable}</span>
                <span className="tipo-responsable">{o.tipoResponsable}</span>
              </div>
              <div className="card-tiempo-area">
                <span className="tiempo-label">⏱️ TIEMPO EN ÁREA</span>
                <span className="tiempo-valor">{formatTiempo(o.minutosEnArea)}</span>
              </div>
              <div className="card-cantidad">
                <span className="cantidad-label">📦 CANTIDAD</span>
                <span className="cantidad-valor">{o.cantidad.toLocaleString()} uds</span>
              </div>
              <div className="progreso-container">
                <div className="progreso-barra"><div className="progreso-llenado" style={{ width: `${o.progreso}%` }}></div></div>
                <span className="progreso-porcentaje">{o.progreso}%</span>
              </div>
              <div className="card-badges">
                <span className="prioridad-badge" style={{ backgroundColor: getColor('prioridad', o.prioridad) }}>{getIcono('prioridad', o.prioridad)} {o.prioridad}</span>
                <span className="estado-badge" style={{ backgroundColor: getColor('estado', o.estado) }}>{getIcono('estado', o.estado)} {o.estado === 'completado' ? 'Listo' : o.estado === 'en_proceso' ? 'Proceso' : 'Pendiente'}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* VISTA TABLA */}
      {vista === 'tabla' && (
        <div className="tabla-container">
          <table>
            <thead>
              <tr><th>⭐</th><th>Código</th><th>Producto</th><th>Cliente</th><th>Área</th><th>Turno</th><th>Responsable</th><th>Inicio</th><th>Tiempo</th><th>Cantidad</th><th>Prioridad</th><th>Estado</th><th>Progreso</th></tr>
            </thead>
            <tbody>
              {ordenesPaginadas.map(o => (
                <tr key={o.id} onClick={() => { setOrdenSeleccionada(o); setMostrarPanelDetalle(true); }} style={{ cursor: 'pointer' }}>
                  <td><button className="favorito-btn" onClick={(e) => { e.stopPropagation(); setFavoritos(prev => prev.includes(o.id) ? prev.filter(f => f !== o.id) : [...prev, o.id]); }}>{favoritos.includes(o.id) ? '★' : '☆'}</button></td>
                  <td><strong>{o.codigo}</strong></td>
                  <td>{o.producto}</td>
                  <td>{o.cliente}</td>
                  <td>{o.area}</td>
                  <td>{o.turno}</td>
                  <td>{o.responsable}</td>
                  <td>{formatFechaRelativa(o.fechaInicioRaw)}</td>
                  <td>{formatTiempo(o.minutosEnArea)}</td>
                  <td>{o.cantidad.toLocaleString()}</td>
                  <td><span className="prioridad-badge" style={{ backgroundColor: getColor('prioridad', o.prioridad), fontSize: '10px', padding: '2px 8px' }}>{getIcono('prioridad', o.prioridad)} {o.prioridad}</span></td>
                  <td><span className="estado-badge" style={{ backgroundColor: getColor('estado', o.estado), fontSize: '10px', padding: '2px 8px' }}>{getIcono('estado', o.estado)}</span></td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <div style={{ width: '50px', height: '4px', background: '#e2e8f0', borderRadius: '4px' }}><div style={{ height: '100%', background: '#3b82f6', borderRadius: '4px', width: `${o.progreso}%` }}></div></div>
                      <span style={{ fontSize: '11px' }}>{o.progreso}%</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* PAGINACIÓN */}
      {totalPaginas > 1 && (
        <div className="paginacion">
          <button className="paginacion-btn" onClick={() => setPaginaActual(p => Math.max(1, p - 1))} disabled={paginaActual === 1}>←</button>
          {[...Array(totalPaginas)].map((_, i) => (
            <button key={i} className={`paginacion-btn ${paginaActual === i + 1 ? 'activo' : ''}`} onClick={() => setPaginaActual(i + 1)}>{i + 1}</button>
          ))}
          <button className="paginacion-btn" onClick={() => setPaginaActual(p => Math.min(totalPaginas, p + 1))} disabled={paginaActual === totalPaginas}>→</button>
        </div>
      )}

      {/* FOOTER */}
      <div className="ordenes-footer">
        <span>📊 {ordenesPaginadas.length} de {ordenesFiltradas.length} órdenes</span>
        <span>⭐ {favoritos.length} favoritos</span>
      </div>

      {/* MODAL DETALLE */}
      {mostrarPanelDetalle && ordenSeleccionada && (
        <div className="modal-overlay" onClick={() => setMostrarPanelDetalle(false)}>
          <div className="modal-detalle" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setMostrarPanelDetalle(false)}>✕</button>
            <h2>📋 {ordenSeleccionada.codigo}</h2>
            <div className="detalle-grid">
              {[
                ['Producto', ordenSeleccionada.producto],
                ['Cliente', ordenSeleccionada.cliente],
                ['Cantidad', `${ordenSeleccionada.cantidad.toLocaleString()} uds`],
                ['Área', ordenSeleccionada.area],
                ['Turno', ordenSeleccionada.turno],
                ['Responsable', ordenSeleccionada.responsable],
                ['Tipo', ordenSeleccionada.tipoResponsable],
                ['Tiempo en Área', formatTiempo(ordenSeleccionada.minutosEnArea)],
                ['Inicio', formatFechaRelativa(ordenSeleccionada.fechaInicioRaw)],
                ['Prioridad', ordenSeleccionada.prioridad],
                ['Estado', ordenSeleccionada.estado],
                ['Progreso', `${ordenSeleccionada.progreso}%`],
                ['Entrega', ordenSeleccionada.fechaEntrega || 'No definida'],
              ].map(([label, value]) => (
                <div key={label} className="detalle-item">
                  <label>{label}</label>
                  <span>{value}</span>
                </div>
              ))}
              <div className="detalle-item full-width">
                <label>Notas</label>
                <span>{ordenSeleccionada.notas || 'Sin notas'}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Ordenes;