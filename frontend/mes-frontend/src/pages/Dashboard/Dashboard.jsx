import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import './Dashboard.css';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  Filler,
  RadialLinearScale
} from 'chart.js';
import { Line, Bar, Doughnut, Radar } from 'react-chartjs-2';

// Registrar componentes de Chart.js
ChartJS.register(
  CategoryScale, LinearScale, PointElement, LineElement,
  BarElement, Title, Tooltip, Legend, ArcElement, Filler, RadialLinearScale
);

// ============================================
// DATOS DEMO COMPLETOS
// ============================================
const DATOS_DEMO = {
  lotes: [
    { id: 1, codigo: 'LOT-001', producto: 'Camiseta Premium Algodón', areaActual: 'Sublimado', estado: 'completado', prioridad: 'alta', cantidad: 250, progreso: 100, fechaInicio: '2026-05-12T06:30:00', resultadoInspeccion: 'APROBADO', tiempo_real: 45, cliente: 'Moda Sport SA' },
    { id: 2, codigo: 'LOT-002', producto: 'Taza Cerámica 11oz', areaActual: 'Sublimado', estado: 'completado', prioridad: 'media', cantidad: 500, progreso: 100, fechaInicio: '2026-05-12T07:15:00', resultadoInspeccion: 'APROBADO', tiempo_real: 55, cliente: 'Regalos Express' },
    { id: 3, codigo: 'LOT-003', producto: 'Lona Publicitaria 3x2m', areaActual: 'Plotter', estado: 'en_proceso', prioridad: 'alta', cantidad: 12, progreso: 65, fechaInicio: '2026-05-10T14:00:00', resultadoInspeccion: null, tiempo_real: 120, cliente: 'Eventos del Norte' },
    { id: 4, codigo: 'LOT-004', producto: 'Gorra Trucker Bordada', areaActual: 'Diseño', estado: 'pendiente', prioridad: 'alta', cantidad: 320, progreso: 10, fechaInicio: '2026-05-09T08:00:00', resultadoInspeccion: null, tiempo_real: 0, cliente: 'Promociones MX' },
    { id: 5, codigo: 'LOT-005', producto: 'Playera Dry-Fit Running', areaActual: 'Sublimado', estado: 'completado', prioridad: 'media', cantidad: 180, progreso: 100, fechaInicio: '2026-05-11T16:00:00', resultadoInspeccion: 'APROBADO', tiempo_real: 40, cliente: 'Deportes Total' },
    { id: 6, codigo: 'LOT-006', producto: 'Mousepad Gaming 90x40', areaActual: 'Plotter', estado: 'en_proceso', prioridad: 'baja', cantidad: 750, progreso: 45, fechaInicio: '2026-05-11T09:30:00', resultadoInspeccion: null, tiempo_real: 35, cliente: 'TechGear Inc' },
    { id: 7, codigo: 'LOT-007', producto: 'Calendario Corporativo 2026', areaActual: 'Diseño', estado: 'completado', prioridad: 'media', cantidad: 200, progreso: 100, fechaInicio: '2026-05-11T11:00:00', resultadoInspeccion: 'APROBADO', tiempo_real: 50, cliente: 'Corporativo Global' },
    { id: 8, codigo: 'LOT-008', producto: 'Termo Acero 750ml', areaActual: 'Sublimado', estado: 'pendiente', prioridad: 'alta', cantidad: 430, progreso: 0, fechaInicio: '2026-05-10T06:00:00', resultadoInspeccion: null, tiempo_real: 0, cliente: 'Brindes Empresariales' },
    { id: 9, codigo: 'LOT-009', producto: 'Bandera Nacional 150x90', areaActual: 'Plotter', estado: 'completado', prioridad: 'baja', cantidad: 95, progreso: 100, fechaInicio: '2026-05-11T13:00:00', resultadoInspeccion: 'RECHAZADO', tiempo_real: 70, cliente: 'Gobierno Municipal' },
    { id: 10, codigo: 'LOT-010', producto: 'Puzzle Personalizado 1000pz', areaActual: 'Plotter', estado: 'en_proceso', prioridad: 'media', cantidad: 310, progreso: 55, fechaInicio: '2026-05-10T10:00:00', resultadoInspeccion: null, tiempo_real: 60, cliente: 'Juguetes Didácticos' },
    { id: 11, codigo: 'LOT-011', producto: 'Cojín Decorativo 45x45', areaActual: 'Sublimado', estado: 'pendiente', prioridad: 'alta', cantidad: 165, progreso: 0, fechaInicio: '2026-05-09T15:00:00', resultadoInspeccion: null, tiempo_real: 0, cliente: 'Home Decor SA' },
    { id: 12, codigo: 'LOT-012', producto: 'Delantal Chef Profesional', areaActual: 'Diseño', estado: 'en_proceso', prioridad: 'media', cantidad: 280, progreso: 35, fechaInicio: '2026-05-11T07:30:00', resultadoInspeccion: 'APROBADO', tiempo_real: 25, cliente: 'Restaurantes Unidos' },
    { id: 13, codigo: 'LOT-013', producto: 'Vaso Cervecero 500ml', areaActual: 'Sublimado', estado: 'completado', prioridad: 'alta', cantidad: 600, progreso: 100, fechaInicio: '2026-05-12T05:00:00', resultadoInspeccion: 'APROBADO', tiempo_real: 38, cliente: 'Cervecería Artesanal' },
    { id: 14, codigo: 'LOT-014', producto: 'Vinil Adhesivo Corte', areaActual: 'Plotter', estado: 'en_proceso', prioridad: 'media', cantidad: 1500, progreso: 70, fechaInicio: '2026-05-11T14:30:00', resultadoInspeccion: null, tiempo_real: 45, cliente: 'Señalética Vial' },
    { id: 15, codigo: 'LOT-015', producto: 'Almohada Memory Foam', areaActual: 'Diseño', estado: 'pendiente', prioridad: 'baja', cantidad: 88, progreso: 5, fechaInicio: '2026-05-12T08:00:00', resultadoInspeccion: null, tiempo_real: 0, cliente: 'Descanso Total' },
  ],
  maquinas: [
    { id: 1, codigo: 'SUB-01', nombre: 'Sublimadora HP Stitch S1000', estado: 'disponible', eficiencia: 94, velocidad: 1850, lote_actual: null, tipo: 'sublimado' },
    { id: 2, codigo: 'SUB-02', nombre: 'Sublimadora HP Stitch S500', estado: 'ocupada', eficiencia: 87, velocidad: 1720, lote_actual: 'LOT-001', tipo: 'sublimado' },
    { id: 3, codigo: 'PLT-01', nombre: 'Plotter HP Latex 365', estado: 'disponible', eficiencia: 91, velocidad: 1250, lote_actual: null, tipo: 'plotter' },
    { id: 4, codigo: 'PLT-02', nombre: 'Plotter HP Latex 315', estado: 'ocupada', eficiencia: 78, velocidad: 1180, lote_actual: 'LOT-003', tipo: 'plotter' },
    { id: 5, codigo: 'PLT-03', nombre: 'Plotter Epson SureColor S80', estado: 'disponible', eficiencia: 96, velocidad: 1320, lote_actual: null, tipo: 'plotter' },
    { id: 6, codigo: 'SUB-03', nombre: 'Sublimadora Epson F570', estado: 'ocupada', eficiencia: 82, velocidad: 1650, lote_actual: 'LOT-005', tipo: 'sublimado' },
    { id: 7, codigo: 'PLT-04', nombre: 'Plotter Roland TrueVIS VG3', estado: 'disponible', eficiencia: 88, velocidad: 1150, lote_actual: null, tipo: 'plotter' },
    { id: 8, codigo: 'SUB-04', nombre: 'Sublimadora Roland Texart RT-640', estado: 'disponible', eficiencia: 89, velocidad: 1780, lote_actual: null, tipo: 'sublimado' },
  ]
};

const Dashboard = () => {
  // Estados
  const [tiempoReal, setTiempoReal] = useState(new Date());
  const [periodo, setPeriodo] = useState('semana');
  const [modoOscuro, setModoOscuro] = useState(false);
  const [showNotificaciones, setShowNotificaciones] = useState(false);
  const [ultimoMovimiento, setUltimoMovimiento] = useState(null);
  const [loading, setLoading] = useState(true);
  const [animatedValues, setAnimatedValues] = useState({});
  const [graficaExpandida, setGraficaExpandida] = useState(null);

  const mainContentRef = useRef(null);

  // ============================================
  // MÉTRICAS CALCULADAS
  // ============================================
  const metricas = useMemo(() => {
    const ahora = new Date();
    const lotes = DATOS_DEMO.lotes;
    
    const produccionTotal = lotes.reduce((acc, l) => acc + l.cantidad, 0);
    const produccionHoy = lotes
      .filter(l => new Date(l.fechaInicio).toDateString() === ahora.toDateString())
      .reduce((acc, l) => acc + l.cantidad, 0);
    const produccionSemana = lotes
      .filter(l => (ahora - new Date(l.fechaInicio)) / 86400000 <= 7)
      .reduce((acc, l) => acc + l.cantidad, 0);

    const lotesActivos = lotes.filter(l => l.estado !== 'completado').length;
    const lotesCompletados = lotes.filter(l => l.estado === 'completado').length;
    const lotesPendientes = lotes.filter(l => l.estado === 'pendiente').length;
    const lotesCriticos = lotes.filter(l => l.prioridad === 'alta' && l.estado !== 'completado').length;

    const lotesRetrasados = lotes.filter(l => {
      if (l.estado === 'completado') return false;
      return (ahora - new Date(l.fechaInicio)) / 3600000 > 36;
    });
    const piezasAtrasadas = lotesRetrasados.reduce((acc, l) => acc + l.cantidad, 0);

    const lotesInspeccionados = lotes.filter(l => l.resultadoInspeccion).length;
    const lotesAprobados = lotes.filter(l => l.resultadoInspeccion === 'APROBADO').length;
    const indiceCalidad = lotesInspeccionados > 0 ? Math.round((lotesAprobados / lotesInspeccionados) * 100) : 92;

    const tiempoTotal = lotes.filter(l => l.estado === 'completado').reduce((acc, l) => acc + l.tiempo_real, 0);
    const tiempoPromedio = lotesCompletados > 0 ? Math.round(tiempoTotal / lotesCompletados) : 45;
    const eficienciaGlobal = (lotesCompletados + lotesActivos) > 0
      ? Math.round((lotesCompletados / (lotesCompletados + lotesActivos)) * 100)
      : 67;
    const tasaFinalizacion = eficienciaGlobal;

    return {
      produccion: { hoy: produccionHoy, semana: produccionSemana, total: produccionTotal, progreso: Math.min(100, Math.round((produccionHoy / 500) * 100)) },
      calidad: { indice: indiceCalidad, aprobados: lotesAprobados, inspeccionados: lotesInspeccionados },
      eficiencia: { global: eficienciaGlobal, tiempoPromedio },
      lotes: { activos: lotesActivos, completados: lotesCompletados, pendientes: lotesPendientes, criticos: lotesCriticos, retrasados: lotesRetrasados.length, tasaFinalizacion, piezasAtrasadas, piezasTotales: produccionTotal }
    };
  }, []);

  // ============================================
  // ANIMACIÓN DE NÚMEROS
  // ============================================
  useEffect(() => {
    if (!loading) {
      const animar = (key, end, dur = 1500) => {
        const start = performance.now();
        const step = (t) => {
          const p = Math.min((t - start) / dur, 1);
          setAnimatedValues(prev => ({ ...prev, [key]: Math.floor(end * (1 - Math.pow(1 - p, 3))) }));
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      };
      animar('produccionTotal', metricas.produccion.total, 1800);
      animar('produccionHoy', metricas.produccion.hoy, 1500);
      animar('calidad', metricas.calidad.indice, 1600);
      animar('eficiencia', metricas.eficiencia.global, 1400);
      animar('lotes', metricas.lotes.activos, 1200);
      animar('retrasados', metricas.lotes.retrasados, 1300);
      animar('piezasAtrasadas', metricas.lotes.piezasAtrasadas, 1500);
    }
  }, [loading, metricas]);

  // ============================================
  // EFECTOS INICIALES
  // ============================================
  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 1000);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const reloj = setInterval(() => setTiempoReal(new Date()), 1000);
    return () => clearInterval(reloj);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      const lote = DATOS_DEMO.lotes[Math.floor(Math.random() * DATOS_DEMO.lotes.length)];
      const areas = ['Sublimado', 'Plotter', 'Diseño', 'Calidad', 'Almacén'];
      setUltimoMovimiento({ lote: lote.codigo, area: areas[Math.floor(Math.random() * areas.length)] });
      setTimeout(() => setUltimoMovimiento(null), 3000);
    }, 12000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    setModoOscuro(localStorage.getItem('modoOscuroDashboard') === 'true');
  }, []);

  useEffect(() => {
    localStorage.setItem('modoOscuroDashboard', modoOscuro);
    document.documentElement.setAttribute('data-theme', modoOscuro ? 'dark' : 'light');
  }, [modoOscuro]);

  // ============================================
  // DATOS PARA GRÁFICAS
  // ============================================
  const chartData = useMemo(() => ({
    linea: {
      labels: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'],
      datasets: [
        {
          label: 'Producción',
          data: [2450, 3180, 1920, 2850, 3600, 1580, 820],
          borderColor: '#3b82f6',
          backgroundColor: 'rgba(59,130,246,0.1)',
          tension: 0.4, fill: true,
          pointBackgroundColor: '#3b82f6',
          pointBorderColor: '#fff',
          pointRadius: 6,
          pointHoverRadius: 9,
          borderWidth: 3,
        },
        {
          label: 'Meta',
          data: [2000, 2000, 2000, 2000, 2000, 1500, 1000],
          borderColor: '#f59e0b',
          borderDash: [8, 4],
          backgroundColor: 'transparent',
          tension: 0.3, pointRadius: 0,
          borderWidth: 2,
        }
      ]
    },
    barras: {
      labels: ['06:00','07:00','08:00','09:00','10:00','11:00','12:00','13:00','14:00','15:00','16:00','17:00'],
      datasets: [
        {
          label: 'Piezas',
          data: [125, 280, 450, 620, 380, 510, 210, 340, 580, 490, 650, 180],
          backgroundColor: [
            'rgba(59,130,246,0.7)', 'rgba(59,130,246,0.75)', 'rgba(59,130,246,0.8)',
            'rgba(16,185,129,0.7)', 'rgba(16,185,129,0.75)', 'rgba(16,185,129,0.8)',
            'rgba(245,158,11,0.7)', 'rgba(245,158,11,0.75)', 'rgba(245,158,11,0.8)',
            'rgba(139,92,246,0.7)', 'rgba(139,92,246,0.75)', 'rgba(139,92,246,0.8)',
          ],
          borderRadius: 10,
          borderSkipped: false,
        },
        {
          label: 'Meta',
          data: [150, 150, 200, 200, 200, 200, 150, 150, 200, 200, 200, 150],
          backgroundColor: 'rgba(239,68,68,0.4)',
          borderRadius: 10,
          borderSkipped: false,
        }
      ]
    },
    dona: {
      labels: ['Sublimado', 'Plotter', 'Diseño'],
      datasets: [{
        data: [
          DATOS_DEMO.lotes.filter(l => l.areaActual === 'Sublimado').length,
          DATOS_DEMO.lotes.filter(l => l.areaActual === 'Plotter').length,
          DATOS_DEMO.lotes.filter(l => l.areaActual === 'Diseño').length,
        ],
        backgroundColor: ['#3b82f6', '#10b981', '#f59e0b'],
        borderWidth: 3,
        borderColor: modoOscuro ? '#1e293b' : '#ffffff',
        hoverBorderColor: '#6366f1',
        cutout: '60%',
      }]
    },
    radar: {
      labels: ['Producción', 'Calidad', 'Eficiencia', 'Entrega', 'Cumplimiento'],
      datasets: [
        {
          label: 'Actual',
          data: [metricas.produccion.progreso, metricas.calidad.indice, metricas.eficiencia.global, metricas.lotes.tasaFinalizacion, 88],
          backgroundColor: 'rgba(59,130,246,0.2)',
          borderColor: '#3b82f6',
          borderWidth: 3,
          pointBackgroundColor: '#3b82f6',
          pointBorderColor: '#fff',
          pointRadius: 6,
          pointHoverRadius: 9,
        },
        {
          label: 'Meta',
          data: [85, 95, 90, 85, 90],
          backgroundColor: 'rgba(245,158,11,0.08)',
          borderColor: '#f59e0b',
          borderWidth: 2,
          borderDash: [6, 4],
          pointRadius: 0,
        }
      ]
    }
  }), [metricas, modoOscuro]);

  // ============================================
  // OPCIONES DE GRÁFICAS
  // ============================================
  const chartOptions = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: {
        position: 'top',
        labels: {
          usePointStyle: true,
          pointStyleWidth: 12,
          padding: 25,
          font: { size: 12, family: "'Inter', sans-serif" },
          color: modoOscuro ? '#cbd5e1' : '#475569'
        }
      },
      tooltip: {
        backgroundColor: modoOscuro ? '#1e293b' : '#0f172a',
        titleColor: '#f1f5f9',
        bodyColor: '#cbd5e1',
        padding: 14,
        cornerRadius: 10,
        displayColors: true,
        boxPadding: 6,
      }
    },
    scales: {
      y: {
        beginAtZero: true,
        grid: { color: modoOscuro ? 'rgba(51,65,85,0.5)' : 'rgba(226,232,240,0.8)' },
        ticks: { color: modoOscuro ? '#94a3b8' : '#64748b', font: { size: 11 } }
      },
      x: {
        grid: { display: false },
        ticks: { color: modoOscuro ? '#94a3b8' : '#64748b', font: { size: 11 } }
      }
    },
    animation: { duration: 1500, easing: 'easeInOutQuart' }
  }), [modoOscuro]);

  const donaOptions = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    cutout: '60%',
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          usePointStyle: true,
          pointStyleWidth: 12,
          padding: 20,
          font: { size: 12 },
          color: modoOscuro ? '#cbd5e1' : '#475569'
        }
      },
      tooltip: {
        callbacks: {
          label: (ctx) => ` ${ctx.label}: ${ctx.raw} lotes (${Math.round((ctx.raw / DATOS_DEMO.lotes.length) * 100)}%)`
        }
      }
    },
    animation: { animateRotate: true, duration: 1500 }
  }), [modoOscuro]);

  const radarOptions = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        labels: {
          usePointStyle: true,
          padding: 20,
          font: { size: 12 },
          color: modoOscuro ? '#cbd5e1' : '#475569'
        }
      }
    },
    scales: {
      r: {
        beginAtZero: true,
        max: 100,
        ticks: { stepSize: 20, showLabelBackdrop: false, color: modoOscuro ? '#94a3b8' : '#64748b' },
        grid: { color: modoOscuro ? 'rgba(51,65,85,0.5)' : 'rgba(226,232,240,0.8)' },
        pointLabels: { font: { size: 12 }, color: modoOscuro ? '#cbd5e1' : '#475569' }
      }
    }
  }), [modoOscuro]);

  // ============================================
  // LOTES RECIENTES
  // ============================================
  const lotesRecientes = useMemo(() => 
    [...DATOS_DEMO.lotes]
      .sort((a, b) => new Date(b.fechaInicio) - new Date(a.fechaInicio))
      .map(l => ({
        ...l,
        horasAtraso: l.estado !== 'completado' 
          ? Math.floor((new Date() - new Date(l.fechaInicio)) / 3600000) 
          : 0
      })),
    []
  );

  // ============================================
  // ALERTAS
  // ============================================
  const alertas = useMemo(() => [
    metricas.lotes.retrasados > 0 && {
      id: 1,
      mensaje: `${metricas.lotes.retrasados} lotes con retraso > 36h (${metricas.lotes.piezasAtrasadas.toLocaleString()} piezas)`,
      tipo: 'critica'
    },
    metricas.lotes.criticos > 0 && {
      id: 2,
      mensaje: `${metricas.lotes.criticos} lotes de alta prioridad pendientes`,
      tipo: 'warning'
    },
    { id: 3, mensaje: `Índice de calidad: ${metricas.calidad.indice}%`, tipo: 'success' },
  ].filter(Boolean), [metricas]);

  // ============================================
  // LOADING
  // ============================================
  if (loading) {
    return (
      <div style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        justifyContent: 'center', height: '100vh', background: modoOscuro ? '#0f172a' : '#f8fafc',
        fontFamily: "'Inter', sans-serif"
      }}>
        <div className="loading-spinner"></div>
        <p style={{ color: '#94a3b8', marginTop: '20px', fontSize: '16px' }}>
          Cargando panel de control...
        </p>
      </div>
    );
  }

  // ============================================
  // RENDER
  // ============================================
  return (
    <div 
      className={`dashboard-container ${modoOscuro ? 'dark' : 'light'}`}
      ref={mainContentRef}
      style={{
        minHeight: '100vh',
        background: modoOscuro 
          ? 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)' 
          : 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)',
        padding: '24px',
        fontFamily: "'Inter', system-ui, sans-serif",
        transition: 'all 0.3s ease'
      }}
    >
      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'Inter', system-ui, sans-serif; }
        .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 20px; margin-bottom: 24px; }
        .kpi-card {
          background: ${modoOscuro ? 'rgba(30,41,59,0.9)' : 'rgba(255,255,255,0.95)'};
          backdrop-filter: blur(12px);
          border-radius: 16px;
          padding: 24px;
          border: 1px solid ${modoOscuro ? 'rgba(51,65,85,0.5)' : 'rgba(226,232,240,0.8)'};
          transition: all 0.3s ease;
          position: relative;
          overflow: hidden;
        }
        .kpi-card::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 3px;
          background: linear-gradient(90deg, #3b82f6, #8b5cf6);
        }
        .kpi-card:hover { transform: translateY(-4px); box-shadow: 0 20px 40px rgba(0,0,0,0.15); }
        .kpi-label { font-size: 13px; color: ${modoOscuro ? '#94a3b8' : '#64748b'}; margin-bottom: 12px; font-weight: 500; }
        .kpi-value-container { display: flex; align-items: baseline; gap: 8px; margin-bottom: 16px; }
        .kpi-number { font-size: 42px; font-weight: 800; color: ${modoOscuro ? '#f1f5f9' : '#0f172a'}; line-height: 1; }
        .kpi-unit { font-size: 14px; color: ${modoOscuro ? '#94a3b8' : '#64748b'}; font-weight: 500; }
        .kpi-progress-bar {
          height: 8px;
          background: ${modoOscuro ? 'rgba(51,65,85,0.5)' : 'rgba(226,232,240,0.8)'};
          border-radius: 10px;
          overflow: hidden;
          margin-bottom: 12px;
        }
        .kpi-progress-fill {
          height: 100%;
          border-radius: 10px;
          transition: width 1.5s ease;
          background: linear-gradient(90deg, #3b82f6, #8b5cf6);
        }
        .kpi-footer-info { display: flex; flex-wrap: wrap; gap: 12px; font-size: 12px; color: ${modoOscuro ? '#94a3b8' : '#64748b'}; }
        
        .charts-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(450px, 1fr)); gap: 20px; margin-bottom: 24px; }
        .chart-card {
          background: ${modoOscuro ? 'rgba(30,41,59,0.9)' : 'rgba(255,255,255,0.95)'};
          backdrop-filter: blur(12px);
          border-radius: 16px;
          padding: 24px;
          border: 1px solid ${modoOscuro ? 'rgba(51,65,85,0.5)' : 'rgba(226,232,240,0.8)'};
          cursor: pointer;
          transition: all 0.3s ease;
        }
        .chart-card:hover { box-shadow: 0 20px 40px rgba(0,0,0,0.15); transform: translateY(-2px); }
        .chart-title { font-size: 16px; font-weight: 600; margin-bottom: 8px; color: ${modoOscuro ? '#f1f5f9' : '#0f172a'}; display: flex; justify-content: space-between; align-items: center; }
        .chart-subtitle { font-size: 12px; color: #94a3b8; margin-bottom: 16px; }
        .chart-body { height: 320px; }
        .chart-body-sm { height: 180px; }
        
        .tables-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(450px, 1fr)); gap: 20px; margin-bottom: 24px; }
        .table-card {
          background: ${modoOscuro ? 'rgba(30,41,59,0.9)' : 'rgba(255,255,255,0.95)'};
          border-radius: 16px;
          padding: 24px;
          border: 1px solid ${modoOscuro ? 'rgba(51,65,85,0.5)' : 'rgba(226,232,240,0.8)'};
        }
        .table-title { font-size: 16px; font-weight: 600; margin-bottom: 16px; color: ${modoOscuro ? '#f1f5f9' : '#0f172a'}; }
        
        table { width: 100%; border-collapse: collapse; font-size: 13px; }
        th { text-align: left; padding: 12px 10px; border-bottom: 2px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; color: ${modoOscuro ? '#94a3b8' : '#64748b'}; font-weight: 600; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; }
        td { padding: 12px 10px; border-bottom: 1px solid ${modoOscuro ? '#1e293b' : '#f1f5f9'}; color: ${modoOscuro ? '#cbd5e1' : '#334155'}; }
        tr.atrasado { background: ${modoOscuro ? 'rgba(239,68,68,0.1)' : 'rgba(254,226,226,0.5)'}; }
        
        .badge {
          display: inline-block;
          padding: 4px 10px;
          border-radius: 12px;
          font-size: 11px;
          font-weight: 600;
        }
        .badge-success { background: #d1fae5; color: #065f46; }
        .badge-warning { background: #fef3c7; color: #92400e; }
        .badge-danger { background: #fee2e2; color: #991b1b; }
        .badge-info { background: #dbeafe; color: #1e40af; }
        
        .progress-bar-mini {
          height: 6px;
          background: ${modoOscuro ? '#334155' : '#e2e8f0'};
          border-radius: 10px;
          overflow: hidden;
          width: 80px;
          display: inline-block;
          vertical-align: middle;
          margin-right: 8px;
        }
        .progress-bar-fill {
          height: 100%;
          border-radius: 10px;
          transition: width 0.5s ease;
        }
        
        .machines-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 12px; }
        .machine-mini-card {
          background: ${modoOscuro ? 'rgba(51,65,85,0.3)' : 'rgba(248,250,252,0.8)'};
          border-radius: 12px;
          padding: 14px;
          border: 1px solid ${modoOscuro ? 'rgba(51,65,85,0.5)' : 'rgba(226,232,240,0.8)'};
        }
        .machine-mini-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
        .machine-mini-dot {
          width: 8px; height: 8px; border-radius: 50%;
          display: inline-block;
        }
        .machine-mini-dot.disponible { background: #10b981; box-shadow: 0 0 8px rgba(16,185,129,0.5); }
        .machine-mini-dot.ocupada { background: #f59e0b; box-shadow: 0 0 8px rgba(245,158,11,0.5); }
        
        @media (max-width: 768px) {
          .charts-grid, .tables-grid { grid-template-columns: 1fr; }
          .kpi-grid { grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); }
          .kpi-number { font-size: 32px; }
        }
      `}</style>

      {/* HEADER */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        flexWrap: 'wrap', gap: '16px', marginBottom: '24px'
      }}>
        <div>
          <h1 style={{ fontSize: '28px', fontWeight: 800, color: modoOscuro ? '#f1f5f9' : '#0f172a', marginBottom: '4px' }}>
            🏭 TEGRA PRODUCTION
          </h1>
          <p style={{ color: '#94a3b8', fontSize: '14px' }}>
            Panel de Control · {tiempoReal.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^\w/, c => c.toUpperCase())}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
          {/* Selector de período */}
          <div style={{ display: 'flex', gap: '4px', background: modoOscuro ? '#1e293b' : '#e2e8f0', borderRadius: '10px', padding: '4px' }}>
            {['dia', 'semana', 'mes'].map(p => (
              <button
                key={p}
                onClick={() => setPeriodo(p)}
                style={{
                  padding: '8px 16px', border: 'none', borderRadius: '8px',
                  cursor: 'pointer', fontSize: '13px', fontWeight: 600,
                  background: periodo === p ? '#3b82f6' : 'transparent',
                  color: periodo === p ? 'white' : modoOscuro ? '#94a3b8' : '#64748b',
                  transition: 'all 0.2s'
                }}
              >
                {p === 'dia' ? 'Hoy' : p === 'semana' ? 'Semana' : 'Mes'}
              </button>
            ))}
          </div>
          {/* Reloj */}
          <div style={{
            fontSize: '20px', fontWeight: 700, fontFamily: 'monospace',
            color: modoOscuro ? '#f1f5f9' : '#0f172a',
            background: modoOscuro ? 'rgba(30,41,59,0.8)' : 'rgba(255,255,255,0.8)',
            padding: '8px 16px', borderRadius: '10px'
          }}>
            {tiempoReal.toLocaleTimeString('es-ES')}
          </div>
          {/* Modo oscuro */}
          <button
            onClick={() => setModoOscuro(!modoOscuro)}
            style={{
              padding: '10px', border: 'none', borderRadius: '10px', cursor: 'pointer',
              background: modoOscuro ? '#fbbf24' : '#1e293b',
              color: modoOscuro ? '#0f172a' : '#fbbf24',
              fontSize: '18px', transition: 'all 0.3s'
            }}
          >
            {modoOscuro ? '☀️' : '🌙'}
          </button>
          {/* Notificaciones */}
          <div style={{ position: 'relative' }}>
            <button
              onClick={() => setShowNotificaciones(!showNotificaciones)}
              style={{
                padding: '10px 14px', border: 'none', borderRadius: '10px', cursor: 'pointer',
                background: modoOscuro ? '#1e293b' : '#fff', fontSize: '18px',
                border: `1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}`
              }}
            >
              🔔
              {alertas.length > 0 && (
                <span style={{
                  position: 'absolute', top: '-4px', right: '-4px',
                  background: '#ef4444', color: 'white', fontSize: '10px',
                  width: '20px', height: '20px', borderRadius: '50%',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontWeight: 700
                }}>
                  {alertas.length}
                </span>
              )}
            </button>
            {showNotificaciones && (
              <div style={{
                position: 'absolute', top: '100%', right: 0, zIndex: 100,
                background: modoOscuro ? '#1e293b' : 'white', borderRadius: '12px',
                padding: '16px', minWidth: '320px', boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
                border: `1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}`, marginTop: '8px'
              }}>
                <h4 style={{ marginBottom: '12px', color: modoOscuro ? '#f1f5f9' : '#0f172a' }}>Alertas del Sistema</h4>
                {alertas.map(a => (
                  <div key={a.id} style={{
                    padding: '10px', marginBottom: '8px', borderRadius: '8px',
                    background: a.tipo === 'critica' ? 'rgba(239,68,68,0.15)' : a.tipo === 'warning' ? 'rgba(245,158,11,0.15)' : 'rgba(16,185,129,0.15)',
                    color: a.tipo === 'critica' ? '#ef4444' : a.tipo === 'warning' ? '#f59e0b' : '#10b981',
                    fontSize: '13px'
                  }}>
                    {a.tipo === 'critica' ? '🚨 ' : a.tipo === 'warning' ? '⚠️ ' : '✅ '}
                    {a.mensaje}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* BANNER DEMO */}
      <div style={{
        background: 'linear-gradient(135deg, #667eea, #764ba2)',
        color: 'white', padding: '10px 20px', borderRadius: '12px',
        marginBottom: '24px', textAlign: 'center', fontWeight: 600,
        display: 'flex', justifyContent: 'center', gap: '16px', flexWrap: 'wrap'
      }}>
        <span>🎯 MODO DEMOSTRACIÓN</span>
        <span>·</span>
        <span>{DATOS_DEMO.lotes.length} lotes</span>
        <span>·</span>
        <span>{metricas.produccion.total.toLocaleString()} piezas totales</span>
        <span>·</span>
        <span>{DATOS_DEMO.maquinas.length} máquinas</span>
      </div>

      {/* KPIs */}
      <div className="kpi-grid">
        {/* Producción Total */}
        <div className="kpi-card">
          <div className="kpi-label">🏭 PRODUCCIÓN TOTAL</div>
          <div className="kpi-value-container">
            <span className="kpi-number">{(animatedValues.produccionTotal || 0).toLocaleString()}</span>
            <span className="kpi-unit">piezas</span>
          </div>
          <div className="kpi-progress-bar">
            <div className="kpi-progress-fill" style={{ width: `${Math.min(100, ((animatedValues.produccionTotal || 0) / 8000) * 100)}%` }}></div>
          </div>
          <div className="kpi-footer-info">
            <span>📅 Hoy: {(animatedValues.produccionHoy || 0).toLocaleString()}</span>
            <span>📊 Semana: {metricas.produccion.semana.toLocaleString()}</span>
            <span style={{ color: '#10b981' }}>↑ 12%</span>
          </div>
        </div>

        {/* Calidad */}
        <div className="kpi-card">
          <div className="kpi-label">✅ ÍNDICE DE CALIDAD</div>
          <div className="kpi-value-container">
            <span className="kpi-number">{animatedValues.calidad || 0}%</span>
            <span className="kpi-unit">aprobación</span>
          </div>
          <div className="kpi-progress-bar">
            <div className="kpi-progress-fill" style={{ width: `${animatedValues.calidad || 0}%`, background: 'linear-gradient(90deg, #10b981, #34d399)' }}></div>
          </div>
          <div className="kpi-footer-info">
            <span>✅ {metricas.calidad.aprobados} aprobados</span>
            <span>🔍 {metricas.calidad.inspeccionados} inspeccionados</span>
            <span style={{ color: '#10b981' }}>↑ 2.3%</span>
          </div>
        </div>

        {/* Eficiencia */}
        <div className="kpi-card">
          <div className="kpi-label">⚡ EFICIENCIA GLOBAL</div>
          <div className="kpi-value-container">
            <span className="kpi-number">{animatedValues.eficiencia || 0}%</span>
            <span className="kpi-unit">OEE</span>
          </div>
          <div className="kpi-progress-bar">
            <div className="kpi-progress-fill" style={{ width: `${animatedValues.eficiencia || 0}%`, background: 'linear-gradient(90deg, #8b5cf6, #a78bfa)' }}></div>
          </div>
          <div className="kpi-footer-info">
            <span>⏱️ {metricas.eficiencia.tiempoPromedio} min/lote</span>
            <span style={{ color: '#10b981' }}>↑ 5.1%</span>
          </div>
        </div>

        {/* Lotes Activos */}
        <div className="kpi-card">
          <div className="kpi-label">📦 LOTES ACTIVOS</div>
          <div className="kpi-value-container">
            <span className="kpi-number">{animatedValues.lotes || 0}</span>
            <span className="kpi-unit">en proceso</span>
          </div>
          <div className="kpi-progress-bar">
            <div className="kpi-progress-fill" style={{ width: `${((animatedValues.lotes || 0) / 15) * 100}%`, background: 'linear-gradient(90deg, #06b6d4, #22d3ee)' }}></div>
          </div>
          <div className="kpi-footer-info">
            <span>✅ {metricas.lotes.completados} completados</span>
            <span>⏳ {metricas.lotes.pendientes} pendientes</span>
            <span>🔥 {metricas.lotes.criticos} críticos</span>
          </div>
        </div>

        {/* Atrasos */}
        <div className="kpi-card" style={{ borderColor: '#ef4444' }}>
          <div className="kpi-label">🚨 ATRASOS &gt;36h</div>
          <div className="kpi-value-container">
            <span className="kpi-number" style={{ color: '#ef4444' }}>{animatedValues.retrasados || 0}</span>
            <span className="kpi-unit">lotes</span>
          </div>
          <div className="kpi-progress-bar">
            <div className="kpi-progress-fill" style={{ width: `${Math.min(100, (animatedValues.retrasados || 0) * 25)}%`, background: 'linear-gradient(90deg, #ef4444, #f87171)' }}></div>
          </div>
          <div className="kpi-footer-info">
            <span>📦 {(animatedValues.piezasAtrasadas || 0).toLocaleString()} piezas</span>
            <span>📊 {metricas.lotes.piezasTotales > 0 ? Math.round((metricas.lotes.piezasAtrasadas / metricas.lotes.piezasTotales) * 100) : 0}% impacto</span>
          </div>
        </div>
      </div>

      {/* GRÁFICAS */}
      <div className="charts-grid">
        <div className="chart-card" onClick={() => setGraficaExpandida(graficaExpandida === 'linea' ? null : 'linea')}>
          <div className="chart-title">
            📈 Producción Semanal
            <span style={{ fontSize: '12px', color: '#94a3b8' }}>⤢ Expandir</span>
          </div>
          <div className={graficaExpandida === 'linea' ? 'chart-body' : 'chart-body'} style={{ height: graficaExpandida === 'linea' ? '450px' : '300px' }}>
            <Line data={chartData.linea} options={chartOptions} />
          </div>
        </div>

        <div className="chart-card" onClick={() => setGraficaExpandida(graficaExpandida === 'barras' ? null : 'barras')}>
          <div className="chart-title">
            📊 Producción por Hora
            <span style={{ fontSize: '12px', color: '#94a3b8' }}>⤢ Expandir</span>
          </div>
          <div style={{ height: graficaExpandida === 'barras' ? '450px' : '300px' }}>
            <Bar data={chartData.barras} options={chartOptions} />
          </div>
        </div>

        <div className="chart-card" onClick={() => setGraficaExpandida(graficaExpandida === 'dona' ? null : 'dona')} style={{ maxWidth: '400px' }}>
          <div className="chart-title">
            🥧 Distribución por Área
            <span style={{ fontSize: '12px', color: '#94a3b8' }}>⤢ Expandir</span>
          </div>
          <div style={{ height: graficaExpandida === 'dona' ? '400px' : '280px', display: 'flex', justifyContent: 'center' }}>
            <Doughnut data={chartData.dona} options={donaOptions} />
          </div>
        </div>

        <div className="chart-card" onClick={() => setGraficaExpandida(graficaExpandida === 'radar' ? null : 'radar')} style={{ maxWidth: '400px' }}>
          <div className="chart-title">
            🎯 KPIs vs Meta
            <span style={{ fontSize: '12px', color: '#94a3b8' }}>⤢ Expandir</span>
          </div>
          <div style={{ height: graficaExpandida === 'radar' ? '400px' : '280px', display: 'flex', justifyContent: 'center' }}>
            <Radar data={chartData.radar} options={radarOptions} />
          </div>
        </div>
      </div>

      {/* TABLAS */}
      <div className="tables-grid">
        <div className="table-card">
          <div className="table-title" style={{ display: 'flex', justifyContent: 'space-between' }}>
            📋 Lotes Recientes
            <span style={{ fontSize: '12px', color: '#94a3b8' }}>
              {metricas.lotes.piezasTotales.toLocaleString()} piezas · {metricas.lotes.piezasAtrasadas.toLocaleString()} atrasadas
            </span>
          </div>
          <div style={{ maxHeight: '350px', overflowY: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>Lote</th><th>Producto</th><th>Área</th><th>Estado</th><th>Progreso</th><th>Piezas</th><th>Atraso</th>
                </tr>
              </thead>
              <tbody>
                {lotesRecientes.map(l => (
                  <tr key={l.id} className={l.horasAtraso > 36 ? 'atrasado' : ''}>
                    <td><strong>{l.codigo}</strong></td>
                    <td style={{ maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.producto}</td>
                    <td>{l.areaActual}</td>
                    <td>
                      <span className={`badge ${l.estado === 'completado' ? 'badge-success' : l.estado === 'en_proceso' ? 'badge-info' : 'badge-warning'}`}>
                        {l.estado === 'completado' ? '✅ Listo' : l.estado === 'en_proceso' ? '⚡ Proceso' : '⏳ Pendiente'}
                      </span>
                    </td>
                    <td>
                      <div className="progress-bar-mini">
                        <div className="progress-bar-fill" style={{ 
                          width: `${l.progreso}%`,
                          background: l.progreso >= 100 ? '#10b981' : l.progreso >= 50 ? '#f59e0b' : '#3b82f6'
                        }}></div>
                      </div>
                      {l.progreso}%
                    </td>
                    <td>{l.cantidad.toLocaleString()}</td>
                    <td>
                      {l.horasAtraso > 36 
                        ? <span className="badge badge-danger">🚨 {l.horasAtraso}h</span>
                        : <span style={{ color: '#10b981' }}>✓</span>
                      }
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="table-card">
          <div className="table-title" style={{ display: 'flex', justifyContent: 'space-between' }}>
            ⚙️ Máquinas
            <span style={{ fontSize: '12px', color: '#94a3b8' }}>
              🟢 {DATOS_DEMO.maquinas.filter(m => m.estado === 'disponible').length} libres · 🟡 {DATOS_DEMO.maquinas.filter(m => m.estado === 'ocupada').length} ocupadas
            </span>
          </div>
          <div className="machines-grid">
            {DATOS_DEMO.maquinas.map(m => (
              <div key={m.id} className="machine-mini-card">
                <div className="machine-mini-header">
                  <strong style={{ color: modoOscuro ? '#cbd5e1' : '#334155', fontSize: '13px' }}>{m.codigo}</strong>
                  <span className={`machine-mini-dot ${m.estado}`}></span>
                </div>
                <div style={{ fontSize: '11px', color: '#94a3b8', marginBottom: '8px' }}>{m.nombre}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginBottom: '6px' }}>
                  <span>⚡ {m.eficiencia}%</span>
                  <span>📦 {m.velocidad}/h</span>
                </div>
                <div className="kpi-progress-bar" style={{ height: '4px', marginBottom: '6px' }}>
                  <div className="kpi-progress-fill" style={{ 
                    width: `${m.eficiencia}%`,
                    background: m.eficiencia >= 90 ? '#10b981' : m.eficiencia >= 80 ? '#f59e0b' : '#ef4444'
                  }}></div>
                </div>
                {m.lote_actual 
                  ? <div style={{ fontSize: '10px', color: '#f59e0b' }}>📦 {m.lote_actual}</div>
                  : <div style={{ fontSize: '10px', color: '#10b981' }}>✅ Disponible</div>
                }
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* FOOTER */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap',
        padding: '16px 0', borderTop: `1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}`,
        fontSize: '12px', color: '#94a3b8'
      }}>
        <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
          <span>🟢 DEMO activa</span>
          <span>📦 {metricas.lotes.activos} activos</span>
          <span>✅ {metricas.lotes.completados} completados</span>
          <span>🚨 {metricas.lotes.retrasados} atrasados</span>
        </div>
        <div>
          TEGRA PRODUCTION v5.0 · Modo Demostración · {tiempoReal.toLocaleTimeString()}
        </div>
      </div>

      {/* Último Movimiento */}
      {ultimoMovimiento && (
        <div style={{
          position: 'fixed', bottom: '20px', right: '20px', zIndex: 1000,
          background: modoOscuro ? '#1e293b' : 'white',
          borderRadius: '12px', padding: '12px 20px', boxShadow: '0 10px 40px rgba(0,0,0,0.2)',
          border: `1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}`,
          animation: 'slideIn 0.3s ease'
        }}>
          <span>🔄 <strong>{ultimoMovimiento.lote}</strong> → {ultimoMovimiento.area}</span>
        </div>
      )}
    </div>
  );
};

export default Dashboard;