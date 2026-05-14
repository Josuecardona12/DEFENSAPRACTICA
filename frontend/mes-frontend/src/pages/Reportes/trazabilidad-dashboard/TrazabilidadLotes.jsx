import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import './TrazabilidadLotes.css';
import TrackingLote from './TrackingLote';

const API_URL = 'http://localhost:5001/api';

const AREAS_CON_CODIGOS = [
  { id: 1, nombre: 'Recepción', codigo: '9001', icono: '📥', color: '#6366f1', orden: 1 },
  { id: 2, nombre: 'RH', codigo: '9002', icono: '👥', color: '#ef4444', orden: 2 },
  { id: 3, nombre: 'Diseño', codigo: '9003', icono: '🎨', color: '#8b5cf6', orden: 3 },
  { id: 4, nombre: 'Plotter', codigo: '9004', icono: '✂️', color: '#a855f7', orden: 4 },
  { id: 5, nombre: 'Sublimado', codigo: '9006', icono: '🖨️', color: '#ec4899', orden: 5 },
  { id: 6, nombre: 'Colorimetría', codigo: '9007', icono: '🎨', color: '#14b8a6', orden: 6 },
  { id: 7, nombre: 'Preparación', codigo: '9008', icono: '⚙️', color: '#64748b', orden: 7 },
  { id: 8, nombre: 'Calidad', codigo: '9009', icono: '✅', color: '#10b981', orden: 8 },
  { id: 9, nombre: 'Incompleto', codigo: '9012', icono: '⚠️', color: '#ef4444', orden: 9 }
];

const generarLotesMock = () => {
  const ahora = new Date();
  const productosNike = [
    'Camiseta Nike Dri-FIT Academy', 'Camiseta Nike Strike', 'Camiseta Nike Park VII',
    'Camiseta Nike Trophy', 'Camiseta Nike Legend', 'Camiseta Nike Vapor Match',
    'Camiseta Nike Dri-FIT ADV', 'Camiseta Nike Phenom', 'Camiseta Nike Rise 365',
    'Camiseta Nike Miler', 'Camiseta Nike Element', 'Camiseta Nike Pro'
  ];
  const clientesNike = [
    'Nike Inc.', 'Nike México', 'Nike Argentina', 'Nike Chile',
    'Nike Colombia', 'Nike Perú', 'Nike Brasil', 'Nike España'
  ];
  const areas = ['Recepción', 'RH', 'Diseño', 'Plotter', 'Sublimado', 'Colorimetría', 'Preparación', 'Calidad'];
  
  return Array.from({ length: 12 }, (_, i) => {
    const fechaInicio = new Date(ahora - (Math.random() * 10 * 24 * 60 * 60 * 1000));
    const progreso = Math.min(100, Math.floor(Math.random() * 100));
    const estado = progreso === 100 ? 'completado' : 'activo';
    return {
      id: i + 1,
      codigo: `NIKE-${String(i + 1).padStart(4, '0')}`,
      producto: productosNike[i % productosNike.length],
      cliente: clientesNike[i % clientesNike.length],
      cantidad: Math.floor(Math.random() * 1000) + 100,
      prioridad: i < 4 ? 'alta' : i < 8 ? 'media' : 'baja',
      areaActual: areas[i % areas.length],
      estado: estado,
      progreso: progreso,
      fechaInicio: fechaInicio.toISOString(),
      tiempoRestante: `${Math.floor(Math.random() * 48)}h ${Math.floor(Math.random() * 60)}m`,
      talle: ['XS', 'S', 'M', 'L', 'XL', 'XXL'][i % 6],
      color: ['Negro', 'Blanco', 'Gris', 'Rojo', 'Azul', 'Verde'][i % 6],
      pedidoNike: `PO-${Math.floor(Math.random() * 100000)}`,
      temporada: ['Verano 2024', 'Otoño 2024', 'Invierno 2024', 'Primavera 2025'][i % 4]
    };
  });
};

const generarMovimientosMock = (loteId, loteCodigo) => {
  const ahora = new Date();
  const movimientos = [];
  const areasOrden = ['Recepción', 'RH', 'Diseño', 'Plotter', 'Sublimado', 'Colorimetría', 'Preparación', 'Calidad'];
  for (let i = 0; i <= Math.floor(Math.random() * 5) + 3; i++) {
    const fecha = new Date(ahora - (Math.random() * 10 * 24 * 60 * 60 * 1000));
    movimientos.push({
      id: i + 1, loteId: loteId, loteCodigo: loteCodigo,
      areaOrigen: i === 0 ? 'Sistema' : areasOrden[i - 1],
      areaDestino: areasOrden[i % areasOrden.length],
      fecha: fecha.toISOString(), usuario: 'Sistema Demo',
      observaciones: `Movimiento automático a ${areasOrden[i % areasOrden.length]}`,
      tiempoTranscurrido: i * Math.floor(Math.random() * 120 + 30)
    });
  }
  return movimientos;
};

const generarEstadisticasMock = (movimientos) => {
  if (!movimientos.length) return null;
  const tiempos = movimientos.map(m => m.tiempoTranscurrido || 0);
  const tiempoTotal = tiempos.reduce((a, b) => a + b, 0);
  const tiempoPromedio = Math.round(tiempoTotal / movimientos.length);
  return {
    totalMovimientos: movimientos.length,
    areasVisitadas: [...new Set(movimientos.map(m => m.areaDestino))].length,
    tiempoTotalHoras: Math.round(tiempoTotal / 60),
    tiempoPromedioHoras: Math.round(tiempoPromedio / 60),
    ultimoMovimiento: movimientos[movimientos.length - 1]?.fecha,
    eficiencia: Math.min(100, Math.max(70, 100 - Math.round(tiempoPromedio / 10)))
  };
};

// ============================================
// COMPONENTE TRACKINGLOTE MOCK - MEJORADO
// ============================================
const TrackingLoteMock = ({ loteSeleccionado, areas, movimientosReales, estadisticasMovimientos, cargandoMovimientos, onCerrar }) => {
  if (!loteSeleccionado) {
    return (
      <div className="tracking-empty">
        <div className="empty-icon">🔍</div>
        <h3>Ningún lote seleccionado</h3>
        <p>Haz clic en un lote para ver su trazabilidad completa</p>
        <div className="empty-hint">
          <span>💡 Los lotes Nike muestran todo el historial de movimientos</span>
        </div>
      </div>
    );
  }
  
  const movimientos = movimientosReales || generarMovimientosMock(loteSeleccionado.id, loteSeleccionado.codigo);
  const stats = estadisticasMovimientos || generarEstadisticasMock(movimientos);
  const areaActual = areas.find(a => a.nombre === loteSeleccionado.areaActual);
  
  return (
    <div className="tracking-container" style={{
      background: 'white',
      borderRadius: '20px',
      padding: '28px',
      border: '2px solid #6366f1',
      boxShadow: '0 15px 50px rgba(99,102,241,0.15)',
      animation: 'fadeSlideIn 0.4s ease'
    }}>
      <style>{`
        @keyframes fadeSlideIn {
          from { opacity: 0; transform: translateY(-10px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      {/* HEADER CON BOTÓN CERRAR */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', paddingBottom: '16px', borderBottom: '2px solid #e2e8f0' }}>
        <div className="lote-titulo" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span style={{
            width: '50px', height: '50px', borderRadius: '14px',
            background: areaActual?.color || '#6366f1',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: 'white', fontSize: '22px'
          }}>📦</span>
          <div>
            <span style={{
              background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
              color: 'white', padding: '5px 14px', borderRadius: '10px',
              fontSize: '16px', fontWeight: 700
            }}>{loteSeleccionado.codigo}</span>
            <span className="lote-producto" style={{ display: 'block', fontSize: '13px', color: '#64748b', marginTop: '4px' }}>
              {loteSeleccionado.producto}
            </span>
          </div>
        </div>
        <button 
          onClick={onCerrar}
          style={{
            padding: '10px 18px', borderRadius: '10px', border: '1px solid #e2e8f0',
            cursor: 'pointer', background: 'white', color: '#64748b',
            fontWeight: 600, fontSize: '14px', transition: 'all 0.2s'
          }}
          onMouseEnter={e => { e.target.style.background = '#fee2e2'; e.target.style.color = '#ef4444'; e.target.style.borderColor = '#ef4444'; }}
          onMouseLeave={e => { e.target.style.background = 'white'; e.target.style.color = '#64748b'; e.target.style.borderColor = '#e2e8f0'; }}
        >
          ✕ Cerrar
        </button>
      </div>

      {/* STATS RÁPIDAS */}
      <div style={{ display: 'flex', gap: '16px', marginBottom: '20px', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: '120px', background: '#f8fafc', borderRadius: '12px', padding: '14px', textAlign: 'center' }}>
          <div style={{ fontSize: '24px', fontWeight: 800, color: areaActual?.color }}>{areaActual?.icono} {loteSeleccionado.areaActual}</div>
          <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '4px' }}>Área actual</div>
        </div>
        <div style={{ flex: 1, minWidth: '120px', background: '#f8fafc', borderRadius: '12px', padding: '14px', textAlign: 'center' }}>
          <div style={{ fontSize: '24px', fontWeight: 800 }}>{loteSeleccionado.progreso}%</div>
          <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '4px' }}>Progreso</div>
        </div>
        <div style={{ flex: 1, minWidth: '120px', background: '#f8fafc', borderRadius: '12px', padding: '14px', textAlign: 'center' }}>
          <div style={{ fontSize: '24px', fontWeight: 800 }}>{loteSeleccionado.cliente}</div>
          <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '4px' }}>Cliente</div>
        </div>
      </div>
      
      <div className="tracking-body">
        <div className="info-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px', marginBottom: '20px' }}>
          {/* INFORMACIÓN DEL LOTE */}
          <div className="info-card" style={{ background: '#f8fafc', borderRadius: '14px', padding: '18px' }}>
            <h4 style={{ fontSize: '14px', fontWeight: 700, marginBottom: '12px', paddingBottom: '8px', borderBottom: '1px solid #e2e8f0' }}>📋 Información del Lote</h4>
            {[
              ['Producto', loteSeleccionado.producto],
              ['Cliente', loteSeleccionado.cliente],
              ['Cantidad', `${loteSeleccionado.cantidad?.toLocaleString()} uds`],
              ['Talle', loteSeleccionado.talle || 'M'],
              ['Color', loteSeleccionado.color || 'Negro'],
              ['Pedido Nike', loteSeleccionado.pedidoNike],
              ['Temporada', loteSeleccionado.temporada],
              ['Prioridad', loteSeleccionado.prioridad === 'alta' ? '🔴 Alta' : loteSeleccionado.prioridad === 'media' ? '🟡 Media' : '🟢 Baja'],
            ].map(([label, value]) => (
              <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f1f5f9', fontSize: '13px' }}>
                <span style={{ color: '#94a3b8' }}>{label}</span>
                <strong style={{ color: '#334155' }}>{value}</strong>
              </div>
            ))}
          </div>
          
          {/* ESTADÍSTICAS */}
          <div className="info-card" style={{ background: '#f8fafc', borderRadius: '14px', padding: '18px' }}>
            <h4 style={{ fontSize: '14px', fontWeight: 700, marginBottom: '12px', paddingBottom: '8px', borderBottom: '1px solid #e2e8f0' }}>⏱️ Estadísticas de Producción</h4>
            {[
              ['Total movimientos', stats?.totalMovimientos || 0],
              ['Áreas visitadas', stats?.areasVisitadas || 0],
              ['Tiempo total', `${stats?.tiempoTotalHoras || 0} horas`],
              ['Tiempo promedio', `${stats?.tiempoPromedioHoras || 0} horas`],
            ].map(([label, value]) => (
              <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f1f5f9', fontSize: '13px' }}>
                <span style={{ color: '#94a3b8' }}>{label}</span>
                <strong style={{ color: '#334155' }}>{value}</strong>
              </div>
            ))}
            <div style={{ marginTop: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '4px' }}>
                <span style={{ color: '#94a3b8' }}>Eficiencia</span>
                <strong style={{ color: '#10b981' }}>{stats?.eficiencia || 85}%</strong>
              </div>
              <div style={{ height: '8px', background: '#e2e8f0', borderRadius: '8px', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${stats?.eficiencia || 85}%`, background: 'linear-gradient(90deg, #10b981, #34d399)', borderRadius: '8px' }}></div>
              </div>
            </div>
          </div>
        </div>
        
        {/* HISTORIAL DE MOVIMIENTOS */}
        <div className="movimientos-timeline">
          <h4 style={{ fontSize: '14px', fontWeight: 700, marginBottom: '12px' }}>📜 Historial de Movimientos</h4>
          {cargandoMovimientos ? (
            <div style={{ textAlign: 'center', padding: '20px', color: '#94a3b8' }}>Cargando historial...</div>
          ) : movimientos.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '20px', color: '#94a3b8' }}>No hay movimientos registrados</div>
          ) : (
            <div className="timeline">
              {movimientos.map((mov, idx) => (
                <div key={mov.id} style={{
                  display: 'flex', gap: '14px', padding: '12px 0',
                  borderBottom: idx < movimientos.length - 1 ? '1px solid #f1f5f9' : 'none'
                }}>
                  <div style={{
                    width: '12px', height: '12px', borderRadius: '50%',
                    background: idx === movimientos.length - 1 ? '#10b981' : '#6366f1',
                    marginTop: '4px', flexShrink: 0
                  }}></div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontWeight: 600, fontSize: '13px' }}>
                        <span style={{ color: '#94a3b8' }}>{mov.areaOrigen}</span>
                        <span style={{ margin: '0 6px', color: '#6366f1' }}>→</span>
                        <span style={{ color: '#6366f1' }}>{mov.areaDestino}</span>
                      </span>
                      <span style={{ fontSize: '11px', color: '#94a3b8' }}>{new Date(mov.fecha).toLocaleString()}</span>
                    </div>
                    <div style={{ display: 'flex', gap: '16px', marginTop: '4px', fontSize: '12px', color: '#64748b', flexWrap: 'wrap' }}>
                      <span>👤 {mov.usuario}</span>
                      {mov.observaciones && <span>💬 {mov.observaciones}</span>}
                      {mov.tiempoTranscurrido && <span>⏱️ {Math.round(mov.tiempoTranscurrido / 60)}h</span>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================
// COMPONENTE PRINCIPAL - TAL CUAL LO TENÍAS
// ============================================
const TrazabilidadLotes = () => {
  const [lotes, setLotes] = useState([]);
  const [areas, setAreas] = useState(AREAS_CON_CODIGOS);
  const [loteSeleccionado, setLoteSeleccionado] = useState(null);
  const [codigoEscaneado, setCodigoEscaneado] = useState('');
  const [mensajeEscaner, setMensajeEscaner] = useState('📡 Escanea un ÁREA (9001-9009)');
  const [tipoMensaje, setTipoMensaje] = useState('info');
  const [animacionActiva, setAnimacionActiva] = useState(false);
  const [modoEscaner, setModoEscaner] = useState(true);
  const [eventos, setEventos] = useState([]);
  const [ultimoEscaneo, setUltimoEscaneo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [conectado, setConectado] = useState(true);
  const [movimientosLote, setMovimientosLote] = useState([]);
  const [estadisticasMovimientos, setEstadisticasMovimientos] = useState(null);
  const [cargandoMovimientos, setCargandoMovimientos] = useState(false);
  const [areaEnCola, setAreaEnCola] = useState(null);
  
  const isUpdatingRef = useRef(false);
  const lastUpdateRef = useRef(0);
  
  const [scannerMinimizado, setScannerMinimizado] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [ultimaPosicionScroll, setUltimaPosicionScroll] = useState(0);
  const [vistaLotes, setVistaLotes] = useState('activos');
  const [filtroArea, setFiltroArea] = useState('todas');
  const [modoOscuro, setModoOscuro] = useState(false);
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [vistaCompacta, setVistaCompacta] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [filtrosAvanzados, setFiltrosAvanzados] = useState({ prioridad: 'todas', cliente: '', producto: '' });
  
  const inputRef = useRef(null);
  const mainContentRef = useRef(null);
  const [notificaciones, setNotificaciones] = useState([]);
  const [stats, setStats] = useState({ totalLotes: 0, lotesActivos: 0, lotesCompletados: 0, eficienciaGlobal: 0, tiempoPromedio: 0 });

  const cargarLotes = useCallback(async () => {
    const now = Date.now();
    if (isUpdatingRef.current || (now - lastUpdateRef.current < 500)) return;
    isUpdatingRef.current = true; lastUpdateRef.current = now;
    try {
      setLoading(true);
      await new Promise(resolve => setTimeout(resolve, 300));
      const data = generarLotesMock();
      setLotes(data);
      const activos = data.filter(l => l.estado !== 'completado').length;
      const completados = data.filter(l => l.estado === 'completado').length;
      setStats({ 
        totalLotes: data.length, 
        lotesActivos: activos, 
        lotesCompletados: completados, 
        eficienciaGlobal: data.length > 0 ? Math.round((completados / data.length) * 100) : 0, 
        tiempoPromedio: Math.round(data.reduce((acc, l) => acc + (l.progreso || 0), 0) / (data.length || 1)) 
      });
    } catch (error) { 
      console.error('Error cargando lotes:', error);
      agregarNotificacion('❌ Error al cargar lotes', 'error');
    }
    finally { setLoading(false); isUpdatingRef.current = false; }
  }, []);

  const cargarMovimientosLote = useCallback(async (loteId, loteCodigo) => {
    if (!loteId) return;
    setCargandoMovimientos(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 300));
      const movimientos = generarMovimientosMock(loteId, loteCodigo);
      const estadisticas = generarEstadisticasMock(movimientos);
      setMovimientosLote(movimientos);
      setEstadisticasMovimientos(estadisticas);
    } catch (error) { 
      setMovimientosLote([]); 
      setEstadisticasMovimientos(null); 
    }
    finally { setCargandoMovimientos(false); }
  }, []);

  const crearLote = async (loteData) => {
    try {
      await new Promise(resolve => setTimeout(resolve, 300));
      const nuevoLote = {
        id: Date.now(),
        ...loteData,
        progreso: 0,
        estado: 'activo',
        fechaInicio: new Date().toISOString(),
        tiempoRestante: '48h 0m',
        talle: 'M',
        color: 'Negro',
        pedidoNike: `PO-${Math.floor(Math.random() * 100000)}`,
        temporada: 'Verano 2024'
      };
      setLotes(prev => [nuevoLote, ...prev]);
      agregarNotificacion(`✅ Lote Nike ${loteData.codigo} creado`, 'success');
      await cargarLotes();
      return nuevoLote;
    } catch (error) { 
      agregarNotificacion('❌ Error al crear lote', 'error');
      return null; 
    }
  };

  const moverLote = async (loteId, areaId, loteCodigo, areaOrigen, areaDestino) => {
    try {
      await new Promise(resolve => setTimeout(resolve, 300));
      
      setLotes(prev => prev.map(lote => {
        if (lote.id === loteId) {
          const nuevoProgreso = Math.min(100, (lote.progreso || 0) + 15);
          return { 
            ...lote, 
            areaActual: areaDestino, 
            progreso: nuevoProgreso,
            estado: nuevoProgreso === 100 ? 'completado' : lote.estado
          };
        }
        return lote;
      }));
      
      if (loteSeleccionado?.id === loteId) {
        setLoteSeleccionado(prev => prev ? { ...prev, areaActual: areaDestino, progreso: Math.min(100, (prev.progreso || 0) + 15) } : null);
      }
      
      agregarNotificacion(`✅ Lote Nike ${loteCodigo} movido a ${areaDestino}`, 'success');
      await cargarLotes();
      
      if (loteSeleccionado?.id === loteId) {
        await cargarMovimientosLote(loteId, loteCodigo);
      }
      
      setUltimoEscaneo({ lote: loteCodigo, area: areaDestino, timestamp: new Date() });
      setTimeout(() => setUltimoEscaneo(null), 3000);
      
      return true;
    } catch (error) { 
      agregarNotificacion('❌ Error al mover lote', 'error');
      return false; 
    }
  };

  const eliminarLoteAPI = async (loteId, loteCodigo) => {
    try {
      await new Promise(resolve => setTimeout(resolve, 300));
      setLotes(prev => prev.filter(l => l.id !== loteId));
      agregarNotificacion(`🗑️ Lote Nike ${loteCodigo} eliminado`, 'info');
      await cargarLotes();
      if (loteSeleccionado?.id === loteId) { 
        setLoteSeleccionado(null); 
        setMovimientosLote([]); 
        setEstadisticasMovimientos(null); 
      }
      return true;
    } catch (error) { 
      agregarNotificacion('❌ Error al eliminar lote', 'error');
      return false; 
    }
  };

  useEffect(() => { 
    cargarLotes(); 
    agregarNotificacion('✅ Demo Nike activa - Datos simulados', 'success');
  }, []);

  useEffect(() => { 
    if (loteSeleccionado?.id) {
      cargarMovimientosLote(loteSeleccionado.id, loteSeleccionado.codigo);
    } else { 
      setMovimientosLote([]); 
      setEstadisticasMovimientos(null); 
    } 
  }, [loteSeleccionado?.id]);

  useEffect(() => { 
    const interval = setInterval(() => { 
      cargarLotes(); 
      if (loteSeleccionado?.id) {
        cargarMovimientosLote(loteSeleccionado.id, loteSeleccionado.codigo);
      }
    }, 10000); 
    return () => clearInterval(interval); 
  }, [loteSeleccionado?.id]);

  useEffect(() => {
    const wsSimulado = setInterval(() => {
      if (Math.random() > 0.7 && lotes.length > 0) {
        const loteAleatorio = lotes[Math.floor(Math.random() * lotes.length)];
        const areasDisponibles = AREAS_CON_CODIGOS.filter(a => a.nombre !== loteAleatorio.areaActual);
        const areaDestino = areasDisponibles[Math.floor(Math.random() * areasDisponibles.length)];
        
        if (areaDestino && loteAleatorio.estado !== 'completado') {
          moverLote(loteAleatorio.id, areaDestino.id, loteAleatorio.codigo, loteAleatorio.areaActual, areaDestino.nombre);
          agregarEventoLocal('lote', `📦 Lote ${loteAleatorio.codigo} → ${areaDestino.nombre} (Evento simulado)`);
        }
      }
    }, 15000);
    
    return () => clearInterval(wsSimulado);
  }, [lotes]);

  useEffect(() => { 
    if (areas.length > 0 && lotes.length > 0) {
      setAreas(areas.map(a => ({ ...a, lotesActuales: lotes.filter(l => l.areaActual === a.nombre).length })));
    } 
  }, [lotes]);

  useEffect(() => { 
    const handleScroll = () => { 
      if (mainContentRef.current) { 
        const st = mainContentRef.current.scrollTop; 
        setShowScrollTop(st > 400); 
        if (st > 100 && st > ultimaPosicionScroll) setScannerMinimizado(true); 
        else if (st < ultimaPosicionScroll - 10 && st < 100) setScannerMinimizado(false); 
        setUltimaPosicionScroll(st); 
      } 
    }; 
    const ref = mainContentRef.current; 
    if (ref) ref.addEventListener('scroll', handleScroll); 
    return () => { if (ref) ref.removeEventListener('scroll', handleScroll); }; 
  }, [ultimaPosicionScroll]);

  useEffect(() => { 
    if (!scannerMinimizado && modoEscaner && inputRef.current) inputRef.current.focus(); 
  }, [scannerMinimizado, modoEscaner]);

  useEffect(() => { 
    const saved = localStorage.getItem('modoOscuroTrazabilidad'); 
    if (saved === 'true') setModoOscuro(true); 
  }, []);
  
  useEffect(() => { 
    localStorage.setItem('modoOscuroTrazabilidad', modoOscuro); 
  }, [modoOscuro]);

  const agregarNotificacion = (mensaje, tipo = 'info') => { 
    const id = Date.now(); 
    setNotificaciones(prev => [...prev, { id, mensaje, tipo }]); 
    setTimeout(() => setNotificaciones(prev => prev.filter(n => n.id !== id)), 3000); 
  };
  
  const agregarEventoLocal = (tipo, mensaje, loteRef = '') => { 
    setEventos(prev => [{ id: Date.now() + Math.random(), tipo, mensaje, loteRef, timestamp: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) }, ...prev.slice(0, 49)]); 
  };
  
  const scrollToTop = () => { 
    if (mainContentRef.current) { 
      mainContentRef.current.scrollTo({ top: 0, behavior: 'smooth' }); 
      setScannerMinimizado(false); 
    } 
  };

  const procesarEscaneo = async () => {
    const codigo = codigoEscaneado.trim().toUpperCase();
    if (!codigo) return;
    setAnimacionActiva(true); 
    setTimeout(() => setAnimacionActiva(false), 500);
    setMensajeEscaner(`⏳ Procesando: ${codigo}...`); 
    setTipoMensaje('info');
    
    const areaEscaneada = AREAS_CON_CODIGOS.find(a => a.codigo === codigo);
    
    if (areaEscaneada) { 
      setAreaEnCola(areaEscaneada); 
      setMensajeEscaner(`✅ Área: ${areaEscaneada.nombre} seleccionada. AHORA escanea el LOTE`); 
      setTipoMensaje('success'); 
      agregarEventoLocal('area', `📍 Área: ${areaEscaneada.nombre}`); 
      if (navigator.vibrate) navigator.vibrate(30); 
      setCodigoEscaneado(''); 
      return; 
    }
    
    if (!areaEnCola) { 
      setMensajeEscaner('⚠️ PRIMERO debes escanear un ÁREA (9001-9009)'); 
      setTipoMensaje('error'); 
      setTimeout(() => { 
        setMensajeEscaner('📡 Escanea un ÁREA primero (9001-9009)'); 
        setTipoMensaje('info'); 
      }, 2000); 
      setCodigoEscaneado(''); 
      return; 
    }
    
    const areaDestino = areaEnCola;
    const loteExistente = lotes.find(l => l.codigo === codigo);
    
    if (loteExistente) {
      setMensajeEscaner(`✅ Moviendo lote Nike ${loteExistente.codigo} a ${areaDestino.nombre}...`); 
      setTipoMensaje('success');
      agregarEventoLocal('lote', `📦 Lote ${loteExistente.codigo} → ${areaDestino.nombre}`, loteExistente.id);
      await moverLote(loteExistente.id, areaDestino.id, loteExistente.codigo, loteExistente.areaActual, areaDestino.nombre);
      setAreaEnCola(null);
      setTimeout(() => { 
        setMensajeEscaner('📡 Escanea un ÁREA para el próximo movimiento'); 
        setTipoMensaje('info'); 
      }, 2000);
    } else {
      setMensajeEscaner(`🆕 Creando nuevo lote Nike: ${codigo} en ${areaDestino.nombre}...`);
      await crearLote({ 
        codigo, 
        producto: 'Camiseta Nike Dri-FIT', 
        cliente: 'Nike Inc.', 
        cantidad: 500, 
        prioridad: 'media', 
        areaActual: areaDestino.nombre 
      });
      setAreaEnCola(null);
      setTimeout(() => { 
        setMensajeEscaner('📡 Escanea un ÁREA para el próximo movimiento'); 
        setTipoMensaje('info'); 
      }, 2000);
    }
    setCodigoEscaneado('');
  };

  const eliminarLote = async (loteId, loteCodigo) => { 
    if (window.confirm(`¿Eliminar el lote Nike ${loteCodigo}?`)) { 
      await eliminarLoteAPI(loteId, loteCodigo); 
      if (loteSeleccionado?.id === loteId) setLoteSeleccionado(null); 
    } 
  };

  const lotesFiltrados = useMemo(() => {
    return lotes.filter(lote => {
      if (vistaLotes === 'activos') return lote.estado !== 'completado';
      if (vistaLotes === 'completados') return lote.estado === 'completado';
      return true;
    }).filter(lote => filtroArea === 'todas' ? true : lote.areaActual === filtroArea)
    .filter(lote => filtrosAvanzados.prioridad !== 'todas' ? lote.prioridad === filtrosAvanzados.prioridad : true)
    .filter(lote => filtrosAvanzados.cliente ? lote.cliente?.toLowerCase().includes(filtrosAvanzados.cliente.toLowerCase()) : true)
    .filter(lote => busqueda ? (lote.codigo || '').toLowerCase().includes(busqueda.toLowerCase()) || (lote.producto || '').toLowerCase().includes(busqueda.toLowerCase()) : true);
  }, [lotes, vistaLotes, filtroArea, filtrosAvanzados, busqueda]);

  return (
    <div className={`trazabilidad-container ${modoOscuro ? 'dark-mode' : ''} ${vistaCompacta ? 'compact-view' : ''}`} ref={mainContentRef}>
      <style>{`
        .lote-card.selected {
          border: 2px solid #6366f1 !important;
          background: rgba(99,102,241,0.04) !important;
          box-shadow: 0 0 0 6px rgba(99,102,241,0.08) !important;
        }
        .lote-card.selected::after {
          content: '✓ SELECCIONADO';
          position: absolute;
          top: 10px;
          right: 12px;
          font-size: 9px;
          font-weight: 700;
          color: white;
          background: #6366f1;
          padding: 3px 10px;
          border-radius: 8px;
          z-index: 5;
        }
        .lote-card {
          position: relative;
        }
      `}</style>

      {/* BANNER DEMO */}
      <div className="demo-banner" style={{
        background: 'linear-gradient(135deg, #e60012 0%, #000000 100%)',
        color: 'white',
        padding: '6px 16px',
        textAlign: 'center',
        fontSize: '12px',
        fontWeight: 'bold',
        borderRadius: '0 0 8px 8px',
        marginBottom: '10px'
      }}>
        👟 NIKE - Trazabilidad de Producción DEMO | Datos simulados en tiempo real
      </div>

      <div className={`connection-status ${conectado ? 'connected' : 'disconnected'}`}>
        <span className="status-dot"></span>
        <span>{conectado ? '🟢 Demo Nike Activa' : '🔴 Sin Conexión'}</span>
        <span className="connection-badge">DEMO</span>
      </div>
      
      <div className="floating-premium-toasts">
        {notificaciones.slice(0, 3).map(notif => (
          <div key={notif.id} className={`toast-premium ${notif.tipo}`}>
            <span className="toast-icon">{notif.tipo === 'success' ? '✅' : notif.tipo === 'error' ? '❌' : 'ℹ️'}</span>
            <span className="toast-message">{notif.mensaje}</span>
            <div className="toast-progress"></div>
          </div>
        ))}
      </div>
      
      {ultimoEscaneo && (
        <div className="movimiento-notificacion">
          <span className="movimiento-icon">🔄</span>
          <span className="movimiento-text">Nike {ultimoEscaneo.lote} → {ultimoEscaneo.area}</span>
          <span className="movimiento-time">ahora</span>
          <div className="movimiento-progress"></div>
        </div>
      )}
      
      {scannerMinimizado && (
        <button className="expand-scanner-btn" onClick={() => setScannerMinimizado(false)} title="Mostrar escáner">
          <span className="expand-icon">📷</span>
          <span className="expand-tooltip">Mostrar escáner</span>
        </button>
      )}

      <header className="app-header">
        <div className="header-top">
          <div className="header-left">
            <div className="logo-area">
              <div className="logo-icon-wrapper">
                <span className="logo-icon">👟</span>
                <div className="logo-glow"></div>
              </div>
              <div className="logo-text">
                <h1 className="app-title">NIKE Trazabilidad <span className="title-badge">DEMO</span></h1>
                <span className="app-subtitle">Control de Producción - Centro de Control</span>
              </div>
            </div>
            <div className="header-date">
              <span className="date-icon">📅</span>
              <div className="date-info">
                <span className="date-full">{new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^\w/, c => c.toUpperCase())}</span>
                <span className="time-full">{new Date().toLocaleTimeString('es-ES')}</span>
              </div>
            </div>
          </div>
          <div className="header-right">
            <button className="theme-toggle" onClick={() => setModoOscuro(!modoOscuro)} title={modoOscuro ? 'Modo claro' : 'Modo oscuro'}>{modoOscuro ? '☀️' : '🌙'}</button>
            <button className="compact-toggle" onClick={() => setVistaCompacta(!vistaCompacta)} title={vistaCompacta ? 'Vista normal' : 'Vista compacta'}>{vistaCompacta ? '🔲' : '📱'}</button>
            <div className="stats-badge">
              <div className="stat-item"><span className="stat-value">{stats.lotesActivos}</span><span className="stat-label">Activos</span></div>
              <div className="stat-divider"></div>
              <div className="stat-item"><span className="stat-value">{stats.eficienciaGlobal}%</span><span className="stat-label">Eficiencia</span></div>
            </div>
            <div className={`scanner-status ${modoEscaner ? 'active' : ''}`}>
              <div className="status-indicator">
                <span className="status-pulse"></span>
                <span className="status-text">{modoEscaner ? 'Escáner activo' : 'Inactivo'}</span>
              </div>
            </div>
            <button className={`scanner-toggle ${modoEscaner ? 'active' : ''}`} onClick={() => setModoEscaner(!modoEscaner)}>
              <span className="toggle-icon">{modoEscaner ? '🔴' : '🟢'}</span>
              <span className="toggle-text">{modoEscaner ? 'Desactivar' : 'Activar'}</span>
            </button>
            <div className="user-profile">
              <div className="user-avatar">
                <span>NI</span>
                <div className="avatar-status online"></div>
              </div>
              <div className="user-info">
                <span className="user-name">Nike Demo</span>
                <span className="user-role">Control Calidad</span>
              </div>
            </div>
          </div>
        </div>
        
        <div className={`scanner-panel ${scannerMinimizado ? 'minimizado' : ''}`}>
          <div className="scanner-container">
            <div className="scanner-header">
              <h3><span className="title-icon">📷</span> Escáner de Trazabilidad Nike</h3>
              <div className="formatos-ayuda">
                {AREAS_CON_CODIGOS.slice(0, 5).map(area => (
                  <span key={area.codigo} className="formato-badge area" style={{ background: area.color + '20', color: area.color }}>{area.codigo}</span>
                ))}
                <span className="formato-badge lote">Código Nike</span>
              </div>
              <button className="minimize-scanner-btn" onClick={() => setScannerMinimizado(true)} title="Minimizar escáner">−</button>
            </div>
            <div className="scanner-input-group">
              <div className="input-wrapper">
                <span className="input-icon">🔍</span>
                <input 
                  ref={inputRef} 
                  type="text" 
                  className={`scanner-input ${animacionActiva ? 'pulse' : ''}`} 
                  value={codigoEscaneado} 
                  onChange={(e) => setCodigoEscaneado(e.target.value.toUpperCase())} 
                  onKeyPress={(e) => e.key === 'Enter' && procesarEscaneo()} 
                  placeholder="1. ESCANEA ÁREA (9001-9009) → 2. ESCANEA LOTE NIKE" 
                  disabled={!modoEscaner} 
                  autoComplete="off" 
                />
                {codigoEscaneado && <button className="input-clear" onClick={() => setCodigoEscaneado('')}>✕</button>}
              </div>
              <button className={`scanner-button ${animacionActiva ? 'pulse' : ''}`} onClick={procesarEscaneo} disabled={!codigoEscaneado}>
                <span className="btn-text">Procesar</span>
                <span className="btn-arrow">→</span>
              </button>
            </div>
            <div className={`scanner-message ${tipoMensaje}`}>
              <span className="message-icon">{tipoMensaje === 'success' && '✅'}{tipoMensaje === 'error' && '❌'}{tipoMensaje === 'info' && 'ℹ️'}</span>
              <span className="message-text">{mensajeEscaner}</span>
              <div className="message-progress"></div>
            </div>
            <div className="queue-indicator">
              <div className="queue-title"><span className="queue-icon">📋</span><span>Cola de escaneo</span></div>
              <div className="queue-items">
                <div className={`queue-step ${areaEnCola ? 'active' : 'pending'}`}>
                  <div className="step-number">1</div>
                  <div className="step-content"><strong>Área Nike</strong><span>{areaEnCola ? areaEnCola.nombre : 'Esperando área...'}</span></div>
                  {areaEnCola && <div className="step-check">✓</div>}
                </div>
                <div className="queue-arrow">→</div>
                <div className={`queue-step ${areaEnCola ? 'ready' : 'pending'}`}>
                  <div className="step-number">2</div>
                  <div className="step-content"><strong>Lote Nike</strong><span>{areaEnCola ? 'Listo para escanear' : 'Esperando área primero'}</span></div>
                </div>
              </div>
            </div>
            <div className="scanner-instrucciones">
              <div className="instruccion-paso active">
                <div className="paso-numero">1</div>
                <div className="paso-contenido">
                  <strong>ESCANEAR ÁREA NIKE</strong>
                  <span>Códigos: 9001 (Recepción), 9002 (RH), 9003 (Diseño), 9004 (Plotter), 9006 (Sublimado), 9007 (Colorimetría), 9008 (Prep.), 9009 (Calidad), 9012 (Incompleto)</span>
                </div>
              </div>
              <div className="instruccion-paso">
                <div className="paso-numero">2</div>
                <div className="paso-contenido">
                  <strong>ESCANEAR LOTE NIKE</strong>
                  <span>Código del lote Nike (ej: NIKE-0001, NIKE-0002)</span>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        <div className="kpi-tiempo-real">
          <div className="kpi-item"><span className="kpi-icon">👟</span><div className="kpi-content"><span className="kpi-label">Lotes Nike</span><span className="kpi-valor">{stats.lotesActivos}</span></div></div>
          <div className="kpi-item"><span className="kpi-icon">✅</span><div className="kpi-content"><span className="kpi-label">Completados</span><span className="kpi-valor">{stats.lotesCompletados}</span></div></div>
          <div className="kpi-item"><span className="kpi-icon">⚡</span><div className="kpi-content"><span className="kpi-label">Eficiencia</span><span className="kpi-valor">{stats.eficienciaGlobal}%</span></div></div>
          <div className="kpi-item"><span className="kpi-icon">📈</span><div className="kpi-content"><span className="kpi-label">Progreso</span><span className="kpi-valor">{stats.tiempoPromedio}%</span></div></div>
        </div>
      </header>

      <main className="app-main">
        <div className="tabs-container">
          <div className="tabs-header">
            <div className="lotes-tabs">
              <button className={`tab-btn ${vistaLotes === 'activos' ? 'active' : ''}`} onClick={() => setVistaLotes('activos')}>
                <span className="tab-icon">📋</span> Activos<span className="tab-count">{lotes.filter(l => l.estado !== 'completado').length}</span>
              </button>
              <button className={`tab-btn ${vistaLotes === 'completados' ? 'active' : ''}`} onClick={() => setVistaLotes('completados')}>
                <span className="tab-icon">✅</span> Completados<span className="tab-count">{lotes.filter(l => l.estado === 'completado').length}</span>
              </button>
              <button className={`tab-btn ${vistaLotes === 'todos' ? 'active' : ''}`} onClick={() => setVistaLotes('todos')}>
                <span className="tab-icon">📊</span> Todos<span className="tab-count">{lotes.length}</span>
              </button>
            </div>
            <div className="filters-actions">
              <button className={`filter-toggle-btn ${mostrarFiltros ? 'active' : ''}`} onClick={() => setMostrarFiltros(!mostrarFiltros)}>
                <span className="btn-icon">🔍</span> Filtros
              </button>
              <select className="area-filter" value={filtroArea} onChange={(e) => setFiltroArea(e.target.value)}>
                <option value="todas">🌐 Todas las áreas</option>
                {AREAS_CON_CODIGOS.map(area => (<option key={area.id} value={area.nombre}>{area.icono} {area.nombre} ({area.codigo})</option>))}
              </select>
            </div>
          </div>
          
          {mostrarFiltros && (
            <div className="filtros-avanzados">
              <div className="filtro-group">
                <label>Buscar lote Nike</label>
                <input type="text" placeholder="🔍 Buscar lote Nike..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
              </div>
              <div className="filtro-group">
                <label>Cliente Nike</label>
                <input type="text" placeholder="Buscar cliente Nike..." value={filtrosAvanzados.cliente} onChange={(e) => setFiltrosAvanzados({...filtrosAvanzados, cliente: e.target.value})} />
              </div>
              <div className="filtro-group">
                <label>Prioridad</label>
                <select value={filtrosAvanzados.prioridad} onChange={(e) => setFiltrosAvanzados({...filtrosAvanzados, prioridad: e.target.value})}>
                  <option value="todas">Todas</option>
                  <option value="alta">🔴 Alta</option>
                  <option value="media">🟡 Media</option>
                  <option value="baja">🟢 Baja</option>
                </select>
              </div>
            </div>
          )}
        </div>
        
        {loading ? (
          <div className="loading-state">
            <div className="loading-spinner"></div>
            <p>Cargando lotes Nike...</p>
          </div>
        ) : lotesFiltrados.length > 0 ? (
          <div className="lotes-horizontal">
            {lotesFiltrados.map(lote => {
              const areaActual = AREAS_CON_CODIGOS.find(a => a.nombre === lote.areaActual);
              return (
                <div key={lote.id} className={`lote-card ${loteSeleccionado?.id === lote.id ? 'selected' : ''} ${lote.estado} ${lote.prioridad === 'alta' ? 'prioridad-alta' : ''}`} onClick={() => setLoteSeleccionado(lote)} style={{ borderLeftColor: areaActual?.color }}>
                  {lote.prioridad === 'alta' && <span className="prioridad-alta-badge">🔴</span>}
                  <div className="card-header">
                    <div className="lote-info">
                      <span className="lote-id">{lote.id}</span>
                      <span className="lote-codigo">👟 {lote.codigo}</span>
                    </div>
                    <span className={`status-badge ${lote.estado}`}>{lote.estado === 'completado' ? '✅' : lote.estado === 'incompleto' ? '⚠️' : '⚙️'}</span>
                  </div>
                  <div className="card-body">
                    <span className="lote-producto">{lote.producto}</span>
                    <div className="lote-cliente">
                      <span className="cliente-nombre">{lote.cliente}</span>
                      <span className="lote-cantidad">{lote.cantidad?.toLocaleString()}uds</span>
                    </div>
                  </div>
                  <div className="card-area" style={{ background: areaActual?.color + '15' }}>
                    <span className="area-icon">{areaActual?.icono}</span>
                    <span className="area-nombre">{lote.areaActual}</span>
                    <span className="area-codigo-mini">{areaActual?.codigo}</span>
                  </div>
                  <div className="progress-container">
                    <div className="progress-bar">
                      <div className="progress-fill" style={{ width: `${lote.progreso || 0}%`, background: `linear-gradient(90deg, ${areaActual?.color}, ${areaActual?.color}dd)` }}></div>
                    </div>
                    <span className="progress-text">{lote.progreso || 0}%</span>
                  </div>
                  <div className="card-footer">
                    <span className="lote-tiempo">⏱️ {lote.tiempoRestante || '--'}</span>
                    <button className="btn-eliminar" onClick={(e) => { e.stopPropagation(); eliminarLote(lote.id, lote.codigo); }} title="Eliminar lote">🗑️</button>
                  </div>
                  {loteSeleccionado?.id === lote.id && <span className="selected-glow"></span>}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="no-lotes-message">
            <div className="empty-state">
              <span className="empty-icon">👟</span>
              <h3>No hay lotes Nike</h3>
              <p>Escanea un ÁREA (9001-9009) y luego un LOTE Nike para comenzar</p>
              <div className="formatos-ejemplos">
                {AREAS_CON_CODIGOS.slice(0, 4).map(a => <code key={a.codigo}>{a.codigo}</code>)}
                <code>NIKE-0001</code>
              </div>
            </div>
          </div>
        )}
        
        <div className="main-grid" style={{ gridTemplateColumns: '320px 1fr' }}>
          <div className="areas-column">
            <div className="areas-header">
              <h2><span className="title-icon">🏭</span> Áreas de Producción Nike</h2>
              <div className="header-stats"><span className="areas-count">{AREAS_CON_CODIGOS.length}</span></div>
            </div>
            <div className="areas-list">
              {AREAS_CON_CODIGOS.map(area => {
                const lotesEnArea = lotes.filter(l => l.areaActual === area.nombre);
                const esAreaEnCola = areaEnCola?.nombre === area.nombre;
                return (
                  <div key={area.id} className={`area-item ${esAreaEnCola ? 'en-cola' : ''}`} style={{ borderLeftColor: area.color }} onClick={() => { setCodigoEscaneado(area.codigo); inputRef.current?.focus(); }}>
                    <div className="area-icon-wrapper" style={{ background: area.color + '15' }}>
                      <span className="area-icon">{area.icono}</span>
                      {lotesEnArea.length > 0 && <span className="area-badge" style={{ background: area.color }}>{lotesEnArea.length}</span>}
                    </div>
                    <div className="area-details">
                      <div className="area-header">
                        <span className="area-name">{area.nombre}</span>
                        <span className="area-code" style={{ color: area.color }}>{area.codigo}</span>
                      </div>
                      <div className="area-metrics">
                        <div className="metric">
                          <span className="metric-label">Ocupación</span>
                          <div className="metric-bar">
                            <div className="metric-fill" style={{ width: `${Math.min(100, (lotesEnArea.length / 20) * 100)}%`, background: area.color }}></div>
                          </div>
                          <span className="metric-value">{lotesEnArea.length}/20</span>
                        </div>
                      </div>
                    </div>
                    {esAreaEnCola && <div className="cola-badge">⏳ En cola</div>}
                  </div>
                );
              })}
            </div>
          </div>
          <div className="tracking-column">
            <TrackingLoteMock 
              loteSeleccionado={loteSeleccionado} 
              areas={AREAS_CON_CODIGOS} 
              movimientosReales={movimientosLote} 
              estadisticasMovimientos={estadisticasMovimientos} 
              cargandoMovimientos={cargandoMovimientos} 
              onCerrar={() => setLoteSeleccionado(null)}
            />
          </div>
        </div>
      </main>
      
      <button className={`scroll-to-top ${showScrollTop ? 'visible' : ''}`} onClick={scrollToTop} title="Volver arriba">↑</button>
    </div>
  );
};

export default TrazabilidadLotes;