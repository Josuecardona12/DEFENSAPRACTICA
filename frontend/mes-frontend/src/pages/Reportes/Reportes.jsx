import React, { useState, useEffect, useRef, useCallback } from "react";
import "./Reportes.css";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import { 
  Line, Bar, Doughnut, Pie, PolarArea, Radar 
} from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  RadialLinearScale,
  Title,
  Tooltip,
  Legend,
  Filler,
  Colors
} from 'chart.js';
import annotationPlugin from 'chartjs-plugin-annotation';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  RadialLinearScale,
  Title,
  Tooltip,
  Legend,
  Filler,
  Colors,
  annotationPlugin
);

// ============================================
// CONFIGURACIÓN - CORREGIDA
// ============================================
const API_URL = 'http://localhost:5001/api';
const WS_URL = 'ws://localhost:5002';

// ============================================
// CONFIGURACIÓN DE ÁREAS
// ============================================
const AREAS = [
  { value: "logistica", label: "Logística", icon: "🚚", color: "#10b981", codigo: "LOG-001" },
  { value: "plotter", label: "Plotter", icon: "🖨️", color: "#3b82f6", codigo: "PLT-017" },
  { value: "diseno", label: "Diseño", icon: "🎨", color: "#8b5cf6", codigo: "DIS-006" },
  { value: "rh", label: "RH", icon: "👥", color: "#ec4899", codigo: "RH-145" },
  { value: "fftt", label: "FFTT", icon: "🔬", color: "#f59e0b", codigo: "FFT-012" },
  { value: "sublimado", label: "Sublimado", icon: "🔥", color: "#06b6d4", codigo: "SUB-008" },
  { value: "calidad", label: "Calidad", icon: "✅", color: "#14b8a6", codigo: "CAL-004" },
  { value: "produccion", label: "Producción", icon: "⚙️", color: "#f43f5e", codigo: "PRO-023" },
  { value: "mantenimiento", label: "Mantenimiento", icon: "🔧", color: "#64748b", codigo: "MTN-012" },
  { value: "inventario", label: "Inventario", icon: "📦", color: "#a855f7", codigo: "INV-034" }
];

const AREA_MAP = {
  logistica: 1, plotter: 2, diseno: 3, rh: 4, fftt: 5, sublimado: 6, calidad: 7, produccion: 8, mantenimiento: 9, inventario: 10
};

const TIPOS_REPORTE = [
  { value: "excel", label: "Excel", icon: "📊", color: "#10b981", formato: "V134339/BV1012", extension: ".xlsx" },
  { value: "csv", label: "CSV", icon: "📃", color: "#f59e0b", formato: "V152489/IF3245", extension: ".csv" },
  { value: "json", label: "JSON", icon: "📋", color: "#3b82f6", formato: "V163478/IF4567", extension: ".json" }
];

const PRIORIDADES = [
  { value: "alta", label: "Alta", icon: "🔴", color: "#f97316" },
  { value: "media", label: "Media", icon: "🟡", color: "#f59e0b" },
  { value: "baja", label: "Baja", icon: "🟢", color: "#10b981" }
];

const ESTADOS = [
  { value: "completado", label: "Completado", icon: "✅", color: "#10b981" },
  { value: "en_proceso", label: "En Proceso", icon: "⚡", color: "#3b82f6" },
  { value: "pendiente", label: "Pendiente", icon: "⏳", color: "#f59e0b" }
];

export default function Reportes() {
  // ================ ESTADOS ================
  const [area, setArea] = useState("logistica");
  const [inicio, setInicio] = useState("");
  const [fin, setFin] = useState("");
  const [soloCriticos, setSoloCriticos] = useState(false);
  const [tipoReporte, setTipoReporte] = useState("excel");
  const [prioridad, setPrioridad] = useState("todas");
  const [estado, setEstado] = useState("todos");
  const [loading, setLoading] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [modoOscuro, setModoOscuro] = useState(false);
  const [conectado, setConectado] = useState(false);
  const [historialReportes, setHistorialReportes] = useState([]);
  const [datosGrafico, setDatosGrafico] = useState(null);
  const [vista, setVista] = useState("generador");
  const [notificaciones, setNotificaciones] = useState([]);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [filtrosAvanzados, setFiltrosAvanzados] = useState({
    responsable: "", cliente: "", producto: "", lote: ""
  });
  const [vistaGrafico, setVistaGrafico] = useState("linea");
  const [periodoGrafico, setPeriodoGrafico] = useState("mensual");
  const [metricasTiempoReal, setMetricasTiempoReal] = useState({
    produccionHoy: 0, eficiencia: 0, alertasActivas: 0, lotesEnProceso: 0, tiempoPromedio: 0, cumplimiento: 0
  });
  const [datosReporte, setDatosReporte] = useState([]);

  const wsRef = useRef(null);
  const mainContentRef = useRef(null);

  // ================ OBTENER MÉTRICAS REALES ================
  const obtenerMetricasReales = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/reportes/metricas-tiempo-real`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (data.success) {
        setMetricasTiempoReal(data.payload);
      }
    } catch (error) {
      console.error('Error obteniendo métricas:', error);
    }
  }, []);

  // ================ OBTENER DATOS PARA GRÁFICOS ================
  const obtenerDatosGrafico = useCallback(async () => {
    try {
      const tipo = vistaGrafico === 'linea' || vistaGrafico === 'barra' ? 'produccion' : 
                   vistaGrafico === 'doughnut' || vistaGrafico === 'pie' ? 'distribucion' : 'prioridades';
      const response = await fetch(`${API_URL}/reportes/graficos/${tipo}?area=${area}&periodo=${periodoGrafico}`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (data.success) {
        setDatosGrafico(data);
      }
    } catch (error) {
      console.error('Error obteniendo datos del gráfico:', error);
    }
  }, [area, periodoGrafico, vistaGrafico]);

  // ================ OBTENER DATOS DEL REPORTE ================
  const obtenerDatosReporte = useCallback(async () => {
    const areaId = AREA_MAP[area];
    if (!areaId) return;

    try {
      let url = `${API_URL}/reportes/json?area_id=${areaId}`;
      if (inicio && fin) url += `&fecha_inicio=${inicio}&fecha_fin=${fin}`;
      if (soloCriticos) url += `&criticos=true`;
      if (prioridad !== "todas") url += `&prioridad=${prioridad}`;
      if (estado !== "todos") url += `&estado=${estado}`;
      if (filtrosAvanzados.responsable) url += `&responsable=${encodeURIComponent(filtrosAvanzados.responsable)}`;
      if (filtrosAvanzados.cliente) url += `&cliente=${encodeURIComponent(filtrosAvanzados.cliente)}`;
      if (filtrosAvanzados.producto) url += `&producto=${encodeURIComponent(filtrosAvanzados.producto)}`;
      if (filtrosAvanzados.lote) url += `&lote=${encodeURIComponent(filtrosAvanzados.lote)}`;

      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (data.success && data.data) {
        setDatosReporte(data.data);
      }
    } catch (error) {
      console.error('Error obteniendo datos:', error);
    }
  }, [area, inicio, fin, soloCriticos, prioridad, estado, filtrosAvanzados]);

  // ================ CONEXIÓN WEBSOCKET ================
  useEffect(() => {
    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;
    
    ws.onopen = () => {
      setConectado(true);
      agregarNotificacion('✅ Conectado al servidor en tiempo real', 'exito');
    };
    
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'METRICAS_REALES') setMetricasTiempoReal(data.payload);
      } catch (error) {
        console.error('Error:', error);
      }
    };
    
    ws.onerror = () => {
      setConectado(false);
      agregarNotificacion('❌ Error de conexión', 'error');
    };
    
    ws.onclose = () => {
      setConectado(false);
    };
    
    return () => ws.close();
  }, []);

  // ================ EFECTOS ================
  useEffect(() => {
    obtenerMetricasReales();
    const interval = setInterval(obtenerMetricasReales, 10000);
    return () => clearInterval(interval);
  }, [obtenerMetricasReales]);

  useEffect(() => {
    obtenerDatosGrafico();
    obtenerDatosReporte();
  }, [obtenerDatosGrafico, obtenerDatosReporte]);

  useEffect(() => {
    const modoGuardado = localStorage.getItem('modoOscuroReportes') === 'true';
    setModoOscuro(modoGuardado);
  }, []);

  useEffect(() => {
    localStorage.setItem('modoOscuroReportes', modoOscuro);
  }, [modoOscuro]);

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

  const agregarNotificacion = (mensaje, tipo = 'info') => {
    const id = Date.now();
    setNotificaciones(prev => [...prev, { id, mensaje, tipo }]);
    setTimeout(() => {
      setNotificaciones(prev => prev.filter(n => n.id !== id));
    }, 3000);
  };

  const generarNombreArchivo = () => {
    const fecha = new Date();
    const año = fecha.getFullYear().toString().slice(-2);
    const mes = (fecha.getMonth() + 1).toString().padStart(2, '0');
    const dia = fecha.getDate().toString().padStart(2, '0');
    const hora = fecha.getHours().toString().padStart(2, '0');
    const minuto = fecha.getMinutes().toString().padStart(2, '0');
    const areaSel = AREAS.find(a => a.value === area);
    return `V${año}${mes}${dia}/IF${hora}${minuto}_${areaSel?.codigo || 'AREA'}`;
  };

  const generarReporte = async () => {
    if (!inicio || !fin) {
      setMensaje("❌ Selecciona ambas fechas.");
      return;
    }

    if (inicio > fin) {
      setMensaje("❌ La fecha inicio no puede ser mayor que la fecha fin.");
      return;
    }

    const areaId = AREA_MAP[area];
    if (!areaId) {
      setMensaje("❌ Área inválida.");
      return;
    }

    setLoading(true);
    setMensaje("");

    try {
      let url = `${API_URL}/reportes/${tipoReporte}?area_id=${areaId}&fecha_inicio=${inicio}&fecha_fin=${fin}`;
      if (soloCriticos) url += `&criticos=true`;
      if (prioridad !== "todas") url += `&prioridad=${prioridad}`;
      if (estado !== "todos") url += `&estado=${estado}`;
      if (filtrosAvanzados.responsable) url += `&responsable=${encodeURIComponent(filtrosAvanzados.responsable)}`;
      if (filtrosAvanzados.cliente) url += `&cliente=${encodeURIComponent(filtrosAvanzados.cliente)}`;
      if (filtrosAvanzados.producto) url += `&producto=${encodeURIComponent(filtrosAvanzados.producto)}`;
      if (filtrosAvanzados.lote) url += `&lote=${encodeURIComponent(filtrosAvanzados.lote)}`;

      const response = await fetch(url);
      if (!response.ok) throw new Error(`Error: ${response.status}`);

      const nombreArchivo = generarNombreArchivo();
      const tipoSel = TIPOS_REPORTE.find(t => t.value === tipoReporte);

      if (tipoReporte === "excel") {
        const data = await response.json();
        const ws = XLSX.utils.json_to_sheet(data.data || []);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Reporte");
        const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
        saveAs(new Blob([excelBuffer]), `${nombreArchivo}.xlsx`);
        agregarNotificacion(`✅ Reporte Excel generado: ${nombreArchivo}`, 'exito');
      } 
      else if (tipoReporte === "csv") {
        const text = await response.text();
        saveAs(new Blob([text], { type: 'text/csv' }), `${nombreArchivo}.csv`);
        agregarNotificacion(`✅ Reporte CSV generado: ${nombreArchivo}`, 'exito');
      }
      else if (tipoReporte === "json") {
        const data = await response.json();
        saveAs(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `${nombreArchivo}.json`);
        agregarNotificacion(`✅ Reporte JSON generado: ${nombreArchivo}`, 'exito');
      }

      const nuevoReporte = {
        id: Date.now(),
        area: AREAS.find(a => a.value === area)?.label,
        areaCodigo: AREAS.find(a => a.value === area)?.codigo,
        tipo: tipoReporte,
        tipoLabel: tipoSel?.label,
        fecha: new Date().toISOString(),
        inicio,
        fin,
        criticos: soloCriticos,
        prioridad,
        estado,
        nombreArchivo,
        formato: tipoSel?.formato
      };
      setHistorialReportes(prev => [nuevoReporte, ...prev].slice(0, 20));
      setMensaje("✅ Reporte generado exitosamente");

    } catch (error) {
      console.error(error);
      setMensaje(`❌ Error: ${error.message}`);
      agregarNotificacion(`❌ Error generando reporte`, 'error');
    } finally {
      setLoading(false);
    }
  };

  // ================ DATOS PARA GRÁFICOS ================
  const getChartData = () => {
    if (datosGrafico?.data && datosGrafico.data.length > 0) {
      return {
        labels: datosGrafico.data.map(d => d.periodo || d.area || d.prioridad),
        datasets: [{
          label: `${AREAS.find(a => a.value === area)?.label} - Producción`,
          data: datosGrafico.data.map(d => d.cantidad || d.progreso_promedio || 0),
          borderColor: AREAS.find(a => a.value === area)?.color || '#3b82f6',
          backgroundColor: `${AREAS.find(a => a.value === area)?.color}20`,
          fill: true,
          tension: 0.4
        }]
      };
    }
    return {
      labels: ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun'],
      datasets: [{
        label: `${AREAS.find(a => a.value === area)?.label} - Producción`,
        data: [0, 0, 0, 0, 0, 0],
        borderColor: AREAS.find(a => a.value === area)?.color || '#3b82f6',
        backgroundColor: `${AREAS.find(a => a.value === area)?.color}20`,
        fill: true
      }]
    };
  };

  const getDistribucionData = () => {
    if (datosGrafico?.data && datosGrafico.tipo === 'distribucion') {
      return {
        labels: datosGrafico.data.map(d => d.area),
        datasets: [{
          data: datosGrafico.data.map(d => d.cantidad),
          backgroundColor: datosGrafico.data.map((_, i) => AREAS[i % AREAS.length]?.color || '#3b82f6'),
          borderColor: '#ffffff',
          borderWidth: 2
        }]
      };
    }
    return {
      labels: AREAS.map(a => a.label),
      datasets: [{ data: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], backgroundColor: AREAS.map(a => a.color), borderColor: '#ffffff', borderWidth: 2 }]
    };
  };

  const getPrioridadData = () => {
    if (datosGrafico?.data && datosGrafico.tipo === 'prioridades') {
      return {
        labels: datosGrafico.data.map(d => d.prioridad),
        datasets: [{
          data: datosGrafico.data.map(d => d.cantidad),
          backgroundColor: datosGrafico.data.map(d => PRIORIDADES.find(p => p.value === d.prioridad)?.color || '#f59e0b'),
          borderColor: '#ffffff',
          borderWidth: 2
        }]
      };
    }
    return {
      labels: PRIORIDADES.map(p => p.label),
      datasets: [{ data: [0, 0, 0], backgroundColor: PRIORIDADES.map(p => p.color), borderColor: '#ffffff', borderWidth: 2 }]
    };
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { labels: { color: modoOscuro ? '#d1d5db' : '#374151' }, position: 'top' },
      tooltip: { backgroundColor: modoOscuro ? '#1f2937' : '#ffffff', titleColor: modoOscuro ? '#f3f4f6' : '#111827' }
    },
    scales: {
      y: { grid: { color: modoOscuro ? 'rgba(75, 85, 99, 0.2)' : 'rgba(0, 0, 0, 0.05)' }, beginAtZero: true },
      x: { grid: { display: false } }
    }
  };

  return (
    <div className={`reportes-ultra ${modoOscuro ? 'dark-mode' : ''}`} ref={mainContentRef}>
      
      <header className="reportes-header">
        <div className="header-content">
          <div className="header-left">
            <div className="logo-wrapper">
              <div className="logo-icon">📊</div>
              <div className="logo-text">
                <h1 className="logo-title">REPORTES <span className="logo-badge">ULTRA</span></h1>
              </div>
            </div>
            <div className="header-metrics">
              <div className="header-metric"><span className="metric-label">Hoy</span><span className="metric-value">{metricasTiempoReal.produccionHoy}</span></div>
              <div className="header-metric"><span className="metric-label">Eficiencia</span><span className="metric-value">{metricasTiempoReal.eficiencia}%</span></div>
              <div className="header-metric alerta"><span className="metric-label">Alertas</span><span className="metric-value">{metricasTiempoReal.alertasActivas}</span></div>
            </div>
          </div>
          <div className="header-right">
            <div className={`connection-badge ${conectado ? 'online' : 'offline'}`}>
              <span className="connection-dot"></span>
              <span>{conectado ? '🟢 EN VIVO' : '🔴 OFFLINE'}</span>
            </div>
            <button className="theme-toggle" onClick={() => setModoOscuro(!modoOscuro)}>
              {modoOscuro ? '☀️' : '🌙'}
            </button>
          </div>
        </div>
        <div className="reportes-tabs">
          {['generador', 'visualizador', 'historial'].map(tab => (
            <button key={tab} className={`tab-btn ${vista === tab ? 'active' : ''}`} onClick={() => setVista(tab)}>
              {tab === 'generador' && '⚙️ Generador'}
              {tab === 'visualizador' && '📈 Visualizador'}
              {tab === 'historial' && '📜 Historial'}
            </button>
          ))}
        </div>
      </header>

      <div className="notificaciones-flotantes">
        {notificaciones.map(notif => (
          <div key={notif.id} className={`notif-flotante ${notif.tipo}`}>
            {notif.tipo === 'exito' ? '✅' : notif.tipo === 'error' ? '❌' : 'ℹ️'} {notif.mensaje}
          </div>
        ))}
      </div>

      <div className="reportes-content">
        
        {vista === 'generador' && (
          <div className="generador-container">
            <div className="generador-card">
              <h2 className="card-title">⚙️ Generador de Reportes</h2>
              <div className="form-grid">
                <div className="form-group">
                  <label>📍 Área de Trabajo</label>
                  <div className="area-selector">
                    {AREAS.map(a => (
                      <button key={a.value} className={`area-btn ${area === a.value ? 'active' : ''}`} onClick={() => setArea(a.value)} style={{ borderColor: a.color }}>
                        <span className="area-icon">{a.icon}</span>
                        <span className="area-label">{a.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group"><label>📅 Fecha Inicio</label><input type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} className="premium-input" /></div>
                  <div className="form-group"><label>📅 Fecha Fin</label><input type="date" value={fin} onChange={(e) => setFin(e.target.value)} className="premium-input" /></div>
                </div>

                <div className="form-group">
                  <label>📊 Tipo de Reporte</label>
                  <div className="tipo-selector">
                    {TIPOS_REPORTE.map(t => (
                      <button key={t.value} className={`tipo-btn ${tipoReporte === t.value ? 'active' : ''}`} onClick={() => setTipoReporte(t.value)} style={{ backgroundColor: t.color + '20', color: t.color }}>
                        {t.icon} {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group"><label>🎯 Prioridad</label><select value={prioridad} onChange={(e) => setPrioridad(e.target.value)} className="premium-select"><option value="todas">Todas</option>{PRIORIDADES.map(p => <option key={p.value} value={p.value}>{p.icon} {p.label}</option>)}</select></div>
                  <div className="form-group"><label>⚡ Estado</label><select value={estado} onChange={(e) => setEstado(e.target.value)} className="premium-select"><option value="todos">Todos</option>{ESTADOS.map(e => <option key={e.value} value={e.value}>{e.icon} {e.label}</option>)}</select></div>
                </div>

                <div className="checkbox-group">
                  <label><input type="checkbox" checked={soloCriticos} onChange={(e) => setSoloCriticos(e.target.checked)} /> Solo registros críticos 🚨</label>
                </div>

                <button className="btn-generar-premium" onClick={generarReporte} disabled={loading}>
                  {loading ? '⏳ Generando...' : '📥 Generar Reporte'}
                </button>

                {mensaje && <div className={`mensaje-alerta ${mensaje.includes('✅') ? 'exito' : 'error'}`}>{mensaje}</div>}
              </div>
            </div>

            <div className="preview-card">
              <h3>👁️ Vista Previa</h3>
              <div className="preview-content">
                <div className="preview-item"><span>Área:</span><span>{AREAS.find(a => a.value === area)?.icon} {AREAS.find(a => a.value === area)?.label}</span></div>
                <div className="preview-item"><span>Período:</span><span>{inicio || '?'} → {fin || '?'}</span></div>
                <div className="preview-item"><span>Tipo:</span><span>{TIPOS_REPORTE.find(t => t.value === tipoReporte)?.icon} {TIPOS_REPORTE.find(t => t.value === tipoReporte)?.label}</span></div>
                <div className="preview-item total"><span>Total registros:</span><span>{datosReporte.length}</span></div>
              </div>
            </div>
          </div>
        )}

        {vista === 'visualizador' && (
          <div className="visualizador-container">
            <div className="visualizador-header">
              <h2>📈 Visualizador de Datos</h2>
              <div className="visualizador-controles">
                <select value={vistaGrafico} onChange={(e) => setVistaGrafico(e.target.value)}>
                  <option value="linea">📈 Línea</option><option value="barra">📊 Barras</option>
                  <option value="doughnut">🍩 Doughnut</option><option value="pie">🥧 Pastel</option>
                  <option value="radar">📡 Radar</option><option value="polar">🌐 Polar</option>
                </select>
                <select value={periodoGrafico} onChange={(e) => setPeriodoGrafico(e.target.value)}>
                  <option value="dia">📅 Por día</option><option value="semana">📆 Por semana</option>
                  <option value="mes">📊 Por mes</option><option value="anual">📈 Anual</option>
                </select>
              </div>
            </div>
            <div className="graficos-grid">
              <div className="grafico-card principal">
                <div className="grafico-header"><h3>{AREAS.find(a => a.value === area)?.label} - Producción</h3></div>
                <div className="grafico-contenedor">
                  {vistaGrafico === 'linea' && <Line data={getChartData()} options={chartOptions} />}
                  {vistaGrafico === 'barra' && <Bar data={getChartData()} options={chartOptions} />}
                  {vistaGrafico === 'doughnut' && <Doughnut data={getDistribucionData()} options={{...chartOptions, cutout: '60%'}} />}
                  {vistaGrafico === 'pie' && <Pie data={getDistribucionData()} options={chartOptions} />}
                  {vistaGrafico === 'radar' && <Radar data={getPrioridadData()} options={chartOptions} />}
                  {vistaGrafico === 'polar' && <PolarArea data={getPrioridadData()} options={chartOptions} />}
                </div>
              </div>
              <div className="metricas-card">
                <h3>📊 Métricas en Tiempo Real</h3>
                <div className="metricas-grid">
                  <div className="metrica-item"><span>Producción Hoy</span><span className="metrica-valor">{metricasTiempoReal.produccionHoy}</span></div>
                  <div className="metrica-item"><span>Eficiencia</span><span className="metrica-valor">{metricasTiempoReal.eficiencia}%</span></div>
                  <div className="metrica-item"><span>Alertas</span><span className="metrica-valor">{metricasTiempoReal.alertasActivas}</span></div>
                  <div className="metrica-item"><span>Lotes Activos</span><span className="metrica-valor">{metricasTiempoReal.lotesEnProceso}</span></div>
                  <div className="metrica-item"><span>Tiempo Promedio</span><span className="metrica-valor">{metricasTiempoReal.tiempoPromedio} min</span></div>
                  <div className="metrica-item"><span>Cumplimiento</span><span className="metrica-valor">{metricasTiempoReal.cumplimiento}%</span></div>
                </div>
              </div>
            </div>
          </div>
        )}

        {vista === 'historial' && (
          <div className="historial-container">
            <div className="historial-header"><h2>📜 Historial de Reportes</h2><button className="limpiar-btn" onClick={() => setHistorialReportes([])}>🗑️ Limpiar</button></div>
            {historialReportes.length === 0 ? (
              <div className="empty-state"><div className="empty-icon">📭</div><h3>No hay reportes</h3><button onClick={() => setVista('generador')}>Generar primer reporte</button></div>
            ) : (
              <div className="historial-lista">
                {historialReportes.map(reporte => (
                  <div key={reporte.id} className="historial-item">
                    <div className="item-icon">{reporte.tipo === 'excel' ? '📊' : reporte.tipo === 'csv' ? '📃' : '📋'}</div>
                    <div className="item-info">
                      <div className="item-titulo"><span>{reporte.area}</span><span className="item-codigo">{reporte.areaCodigo}</span></div>
                      <div className="item-detalles">{new Date(reporte.fecha).toLocaleString()} | {reporte.inicio} → {reporte.fin}</div>
                      <div className="item-archivo">{reporte.nombreArchivo}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <button className={`scroll-top ${showScrollTop ? 'visible' : ''}`} onClick={scrollToTop}>↑</button>
    </div>
  );
}