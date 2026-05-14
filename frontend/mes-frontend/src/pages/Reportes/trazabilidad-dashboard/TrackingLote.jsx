import React, { useMemo, useState, useEffect, useCallback, useRef } from 'react';
import './TrackingLote.css';

// ============================================
// DATOS MOCK NIKE - MOVIMIENTOS DE LOTES
// ============================================
const generarMovimientosNikeMock = (loteSeleccionado) => {
  if (!loteSeleccionado) return [];
  
  const operadores = [
    'Carlos Mendoza (Nike)', 'Ana Rodríguez (Nike)', 'Luis Fernández (Nike)',
    'María Torres (Nike)', 'Jorge Ramírez (Nike)', 'Sistema Nike'
  ];
  
  const fechaBase = new Date();
  fechaBase.setHours(fechaBase.getHours() - 48);
  
  const movimientos = [];
  let fechaActual = new Date(fechaBase);
  
  movimientos.push({ id: 1, loteId: loteSeleccionado.id, loteCodigo: loteSeleccionado.codigo, areaOrigen: 'Sistema', areaDestino: 'Recepción', fecha: new Date(fechaActual), usuario: operadores[0], observaciones: 'Lote Nike recibido en planta', tiempoTranscurrido: 0 });
  fechaActual = new Date(fechaActual.getTime() + 45 * 60000);
  
  movimientos.push({ id: 2, loteId: loteSeleccionado.id, loteCodigo: loteSeleccionado.codigo, areaOrigen: 'Recepción', areaDestino: 'RH', fecha: new Date(fechaActual), usuario: operadores[1], observaciones: 'Validación de calidad inicial Nike', tiempoTranscurrido: 45 });
  fechaActual = new Date(fechaActual.getTime() + 60 * 60000);
  
  movimientos.push({ id: 3, loteId: loteSeleccionado.id, loteCodigo: loteSeleccionado.codigo, areaOrigen: 'RH', areaDestino: 'Diseño', fecha: new Date(fechaActual), usuario: operadores[2], observaciones: 'Diseño de camiseta Nike verificado', tiempoTranscurrido: 60 });
  fechaActual = new Date(fechaActual.getTime() + 90 * 60000);
  
  movimientos.push({ id: 4, loteId: loteSeleccionado.id, loteCodigo: loteSeleccionado.codigo, areaOrigen: 'Diseño', areaDestino: 'Plotter', fecha: new Date(fechaActual), usuario: operadores[3], observaciones: 'Plotter - Corte de patrones Nike', tiempoTranscurrido: 90 });
  fechaActual = new Date(fechaActual.getTime() + 120 * 60000);
  
  if (loteSeleccionado.progreso >= 40) {
    movimientos.push({ id: 5, loteId: loteSeleccionado.id, loteCodigo: loteSeleccionado.codigo, areaOrigen: 'Plotter', areaDestino: 'Sublimado', fecha: new Date(fechaActual), usuario: operadores[4], observaciones: 'Sublimación - Estampado Nike Dri-FIT', tiempoTranscurrido: 120 });
    fechaActual = new Date(fechaActual.getTime() + 180 * 60000);
  }
  
  if (loteSeleccionado.progreso >= 60) {
    movimientos.push({ id: 6, loteId: loteSeleccionado.id, loteCodigo: loteSeleccionado.codigo, areaOrigen: 'Sublimado', areaDestino: 'Colorimetría', fecha: new Date(fechaActual), usuario: operadores[0], observaciones: 'Verificación de color - Estándar Nike', tiempoTranscurrido: 180 });
    fechaActual = new Date(fechaActual.getTime() + 60 * 60000);
  }
  
  if (loteSeleccionado.progreso >= 75) {
    movimientos.push({ id: 7, loteId: loteSeleccionado.id, loteCodigo: loteSeleccionado.codigo, areaOrigen: 'Colorimetría', areaDestino: 'Preparación', fecha: new Date(fechaActual), usuario: operadores[1], observaciones: 'Preparación para control final', tiempoTranscurrido: 240 });
    fechaActual = new Date(fechaActual.getTime() + 45 * 60000);
  }
  
  if (loteSeleccionado.progreso >= 90 || loteSeleccionado.areaActual === 'Calidad') {
    movimientos.push({ id: 8, loteId: loteSeleccionado.id, loteCodigo: loteSeleccionado.codigo, areaOrigen: 'Preparación', areaDestino: 'Calidad', fecha: new Date(fechaActual), usuario: operadores[2], observaciones: 'Control de calidad final Nike', tiempoTranscurrido: 285 });
  }
  
  if (loteSeleccionado.estado === 'completado') {
    fechaActual = new Date(fechaActual.getTime() + 30 * 60000);
    movimientos.push({ id: 9, loteId: loteSeleccionado.id, loteCodigo: loteSeleccionado.codigo, areaOrigen: 'Calidad', areaDestino: 'Almacén', fecha: new Date(fechaActual), usuario: operadores[3], observaciones: 'Lote Nike completado - Listo para envío', tiempoTranscurrido: 315 });
  }
  
  if (loteSeleccionado.prioridad === 'baja' && Math.random() > 0.7 && loteSeleccionado.estado !== 'completado') {
    movimientos.push({ id: movimientos.length + 1, loteId: loteSeleccionado.id, loteCodigo: loteSeleccionado.codigo, areaOrigen: loteSeleccionado.areaActual, areaDestino: 'Incompleto', esReingreso: true, fecha: new Date(fechaActual.getTime() + 15 * 60000), usuario: operadores[4], observaciones: 'Reingreso por control de calidad - Ajuste necesario', tiempoTranscurrido: 300 });
  }
  
  return movimientos;
};

const generarEstadisticasNikeMock = (movimientos, loteSeleccionado) => {
  if (!movimientos.length) return null;
  const reingresos = movimientos.filter(m => m.esReingreso).length;
  const tiempoTotal = movimientos.reduce((acc, m) => acc + (m.tiempoTranscurrido || 0), 0);
  return {
    totalMovimientos: movimientos.length,
    totalReingresos: reingresos,
    tiempoTotal: Math.floor(tiempoTotal / 60),
    tiempoTotalHoras: Math.floor(tiempoTotal / 3600),
    eficiencia: Math.min(100, Math.max(70, 100 - (reingresos * 5))),
    areasVisitadas: [...new Set(movimientos.map(m => m.areaDestino))].length
  };
};

// ============================================
// HOOK WEBSOCKET SIMULADO
// ============================================
const useTrackingWebSocketSimulado = (loteCodigo, onLoteActualizado) => {
  const [conectado, setConectado] = useState(true);
  const intervalRef = useRef(null);

  useEffect(() => {
    if (!loteCodigo) return;
    setConectado(true);
    intervalRef.current = setInterval(() => {
      if (Math.random() > 0.8 && onLoteActualizado) onLoteActualizado(loteCodigo);
    }, 20000);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [loteCodigo, onLoteActualizado]);

  return { conectado };
};

// ============================================
// COMPONENTE PRINCIPAL - TRACKING NIKE DEMO
// ============================================
const TrackingLote = ({ loteSeleccionado, areas, movimientosReales = [], estadisticasMovimientos = null, cargandoMovimientos = false, onLoteActualizado }) => {
  const [tiempoActual, setTiempoActual] = useState(Date.now());
  const [expandedSteps, setExpandedSteps] = useState(new Set());
  const [movimientosLocal, setMovimientosLocal] = useState([]);
  const [estadisticasLocal, setEstadisticasLocal] = useState(null);

  useEffect(() => {
    if (loteSeleccionado) {
      const mov = generarMovimientosNikeMock(loteSeleccionado);
      const est = generarEstadisticasNikeMock(mov, loteSeleccionado);
      setMovimientosLocal(mov);
      setEstadisticasLocal(est);
    } else {
      setMovimientosLocal([]);
      setEstadisticasLocal(null);
    }
  }, [loteSeleccionado]);

  useEffect(() => {
    const interval = setInterval(() => setTiempoActual(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const handleLoteActualizado = useCallback((id) => {
    if (onLoteActualizado && loteSeleccionado) {
      const nuevosMovimientos = generarMovimientosNikeMock(loteSeleccionado);
      const nuevasEstadisticas = generarEstadisticasNikeMock(nuevosMovimientos, loteSeleccionado);
      setMovimientosLocal(nuevosMovimientos);
      setEstadisticasLocal(nuevasEstadisticas);
    }
  }, [loteSeleccionado, onLoteActualizado]);

  const { conectado } = useTrackingWebSocketSimulado(loteSeleccionado?.codigo, handleLoteActualizado);

  const historialConTiempos = useMemo(() => {
    if (!movimientosLocal || movimientosLocal.length === 0) return [];
    const movimientosOrdenados = [...movimientosLocal].sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
    
    return movimientosOrdenados.map((mov, index) => {
      const fechaMov = new Date(mov.fecha);
      const esReingreso = mov.esReingreso === true;
      const esActual = index === movimientosOrdenados.length - 1 && loteSeleccionado?.areaActual === mov.areaDestino;
      
      let tiempoEnArea = mov.tiempoTranscurrido;
      if (!tiempoEnArea && index < movimientosOrdenados.length - 1) {
        const siguienteFecha = new Date(movimientosOrdenados[index + 1].fecha);
        tiempoEnArea = Math.floor((siguienteFecha - fechaMov) / 60000);
      }
      if (esActual && loteSeleccionado?.areaActual === mov.areaDestino && !mov.tiempoTranscurrido) {
        tiempoEnArea = Math.floor((tiempoActual - fechaMov) / 60000);
      }
      
      return {
        area: mov.areaDestino, origen: mov.areaOrigen,
        fecha: fechaMov.toLocaleString(), fechaRaw: fechaMov,
        timestamp: fechaMov.getTime(), operador: mov.usuario,
        reingreso: esReingreso, actual: esActual,
        numeroPaso: movimientosOrdenados.filter(m => m.areaDestino === mov.areaDestino && m.esReingreso).length,
        tiempoEnArea: tiempoEnArea,
        observaciones: mov.observaciones || `Movimiento de ${mov.areaOrigen} a ${mov.areaDestino}`
      };
    });
  }, [movimientosLocal, tiempoActual, loteSeleccionado]);

  const historialOrdenado = useMemo(() => {
    if (historialConTiempos.length > 0) return historialConTiempos;
    if (!loteSeleccionado?.historial || loteSeleccionado.historial.length === 0) return [];
    return [...loteSeleccionado.historial].sort((a, b) => (a.timestamp || new Date(a.fecha).getTime()) - (b.timestamp || new Date(b.fecha).getTime()));
  }, [historialConTiempos, loteSeleccionado?.historial]);

  const movimientoActual = useMemo(() => {
    if (!loteSeleccionado) return null;
    if (historialOrdenado.length > 0) return historialOrdenado[historialOrdenado.length - 1];
    return null;
  }, [historialOrdenado, loteSeleccionado]);

  const tiempoEnAreaActual = useMemo(() => {
    if (!movimientoActual || !movimientoActual.timestamp) return null;
    const mins = Math.floor((tiempoActual - movimientoActual.timestamp) / 60000);
    if (mins < 1) return 'Menos de 1 minuto';
    if (mins < 60) return `${mins} min`;
    const h = Math.floor(mins / 60), m = mins % 60;
    return m === 0 ? `${h} hora${h > 1 ? 's' : ''}` : `${h}h ${m}m`;
  }, [movimientoActual, tiempoActual]);

  const areasFiltradas = useMemo(() => {
    const permitidas = ['Recepción', 'RH', 'Diseño', 'Plotter', 'Sublimado', 'Colorimetría', 'Preparación', 'Calidad', 'Incompleto', 'Almacén'];
    return areas?.filter(a => permitidas.includes(a.nombre)) || [];
  }, [areas]);

  const areasConEstado = useMemo(() => {
    if (!areasFiltradas || !loteSeleccionado) return [];
    const areaMap = new Map();
    areasFiltradas.forEach(area => {
      areaMap.set(area.nombre, { ...area, estado: 'pending', paso: null, esReingreso: false, numeroReingreso: 0, fecha: null, operador: null, tiempoEnArea: null });
    });
    
    historialOrdenado.forEach((movimiento) => {
      const areaNombre = movimiento.area;
      const areaData = areaMap.get(areaNombre);
      if (areaData) {
        if (movimiento.reingreso) {
          areaData.estado = 'reingreso';
          areaData.numeroReingreso = (areaData.numeroReingreso || 0) + 1;
        } else {
          if (areaNombre !== loteSeleccionado.areaActual) areaData.estado = 'completed';
        }
        areaData.paso = movimiento;
        areaData.fecha = movimiento.fecha;
        areaData.operador = movimiento.operador;
        areaData.tiempoEnArea = movimiento.tiempoEnArea;
      }
    });
    
    const areaActualNombre = loteSeleccionado.areaActual;
    const areaActualData = areaMap.get(areaActualNombre);
    if (areaActualData) areaActualData.estado = 'active';
    
    return areasFiltradas.map(area => areaMap.get(area.nombre));
  }, [areasFiltradas, loteSeleccionado, historialOrdenado]);

  const estadisticas = useMemo(() => {
    if (estadisticasLocal) {
      const areasCompletadas = areasConEstado.filter(a => a.estado === 'completed').length;
      return {
        areasCompletadas,
        totalMovimientos: estadisticasLocal.totalMovimientos || 0,
        reingresos: estadisticasLocal.totalReingresos || 0,
        tiempoTotal: estadisticasLocal.tiempoTotal || 0,
        progresoReal: Math.min(100, Math.floor((areasCompletadas / (areasFiltradas?.length || 1)) * 100)),
        eficiencia: estadisticasLocal.eficiencia || 85
      };
    }
    const areasCompletadas = areasConEstado.filter(a => a.estado === 'completed').length;
    const reingresos = historialOrdenado.filter(h => h.reingreso === true).length;
    const tiempoTotal = historialOrdenado.reduce((total, h) => total + (h.tiempoEnArea || 0), 0);
    return {
      areasCompletadas, totalMovimientos: historialOrdenado.length, reingresos,
      tiempoTotal: Math.floor(tiempoTotal / 60),
      progresoReal: Math.min(100, Math.floor((areasCompletadas / (areasFiltradas?.length || 1)) * 100)),
      eficiencia: 85 - (reingresos * 5)
    };
  }, [historialOrdenado, areasFiltradas, areasConEstado, estadisticasLocal]);

  const progresoGeneral = useMemo(() => {
    if (!loteSeleccionado || !areasFiltradas) return 0;
    const areasCompletadas = areasConEstado.filter(a => a.estado === 'completed').length;
    return Math.min(100, Math.round((areasCompletadas / (areasFiltradas?.length || 1)) * 100));
  }, [areasFiltradas, areasConEstado, loteSeleccionado]);

  const toggleStepExpand = useCallback((stepId) => {
    setExpandedSteps(prev => { const n = new Set(prev); n.has(stepId) ? n.delete(stepId) : n.add(stepId); return n; });
  }, []);

  const formatearFecha = (f) => f ? new Date(f).toLocaleString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : '-';
  
  const formatearTiempoExacto = (minutos) => {
    if (!minutos && minutos !== 0) return '--';
    if (minutos < 1) return '< 1 min';
    if (minutos < 60) return `${minutos} min`;
    const h = Math.floor(minutos / 60), m = minutos % 60;
    return m === 0 ? `${h} ${h === 1 ? 'hora' : 'horas'}` : `${h}h ${m}m`;
  };

  const getEstadoColor = (estado) => {
    const areaInfo = areasFiltradas?.find(a => a.nombre === loteSeleccionado?.areaActual);
    switch(estado) {
      case 'active': return areaInfo?.color || '#6366f1';
      case 'completed': return '#10b981';
      case 'reingreso': return '#f59e0b';
      default: return '#475569';
    }
  };

  const getEstadoIcono = (estado) => {
    switch(estado) { case 'active': return '●'; case 'completed': return '✓'; case 'reingreso': return '↺'; default: return '○'; }
  };

  const getEstadoTexto = (estado) => {
    switch(estado) { case 'completed': return 'Completado'; case 'active': return 'En proceso'; case 'reingreso': return 'Reingreso'; default: return 'Pendiente'; }
  };

  // ================ VACÍO ================
  if (!loteSeleccionado) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 20px', color: '#94a3b8', fontFamily: "'Inter', system-ui, sans-serif" }}>
        <div style={{ fontSize: '56px', marginBottom: '16px' }}>👟</div>
        <h3 style={{ color: '#64748b' }}>No hay lote Nike seleccionado</h3>
        <p>Selecciona un lote de la lista para ver su trazabilidad completa</p>
      </div>
    );
  }

  const areaActualInfo = areasFiltradas?.find(a => a.nombre === loteSeleccionado.areaActual);

  return (
    <div style={{ fontFamily: "'Inter', system-ui, sans-serif", color: '#1e293b' }}>
      <style>{`
        @keyframes pulse { 0%,100% { box-shadow: 0 0 0 4px rgba(99,102,241,0.2); } 50% { box-shadow: 0 0 0 8px rgba(99,102,241,0.08); } }
      `}</style>

      {/* BANNER NIKE */}
      <div style={{ background: 'linear-gradient(135deg, #e60012, #000)', color: 'white', padding: '8px 16px', borderRadius: '10px', marginBottom: '16px', textAlign: 'center', fontWeight: 700, fontSize: '12px' }}>
        👟 TRAZABILIDAD NIKE - DATOS EN TIEMPO REAL SIMULADOS
      </div>

      {/* HEADER */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{
            background: `linear-gradient(135deg, ${areaActualInfo?.color || '#6366f1'}, ${areaActualInfo?.color || '#6366f1'}cc)`,
            color: 'white', padding: '8px 16px', borderRadius: '12px', fontWeight: 700, fontSize: '14px'
          }}>
            👟 #{loteSeleccionado.id} · {loteSeleccionado.codigo}
          </div>
          <div>
            <div style={{ fontWeight: 600, fontSize: '14px' }}>{loteSeleccionado.producto || 'Camiseta Nike Dri-FIT'}</div>
            <div style={{ fontSize: '12px', color: '#64748b' }}>👥 {loteSeleccionado.cliente || 'Nike Inc.'}</div>
          </div>
        </div>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 16px', background: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
          <div style={{
            width: '36px', height: '36px', borderRadius: '10px',
            background: areaActualInfo?.color || '#6366f1',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: 'white', fontSize: '18px'
          }}>
            {areaActualInfo?.icono || '📍'}
          </div>
          <div>
            <span style={{ fontSize: '10px', color: '#94a3b8', display: 'block', textTransform: 'uppercase', fontWeight: 600 }}>Ubicación Actual</span>
            <span style={{ fontSize: '15px', fontWeight: 800, color: areaActualInfo?.color }}>{loteSeleccionado.areaActual || 'No asignada'}</span>
            {tiempoEnAreaActual && <span style={{ fontSize: '11px', color: '#64748b', display: 'block' }}>⏱️ {tiempoEnAreaActual}</span>}
          </div>
        </div>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#10b981', fontWeight: 600 }}>
          <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10b981' }}></div>
          <span>{conectado ? 'DEMO - Datos simulados' : 'Reconectando...'}</span>
        </div>
      </div>

      {/* BARRA DE PROGRESO */}
      <div style={{ marginBottom: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', fontSize: '13px', fontWeight: 600 }}>
          <span>📊 Progreso de producción Nike</span>
          <span style={{ color: areaActualInfo?.color }}>{progresoGeneral}%</span>
        </div>
        <div style={{ height: '8px', background: '#e2e8f0', borderRadius: '10px', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${progresoGeneral}%`, background: `linear-gradient(90deg, ${areaActualInfo?.color}, ${areaActualInfo?.color}88)`, borderRadius: '10px', transition: 'width 1s ease' }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px', fontSize: '10px', color: '#94a3b8' }}>
          {['Inicio', 'Diseño', 'Producción', 'Calidad', 'Completado'].map((label, i) => (
            <span key={label}>{label}</span>
          ))}
        </div>
      </div>

      {/* LÍNEA DE TIEMPO */}
      <div style={{ marginBottom: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
          <h3 style={{ fontSize: '15px', fontWeight: 700 }}>⏳ Línea de tiempo del proceso Nike</h3>
          <div style={{ display: 'flex', gap: '16px', fontSize: '12px' }}>
            <div><span style={{ fontWeight: 800, color: '#6366f1' }}>{estadisticas.totalMovimientos}</span> <span style={{ color: '#94a3b8' }}>movimientos</span></div>
            <div><span style={{ fontWeight: 800, color: '#f59e0b' }}>{estadisticas.reingresos}</span> <span style={{ color: '#94a3b8' }}>reingresos</span></div>
            <div><span style={{ fontWeight: 800, color: '#10b981' }}>{estadisticas.eficiencia}%</span> <span style={{ color: '#94a3b8' }}>eficiencia</span></div>
          </div>
        </div>

        <div>
          {areasConEstado.map((area, idx) => {
            const estado = area.estado;
            const esUltimo = idx === areasConEstado.length - 1;
            const areaColor = area.color || '#6366f1';
            const isExpanded = expandedSteps.has(area.id || area.nombre);
            const tieneDetalle = area.paso || estado === 'active';
            const estadoColor = getEstadoColor(estado);
            
            return (
              <div key={area.id || area.nombre} style={{ display: 'flex', gap: '10px', marginBottom: '2px' }}>
                {/* Marcador */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '28px', flexShrink: 0 }}>
                  <div style={{
                    width: '24px', height: '24px', borderRadius: '50%',
                    border: `2px solid ${estadoColor}`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: estado === 'active' ? estadoColor : estado === 'completed' ? estadoColor : 'transparent',
                    color: estado === 'pending' ? estadoColor : 'white',
                    fontSize: '11px', fontWeight: 700,
                    animation: estado === 'active' ? 'pulse 2s infinite' : 'none'
                  }}>
                    {getEstadoIcono(estado)}
                  </div>
                  {!esUltimo && (
                    <div style={{
                      width: '2px', flex: 1, minHeight: '18px',
                      background: estado === 'completed' ? '#10b981' : '#e2e8f0',
                      margin: '3px 0'
                    }} />
                  )}
                </div>

                {/* Contenido */}
                <div style={{ flex: 1, padding: '4px 0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600, fontSize: '13px' }}>
                      <span>{area.icono || '📍'}</span>
                      <span style={{ color: estado === 'active' ? areaColor : undefined }}>{area.nombre}</span>
                      {estado === 'reingreso' && area.numeroReingreso > 0 && (
                        <span style={{ padding: '2px 8px', borderRadius: '8px', background: '#fef3c7', color: '#92400e', fontSize: '10px', fontWeight: 600 }}>↺ Reingreso #{area.numeroReingreso}</span>
                      )}
                    </div>
                    <span style={{
                      padding: '3px 10px', borderRadius: '10px', fontSize: '10px', fontWeight: 700,
                      background: `${estadoColor}18`, color: estadoColor
                    }}>
                      {getEstadoTexto(estado)}
                    </span>
                  </div>

                  {tieneDetalle && isExpanded && (
                    <div style={{ display: 'grid', gap: '4px', marginTop: '6px', fontSize: '12px', color: '#64748b', padding: '6px 0' }}>
                      {area.fecha && <span>🕐 {formatearFecha(area.fecha)}</span>}
                      {area.operador && <span>👤 {area.operador}</span>}
                      {area.tiempoEnArea > 0 && <span>⏱️ Estuvo {formatearTiempoExacto(area.tiempoEnArea)}</span>}
                      {area.paso?.observaciones && <span>💬 {area.paso.observaciones}</span>}
                      {estado === 'active' && tiempoEnAreaActual && (
                        <div style={{ marginTop: '4px' }}>
                          <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '3px' }}>Tiempo en área</div>
                          <div style={{ fontSize: '14px', fontWeight: 700, color: areaColor }}>{tiempoEnAreaActual}</div>
                          <div style={{ height: '4px', background: '#e2e8f0', borderRadius: '4px', marginTop: '4px', overflow: 'hidden' }}>
                            <div style={{ height: '100%', width: `${Math.min(100, (parseInt(tiempoEnAreaActual) / 120) * 100)}%`, background: areaColor, borderRadius: '4px' }} />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {tieneDetalle && (
                    <button
                      onClick={() => toggleStepExpand(area.id || area.nombre)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '11px', color: '#6366f1', fontWeight: 600, marginTop: '4px', padding: '2px 8px' }}
                    >
                      {isExpanded ? '▲ Menos' : '▼ Más detalles'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* HISTORIAL DE MOVIMIENTOS */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
          <h3 style={{ fontSize: '15px', fontWeight: 700 }}>📜 Historial de movimientos Nike</h3>
          <div style={{ display: 'flex', gap: '16px', fontSize: '12px' }}>
            <span><span style={{ fontWeight: 800 }}>{estadisticas.totalMovimientos}</span> <span style={{ color: '#94a3b8' }}>movimientos</span></span>
            <span><span style={{ fontWeight: 800 }}>{estadisticas.areasCompletadas}</span> <span style={{ color: '#94a3b8' }}>áreas</span></span>
          </div>
        </div>

        {cargandoMovimientos ? (
          <div style={{ textAlign: 'center', padding: '30px', color: '#94a3b8' }}>Cargando movimientos Nike...</div>
        ) : historialOrdenado.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '30px', color: '#94a3b8' }}>
            <span style={{ fontSize: '40px', display: 'block', marginBottom: '8px' }}>👟</span>
            <p>No hay movimientos registrados</p>
            <small>Escanea el lote Nike para iniciar su trazabilidad</small>
          </div>
        ) : (
          historialOrdenado.map((movimiento, idx) => {
            const areaInfo = areasFiltradas?.find(a => a.nombre === movimiento.area);
            const esUltimo = idx === historialOrdenado.length - 1;
            const esReingreso = movimiento.reingreso === true;
            const esActual = idx === historialOrdenado.length - 1 && loteSeleccionado.areaActual === movimiento.area;

            return (
              <div key={`${movimiento.area}_${movimiento.timestamp || idx}`} style={{
                display: 'flex', gap: '12px',
                padding: '12px 0',
                borderBottom: esUltimo ? 'none' : '1px solid #f1f5f9',
                background: esActual ? 'rgba(99,102,241,0.03)' : 'transparent',
                borderRadius: '8px', paddingLeft: '8px'
              }}>
                {/* Timeline marker */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '12px', flexShrink: 0 }}>
                  <div style={{
                    width: '10px', height: '10px', borderRadius: '50%',
                    background: areaInfo?.color || '#6366f1'
                  }} />
                  {!esUltimo && (
                    <div style={{ width: '2px', flex: 1, background: '#e2e8f0', margin: '2px 0' }} />
                  )}
                </div>

                {/* Icono */}
                <div style={{
                  width: '34px', height: '34px', borderRadius: '50%',
                  background: `${areaInfo?.color || '#6366f1'}15`,
                  color: areaInfo?.color || '#6366f1',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '13px', flexShrink: 0
                }}>
                  {esReingreso ? '↺' : areaInfo?.icono || '→'}
                </div>

                {/* Contenido */}
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ fontWeight: 700, color: areaInfo?.color }}>{movimiento.area}</span>
                      {esReingreso && <span style={{ padding: '2px 8px', borderRadius: '8px', background: '#fef3c7', color: '#92400e', fontSize: '10px', fontWeight: 600 }}>↺ Reingreso</span>}
                      {esActual && <span style={{ padding: '2px 8px', borderRadius: '8px', background: '#dbeafe', color: '#1e40af', fontSize: '10px', fontWeight: 700 }}>● ACTUAL</span>}
                    </div>
                    <span style={{ fontSize: '11px', color: '#94a3b8' }}>🕐 {formatearFecha(movimiento.fecha)}</span>
                  </div>
                  <div style={{ display: 'flex', gap: '12px', marginTop: '4px', fontSize: '12px', color: '#64748b', flexWrap: 'wrap' }}>
                    <span>👤 {movimiento.operador || 'Sistema Nike'}</span>
                    {movimiento.tiempoEnArea > 0 && <span>⏱️ Estuvo {formatearTiempoExacto(movimiento.tiempoEnArea)}</span>}
                  </div>
                  {movimiento.origen && movimiento.origen !== movimiento.area && (
                    <div style={{ marginTop: '4px', fontSize: '11px', color: '#94a3b8' }}>
                      <span>{movimiento.origen}</span>
                      <span style={{ margin: '0 6px', color: '#6366f1' }}>→</span>
                      <span style={{ color: areaInfo?.color, fontWeight: 600 }}>{movimiento.area}</span>
                    </div>
                  )}
                  {movimiento.observaciones && (
                    <div style={{ marginTop: '4px', fontSize: '11px', color: '#94a3b8', fontStyle: 'italic' }}>💬 {movimiento.observaciones}</div>
                  )}
                </div>

                {esActual && (
                  <div style={{
                    position: 'absolute', left: 0, top: 0, bottom: 0, width: '3px',
                    background: areaInfo?.color || '#6366f1', borderRadius: '0 4px 4px 0'
                  }} />
                )}
              </div>
            );
          })
        )}
      </div>

      {/* ESTADÍSTICAS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '10px', marginTop: '20px' }}>
        <div style={{ background: '#f8fafc', borderRadius: '12px', padding: '14px', textAlign: 'center', border: '1px solid #e2e8f0' }}>
          <span style={{ fontSize: '16px' }}>✓</span>
          <span style={{ fontSize: '22px', fontWeight: 800, display: 'block', margin: '4px 0' }}>{estadisticas.areasCompletadas}</span>
          <span style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase' }}>Áreas completadas</span>
          <div style={{ height: '4px', background: '#e2e8f0', borderRadius: '4px', marginTop: '6px', overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${(estadisticas.areasCompletadas / Math.max(1, areasFiltradas?.length)) * 100}%`, background: '#10b981', borderRadius: '4px' }} />
          </div>
        </div>
        <div style={{ background: '#f8fafc', borderRadius: '12px', padding: '14px', textAlign: 'center', border: '1px solid #e2e8f0' }}>
          <span style={{ fontSize: '16px' }}>🔄</span>
          <span style={{ fontSize: '22px', fontWeight: 800, display: 'block', margin: '4px 0' }}>{estadisticas.totalMovimientos}</span>
          <span style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase' }}>Movimientos totales</span>
        </div>
        <div style={{ background: '#f8fafc', borderRadius: '12px', padding: '14px', textAlign: 'center', border: '1px solid #e2e8f0' }}>
          <span style={{ fontSize: '16px' }}>↺</span>
          <span style={{ fontSize: '22px', fontWeight: 800, display: 'block', margin: '4px 0' }}>{estadisticas.reingresos}</span>
          <span style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase' }}>Reingresos</span>
        </div>
        <div style={{ background: '#f8fafc', borderRadius: '12px', padding: '14px', textAlign: 'center', border: '1px solid #e2e8f0' }}>
          <span style={{ fontSize: '16px' }}>⏱️</span>
          <span style={{ fontSize: '22px', fontWeight: 800, display: 'block', margin: '4px 0' }}>{estadisticas.tiempoTotal}</span>
          <span style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'uppercase' }}>Minutos totales</span>
          <div style={{ fontSize: '10px', color: '#94a3b8', marginTop: '4px' }}>
            ~{Math.floor(estadisticas.tiempoTotal / Math.max(1, estadisticas.totalMovimientos))} min/mov
          </div>
        </div>
      </div>
    </div>
  );
};

export default TrackingLote;