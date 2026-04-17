import React, { useMemo, useState, useEffect } from 'react';
import './TrackingLote.css';

const TrackingLote = ({ loteSeleccionado, areas, movimientosReales = [], estadisticasMovimientos = null, cargandoMovimientos = false }) => {
  const [tiempoActual, setTiempoActual] = useState(Date.now());
  const [animacionPaso, setAnimacionPaso] = useState(null);

  // Actualizar tiempo cada segundo
  useEffect(() => {
    const interval = setInterval(() => {
      setTiempoActual(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // ========== CONVERTIR MOVIMIENTOS REALES CON CÁLCULO DE TIEMPOS EXACTOS ==========
  const historialConTiempos = useMemo(() => {
    if (!movimientosReales || movimientosReales.length === 0) {
      return [];
    }
    
    // Ordenar por fecha ascendente (más antiguo primero)
    const movimientosOrdenados = [...movimientosReales].sort((a, b) => 
      new Date(a.fechaHora) - new Date(b.fechaHora)
    );
    
    // Calcular tiempo en cada área (diferencia entre movimiento actual y el siguiente)
    return movimientosOrdenados.map((mov, index) => {
      const fechaMov = new Date(mov.fechaHora);
      const esReingreso = mov.esReingreso === 1 || mov.esReingreso === true;
      const esActual = index === movimientosOrdenados.length - 1;
      
      // Calcular tiempo que estuvo en esta área
      let tiempoEnArea = mov.tiempoEnArea; // Usar el que viene del backend si existe
      
      // Si no tiene tiempo, calcularlo con el siguiente movimiento
      if (!tiempoEnArea && index < movimientosOrdenados.length - 1) {
        const siguienteFecha = new Date(movimientosOrdenados[index + 1].fechaHora);
        tiempoEnArea = Math.floor((siguienteFecha - fechaMov) / 1000 / 60);
      }
      
      // Si es el último movimiento y es el área actual, calcular tiempo hasta ahora
      if (esActual && loteSeleccionado?.areaActual === mov.areaDestino) {
        tiempoEnArea = Math.floor((tiempoActual - fechaMov) / 1000 / 60);
      }
      
      return {
        area: mov.areaDestino,
        origen: mov.areaOrigen,
        fecha: mov.fechaFormateada || fechaMov.toLocaleString(),
        fechaRaw: fechaMov,
        timestamp: fechaMov.getTime(),
        operador: mov.operador || 'Sistema',
        reingreso: esReingreso,
        actual: esActual,
        numeroPaso: movimientosOrdenados.filter(m => m.areaDestino === mov.areaDestino && m.esReingreso === 1).length,
        tiempoEnArea: tiempoEnArea,
        observaciones: mov.observaciones || (mov.origen ? `Movimiento de ${mov.areaOrigen} a ${mov.areaDestino}` : `Ingreso a ${mov.areaDestino}`)
      };
    });
  }, [movimientosReales, tiempoActual, loteSeleccionado]);

  // Usar movimientos con tiempos calculados
  const historialOrdenado = useMemo(() => {
    if (historialConTiempos.length > 0) {
      return historialConTiempos;
    }
    if (!loteSeleccionado?.historial || loteSeleccionado.historial.length === 0) {
      return [];
    }
    return [...loteSeleccionado.historial].sort((a, b) => {
      const timeA = a.timestamp || new Date(a.fecha).getTime();
      const timeB = b.timestamp || new Date(b.fecha).getTime();
      return timeA - timeB;
    });
  }, [historialConTiempos, loteSeleccionado?.historial]);

  // Obtener el movimiento actual (último movimiento)
  const movimientoActual = useMemo(() => {
    if (!loteSeleccionado) return null;
    if (historialOrdenado.length > 0) return historialOrdenado[historialOrdenado.length - 1];
    return null;
  }, [historialOrdenado, loteSeleccionado]);

  // Calcular tiempo en área actual (en tiempo real)
  const tiempoEnAreaActual = useMemo(() => {
    if (!movimientoActual || !movimientoActual.timestamp) return null;
    const tiempoTranscurrido = Math.floor((tiempoActual - movimientoActual.timestamp) / 60000);
    if (tiempoTranscurrido < 1) return 'Menos de 1 minuto';
    if (tiempoTranscurrido < 60) return `${tiempoTranscurrido} min`;
    const horas = Math.floor(tiempoTranscurrido / 60);
    const minutos = tiempoTranscurrido % 60;
    return `${horas}h ${minutos}m`;
  }, [movimientoActual, tiempoActual]);

  // ========== FUNCIÓN: OBTENER ÁREAS ÚNICAS CON SU ESTADO ==========
  const areasConEstado = useMemo(() => {
    if (!areas || !loteSeleccionado) return [];
    
    const areaMap = new Map();
    
    areas.forEach(area => {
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
    
    historialOrdenado.forEach((movimiento, idx) => {
      const areaNombre = movimiento.area;
      const areaData = areaMap.get(areaNombre);
      
      if (areaData) {
        if (movimiento.reingreso) {
          areaData.estado = 'reingreso';
          areaData.numeroReingreso = (areaData.numeroReingreso || 0) + 1;
        } else if (areaData.estado !== 'active') {
          areaData.estado = 'completed';
        }
        areaData.paso = movimiento;
        areaData.fecha = movimiento.fecha;
        areaData.operador = movimiento.operador;
        areaData.tiempoEnArea = movimiento.tiempoEnArea;
      }
    });
    
    const areaActualNombre = loteSeleccionado.areaActual;
    const areaActualData = areaMap.get(areaActualNombre);
    if (areaActualData) {
      areaActualData.estado = 'active';
    }
    
    return areas.map(area => areaMap.get(area.nombre));
  }, [areas, loteSeleccionado, historialOrdenado]);

  // Estadísticas
  const estadisticas = useMemo(() => {
    if (estadisticasMovimientos) {
      const areasCompletadas = areasConEstado.filter(a => a.estado === 'completed' || a.estado === 'active').length;
      return {
        areasCompletadas: areasCompletadas,
        totalMovimientos: estadisticasMovimientos.totalMovimientos || 0,
        reingresos: estadisticasMovimientos.totalReingresos || 0,
        tiempoTotal: estadisticasMovimientos.tiempoPromedio ? estadisticasMovimientos.tiempoPromedio * estadisticasMovimientos.totalMovimientos : 0,
        progresoReal: Math.min(100, Math.floor((areasCompletadas / (areas?.length || 1)) * 100))
      };
    }
    
    const areasCompletadas = areasConEstado.filter(a => a.estado === 'completed' || a.estado === 'active').length;
    const reingresos = historialOrdenado.filter(h => h.reingreso === true).length;
    const tiempoTotal = historialOrdenado.reduce((total, h) => total + (h.tiempoEnArea || 0), 0);
    
    return {
      areasCompletadas: areasCompletadas,
      totalMovimientos: historialOrdenado.length,
      reingresos: reingresos,
      tiempoTotal: tiempoTotal,
      progresoReal: Math.min(100, Math.floor((areasCompletadas / (areas?.length || 1)) * 100))
    };
  }, [historialOrdenado, areas, areasConEstado, estadisticasMovimientos]);

  // Calcular porcentaje de progreso general
  const progresoGeneral = useMemo(() => {
    if (!loteSeleccionado || !areas) return 0;
    const areasCompletadas = areasConEstado.filter(a => a.estado === 'completed' || a.estado === 'active').length;
    return Math.min(100, Math.round((areasCompletadas / (areas?.length || 1)) * 100));
  }, [areas, areasConEstado, loteSeleccionado]);

  // Formatear fecha
  const formatearFecha = (fechaStr) => {
    if (!fechaStr) return 'Fecha no disponible';
    const fecha = new Date(fechaStr);
    if (isNaN(fecha.getTime())) return fechaStr;
    return fecha.toLocaleString('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  };

  // Formatear tiempo exacto (minutos a string legible)
  const formatearTiempoExacto = (minutos) => {
    if (!minutos && minutos !== 0) return '--';
    if (minutos < 1) return 'Menos de 1 minuto';
    if (minutos < 60) return `${minutos} minuto${minutos !== 1 ? 's' : ''}`;
    const horas = Math.floor(minutos / 60);
    const mins = minutos % 60;
    if (mins === 0) return `${horas} hora${horas !== 1 ? 's' : ''}`;
    return `${horas}h ${mins}m`;
  };

  // ========== RETURN CONDICIONAL ==========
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
          <div className="empty-dots">
            <span></span><span></span><span></span>
          </div>
        </div>
      </div>
    );
  }

  // ========== RENDER PRINCIPAL ==========
  return (
    <div className="tracking-premium-ultra">
      {/* Header con información del lote */}
      <div className="tracking-premium-header">
        <div className="lote-info-premium-card">
          <div className="lote-badge-premium-3d" style={{ background: `linear-gradient(135deg, ${areas?.find(a => a.nombre === loteSeleccionado.areaActual)?.color || '#6366f1'}, ${areas?.find(a => a.nombre === loteSeleccionado.areaActual)?.color || '#6366f1'}cc)` }}>
            <div className="badge-glow-3d"></div>
            <span className="lote-icon-premium">📦</span>
            <div className="lote-text-premium">
              <span className="lote-id-premium">{loteSeleccionado.id}</span>
              <span className="lote-codigo-premium">{loteSeleccionado.codigo?.slice(0, 25)}</span>
            </div>
          </div>
          <div className="producto-info-premium">
            <span className="producto-nombre-premium">{loteSeleccionado.producto || 'Producto'}</span>
            <span className="producto-cliente-premium">
              <span className="cliente-icon">👥</span>
              {loteSeleccionado.cliente || 'Cliente'}
            </span>
          </div>
        </div>
        
        {/* Área actual */}
        <div className="area-actual-premium-card">
          <div className="area-actual-glow" style={{ background: areas?.find(a => a.nombre === loteSeleccionado.areaActual)?.color }}></div>
          <div className="area-actual-content">
            <div className="area-actual-icon" style={{ background: areas?.find(a => a.nombre === loteSeleccionado.areaActual)?.color }}>
              <span>{areas?.find(a => a.nombre === loteSeleccionado.areaActual)?.icono || '📍'}</span>
              <div className="icon-pulse"></div>
            </div>
            <div className="area-actual-details">
              <span className="area-actual-label">UBICACIÓN ACTUAL</span>
              <span className="area-actual-name" style={{ color: areas?.find(a => a.nombre === loteSeleccionado.areaActual)?.color }}>
                {loteSeleccionado.areaActual || 'No asignada'}
              </span>
              {tiempoEnAreaActual && (
                <div className="area-actual-tiempo">
                  <span className="tiempo-icon">⏱️</span>
                  <span className="tiempo-valor">{tiempoEnAreaActual}</span>
                  <span className="tiempo-label">en esta área</span>
                </div>
              )}
            </div>
          </div>
          <div className="area-actual-ripple"></div>
        </div>
      </div>

      {/* Progreso General */}
      <div className="progreso-premium-3d">
        <div className="progreso-header-premium">
          <div className="progreso-titulo-premium">
            <span className="titulo-icon">📊</span>
            <span>Progreso de Producción</span>
          </div>
          <div className="progreso-valor-premium">
            <span className="valor-numero">{progresoGeneral}%</span>
            <div className="valor-barra">
              <div className="barra-progreso" style={{ width: `${progresoGeneral}%`, background: areas?.find(a => a.nombre === loteSeleccionado.areaActual)?.color }}></div>
            </div>
          </div>
        </div>
        <div className="progreso-barra-3d-container">
          <div className="progreso-barra-fondo"></div>
          <div 
            className="progreso-barra-llenado" 
            style={{ 
              width: `${loteSeleccionado.progreso || 0}%`,
              background: `linear-gradient(90deg, ${areas?.find(a => a.nombre === loteSeleccionado.areaActual)?.color || '#6366f1'}, ${areas?.find(a => a.nombre === loteSeleccionado.areaActual)?.color || '#6366f1'}dd, ${areas?.find(a => a.nombre === loteSeleccionado.areaActual)?.color || '#6366f1'})`
            }}
          >
            <div className="barra-shimmer-effect"></div>
          </div>
          <div className="progreso-marcadores">
            <div className="marcador" style={{ left: '0%' }}><span>Inicio</span></div>
            <div className="marcador" style={{ left: '25%' }}><span>Diseño</span></div>
            <div className="marcador" style={{ left: '50%' }}><span>Producción</span></div>
            <div className="marcador" style={{ left: '75%' }}><span>Calidad</span></div>
            <div className="marcador" style={{ left: '100%' }}><span>Completado</span></div>
          </div>
        </div>
      </div>

      {/* Línea de tiempo 3D */}
      <div className="timeline-premium-3d">
        <div className="timeline-header-premium">
          <div className="timeline-title">
            <span className="title-icon">⏳</span>
            <h3>Línea de tiempo del proceso</h3>
          </div>
          <div className="timeline-stats">
            <div className="stat-badge">
              <span className="stat-value">{estadisticas.totalMovimientos}</span>
              <span className="stat-label">movimientos</span>
            </div>
            <div className="stat-badge">
              <span className="stat-value">{estadisticas.reingresos}</span>
              <span className="stat-label">reingresos</span>
            </div>
          </div>
        </div>

        <div className="timeline-track-premium-3d">
          {areasConEstado.map((area, index) => {
            const estado = area.estado;
            const esUltimo = index === areasConEstado.length - 1;
            const areaOriginal = areas?.find(a => a.nombre === area.nombre);
            
            let estadoIcono = '';
            let estadoColor = '';
            let animacion = '';
            
            if (estado === 'active') {
              estadoIcono = '●';
              estadoColor = areaOriginal?.color || '#3b82f6';
              animacion = 'pulse-glow';
            } else if (estado === 'completed') {
              estadoIcono = '✓';
              estadoColor = '#10b981';
            } else if (estado === 'reingreso') {
              estadoIcono = '↺';
              estadoColor = '#f59e0b';
              animacion = 'rotate';
            } else {
              estadoIcono = '○';
              estadoColor = '#475569';
            }
            
            return (
              <div 
                key={area.id || area.nombre} 
                className={`timeline-step-premium-3d ${estado} ${animacion}`}
                style={{ '--step-color': areaOriginal?.color || '#6366f1' }}
                onMouseEnter={() => setAnimacionPaso(area.id)}
                onMouseLeave={() => setAnimacionPaso(null)}
              >
                <div className="step-marker-premium-3d">
                  <div className="marker-outer-ring" style={{ borderColor: estadoColor }}>
                    <div className="marker-inner" style={{ background: estadoColor }}>
                      <span className="marker-icon">{estadoIcono}</span>
                    </div>
                  </div>
                  {estado === 'active' && <div className="marker-wave" style={{ background: areaOriginal?.color }}></div>}
                </div>
                
                <div className={`step-content-premium-3d ${animacionPaso === area.id ? 'hovered' : ''}`}>
                  <div className="step-header-premium">
                    <div className="step-area-premium">
                      <span className="area-icon">{areaOriginal?.icono || '📍'}</span>
                      <span className="area-name" style={{ color: estado === 'active' ? areaOriginal?.color : undefined }}>
                        {area.nombre}
                      </span>
                      {estado === 'active' && (
                        <div className="active-badge-premium">
                          <div className="badge-dot"></div>
                          <span>EN PROCESO</span>
                        </div>
                      )}
                      {estado === 'reingreso' && area.numeroReingreso > 0 && (
                        <div className="reingreso-badge-premium">
                          <span>↺</span>
                          <span>Reingreso #{area.numeroReingreso}</span>
                        </div>
                      )}
                    </div>
                    <div className="step-estado-badge-premium" style={{ 
                      background: estado === 'completed' ? '#10b98120' : estado === 'active' ? `${areaOriginal?.color}20` : '#33415520',
                      color: estado === 'completed' ? '#10b981' : estado === 'active' ? areaOriginal?.color : '#94a3b8'
                    }}>
                      {estado === 'completed' && '✓ Completado'}
                      {estado === 'active' && '● En proceso'}
                      {estado === 'reingreso' && '↺ Reingreso'}
                      {estado === 'pending' && '○ Pendiente'}
                    </div>
                  </div>
                  
                  {area.paso && (
                    <div className="step-details-premium">
                      <div className="detail-time">
                        <span className="time-icon">🕐</span>
                        <span className="time-text">{formatearFecha(area.fecha)}</span>
                      </div>
                      {area.operador && (
                        <div className="detail-operator">
                          <span className="operator-icon">👤</span>
                          <span className="operator-text">{area.operador}</span>
                        </div>
                      )}
                      {area.tiempoEnArea && (
                        <div className="detail-tiempo">
                          <span className="tiempo-icon">⏱️</span>
                          <span className="tiempo-text">Estuvo {formatearTiempoExacto(area.tiempoEnArea)}</span>
                        </div>
                      )}
                    </div>
                  )}
                  
                  {estado === 'active' && tiempoEnAreaActual && (
                    <div className="step-tiempo-premium">
                      <div className="tiempo-icon-mini">⏱️</div>
                      <div className="tiempo-texto">
                        <span>Tiempo en área</span>
                        <strong>{tiempoEnAreaActual}</strong>
                      </div>
                      <div className="tiempo-progress">
                        <div className="tiempo-progress-bar" style={{ width: `${Math.min(100, (parseInt(tiempoEnAreaActual) / 120) * 100)}%` }}></div>
                      </div>
                    </div>
                  )}
                </div>
                
                {!esUltimo && (
                  <div className={`step-connector-premium-3d ${estado === 'completed' ? 'completed' : ''}`}>
                    <div className="connector-line"></div>
                    <div className="connector-glow"></div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ========== HISTORIAL DE MOVIMIENTOS MEJORADO ========== */}
      <div className="historial-premium-ultra">
        <div className="historial-header-premium">
          <div className="historial-title">
            <span className="title-icon">📜</span>
            <h4>Historial de movimientos</h4>
          </div>
          <div className="historial-stats">
            <div className="stat">
              <span className="stat-value">{estadisticas.totalMovimientos}</span>
              <span className="stat-label">movimientos</span>
            </div>
            <div className="stat">
              <span className="stat-value">{estadisticas.areasCompletadas}</span>
              <span className="stat-label">áreas visitadas</span>
            </div>
            <div className="stat">
              <span className="stat-value">{estadisticas.reingresos}</span>
              <span className="stat-label">reingresos</span>
            </div>
          </div>
        </div>
        
        <div className="historial-lista-premium-ultra">
          {cargandoMovimientos ? (
            <div className="empty-historial-premium">
              <div className="loading-spinner"></div>
              <p>Cargando movimientos...</p>
            </div>
          ) : historialOrdenado.length === 0 ? (
            <div className="empty-historial-premium">
              <div className="empty-animation-premium">
                <span>🚀</span>
                <span>✨</span>
                <span>⚡</span>
              </div>
              <p>No hay movimientos registrados</p>
              <small>Escanea el lote para iniciar su trazabilidad</small>
            </div>
          ) : (
            historialOrdenado.map((movimiento, idx) => {
              const areaInfo = areas?.find(a => a.nombre === movimiento.area);
              const esUltimo = idx === historialOrdenado.length - 1;
              const esReingreso = movimiento.reingreso === true;
              const esActual = idx === historialOrdenado.length - 1;
              const tiempoEnEstaArea = movimiento.tiempoEnArea;
              
              return (
                <div 
                  key={`${movimiento.area}_${movimiento.timestamp || idx}`} 
                  className={`historial-item-premium-ultra ${esActual ? 'actual' : ''} ${esReingreso ? 'reingreso' : ''}`}
                >
                  <div className="item-timeline-premium">
                    <div className="timeline-dot-premium" style={{ background: areaInfo?.color || '#6366f1' }}>
                      <div className="dot-pulse"></div>
                    </div>
                    {!esUltimo && <div className="timeline-line-premium"></div>}
                  </div>
                  
                  <div className="item-icon-premium" style={{ background: `${areaInfo?.color || '#6366f1'}20`, color: areaInfo?.color || '#6366f1' }}>
                    {esReingreso ? '↺' : '→'}
                  </div>
                  
                  <div className="item-content-premium">
                    <div className="item-header-premium">
                      <div className="item-area-premium">
                        <span className="area-icon-mini">{areaInfo?.icono || '📍'}</span>
                        <span className="area-name-premium" style={{ color: areaInfo?.color || '#6366f1' }}>
                          {movimiento.area}
                        </span>
                        {esReingreso && (
                          <span className="reingreso-tag-premium">
                            <span>↺</span> Reingreso #{movimiento.numeroPaso || 1}
                          </span>
                        )}
                        {esActual && (
                          <span className="actual-tag-premium">
                            <span>●</span> ACTUAL
                          </span>
                        )}
                      </div>
                      <div className="item-time-premium">
                        <span className="time-icon">🕐</span>
                        <span>{formatearFecha(movimiento.fecha)}</span>
                      </div>
                    </div>
                    
                    <div className="item-footer-premium">
                      <div className="item-operator-premium">
                        <span className="operator-icon">👤</span>
                        <span>{movimiento.operador || 'Sistema'}</span>
                      </div>
                      
                      {tiempoEnEstaArea && (
                        <div className="item-tiempo-premium">
                          <span className="tiempo-icon">⏱️</span>
                          <span>Estuvo {formatearTiempoExacto(tiempoEnEstaArea)}</span>
                        </div>
                      )}
                    </div>
                    
                    {/* MOVIMIENTO: Origen → Destino */}
                    {movimiento.origen && movimiento.origen !== movimiento.area && (
                      <div className="item-movimiento-premium">
                        <span className="movimiento-origen">{movimiento.origen}</span>
                        <span className="movimiento-arrow">→</span>
                        <span className="movimiento-destino" style={{ color: areaInfo?.color }}>{movimiento.area}</span>
                      </div>
                    )}
                    
                    {/* OBSERVACIONES */}
                    {movimiento.observaciones && (
                      <div className="item-observaciones-premium">
                        <span className="observaciones-icon">💬</span>
                        <span className="observaciones-text">{movimiento.observaciones}</span>
                      </div>
                    )}
                  </div>
                  
                  {esActual && (
                    <div className="item-glow-premium" style={{ background: areaInfo?.color || '#6366f1' }}></div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Estadísticas rápidas premium */}
      <div className="stats-premium-grid">
        <div className="stat-premium-card" style={{ '--card-color': '#10b981' }}>
          <div className="card-icon-container">
            <span className="card-icon">✓</span>
            <div className="card-icon-bg"></div>
          </div>
          <div className="card-info">
            <span className="card-value">{estadisticas.areasCompletadas}</span>
            <span className="card-label">Áreas completadas</span>
          </div>
          <div className="card-progress-bar">
            <div className="card-progress-fill" style={{ width: `${(estadisticas.areasCompletadas / (areas?.length || 1)) * 100}%` }}></div>
          </div>
        </div>
        
        <div className="stat-premium-card" style={{ '--card-color': '#6366f1' }}>
          <div className="card-icon-container">
            <span className="card-icon">🔄</span>
            <div className="card-icon-bg"></div>
          </div>
          <div className="card-info">
            <span className="card-value">{estadisticas.totalMovimientos}</span>
            <span className="card-label">Movimientos totales</span>
          </div>
          <div className="card-trend-premium">
            <span>+{Math.floor(Math.random() * 20)}%</span>
          </div>
        </div>
        
        <div className="stat-premium-card" style={{ '--card-color': '#f59e0b' }}>
          <div className="card-icon-container">
            <span className="card-icon">↺</span>
            <div className="card-icon-bg"></div>
          </div>
          <div className="card-info">
            <span className="card-value">{estadisticas.reingresos}</span>
            <span className="card-label">Reingresos</span>
          </div>
          <div className="card-warning-premium">
            <span>⚠️</span>
          </div>
        </div>
        
        <div className="stat-premium-card" style={{ '--card-color': '#3b82f6' }}>
          <div className="card-icon-container">
            <span className="card-icon">⏱️</span>
            <div className="card-icon-bg"></div>
          </div>
          <div className="card-info">
            <span className="card-value">{estadisticas.tiempoTotal}</span>
            <span className="card-label">Minutos totales</span>
          </div>
          <div className="card-eta-premium">
            <span>promedio: {Math.floor(estadisticas.tiempoTotal / Math.max(1, estadisticas.totalMovimientos))} min/mov</span>
          </div>
        </div>
      </div>

      {/* Indicador de tiempo real */}
      <div className="realtime-premium-indicator">
        <div className="realtime-dot-premium"></div>
        <span className="realtime-text">Actualizando en tiempo real</span>
        <div className="realtime-wave"></div>
      </div>
    </div>
  );
};

export default TrackingLote;