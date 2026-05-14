import React, { useState, useEffect, useRef, useCallback } from 'react';
import './Micelanios.css';

// ============================================
// DATOS DEMO
// ============================================
const LOTES_DEMO = [
  { id: 1, codigo: 'LOTE-MIC-001', registros_count: 15, created_at: '2026-05-10T08:00:00', color_hex: '#3b82f6', icono: '📦' },
  { id: 2, codigo: 'LOTE-MIC-002', registros_count: 8, created_at: '2026-05-11T10:30:00', color_hex: '#10b981', icono: '📦' },
  { id: 3, codigo: 'LOTE-MIC-003', registros_count: 22, created_at: '2026-05-12T07:15:00', color_hex: '#f59e0b', icono: '📦' },
];

const generarRegistrosDemo = (loteId) => {
  const tipos = ['Twill', 'Logos', 'Paneles', 'Mangas', 'Insert', 'Especiales'];
  const areas = ['Recepción', 'Diseño', 'Plotter', 'Corte', 'Sublimado', 'Calidad', 'Almacén'];
  const registros = [];
  
  for (let i = 0; i < 12; i++) {
    registros.push({
      id: loteId * 100 + i,
      registro_id: loteId * 100 + i,
      codigo: `MIC-${loteId}${String(i).padStart(3, '0')}`,
      tipo: tipos[Math.floor(Math.random() * tipos.length)],
      area_origen: areas[Math.floor(Math.random() * areas.length)],
      area_destino: areas[Math.floor(Math.random() * areas.length)],
      cantidad: Math.floor(Math.random() * 10) + 1,
      prioridad: ['alta', 'media', 'baja'][Math.floor(Math.random() * 3)],
      created_at: new Date(Date.now() - Math.random() * 86400000 * 7).toISOString(),
      observaciones: ''
    });
  }
  return registros;
};

const Micelanios = () => {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [codigo, setCodigo] = useState('');
  const [tipo, setTipo] = useState('');
  const [areaOrigen, setAreaOrigen] = useState('Recepción');
  const [areaDestino, setAreaDestino] = useState('');
  const [cantidad, setCantidad] = useState(1);
  const [observaciones, setObservaciones] = useState('');
  const [loteActivo, setLoteActivo] = useState('1');
  const [loteDetalle, setLoteDetalle] = useState(null);
  const [mensaje, setMensaje] = useState('');
  const [tipoMensaje, setTipoMensaje] = useState('');
  const [mostrarModalLote, setMostrarModalLote] = useState(false);
  const [mostrarModalDetalle, setMostrarModalDetalle] = useState(false);
  const [nuevoLoteNombre, setNuevoLoteNombre] = useState('');
  const [vista, setVista] = useState('dashboard');
  const [loading, setLoading] = useState(false);
  const [modoOscuro, setModoOscuro] = useState(false);
  const [notificaciones, setNotificaciones] = useState([]);
  const [ultimoMovimiento, setUltimoMovimiento] = useState(null);
  
  const [lotes, setLotes] = useState(LOTES_DEMO);
  const [todosRegistros, setTodosRegistros] = useState(() => {
    const all = {};
    LOTES_DEMO.forEach(l => { all[l.id] = generarRegistrosDemo(l.id); });
    return all;
  });
  const [registros, setRegistros] = useState(todosRegistros['1'] || []);
  const [estadisticas, setEstadisticas] = useState({
    totalLotes: 3, totalRegistros: 35, registrosHoy: 8, lotesActivos: 3,
    topAreas: [['Sublimado', 8], ['Calidad', 6], ['Diseño', 5], ['Plotter', 4], ['Almacén', 3]],
    topTipos: [['Twill', 10], ['Logos', 8], ['Paneles', 6], ['Mangas', 5], ['Insert', 4]]
  });

  const scannerRef = useRef(null);

  const tiposMicelanio = ['Twill', 'Logos', 'Paneles', 'Mangas', 'Insert', 'Especiales', 'Personalizado'];
  const areasDisponibles = ['Recepción', 'Diseño', 'Plotter', 'Corte', 'Sublimado', 'Colorimetría', 'Preparacion', 'Calidad', 'RH', 'Logística', 'Almacén', 'Incompleto'];

  // ================ UTILITARIAS ================
  const mostrarNotificacion = useCallback((texto, tipo = 'info') => {
    const id = Date.now();
    setNotificaciones(prev => [...prev.slice(-3), { id, mensaje: texto, tipo }]);
    setTimeout(() => setNotificaciones(prev => prev.filter(n => n.id !== id)), 3500);
  }, []);

  const mostrarMensaje = useCallback((texto, tipo = 'info') => {
    setMensaje(texto);
    setTipoMensaje(tipo);
    setTimeout(() => setMensaje(''), 3000);
  }, []);

  const formatDate = (date) => date.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^\w/, c => c.toUpperCase());
  const formatTime = (date) => date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  // ================ ACTUALIZAR ESTADÍSTICAS ================
  const actualizarEstadisticas = useCallback((lotesData, registrosData) => {
    const totalReg = Object.values(registrosData).reduce((s, r) => s + r.length, 0);
    const areasCount = {};
    const tiposCount = {};
    
    Object.values(registrosData).flat().forEach(reg => {
      areasCount[reg.area_destino] = (areasCount[reg.area_destino] || 0) + 1;
      tiposCount[reg.tipo] = (tiposCount[reg.tipo] || 0) + 1;
    });

    setEstadisticas({
      totalLotes: lotesData.length,
      totalRegistros: totalReg,
      registrosHoy: Math.floor(Math.random() * 10) + 3,
      lotesActivos: lotesData.filter(l => (l.registros_count || 0) > 0).length,
      topAreas: Object.entries(areasCount).sort((a, b) => b[1] - a[1]).slice(0, 5),
      topTipos: Object.entries(tiposCount).sort((a, b) => b[1] - a[1]).slice(0, 5)
    });
  }, []);

  // ================ CREAR LOTE ================
  const crearNuevoLote = useCallback(() => {
    const nombreLote = nuevoLoteNombre.trim() || `LOTE-${Date.now().toString(36).toUpperCase()}`;
    setLoading(true);
    
    setTimeout(() => {
      const nuevoId = Date.now();
      const nuevoLote = {
        id: nuevoId,
        codigo: nombreLote,
        registros_count: 0,
        created_at: new Date().toISOString(),
        color_hex: `#${Math.floor(Math.random()*16777215).toString(16)}`,
        icono: '📦'
      };
      
      const nuevosLotes = [...lotes, nuevoLote];
      const nuevosRegistros = { ...todosRegistros, [nuevoId]: [] };
      
      setLotes(nuevosLotes);
      setTodosRegistros(nuevosRegistros);
      setLoteActivo(nuevoId.toString());
      setRegistros([]);
      setMostrarModalLote(false);
      setNuevoLoteNombre('');
      
      actualizarEstadisticas(nuevosLotes, nuevosRegistros);
      mostrarMensaje(`✅ Lote ${nombreLote} creado`, 'exito');
      mostrarNotificacion(`📦 Lote ${nombreLote} creado exitosamente`, 'exito');
      setVista('registrar');
      
      setLoading(false);
    }, 400);
  }, [nuevoLoteNombre, lotes, todosRegistros, actualizarEstadisticas, mostrarMensaje, mostrarNotificacion]);

  // ================ REGISTRAR MICELÁNEO ================
  const registrarMicelanio = useCallback(() => {
    if (!codigo.trim()) { mostrarMensaje('Escanea o escribe un código', 'error'); return; }
    if (!tipo) { mostrarMensaje('Selecciona un tipo', 'error'); return; }
    if (!areaDestino) { mostrarMensaje('Selecciona un destino', 'error'); return; }
    if (!loteActivo) { mostrarMensaje('Crea o selecciona un lote primero', 'error'); setMostrarModalLote(true); return; }

    setLoading(true);
    
    setTimeout(() => {
      const nuevoRegistro = {
        id: Date.now(),
        registro_id: Date.now(),
        codigo: codigo.trim().toUpperCase(),
        tipo,
        area_origen: areaOrigen,
        area_destino: areaDestino,
        cantidad,
        prioridad: 'media',
        created_at: new Date().toISOString(),
        observaciones
      };
      
      const loteId = parseInt(loteActivo);
      const registrosActualizados = [...(todosRegistros[loteId] || []), nuevoRegistro];
      const nuevosRegistros = { ...todosRegistros, [loteId]: registrosActualizados };
      const nuevosLotes = lotes.map(l => l.id === loteId ? { ...l, registros_count: (l.registros_count || 0) + 1 } : l);
      
      setTodosRegistros(nuevosRegistros);
      setLotes(nuevosLotes);
      setRegistros(registrosActualizados);
      
      actualizarEstadisticas(nuevosLotes, nuevosRegistros);
      mostrarMensaje('✅ Registro agregado', 'exito');
      mostrarNotificacion(`📝 ${codigo} registrado en ${areaDestino}`, 'exito');
      
      setCodigo('');
      setTipo('');
      setAreaDestino('');
      setCantidad(1);
      setObservaciones('');
      setLoading(false);
      
      setUltimoMovimiento({ mensaje: `📝 ${codigo} → ${areaDestino}`, tipo: 'success' });
      setTimeout(() => setUltimoMovimiento(null), 3000);
      
      setTimeout(() => scannerRef.current?.focus(), 100);
    }, 300);
  }, [codigo, tipo, areaOrigen, areaDestino, cantidad, observaciones, loteActivo, lotes, todosRegistros, actualizarEstadisticas, mostrarMensaje, mostrarNotificacion]);

  // ================ ELIMINAR REGISTRO ================
  const eliminarRegistro = useCallback((registroId) => {
    const loteId = parseInt(loteActivo);
    const nuevosReg = todosRegistros[loteId]?.filter(r => r.id !== registroId) || [];
    const nuevosRegistros = { ...todosRegistros, [loteId]: nuevosReg };
    const nuevosLotes = lotes.map(l => l.id === loteId ? { ...l, registros_count: Math.max(0, (l.registros_count || 1) - 1) } : l);
    
    setTodosRegistros(nuevosRegistros);
    setLotes(nuevosLotes);
    setRegistros(nuevosReg);
    actualizarEstadisticas(nuevosLotes, nuevosRegistros);
    mostrarMensaje('🗑️ Registro eliminado', 'info');
  }, [loteActivo, lotes, todosRegistros, actualizarEstadisticas, mostrarMensaje]);

  // ================ CAMBIAR LOTE ================
  const cambiarLoteActivo = useCallback((loteId) => {
    setLoteActivo(loteId);
    setRegistros(todosRegistros[parseInt(loteId)] || []);
    mostrarMensaje('📦 Lote cambiado', 'info');
  }, [todosRegistros, mostrarMensaje]);

  // ================ SIMULAR ESCANEO ================
  const simularEscaneo = useCallback(() => {
    const cod = `MIC${Math.floor(Math.random() * 10000).toString().padStart(4, '0')}`;
    setCodigo(cod);
    mostrarMensaje(`📷 Código: ${cod}`, 'info');
  }, [mostrarMensaje]);

  // ================ EFECTOS ================
  useEffect(() => {
    scannerRef.current?.focus();
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const intervalo = setInterval(() => {
      const areas = areasDisponibles;
      const area = areas[Math.floor(Math.random() * areas.length)];
      setUltimoMovimiento({ mensaje: `📍 Movimiento → ${area}`, tipo: 'info' });
      setTimeout(() => setUltimoMovimiento(null), 3000);
    }, 20000);
    return () => clearInterval(intervalo);
  }, []);

  // ================ RENDER ================
  return (
    <div style={{
      minHeight: '100vh', background: modoOscuro ? '#0f172a' : '#f8fafc',
      color: modoOscuro ? '#e2e8f0' : '#1e293b', padding: '20px',
      fontFamily: "'Inter', system-ui, sans-serif", transition: 'all 0.3s'
    }}>
      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }
        
        .banner-demo { background: linear-gradient(135deg, #667eea, #764ba2); color: white; padding: 10px 20px; border-radius: 12px; margin-bottom: 16px; text-align: center; font-weight: 600; font-size: 14px; }
        
        .header-bar { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; margin-bottom: 20px; background: ${modoOscuro ? '#1e293b' : 'white'}; border-radius: 16px; padding: 16px 20px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; }
        .header-bar h1 { font-size: 22px; font-weight: 800; }
        .header-time { font-size: 18px; font-weight: 700; font-family: monospace; }
        .btn-icon { padding: 10px 14px; border-radius: 10px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; cursor: pointer; background: ${modoOscuro ? '#1e293b' : 'white'}; color: inherit; font-size: 16px; transition: all 0.2s; }
        .btn-icon:hover { background: #3b82f6; color: white; border-color: #3b82f6; }
        
        .nav-tabs { display: flex; gap: 4px; background: ${modoOscuro ? '#1e293b' : '#e2e8f0'}; padding: 4px; border-radius: 12px; margin-bottom: 20px; }
        .nav-tab { padding: 10px 20px; border: none; border-radius: 10px; cursor: pointer; font-weight: 600; font-size: 13px; background: transparent; color: ${modoOscuro ? '#94a3b8' : '#64748b'}; transition: all 0.2s; }
        .nav-tab.active { background: #3b82f6; color: white; }
        
        .stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; margin-bottom: 20px; }
        .stat-card { background: ${modoOscuro ? '#1e293b' : 'white'}; border-radius: 12px; padding: 14px; display: flex; align-items: center; gap: 10px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; }
        .stat-icon { font-size: 28px; }
        .stat-value { font-size: 22px; font-weight: 800; display: block; }
        .stat-label { font-size: 11px; color: #94a3b8; }
        
        .card { background: ${modoOscuro ? '#1e293b' : 'white'}; border-radius: 14px; padding: 18px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; margin-bottom: 16px; }
        .card-title { font-size: 15px; font-weight: 700; margin-bottom: 12px; }
        
        .scanner-section { background: ${modoOscuro ? '#1e293b' : 'white'}; border-radius: 16px; padding: 20px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; margin-bottom: 16px; }
        .scanner-input { width: 100%; padding: 14px 18px; border-radius: 12px; border: 2px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; background: ${modoOscuro ? '#0f172a' : '#f8fafc'}; color: inherit; font-size: 16px; outline: none; margin: 10px 0; }
        .scanner-input:focus { border-color: #3b82f6; box-shadow: 0 0 0 3px rgba(59,130,246,0.15); }
        
        .campos-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin: 12px 0; }
        .campo label { display: block; font-size: 11px; font-weight: 600; color: #94a3b8; margin-bottom: 4px; text-transform: uppercase; }
        .campo select, .campo input { width: 100%; padding: 10px 14px; border-radius: 10px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; background: ${modoOscuro ? '#0f172a' : '#f8fafc'}; color: inherit; font-size: 14px; }
        
        .cantidad-control { display: flex; align-items: center; gap: 8px; }
        .cantidad-btn { width: 36px; height: 36px; border-radius: 8px; border: 1px solid #e2e8f0; cursor: pointer; background: white; font-size: 18px; font-weight: 700; display: flex; align-items: center; justify-content: center; }
        .cantidad-valor { font-size: 18px; font-weight: 700; min-width: 30px; text-align: center; }
        
        .btn-primary { padding: 14px 28px; background: linear-gradient(135deg, #3b82f6, #8b5cf6); color: white; border: none; border-radius: 12px; cursor: pointer; font-weight: 700; font-size: 14px; width: 100%; margin-top: 12px; transition: all 0.2s; }
        .btn-primary:hover { transform: translateY(-1px); box-shadow: 0 8px 25px rgba(59,130,246,0.3); }
        .btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }
        .btn-secondary { padding: 8px 16px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; border-radius: 8px; cursor: pointer; background: ${modoOscuro ? '#1e293b' : 'white'}; color: inherit; font-weight: 600; font-size: 12px; transition: all 0.2s; }
        .btn-secondary:hover { background: ${modoOscuro ? '#334155' : '#f1f5f9'}; }
        
        .lotes-grid, .registros-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 12px; }
        .lote-card, .registro-card { background: ${modoOscuro ? '#0f172a' : '#f8fafc'}; border-radius: 12px; padding: 14px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; transition: all 0.2s; }
        .lote-card:hover { transform: translateY(-2px); box-shadow: 0 6px 20px rgba(0,0,0,0.08); }
        .lote-card.activo { border: 2px solid #3b82f6; background: rgba(59,130,246,0.05); }
        .lote-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
        .lote-codigo { font-weight: 800; font-size: 14px; }
        .lote-count { background: #3b82f6; color: white; padding: 2px 10px; border-radius: 10px; font-size: 11px; font-weight: 600; }
        .lote-actions { display: flex; gap: 6px; margin-top: 8px; }
        .lote-activo-badge { text-align: center; padding: 4px; background: #dbeafe; color: #1e40af; border-radius: 6px; font-weight: 600; font-size: 11px; margin-top: 6px; }
        
        .registro-card { border-left: 3px solid #3b82f6; }
        .registro-id { font-weight: 700; font-size: 13px; }
        .registro-tipo { padding: 2px 8px; border-radius: 8px; font-size: 11px; background: #dbeafe; color: #1e40af; display: inline-block; margin: 4px 0; }
        .registro-ruta { display: flex; align-items: center; gap: 6px; font-size: 12px; margin: 4px 0; }
        .ruta-flecha { color: #94a3b8; }
        .btn-delete { padding: 4px 8px; border: none; border-radius: 6px; cursor: pointer; background: #fee2e2; color: #ef4444; font-size: 14px; }
        
        .top-list { display: flex; flex-direction: column; gap: 8px; }
        .top-item { display: flex; align-items: center; gap: 8px; font-size: 13px; }
        .top-name { width: 100px; font-weight: 600; }
        .top-bar-container { flex: 1; height: 6px; background: ${modoOscuro ? '#334155' : '#e2e8f0'}; border-radius: 6px; overflow: hidden; }
        .top-bar { height: 100%; border-radius: 6px; }
        .top-count { font-weight: 700; min-width: 24px; text-align: right; }
        
        .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 2000; backdrop-filter: blur(4px); }
        .modal-box { background: white; border-radius: 20px; padding: 28px; max-width: 450px; width: 90%; position: relative; }
        .modal-close { position: absolute; top: 12px; right: 12px; width: 32px; height: 32px; border-radius: 50%; border: none; cursor: pointer; background: #e2e8f0; font-size: 16px; }
        .modal-box h3 { font-size: 18px; margin-bottom: 16px; }
        .modal-input { width: 100%; padding: 12px; border-radius: 10px; border: 1px solid #e2e8f0; font-size: 14px; outline: none; margin-bottom: 12px; }
        .modal-input:focus { border-color: #3b82f6; }
        .modal-actions { display: flex; gap: 10px; justify-content: flex-end; }
        
        .notificaciones { position: fixed; top: 80px; right: 20px; z-index: 1500; display: flex; flex-direction: column; gap: 8px; }
        .notif { padding: 12px 20px; border-radius: 30px; font-weight: 600; font-size: 13px; box-shadow: 0 8px 30px rgba(0,0,0,0.15); animation: slideIn 0.3s ease; display: flex; align-items: center; gap: 8px; color: white; }
        .notif.success { background: #10b981; }
        .notif.error { background: #ef4444; }
        .notif.info { background: #3b82f6; }
        @keyframes slideIn { from { transform: translateX(100px); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
        
        .movimiento-flotante { position: fixed; bottom: 20px; right: 20px; background: linear-gradient(135deg, #3b82f6, #8b5cf6); color: white; padding: 12px 20px; border-radius: 30px; z-index: 1000; animation: slideUp 0.3s ease; font-weight: 500; }
        @keyframes slideUp { from { transform: translateY(100px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
        
        .mensaje-flotante { position: fixed; top: 80px; left: 50%; transform: translateX(-50%); z-index: 1500; padding: 12px 24px; border-radius: 30px; font-weight: 600; box-shadow: 0 8px 30px rgba(0,0,0,0.15); }
        .mensaje-flotante.exito { background: #10b981; color: white; }
        .mensaje-flotante.error { background: #ef4444; color: white; }
        .mensaje-flotante.info { background: #3b82f6; color: white; }
        
        @media (max-width: 768px) {
          .campos-grid { grid-template-columns: 1fr; }
          .lotes-grid, .registros-grid { grid-template-columns: 1fr; }
        }
      `}</style>

      {/* BANNER DEMO */}
      <div className="banner-demo">
        🎯 MODO DEMO · Miceláneos · {estadisticas.totalLotes} lotes · {estadisticas.totalRegistros} registros
      </div>

      {/* NOTIFICACIONES */}
      <div className="notificaciones">
        {notificaciones.map(n => (
          <div key={n.id} className={`notif ${n.tipo}`}>
            <span>{n.tipo === 'exito' ? '✅' : n.tipo === 'error' ? '❌' : 'ℹ️'}</span>
            <span>{n.mensaje}</span>
          </div>
        ))}
      </div>

      {/* MENSAJE FLOTANTE */}
      {mensaje && <div className={`mensaje-flotante ${tipoMensaje}`}>{mensaje}</div>}

      {/* MOVIMIENTO */}
      {ultimoMovimiento && <div className="movimiento-flotante">{ultimoMovimiento.mensaje}</div>}

      {/* HEADER */}
      <div className="header-bar">
        <div>
          <h1>📦 Miceláneos</h1>
          <p style={{ fontSize: '12px', color: '#94a3b8' }}>{formatDate(currentTime)}</p>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <span className="header-time">{formatTime(currentTime)}</span>
          <button className="btn-icon" onClick={() => setModoOscuro(!modoOscuro)}>{modoOscuro ? '☀️' : '🌙'}</button>
        </div>
      </div>

      {/* NAVEGACIÓN */}
      <div className="nav-tabs">
        <button className={`nav-tab ${vista === 'dashboard' ? 'active' : ''}`} onClick={() => setVista('dashboard')}>📊 Dashboard</button>
        <button className={`nav-tab ${vista === 'registrar' ? 'active' : ''}`} onClick={() => setVista('registrar')}>✏️ Registrar</button>
        <button className={`nav-tab ${vista === 'lotes' ? 'active' : ''}`} onClick={() => setVista('lotes')}>📋 Lotes</button>
      </div>

      {/* VISTA DASHBOARD */}
      {vista === 'dashboard' && (
        <div>
          <div className="stats-grid">
            {[
              { icon: '📦', value: estadisticas.totalLotes, label: 'Lotes' },
              { icon: '📝', value: estadisticas.totalRegistros, label: 'Registros' },
              { icon: '📅', value: estadisticas.registrosHoy, label: 'Hoy' },
              { icon: '⚡', value: estadisticas.lotesActivos, label: 'Activos' },
            ].map(s => (
              <div key={s.label} className="stat-card">
                <span className="stat-icon">{s.icon}</span>
                <div><span className="stat-value">{s.value}</span><span className="stat-label">{s.label}</span></div>
              </div>
            ))}
          </div>

          <div className="card">
            <h3 className="card-title">📋 Lotes Recientes</h3>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              {lotes.slice(0, 6).map(l => (
                <div key={l.id} style={{
                  background: modoOscuro ? '#0f172a' : '#f8fafc', borderRadius: '10px', padding: '14px',
                  border: `2px solid ${l.id.toString() === loteActivo ? '#3b82f6' : 'transparent'}`,
                  minWidth: '180px', flex: 1
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                    <span style={{ fontWeight: 700 }}>{l.codigo}</span>
                    <span style={{ background: '#3b82f6', color: 'white', padding: '2px 8px', borderRadius: '8px', fontSize: '11px' }}>{l.registros_count}</span>
                  </div>
                  <button className="btn-secondary" style={{ width: '100%' }}
                    onClick={() => { cambiarLoteActivo(l.id.toString()); setVista('registrar'); }}>
                    📌 Usar
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div className="card">
              <h3 className="card-title">📍 Top Áreas</h3>
              <div className="top-list">
                {estadisticas.topAreas.map(([area, count]) => (
                  <div key={area} className="top-item">
                    <span className="top-name">{area}</span>
                    <div className="top-bar-container">
                      <div className="top-bar" style={{ width: `${Math.max(5, (count / Math.max(...estadisticas.topAreas.map(([,c]) => c), 1)) * 100)}%`, background: '#3b82f6' }} />
                    </div>
                    <span className="top-count">{count}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="card">
              <h3 className="card-title">🔖 Tipos</h3>
              <div className="top-list">
                {estadisticas.topTipos.map(([tipo, count]) => (
                  <div key={tipo} className="top-item">
                    <span className="top-name">{tipo}</span>
                    <div className="top-bar-container">
                      <div className="top-bar" style={{ width: `${Math.max(5, (count / Math.max(...estadisticas.topTipos.map(([,c]) => c), 1)) * 100)}%`, background: '#10b981' }} />
                    </div>
                    <span className="top-count">{count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VISTA REGISTRAR */}
      {vista === 'registrar' && (
        <div>
          {/* SELECTOR DE LOTE */}
          <div className="card" style={{ marginBottom: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <span style={{ fontSize: '12px', color: '#94a3b8' }}>Lote activo:</span>
                <strong style={{ marginLeft: '8px', fontSize: '16px' }}>
                  {lotes.find(l => l.id.toString() === loteActivo)?.codigo || 'Ninguno'}
                </strong>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <select value={loteActivo || ''} onChange={(e) => cambiarLoteActivo(e.target.value)}
                  style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '13px', background: modoOscuro ? '#0f172a' : 'white', color: 'inherit' }}>
                  {lotes.map(l => <option key={l.id} value={l.id}>{l.codigo} ({l.registros_count})</option>)}
                </select>
                <button className="btn-secondary" onClick={() => setMostrarModalLote(true)}>+ Nuevo</button>
              </div>
            </div>
          </div>

          {/* ESCÁNER */}
          <div className="scanner-section">
            <div style={{ textAlign: 'center', fontSize: '32px', marginBottom: '8px' }}>📷</div>
            <input
              ref={scannerRef}
              type="text"
              className="scanner-input"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.toUpperCase())}
              onKeyDown={(e) => e.key === 'Enter' && registrarMicelanio()}
              placeholder="Escanea o escribe el código de barras..."
              autoFocus
              disabled={loading}
            />
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', marginTop: '8px' }}>
              <button className="btn-secondary" onClick={simularEscaneo} disabled={loading}>🎲 Simular Escaneo</button>
            </div>
          </div>

          {/* CAMPOS */}
          <div className="campos-grid">
            <div className="campo">
              <label>Tipo *</label>
              <select value={tipo} onChange={(e) => setTipo(e.target.value)} disabled={loading}>
                <option value="">Seleccionar tipo</option>
                {tiposMicelanio.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="campo">
              <label>Destino *</label>
              <select value={areaDestino} onChange={(e) => setAreaDestino(e.target.value)} disabled={loading}>
                <option value="">Seleccionar destino</option>
                {areasDisponibles.map(a => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
            <div className="campo">
              <label>Cantidad</label>
              <div className="cantidad-control">
                <button className="cantidad-btn" onClick={() => setCantidad(Math.max(1, cantidad - 1))} disabled={loading}>−</button>
                <span className="cantidad-valor">{cantidad}</span>
                <button className="cantidad-btn" onClick={() => setCantidad(cantidad + 1)} disabled={loading}>+</button>
              </div>
            </div>
            <div className="campo">
              <label>Origen</label>
              <select value={areaOrigen} onChange={(e) => setAreaOrigen(e.target.value)} disabled={loading}>
                {areasDisponibles.map(a => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
          </div>

          <button className="btn-primary" onClick={registrarMicelanio} disabled={loading || !loteActivo || !codigo.trim() || !tipo || !areaDestino}>
            {loading ? '⏳ Registrando...' : '✅ Registrar Miceláneo'}
          </button>
        </div>
      )}

      {/* VISTA LOTES */}
      {vista === 'lotes' && (
        <div>
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 className="card-title" style={{ margin: 0 }}>📋 Todos los Lotes</h3>
              <button className="btn-secondary" onClick={() => setMostrarModalLote(true)}>+ Nuevo Lote</button>
            </div>
            <div className="lotes-grid">
              {lotes.map(l => (
                <div key={l.id} className={`lote-card ${l.id.toString() === loteActivo ? 'activo' : ''}`}>
                  <div className="lote-header">
                    <span className="lote-codigo">{l.icono} {l.codigo}</span>
                    <span className="lote-count">{l.registros_count || 0}</span>
                  </div>
                  <div className="lote-actions">
                    <button className="btn-secondary" style={{ flex: 1 }} onClick={() => cambiarLoteActivo(l.id.toString())}>📌 Usar</button>
                  </div>
                  {l.id.toString() === loteActivo && <div className="lote-activo-badge">⚡ ACTIVO</div>}
                </div>
              ))}
            </div>
          </div>

          {loteActivo && (
            <div className="card">
              <h3 className="card-title">📝 Registros de {lotes.find(l => l.id.toString() === loteActivo)?.codigo}</h3>
              <div className="registros-grid">
                {registros.map(reg => (
                  <div key={reg.id} className="registro-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                      <span className="registro-id">#{reg.registro_id}</span>
                      <button className="btn-delete" onClick={() => eliminarRegistro(reg.id)} title="Eliminar">🗑️</button>
                    </div>
                    <span className="registro-tipo">{reg.tipo}</span>
                    <div className="registro-ruta">
                      <span>{reg.area_origen}</span>
                      <span className="ruta-flecha">→</span>
                      <span style={{ fontWeight: 600 }}>{reg.area_destino}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#94a3b8', marginTop: '4px' }}>
                      <span>Cant: {reg.cantidad}</span>
                      <span>{new Date(reg.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))}
                {registros.length === 0 && (
                  <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: '30px', color: '#94a3b8' }}>📭 No hay registros</div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODAL CREAR LOTE */}
      {mostrarModalLote && (
        <div className="modal-overlay" onClick={() => setMostrarModalLote(false)}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setMostrarModalLote(false)}>✕</button>
            <h3>📦 Crear Nuevo Lote</h3>
            <input
              className="modal-input"
              type="text"
              placeholder="Nombre del lote (ej: LOTE-MIC-004)"
              value={nuevoLoteNombre}
              onChange={(e) => setNuevoLoteNombre(e.target.value.toUpperCase())}
              onKeyDown={(e) => e.key === 'Enter' && crearNuevoLote()}
              autoFocus
            />
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setMostrarModalLote(false)}>Cancelar</button>
              <button className="btn-primary" style={{ width: 'auto' }} onClick={crearNuevoLote} disabled={loading}>
                {loading ? '⏳ Creando...' : '✅ Crear Lote'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FOOTER */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        padding: '16px 0', marginTop: '24px', borderTop: '1px solid #e2e8f0',
        fontSize: '12px', color: '#94a3b8'
      }}>
        <div style={{ display: 'flex', gap: '16px' }}>
          <span>🟢 DEMO Activa</span>
          <span>📦 {estadisticas.totalLotes} lotes</span>
          <span>📝 {estadisticas.totalRegistros} registros</span>
        </div>
        <span>Miceláneos v5.0 · DEMO</span>
      </div>
    </div>
  );
};

export default Micelanios;