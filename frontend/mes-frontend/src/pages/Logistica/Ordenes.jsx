import React, { useState, useEffect, useRef, useCallback } from 'react';
import './Ordenes.css';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

const API_URL = 'http://localhost:5001/api';
const WS_URL = 'ws://localhost:5002';

const Ordenes = () => {
  const [vista, setVista] = useState('tablero');
  const [filtroEstado, setFiltroEstado] = useState('todas');
  const [busqueda, setBusqueda] = useState('');
  const [paginaActual, setPaginaActual] = useState(1);
  const [ordenSeleccionada, setOrdenSeleccionada] = useState(null);
  const [mostrarPanelDetalle, setMostrarPanelDetalle] = useState(false);
  const [modoCompacto, setModoCompacto] = useState(false);
  const [ordenamiento, setOrdenamiento] = useState({ campo: 'fechaInicio', direccion: 'desc' });
  const [filtrosAvanzados, setFiltrosAvanzados] = useState({
    area: 'todas',
    turno: 'todos',
    prioridad: 'todas'
  });
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [favoritos, setFavoritos] = useState([]);
  const [tiempoReal, setTiempoReal] = useState(new Date());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [conectado, setConectado] = useState(false);
  const [ultimoMovimiento, setUltimoMovimiento] = useState(null);
  const [ordenes, setOrdenes] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    completadas: 0,
    pendientes: 0,
    enProceso: 0,
    criticas: 0,
    retrasadas: 0
  });
  
  const wsRef = useRef(null);
  const inputRef = useRef(null);
  const mainContentRef = useRef(null);
  const [showScrollTop, setShowScrollTop] = useState(false);

  // ========== FUNCIONES DE FORMATEO DE FECHAS MEJORADAS ==========
  
  const formatTiempo = (minutos) => {
    if (!minutos || minutos < 0) return '0 min';
    if (minutos < 60) return `${minutos} min`;
    const horas = Math.floor(minutos / 60);
    const mins = minutos % 60;
    if (mins === 0) return `${horas} hora${horas !== 1 ? 's' : ''}`;
    return `${horas}h ${mins}min`;
  };

  const formatFechaCompleta = (fechaStr) => {
    if (!fechaStr) return 'No disponible';
    const fecha = new Date(fechaStr);
    if (isNaN(fecha.getTime())) return fechaStr;
    
    return fecha.toLocaleString('es-ES', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    }).replace(/^\w/, c => c.toUpperCase());
  };

  const formatFechaCorta = (fechaStr) => {
    if (!fechaStr) return '--/--/----';
    const fecha = new Date(fechaStr);
    if (isNaN(fecha.getTime())) return fechaStr;
    
    return fecha.toLocaleDateString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  };

  const formatHora = (fechaStr) => {
    if (!fechaStr) return '--:--';
    const fecha = new Date(fechaStr);
    if (isNaN(fecha.getTime())) return fechaStr;
    
    return fecha.toLocaleTimeString('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  const formatFechaHora = (fechaStr) => {
    if (!fechaStr) return 'No disponible';
    const fecha = new Date(fechaStr);
    if (isNaN(fecha.getTime())) return fechaStr;
    
    return fecha.toLocaleString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatFechaRelativa = (fechaStr) => {
    if (!fechaStr) return 'No disponible';
    const fecha = new Date(fechaStr);
    if (isNaN(fecha.getTime())) return fechaStr;
    
    const ahora = new Date();
    const diffMs = ahora - fecha;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    
    if (diffMins < 1) return 'Hace unos segundos';
    if (diffMins < 60) return `Hace ${diffMins} minuto${diffMins !== 1 ? 's' : ''}`;
    if (diffHours < 24) return `Hace ${diffHours} hora${diffHours !== 1 ? 's' : ''}`;
    if (diffDays === 1) return 'Ayer';
    if (diffDays < 7) return `Hace ${diffDays} días`;
    return formatFechaCorta(fechaStr);
  };

  const getDiferenciaTiempo = (fechaInicio, fechaFin = null) => {
    const inicio = new Date(fechaInicio);
    const fin = fechaFin ? new Date(fechaFin) : new Date();
    if (isNaN(inicio.getTime())) return '--';
    
    const diffMs = fin - inicio;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    
    if (diffDays > 0) return `${diffDays}d ${diffHours % 24}h`;
    if (diffHours > 0) return `${diffHours}h ${diffMins % 60}m`;
    return `${diffMins}m`;
  };

  const cargarOrdenes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_URL}/lotes`);
      
      if (!response.ok) throw new Error('Error al cargar órdenes');
      
      const data = await response.json();
      
      const ordenesTransformadas = data.map(lote => ({
        id: lote.codigo || `ORD-${lote.id}`,
        idNum: lote.id,
        codigo: lote.codigo,
        producto: lote.producto || 'Producto',
        cliente: lote.cliente || 'Cliente',
        cantidad: lote.cantidad || 0,
        area: lote.areaActual || 'Producción',
        turno: lote.turno || 'Mañana',
        estado: lote.estado || 'pendiente',
        prioridad: lote.prioridad || 'media',
        progreso: lote.progreso || 0,
        responsable: lote.responsable || lote.disenadorNombre || 'Sistema',
        tipoResponsable: lote.disenadorNombre ? '🎨 Diseñador' : '📋 Sistema',
        minutosEnArea: lote.tiempoActual || 0,
        fechaInicioRaw: lote.fechaInicio,
        fechaInicio: formatFechaHora(lote.fechaInicio),
        fechaInicioCompleta: formatFechaCompleta(lote.fechaInicio),
        fechaInicioRelativa: formatFechaRelativa(lote.fechaInicio),
        horaEntrada: formatHora(lote.fechaAsignacion),
        fechaHoraEntrada: formatFechaHora(lote.fechaAsignacion),
        fechaAsignacionRaw: lote.fechaAsignacion,
        fechaFinRaw: lote.fechaFin,
        fechaFin: lote.fechaFin ? formatFechaHora(lote.fechaFin) : null,
        disenador: lote.disenadorNombre || null,
        operador: null,
        fechaEntrega: lote.fechaEntrega ? formatFechaCorta(lote.fechaEntrega) : 'No definida',
        notas: lote.notas || ''
      }));
      
      setOrdenes(ordenesTransformadas);
      
      const completadas = ordenesTransformadas.filter(o => o.estado === 'completado').length;
      const pendientes = ordenesTransformadas.filter(o => o.estado === 'pendiente').length;
      const enProceso = ordenesTransformadas.filter(o => o.estado === 'en_proceso').length;
      const criticas = ordenesTransformadas.filter(o => o.prioridad === 'alta' && o.estado !== 'completado').length;
      const retrasadas = ordenesTransformadas.filter(o => {
        if (o.estado === 'completado') return false;
        return o.minutosEnArea > 120;
      }).length;
      
      setStats({
        total: ordenesTransformadas.length,
        completadas,
        pendientes,
        enProceso,
        criticas,
        retrasadas
      });
      
    } catch (err) {
      console.error('Error:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargarOrdenes();
    const interval = setInterval(cargarOrdenes, 30000);
    return () => clearInterval(interval);
  }, [cargarOrdenes]);

  useEffect(() => {
    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;
    
    ws.onopen = () => setConectado(true);
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'NUEVO_LOTE' || data.type === 'MOVIMIENTO_LOTE' || data.type === 'LOTE_FINALIZADO') {
          cargarOrdenes();
          setUltimoMovimiento({
            mensaje: data.type === 'NUEVO_LOTE' ? '📦 Nueva orden creada' : 
                     data.type === 'MOVIMIENTO_LOTE' ? `📍 Orden movida a ${data.data.hacia || data.data.area}` : '✅ Orden finalizada',
            timestamp: new Date()
          });
          setTimeout(() => setUltimoMovimiento(null), 3000);
        }
      } catch (error) {
        console.error('Error:', error);
      }
    };
    ws.onerror = () => setConectado(false);
    ws.onclose = () => setConectado(false);
    
    return () => ws.close();
  }, [cargarOrdenes]);

  useEffect(() => {
    const interval = setInterval(() => setTiempoReal(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      if (mainContentRef.current) {
        setShowScrollTop(mainContentRef.current.scrollTop > 400);
      }
    };
    const currentRef = mainContentRef.current;
    if (currentRef) currentRef.addEventListener('scroll', handleScroll);
    return () => { if (currentRef) currentRef.removeEventListener('scroll', handleScroll); };
  }, []);

  const scrollToTop = () => {
    if (mainContentRef.current) {
      mainContentRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const exportarExcel = () => {
    const exportData = ordenesFiltradas.map(orden => ({
      'ID': orden.codigo,
      'Producto': orden.producto,
      'Cliente': orden.cliente,
      'Cantidad': orden.cantidad,
      'Área': orden.area,
      'Turno': orden.turno,
      'Prioridad': orden.prioridad === 'alta' ? 'Alta' : orden.prioridad === 'media' ? 'Media' : 'Baja',
      'Estado': orden.estado === 'completado' ? 'Completada' : orden.estado === 'en_proceso' ? 'En Proceso' : 'Pendiente',
      'Responsable': orden.responsable,
      'Tipo Responsable': orden.tipoResponsable,
      'Tiempo en Área': formatTiempo(orden.minutosEnArea),
      'Hora Entrada': orden.horaEntrada,
      'Fecha/Hora Entrada': orden.fechaHoraEntrada,
      'Fecha Inicio': orden.fechaInicio,
      'Fecha Inicio Relativa': orden.fechaInicioRelativa,
      'Fecha Entrega': orden.fechaEntrega,
      'Progreso': `${orden.progreso}%`
    }));
    
    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Ordenes');
    const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    saveAs(new Blob([excelBuffer]), `ordenes_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const ordenesFiltradas = ordenes
    .filter(orden => {
      if (busqueda && !orden.codigo?.toLowerCase().includes(busqueda.toLowerCase()) && 
          !orden.producto?.toLowerCase().includes(busqueda.toLowerCase()) &&
          !orden.cliente?.toLowerCase().includes(busqueda.toLowerCase())) {
        return false;
      }
      if (filtroEstado !== 'todas' && orden.estado !== filtroEstado) return false;
      if (filtrosAvanzados.area !== 'todas' && orden.area !== filtrosAvanzados.area) return false;
      if (filtrosAvanzados.turno !== 'todos' && orden.turno !== filtrosAvanzados.turno) return false;
      if (filtrosAvanzados.prioridad !== 'todas' && orden.prioridad !== filtrosAvanzados.prioridad) return false;
      return true;
    })
    .sort((a, b) => {
      let valorA = a[ordenamiento.campo];
      let valorB = b[ordenamiento.campo];
      if (ordenamiento.direccion === 'asc') {
        return valorA > valorB ? 1 : -1;
      } else {
        return valorA < valorB ? 1 : -1;
      }
    });

  const getEstadoColor = (estado) => {
    switch(estado) {
      case 'completado': return '#10b981';
      case 'en_proceso': return '#3b82f6';
      case 'pendiente': return '#f59e0b';
      default: return '#6b7280';
    }
  };

  const getEstadoIcono = (estado) => {
    switch(estado) {
      case 'completado': return '✅';
      case 'en_proceso': return '⚙️';
      case 'pendiente': return '⏳';
      default: return '📋';
    }
  };

  const getPrioridadColor = (prioridad) => {
    switch(prioridad) {
      case 'alta': return '#ef4444';
      case 'media': return '#f59e0b';
      case 'baja': return '#10b981';
      default: return '#6b7280';
    }
  };

  const getPrioridadIcono = (prioridad) => {
    switch(prioridad) {
      case 'alta': return '🔴';
      case 'media': return '🟡';
      case 'baja': return '🟢';
      default: return '⚪';
    }
  };

  const getEstadoTexto = (estado) => {
    switch(estado) {
      case 'completado': return 'Completada';
      case 'en_proceso': return 'En Proceso';
      case 'pendiente': return 'Pendiente';
      default: return estado;
    }
  };

  const handleOrdenClick = (orden) => {
    setOrdenSeleccionada(orden);
    setMostrarPanelDetalle(true);
  };

  const toggleFavorito = (id) => {
    if (favoritos.includes(id)) {
      setFavoritos(favoritos.filter(f => f !== id));
    } else {
      setFavoritos([...favoritos, id]);
    }
  };

  const itemsPorPagina = 8;
  const totalPaginas = Math.ceil(ordenesFiltradas.length / itemsPorPagina);
  const ordenesPaginadas = ordenesFiltradas.slice(
    (paginaActual - 1) * itemsPorPagina,
    paginaActual * itemsPorPagina
  );

  if (loading) {
    return (
      <div className="ordenes-container loading-container">
        <div className="loading-spinner"></div>
        <p>Cargando órdenes...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="ordenes-container error-container">
        <div className="error-icon">⚠️</div>
        <h3>Error al cargar datos</h3>
        <p>{error}</p>
        <button className="retry-btn" onClick={() => cargarOrdenes()}>Reintentar</button>
      </div>
    );
  }

  return (
    <div className="ordenes-container" ref={mainContentRef}>
      
      <div className={`connection-status ${conectado ? 'connected' : 'disconnected'}`}>
        <span className="status-dot"></span>
        <span>{conectado ? '🟢 Conectado al servidor' : '🟡 Modo offline'}</span>
      </div>

      {ultimoMovimiento && (
        <div className="movimiento-notificacion">
          {ultimoMovimiento.mensaje}
        </div>
      )}

      <div className="ordenes-header">
        <div className="header-left">
          <h1 className="header-titulo">
            📋 Gestión de Órdenes
            <span className="header-badge">{stats.total}</span>
          </h1>
          <div className="header-fecha">
            <span className="fecha-icon">📅</span>
            {tiempoReal.toLocaleDateString('es-ES', {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric'
            }).replace(/^\w/, c => c.toUpperCase())}
          </div>
        </div>
        
        <div className="header-actions">
          <div className="search-box">
            <span className="search-icon">🔍</span>
            <input 
              type="text" 
              placeholder="Buscar por ID, producto o cliente..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="search-input"
              ref={inputRef}
            />
            {busqueda && (
              <button className="search-clear" onClick={() => setBusqueda('')}>✕</button>
            )}
          </div>

          <button 
            className={`action-btn ${mostrarFiltros ? 'active' : ''}`}
            onClick={() => setMostrarFiltros(!mostrarFiltros)}
            title="Filtros avanzados"
          >
            🎯
          </button>

          <button 
            className={`action-btn ${vista === 'tabla' ? 'active' : ''}`}
            onClick={() => setVista('tabla')}
            title="Vista tabla"
          >
            📋
          </button>
          
          <button 
            className={`action-btn ${vista === 'tablero' ? 'active' : ''}`}
            onClick={() => setVista('tablero')}
            title="Vista tarjetas"
          >
            🃏
          </button>

          <button 
            className={`action-btn ${modoCompacto ? 'active' : ''}`}
            onClick={() => setModoCompacto(!modoCompacto)}
            title="Modo compacto"
          >
            📏
          </button>

          <button className="action-btn export-btn" onClick={exportarExcel} title="Exportar a Excel">
            📥
          </button>
        </div>
      </div>

      {mostrarFiltros && (
        <div className="filtros-avanzados">
          <div className="filtros-grid">
            <div className="filtro-grupo">
              <label>📍 Área</label>
              <select 
                value={filtrosAvanzados.area}
                onChange={(e) => setFiltrosAvanzados({...filtrosAvanzados, area: e.target.value})}
              >
                <option value="todas">Todas las áreas</option>
                <option value="Diseño">🎨 Diseño</option>
                <option value="Producción">🏭 Producción</option>
                <option value="Calidad">✅ Calidad</option>
                <option value="Sublimado">🖨️ Sublimado</option>
                <option value="Logística">🚚 Logística</option>
                <option value="Recepción">📥 Recepción</option>
                <option value="Plotter">🖨️ Plotter</option>
                <option value="Corte">✂️ Corte</option>
                <option value="Almacén">📦 Almacén</option>
              </select>
            </div>

            <div className="filtro-grupo">
              <label>⏰ Turno</label>
              <select 
                value={filtrosAvanzados.turno}
                onChange={(e) => setFiltrosAvanzados({...filtrosAvanzados, turno: e.target.value})}
              >
                <option value="todos">Todos los turnos</option>
                <option value="Mañana">🌅 Mañana</option>
                <option value="Tarde">🌇 Tarde</option>
                <option value="Noche">🌙 Noche</option>
              </select>
            </div>

            <div className="filtro-grupo">
              <label>⚠️ Prioridad</label>
              <select 
                value={filtrosAvanzados.prioridad}
                onChange={(e) => setFiltrosAvanzados({...filtrosAvanzados, prioridad: e.target.value})}
              >
                <option value="todas">Todas</option>
                <option value="alta">🔴 Alta</option>
                <option value="media">🟡 Media</option>
                <option value="baja">🟢 Baja</option>
              </select>
            </div>

            <div className="filtro-grupo">
              <label>🔄 Ordenar por</label>
              <select 
                value={`${ordenamiento.campo}-${ordenamiento.direccion}`}
                onChange={(e) => {
                  const [campo, direccion] = e.target.value.split('-');
                  setOrdenamiento({ campo, direccion });
                }}
              >
                <option value="fechaInicio-desc">📅 Más recientes</option>
                <option value="fechaInicio-asc">📅 Más antiguos</option>
                <option value="prioridad-desc">⚠️ Mayor prioridad</option>
                <option value="progreso-asc">📊 Menor progreso</option>
                <option value="minutosEnArea-desc">⏱️ Más tiempo</option>
              </select>
            </div>
          </div>
        </div>
      )}

      <div className="kpi-grid">
        <div className="kpi-card total" onClick={() => setFiltroEstado('todas')}>
          <div className="kpi-icon">📦</div>
          <div className="kpi-content">
            <span className="kpi-value">{stats.total}</span>
            <span className="kpi-label">Total Órdenes</span>
          </div>
        </div>

        <div className="kpi-card completadas" onClick={() => setFiltroEstado('completado')}>
          <div className="kpi-icon">✅</div>
          <div className="kpi-content">
            <span className="kpi-value">{stats.completadas}</span>
            <span className="kpi-label">Completadas</span>
          </div>
        </div>

        <div className="kpi-card pendientes" onClick={() => setFiltroEstado('pendiente')}>
          <div className="kpi-icon">⏳</div>
          <div className="kpi-content">
            <span className="kpi-value">{stats.pendientes}</span>
            <span className="kpi-label">Pendientes</span>
          </div>
        </div>

        <div className="kpi-card proceso" onClick={() => setFiltroEstado('en_proceso')}>
          <div className="kpi-icon">⚙️</div>
          <div className="kpi-content">
            <span className="kpi-value">{stats.enProceso}</span>
            <span className="kpi-label">En Proceso</span>
          </div>
        </div>

        <div className="kpi-card criticas" onClick={() => setFiltrosAvanzados({...filtrosAvanzados, prioridad: 'alta'})}>
          <div className="kpi-icon">🔴</div>
          <div className="kpi-content">
            <span className="kpi-value">{stats.criticas}</span>
            <span className="kpi-label">Alta Prioridad</span>
          </div>
        </div>

        <div className="kpi-card retrasadas">
          <div className="kpi-icon">⚠️</div>
          <div className="kpi-content">
            <span className="kpi-value">{stats.retrasadas}</span>
            <span className="kpi-label">Retrasadas</span>
          </div>
        </div>
      </div>

      <div className="filtros-rapidos">
        <button 
          className={`filtro-btn ${filtroEstado === 'todas' ? 'active' : ''}`}
          onClick={() => setFiltroEstado('todas')}
        >
          📋 Todas <span className="filtro-count">{stats.total}</span>
        </button>
        <button 
          className={`filtro-btn ${filtroEstado === 'en_proceso' ? 'active' : ''}`}
          onClick={() => setFiltroEstado('en_proceso')}
        >
          ⚙️ En Proceso <span className="filtro-count">{stats.enProceso}</span>
        </button>
        <button 
          className={`filtro-btn ${filtroEstado === 'pendiente' ? 'active' : ''}`}
          onClick={() => setFiltroEstado('pendiente')}
        >
          ⏳ Pendiente <span className="filtro-count">{stats.pendientes}</span>
        </button>
        <button 
          className={`filtro-btn ${filtroEstado === 'completado' ? 'active' : ''}`}
          onClick={() => setFiltroEstado('completado')}
        >
          ✅ Completado <span className="filtro-count">{stats.completadas}</span>
        </button>
      </div>

      {vista === 'tablero' && (
        <div className={`ordenes-tablero ${modoCompacto ? 'compacto' : ''}`}>
          {ordenesPaginadas.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">📭</div>
              <h3>No hay órdenes</h3>
              <p>No se encontraron órdenes con los filtros seleccionados</p>
            </div>
          ) : (
            ordenesPaginadas.map(orden => (
              <div 
                key={orden.id} 
                className={`orden-card ${orden.estado} ${favoritos.includes(orden.id) ? 'favorita' : ''}`}
                onClick={() => handleOrdenClick(orden)}
              >
                <div className="card-header">
                  <span className="card-id">{orden.codigo}</span>
                  <button 
                    className="favorito-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavorito(orden.id);
                    }}
                  >
                    {favoritos.includes(orden.id) ? '★' : '☆'}
                  </button>
                </div>

                <div className="card-producto">{orden.producto}</div>
                <div className="card-cliente">{orden.cliente}</div>

                <div className="card-area-turno">
                  <div className="area-info">
                    <span className="area-label">📍 ÁREA</span>
                    <span className="area-valor">{orden.area}</span>
                  </div>
                  <div className="turno-info">
                    <span className="turno-label">⏰ TURNO</span>
                    <span className="turno-valor">{orden.turno}</span>
                  </div>
                </div>

                <div className="card-fecha-info">
                  <div className="fecha-info">
                    <span className="fecha-label">📅 INICIO</span>
                    <span className="fecha-valor" title={orden.fechaInicioCompleta}>
                      {orden.fechaInicioRelativa}
                    </span>
                  </div>
                  <div className="hora-info">
                    <span className="hora-label">🕐 HORA</span>
                    <span className="hora-valor">{orden.horaEntrada}</span>
                  </div>
                </div>

                <div className="card-responsable">
                  <span className="responsable-label">👤 RESPONSABLE</span>
                  <span className="responsable-valor">{orden.responsable}</span>
                  <span className="tipo-responsable">{orden.tipoResponsable}</span>
                </div>

                <div className="card-tiempo-area">
                  <div className="tiempo-info">
                    <span className="tiempo-label">⏱️ TIEMPO EN ÁREA</span>
                    <span className="tiempo-valor">{formatTiempo(orden.minutosEnArea)}</span>
                  </div>
                </div>

                <div className="card-cantidad">
                  <span className="cantidad-label">📦 CANTIDAD</span>
                  <span className="cantidad-valor">{orden.cantidad.toLocaleString()} uds</span>
                </div>

                <div className="card-progreso">
                  <div className="progreso-container">
                    <div className="progreso-barra">
                      <div className="progreso-llenado" style={{ width: `${orden.progreso}%` }}></div>
                    </div>
                    <span className="progreso-porcentaje">{orden.progreso}%</span>
                  </div>
                </div>

                <div className="card-badges">
                  <span className="prioridad-badge" style={{ backgroundColor: getPrioridadColor(orden.prioridad) }}>
                    {getPrioridadIcono(orden.prioridad)} {orden.prioridad.toUpperCase()}
                  </span>
                  <span className="estado-badge" style={{ backgroundColor: getEstadoColor(orden.estado) }}>
                    {getEstadoIcono(orden.estado)} {getEstadoTexto(orden.estado)}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {vista === 'tabla' && (
        <div className="tabla-container">
          <table className="ordenes-tabla">
            <thead>
              <tr>
                <th>⭐</th>
                <th>Código</th>
                <th>Producto</th>
                <th>Cliente</th>
                <th>Área</th>
                <th>Turno</th>
                <th>Responsable</th>
                <th>Tipo</th>
                <th>Fecha Inicio</th>
                <th>Tiempo</th>
                <th>Cantidad</th>
                <th>Prioridad</th>
                <th>Estado</th>
                <th>Progreso</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {ordenesPaginadas.map(orden => (
                <tr key={orden.id} className={favoritos.includes(orden.id) ? 'fila-favorita' : ''}>
                  <td>
                    <button className="favorito-tabla-btn" onClick={() => toggleFavorito(orden.id)}>
                      {favoritos.includes(orden.id) ? '★' : '☆'}
                    </button>
                  </td>
                  <td className="orden-id">{orden.codigo}</td>
                  <td className="orden-producto">{orden.producto}</td>
                  <td>{orden.cliente}</td>
                  <td>{orden.area}</td>
                  <td>{orden.turno}</td>
                  <td className="orden-responsable">{orden.responsable}</td>
                  <td><span className="tipo-badge">{orden.tipoResponsable}</span></td>
                  <td className="fecha-cell" title={orden.fechaInicioCompleta}>
                    <div className="fecha-cell-content">
                      <span className="fecha-relativa">{orden.fechaInicioRelativa}</span>
                      <span className="fecha-corta">{orden.fechaInicio}</span>
                    </div>
                  </td>
                  <td className="tiempo-cell">{formatTiempo(orden.minutosEnArea)}</td>
                  <td className="orden-cantidad">{orden.cantidad.toLocaleString()}</td>
                  <td>
                    <span className="prioridad-badge small" style={{ backgroundColor: getPrioridadColor(orden.prioridad) }}>
                      {getPrioridadIcono(orden.prioridad)} {orden.prioridad}
                    </span>
                  </td>
                  <td>
                    <span className="estado-badge small" style={{ backgroundColor: getEstadoColor(orden.estado) }}>
                      {getEstadoIcono(orden.estado)} {getEstadoTexto(orden.estado)}
                    </span>
                  </td>
                  <td>
                    <div className="tabla-progreso">
                      <div className="tabla-progreso-barra">
                        <div className="tabla-progreso-llenado" style={{ width: `${orden.progreso}%` }}></div>
                      </div>
                      <span className="tabla-progreso-texto">{orden.progreso}%</span>
                    </div>
                  </td>
                  <td>
                    <div className="acciones-tabla">
                      <button className="accion-tabla-btn" title="Ver detalles" onClick={() => handleOrdenClick(orden)}>👁️</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPaginas > 1 && (
        <div className="paginacion">
          <button className="paginacion-btn" onClick={() => setPaginaActual(p => Math.max(1, p - 1))} disabled={paginaActual === 1}>
            ← Anterior
          </button>
          {[...Array(totalPaginas)].map((_, i) => (
            <button key={i} className={`paginacion-btn ${paginaActual === i + 1 ? 'activo' : ''}`} onClick={() => setPaginaActual(i + 1)}>
              {i + 1}
            </button>
          ))}
          <button className="paginacion-btn" onClick={() => setPaginaActual(p => Math.min(totalPaginas, p + 1))} disabled={paginaActual === totalPaginas}>
            Siguiente →
          </button>
        </div>
      )}

      <div className="ordenes-footer">
        <div className="footer-left">
          <span className="total-ordenes">
            📊 Mostrando {ordenesPaginadas.length} de {ordenesFiltradas.length} órdenes
          </span>
          <span className="footer-separator">•</span>
          <span className="favoritos-total">⭐ {favoritos.length} favoritos</span>
        </div>
        <div className="footer-right">
          <span className="ultima-actualizacion">🔄 Última actualización: {new Date().toLocaleTimeString()}</span>
        </div>
      </div>

      <button className={`scroll-to-top ${showScrollTop ? 'visible' : ''}`} onClick={scrollToTop} title="Volver arriba">↑</button>

      {mostrarPanelDetalle && ordenSeleccionada && (
        <div className="modal-overlay" onClick={() => setMostrarPanelDetalle(false)}>
          <div className="modal-detalle" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setMostrarPanelDetalle(false)}>✖</button>
            <h2>Detalle de Orden</h2>
            
            <div className="detalle-grid">
              <div className="detalle-item">
                <label>Código:</label>
                <span>{ordenSeleccionada.codigo}</span>
              </div>
              <div className="detalle-item">
                <label>Producto:</label>
                <span>{ordenSeleccionada.producto}</span>
              </div>
              <div className="detalle-item">
                <label>Cliente:</label>
                <span>{ordenSeleccionada.cliente}</span>
              </div>
              <div className="detalle-item">
                <label>Cantidad:</label>
                <span>{ordenSeleccionada.cantidad.toLocaleString()} uds</span>
              </div>
              <div className="detalle-item">
                <label>Área Actual:</label>
                <span>{ordenSeleccionada.area}</span>
              </div>
              <div className="detalle-item">
                <label>Turno:</label>
                <span>{ordenSeleccionada.turno}</span>
              </div>
              <div className="detalle-item">
                <label>Responsable:</label>
                <span>{ordenSeleccionada.responsable}</span>
              </div>
              <div className="detalle-item">
                <label>Tipo Responsable:</label>
                <span>{ordenSeleccionada.tipoResponsable}</span>
              </div>
              <div className="detalle-item">
                <label>Tiempo en Área:</label>
                <span>{formatTiempo(ordenSeleccionada.minutosEnArea)}</span>
              </div>
              <div className="detalle-item">
                <label>Fecha/Hora Inicio:</label>
                <span className="fecha-detalle" title={ordenSeleccionada.fechaInicioCompleta}>
                  {ordenSeleccionada.fechaInicio}
                </span>
              </div>
              <div className="detalle-item">
                <label>Inicio (relativo):</label>
                <span>{ordenSeleccionada.fechaInicioRelativa}</span>
              </div>
              <div className="detalle-item">
                <label>Hora Entrada Área:</label>
                <span>{ordenSeleccionada.horaEntrada}</span>
              </div>
              <div className="detalle-item">
                <label>Prioridad:</label>
                <span className="prioridad-badge" style={{ backgroundColor: getPrioridadColor(ordenSeleccionada.prioridad) }}>
                  {getPrioridadIcono(ordenSeleccionada.prioridad)} {ordenSeleccionada.prioridad}
                </span>
              </div>
              <div className="detalle-item">
                <label>Estado:</label>
                <span className="estado-badge" style={{ backgroundColor: getEstadoColor(ordenSeleccionada.estado) }}>
                  {getEstadoIcono(ordenSeleccionada.estado)} {getEstadoTexto(ordenSeleccionada.estado)}
                </span>
              </div>
              <div className="detalle-item">
                <label>Progreso:</label>
                <div className="progreso-detalle">
                  <div className="progreso-barra-detalle">
                    <div className="progreso-llenado-detalle" style={{ width: `${ordenSeleccionada.progreso}%` }}></div>
                  </div>
                  <span>{ordenSeleccionada.progreso}%</span>
                </div>
              </div>
              <div className="detalle-item">
                <label>Fecha Entrega:</label>
                <span>{ordenSeleccionada.fechaEntrega || 'No definida'}</span>
              </div>
              <div className="detalle-item full-width">
                <label>Notas:</label>
                <p>{ordenSeleccionada.notas || 'Sin notas'}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Ordenes;