import React, { useState, useEffect, useCallback, useRef } from 'react';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import './AtrasosDashboard.css';

const API_URL = 'http://localhost:5001/api';
const WS_URL = 'ws://localhost:5002';

const AtrasosDashboard = () => {
  const [conectado, setConectado] = useState(false);
  const [lotes, setLotes] = useState([]);
  const [atrasos, setAtrasos] = useState([]);
  const [ultimoMovimiento, setUltimoMovimiento] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [ultimoEscaneo, setUltimoEscaneo] = useState(null);
  
  const [filtroArea, setFiltroArea] = useState('todas');
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [filtroDias, setFiltroDias] = useState('todos');
  const [elementosPorPagina, setElementosPorPagina] = useState(5);
  const [paginaActual, setPaginaActual] = useState(1);
  const [favoritos, setFavoritos] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [tiempoActual, setTiempoActual] = useState(new Date());
  const [mostrarNotificaciones, setMostrarNotificaciones] = useState(false);
  
  const wsRef = useRef(null);

  // ============================================
  // FUNCIÓN PARA CALCULAR HORAS DESDE CREACIÓN
  // ============================================
  const calcularHorasDesdeCreacion = (fechaInicio) => {
    if (!fechaInicio) return 0;
    const inicio = new Date(fechaInicio);
    const ahora = new Date();
    const diffTime = Math.abs(ahora - inicio);
    const diffHoras = diffTime / (1000 * 60 * 60);
    return diffHoras;
  };

  // ============================================
  // FUNCIÓN PARA CALCULAR DÍAS DESDE CREACIÓN (con decimales)
  // ============================================
  const calcularDiasDesdeCreacion = (fechaInicio) => {
    if (!fechaInicio) return 0;
    const inicio = new Date(fechaInicio);
    const ahora = new Date();
    const diffTime = Math.abs(ahora - inicio);
    const diffDias = diffTime / (1000 * 60 * 60 * 24);
    return diffDias;
  };

  // ============================================
  // FUNCIÓN PARA VERIFICAR SI UN LOTE ESTÁ ATRASADO
  // ============================================
  const estaAtrasado = (lote) => {
    // Un lote está atrasado SOLO si tiene más de 36 horas (1.5 días)
    if (lote.estado === 'completado') return false;
    
    const horasDesdeCreacion = calcularHorasDesdeCreacion(lote.fechaInicio);
    
    // Atrasado si pasaron más de 36 horas
    return horasDesdeCreacion > 36;
  };

  // ============================================
  // FUNCIÓN PARA CALCULAR NIVEL DE ATRASO (basado en días)
  // ============================================
  const calcularNivelAtraso = (dias) => {
    if (dias > 10) return 'GRAVE';
    if (dias > 5) return 'MEDIO';
    if (dias > 1.5) return 'LEVE';
    return 'NORMAL';
  };

  // ============================================
  // CARGAR LOTES DESDE TU API
  // ============================================
  const cargarLotes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_URL}/lotes`);
      
      if (!response.ok) throw new Error('Error al cargar lotes');
      
      const data = await response.json();
      setLotes(data);
      
      // Filtrar SOLO los lotes que tienen más de 36 horas desde su creación
      const lotesAtrasados = data.filter(lote => estaAtrasado(lote));
      
      const atrasosCalculados = lotesAtrasados.map(lote => {
        const horas = calcularHorasDesdeCreacion(lote.fechaInicio);
        const dias = calcularDiasDesdeCreacion(lote.fechaInicio);
        return {
          id: lote.id,
          lote: lote.codigo || `LOTE-${lote.id}`,
          cliente: lote.cliente || 'Sin cliente',
          area: lote.areaActual || 'Recepción',
          piezas: lote.cantidad || 0,
          horas: Math.round(horas),
          dias: dias.toFixed(1),
          prioridad: lote.prioridad || 'Media',
          estado: calcularNivelAtraso(dias),
          progreso: lote.progreso || 0,
          responsable: lote.responsable || lote.disenadorNombre || 'Sistema',
          fecha: lote.fechaInicio ? new Date(lote.fechaInicio).toLocaleString() : '-',
          turno: lote.turno || 'Mañana',
          fechaCreacion: lote.fechaInicio
        };
      });
      
      // Ordenar por horas de atraso (mayor primero)
      atrasosCalculados.sort((a, b) => b.horas - a.horas);
      
      setAtrasos(atrasosCalculados);
      
    } catch (err) {
      console.error('Error:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // ============================================
  // WEBSOCKET PARA TIEMPO REAL
  // ============================================
  useEffect(() => {
    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;
    
    ws.onopen = () => {
      console.log('✅ WebSocket Atrasos conectado');
      setConectado(true);
    };
    
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'MOVIMIENTO_LOTE' || data.type === 'NUEVO_LOTE' || data.type === 'LOTE_FINALIZADO') {
          cargarLotes();
          setUltimoEscaneo({
            lote: data.data.lote || data.data.loteCodigo,
            area: data.data.hacia || data.data.area,
            timestamp: new Date()
          });
          setTimeout(() => setUltimoEscaneo(null), 3000);
          setUltimoMovimiento({
            lote: data.data.lote || data.data.loteCodigo,
            area: data.data.hacia || data.data.area,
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
  }, [cargarLotes]);

  // ============================================
  // CARGA INICIAL Y AUTO-REFRESH
  // ============================================
  useEffect(() => {
    cargarLotes();
    const interval = setInterval(cargarLotes, 30000);
    return () => clearInterval(interval);
  }, [cargarLotes]);

  // ============================================
  // RELOJ EN TIEMPO REAL
  // ============================================
  useEffect(() => {
    const intervalo = setInterval(() => {
      setTiempoActual(new Date());
    }, 1000);
    return () => clearInterval(intervalo);
  }, []);

  // ============================================
  // ESTADÍSTICAS CALCULADAS
  // ============================================
  const estadisticas = {
    graves: atrasos.filter(a => a.estado === 'GRAVE').length,
    medios: atrasos.filter(a => a.estado === 'MEDIO').length,
    leves: atrasos.filter(a => a.estado === 'LEVE').length,
    total: atrasos.length,
    piezas: atrasos.reduce((acc, a) => acc + a.piezas, 0),
    horas: atrasos.reduce((acc, a) => acc + a.horas, 0)
  };

  // ============================================
  // FILTRAR DATOS
  // ============================================
  const atrasosFiltrados = atrasos.filter(item => {
    if (filtroArea !== 'todas' && item.area !== filtroArea) return false;
    if (filtroEstado !== 'todos' && item.estado !== filtroEstado) return false;
    if (filtroDias !== 'todos') {
      if (filtroDias === 'mas5' && item.dias <= 5) return false;
      if (filtroDias === 'mas10' && item.dias <= 10) return false;
      if (filtroDias === 'menos5' && item.dias > 5) return false;
    }
    if (busqueda && !item.lote.toLowerCase().includes(busqueda.toLowerCase())) return false;
    return true;
  });

  // ============================================
  // PAGINACIÓN
  // ============================================
  const totalPaginas = Math.ceil(atrasosFiltrados.length / elementosPorPagina) || 1;
  const inicio = (paginaActual - 1) * elementosPorPagina;
  const atrasosPaginados = atrasosFiltrados.slice(inicio, inicio + elementosPorPagina);

  // ============================================
  // EXPORTAR A EXCEL
  // ============================================
  const exportarExcel = () => {
    const exportData = atrasosFiltrados.map(item => ({
      'Lote': item.lote,
      'Cliente': item.cliente,
      'Área': item.area,
      'Piezas': item.piezas,
      'Horas Atraso': item.horas,
      'Días Atraso': item.dias,
      'Prioridad': item.prioridad,
      'Nivel': item.estado,
      'Progreso': `${item.progreso}%`,
      'Responsable': item.responsable,
      'Turno': item.turno,
      'Fecha Creación': item.fecha
    }));
    
    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Atrasos');
    const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    saveAs(new Blob([excelBuffer]), `atrasos_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  // ============================================
  const toggleFavorito = (id) => {
    if (favoritos.includes(id)) {
      setFavoritos(favoritos.filter(f => f !== id));
    } else {
      setFavoritos([...favoritos, id]);
    }
  };

  const formatHoras = (horas) => {
    if (horas < 24) return `${horas} horas`;
    const dias = Math.floor(horas / 24);
    const horasRest = horas % 24;
    if (horasRest === 0) return `${dias} días`;
    return `${dias} días ${horasRest} horas`;
  };

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>Cargando atrasos...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="error-container">
        <div className="error-icon">⚠️</div>
        <h3>Error al cargar datos</h3>
        <p>{error}</p>
        <button onClick={() => cargarLotes()}>Reintentar</button>
      </div>
    );
  }

  return (
    <div className="atrasos-dashboard">
      <div className={`connection-status ${conectado ? 'connected' : 'disconnected'}`}>
        {conectado ? '🟢 Servidor Conectado' : '🔴 Sin conexión'}
      </div>

      {ultimoEscaneo && (
        <div className="escaneo-notificacion">
          📷 Escaneado: {ultimoEscaneo.lote} → {ultimoEscaneo.area}
        </div>
      )}

      {ultimoMovimiento && (
        <div className="movimiento-notificacion">
          🔄 {ultimoMovimiento.lote} → {ultimoMovimiento.area}
        </div>
      )}

      <header className="dashboard-header">
        <div className="header-left">
          <div className="header-icon">🚨</div>
          <div>
            <h1 className="header-titulo">
              Control de Atrasos
              <span className="header-badge">⚠️ {atrasos.length} lotes atrasados</span>
            </h1>
            <div className="header-fecha">
              <span>📅</span>
              {tiempoActual.toLocaleDateString('es-ES', { 
                weekday: 'long', 
                year: 'numeric', 
                month: 'long', 
                day: 'numeric' 
              })}
            </div>
          </div>
        </div>

        <div className="header-actions">
          <div className="search-box">
            <span className="search-icon">🔍</span>
            <input
              type="text"
              placeholder="Buscar lote..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="search-input"
            />
          </div>

          <button className="header-btn" onClick={() => setMostrarNotificaciones(!mostrarNotificaciones)}>
            ⚠️
            <span className="notificacion-badge">{atrasos.length}</span>
          </button>

          <div className="header-tiempo-real">
            <span className="punto-tiempo-real"></span>
            <span className="tiempo-real-texto">{conectado ? '🟢 EN VIVO' : '🔴 SIN CONEXIÓN'}</span>
            <span className="reloj-digital">{tiempoActual.toLocaleTimeString()}</span>
          </div>
        </div>
      </header>

      <div className="kpi-grid">
        <div className="kpi-card grave">
          <div className="kpi-header">
            <span className="kpi-icon">🔥</span>
            <span className="kpi-tendencia positivo">+{Math.floor(Math.random() * 10)}%</span>
          </div>
          <div className="kpi-numero">{estadisticas.graves}</div>
          <div className="kpi-label">ATRASOS GRAVES (&gt;10 días)</div>
          <div className="kpi-footer">
            <span className="kpi-trend positivo">⬆️ Crítico</span>
            <span className="kpi-periodo critico">⛔ ATENCIÓN INMEDIATA</span>
          </div>
        </div>

        <div className="kpi-card medio">
          <div className="kpi-header">
            <span className="kpi-icon">⚠️</span>
            <span className="kpi-tendencia positivo">+{Math.floor(Math.random() * 10)}%</span>
          </div>
          <div className="kpi-numero">{estadisticas.medios}</div>
          <div className="kpi-label">ATRASOS MEDIOS (6-10 días)</div>
          <div className="kpi-footer">
            <span className="kpi-trend positivo">📈 En aumento</span>
            <span className="kpi-periodo atencion">⚡ REQUIERE ATENCIÓN</span>
          </div>
        </div>

        <div className="kpi-card leve">
          <div className="kpi-header">
            <span className="kpi-icon">✅</span>
            <span className="kpi-tendencia negativo">-{Math.floor(Math.random() * 10)}%</span>
          </div>
          <div className="kpi-numero">{estadisticas.leves}</div>
          <div className="kpi-label">ATRASOS LEVES (1.5-5 días)</div>
          <div className="kpi-footer">
            <span className="kpi-trend negativo">⬇️ En control</span>
            <span className="kpi-periodo controlado">✅ EN SEGUIMIENTO</span>
          </div>
        </div>

        <div className="kpi-card total">
          <div className="kpi-header">
            <span className="kpi-icon">📊</span>
            <span className="kpi-tendencia">Total</span>
          </div>
          <div className="kpi-numero">{estadisticas.total}</div>
          <div className="kpi-label">TOTAL ATRASOS</div>
          <div className="kpi-footer">
            <span className="kpi-trend positivo">{Math.round(estadisticas.horas)} horas acumuladas</span>
            <span className="kpi-periodo">+{Math.floor(Math.random() * 5)} vs ayer</span>
          </div>
        </div>

        <div className="kpi-card piezas">
          <div className="kpi-header">
            <span className="kpi-icon">📦</span>
            <span className="kpi-tendencia">Alto</span>
          </div>
          <div className="kpi-numero">{estadisticas.piezas.toLocaleString()}</div>
          <div className="kpi-label">PIEZAS ATRASADAS</div>
          <div className="kpi-footer">
            <span className="kpi-trend positivo alto-impacto">⛔ ALTO IMPACTO</span>
            <span className="kpi-periodo alto-impacto">🚫 Producción detenida</span>
          </div>
        </div>
      </div>

      <div className="filtros-container">
        <div className="filtros-izquierda">
          <select className="filtro-select" value={filtroArea} onChange={(e) => setFiltroArea(e.target.value)}>
            <option value="todas">🌐 Todas las áreas</option>
            <option value="Recepción">📦 Recepción</option>
            <option value="Diseño">🎨 Diseño</option>
            <option value="Plotter">🖨️ Plotter</option>
            <option value="Corte">✂️ Corte</option>
            <option value="Sublimado">🔥 Sublimado</option>
            <option value="Colorimetría">🎯 Colorimetría</option>
            <option value="Preparacion">⚙️ Preparacion</option>
            <option value="Calidad">✅ Calidad</option>
            <option value="Logística">🚚 Logística</option>
          </select>

          <select className="filtro-select" value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)}>
            <option value="todos">⚪ Todos los niveles</option>
            <option value="GRAVE">🔥 Graves (10 días)</option>
            <option value="MEDIO">⚠️ Medios (6-10 días)</option>
            <option value="LEVE">✅ Leves (1.5-5 días)</option>
          </select>

          <select className="filtro-select" value={filtroDias} onChange={(e) => setFiltroDias(e.target.value)}>
            <option value="todos">📅 Todos los días</option>
            <option value="mas5">⏰ Más de 5 días</option>
            <option value="mas10">⚠️ Más de 10 días</option>
            <option value="menos5">✅ Menos de 5 días</option>
          </select>

          <select className="filtro-select" value={elementosPorPagina} onChange={(e) => setElementosPorPagina(Number(e.target.value))}>
            <option value="5">5 por página</option>
            <option value="10">10 por página</option>
            <option value="20">20 por página</option>
          </select>
        </div>

        <div className="filtros-derecha">
          <button className="btn-exportar" onClick={exportarExcel}>📥 Exportar Excel</button>
        </div>
      </div>

      <div className="tabla-container">
        <div className="tabla-toolbar">
          <div className="tabla-info">
            ⚠️ Mostrando {atrasosPaginados.length} de {atrasosFiltrados.length} lotes atrasados
            {favoritos.length > 0 && <span className="favoritos-badge">⭐ {favoritos.length} favoritos</span>}
          </div>
          <div className="tabla-acciones">
            <button className="tabla-accion-btn" onClick={() => cargarLotes()}>🔄 Actualizar</button>
            <button className="tabla-accion-btn" onClick={() => setFavoritos([])}>🧹 Limpiar favoritos</button>
          </div>
        </div>

        <div className="tabla-wrapper">
          <table className="tabla-atrasos">
            <thead>
              <tr>
                <th>⭐</th>
                <th>⚠️ LOTE</th>
                <th>CLIENTE</th>
                <th>ÁREA</th>
                <th>📦 PIEZAS</th>
                <th>⏰ TIEMPO ATRASO</th>
                <th>⚠️ PRIORIDAD</th>
                <th>🚨 NIVEL</th>
                <th>📊 PROGRESO</th>
                <th>👤 RESPONSABLE</th>
                <th>⚡ ACCIONES</th>
              </tr>
            </thead>
            <tbody>
              {atrasosPaginados.length > 0 ? (
                atrasosPaginados.map(item => (
                  <tr key={item.id} className={`fila-${item.estado.toLowerCase()}`}>
                    <td><button className="favorito-btn" onClick={() => toggleFavorito(item.id)}>{favoritos.includes(item.id) ? '⭐' : '☆'}</button></td>
                    <td><strong>{item.lote}</strong></td>
                    <td>{item.cliente}</td>
                    <td>{item.area}</td>
                    <td className="numero">{item.piezas.toLocaleString()}</td>
                    <td>
                      <span className={`dias-badge ${item.dias > 10 ? 'critico' : item.dias > 5 ? 'moderado' : 'normal'}`}>
                        {formatHoras(item.horas)}
                      </span>
                    </td>
                    <td>{item.prioridad === 'alta' ? '🔴 Alta' : item.prioridad === 'media' ? '🟡 Media' : '🟢 Baja'}</td>
                    <td><span className={`estado-badge estado-${item.estado.toLowerCase()}`}>{item.estado === 'GRAVE' ? '🔥 ' : item.estado === 'MEDIO' ? '⚠️ ' : '✅ '}{item.estado}</span></td>
                    <td>
                      <div className="progreso-container">
                        <div className="progreso-barra">
                          <div className={`progreso-llenado ${item.estado.toLowerCase()}`} style={{width: `${item.progreso}%`}}></div>
                        </div>
                        <span className="progreso-texto">{item.progreso}%</span>
                      </div>
                    </td>
                    <td>👤 {item.responsable}</td>
                    <td>
                      <div className="acciones-container">
                        <button className="accion-btn" onClick={() => alert(`Ver detalles de ${item.lote}`)}>👁️</button>
                        <button className="accion-btn" onClick={() => alert(`Editar ${item.lote}`)}>✏️</button>
                        <button className="accion-btn" onClick={() => alert(`Marcar como resuelto ${item.lote}`)}>✅</button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan="11" className="empty-message">{conectado ? '✅ No hay lotes atrasados (ningún lote tiene más de 36 horas)' : '🔴 Conectando al servidor...'}</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {totalPaginas > 1 && (
          <div className="paginacion">
            <button className="paginacion-btn" onClick={() => setPaginaActual(p => Math.max(1, p - 1))} disabled={paginaActual === 1}>←</button>
            {[...Array(totalPaginas)].map((_, i) => (<button key={i} className={`paginacion-btn ${paginaActual === i + 1 ? 'activo' : ''}`} onClick={() => setPaginaActual(i + 1)}>{i + 1}</button>))}
            <button className="paginacion-btn" onClick={() => setPaginaActual(p => Math.min(totalPaginas, p + 1))} disabled={paginaActual === totalPaginas}>→</button>
          </div>
        )}
      </div>

      <footer className="dashboard-footer">
        <div className="footer-left">
          <div className="info-actualizacion"><span className={`punto-estado ${conectado ? 'activo' : ''}`}></span><span>{conectado ? '⚠️ Actualización en tiempo real' : '🔴 Sin conexión al servidor'}</span></div>
          <div className="stats-rapidas"><span className="stat-rapida">📊 {atrasosFiltrados.length} lotes atrasados</span><span className="stat-rapida">⭐ {favoritos.length} favoritos</span><span className="stat-rapida">📅 {tiempoActual.toLocaleDateString()}</span></div>
        </div>
        <div className="footer-right"><span className="total-registros">⚠️ Página {paginaActual} de {totalPaginas}</span><span className="version-info">🚨 TEGRA v2.5.0 <span className="build-info">Tiempo Real - Conectado a BD</span></span></div>
      </footer>
    </div>
  );
};

export default AtrasosDashboard;