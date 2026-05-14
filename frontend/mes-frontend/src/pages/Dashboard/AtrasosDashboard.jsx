import React, { useState, useEffect, useCallback, useRef } from 'react';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import './AtrasosDashboard.css';

// ============================================
// DATOS MOCK PARA DEMO - 36 HORAS
// ============================================
const generarLotesMock = () => {
  const ahora = new Date();
  
  const lotesEjemplo = [
    {
      id: 1, codigo: 'LOTE-001', cliente: 'Gráficas del Norte', area_actual: 'Diseño',
      cantidad: 250, prioridad: 'alta', progreso: 25, responsable: 'Carlos Mendoza',
      turno: 'Mañana', fecha_inicio: new Date(ahora.getTime() - 40 * 60 * 60 * 1000) // 40 horas
    },
    {
      id: 2, codigo: 'LOTE-002', cliente: 'Publicidad Express', area_actual: 'Plotter',
      cantidad: 500, prioridad: 'alta', progreso: 40, responsable: 'Ana Rodríguez',
      turno: 'Tarde', fecha_inicio: new Date(ahora.getTime() - 38 * 60 * 60 * 1000) // 38 horas
    },
    {
      id: 3, codigo: 'LOTE-003', cliente: 'Diseños Creativos', area_actual: 'Corte',
      cantidad: 180, prioridad: 'media', progreso: 60, responsable: 'Luis Fernández',
      turno: 'Mañana', fecha_inicio: new Date(ahora.getTime() - 72 * 60 * 60 * 1000) // 3 días
    },
    {
      id: 4, codigo: 'LOTE-004', cliente: 'Impresiones Digitales', area_actual: 'Sublimado',
      cantidad: 320, prioridad: 'alta', progreso: 15, responsable: 'María Torres',
      turno: 'Noche', fecha_inicio: new Date(ahora.getTime() - 144 * 60 * 60 * 1000) // 6 días
    },
    {
      id: 5, codigo: 'LOTE-005', cliente: 'Color Solutions', area_actual: 'Colorimetría',
      cantidad: 95, prioridad: 'baja', progreso: 80, responsable: 'Jorge Ramírez',
      turno: 'Mañana', fecha_inicio: new Date(ahora.getTime() - 30 * 60 * 60 * 1000) // 30 horas (NO atrasado)
    },
    {
      id: 6, codigo: 'LOTE-006', cliente: 'Packaging Pro', area_actual: 'Preparacion',
      cantidad: 750, prioridad: 'alta', progreso: 10, responsable: 'Elena Sánchez',
      turno: 'Tarde', fecha_inicio: new Date(ahora.getTime() - 312 * 60 * 60 * 1000) // 13 días
    },
    {
      id: 7, codigo: 'LOTE-007', cliente: 'Calidad Total', area_actual: 'Calidad',
      cantidad: 120, prioridad: 'media', progreso: 90, responsable: 'Roberto Díaz',
      turno: 'Mañana', fecha_inicio: new Date(ahora.getTime() - 48 * 60 * 60 * 1000) // 2 días
    },
    {
      id: 8, codigo: 'LOTE-008', cliente: 'Logística Integrada', area_actual: 'Logística',
      cantidad: 430, prioridad: 'media', progreso: 95, responsable: 'Patricia Gómez',
      turno: 'Mañana', fecha_inicio: new Date(ahora.getTime() - 36.5 * 60 * 60 * 1000) // 36.5 horas (apenas atrasado)
    },
    {
      id: 9, codigo: 'LOTE-009', cliente: 'Recepción Central', area_actual: 'Recepción',
      cantidad: 200, prioridad: 'baja', progreso: 5, responsable: 'Fernando López',
      turno: 'Noche', fecha_inicio: new Date(ahora.getTime() - 24 * 60 * 60 * 1000) // 24 horas (NO atrasado)
    },
    {
      id: 10, codigo: 'LOTE-010', cliente: 'Diseños Modernos', area_actual: 'Diseño',
      cantidad: 310, prioridad: 'alta', progreso: 30, responsable: 'Sofía Herrera',
      turno: 'Tarde', fecha_inicio: new Date(ahora.getTime() - 264 * 60 * 60 * 1000) // 11 días
    },
    {
      id: 11, codigo: 'LOTE-011', cliente: 'Plotter Solutions', area_actual: 'Plotter',
      cantidad: 165, prioridad: 'media', progreso: 55, responsable: 'Daniel Ruiz',
      turno: 'Mañana', fecha_inicio: new Date(ahora.getTime() - 168 * 60 * 60 * 1000) // 7 días
    },
    {
      id: 12, codigo: 'LOTE-012', cliente: 'Corte Preciso', area_actual: 'Corte',
      cantidad: 280, prioridad: 'alta', progreso: 45, responsable: 'Laura Vargas',
      turno: 'Mañana', fecha_inicio: new Date(ahora.getTime() - 50 * 60 * 60 * 1000) // 50 horas
    },
    {
      id: 13, codigo: 'LOTE-013', cliente: 'Sublimación Total', area_actual: 'Sublimado',
      cantidad: 520, prioridad: 'alta', progreso: 20, responsable: 'Ricardo Castro',
      turno: 'Noche', fecha_inicio: new Date(ahora.getTime() - 384 * 60 * 60 * 1000) // 16 días
    },
    {
      id: 14, codigo: 'LOTE-014', cliente: 'Color Perfect', area_actual: 'Colorimetría',
      cantidad: 88, prioridad: 'baja', progreso: 85, responsable: 'Valentina Mora',
      turno: 'Tarde', fecha_inicio: new Date(ahora.getTime() - 28 * 60 * 60 * 1000) // 28 horas (NO atrasado)
    },
    {
      id: 15, codigo: 'LOTE-015', cliente: 'Preparación Rápida', area_actual: 'Preparacion',
      cantidad: 410, prioridad: 'media', progreso: 35, responsable: 'Andrés Navarro',
      turno: 'Mañana', fecha_inicio: new Date(ahora.getTime() - 96 * 60 * 60 * 1000) // 4 días
    }
  ];

  return lotesEjemplo;
};

const AtrasosDashboard = () => {
  // ================ ESTADOS ================
  const [conectado, setConectado] = useState(true);
  const [lotes, setLotes] = useState([]);
  const [atrasos, setAtrasos] = useState([]);
  const [ultimoMovimiento, setUltimoMovimiento] = useState(null);
  const [loading, setLoading] = useState(false);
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
  const [movimientosDemo, setMovimientosDemo] = useState(0);
  const [accionActual, setAccionActual] = useState(null);

  // ================ FUNCIONES DE CÁLCULO ================
  const calcularHorasDesdeCreacion = (fechaInicio) => {
    if (!fechaInicio) return 0;
    const inicio = new Date(fechaInicio);
    const ahora = new Date();
    const diffTime = Math.abs(ahora - inicio);
    return diffTime / (1000 * 60 * 60);
  };

  const calcularDiasDesdeCreacion = (fechaInicio) => {
    if (!fechaInicio) return 0;
    const inicio = new Date(fechaInicio);
    const ahora = new Date();
    const diffTime = Math.abs(ahora - inicio);
    return diffTime / (1000 * 60 * 60 * 24);
  };

  const estaAtrasado = (lote) => {
    if (lote.estado === 'completado') return false;
    const horasDesdeCreacion = calcularHorasDesdeCreacion(lote.fecha_inicio || lote.fechaInicio);
    return horasDesdeCreacion > 36;
  };

  const calcularNivelAtraso = (dias) => {
    if (dias > 10) return 'GRAVE';
    if (dias > 5) return 'MEDIO';
    if (dias > 1.5) return 'LEVE';
    return 'NORMAL';
  };

  const formatHoras = (horas) => {
    if (horas < 24) return `${Math.round(horas)} horas`;
    const dias = Math.floor(horas / 24);
    const horasRest = Math.round(horas % 24);
    if (horasRest === 0) return `${dias} días`;
    return `${dias} días ${horasRest} horas`;
  };

  // ================ CARGA DE DATOS ================
  const cargarLotes = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    await new Promise(resolve => setTimeout(resolve, 500));
    
    try {
      const lotesData = generarLotesMock();
      setLotes(lotesData);
      
      const lotesAtrasados = lotesData.filter(lote => estaAtrasado(lote));
      
      const atrasosCalculados = lotesAtrasados.map(lote => {
        const horas = calcularHorasDesdeCreacion(lote.fecha_inicio);
        const dias = calcularDiasDesdeCreacion(lote.fecha_inicio);
        return {
          id: lote.id,
          lote: lote.codigo,
          cliente: lote.cliente,
          area: lote.area_actual,
          piezas: lote.cantidad,
          horas: Math.round(horas),
          dias: parseFloat(dias.toFixed(1)),
          prioridad: lote.prioridad,
          estado: calcularNivelAtraso(dias),
          progreso: lote.progreso,
          responsable: lote.responsable,
          fecha: lote.fecha_inicio ? new Date(lote.fecha_inicio).toLocaleString() : '-',
          turno: lote.turno,
          fechaCreacion: lote.fecha_inicio
        };
      });
      
      atrasosCalculados.sort((a, b) => b.horas - a.horas);
      setAtrasos(atrasosCalculados);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // ================ EFECTOS ================
  useEffect(() => {
    cargarLotes();
    const interval = setInterval(cargarLotes, 30000);
    return () => clearInterval(interval);
  }, [cargarLotes]);

  useEffect(() => {
    const intervalo = setInterval(() => setTiempoActual(new Date()), 1000);
    return () => clearInterval(intervalo);
  }, []);

  // Simular movimientos aleatorios de lotes
  useEffect(() => {
    const intervalMovimientos = setInterval(() => {
      if (movimientosDemo % 5 === 0) {
        const lotesActivos = lotes.filter(l => !l.estado || l.estado !== 'completado');
        if (lotesActivos.length > 0) {
          const loteAleatorio = lotesActivos[Math.floor(Math.random() * lotesActivos.length)];
          const areas = ['Recepción', 'Diseño', 'Plotter', 'Corte', 'Sublimado', 'Colorimetría', 'Preparacion', 'Calidad', 'Logística'];
          const areaAleatoria = areas[Math.floor(Math.random() * areas.length)];
          
          setUltimoEscaneo({ lote: loteAleatorio.codigo, area: areaAleatoria, timestamp: new Date() });
          setTimeout(() => setUltimoEscaneo(null), 3000);
          
          setUltimoMovimiento({ lote: loteAleatorio.codigo, area: areaAleatoria, timestamp: new Date() });
          setTimeout(() => setUltimoMovimiento(null), 3000);
        }
      }
      setMovimientosDemo(prev => prev + 1);
    }, 8000);
    
    return () => clearInterval(intervalMovimientos);
  }, [lotes, movimientosDemo]);

  // ================ ESTADÍSTICAS ================
  const estadisticas = {
    graves: atrasos.filter(a => a.estado === 'GRAVE').length,
    medios: atrasos.filter(a => a.estado === 'MEDIO').length,
    leves: atrasos.filter(a => a.estado === 'LEVE').length,
    total: atrasos.length,
    piezas: atrasos.reduce((acc, a) => acc + a.piezas, 0),
    horas: atrasos.reduce((acc, a) => acc + a.horas, 0)
  };

  // ================ FILTRADO ================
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

  const totalPaginas = Math.ceil(atrasosFiltrados.length / elementosPorPagina) || 1;
  const inicio = (paginaActual - 1) * elementosPorPagina;
  const atrasosPaginados = atrasosFiltrados.slice(inicio, inicio + elementosPorPagina);

  // ================ ACCIONES ================
  const toggleFavorito = (id) => {
    setFavoritos(prev => prev.includes(id) ? prev.filter(f => f !== id) : [...prev, id]);
  };

  const verDetalles = (item) => {
    setAccionActual({ tipo: 'detalles', data: item });
    setTimeout(() => setAccionActual(null), 5000);
  };

  const marcarResuelto = (item) => {
    alert(`✅ Demo: Lote ${item.lote} marcado como resuelto\n⚠️ Función completa disponible en versión producción`);
    setAccionActual(null);
  };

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
    saveAs(new Blob([excelBuffer]), `atrasos_demo_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  // ================ LOADING ================
  if (loading && atrasos.length === 0) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>Cargando datos de demostración...</p>
      </div>
    );
  }

  // ================ ERROR ================
  if (error) {
    return (
      <div className="error-container">
        <div className="error-icon">⚠️</div>
        <h3>Error al cargar datos</h3>
        <p>{error}</p>
        <button onClick={() => cargarLotes()}>🔄 Reintentar</button>
      </div>
    );
  }

  // ================ RENDER ================
  return (
    <div className="atrasos-dashboard">
      {/* BANNER DEMO */}
      <div className="demo-banner">
        🎯 MODO DEMO · {lotes.length} lotes activos · {atrasos.length} con más de 36 horas · Simulación en tiempo real
      </div>

      {/* ESTADO CONEXIÓN */}
      <div className={`connection-status ${conectado ? 'connected' : 'disconnected'}`}>
        {conectado ? '🟢 DEMO ACTIVA · Datos simulados · Umbral: 36 horas' : '🔴 Sin conexión'}
      </div>

      {/* NOTIFICACIONES FLOTANTES */}
      {ultimoEscaneo && (
        <div className="notificacion-flotante escaneo">
          📷 Escaneado: <strong>{ultimoEscaneo.lote}</strong> → {ultimoEscaneo.area}
        </div>
      )}

      {ultimoMovimiento && (
        <div className="notificacion-flotante movimiento">
          🔄 Movido: <strong>{ultimoMovimiento.lote}</strong> → {ultimoMovimiento.area}
        </div>
      )}

      {accionActual && (
        <div className="notificacion-flotante accion">
          👁️ <strong>{accionActual.data.lote}</strong> · {accionActual.data.cliente} · {accionActual.data.area} · {formatHoras(accionActual.data.horas)} · {accionActual.data.responsable}
        </div>
      )}

      {/* HEADER */}
      <header className="dashboard-header">
        <div className="header-left">
          <div className="header-icon">🚨</div>
          <div>
            <h1 className="header-titulo">
              Control de Atrasos · DEMO
              <span className="header-badge">⚠️ {atrasos.length} lotes atrasados</span>
            </h1>
            <div className="header-fecha">
              <span>📅</span>
              {tiempoActual.toLocaleDateString('es-ES', { 
                weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' 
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

          <button className="header-btn" onClick={() => setMostrarNotificaciones(!mostrarNotificaciones)} title="Notificaciones">
            ⚠️
            <span className="notificacion-badge">{atrasos.length}</span>
          </button>

          <div className="header-tiempo-real">
            <span className="punto-tiempo-real"></span>
            <span className="tiempo-real-texto">🟢 EN VIVO</span>
            <span className="reloj-digital">{tiempoActual.toLocaleTimeString()}</span>
          </div>
        </div>
      </header>

      {/* KPIs */}
      <div className="kpi-grid">
        <div className="kpi-card grave">
          <div className="kpi-header">
            <span className="kpi-icon">🔥</span>
            <span className="kpi-tendencia positivo">Crítico</span>
          </div>
          <div className="kpi-numero">{estadisticas.graves}</div>
          <div className="kpi-label">ATRASOS GRAVES (&gt;10 días)</div>
          <div className="kpi-footer">
            <span className="kpi-periodo critico">⛔ ATENCIÓN INMEDIATA</span>
          </div>
        </div>

        <div className="kpi-card medio">
          <div className="kpi-header">
            <span className="kpi-icon">⚠️</span>
            <span className="kpi-tendencia positivo">Alerta</span>
          </div>
          <div className="kpi-numero">{estadisticas.medios}</div>
          <div className="kpi-label">ATRASOS MEDIOS (6-10 días)</div>
          <div className="kpi-footer">
            <span className="kpi-periodo atencion">⚡ REQUIERE ATENCIÓN</span>
          </div>
        </div>

        <div className="kpi-card leve">
          <div className="kpi-header">
            <span className="kpi-icon">✅</span>
            <span className="kpi-tendencia negativo">Control</span>
          </div>
          <div className="kpi-numero">{estadisticas.leves}</div>
          <div className="kpi-label">ATRASOS LEVES (1.5-5 días)</div>
          <div className="kpi-footer">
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
            <span>{Math.round(estadisticas.horas)} horas acumuladas</span>
          </div>
        </div>

        <div className="kpi-card piezas">
          <div className="kpi-header">
            <span className="kpi-icon">📦</span>
            <span className="kpi-tendencia">Impacto</span>
          </div>
          <div className="kpi-numero">{estadisticas.piezas.toLocaleString()}</div>
          <div className="kpi-label">PIEZAS ATRASADAS</div>
          <div className="kpi-footer">
            <span className="kpi-periodo alto-impacto">🚫 ALTO IMPACTO</span>
          </div>
        </div>
      </div>

      {/* FILTROS */}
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
            <option value="Preparacion">⚙️ Preparación</option>
            <option value="Calidad">✅ Calidad</option>
            <option value="Logística">🚚 Logística</option>
          </select>

          <select className="filtro-select" value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)}>
            <option value="todos">⚪ Todos los niveles</option>
            <option value="GRAVE">🔥 Graves (&gt;10d)</option>
            <option value="MEDIO">⚠️ Medios (6-10d)</option>
            <option value="LEVE">✅ Leves (1.5-5d)</option>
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

      {/* TABLA */}
      <div className="tabla-container">
        <div className="tabla-toolbar">
          <div className="tabla-info">
            ⚠️ Mostrando {atrasosPaginados.length} de {atrasosFiltrados.length} lotes atrasados (más de 36 horas)
            {favoritos.length > 0 && <span className="favoritos-badge">⭐ {favoritos.length} favoritos</span>}
          </div>
          <div className="tabla-acciones">
            <button className="tabla-accion-btn" onClick={() => cargarLotes()}>🔄 Actualizar</button>
            <button className="tabla-accion-btn" onClick={() => setFavoritos([])}>🧹 Limpiar ⭐</button>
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
                <th>⏰ ATRASO</th>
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
                    <td>
                      <button className="favorito-btn" onClick={() => toggleFavorito(item.id)}>
                        {favoritos.includes(item.id) ? '⭐' : '☆'}
                      </button>
                    </td>
                    <td><strong>{item.lote}</strong></td>
                    <td>{item.cliente}</td>
                    <td>{item.area}</td>
                    <td className="numero">{item.piezas.toLocaleString()}</td>
                    <td>
                      <span className={`dias-badge ${item.dias > 10 ? 'critico' : item.dias > 5 ? 'moderado' : 'normal'}`}>
                        {formatHoras(item.horas)}
                      </span>
                    </td>
                    <td>
                      {item.prioridad === 'alta' ? '🔴 Alta' : item.prioridad === 'media' ? '🟡 Media' : '🟢 Baja'}
                    </td>
                    <td>
                      <span className={`estado-badge estado-${item.estado.toLowerCase()}`}>
                        {item.estado === 'GRAVE' ? '🔥' : item.estado === 'MEDIO' ? '⚠️' : '✅'} {item.estado}
                      </span>
                    </td>
                    <td>
                      <div className="progreso-container">
                        <div className="progreso-barra">
                          <div 
                            className={`progreso-llenado ${item.estado.toLowerCase()}`} 
                            style={{width: `${item.progreso}%`}}
                          ></div>
                        </div>
                        <span className="progreso-texto">{item.progreso}%</span>
                      </div>
                    </td>
                    <td>👤 {item.responsable}</td>
                    <td>
                      <div className="acciones-container">
                        <button className="accion-btn" onClick={() => verDetalles(item)} title="Ver detalles">👁️</button>
                        <button className="accion-btn" onClick={() => alert(`✏️ Demo: Editar ${item.lote}\nDisponible en versión completa`)} title="Editar">✏️</button>
                        <button className="accion-btn" onClick={() => marcarResuelto(item)} title="Resolver">✅</button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="11" className="empty-message">
                    {conectado ? '✅ No hay lotes con más de 36 horas de atraso con los filtros actuales' : '🔄 Conectando al servidor demo...'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {totalPaginas > 1 && (
          <div className="paginacion">
            <button className="paginacion-btn" onClick={() => setPaginaActual(p => Math.max(1, p - 1))} disabled={paginaActual === 1}>←</button>
            {[...Array(totalPaginas)].map((_, i) => (
              <button 
                key={i} 
                className={`paginacion-btn ${paginaActual === i + 1 ? 'activo' : ''}`} 
                onClick={() => setPaginaActual(i + 1)}
              >
                {i + 1}
              </button>
            ))}
            <button className="paginacion-btn" onClick={() => setPaginaActual(p => Math.min(totalPaginas, p + 1))} disabled={paginaActual === totalPaginas}>→</button>
          </div>
        )}
      </div>

      {/* FOOTER */}
      <footer className="dashboard-footer">
        <div className="footer-left">
          <div className="info-actualizacion">
            <span className={`punto-estado ${conectado ? 'activo' : ''}`}></span>
            <span>🎮 DEMO · Actualización cada 30s · Umbral: 36 horas</span>
          </div>
          <div className="stats-rapidas">
            <span className="stat-rapida">📊 {atrasosFiltrados.length} atrasos</span>
            <span className="stat-rapida">⭐ {favoritos.length} favoritos</span>
            <span className="stat-rapida">📅 {tiempoActual.toLocaleDateString()}</span>
            <span className="stat-rapida">🎯 {lotes.length} lotes totales</span>
          </div>
        </div>
        <div className="footer-right">
          <span className="total-registros">⚠️ Pág {paginaActual}/{totalPaginas}</span>
          <span className="version-info">🚨 TEGRA DEMO v3.0.0 · Modo Demostración</span>
        </div>
      </footer>
    </div>
  );
};

export default AtrasosDashboard;