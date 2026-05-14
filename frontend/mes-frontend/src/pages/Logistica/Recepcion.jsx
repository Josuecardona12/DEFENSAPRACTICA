import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import './Recepcion.css';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

// ============================================
// DATOS DEMO
// ============================================
const generarLotesDemo = () => {
  const ahora = new Date();
  const hace1h = new Date(ahora - 3600000);
  const hace2h = new Date(ahora - 7200000);
  const hace5h = new Date(ahora - 18000000);
  const ayer = new Date(ahora - 86400000);
  const hace3d = new Date(ahora - 259200000);
  const hace5d = new Date(ahora - 432000000);
  const hace7d = new Date(ahora - 604800000);
  const hace10d = new Date(ahora - 864000000);
  const hace15d = new Date(ahora - 1296000000);
  const hace20d = new Date(ahora - 1728000000);
  const hace25d = new Date(ahora - 2160000000);

  return [
    { id: 1, codigo: 'LOT-101', producto: 'Camiseta Deportiva', cliente: 'Nike Sportswear', cantidad: 500, prioridad: 'alta', area_actual: 'Sublimado', turno: 'Mañana', fecha_inicio: hace1h.toISOString(), observaciones: 'Urgente - Cliente VIP' },
    { id: 2, codigo: 'LOT-102', producto: 'Taza Corporativa', cliente: 'Google México', cantidad: 1000, prioridad: 'media', area_actual: 'Producción', turno: 'Mañana', fecha_inicio: hace2h.toISOString(), observaciones: '' },
    { id: 3, codigo: 'LOT-103', producto: 'Gorra Promocional', cliente: 'Coca-Cola', cantidad: 2000, prioridad: 'alta', area_actual: 'Diseño', turno: 'Tarde', fecha_inicio: hace5h.toISOString(), observaciones: 'Requiere aprobación de diseño' },
    { id: 4, codigo: 'LOT-104', producto: 'Lona Publicitaria', cliente: 'Eventos Corporativos', cantidad: 50, prioridad: 'media', area_actual: 'Plotter', turno: 'Tarde', fecha_inicio: ayer.toISOString(), observaciones: '' },
    { id: 5, codigo: 'LOT-105', producto: 'Playera Dry-Fit', cliente: 'Adidas', cantidad: 3000, prioridad: 'alta', area_actual: 'Sublimado', turno: 'Noche', fecha_inicio: hace3d.toISOString(), observaciones: 'Pedido grande - Prioridad máxima' },
    { id: 6, codigo: 'LOT-106', producto: 'Termo Personalizado', cliente: 'Starbucks', cantidad: 750, prioridad: 'baja', area_actual: 'Producción', turno: 'Mañana', fecha_inicio: hace5d.toISOString(), observaciones: '' },
    { id: 7, codigo: 'LOT-107', producto: 'Mousepad Corporativo', cliente: 'Microsoft', cantidad: 5000, prioridad: 'media', area_actual: 'Calidad', turno: 'Mañana', fecha_inicio: hace7d.toISOString(), observaciones: 'Control de calidad final' },
    { id: 8, codigo: 'LOT-108', producto: 'Bolsa Ecológica', cliente: 'Walmart', cantidad: 10000, prioridad: 'baja', area_actual: 'Almacén', turno: 'Noche', fecha_inicio: hace10d.toISOString(), observaciones: 'Almacenado para distribución' },
    { id: 9, codigo: 'LOT-109', producto: 'Calendario 2026', cliente: 'Office Depot', cantidad: 2000, prioridad: 'media', area_actual: 'Producción', turno: 'Tarde', fecha_inicio: hace15d.toISOString(), observaciones: '' },
    { id: 10, codigo: 'LOT-110', producto: 'Bandera Institucional', cliente: 'Gobierno Federal', cantidad: 150, prioridad: 'alta', area_actual: 'Diseño', turno: 'Mañana', fecha_inicio: hace20d.toISOString(), observaciones: 'Aprobación gubernamental requerida' },
    { id: 11, codigo: 'LOT-111', producto: 'Puzzle Educativo', cliente: 'SEP', cantidad: 8000, prioridad: 'media', area_actual: 'Corte', turno: 'Mañana', fecha_inicio: hace25d.toISOString(), observaciones: 'Proyecto educativo nacional' },
    { id: 12, codigo: 'LOT-112', producto: 'Delantal Industrial', cliente: 'CEMEX', cantidad: 400, prioridad: 'baja', area_actual: 'RH', turno: 'Tarde', fecha_inicio: new Date().toISOString(), observaciones: 'Recién ingresado' },
  ];
};

// ============================================
// ÁREAS DESTINO
// ============================================
const AREAS_DESTINO = [
  { id: 1, nombre: 'Producción', icono: '🏭', color: '#3b82f6', descripcion: 'Línea principal' },
  { id: 2, nombre: 'Diseño', icono: '🎨', color: '#8b5cf6', descripcion: 'Departamento creativo' },
  { id: 3, nombre: 'Plotter', icono: '✂️', color: '#a855f7', descripcion: 'Corte plotter' },
  { id: 4, nombre: 'Corte', icono: '🔪', color: '#f59e0b', descripcion: 'Área de corte' },
  { id: 5, nombre: 'Sublimado', icono: '🖨️', color: '#ec4899', descripcion: 'Sublimación' },
  { id: 6, nombre: 'Calidad', icono: '✅', color: '#10b981', descripcion: 'Control calidad' },
  { id: 7, nombre: 'RH', icono: '👥', color: '#6366f1', descripcion: 'Recursos Humanos' },
  { id: 8, nombre: 'Almacén', icono: '📦', color: '#14b8a6', descripcion: 'Almacenamiento' },
];

const PRIORIDADES = [
  { valor: 'alta', label: '🔴 Alta', color: '#ef4444' },
  { valor: 'media', label: '🟡 Media', color: '#f59e0b' },
  { valor: 'baja', label: '🟢 Baja', color: '#10b981' },
];

const Recepcion = () => {
  // Estados
  const [loading, setLoading] = useState(false);
  const [notificacion, setNotificacion] = useState({ mostrar: false, mensaje: '', tipo: '' });
  const [vista, setVista] = useState('registro');
  const [modoOscuro, setModoOscuro] = useState(false);
  const [lotesRecientes, setLotesRecientes] = useState(generarLotesDemo());
  const [ultimoMovimiento, setUltimoMovimiento] = useState(null);
  
  // Formulario
  const [formData, setFormData] = useState({
    codigo: '', producto: '', cliente: '', cantidad: '',
    prioridad: 'media', areaDestino: 'Producción', turno: 'Mañana',
    fechaEntrega: '', observaciones: ''
  });
  
  // Escáner
  const [modoEscaneo, setModoEscaneo] = useState(false);
  const [codigoEscaneado, setCodigoEscaneado] = useState('');
  const [escaneando, setEscaneando] = useState(false);
  
  // Filtros
  const [filtroBusqueda, setFiltroBusqueda] = useState('');
  const [filtroArea, setFiltroArea] = useState('todas');
  
  // Refs
  const codigoInputRef = useRef(null);
  const cantidadInputRef = useRef(null);
  const scannerInputRef = useRef(null);

  // ================ ESTADÍSTICAS ================
  const estadisticas = useMemo(() => {
    const ahora = new Date();
    const hoy = ahora.toDateString();
    const hace7d = new Date(ahora - 7 * 86400000);
    const hace30d = new Date(ahora - 30 * 86400000);
    
    const totalHoy = lotesRecientes.filter(l => new Date(l.fecha_inicio).toDateString() === hoy).length;
    const totalSemana = lotesRecientes.filter(l => new Date(l.fecha_inicio) >= hace7d).length;
    const totalMes = lotesRecientes.filter(l => new Date(l.fecha_inicio) >= hace30d).length;
    
    const porArea = AREAS_DESTINO.map(a => ({
      ...a,
      cantidad: lotesRecientes.filter(l => l.area_actual === a.nombre).length
    })).filter(a => a.cantidad > 0).sort((a, b) => b.cantidad - a.cantidad);
    
    const porPrioridad = PRIORIDADES.map(p => ({
      ...p,
      cantidad: lotesRecientes.filter(l => l.prioridad === p.valor).length
    })).filter(p => p.cantidad > 0);
    
    return { totalHoy, totalSemana, totalMes, porArea, porPrioridad };
  }, [lotesRecientes]);

  // ================ FUNCIONES ================
  const mostrarNotificacion = useCallback((mensaje, tipo = 'info') => {
    setNotificacion({ mostrar: true, mensaje, tipo });
    setTimeout(() => setNotificacion({ mostrar: false, mensaje: '', tipo: '' }), 3500);
  }, []);

  // Registrar lote
  const handleRegistrarLote = useCallback((e) => {
    if (e) e.preventDefault();
    
    if (!formData.codigo.trim()) {
      mostrarNotificacion('❌ El código del lote es requerido', 'error');
      codigoInputRef.current?.focus();
      return;
    }
    
    if (!formData.cantidad || parseInt(formData.cantidad) <= 0) {
      mostrarNotificacion('❌ La cantidad debe ser mayor a 0', 'error');
      cantidadInputRef.current?.focus();
      return;
    }
    
    // Verificar duplicado
    if (lotesRecientes.some(l => l.codigo === formData.codigo.toUpperCase())) {
      mostrarNotificacion(`⚠️ El código ${formData.codigo} ya existe`, 'warning');
      return;
    }
    
    setLoading(true);
    
    setTimeout(() => {
      const nuevoLote = {
        id: Date.now(),
        codigo: formData.codigo.toUpperCase(),
        producto: formData.producto || 'Pendiente',
        cliente: formData.cliente || 'Pendiente',
        cantidad: parseInt(formData.cantidad) || 0,
        prioridad: formData.prioridad,
        area_actual: formData.areaDestino,
        turno: formData.turno,
        fecha_inicio: new Date().toISOString(),
        fecha_entrega: formData.fechaEntrega || null,
        observaciones: formData.observaciones
      };
      
      setLotesRecientes(prev => [nuevoLote, ...prev]);
      
      setUltimoMovimiento({ mensaje: `✅ ${nuevoLote.codigo} registrado → ${nuevoLote.area_actual}`, tipo: 'exito' });
      setTimeout(() => setUltimoMovimiento(null), 3000);
      
      mostrarNotificacion(`✅ Lote ${formData.codigo} registrado y enviado a ${formData.areaDestino}`, 'exito');
      
      // Limpiar formulario
      setFormData({
        codigo: '', producto: '', cliente: '', cantidad: '',
        prioridad: 'media', areaDestino: 'Producción', turno: 'Mañana',
        fechaEntrega: '', observaciones: ''
      });
      
      setLoading(false);
      setTimeout(() => codigoInputRef.current?.focus(), 100);
    }, 500);
  }, [formData, lotesRecientes, mostrarNotificacion]);

  // Escanear
  const handleEscanear = useCallback(() => {
    if (!codigoEscaneado || escaneando) return;
    
    setEscaneando(true);
    
    setTimeout(() => {
      if (lotesRecientes.some(l => l.codigo === codigoEscaneado.toUpperCase())) {
        mostrarNotificacion(`⚠️ El código ${codigoEscaneado} ya está registrado`, 'warning');
        setCodigoEscaneado('');
        setEscaneando(false);
        scannerInputRef.current?.focus();
        return;
      }
      
      setFormData(prev => ({ ...prev, codigo: codigoEscaneado.toUpperCase() }));
      setCodigoEscaneado('');
      setModoEscaneo(false);
      setEscaneando(false);
      
      mostrarNotificacion(`📷 Código ${codigoEscaneado} escaneado`, 'info');
      setTimeout(() => cantidadInputRef.current?.focus(), 100);
    }, 400);
  }, [codigoEscaneado, escaneando, lotesRecientes, mostrarNotificacion]);

  // Limpiar
  const handleLimpiar = useCallback(() => {
    setFormData({
      codigo: '', producto: '', cliente: '', cantidad: '',
      prioridad: 'media', areaDestino: 'Producción', turno: 'Mañana',
      fechaEntrega: '', observaciones: ''
    });
    codigoInputRef.current?.focus();
    mostrarNotificacion('🧹 Formulario limpiado', 'info');
  }, [mostrarNotificacion]);

  // Exportar
  const exportarExcel = useCallback(() => {
    const data = lotesFiltrados.length > 0 ? lotesFiltrados : lotesRecientes;
    const exportData = data.map(l => ({
      'Código': l.codigo, 'Producto': l.producto, 'Cliente': l.cliente,
      'Cantidad': l.cantidad, 'Prioridad': l.prioridad,
      'Área': l.area_actual, 'Turno': l.turno,
      'Fecha': new Date(l.fecha_inicio).toLocaleString(),
      'Observaciones': l.observaciones || ''
    }));
    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Recepcion');
    XLSX.writeFile(wb, `recepcion_${new Date().toISOString().split('T')[0]}.xlsx`);
    mostrarNotificacion('📥 Reporte exportado', 'exito');
  }, [lotesRecientes, mostrarNotificacion]);

  // Filtros
  const lotesFiltrados = useMemo(() => {
    let filtrado = [...lotesRecientes];
    if (filtroBusqueda) {
      const term = filtroBusqueda.toLowerCase();
      filtrado = filtrado.filter(l => 
        l.codigo?.toLowerCase().includes(term) ||
        l.producto?.toLowerCase().includes(term) ||
        l.cliente?.toLowerCase().includes(term)
      );
    }
    if (filtroArea !== 'todas') {
      filtrado = filtrado.filter(l => l.area_actual === filtroArea);
    }
    return filtrado.sort((a, b) => new Date(b.fecha_inicio) - new Date(a.fecha_inicio));
  }, [lotesRecientes, filtroBusqueda, filtroArea]);

  // Efectos
  useEffect(() => {
    const interval = setInterval(() => {
      const areas = AREAS_DESTINO.map(a => a.nombre);
      const area = areas[Math.floor(Math.random() * areas.length)];
      setUltimoMovimiento({ mensaje: `📍 Movimiento detectado → ${area}`, tipo: 'info' });
      setTimeout(() => setUltimoMovimiento(null), 3000);
    }, 20000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    codigoInputRef.current?.focus();
  }, [vista]);

  useEffect(() => {
    if (modoEscaneo) scannerInputRef.current?.focus();
  }, [modoEscaneo]);

  // ================ RENDER ================
  return (
    <div className={`recepcion-container ${modoOscuro ? 'dark-mode' : ''}`} style={{
      minHeight: '100vh', background: modoOscuro ? '#0f172a' : '#f8fafc',
      color: modoOscuro ? '#e2e8f0' : '#1e293b', padding: '24px',
      fontFamily: "'Inter', system-ui, sans-serif", transition: 'all 0.3s'
    }}>
      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }
        
        .recepcion-header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px; margin-bottom: 24px; background: ${modoOscuro ? '#1e293b' : 'white'}; border-radius: 16px; padding: 20px 24px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; }
        .header-left { display: flex; align-items: center; gap: 16px; }
        .logo { display: flex; align-items: center; gap: 10px; }
        .logo span:first-child { font-size: 32px; }
        .logo h1 { font-size: 20px; font-weight: 800; }
        .logo > div span { font-size: 12px; color: #94a3b8; }
        .connection-badge { display: flex; align-items: center; gap: 6px; padding: 6px 14px; border-radius: 20px; font-size: 12px; font-weight: 600; }
        .connection-badge.online { background: rgba(16,185,129,0.15); color: #10b981; }
        .dot { width: 8px; height: 8px; border-radius: 50%; background: currentColor; animation: pulse 2s infinite; }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.3} }
        
        .stats-mini { display: flex; gap: 16px; }
        .stat { display: flex; flex-direction: column; align-items: center; padding: 10px 16px; background: ${modoOscuro ? '#0f172a' : '#f1f5f9'}; border-radius: 12px; }
        .stat .value { font-size: 22px; font-weight: 800; }
        .stat .label { font-size: 11px; color: #94a3b8; }
        
        .nav-tabs { display: flex; gap: 4px; background: ${modoOscuro ? '#0f172a' : '#f1f5f9'}; padding: 4px; border-radius: 12px; }
        .tab { padding: 10px 20px; border: none; border-radius: 10px; cursor: pointer; font-weight: 600; font-size: 13px; background: transparent; color: ${modoOscuro ? '#94a3b8' : '#64748b'}; transition: all 0.2s; }
        .tab.active { background: #3b82f6; color: white; }
        .theme-toggle { width: 40px; height: 40px; border-radius: 50%; border: none; cursor: pointer; font-size: 18px; background: ${modoOscuro ? '#334155' : '#e2e8f0'}; }
        
        .registro-card, .historial-view, .estadisticas-view { background: ${modoOscuro ? '#1e293b' : 'white'}; border-radius: 20px; padding: 28px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; margin-bottom: 20px; }
        .registro-card h2 { font-size: 22px; margin-bottom: 4px; }
        .registro-card > p { font-size: 13px; color: #94a3b8; margin-bottom: 20px; }
        
        .scanner-toggle { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; }
        .scanner-btn { padding: 10px 20px; border: 2px dashed #3b82f6; border-radius: 10px; cursor: pointer; background: transparent; color: #3b82f6; font-weight: 600; transition: all 0.2s; }
        .scanner-btn.active { background: #3b82f6; color: white; border-style: solid; }
        .shortcut-hint { font-size: 11px; color: #94a3b8; }
        kbd { padding: 2px 8px; background: ${modoOscuro ? '#334155' : '#e2e8f0'}; border-radius: 4px; font-family: monospace; font-size: 12px; }
        
        .scanner-input-group { display: flex; gap: 8px; margin-bottom: 20px; }
        .input-wrapper { display: flex; align-items: center; flex: 1; gap: 8px; padding: 12px 16px; background: ${modoOscuro ? '#0f172a' : '#f8fafc'}; border-radius: 10px; border: 2px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; }
        .input-wrapper:focus-within { border-color: #3b82f6; }
        .input-wrapper input { border: none; background: transparent; outline: none; font-size: 15px; color: inherit; width: 100%; }
        
        .registro-form { display: flex; flex-direction: column; gap: 16px; }
        .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        .form-group { display: flex; flex-direction: column; gap: 6px; }
        .form-group.full-width { grid-column: 1 / -1; }
        .form-group label { font-size: 12px; font-weight: 600; color: #64748b; }
        .form-input, .form-select, .form-textarea { padding: 12px 16px; border-radius: 10px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; background: ${modoOscuro ? '#0f172a' : '#f8fafc'}; color: inherit; font-size: 14px; transition: all 0.2s; }
        .form-input:focus, .form-select:focus, .form-textarea:focus { outline: none; border-color: #3b82f6; box-shadow: 0 0 0 3px rgba(59,130,246,0.15); }
        
        .areas-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; }
        .area-btn { display: flex; align-items: center; gap: 8px; padding: 10px 14px; border-radius: 10px; border: 2px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; cursor: pointer; background: transparent; color: inherit; transition: all 0.2s; }
        .area-btn.selected { border-color: var(--area-color); background: color-mix(in srgb, var(--area-color) 15%, transparent); }
        .area-icon { font-size: 18px; }
        .area-name { font-weight: 600; font-size: 13px; }
        .area-desc { font-size: 10px; color: #94a3b8; display: none; }
        
        .prioridad-buttons { display: flex; gap: 8px; }
        .prioridad-btn { padding: 10px 18px; border-radius: 10px; border: 2px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; cursor: pointer; background: transparent; color: inherit; font-weight: 600; font-size: 13px; transition: all 0.2s; }
        .prioridad-btn.selected { border-color: var(--priority-color); background: color-mix(in srgb, var(--priority-color) 15%, transparent); }
        
        .form-actions { display: flex; gap: 12px; justify-content: flex-end; }
        .btn-primary, .btn-secondary, .apply-btn, .export-btn { padding: 12px 24px; border-radius: 10px; cursor: pointer; font-weight: 600; font-size: 14px; border: none; transition: all 0.2s; }
        .btn-primary { background: linear-gradient(135deg, #3b82f6, #8b5cf6); color: white; }
        .btn-secondary { background: ${modoOscuro ? '#334155' : '#e2e8f0'}; color: inherit; }
        .apply-btn { background: #10b981; color: white; }
        .export-btn { background: #f59e0b; color: white; font-size: 12px; }
        .btn-primary:hover, .btn-secondary:hover, .apply-btn:hover, .export-btn:hover { transform: translateY(-1px); opacity: 0.9; }
        .btn-primary:disabled, .apply-btn:disabled { opacity: 0.5; cursor: not-allowed; }
        
        .historial-header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; margin-bottom: 20px; }
        .historial-actions { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
        .search-box { display: flex; align-items: center; gap: 8px; padding: 10px 16px; background: ${modoOscuro ? '#0f172a' : '#f8fafc'}; border-radius: 10px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; }
        .search-box input { border: none; background: transparent; outline: none; font-size: 14px; color: inherit; width: 180px; }
        .filter-select { padding: 10px 16px; border-radius: 10px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; background: ${modoOscuro ? '#0f172a' : '#f8fafc'}; color: inherit; font-size: 13px; }
        
        .historial-table-wrapper { overflow-x: auto; max-height: 500px; overflow-y: auto; }
        table { width: 100%; border-collapse: collapse; font-size: 13px; }
        th { text-align: left; padding: 14px 12px; background: ${modoOscuro ? '#0f172a' : '#f8fafc'}; border-bottom: 2px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; color: #94a3b8; font-size: 11px; text-transform: uppercase; font-weight: 600; position: sticky; top: 0; z-index: 10; }
        td { padding: 12px; border-bottom: 1px solid ${modoOscuro ? '#1e293b' : '#f1f5f9'}; }
        tr:hover td { background: ${modoOscuro ? 'rgba(59,130,246,0.05)' : 'rgba(59,130,246,0.02)'}; }
        td.code { font-weight: 700; color: #3b82f6; }
        
        .priority-badge { padding: 4px 10px; border-radius: 12px; font-size: 11px; font-weight: 600; }
        .priority-badge.alta { background: #fee2e2; color: #991b1b; }
        .priority-badge.media { background: #fef3c7; color: #92400e; }
        .priority-badge.baja { background: #d1fae5; color: #065f46; }
        .area-badge { padding: 4px 10px; border-radius: 12px; font-size: 11px; background: ${modoOscuro ? '#334155' : '#f1f5f9'}; }
        
        .stats-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin-bottom: 24px; }
        .stats-card { background: ${modoOscuro ? '#0f172a' : '#f8fafc'}; border-radius: 14px; padding: 20px; display: flex; align-items: center; gap: 14px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; }
        .stats-icon { font-size: 36px; }
        .stats-value { font-size: 28px; font-weight: 800; display: block; }
        .stats-label { font-size: 12px; color: #94a3b8; }
        
        .stats-charts { display: grid; grid-template-columns: repeat(auto-fit, minmax(350px, 1fr)); gap: 20px; }
        .chart-card { background: ${modoOscuro ? '#0f172a' : '#f8fafc'}; border-radius: 14px; padding: 20px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; }
        .chart-card h3 { font-size: 15px; margin-bottom: 16px; }
        
        .area-stat-item, .area-stat-full, .prioridad-stat { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; font-size: 13px; }
        .area-bar, .area-bar-full, .prioridad-bar { flex: 1; height: 8px; background: ${modoOscuro ? '#334155' : '#e2e8f0'}; border-radius: 10px; overflow: hidden; }
        .area-fill, .area-fill-full, .prioridad-fill { height: 100%; border-radius: 10px; transition: width 0.6s ease; }
        .area-count, .area-value, .prioridad-value { font-weight: 700; min-width: 24px; text-align: right; }
        
        .toast { position: fixed; top: 80px; right: 20px; z-index: 1000; padding: 14px 24px; border-radius: 30px; font-weight: 600; box-shadow: 0 8px 30px rgba(0,0,0,0.15); display: flex; align-items: center; gap: 8px; animation: slideDown 0.3s ease; }
        .toast.exito { background: #10b981; color: white; }
        .toast.error { background: #ef4444; color: white; }
        .toast.warning { background: #f59e0b; color: #1e293b; }
        .toast.info { background: #3b82f6; color: white; }
        @keyframes slideDown { from { transform: translateY(-20px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
        
        .movimiento-flotante { position: fixed; bottom: 20px; right: 20px; background: linear-gradient(135deg, #3b82f6, #8b5cf6); color: white; padding: 12px 20px; border-radius: 30px; z-index: 1000; animation: slideUp 0.3s ease; font-weight: 500; }
        @keyframes slideUp { from { transform: translateY(100px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
        
        .empty-state { text-align: center; padding: 60px; color: #94a3b8; }
        .empty-state span { font-size: 56px; display: block; margin-bottom: 12px; }
        
        .spinner-small { width: 16px; height: 16px; border: 2px solid rgba(255,255,255,0.3); border-top-color: white; border-radius: 50%; animation: spin 0.6s linear infinite; display: inline-block; margin-right: 8px; }
        @keyframes spin { to { transform: rotate(360deg); } }
        
        @media (max-width: 768px) {
          .recepcion-container { padding: 12px; }
          .form-row { grid-template-columns: 1fr; }
          .stats-mini { display: none; }
          .areas-grid { grid-template-columns: repeat(4, 1fr); }
          .historial-header { flex-direction: column; align-items: stretch; }
        }
      `}</style>

      {/* BANNER DEMO */}
      <div style={{ background: 'linear-gradient(135deg, #667eea, #764ba2)', color: 'white', padding: '10px 20px', borderRadius: '12px', marginBottom: '16px', textAlign: 'center', fontWeight: 600, fontSize: '14px' }}>
        🎯 MODO DEMO · Recepción · {lotesRecientes.length} lotes registrados
      </div>

      {/* TOAST */}
      {notificacion.mostrar && (
        <div className={`toast ${notificacion.tipo}`}>
          <span>{notificacion.tipo === 'exito' ? '✅' : notificacion.tipo === 'error' ? '❌' : notificacion.tipo === 'warning' ? '⚠️' : 'ℹ️'}</span>
          <span>{notificacion.mensaje}</span>
        </div>
      )}

      {/* MOVIMIENTO */}
      {ultimoMovimiento && (
        <div className="movimiento-flotante">{ultimoMovimiento.mensaje}</div>
      )}

      {/* HEADER */}
      <header className="recepcion-header">
        <div className="header-left">
          <div className="logo">
            <span>📦</span>
            <div>
              <h1>RECEPCIÓN</h1>
              <span>Registro y Control de Lotes</span>
            </div>
          </div>
          <div className="connection-badge online">
            <span className="dot" />
            <span>DEMO Activa</span>
          </div>
        </div>
        
        <div className="stats-mini">
          <div className="stat"><span className="value">{estadisticas.totalHoy}</span><span className="label">Hoy</span></div>
          <div className="stat"><span className="value">{estadisticas.totalSemana}</span><span className="label">Semana</span></div>
          <div className="stat"><span className="value">{estadisticas.totalMes}</span><span className="label">Mes</span></div>
        </div>
        
        <div className="header-right">
          <div className="nav-tabs">
            <button className={`tab ${vista === 'registro' ? 'active' : ''}`} onClick={() => setVista('registro')}>📝 Registro</button>
            <button className={`tab ${vista === 'historial' ? 'active' : ''}`} onClick={() => setVista('historial')}>📋 Historial</button>
            <button className={`tab ${vista === 'estadisticas' ? 'active' : ''}`} onClick={() => setVista('estadisticas')}>📊 Stats</button>
          </div>
          <button className="theme-toggle" onClick={() => setModoOscuro(!modoOscuro)}>{modoOscuro ? '☀️' : '🌙'}</button>
        </div>
      </header>

      {/* VISTA REGISTRO */}
      {vista === 'registro' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: '20px', alignItems: 'start' }}>
          <div className="registro-card">
            <h2>📝 Registrar Nuevo Lote</h2>
            <p>Ingresa los datos del lote para darle entrada al sistema</p>
            
            <div className="scanner-toggle">
              <button className={`scanner-btn ${modoEscaneo ? 'active' : ''}`} onClick={() => setModoEscaneo(!modoEscaneo)}>
                📷 {modoEscaneo ? 'Salir' : 'Activar escáner'}
              </button>
              <span className="shortcut-hint"><kbd>/</kbd> escáner</span>
            </div>
            
            {modoEscaneo && (
              <div className="scanner-input-group">
                <div className="input-wrapper">
                  <span>🔍</span>
                  <input ref={scannerInputRef} type="text" value={codigoEscaneado}
                    onChange={(e) => setCodigoEscaneado(e.target.value.toUpperCase())}
                    onKeyDown={(e) => e.key === 'Enter' && handleEscanear()}
                    placeholder="Escanea el código..." autoFocus />
                  {codigoEscaneado && <button onClick={() => setCodigoEscaneado('')} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>✕</button>}
                </div>
                <button className="apply-btn" onClick={handleEscanear} disabled={!codigoEscaneado || escaneando}>
                  {escaneando ? '...' : 'Aplicar'}
                </button>
              </div>
            )}
            
            <form onSubmit={handleRegistrarLote} className="registro-form">
              <div className="form-row">
                <div className="form-group">
                  <label>🔖 Código *</label>
                  <input ref={codigoInputRef} type="text" className="form-input" value={formData.codigo}
                    onChange={(e) => setFormData({...formData, codigo: e.target.value.toUpperCase()})}
                    placeholder="LOT-001" disabled={modoEscaneo} autoFocus />
                </div>
                <div className="form-group">
                  <label>📦 Cantidad *</label>
                  <input ref={cantidadInputRef} type="number" className="form-input" value={formData.cantidad}
                    onChange={(e) => setFormData({...formData, cantidad: e.target.value})}
                    placeholder="0" min="1" />
                </div>
              </div>
              
              <div className="form-row">
                <div className="form-group">
                  <label>🏷️ Producto</label>
                  <input type="text" className="form-input" value={formData.producto}
                    onChange={(e) => setFormData({...formData, producto: e.target.value})} placeholder="Nombre del producto" />
                </div>
                <div className="form-group">
                  <label>👤 Cliente</label>
                  <input type="text" className="form-input" value={formData.cliente}
                    onChange={(e) => setFormData({...formData, cliente: e.target.value})} placeholder="Nombre del cliente" />
                </div>
              </div>
              
              <div className="form-group full-width">
                <label>📍 Área de Destino *</label>
                <div className="areas-grid">
                  {AREAS_DESTINO.map(area => (
                    <button key={area.id} type="button"
                      className={`area-btn ${formData.areaDestino === area.nombre ? 'selected' : ''}`}
                      style={{ '--area-color': area.color }}
                      onClick={() => setFormData({...formData, areaDestino: area.nombre})}>
                      <span>{area.icono}</span><span>{area.nombre}</span>
                    </button>
                  ))}
                </div>
              </div>
              
              <div className="form-row">
                <div className="form-group">
                  <label>⚡ Prioridad</label>
                  <div className="prioridad-buttons">
                    {PRIORIDADES.map(p => (
                      <button key={p.valor} type="button"
                        className={`prioridad-btn ${formData.prioridad === p.valor ? 'selected' : ''}`}
                        style={{ '--priority-color': p.color }}
                        onClick={() => setFormData({...formData, prioridad: p.valor})}>
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="form-group">
                  <label>⏰ Turno</label>
                  <select className="form-select" value={formData.turno}
                    onChange={(e) => setFormData({...formData, turno: e.target.value})}>
                    <option>🌅 Mañana</option>
                    <option>☀️ Tarde</option>
                    <option>🌙 Noche</option>
                  </select>
                </div>
              </div>
              
              <div className="form-group">
                <label>📝 Observaciones</label>
                <textarea className="form-textarea" rows="2" value={formData.observaciones}
                  onChange={(e) => setFormData({...formData, observaciones: e.target.value})}
                  placeholder="Notas adicionales..." />
              </div>
              
              <div className="form-actions">
                <button type="button" className="btn-secondary" onClick={handleLimpiar}>🧹 Limpiar</button>
                <button type="submit" className="btn-primary" disabled={loading}>
                  {loading ? <><span className="spinner-small"></span>Registrando...</> : '✅ Registrar Lote'}
                </button>
              </div>
            </form>
          </div>
          
          {/* Resumen Áreas */}
          <div className="chart-card">
            <h3>📊 Distribución</h3>
            {estadisticas.porArea.map(area => (
              <div key={area.id} className="area-stat-item">
                <span>{area.icono}</span>
                <span style={{ fontSize: '12px', minWidth: '80px' }}>{area.nombre}</span>
                <div className="area-bar">
                  <div className="area-fill" style={{ width: `${(area.cantidad / Math.max(...estadisticas.porArea.map(a => a.cantidad), 1)) * 100}%`, background: area.color }} />
                </div>
                <span className="area-count">{area.cantidad}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* VISTA HISTORIAL */}
      {vista === 'historial' && (
        <div className="historial-view">
          <div className="historial-header">
            <h2>📋 Historial de Ingresos</h2>
            <div className="historial-actions">
              <div className="search-box">
                <span>🔍</span>
                <input type="text" placeholder="Buscar..." value={filtroBusqueda} onChange={(e) => setFiltroBusqueda(e.target.value)} />
              </div>
              <select className="filter-select" value={filtroArea} onChange={(e) => setFiltroArea(e.target.value)}>
                <option value="todas">Todas</option>
                {AREAS_DESTINO.map(a => <option key={a.id} value={a.nombre}>{a.icono} {a.nombre}</option>)}
              </select>
              <button className="export-btn" onClick={exportarExcel}>📥 Excel</button>
            </div>
          </div>
          
          {lotesFiltrados.length === 0 ? (
            <div className="empty-state"><span>📭</span><p>No hay lotes</p></div>
          ) : (
            <div className="historial-table-wrapper">
              <table>
                <thead><tr><th>Código</th><th>Producto</th><th>Cliente</th><th>Cant</th><th>Prioridad</th><th>Área</th><th>Turno</th><th>Fecha</th></tr></thead>
                <tbody>
                  {lotesFiltrados.map(l => (
                    <tr key={l.id}>
                      <td className="code">{l.codigo}</td>
                      <td>{l.producto}</td>
                      <td>{l.cliente}</td>
                      <td>{l.cantidad.toLocaleString()}</td>
                      <td><span className={`priority-badge ${l.prioridad}`}>{l.prioridad === 'alta' ? '🔴 Alta' : l.prioridad === 'media' ? '🟡 Media' : '🟢 Baja'}</span></td>
                      <td><span className="area-badge">{AREAS_DESTINO.find(a => a.nombre === l.area_actual)?.icono} {l.area_actual}</span></td>
                      <td>{l.turno}</td>
                      <td>{new Date(l.fecha_inicio).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* VISTA ESTADÍSTICAS */}
      {vista === 'estadisticas' && (
        <div className="estadisticas-view">
          <h2>📊 Estadísticas de Recepción</h2>
          
          <div className="stats-cards" style={{ marginTop: '16px' }}>
            {[
              { icon: '📦', value: estadisticas.totalHoy, label: 'Ingresos Hoy' },
              { icon: '📅', value: estadisticas.totalSemana, label: 'Esta Semana' },
              { icon: '📈', value: estadisticas.totalMes, label: 'Este Mes' },
              { icon: '🎯', value: lotesRecientes.length, label: 'Total Registros' },
            ].map(s => (
              <div key={s.label} className="stats-card">
                <span className="stats-icon">{s.icon}</span>
                <div><span className="stats-value">{s.value}</span><span className="stats-label">{s.label}</span></div>
              </div>
            ))}
          </div>
          
          <div className="stats-charts">
            <div className="chart-card">
              <h3>📍 Distribución por Área</h3>
              {estadisticas.porArea.map(area => (
                <div key={area.id} className="area-stat-full">
                  <span>{area.icono} {area.nombre}</span>
                  <div className="area-bar-full">
                    <div className="area-fill-full" style={{ width: `${(area.cantidad / Math.max(...estadisticas.porArea.map(a => a.cantidad), 1)) * 100}%`, background: area.color }} />
                  </div>
                  <span className="area-value">{area.cantidad}</span>
                </div>
              ))}
            </div>
            <div className="chart-card">
              <h3>⚡ Por Prioridad</h3>
              {estadisticas.porPrioridad.map(p => (
                <div key={p.valor} className="prioridad-stat">
                  <span>{p.label}</span>
                  <div className="prioridad-bar">
                    <div className="prioridad-fill" style={{ width: `${(p.cantidad / Math.max(...estadisticas.porPrioridad.map(pr => pr.cantidad), 1)) * 100}%`, background: p.color }} />
                  </div>
                  <span className="prioridad-value">{p.cantidad}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Recepcion;