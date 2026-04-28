import React, { useMemo, useState, useEffect, useCallback, useRef } from 'react';
import './TrackingLote.css';

// ============================================
// HOOK WEBSOCKET MEJORADO
// ============================================
const useTrackingWebSocket = (loteCodigo, onLoteActualizado) => {
  const [conectado, setConectado] = useState(false);
  const [ultimoEvento, setUltimoEvento] = useState(null);
  const wsRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);
  const reconnectAttempts = useRef(0);

  const conectar = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;
    
    console.log(`🔌 Conectando WebSocket para lote: ${loteCodigo}`);
    const ws = new WebSocket('ws://localhost:5002');
    wsRef.current = ws;
    
    ws.onopen = () => {
      console.log('✅ WebSocket conectado');
      setConectado(true);
      reconnectAttempts.current = 0;
    };
    
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log('📡 Evento recibido:', data.type, data.data);
        setUltimoEvento({ type: data.type, timestamp: Date.now() });
        
        if (data.type === 'MOVIMIENTO_LOTE' && 
            (data.data.loteCodigo === loteCodigo || data.data.loteId?.toString() === loteCodigo?.toString())) {
          console.log('🔄 Movimiento detectado, actualizando...');
          if (onLoteActualizado) onLoteActualizado(data.data.loteId || loteCodigo);
        }
        
        if (data.type === 'LOTE_ACTUALIZADO' && data.data.lote?.codigo === loteCodigo) {
          console.log('🔄 Lote actualizado vía WebSocket');
          if (onLoteActualizado) onLoteActualizado(data.data.lote.id);
        }
      } catch (error) {
        console.error('Error parsing message:', error);
      }
    };
    
    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
      setConectado(false);
    };
    
    ws.onclose = () => {
      console.log('WebSocket desconectado');
      setConectado(false);
      const delay = Math.min(3000 * Math.pow(2, reconnectAttempts.current), 30000);
      reconnectTimeoutRef.current = setTimeout(() => {
        reconnectAttempts.current++;
        conectar();
      }, delay);
    };
  }, [loteCodigo, onLoteActualizado]);

  useEffect(() => {
    if (loteCodigo) conectar();
    return () => {
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, [loteCodigo, conectar]);

  return { conectado, ultimoEvento };
};

// ============================================
// COMPONENTE PRINCIPAL
// ============================================
const TrackingLote = ({ 
  loteSeleccionado, 
  areas, 
  movimientosReales = [], 
  estadisticasMovimientos = null, 
  cargandoMovimientos = false,
  onLoteActualizado 
}) => {
  const [tiempoActual, setTiempoActual] = useState(Date.now());
  const [animacionPaso, setAnimacionPaso] = useState(null);
  const [expandedSteps, setExpandedSteps] = useState(new Set());
  const [movimientosLocal, setMovimientosLocal] = useState(movimientosReales);
  const [estadisticasLocal, setEstadisticasLocal] = useState(estadisticasMovimientos);

  // Actualizar cuando cambian props
  useEffect(() => {
    setMovimientosLocal(movimientosReales);
    setEstadisticasLocal(estadisticasMovimientos);
  }, [movimientosReales, estadisticasMovimientos]);

  // Timer para tiempo actual
  useEffect(() => {
    const interval = setInterval(() => setTiempoActual(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  // WebSocket
  const handleLoteActualizado = useCallback((id) => {
    if (onLoteActualizado && loteSeleccionado) {
      onLoteActualizado(loteSeleccionado.id);
    }
  }, [loteSeleccionado, onLoteActualizado]);

  const { conectado, ultimoEvento } = useTrackingWebSocket(
    loteSeleccionado?.codigo, 
    handleLoteActualizado
  );

  // Procesar historial con tiempos
  const historialConTiempos = useMemo(() => {
    if (!movimientosLocal || movimientosLocal.length === 0) return [];
    
    const movimientosOrdenados = [...movimientosLocal].sort(
      (a, b) => new Date(a.fechaHora || a.fecha_hora) - new Date(b.fechaHora || b.fecha_hora)
    );
    
    return movimientosOrdenados.map((mov, index) => {
      const fechaMov = new Date(mov.fechaHora || mov.fecha_hora);
      const esReingreso = mov.esReingreso === 1 || mov.esReingreso === true || mov.es_reingreso === 1;
      const esActual = index === movimientosOrdenados.length - 1;
      
      let tiempoEnArea = mov.tiempoEnArea || mov.tiempo_en_area;
      if (!tiempoEnArea && index < movimientosOrdenados.length - 1) {
        const siguienteFecha = new Date(movimientosOrdenados[index + 1].fechaHora || movimientosOrdenados[index + 1].fecha_hora);
        tiempoEnArea = Math.floor((siguienteFecha - fechaMov) / 1000 / 60);
      }
      if (esActual && loteSeleccionado?.area_actual === mov.areaDestino) {
        tiempoEnArea = Math.floor((tiempoActual - fechaMov) / 1000 / 60);
      }
      
      return {
        area: mov.areaDestino || mov.area_destino,
        origen: mov.areaOrigen || mov.area_origen,
        fecha: mov.fechaFormateada || fechaMov.toLocaleString(),
        fechaRaw: fechaMov,
        timestamp: fechaMov.getTime(),
        operador: mov.operador || 'Sistema',
        reingreso: esReingreso,
        actual: esActual,
        numeroPaso: movimientosOrdenados.filter(m => 
          (m.areaDestino || m.area_destino) === (mov.areaDestino || mov.area_destino) && 
          ((m.esReingreso === 1 || m.es_reingreso === 1))
        ).length,
        tiempoEnArea: tiempoEnArea,
        observaciones: mov.observaciones || 
          (mov.origen ? `Movimiento de ${mov.areaOrigen || mov.area_origen} a ${mov.areaDestino || mov.area_destino}` : `Ingreso a ${mov.areaDestino || mov.area_destino}`)
      };
    });
  }, [movimientosLocal, tiempoActual, loteSeleccionado]);

  const historialOrdenado = useMemo(() => {
    if (historialConTiempos.length > 0) return historialConTiempos;
    if (!loteSeleccionado?.historial || loteSeleccionado.historial.length === 0) return [];
    return [...loteSeleccionado.historial].sort(
      (a, b) => (a.timestamp || new Date(a.fecha).getTime()) - (b.timestamp || new Date(b.fecha).getTime())
    );
  }, [historialConTiempos, loteSeleccionado?.historial]);

  const movimientoActual = useMemo(() => {
    if (!loteSeleccionado) return null;
    if (historialOrdenado.length > 0) return historialOrdenado[historialOrdenado.length - 1];
    return null;
  }, [historialOrdenado, loteSeleccionado]);

  const tiempoEnAreaActual = useMemo(() => {
    if (!movimientoActual || !movimientoActual.timestamp) return null;
    const tiempoTranscurrido = Math.floor((tiempoActual - movimientoActual.timestamp) / 60000);
    if (tiempoTranscurrido < 1) return 'Menos de 1 minuto';
    if (tiempoTranscurrido < 60) return `${tiempoTranscurrido} min`;
    const horas = Math.floor(tiempoTranscurrido / 60);
    const minutos = tiempoTranscurrido % 60;
    return `${horas}h ${minutos}m`;
  }, [movimientoActual, tiempoActual]);

  // Áreas permitidas
  const areasFiltradas = useMemo(() => {
    const areasPermitidas = ['Recepción', 'RH', 'Diseño', 'Plotter', 'Sublimado', 'Colorimetría', 'Preparación', 'Calidad', 'Incompleto', 'Almacén'];
    return areas?.filter(area => areasPermitidas.includes(area.nombre)) || [];
  }, [areas]);

  // Estados correctos de áreas
  const areasConEstado = useMemo(() => {
    if (!areasFiltradas || !loteSeleccionado) return [];
    
    const areaMap = new Map();
    areasFiltradas.forEach(area => {
      areaMap.set(area.nombre, {
        ...area,
        estado: 'pending',
        paso: null,
        esReingreso: false,
        numeroReingreso: 0,
        fecha: null,
        operador: null,
        tiempoEnArea: null
      });
    });
    
    historialOrdenado.forEach((movimiento) => {
      const areaNombre = movimiento.area;
      const areaData = areaMap.get(areaNombre);
      if (areaData) {
        if (movimiento.reingreso) {
          areaData.estado = 'reingreso';
          areaData.numeroReingreso = (areaData.numeroReingreso || 0) + 1;
        } else {
          if (areaNombre !== loteSeleccionado.area_actual) {
            areaData.estado = 'completed';
          }
        }
        areaData.paso = movimiento;
        areaData.fecha = movimiento.fecha;
        areaData.operador = movimiento.operador;
        areaData.tiempoEnArea = movimiento.tiempoEnArea;
      }
    });
    
    const areaActualNombre = loteSeleccionado.area_actual;
    const areaActualData = areaMap.get(areaActualNombre);
    if (areaActualData) {
      areaActualData.estado = 'active';
    }
    
    return areasFiltradas.map(area => areaMap.get(area.nombre));
  }, [areasFiltradas, loteSeleccionado, historialOrdenado]);

  // Estadísticas
  const estadisticas = useMemo(() => {
    if (estadisticasLocal) {
      const areasCompletadas = areasConEstado.filter(a => a.estado === 'completed').length;
      return {
        areasCompletadas,
        totalMovimientos: estadisticasLocal.totalMovimientos || 0,
        reingresos: estadisticasLocal.totalReingresos || 0,
        tiempoTotal: estadisticasLocal.tiempoTotal || 0,
        progresoReal: Math.min(100, Math.floor((areasCompletadas / (areasFiltradas?.length || 1)) * 100))
      };
    }
    const areasCompletadas = areasConEstado.filter(a => a.estado === 'completed').length;
    const reingresos = historialOrdenado.filter(h => h.reingreso === true).length;
    const tiempoTotal = historialOrdenado.reduce((total, h) => total + (h.tiempoEnArea || 0), 0);
    return {
      areasCompletadas,
      totalMovimientos: historialOrdenado.length,
      reingresos,
      tiempoTotal: Math.floor(tiempoTotal / 60),
      progresoReal: Math.min(100, Math.floor((areasCompletadas / (areasFiltradas?.length || 1)) * 100))
    };
  }, [historialOrdenado, areasFiltradas, areasConEstado, estadisticasLocal]);

  const progresoGeneral = useMemo(() => {
    if (!loteSeleccionado || !areasFiltradas) return 0;
    const areasCompletadas = areasConEstado.filter(a => a.estado === 'completed').length;
    return Math.min(100, Math.round((areasCompletadas / (areasFiltradas?.length || 1)) * 100));
  }, [areasFiltradas, areasConEstado, loteSeleccionado]);

  const toggleStepExpand = useCallback((stepId) => {
    setExpandedSteps(prev => {
      const newSet = new Set(prev);
      if (newSet.has(stepId)) newSet.delete(stepId);
      else newSet.add(stepId);
      return newSet;
    });
  }, []);

  const formatearFecha = (fechaStr) => {
    if (!fechaStr) return 'Fecha no disponible';
    const fecha = new Date(fechaStr);
    if (isNaN(fecha.getTime())) return fechaStr;
    return fecha.toLocaleString('es-ES', {
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      day: '2-digit', month: '2-digit', year: 'numeric'
    });
  };

  const formatearTiempoExacto = (minutos) => {
    if (!minutos && minutos !== 0) return '--';
    if (minutos < 1) return '< 1 min';
    if (minutos < 60) return `${minutos} min`;
    const horas = Math.floor(minutos / 60);
    const mins = minutos % 60;
    if (mins === 0) return `${horas} h`;
    return `${horas}h ${mins}m`;
  };

  // Estado vacío
  if (!loteSeleccionado) {
    return (
      <div className="tracking-premium-empty">
        <div className="empty-glow"></div>
        <div className="empty-content">
          <div className="empty-icon-container">
            <div className="empty-icon-pulse"></div>
            <span className="empty-icon">📦</span>
          </div>
          <h3>No hay lote seleccionado</h3>
          <p>Selecciona un lote de la lista para ver su trazabilidad completa</p>
          <div className="empty-hint-premium">
            <span className="hint-icon">💡</span>
            <span>Haz clic en cualquier lote para ver su seguimiento detallado</span>
          </div>
        </div>
      </div>
    );
  }

  const areaActualInfo = areasFiltradas?.find(a => a.nombre === loteSeleccionado.area_actual);

  const getEstadoColor = (estado) => {
    switch(estado) {
      case 'active': return areaActualInfo?.color || '#6366f1';
      case 'completed': return '#10b981';
      case 'reingreso': return '#f59e0b';
      default: return '#475569';
    }
  };

  const getEstadoIcono = (estado) => {
    switch(estado) {
      case 'active': return '●';
      case 'completed': return '✓';
      case 'reingreso': return '↺';
      default: return '○';
    }
  };

  const getEstadoTexto = (estado) => {
    switch(estado) {
      case 'completed': return 'Completado';
      case 'active': return 'En proceso';
      case 'reingreso': return 'Reingreso';
      default: return 'Pendiente';
    }
  };

  return (
    <div className="tracking-premium-ultra">
      {/* Header con información del lote */}
      <div className="tracking-header">
        <div className="tracking-header-left">
          <div className="lote-badge" style={{ background: `linear-gradient(135deg, ${areaActualInfo?.color || '#6366f1'}, ${areaActualInfo?.color || '#6366f1'}cc)` }}>
            <span className="lote-icon">📦</span>
            <div className="lote-info">
              <span className="lote-id">#{loteSeleccionado.id}</span>
              <span className="lote-codigo">{loteSeleccionado.codigo}</span>
            </div>
          </div>
          <div className="producto-info">
            <span className="producto-nombre">{loteSeleccionado.producto || 'Producto'}</span>
            <span className="producto-cliente">👥 {loteSeleccionado.cliente || 'Cliente'}</span>
          </div>
        </div>
        
        <div className="tracking-header-right">
          <div className="area-actual-card">
            <div className="area-actual-icon" style={{ background: areaActualInfo?.color }}>
              <span>{areaActualInfo?.icono || '📍'}</span>
            </div>
            <div className="area-actual-info">
              <span className="area-actual-label">UBICACIÓN ACTUAL</span>
              <span className="area-actual-name" style={{ color: areaActualInfo?.color }}>
                {loteSeleccionado.area_actual || 'No asignada'}
              </span>
              {tiempoEnAreaActual && (
                <span className="area-actual-tiempo">
                  ⏱️ {tiempoEnAreaActual}
                </span>
              )}
            </div>
          </div>
          
          {/* Indicador WebSocket */}
          <div className={`ws-indicator ${conectado ? 'connected' : 'disconnected'}`}>
            <div className="ws-dot"></div>
            <span>{conectado ? 'Tiempo real' : 'Reconectando...'}</span>
          </div>
        </div>
      </div>

      {/* Barra de progreso */}
      <div className="progreso-container">
        <div className="progreso-header">
          <span className="progreso-titulo">📊 Progreso de producción</span>
          <span className="progreso-porcentaje">{progresoGeneral}%</span>
        </div>
        <div className="progreso-bar-wrapper">
          <div className="progreso-bar-bg"></div>
          <div className="progreso-bar-fill" style={{ width: `${progresoGeneral}%`, background: areaActualInfo?.color }}></div>
          <div className="progreso-marcadores">
            {['Inicio', 'Diseño', 'Producción', 'Calidad', 'Completado'].map((label, i) => (
              <div key={label} className="progreso-marcador" style={{ left: `${i * 25}%` }}>
                <span>{label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Línea de tiempo - Versión mejorada */}
      <div className="timeline-container">
        <div className="timeline-header">
          <div className="timeline-title">
            <span>⏳</span>
            <h3>Línea de tiempo del proceso</h3>
          </div>
          <div className="timeline-stats">
            <div className="timeline-stat">
              <span className="stat-value">{estadisticas.totalMovimientos}</span>
              <span className="stat-label">movimientos</span>
            </div>
            <div className="timeline-stat">
              <span className="stat-value">{estadisticas.reingresos}</span>
              <span className="stat-label">reingresos</span>
            </div>
          </div>
        </div>

        <div className="timeline-track">
          {areasConEstado.map((area, idx) => {
            const estado = area.estado;
            const esUltimo = idx === areasConEstado.length - 1;
            const areaColor = areasFiltradas?.find(a => a.nombre === area.nombre)?.color || '#6366f1';
            const isExpanded = expandedSteps.has(area.id || area.nombre);
            const tieneDetalle = area.paso || estado === 'active';
            
            return (
              <div 
                key={area.id || area.nombre} 
                className={`timeline-step ${estado}`}
                style={{ '--step-color': areaColor }}
              >
                <div className="timeline-marker">
                  <div className="marker-ring" style={{ borderColor: getEstadoColor(estado) }}>
                    <div className="marker-dot" style={{ background: getEstadoColor(estado) }}>
                      <span>{getEstadoIcono(estado)}</span>
                    </div>
                  </div>
                  {estado === 'active' && <div className="marker-pulse" style={{ background: areaColor }}></div>}
                  {!esUltimo && <div className={`marker-line ${estado === 'completed' ? 'completed' : ''}`}></div>}
                </div>
                
                <div className={`timeline-content ${tieneDetalle ? 'has-detail' : ''}`}>
                  <div className="timeline-content-header">
                    <div className="step-area">
                      <span className="area-icon">{area.icono || '📍'}</span>
                      <span className="area-name" style={{ color: estado === 'active' ? areaColor : undefined }}>
                        {area.nombre}
                      </span>
                      {estado === 'reingreso' && area.numeroReingreso > 0 && (
                        <span className="reingreso-badge">↺ Reingreso #{area.numeroReingreso}</span>
                      )}
                    </div>
                    <div className={`step-status ${estado}`} style={{ background: `${getEstadoColor(estado)}20`, color: getEstadoColor(estado) }}>
                      {getEstadoTexto(estado)}
                    </div>
                  </div>
                  
                  {tieneDetalle && (
                    <div className={`timeline-details ${isExpanded ? 'expanded' : ''}`}>
                      {area.paso && (
                        <>
                          <div className="detail-row">
                            <span className="detail-icon">🕐</span>
                            <span className="detail-text">{formatearFecha(area.fecha)}</span>
                          </div>
                          {area.operador && (
                            <div className="detail-row">
                              <span className="detail-icon">👤</span>
                              <span className="detail-text">{area.operador}</span>
                            </div>
                          )}
                          {area.tiempoEnArea && (
                            <div className="detail-row">
                              <span className="detail-icon">⏱️</span>
                              <span className="detail-text">Estuvo {formatearTiempoExacto(area.tiempoEnArea)}</span>
                            </div>
                          )}
                          {area.paso.observaciones && (
                            <div className="detail-observacion">
                              💬 {area.paso.observaciones}
                            </div>
                          )}
                        </>
                      )}
                      {estado === 'active' && tiempoEnAreaActual && (
                        <div className="tiempo-actual">
                          <div className="tiempo-actual-label">Tiempo en área</div>
                          <div className="tiempo-actual-valor">{tiempoEnAreaActual}</div>
                          <div className="tiempo-actual-bar">
                            <div className="tiempo-actual-progress" style={{ width: `${Math.min(100, (parseInt(tiempoEnAreaActual) / 120) * 100)}%` }}></div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                  
                  {tieneDetalle && (
                    <button 
                      className="expand-btn"
                      onClick={() => toggleStepExpand(area.id || area.nombre)}
                    >
                      {isExpanded ? '▲' : '▼'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Historial de movimientos */}
      <div className="historial-container">
        <div className="historial-header">
          <div className="historial-title">
            <span>📜</span>
            <h4>Historial de movimientos</h4>
          </div>
          <div className="historial-stats">
            <div className="historial-stat">
              <span className="stat-value">{estadisticas.totalMovimientos}</span>
              <span className="stat-label">movimientos</span>
            </div>
            <div className="historial-stat">
              <span className="stat-value">{estadisticas.areasCompletadas}</span>
              <span className="stat-label">áreas</span>
            </div>
          </div>
        </div>
        
        <div className="historial-lista">
          {cargandoMovimientos ? (
            <div className="historial-loading">
              <div className="loading-spinner"></div>
              <p>Cargando movimientos...</p>
            </div>
          ) : historialOrdenado.length === 0 ? (
            <div className="historial-empty">
              <span>🚀</span>
              <span>✨</span>
              <span>⚡</span>
              <p>No hay movimientos registrados</p>
              <small>Escanea el lote para iniciar su trazabilidad</small>
            </div>
          ) : (
            historialOrdenado.map((movimiento, idx) => {
              const areaInfo = areasFiltradas?.find(a => a.nombre === movimiento.area);
              const esUltimo = idx === historialOrdenado.length - 1;
              const esReingreso = movimiento.reingreso === true;
              const esActual = idx === historialOrdenado.length - 1;
              
              return (
                <div 
                  key={`${movimiento.area}_${movimiento.timestamp || idx}`} 
                  className={`historial-item ${esActual ? 'actual' : ''} ${esReingreso ? 'reingreso' : ''}`}
                >
                  <div className="historial-timeline">
                    <div className="historial-dot" style={{ background: areaInfo?.color || '#6366f1' }}></div>
                    {!esUltimo && <div className="historial-line"></div>}
                  </div>
                  <div className="historial-icon" style={{ background: `${areaInfo?.color || '#6366f1'}20`, color: areaInfo?.color || '#6366f1' }}>
                    {esReingreso ? '↺' : '→'}
                  </div>
                  <div className="historial-content">
                    <div className="historial-content-header">
                      <div className="historial-area">
                        <span className="area-icon">{areaInfo?.icono || '📍'}</span>
                        <span className="area-name" style={{ color: areaInfo?.color || '#6366f1' }}>
                          {movimiento.area}
                        </span>
                        {esReingreso && (
                          <span className="reingreso-tag">↺ Reingreso</span>
                        )}
                        {esActual && (
                          <span className="actual-tag">● ACTUAL</span>
                        )}
                      </div>
                      <div className="historial-fecha">
                        <span>🕐</span>
                        <span>{formatearFecha(movimiento.fecha)}</span>
                      </div>
                    </div>
                    <div className="historial-footer">
                      <div className="historial-operador">
                        <span>👤</span>
                        <span>{movimiento.operador || 'Sistema'}</span>
                      </div>
                      {movimiento.tiempoEnArea && (
                        <div className="historial-tiempo">
                          <span>⏱️</span>
                          <span>Estuvo {formatearTiempoExacto(movimiento.tiempoEnArea)}</span>
                        </div>
                      )}
                    </div>
                    {movimiento.origen && movimiento.origen !== movimiento.area && (
                      <div className="historial-movimiento">
                        <span className="origen">{movimiento.origen}</span>
                        <span className="arrow">→</span>
                        <span className="destino" style={{ color: areaInfo?.color }}>{movimiento.area}</span>
                      </div>
                    )}
                    {movimiento.observaciones && (
                      <div className="historial-observaciones">
                        💬 {movimiento.observaciones}
                      </div>
                    )}
                  </div>
                  {esActual && <div className="historial-glow" style={{ background: areaInfo?.color || '#6366f1' }}></div>}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Tarjetas de estadísticas */}
      <div className="stats-grid">
        <div className="stat-card" style={{ '--card-color': '#10b981' }}>
          <div className="stat-icon">✓</div>
          <div className="stat-info">
            <span className="stat-value">{estadisticas.areasCompletadas}</span>
            <span className="stat-label">Áreas completadas</span>
          </div>
          <div className="stat-progress">
            <div className="stat-progress-fill" style={{ width: `${(estadisticas.areasCompletadas / (areasFiltradas?.length || 1)) * 100}%` }}></div>
          </div>
        </div>
        <div className="stat-card" style={{ '--card-color': '#6366f1' }}>
          <div className="stat-icon">🔄</div>
          <div className="stat-info">
            <span className="stat-value">{estadisticas.totalMovimientos}</span>
            <span className="stat-label">Movimientos totales</span>
          </div>
        </div>
        <div className="stat-card" style={{ '--card-color': '#f59e0b' }}>
          <div className="stat-icon">↺</div>
          <div className="stat-info">
            <span className="stat-value">{estadisticas.reingresos}</span>
            <span className="stat-label">Reingresos</span>
          </div>
        </div>
        <div className="stat-card" style={{ '--card-color': '#3b82f6' }}>
          <div className="stat-icon">⏱️</div>
          <div className="stat-info">
            <span className="stat-value">{estadisticas.tiempoTotal}</span>
            <span className="stat-label">Minutos totales</span>
          </div>
          <div className="stat-eta">
            ~{Math.floor(estadisticas.tiempoTotal / Math.max(1, estadisticas.totalMovimientos))} min/mov
          </div>
        </div>
      </div>
    </div>
  );
};

export default TrackingLote;