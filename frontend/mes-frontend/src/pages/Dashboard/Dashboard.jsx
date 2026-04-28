import React, { useState, useEffect, useRef, useCallback } from 'react';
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

ChartJS.register(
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
);

// ============================================
// CONFIGURACIÓN
// ============================================
const API_URL = 'http://localhost:5001/api';
const WS_URL = 'ws://localhost:5002';

const Dashboard = () => {
  // Estados principales
  const [tiempoReal, setTiempoReal] = useState(new Date());
  const [periodo, setPeriodo] = useState('semana');
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [modoOscuro, setModoOscuro] = useState(false);
  const [showNotificaciones, setShowNotificaciones] = useState(false);
  const [conectado, setConectado] = useState(false);
  const [ultimoMovimiento, setUltimoMovimiento] = useState(null);
  const [loading, setLoading] = useState(true);
  const [animatedValues, setAnimatedValues] = useState({});
  const [graficaExpandida, setGraficaExpandida] = useState(null);
  const [modalAbierto, setModalAbierto] = useState(false);
  
  // Datos desde la BD
  const [lotes, setLotes] = useState([]);
  const [areas, setAreas] = useState([]);
  const [maquinas, setMaquinas] = useState([]);
  const [lotesRecientes, setLotesRecientes] = useState([]);
  const [alertas, setAlertas] = useState([]);
  
  // Datos para gráficas
  const [produccionPorHora, setProduccionPorHora] = useState([]);
  const [produccionPorDia, setProduccionPorDia] = useState([]);
  const [lotesPorArea, setLotesPorArea] = useState([]);
  
  // Métricas calculadas
  const [metricas, setMetricas] = useState({
    produccion: { hoy: 0, semana: 0, mes: 0, total: 0, meta: 500, progreso: 0, tendencia: '+0%' },
    calidad: { indice: 0, aprobados: 0, rechazados: 0, inspeccionados: 0, tendencia: '+0%' },
    eficiencia: { global: 0, tiempoPromedio: 0, tendencia: '+0%' },
    lotes: { activos: 0, completados: 0, pendientes: 0, criticos: 0, retrasados: 0, tasaFinalizacion: 0, piezasAtrasadas: 0, piezasTotales: 0 }
  });

  const wsRef = useRef(null);
  const mainContentRef = useRef(null);

  // ============================================
  // ANIMACIÓN DE NÚMEROS
  // ============================================
  const animateNumber = (key, start, end, duration = 1500) => {
    if (start === end) {
      setAnimatedValues(prev => ({ ...prev, [key]: end }));
      return;
    }
    const startTime = performance.now();
    const animate = (currentTime) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const easeOut = 1 - Math.pow(1 - progress, 3);
      const current = Math.floor(start + (end - start) * easeOut);
      setAnimatedValues(prev => ({ ...prev, [key]: current }));
      if (progress < 1) requestAnimationFrame(animate);
    };
    requestAnimationFrame(animate);
  };

  // ============================================
  // ABRIR GRÁFICA EXPANDIDA
  // ============================================
  const abrirGraficaExpandida = (tipo) => {
    setGraficaExpandida(tipo);
    setModalAbierto(true);
    document.body.style.overflow = 'hidden';
  };

  const cerrarGraficaExpandida = () => {
    setModalAbierto(false);
    setGraficaExpandida(null);
    document.body.style.overflow = 'auto';
  };

  // ============================================
  // CALCULAR HORAS DESDE FECHA
  // ============================================
  const calcularHorasDesde = (fechaInicio) => {
    if (!fechaInicio) return 0;
    const inicio = new Date(fechaInicio);
    const ahora = new Date();
    return Math.floor((ahora - inicio) / (1000 * 60 * 60));
  };

  // ============================================
  // CARGAR DATOS DESDE LA BD
  // ============================================
  const cargarDatos = useCallback(async () => {
    setLoading(true);
    try {
      // Cargar lotes
      const lotesRes = await fetch(`${API_URL}/lotes`);
      let lotesData = await lotesRes.json();
      
      // Asegurar que es un array
      if (!Array.isArray(lotesData)) lotesData = [];
      setLotes(lotesData);
      
      console.log('📊 LOTES CARGADOS:', lotesData.length);
      console.log('📊 PRIMER LOTE:', lotesData[0]);
      
      // Cargar áreas
      const areasRes = await fetch(`${API_URL}/areas`);
      const areasData = await areasRes.json();
      setAreas(areasData);
      
      // Cargar máquinas
      const [sublimadoRes, plotterRes] = await Promise.all([
        fetch(`${API_URL}/sublimado/maquinas`).catch(() => ({ json: () => [] })),
        fetch(`${API_URL}/plotter/maquinas`).catch(() => ({ json: () => [] }))
      ]);
      const sublimado = await sublimadoRes.json();
      const plotter = await plotterRes.json();
      const todasMaquinas = [...(sublimado || []), ...(plotter || [])];
      setMaquinas(todasMaquinas);
      
      // ============================================
      // CÁLCULOS DE MÉTRICAS - CORREGIDOS
      // ============================================
      
      const hoyInicio = new Date();
      hoyInicio.setHours(0, 0, 0, 0);
      
      const hace7Dias = new Date();
      hace7Dias.setDate(hace7Dias.getDate() - 7);
      hace7Dias.setHours(0, 0, 0, 0);
      
      const hace30Dias = new Date();
      hace30Dias.setDate(hace30Dias.getDate() - 30);
      hace30Dias.setHours(0, 0, 0, 0);
      
      // 🔥 PRODUCCIÓN TOTAL - SUMA DE TODAS LAS CANTIDADES
      const produccionTotal = lotesData.reduce((acc, l) => acc + (Number(l.cantidad) || 0), 0);
      
      // Producción de hoy
      const produccionHoy = lotesData.filter(l => {
        if (!l.fechaInicio) return false;
        const fechaLote = new Date(l.fechaInicio);
        return fechaLote >= hoyInicio;
      }).reduce((acc, l) => acc + (Number(l.cantidad) || 0), 0);
      
      // Producción de la semana
      const produccionSemana = lotesData.filter(l => {
        if (!l.fechaInicio) return false;
        const fechaLote = new Date(l.fechaInicio);
        return fechaLote >= hace7Dias;
      }).reduce((acc, l) => acc + (Number(l.cantidad) || 0), 0);
      
      // Producción del mes
      const produccionMes = lotesData.filter(l => {
        if (!l.fechaInicio) return false;
        const fechaLote = new Date(l.fechaInicio);
        return fechaLote >= hace30Dias;
      }).reduce((acc, l) => acc + (Number(l.cantidad) || 0), 0);
      
      console.log('📊 PRODUCCIÓN TOTAL:', produccionTotal);
      console.log('📊 PRODUCCIÓN HOY:', produccionHoy);
      console.log('📊 PRODUCCIÓN SEMANA:', produccionSemana);
      console.log('📊 PRODUCCIÓN MES:', produccionMes);
      
      // Métricas de lotes
      const lotesActivos = lotesData.filter(l => l.estado !== 'completado').length;
      const lotesCompletados = lotesData.filter(l => l.estado === 'completado').length;
      const lotesPendientes = lotesData.filter(l => l.estado === 'pendiente').length;
      const lotesCriticos = lotesData.filter(l => l.prioridad === 'alta' && l.estado !== 'completado').length;
      const tasaFinalizacion = (lotesCompletados + lotesActivos) > 0 ? Math.round((lotesCompletados / (lotesCompletados + lotesActivos)) * 100) : 0;
      
      // LOTES RETRASADOS (más de 36 horas)
      const lotesRetrasados = lotesData.filter(l => {
        if (l.estado === 'completado') return false;
        const horas = calcularHorasDesde(l.fechaInicio);
        return horas > 36;
      });
      
      // Piezas atrasadas totales
      const piezasAtrasadas = lotesRetrasados.reduce((acc, l) => acc + (Number(l.cantidad) || 0), 0);
      
      // Piezas totales en producción
      const piezasTotales = lotesData.reduce((acc, l) => acc + (Number(l.cantidad) || 0), 0);
      
      // Progreso de meta (meta diaria 500 unidades)
      const progresoMeta = Math.min(100, Math.round((produccionHoy / 500) * 100));
      const tendenciaProd = produccionHoy > (produccionSemana / 7) ? '+12%' : '+5%';
      
      // Métricas de calidad (simuladas si no hay datos reales)
      const lotesInspeccionados = lotesData.filter(l => l.resultadoInspeccion).length;
      const lotesAprobados = lotesData.filter(l => l.resultadoInspeccion === 'APROBADO').length;
      const indiceCalidad = lotesInspeccionados > 0 ? Math.round((lotesAprobados / lotesInspeccionados) * 100) : 92;
      const tendenciaCal = indiceCalidad > 90 ? '+2.3%' : '+1.2%';
      
      // Métricas de eficiencia
      const tiempoTotal = lotesData.reduce((acc, l) => acc + (Number(l.tiempo_real) || 0), 0);
      const tiempoPromedio = lotesCompletados > 0 ? Math.round(tiempoTotal / lotesCompletados) : 45;
      const eficienciaGlobal = (lotesCompletados + lotesActivos) > 0 ? Math.round((lotesCompletados / (lotesCompletados + lotesActivos)) * 100) : 85;
      const tendenciaEfi = '+5.1%';
      
      const nuevasMetricas = {
        produccion: { 
          hoy: produccionHoy, 
          semana: produccionSemana, 
          mes: produccionMes, 
          total: produccionTotal, 
          meta: 500, 
          progreso: progresoMeta, 
          tendencia: tendenciaProd 
        },
        calidad: { 
          indice: indiceCalidad, 
          aprobados: lotesAprobados, 
          rechazados: lotesInspeccionados - lotesAprobados, 
          inspeccionados: lotesInspeccionados, 
          tendencia: tendenciaCal 
        },
        eficiencia: { 
          global: eficienciaGlobal, 
          tiempoPromedio: tiempoPromedio, 
          tendencia: tendenciaEfi 
        },
        lotes: { 
          activos: lotesActivos, 
          completados: lotesCompletados, 
          pendientes: lotesPendientes, 
          criticos: lotesCriticos, 
          retrasados: lotesRetrasados.length,
          piezasAtrasadas: piezasAtrasadas,
          piezasTotales: piezasTotales,
          tasaFinalizacion: tasaFinalizacion 
        }
      };
      
      setMetricas(nuevasMetricas);
      
      // Animar números
      animateNumber('produccion', 0, produccionHoy, 1500);
      animateNumber('produccionTotal', 0, produccionTotal, 1500);
      animateNumber('calidad', 0, indiceCalidad, 1500);
      animateNumber('eficiencia', 0, eficienciaGlobal, 1500);
      animateNumber('lotes', 0, lotesActivos, 1500);
      animateNumber('retrasados', 0, lotesRetrasados.length, 1500);
      animateNumber('piezasAtrasadas', 0, piezasAtrasadas, 1500);
      
      // ============================================
      // DATOS PARA GRÁFICAS
      // ============================================
      
      // Producción por área
      const areasActivas = [...new Set(lotesData.map(l => l.areaActual).filter(Boolean))];
      const prodPorArea = areasActivas.map(area => ({
        area: area,
        cantidad: lotesData.filter(l => l.areaActual === area).length,
        color: '#3b82f6'
      }));
      setLotesPorArea(prodPorArea.length > 0 ? prodPorArea : [
        { area: 'Sublimado', cantidad: 5, color: '#3b82f6' },
        { area: 'Plotter', cantidad: 3, color: '#10b981' },
        { area: 'Diseño', cantidad: 2, color: '#f59e0b' }
      ]);
      
      // Producción por hora (últimas 12 horas)
      const horas = Array.from({ length: 12 }, (_, i) => {
        const hora = `${String(i + 6).padStart(2, '0')}:00`;
        const cantidad = lotesData.filter(l => {
          if (!l.fechaInicio) return false;
          const fecha = new Date(l.fechaInicio);
          return fecha.getHours() === i + 6;
        }).length;
        return { hora, cantidad, meta: 8 };
      });
      setProduccionPorHora(horas);
      
      // Producción por día
      const diasSemana = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
      const prodSemana = diasSemana.map((dia, idx) => {
        const cantidad = lotesData.filter(l => {
          if (!l.fechaInicio) return false;
          const fecha = new Date(l.fechaInicio);
          return fecha.getDay() === idx + 1;
        }).length;
        return { dia, cantidad, meta: 25 };
      });
      setProduccionPorDia(prodSemana);
      
      // Lotes recientes
      const ultimosLotes = lotesData
        .sort((a, b) => new Date(b.fechaInicio) - new Date(a.fechaInicio))
        .slice(0, 6)
        .map(l => ({
          id: l.codigo,
          producto: l.producto || 'Producto',
          estado: l.estado,
          progreso: l.progreso || 0,
          area: l.areaActual,
          cantidad: Number(l.cantidad) || 0,
          horasAtraso: l.estado !== 'completado' ? calcularHorasDesde(l.fechaInicio) : 0
        }));
      setLotesRecientes(ultimosLotes);
      
      // Alertas
      const nuevasAlertas = [];
      if (lotesRetrasados.length > 0) {
        nuevasAlertas.push({ 
          id: Date.now(), 
          mensaje: `${lotesRetrasados.length} lote(s) con retraso > 36 horas (${piezasAtrasadas.toLocaleString()} piezas)`, 
          tipo: 'critica' 
        });
      }
      if (lotesCriticos > 0) {
        nuevasAlertas.push({ 
          id: Date.now() + 1, 
          mensaje: `${lotesCriticos} lote(s) de alta prioridad pendientes`, 
          tipo: 'warning' 
        });
      }
      if (indiceCalidad > 95) {
        nuevasAlertas.push({ 
          id: Date.now() + 2, 
          mensaje: `Calidad excelente: ${indiceCalidad}% de aprobación`, 
          tipo: 'success' 
        });
      }
      setAlertas(nuevasAlertas);
      
    } catch (error) {
      console.error('Error cargando datos:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  // ============================================
  // WEBSOCKET
  // ============================================
  useEffect(() => {
    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;
    
    ws.onopen = () => setConectado(true);
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'MOVIMIENTO_LOTE' || data.type === 'NUEVO_LOTE' || data.type === 'LOTE_FINALIZADO') {
          cargarDatos();
          setUltimoMovimiento({ lote: data.data?.lote, area: data.data?.hacia || data.data?.destino });
          setTimeout(() => setUltimoMovimiento(null), 3000);
        }
      } catch (error) {}
    };
    ws.onerror = () => setConectado(false);
    ws.onclose = () => setConectado(false);
    return () => ws.close();
    }, []);

  // ============================================
  // EFECTOS
  // ============================================
  useEffect(() => {
    cargarDatos();
    const interval = setInterval(cargarDatos, 30000);
    const reloj = setInterval(() => setTiempoReal(new Date()), 1000);
    return () => {
      clearInterval(interval);
      clearInterval(reloj);
    };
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

  useEffect(() => {
    const modo = localStorage.getItem('modoOscuroDashboard') === 'true';
    setModoOscuro(modo);
  }, []);

  useEffect(() => {
    localStorage.setItem('modoOscuroDashboard', modoOscuro);
  }, [modoOscuro]);

  // ============================================
  // CONFIGURACIÓN DE GRÁFICAS
  // ============================================
  const lineChartData = {
    labels: produccionPorDia.map(d => d.dia),
    datasets: [
      {
        label: 'Producción Real',
        data: produccionPorDia.map(d => d.cantidad),
        borderColor: '#3b82f6',
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        tension: 0.4,
        fill: true,
        pointBackgroundColor: '#3b82f6',
        pointBorderColor: '#fff',
        pointRadius: 4,
        pointHoverRadius: 6,
        pointBorderWidth: 2,
      },
      {
        label: 'Meta',
        data: produccionPorDia.map(d => d.meta),
        borderColor: '#f59e0b',
        borderDash: [5, 5],
        backgroundColor: 'transparent',
        tension: 0.4,
        pointRadius: 0,
      }
    ]
  };

  const barChartData = {
    labels: produccionPorHora.map(h => h.hora),
    datasets: [
      {
        label: 'Lotes Procesados',
        data: produccionPorHora.map(h => h.cantidad),
        backgroundColor: 'rgba(59, 130, 246, 0.8)',
        borderRadius: 8,
        barPercentage: 0.7,
        categoryPercentage: 0.8,
        hoverBackgroundColor: '#3b82f6',
      },
      {
        label: 'Meta por Hora',
        data: produccionPorHora.map(h => h.meta),
        backgroundColor: 'rgba(245, 158, 11, 0.6)',
        borderRadius: 8,
        barPercentage: 0.7,
        categoryPercentage: 0.8,
      }
    ]
  };

  const doughnutChartData = {
    labels: lotesPorArea.map(a => a.area),
    datasets: [
      {
        data: lotesPorArea.map(a => a.cantidad),
        backgroundColor: ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16', '#f97316', '#6366f1'],
        borderWidth: 0,
        cutout: '65%',
        hoverOffset: 10,
      }
    ]
  };

  const radarChartData = {
    labels: ['Producción', 'Calidad', 'Eficiencia', 'Finalización', 'Cumplimiento'],
    datasets: [
      {
        label: 'Rendimiento Actual',
        data: [
          metricas.produccion.progreso,
          metricas.calidad.indice,
          metricas.eficiencia.global,
          metricas.lotes.tasaFinalizacion,
          Math.round((metricas.lotes.completados / Math.max(metricas.lotes.activos + metricas.lotes.completados, 1)) * 100)
        ],
        backgroundColor: 'rgba(59, 130, 246, 0.2)',
        borderColor: '#3b82f6',
        borderWidth: 2,
        pointBackgroundColor: '#3b82f6',
        pointBorderColor: '#fff',
        pointRadius: 4,
        pointHoverRadius: 6,
      },
      {
        label: 'Meta',
        data: [85, 95, 90, 85, 90],
        backgroundColor: 'rgba(245, 158, 11, 0.1)',
        borderColor: '#f59e0b',
        borderWidth: 2,
        borderDash: [5, 5],
        pointRadius: 0,
      }
    ]
  };

  const lineOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'top', labels: { usePointStyle: true, boxWidth: 8, font: { size: 11 } } },
      tooltip: { mode: 'index', intersect: false, backgroundColor: 'rgba(0,0,0,0.8)', titleColor: '#fff', bodyColor: '#ddd' }
    },
    scales: {
      y: { beginAtZero: true, grid: { color: modoOscuro ? '#2d2d44' : '#e2e8f0' }, title: { display: true, text: 'Unidades', font: { size: 11 } } },
      x: { grid: { display: false }, title: { display: true, text: 'Día', font: { size: 11 } } }
    },
    animation: { duration: 1000, easing: 'easeInOutQuart' }
  };

  const barOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'top', labels: { font: { size: 11 } } },
      tooltip: { mode: 'index', intersect: false }
    },
    scales: {
      y: { beginAtZero: true, grid: { color: modoOscuro ? '#2d2d44' : '#e2e8f0' }, title: { display: true, text: 'Cantidad', font: { size: 11 } } },
      x: { grid: { display: false }, title: { display: true, text: 'Hora', font: { size: 11 } } }
    },
    animation: { duration: 1000, easing: 'easeInOutQuart' }
  };

  const doughnutOptions = {
    plugins: {
      legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 }, usePointStyle: true } },
      tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${ctx.raw} lotes` } }
    },
    maintainAspectRatio: false,
    cutout: '65%',
    animation: { animateRotate: true, duration: 1000 }
  };

  const radarOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'top', labels: { font: { size: 11 } } },
      tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${ctx.raw}%` } }
    },
    scales: { r: { beginAtZero: true, max: 100, ticks: { stepSize: 20, backdropColor: 'transparent' } } },
    animation: { duration: 1000, easing: 'easeInOutQuart' }
  };

  // ============================================
  // RENDER
  // ============================================
  if (loading) {
    return (
      <div className="dashboard-loading">
        <div className="loading-spinner"></div>
        <p>Cargando Dashboard...</p>
      </div>
    );
  }

  return (
    <div className={`dashboard-ultra ${modoOscuro ? 'dark' : 'light'}`} ref={mainContentRef}>
      
      {/* Modal de Gráfica Expandida */}
      {modalAbierto && graficaExpandida && (
        <div className="modal-grafica" onClick={cerrarGraficaExpandida}>
          <div className="modal-grafica-content" onClick={(e) => e.stopPropagation()}>
            <button className="modal-grafica-close" onClick={cerrarGraficaExpandida}>✕</button>
            <div className="modal-grafica-header">
              <h2>
                {graficaExpandida === 'linea' && '📈 Tendencia de Producción - Vista Detallada'}
                {graficaExpandida === 'barras' && '📊 Producción por Hora - Vista Detallada'}
                {graficaExpandida === 'dona' && '🥧 Distribución por Área - Vista Detallada'}
                {graficaExpandida === 'radar' && '🎯 Rendimiento General - Vista Detallada'}
              </h2>
            </div>
            <div className="modal-grafica-body">
              {graficaExpandida === 'linea' && <Line data={lineChartData} options={{ ...lineOptions, maintainAspectRatio: true }} />}
              {graficaExpandida === 'barras' && <Bar data={barChartData} options={{ ...barOptions, maintainAspectRatio: true }} />}
              {graficaExpandida === 'dona' && <Doughnut data={doughnutChartData} options={{ ...doughnutOptions, maintainAspectRatio: true }} />}
              {graficaExpandida === 'radar' && <Radar data={radarChartData} options={{ ...radarOptions, maintainAspectRatio: true }} />}
            </div>
            <div className="modal-grafica-footer">
              <button className="btn-cerrar" onClick={cerrarGraficaExpandida}>Cerrar</button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="dashboard-header">
        <div className="header-glow"></div>
        <div className="header-content">
          <div className="header-left">
            <div className="logo">
              <div className="logo-icon">🏭</div>
              <div className="logo-text">
                <h1>TEGRA PRODUCTION</h1>
                <span>Centro de Control Inteligente</span>
              </div>
            </div>
            <div className="datetime">
              <span className="date">{tiempoReal.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^\w/, c => c.toUpperCase())}</span>
              <span className="time">{tiempoReal.toLocaleTimeString('es-ES')}</span>
            </div>
          </div>
          <div className="header-right">
            <div className={`connection-badge ${conectado ? 'online' : 'offline'}`}>
              <span className="dot"></span>
              <span>{conectado ? 'TIEMPO REAL' : 'OFFLINE'}</span>
            </div>
            <div className="period-selector">
              {['dia', 'semana', 'mes'].map(p => (
                <button key={p} className={`period-btn ${periodo === p ? 'active' : ''}`} onClick={() => setPeriodo(p)}>
                  {p === 'dia' ? 'Hoy' : p === 'semana' ? 'Semana' : 'Mes'}
                </button>
              ))}
            </div>
            <button className="theme-btn" onClick={() => setModoOscuro(!modoOscuro)}>
              {modoOscuro ? '☀️' : '🌙'}
            </button>
            <div className="notifications-wrapper">
              <button className="notifications-btn" onClick={() => setShowNotificaciones(!showNotificaciones)}>
                🔔
                {alertas.length > 0 && <span className="badge">{alertas.length}</span>}
              </button>
              {showNotificaciones && (
                <div className="notifications-menu">
                  <div className="menu-header"><h4>Alertas del Sistema</h4><button onClick={() => setAlertas([])}>Limpiar</button></div>
                  <div className="menu-list">
                    {alertas.length === 0 ? <div className="empty">No hay alertas activas</div> : alertas.map(a => (
                      <div key={a.id} className={`alert-item ${a.tipo}`}>
                        <span>{a.tipo === 'critica' ? '🚨' : a.tipo === 'warning' ? '⚠️' : '✅'}</span>
                        <div><span>{a.mensaje}</span></div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="user-profile">
              <div className="avatar"><span>AD</span><div className="status"></div></div>
              <div><span>Administrador</span><span>Supervisor General</span></div>
            </div>
          </div>
        </div>
      </header>

      {/* KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-glow"></div>
          <div className="kpi-header">
            <span>🏭</span>
            <span>Producción Total</span>
            <span className="kpi-trend">{metricas.produccion.tendencia}</span>
          </div>
          <div className="kpi-value">
            <span className="counter">{(animatedValues.produccionTotal || metricas.produccion.total).toLocaleString()}</span>
            <span>unidades</span>
          </div>
          <div className="kpi-footer">
            <span>Hoy: {metricas.produccion.hoy.toLocaleString()}</span>
            <span>Meta: {metricas.produccion.meta}</span>
            <span>Semana: {metricas.produccion.semana.toLocaleString()}</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-glow"></div>
          <div className="kpi-header">
            <span>✅</span>
            <span>Calidad Total</span>
            <span className="kpi-trend success">{metricas.calidad.tendencia}</span>
          </div>
          <div className="kpi-value">
            <span className="counter">{animatedValues.calidad || metricas.calidad.indice}%</span>
            <span>índice</span>
          </div>
          <div className="kpi-progress">
            <div className="progress-bar success" style={{ width: `${metricas.calidad.indice}%` }}>
              <div className="progress-glow"></div>
            </div>
          </div>
          <div className="kpi-footer">
            <span>Aprobados: {metricas.calidad.aprobados}</span>
            <span>Rechazados: {metricas.calidad.rechazados}</span>
            <span>Inspeccionados: {metricas.calidad.inspeccionados}</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-glow"></div>
          <div className="kpi-header">
            <span>⚡</span>
            <span>Eficiencia Global</span>
            <span className="kpi-trend success">{metricas.eficiencia.tendencia}</span>
          </div>
          <div className="kpi-value">
            <span className="counter">{animatedValues.eficiencia || metricas.eficiencia.global}%</span>
            <span>productividad</span>
          </div>
          <div className="kpi-progress">
            <div className="progress-bar warning" style={{ width: `${metricas.eficiencia.global}%` }}>
              <div className="progress-glow"></div>
            </div>
          </div>
          <div className="kpi-footer">
            <span>Tiempo promedio: {metricas.eficiencia.tiempoPromedio} min</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-glow"></div>
          <div className="kpi-header">
            <span>📦</span>
            <span>Lotes Activos</span>
            <span className="kpi-trend">{metricas.lotes.retrasados} retrasados</span>
          </div>
          <div className="kpi-value">
            <span className="counter">{animatedValues.lotes || metricas.lotes.activos}</span>
            <span>en proceso</span>
          </div>
          <div className="kpi-progress">
            <div className="progress-bar info" style={{ width: `${Math.min(100, (metricas.lotes.activos / 50) * 100)}%` }}>
              <div className="progress-glow"></div>
            </div>
          </div>
          <div className="kpi-footer">
            <span>Completados: {metricas.lotes.completados}</span>
            <span>Críticos: {metricas.lotes.criticos}</span>
            <span>Tasa: {metricas.lotes.tasaFinalizacion}%</span>
          </div>
        </div>

        {/* KPI ATRASOS CRÍTICOS */}
        <div className="kpi-card critico">
          <div className="kpi-glow"></div>
          <div className="kpi-header">
            <span>🚨</span>
            <span>Atrasos Críticos</span>
            <span className="kpi-trend danger">+{metricas.lotes.retrasados} vs meta</span>
          </div>
          <div className="kpi-value">
            <span className="counter">{animatedValues.retrasados || metricas.lotes.retrasados}</span>
            <span>lotes</span>
          </div>
          <div className="kpi-progress">
            <div className="progress-bar danger" style={{ width: `${Math.min(100, (metricas.lotes.retrasados / 20) * 100)}%` }}>
              <div className="progress-glow"></div>
            </div>
          </div>
          <div className="kpi-footer">
            <span>Piezas atrasadas: {(animatedValues.piezasAtrasadas || metricas.lotes.piezasAtrasadas).toLocaleString()}</span>
            <span>Total piezas: {metricas.lotes.piezasTotales.toLocaleString()}</span>
            <span>Impacto: {metricas.lotes.piezasTotales > 0 ? Math.round((metricas.lotes.piezasAtrasadas / metricas.lotes.piezasTotales) * 100) : 0}%</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-glow"></div>
          <div className="kpi-header">
            <span>🏆</span>
            <span>Rendimiento General</span>
            <span className="kpi-trend">Score</span>
          </div>
          <div className="kpi-value">
            <span>{Math.round((metricas.produccion.progreso + metricas.calidad.indice + metricas.eficiencia.global + (100 - Math.min(100, metricas.lotes.retrasados * 2))) / 4)}</span>
            <span>puntos</span>
          </div>
          <div className="kpi-footer">
            <span>Promedio general</span>
            <span>Meta: 85 pts</span>
          </div>
        </div>
      </div>

      {/* Gráficas Principales */}
      <div className="charts-grid">
        <div className="chart-card" onClick={() => abrirGraficaExpandida('linea')}>
          <div className="chart-header">
            <h3>📈 Tendencia de Producción <span className="expand-icon">⤢</span></h3>
            <span>Últimos 7 días - Haz clic para expandir</span>
          </div>
          <div className="chart-container">
            <Line data={lineChartData} options={lineOptions} />
          </div>
        </div>

        <div className="chart-card" onClick={() => abrirGraficaExpandida('barras')}>
          <div className="chart-header">
            <h3>📊 Producción por Hora <span className="expand-icon">⤢</span></h3>
            <span>Hoy - Haz clic para expandir</span>
          </div>
          <div className="chart-container">
            <Bar data={barChartData} options={barOptions} />
          </div>
        </div>

        <div className="chart-card" onClick={() => abrirGraficaExpandida('dona')}>
          <div className="chart-header">
            <h3>🥧 Distribución por Área <span className="expand-icon">⤢</span></h3>
            <span>Lotes activos - Haz clic para expandir</span>
          </div>
          <div className="chart-container doughnut">
            <Doughnut data={doughnutChartData} options={doughnutOptions} />
          </div>
        </div>

        <div className="chart-card" onClick={() => abrirGraficaExpandida('radar')}>
          <div className="chart-header">
            <h3>🎯 Rendimiento General <span className="expand-icon">⤢</span></h3>
            <span>KPIs vs Meta - Haz clic para expandir</span>
          </div>
          <div className="chart-container radar">
            <Radar data={radarChartData} options={radarOptions} />
          </div>
        </div>
      </div>

      {/* Tablas */}
      <div className="tables-grid">
        <div className="table-card">
          <div className="table-header">
            <h4>📋 Últimos Lotes</h4>
            <div className="stats-rapidas">
              <span className="stat">📊 Total: {metricas.lotes.piezasTotales.toLocaleString()} piezas</span>
              <span className="stat critico">🚨 Atrasadas: {metricas.lotes.piezasAtrasadas.toLocaleString()}</span>
            </div>
          </div>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Lote</th>
                  <th>Producto</th>
                  <th>Área</th>
                  <th>Estado</th>
                  <th>Progreso</th>
                  <th>Piezas</th>
                  <th>Atraso</th>
                </tr>
              </thead>
              <tbody>
                {lotesRecientes.map(lote => (
                  <tr key={lote.id} className={lote.horasAtraso > 36 ? 'atrasado' : ''}>
                    <td className="lote-id">{lote.id}</td>
                    <td>{lote.producto}</td>
                    <td>{lote.area}</td>
                    <td>
                      <span className={`status-badge ${lote.estado}`}>
                        {lote.estado === 'completado' ? '✅' : lote.estado === 'en_proceso' ? '⚡' : '⏳'} 
                        {lote.estado === 'en_proceso' ? 'En Proceso' : lote.estado === 'completado' ? 'Completado' : 'Pendiente'}
                      </span>
                    </td>
                    <td>
                      <div className="progress-mini">
                        <div className="progress-mini-bar">
                          <div className="progress-mini-fill" style={{ width: `${lote.progreso}%` }}></div>
                        </div>
                        <span>{lote.progreso}%</span>
                      </div>
                    </td>
                    <td>{lote.cantidad.toLocaleString()}</td>
                    <td>{lote.horasAtraso > 36 ? `${lote.horasAtraso}h 🚨` : '-'}</td>
                  </tr>
                ))}
                {lotesRecientes.length === 0 && (
                  <tr><td colSpan="7" className="empty">No hay lotes recientes</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="table-card">
          <div className="table-header">
            <h4>⚙️ Estado de Máquinas</h4>
            <div className="machines-stats">
              <span className="online">🟢 {maquinas.filter(m => m.estado === 'disponible').length} disponibles</span>
              <span className="warning">🟡 {maquinas.filter(m => m.estado === 'ocupada').length} ocupadas</span>
            </div>
          </div>
          <div className="machines-grid-scroll">
            <div className="machines-grid">
              {maquinas.slice(0, 8).map(maquina => (
                <div key={maquina.id} className={`machine-card ${maquina.estado === 'ocupada' ? 'ocupada' : 'disponible'}`}>
                  <div className="machine-header">
                    <span className="machine-id">{maquina.codigo || maquina.id}</span>
                    <span className={`machine-status ${maquina.estado === 'ocupada' ? 'ocupada' : 'disponible'}`}></span>
                  </div>
                  <span className="machine-name">{maquina.nombre}</span>
                  <div className="machine-metrics">
                    <span>⚡ Rendimiento: {maquina.eficiencia || 85}%</span>
                    <span>📦 Velocidad: {maquina.velocidad || 1800}/h</span>
                  </div>
                  <div className="machine-progress">
                    <div className="machine-bar">
                      <div className="machine-fill" style={{ width: `${maquina.eficiencia || 85}%` }}></div>
                    </div>
                  </div>
                  {maquina.lote_actual && <div className="machine-footer">📦 Lote: {maquina.lote_actual}</div>}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="dashboard-footer">
        <div className="footer-left">
          <span className={`status-dot ${conectado ? 'active' : ''}`}></span>
          <span>{conectado ? 'Actualización en tiempo real' : 'Sin conexión al servidor'}</span>
          <span>📊 {metricas.lotes.activos} lotes activos</span>
          <span>⭐ {metricas.lotes.completados} completados</span>
          <span>🚨 {metricas.lotes.retrasados} atrasados</span>
          <span>📦 {metricas.lotes.piezasAtrasadas.toLocaleString()} piezas atrasadas</span>
          <span>🏭 {metricas.produccion.total.toLocaleString()} piezas totales</span>
        </div>
        <div className="footer-right">
          <span>TEGRA PRODUCTION v4.0</span>
          <span className="build">Dashboard Ultra Premium</span>
        </div>
      </footer>

      {/* Botón Scroll Top */}
      <button className={`scroll-top ${showScrollTop ? 'visible' : ''}`} onClick={() => mainContentRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}>↑</button>

      {/* Último Movimiento */}
      {ultimoMovimiento && (
        <div className="last-movement">
          <span>🔄</span>
          <span>{ultimoMovimiento.lote} → {ultimoMovimiento.area}</span>
          <span>ahora</span>
        </div>
      )}
    </div>
  );
};

export default Dashboard;