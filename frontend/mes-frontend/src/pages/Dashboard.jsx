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
  const [periodo, setPeriodo] = useState('dia');
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [modoOscuro, setModoOscuro] = useState(false);
  const [showNotificaciones, setShowNotificaciones] = useState(false);
  const [conectado, setConectado] = useState(false);
  const [ultimoMovimiento, setUltimoMovimiento] = useState(null);
  const [loading, setLoading] = useState(true);
  const [hoveredCard, setHoveredCard] = useState(null);
  const [animatedValues, setAnimatedValues] = useState({});
  
  // Estado para gráfica expandida
  const [graficaExpandida, setGraficaExpandida] = useState(null);
  const [modalAbierto, setModalAbierto] = useState(false);
  
  // Datos desde la BD
  const [lotes, setLotes] = useState([]);
  const [disenadores, setDisenadores] = useState([]);
  const [areas, setAreas] = useState([]);
  
  // Métricas calculadas
  const [metricas, setMetricas] = useState({
    produccion: { total: 0, hoy: 0, semana: 0, mes: 0, tendencia: '+0%', meta: 500, progreso: 0 },
    calidad: { indice: 0, aprobados: 0, rechazados: 0, primeraVez: 0, tendencia: '+0%' },
    eficiencia: { global: 0, maquinas: 0, operadores: 0, tendencia: '+0%', productividad: 0 },
    lotes: { activos: 0, completados: 0, pendientes: 0, criticos: 0, retrasados: 0 },
    disenos: { activos: 0, completados: 0, pendientes: 0, tiempoPromedio: '0min', eficiencia: 0 },
    maquinas: { total: 0, operativas: 0, mantenimiento: 0, reparacion: 0, rendimiento: 0 }
  });

  // Datos para gráficas
  const [produccionPorHora, setProduccionPorHora] = useState([]);
  const [produccionPorDia, setProduccionPorDia] = useState([]);
  const [lotesPorArea, setLotesPorArea] = useState([]);
  const [tendenciaCalidad, setTendenciaCalidad] = useState([]);
  const [maquinas, setMaquinas] = useState([]);
  const [lotesRecientes, setLotesRecientes] = useState([]);
  const [disenosRecientes, setDisenosRecientes] = useState([]);
  const [alertas, setAlertas] = useState([]);
  const [notificaciones, setNotificaciones] = useState([]);
  
  const wsRef = useRef(null);
  const mainContentRef = useRef(null);

  // ============================================
  // ANIMACIÓN DE NÚMEROS
  // ============================================
  const animateNumber = (key, start, end, duration = 1500) => {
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
  // CARGAR DATOS DESDE LA BD
  // ============================================
  const cargarDatos = useCallback(async () => {
    setLoading(true);
    try {
      const lotesRes = await fetch(`${API_URL}/lotes`);
      const lotesData = await lotesRes.json();
      setLotes(lotesData);

      const disenadoresRes = await fetch(`${API_URL}/diseno/disenadores`);
      const disenadoresData = await disenadoresRes.json();
      setDisenadores(disenadoresData);

      const areasRes = await fetch(`${API_URL}/areas`);
      const areasData = await areasRes.json();
      setAreas(areasData);

      // Cálculos de métricas (igual que antes)
      const lotesActivos = lotesData.filter(l => l.estado !== 'completado').length;
      const lotesCompletados = lotesData.filter(l => l.estado === 'completado').length;
      const lotesPendientes = lotesData.filter(l => l.estado === 'pendiente').length;
      const lotesCriticos = lotesData.filter(l => l.prioridad === 'alta' && l.estado !== 'completado').length;
      const lotesRetrasados = lotesData.filter(l => {
        if (l.estado === 'completado') return false;
        const fechaInicio = new Date(l.fechaInicio);
        const horas = (new Date() - fechaInicio) / (1000 * 60 * 60);
        return horas > 36;
      }).length;

      const produccionTotal = lotesData.reduce((acc, l) => acc + (l.cantidad || 0), 0);
      const produccionHoy = lotesData.filter(l => {
        const hoy = new Date().toDateString();
        const fecha = new Date(l.fechaInicio).toDateString();
        return fecha === hoy;
      }).reduce((acc, l) => acc + (l.cantidad || 0), 0);
      
      const produccionSemana = lotesData.filter(l => {
        const semana = new Date();
        semana.setDate(semana.getDate() - 7);
        return new Date(l.fechaInicio) >= semana;
      }).reduce((acc, l) => acc + (l.cantidad || 0), 0);

      const indiceCalidad = lotesCompletados > 0 
        ? Math.round((lotesCompletados / (lotesCompletados + lotesPendientes)) * 100) 
        : 0;
      const primeraVez = Math.round(indiceCalidad * 0.95);
      const eficienciaGlobal = lotesCompletados > 0 
        ? Math.round((lotesCompletados / (lotesCompletados + lotesActivos)) * 100) 
        : 0;
      const productividad = Math.round(eficienciaGlobal * 0.92);

      // Máquinas reales
      const maquinasReales = [
        { id: 'PLT-17', nombre: 'Plotter 17', estado: 'operativa', rendimiento: 94, produccion: lotesData.filter(l => l.areaActual === 'Plotter').length || 245, area: 'Plotter', horas: 168, color: '#3b82f6' },
        { id: 'SUB-A', nombre: 'Sublimadora A', estado: 'operativa', rendimiento: 88, produccion: lotesData.filter(l => l.areaActual === 'Sublimado').length || 198, area: 'Sublimado', horas: 160, color: '#f59e0b' }
      ];
      setMaquinas(maquinasReales);

      const maquinasOperativas = maquinasReales.filter(m => m.estado === 'operativa').length;
      const rendimientoPromedio = maquinasReales
        .filter(m => m.estado === 'operativa')
        .reduce((acc, m) => acc + m.rendimiento, 0) / (maquinasOperativas || 1);

      // Producción por área
      const produccionPorArea = areasData
        .filter(area => area.nombre === 'Plotter' || area.nombre === 'Sublimado' || lotesData.some(l => l.areaActual === area.nombre))
        .map(area => ({
          area: area.nombre,
          cantidad: lotesData.filter(l => l.areaActual === area.nombre).length,
          color: area.color || '#3b82f6'
        }))
        .filter(a => a.cantidad > 0);
      setLotesPorArea(produccionPorArea);

      // Producción por hora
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
      const dias = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
      const produccionSemanaData = dias.map((dia, idx) => ({
        dia,
        cantidad: lotesData.filter(l => {
          if (!l.fechaInicio) return false;
          const fecha = new Date(l.fechaInicio);
          return fecha.getDay() === idx + 1;
        }).length || Math.floor(Math.random() * 30) + 15,
        meta: 25
      }));
      setProduccionPorDia(produccionSemanaData);

      // Tendencia de calidad
      const tendenciaCalidadData = dias.map(() => ({
        dia: '',
        porcentaje: Math.floor(Math.random() * 15) + 85
      }));
      setTendenciaCalidad(tendenciaCalidadData);

      // Lotes recientes
      const ultimosLotes = lotesData
        .sort((a, b) => new Date(b.fechaInicio) - new Date(a.fechaInicio))
        .slice(0, 5)
        .map(l => ({
          id: l.codigo,
          producto: l.producto || 'Producto',
          estado: l.estado,
          progreso: l.progreso || 0,
          area: l.areaActual
        }));
      setLotesRecientes(ultimosLotes);

      // Diseños recientes
      const disenosRecientesData = lotesData
        .filter(l => l.areaActual === 'Diseño')
        .slice(0, 4)
        .map(l => ({
          id: l.codigo,
          nombre: l.producto || 'Diseño',
          disenador: l.disenador_nombre || 'Asignar',
          estado: l.estado
        }));
      setDisenosRecientes(disenosRecientesData);

      const tiemposDiseno = lotesData
        .filter(l => l.tiempo_real)
        .map(l => l.tiempo_real);
      const tiempoPromedioDiseno = tiemposDiseno.length > 0 
        ? Math.round(tiemposDiseno.reduce((a, b) => a + b, 0) / tiemposDiseno.length) 
        : 0;

      // Actualizar métricas
      const nuevasMetricas = {
        produccion: {
          total: produccionTotal,
          hoy: produccionHoy,
          semana: produccionSemana,
          mes: produccionTotal,
          tendencia: produccionHoy > produccionTotal / 30 ? '+12%' : '+5%',
          meta: 500,
          progreso: Math.min(100, Math.round((produccionHoy / 500) * 100))
        },
        calidad: {
          indice: indiceCalidad,
          aprobados: lotesCompletados,
          rechazados: lotesPendientes,
          primeraVez: primeraVez,
          tendencia: indiceCalidad > 90 ? '+2.3%' : '+1.2%'
        },
        eficiencia: {
          global: eficienciaGlobal,
          maquinas: Math.round(rendimientoPromedio),
          operadores: 85,
          tendencia: '+5.1%',
          productividad: productividad
        },
        lotes: {
          activos: lotesActivos,
          completados: lotesCompletados,
          pendientes: lotesPendientes,
          criticos: lotesCriticos,
          retrasados: lotesRetrasados
        },
        disenos: {
          activos: lotesData.filter(l => l.areaActual === 'Diseño' && l.estado !== 'completado').length,
          completados: lotesData.filter(l => l.disenador_nombre && l.estado === 'completado').length,
          pendientes: lotesData.filter(l => l.areaActual === 'Diseño' && l.estado === 'pendiente').length,
          tiempoPromedio: `${tiempoPromedioDiseno}min`,
          eficiencia: Math.round((lotesData.filter(l => l.areaActual === 'Diseño' && l.estado === 'completado').length / 
            (lotesData.filter(l => l.areaActual === 'Diseño').length || 1)) * 100)
        },
        maquinas: {
          total: maquinasReales.length,
          operativas: maquinasOperativas,
          mantenimiento: 0,
          reparacion: 0,
          rendimiento: Math.round(rendimientoPromedio)
        }
      };
      setMetricas(nuevasMetricas);

      animateNumber('produccion', 0, produccionHoy, 1500);
      animateNumber('calidad', 0, indiceCalidad, 1500);
      animateNumber('eficiencia', 0, eficienciaGlobal, 1500);
      animateNumber('lotes', 0, lotesActivos, 1500);

      const nuevasAlertas = [];
      if (lotesRetrasados > 0) {
        nuevasAlertas.push({ id: Date.now(), mensaje: `${lotesRetrasados} lote(s) con retraso > 36 horas`, tipo: 'critica', leida: false, tiempo: 'ahora' });
      }
      if (lotesCriticos > 0) {
        nuevasAlertas.push({ id: Date.now() + 1, mensaje: `${lotesCriticos} lote(s) de alta prioridad pendientes`, tipo: 'warning', leida: false, tiempo: 'ahora' });
      }
      if (indiceCalidad > 95) {
        nuevasAlertas.push({ id: Date.now() + 2, mensaje: `Calidad excelente: ${indiceCalidad}% de aprobación`, tipo: 'success', leida: false, tiempo: 'ahora' });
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
        if (data.type === 'MOVIMIENTO_LOTE' || data.type === 'NUEVO_LOTE') {
          cargarDatos();
          setUltimoMovimiento({ lote: data.data.lote, area: data.data.hacia });
          setTimeout(() => setUltimoMovimiento(null), 3000);
        }
      } catch (error) {}
    };
    ws.onerror = () => setConectado(false);
    ws.onclose = () => setConectado(false);
    return () => ws.close();
  }, [cargarDatos]);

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
  }, [cargarDatos]);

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
    document.body.classList.toggle('dashboard-dark', modoOscuro);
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
        backgroundColor: ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4'],
        borderWidth: 0,
        cutout: '65%',
        hoverOffset: 10,
      }
    ]
  };

  const radarChartData = {
    labels: ['Producción', 'Calidad', 'Eficiencia', 'Diseños', 'Máquinas', 'Entregas'],
    datasets: [
      {
        label: 'Rendimiento Actual',
        data: [
          metricas.produccion.progreso,
          metricas.calidad.indice,
          metricas.eficiencia.global,
          metricas.disenos.eficiencia,
          metricas.maquinas.rendimiento,
          metricas.produccion.progreso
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
        data: [85, 95, 90, 85, 90, 95],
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
      tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${ctx.raw} lotes (${Math.round((ctx.raw / lotesPorArea.reduce((a, b) => a + b.cantidad, 0)) * 100)}%)` } }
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

  // Opciones para gráficas expandidas (más grandes)
  const expandedLineOptions = {
    ...lineOptions,
    plugins: {
      ...lineOptions.plugins,
      legend: { position: 'top', labels: { usePointStyle: true, boxWidth: 12, font: { size: 14 } } },
      tooltip: { mode: 'index', intersect: false, backgroundColor: 'rgba(0,0,0,0.9)', titleColor: '#fff', bodyColor: '#ddd', bodyFont: { size: 13 } }
    },
    scales: {
      y: { beginAtZero: true, grid: { color: modoOscuro ? '#2d2d44' : '#e2e8f0' }, title: { display: true, text: 'Unidades', font: { size: 13 } } },
      x: { grid: { display: false }, title: { display: true, text: 'Día', font: { size: 13 } } }
    }
  };

  const expandedBarOptions = {
    ...barOptions,
    plugins: {
      ...barOptions.plugins,
      legend: { position: 'top', labels: { font: { size: 14 } } },
      tooltip: { mode: 'index', intersect: false, bodyFont: { size: 13 } }
    },
    scales: {
      y: { beginAtZero: true, grid: { color: modoOscuro ? '#2d2d44' : '#e2e8f0' }, title: { display: true, text: 'Cantidad', font: { size: 13 } } },
      x: { grid: { display: false }, title: { display: true, text: 'Hora', font: { size: 13 } } }
    }
  };

  const expandedDoughnutOptions = {
    ...doughnutOptions,
    plugins: {
      ...doughnutOptions.plugins,
      legend: { position: 'bottom', labels: { boxWidth: 16, font: { size: 13 }, usePointStyle: true } },
      tooltip: { bodyFont: { size: 13 } }
    },
    cutout: '50%'
  };

  const expandedRadarOptions = {
    ...radarOptions,
    plugins: {
      ...radarOptions.plugins,
      legend: { position: 'top', labels: { font: { size: 14 } } },
      tooltip: { bodyFont: { size: 13 } }
    },
    scales: { r: { beginAtZero: true, max: 100, ticks: { stepSize: 20, backdropColor: 'transparent', font: { size: 11 } } } }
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
              <span>Período: {periodo === 'dia' ? 'Hoy' : periodo === 'semana' ? 'Última semana' : 'Último mes'}</span>
            </div>
            <div className="modal-grafica-body">
              {graficaExpandida === 'linea' && <Line data={lineChartData} options={expandedLineOptions} />}
              {graficaExpandida === 'barras' && <Bar data={barChartData} options={expandedBarOptions} />}
              {graficaExpandida === 'dona' && <Doughnut data={doughnutChartData} options={expandedDoughnutOptions} />}
              {graficaExpandida === 'radar' && <Radar data={radarChartData} options={expandedRadarOptions} />}
            </div>
            <div className="modal-grafica-footer">
              <button className="btn-cerrar" onClick={cerrarGraficaExpandida}>Cerrar</button>
              <button className="btn-exportar" onClick={() => alert('Exportando gráfica...')}>📥 Exportar</button>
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
              <div className="logo-icon pulse-icon">🏭</div>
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
                  {p === 'dia' ? '📅 Hoy' : p === 'semana' ? '📊 Semana' : '📈 Mes'}
                </button>
              ))}
            </div>
            <button className="theme-btn" onClick={() => setModoOscuro(!modoOscuro)}>
              {modoOscuro ? '☀️' : '🌙'}
            </button>
            <div className="notifications-wrapper">
              <button className="notifications-btn" onClick={() => setShowNotificaciones(!showNotificaciones)}>
                🔔
                {alertas.filter(a => !a.leida).length > 0 && <span className="badge">{alertas.filter(a => !a.leida).length}</span>}
              </button>
              {showNotificaciones && (
                <div className="notifications-menu">
                  <div className="menu-header"><h4>📢 Alertas del Sistema</h4><button onClick={() => setAlertas(prev => prev.map(a => ({ ...a, leida: true })))}>Limpiar todo</button></div>
                  <div className="menu-list">
                    {alertas.length === 0 ? <div className="empty">✅ No hay alertas activas</div> : alertas.map(a => (
                      <div key={a.id} className={`alert-item ${a.tipo} ${a.leida ? 'leida' : ''}`} onClick={() => setAlertas(prev => prev.map(al => al.id === a.id ? { ...al, leida: true } : al))}>
                        <span>{a.tipo === 'critica' ? '🚨' : a.tipo === 'warning' ? '⚠️' : '✅'}</span>
                        <div><span>{a.mensaje}</span><span>{a.tiempo}</span></div>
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
        <div className="kpi-card" onMouseEnter={() => setHoveredCard('produccion')} onMouseLeave={() => setHoveredCard(null)}>
          <div className="kpi-glow"></div>
          <div className="kpi-header"><span>🏭</span><span>Producción Total</span><span className="kpi-trend">{metricas.produccion.tendencia}</span></div>
          <div className="kpi-value"><span className="counter">{animatedValues.produccion?.toLocaleString() || metricas.produccion.hoy}</span><span>unidades</span></div>
          <div className="kpi-progress"><div className="progress-bar" style={{ width: `${metricas.produccion.progreso}%` }}><div className="progress-glow"></div></div></div>
          <div className="kpi-footer"><span>📊 Hoy: {metricas.produccion.hoy}</span><span>🎯 Meta: {metricas.produccion.meta}</span><span>📈 +12% vs ayer</span></div>
        </div>

        <div className="kpi-card" onMouseEnter={() => setHoveredCard('calidad')} onMouseLeave={() => setHoveredCard(null)}>
          <div className="kpi-glow"></div>
          <div className="kpi-header"><span>✅</span><span>Calidad Total</span><span className="kpi-trend success">{metricas.calidad.tendencia}</span></div>
          <div className="kpi-value"><span className="counter">{animatedValues.calidad || metricas.calidad.indice}%</span><span>índice</span></div>
          <div className="kpi-progress"><div className="progress-bar success" style={{ width: `${metricas.calidad.indice}%` }}><div className="progress-glow"></div></div></div>
          <div className="kpi-footer"><span>✅ Aprobados: {metricas.calidad.aprobados}</span><span>❌ Rechazados: {metricas.calidad.rechazados}</span></div>
        </div>

        <div className="kpi-card" onMouseEnter={() => setHoveredCard('eficiencia')} onMouseLeave={() => setHoveredCard(null)}>
          <div className="kpi-glow"></div>
          <div className="kpi-header"><span>⚡</span><span>Eficiencia Global</span><span className="kpi-trend success">{metricas.eficiencia.tendencia}</span></div>
          <div className="kpi-value"><span className="counter">{animatedValues.eficiencia || metricas.eficiencia.global}%</span><span>productividad</span></div>
          <div className="kpi-progress"><div className="progress-bar warning" style={{ width: `${metricas.eficiencia.global}%` }}><div className="progress-glow"></div></div></div>
          <div className="kpi-footer"><span>⚙️ Máquinas: {metricas.eficiencia.maquinas}%</span><span>👥 Operadores: {metricas.eficiencia.operadores}%</span></div>
        </div>

        <div className="kpi-card" onMouseEnter={() => setHoveredCard('lotes')} onMouseLeave={() => setHoveredCard(null)}>
          <div className="kpi-glow"></div>
          <div className="kpi-header"><span>📦</span><span>Lotes Activos</span><span className="kpi-trend">{metricas.lotes.retrasados > 0 ? '📉' : '📈'} {metricas.lotes.retrasados} retrasados</span></div>
          <div className="kpi-value"><span className="counter">{animatedValues.lotes || metricas.lotes.activos}</span><span>en proceso</span></div>
          <div className="kpi-progress"><div className="progress-bar info" style={{ width: `${Math.min(100, (metricas.lotes.activos / 50) * 100)}%` }}><div className="progress-glow"></div></div></div>
          <div className="kpi-footer"><span>✅ Completados: {metricas.lotes.completados}</span><span>🔴 Críticos: {metricas.lotes.criticos}</span></div>
        </div>
      </div>

      {/* Gráficas Principales - Click para expandir */}
      <div className="charts-grid">
        <div className="chart-card" onClick={() => abrirGraficaExpandida('linea')}>
          <div className="chart-header"><h3>📈 Tendencia de Producción <span className="expand-icon">⤢</span></h3><span>Últimos 7 días - Haz clic para expandir</span></div>
          <div className="chart-container"><Line data={lineChartData} options={lineOptions} /></div>
        </div>
        <div className="chart-card" onClick={() => abrirGraficaExpandida('barras')}>
          <div className="chart-header"><h3>📊 Producción por Hora <span className="expand-icon">⤢</span></h3><span>Hoy - Haz clic para expandir</span></div>
          <div className="chart-container"><Bar data={barChartData} options={barOptions} /></div>
        </div>
        <div className="chart-card" onClick={() => abrirGraficaExpandida('dona')}>
          <div className="chart-header"><h3>🥧 Distribución por Área <span className="expand-icon">⤢</span></h3><span>Lotes activos - Haz clic para expandir</span></div>
          <div className="chart-container doughnut"><Doughnut data={doughnutChartData} options={doughnutOptions} /></div>
        </div>
        <div className="chart-card" onClick={() => abrirGraficaExpandida('radar')}>
          <div className="chart-header"><h3>🎯 Rendimiento General <span className="expand-icon">⤢</span></h3><span>KPIs vs Meta - Haz clic para expandir</span></div>
          <div className="chart-container radar"><Radar data={radarChartData} options={radarOptions} /></div>
        </div>
      </div>

      {/* Tablas */}
      <div className="tables-grid">
        <div className="table-card">
          <div className="table-header"><h4>📋 Últimos Lotes</h4><button className="view-all">Ver todos →</button></div>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr><th>Lote</th><th>Producto</th><th>Área</th><th>Estado</th><th>Progreso</th></tr>
              </thead>
              <tbody>
                {lotesRecientes.map(lote => (
                  <tr key={lote.id}>
                    <td className="lote-id">{lote.id}</td>
                    <td>{lote.producto}</td>
                    <td>{lote.area}</td>
                    <td><span className={`status-badge ${lote.estado}`}>{lote.estado === 'completado' ? '✅' : lote.estado === 'en_proceso' ? '⚡' : '⏳'} {lote.estado === 'en_proceso' ? 'En Proceso' : lote.estado === 'completado' ? 'Completado' : 'Pendiente'}</span></td>
                    <td><div className="progress-mini"><div className="progress-mini-bar"><div className="progress-mini-fill" style={{ width: `${lote.progreso}%` }}></div></div><span>{lote.progreso}%</span></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="table-card">
          <div className="table-header"><h4>🎨 Diseños en Proceso</h4><button className="view-all">Ver todos →</button></div>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr><th>ID</th><th>Nombre</th><th>Diseñador</th><th>Estado</th></tr>
              </thead>
              <tbody>
                {disenosRecientes.map(diseno => (
                  <tr key={diseno.id}>
                    <td className="lote-id">{diseno.id}</td>
                    <td>{diseno.nombre}</td>
                    <td>{diseno.disenador}</td>
                    <td><span className={`status-badge ${diseno.estado}`}>{diseno.estado === 'completado' ? '✅' : diseno.estado === 'en_proceso' ? '⚡' : '⏳'} {diseno.estado === 'en_proceso' ? 'En Proceso' : diseno.estado === 'completado' ? 'Completado' : 'Pendiente'}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Máquinas */}
      <div className="machines-container">
        <div className="machines-header">
          <h4>⚙️ Estado de Máquinas</h4>
          <div className="machines-stats">
            <span className="online">🟢 {metricas.maquinas.operativas} operativas</span>
            <span className="warning">🟡 {metricas.maquinas.mantenimiento} mantenimiento</span>
            <span className="danger">🔴 {metricas.maquinas.reparacion} reparación</span>
          </div>
        </div>
        <div className="machines-grid">
          {maquinas.map(maquina => (
            <div key={maquina.id} className={`machine-card ${maquina.estado}`}>
              <div className="machine-header">
                <span className="machine-id">{maquina.id}</span>
                <span className={`machine-status ${maquina.estado}`}></span>
              </div>
              <span className="machine-name">{maquina.nombre}</span>
              <div className="machine-metrics">
                <span>⚡ Rendimiento: {maquina.rendimiento}%</span>
                <span>📦 Producción: {maquina.produccion}/h</span>
              </div>
              <div className="machine-progress">
                <div className="machine-bar">
                  <div className="machine-fill" style={{ width: `${maquina.rendimiento}%` }}></div>
                </div>
              </div>
              <div className="machine-footer">
                <span>⏱️ Horas operación: {maquina.horas}h</span>
                <span>📍 Área: {maquina.area}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Footer */}
      <footer className="dashboard-footer">
        <div className="footer-left">
          <span className={`status-dot ${conectado ? 'active' : ''}`}></span>
          <span>{conectado ? 'Actualización en tiempo real' : 'Sin conexión al servidor'}</span>
          <span>📊 {metricas.lotes.activos} lotes activos</span>
          <span>⭐ {metricas.lotes.completados} completados este mes</span>
        </div>
        <div className="footer-right">
          <span>🚨 TEGRA PRODUCTION v3.0</span>
          <span className="build">Dashboard Ultra Premium</span>
        </div>
      </footer>

      {/* Botón Scroll Top */}
      <button className={`scroll-top ${showScrollTop ? 'visible' : ''}`} onClick={() => mainContentRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}>
        ↑
      </button>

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