import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import './DisenoProduccion.css';
import { useProduccion } from '../../context/ProduccionContext';
import { useWebSocket } from '../../context/WebSocketContext';

const API_URL = 'http://localhost:5001/api';
const WS_URL = 'ws://localhost:5002';
const STORAGE_KEY_DISENO = 'diseno_produccion_tiempos';
const AUTO_REFRESH = 30000;

const DisenoProduccion = () => {
  const { agregarEvento: agregarEventoGlobal } = useProduccion();
  const { connected: wsConnected, lastMessage } = useWebSocket();

  const [loading, setLoading] = useState(true);
  const [vista, setVista] = useState('tablero');
  const [turnoSeleccionado, setTurnoSeleccionado] = useState('todos');
  const [disenadorSeleccionado, setDisenadorSeleccionado] = useState('todos');
  const [busqueda, setBusqueda] = useState('');
  const [showModalDetalle, setShowModalDetalle] = useState(false);
  const [showModalAsignar, setShowModalAsignar] = useState(false);
  const [showModalHoraDetalle, setShowModalHoraDetalle] = useState(false);
  const [showModalFinalizar, setShowModalFinalizar] = useState(false);
  const [showModalValidar, setShowModalValidar] = useState(false);
  const [disenoSeleccionado, setDisenoSeleccionado] = useState(null);
  const [horaSeleccionada, setHoraSeleccionada] = useState(null);
  const [loteParaFinalizar, setLoteParaFinalizar] = useState(null);
  const [codigoValidacion, setCodigoValidacion] = useState('');
  const [modoOscuro, setModoOscuro] = useState(() => localStorage.getItem('modoOscuroDiseno') === 'true');
  const [tiempoReal, setTiempoReal] = useState(new Date());
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [vistaDisenos, setVistaDisenos] = useState('grid');
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [ordenarPor, setOrdenarPor] = useState('fechaInicio');
  const [ordenDireccion, setOrdenDireccion] = useState('desc');
  const [conectado, setConectado] = useState(false);
  const [notificaciones, setNotificaciones] = useState([]);
  const [vistaCompacta, setVistaCompacta] = useState(false);
  
  const [disenadores, setDisenadores] = useState([]);
  const [lotesDiseno, setLotesDiseno] = useState([]);
  const [lotesPublicos, setLotesPublicos] = useState([]);
  const [lotesPrivados, setLotesPrivados] = useState([]);
  const [estadisticas, setEstadisticas] = useState({
    totalLotes: 0, enProceso: 0, completados: 0, tiempoPromedio: 0, eficiencia: 0
  });
  
  const [produccionPorHora, setProduccionPorHora] = useState([]);
  const [picoProduccion, setPicoProduccion] = useState({ hora: '--:--', cantidad: 0 });
  const [turnos, setTurnos] = useState([]);
  
  const [loteParaAsignar, setLoteParaAsignar] = useState(null);
  const [disenadorDestino, setDisenadorDestino] = useState('');
  const [notasAsignacion, setNotasAsignacion] = useState('');
  
  const [codigoEscaneado, setCodigoEscaneado] = useState('');
  const [modoEscaner, setModoEscaner] = useState(true);
  const [mensajeEscaner, setMensajeEscaner] = useState('📡 Escáner listo');
  const [tipoMensaje, setTipoMensaje] = useState('info');
  const [animacionActiva, setAnimacionActiva] = useState(false);
  const [escaneando, setEscaneando] = useState(false);

  const [tiemposProduccion, setTiemposProduccion] = useState(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY_DISENO)) || {}; } catch { return {}; }
  });
  
  const wsRef = useRef(null);
  const mainContentRef = useRef(null);
  const scannerInputRef = useRef(null);
  const produccionIntervalRef = useRef(null);
  const cronometroIntervalRef = useRef(null);

  useEffect(() => { localStorage.setItem(STORAGE_KEY_DISENO, JSON.stringify(tiemposProduccion)); }, [tiemposProduccion]);
  useEffect(() => { localStorage.setItem('modoOscuroDiseno', modoOscuro); }, [modoOscuro]);

  const determinarTurnoActual = () => {
    const hora = new Date().getHours();
    if (hora >= 6 && hora < 14) return 'mañana';
    if (hora >= 14 && hora < 22) return 'tarde';
    return 'noche';
  };

  const mostrarNotificacion = useCallback((mensaje, tipo = 'info') => {
    const id = Date.now() + Math.random();
    setNotificaciones(prev => [...prev.slice(-4), { id, mensaje, tipo }]);
    setTimeout(() => setNotificaciones(prev => prev.filter(n => n.id !== id)), 4000);
  }, []);

  const formatTiempo = useCallback((minutos) => {
    if (!minutos && minutos !== 0) return '0min';
    if (minutos < 60) return `${Math.round(minutos)}min`;
    const h = Math.floor(minutos / 60);
    const m = Math.round(minutos % 60);
    return `${h}h ${m}m`;
  }, []);

  const formatFecha = useCallback((fecha) => {
    if (!fecha) return '-';
    return new Date(fecha).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  }, []);

  const formatNumber = useCallback((num) => {
    if (!num && num !== 0) return '0';
    return Math.round(num).toLocaleString('es-ES');
  }, []);

  const calcularProduccionPorHora = useCallback((lotes) => {
    const ahora = new Date();
    const horas = [];
    for (let i = 23; i >= 0; i--) {
      const horaFecha = new Date(ahora);
      horaFecha.setHours(ahora.getHours() - i, 0, 0, 0);
      const horaInicio = new Date(horaFecha);
      const horaFin = new Date(horaFecha);
      horaFin.setHours(horaFin.getHours() + 1);
      
      const lotesEnHora = lotes.filter(l => {
        const fi = l.fechaInicio || l.fecha_inicio;
        const ff = l.fechaFin || l.fecha_fin;
        const fechaInicio = fi ? new Date(fi) : null;
        const fechaFin = ff ? new Date(ff) : null;
        if (fechaInicio && fechaInicio >= horaInicio && fechaInicio < horaFin) return true;
        if (fechaFin && fechaFin >= horaInicio && fechaFin < horaFin) return true;
        if (fechaInicio && fechaInicio < horaFin && (!fechaFin || fechaFin > horaInicio)) return true;
        return false;
      });
      
      const iniciados = lotes.filter(l => {
        const fi = l.fechaInicio || l.fecha_inicio;
        if (!fi) return false;
        const d = new Date(fi);
        return d >= horaInicio && d < horaFin;
      }).length;
      
      const finalizados = lotes.filter(l => {
        const ff = l.fechaFin || l.fecha_fin;
        if (!ff) return false;
        const d = new Date(ff);
        return d >= horaInicio && d < horaFin;
      }).length;
      
      const finalizadosEnHora = lotes.filter(l => {
        const ff = l.fechaFin || l.fecha_fin;
        if (!ff) return false;
        const d = new Date(ff);
        return d >= horaInicio && d < horaFin && (l.tiempoReal || l.tiempo_real);
      });
      
      const tiempoPromedio = finalizadosEnHora.length > 0
        ? Math.round(finalizadosEnHora.reduce((acc, l) => acc + (l.tiempoReal || l.tiempo_real || 0), 0) / finalizadosEnHora.length)
        : 0;
      
      horas.push({
        hora: horaFecha.getHours(),
        rango: `${String(horaFecha.getHours()).padStart(2, '0')}:00 - ${String(horaFecha.getHours() + 1).padStart(2, '0')}:00`,
        iniciados, finalizados, total: iniciados + finalizados, tiempoPromedio,
        eficiencia: finalizadosEnHora.length > 0 ? Math.min(100, Math.round((finalizados / (iniciados || 1)) * 100)) : 0,
        lotes: lotesEnHora
      });
    }
    setProduccionPorHora(horas);
    const pico = horas.reduce((max, h) => h.total > max.cantidad ? { hora: h.rango, cantidad: h.total } : max, { hora: '--:--', cantidad: 0 });
    setPicoProduccion(pico);
  }, []);

  const calcularTurnos = useCallback((lotes) => {
    const turnosData = [
      { id: 'mañana', nombre: 'Turno Mañana', horario: '06:00 - 14:00', color: '#3b82f6' },
      { id: 'tarde', nombre: 'Turno Tarde', horario: '14:00 - 22:00', color: '#f59e0b' },
      { id: 'noche', nombre: 'Turno Noche', horario: '22:00 - 06:00', color: '#8b5cf6' }
    ];
    const turnosCalculados = turnosData.map(turno => {
      const lotesTurno = lotes.filter(l => l.turno === turno.id);
      const completados = lotesTurno.filter(l => l.estado === 'completado').length;
      const enProceso = lotesTurno.filter(l => l.estado === 'en_proceso').length;
      return { ...turno, total: lotesTurno.length, completados, enProceso, eficiencia: lotesTurno.length > 0 ? Math.round((completados / lotesTurno.length) * 100) : 0, estado: determinarTurnoActual() === turno.id ? 'activo' : 'inactivo' };
    });
    setTurnos(turnosCalculados);
  }, []);

  const fetchAPI = useCallback(async (url, options = {}) => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);
      const response = await fetch(url, { ...options, signal: controller.signal });
      clearTimeout(timeoutId);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (error) { throw error; }
  }, []);

  const cargarDisenadores = useCallback(async () => {
    try {
      const data = await fetchAPI(`${API_URL}/diseno/disenadores`);
      const lista = Array.isArray(data) ? data : [];
      setDisenadores(lista);
      console.log('👥 Diseñadores:', lista.length);
    } catch (error) { console.error('Error diseñadores:', error); }
  }, [fetchAPI]);

  const cargarLotesDiseno = useCallback(async () => {
    try {
      const [todosRes, publicosRes, privadosRes, estRes] = await Promise.allSettled([
        fetchAPI(`${API_URL}/lotes`),
        fetchAPI(`${API_URL}/diseno/lotes-publicos`),
        fetchAPI(`${API_URL}/diseno/lotes-pendientes`),
        fetchAPI(`${API_URL}/diseno/estadisticas/0`)
      ]);
      
      const todos = todosRes.status === 'fulfilled' ? (Array.isArray(todosRes.value) ? todosRes.value : []) : [];
      const enDiseno = todos.filter(l => (l.areaActual || l.area_actual) === 'Diseño');
      
      const publicos = publicosRes.status === 'fulfilled' ? (Array.isArray(publicosRes.value) ? publicosRes.value : enDiseno.filter(l => !l.disenadorAsignado && !l.disenador_asignado)) : [];
      const privados = privadosRes.status === 'fulfilled' ? (Array.isArray(privadosRes.value) ? privadosRes.value : enDiseno.filter(l => l.tipoAsignacion === 'privada' || l.tipo_asignacion === 'privada')) : [];
      
      setLotesDiseno(enDiseno);
      setLotesPublicos(publicos);
      setLotesPrivados(privados);
      
      const completados = enDiseno.filter(l => l.estado === 'completado').length;
      const enProceso = enDiseno.filter(l => l.estado === 'en_proceso').length;
      const tiempos = enDiseno.filter(l => l.tiempoReal || l.tiempo_real).map(l => l.tiempoReal || l.tiempo_real);
      const tiempoPromedio = tiempos.length > 0 ? Math.round(tiempos.reduce((a, b) => a + b, 0) / tiempos.length) : 0;
      
      setEstadisticas({ totalLotes: enDiseno.length, enProceso, completados, tiempoPromedio, eficiencia: enDiseno.length > 0 ? Math.round((completados / enDiseno.length) * 100) : 0 });
      calcularProduccionPorHora(enDiseno);
      calcularTurnos(enDiseno);
      
      console.log('📦 Diseño:', enDiseno.length, 'Públicos:', publicos.length, 'Privados:', privados.length);
    } catch (error) { console.error('Error lotes:', error); }
  }, [fetchAPI, calcularProduccionPorHora, calcularTurnos]);

  const refreshAllData = useCallback(async () => {
    await Promise.all([cargarDisenadores(), cargarLotesDiseno()]);
  }, [cargarDisenadores, cargarLotesDiseno]);

  const asignarLotePrivado = useCallback(async () => {
    if (!loteParaAsignar) { mostrarNotificacion('❌ No hay lote seleccionado', 'error'); return; }
    if (!disenadorDestino) { mostrarNotificacion('❌ Selecciona un diseñador', 'error'); return; }
    const disenador = disenadores.find(d => d.id === parseInt(disenadorDestino));
    if (!disenador) { mostrarNotificacion('❌ Diseñador no encontrado', 'error'); return; }
    
    try {
      const response = await fetch(`${API_URL}/diseno/asignar-privado`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ loteId: loteParaAsignar.id, disenadorId: disenador.id, disenadorNombre: disenador.nombre, notas: notasAsignacion, tipoAsignacion: 'privada' })
      });
      if (response.ok) {
        mostrarNotificacion(`✅ Lote ${loteParaAsignar.codigo} asignado a ${disenador.nombre}`, 'exito');
        setShowModalAsignar(false); setLoteParaAsignar(null); setDisenadorDestino(''); setNotasAsignacion('');
        await refreshAllData();
      } else {
        const error = await response.json();
        mostrarNotificacion(`❌ ${error.error || 'Error al asignar'}`, 'error');
      }
    } catch (error) { mostrarNotificacion('❌ Error de conexión', 'error'); }
  }, [loteParaAsignar, disenadorDestino, notasAsignacion, disenadores, refreshAllData, mostrarNotificacion]);

  const finalizarLote = useCallback(async () => {
    if (!loteParaFinalizar) return;
    try {
      const tiempoTotal = loteParaFinalizar.tiempoActual || Math.floor((Date.now() - new Date(loteParaFinalizar.fechaAsignacion || loteParaFinalizar.fecha_inicio || Date.now()).getTime()) / 60000);
      const response = await fetch(`${API_URL}/diseno/finalizar-lote/${loteParaFinalizar.id}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tiempoReal: tiempoTotal, areaActual: 'Calidad' })
      });
      if (response.ok) {
        mostrarNotificacion(`🎉 Lote ${loteParaFinalizar.loteCodigo || loteParaFinalizar.codigo} completado en ${formatTiempo(tiempoTotal)}`, 'exito');
        delete tiemposProduccion[loteParaFinalizar.id];
        setTiemposProduccion({ ...tiemposProduccion });
        setShowModalFinalizar(false); setLoteParaFinalizar(null);
        await refreshAllData();
      }
    } catch (error) { mostrarNotificacion('❌ Error', 'error'); }
  }, [loteParaFinalizar, tiemposProduccion, formatTiempo, refreshAllData, mostrarNotificacion]);

  const abrirModalHora = useCallback((hora) => {
    setHoraSeleccionada(hora);
    setShowModalHoraDetalle(true);
  }, []);

  const handleEscanearLote = useCallback(async () => {
    const codigo = codigoEscaneado.trim().toUpperCase();
    if (!codigo || escaneando) return;
    setEscaneando(true);
    setAnimacionActiva(true);
    setTimeout(() => setAnimacionActiva(false), 500);
    
    try {
      const response = await fetch(`${API_URL}/lotes/buscar/${codigo}`);
      if (response.ok) {
        const lote = await response.json();
        const areaActual = lote.areaActual || lote.area_actual;
        
        if (areaActual === 'Diseño' && lote.estado === 'en_proceso') {
          setLoteParaFinalizar(lote);
          setShowModalFinalizar(true);
          setMensajeEscaner(`🔐 Finalizar: ${codigo}`);
          setTipoMensaje('success');
        } else if (areaActual === 'Diseño' || !lote.disenadorAsignado) {
          setLoteParaAsignar(lote);
          setShowModalAsignar(true);
          setMensajeEscaner(`🎨 Asignar: ${codigo}`);
          setTipoMensaje('success');
        } else {
          setMensajeEscaner(`❌ ${codigo} no está en Diseño`);
          setTipoMensaje('error');
        }
      } else if (response.status === 404) {
        setMensajeEscaner(`❌ Lote ${codigo} no encontrado`);
        setTipoMensaje('error');
      }
      setCodigoEscaneado('');
    } catch (error) {
      setMensajeEscaner('❌ Error de conexión');
      setTipoMensaje('error');
    } finally {
      setEscaneando(false);
      setTimeout(() => scannerInputRef.current?.focus(), 100);
    }
  }, [codigoEscaneado, escaneando]);

  const lotesFiltrados = useMemo(() => {
    let filtrados = [...lotesDiseno];
    if (turnoSeleccionado !== 'todos') filtrados = filtrados.filter(l => l.turno === turnoSeleccionado);
    if (disenadorSeleccionado !== 'todos') filtrados = filtrados.filter(l => (l.disenadorAsignado || l.disenador_asignado) === parseInt(disenadorSeleccionado));
    if (filtroEstado !== 'todos') filtrados = filtrados.filter(l => l.estado === filtroEstado);
    if (busqueda) {
      const term = busqueda.toLowerCase();
      filtrados = filtrados.filter(l => l.codigo?.toLowerCase().includes(term) || l.producto?.toLowerCase().includes(term) || l.cliente?.toLowerCase().includes(term));
    }
    filtrados.sort((a, b) => {
      const fa = new Date(a.fechaInicio || a.fecha_inicio || 0).getTime();
      const fb = new Date(b.fechaInicio || b.fecha_inicio || 0).getTime();
      return ordenDireccion === 'desc' ? fb - fa : fa - fb;
    });
    return filtrados;
  }, [lotesDiseno, turnoSeleccionado, disenadorSeleccionado, filtroEstado, busqueda, ordenDireccion]);

  const scrollToTop = () => {
    if (mainContentRef.current) mainContentRef.current.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const init = async () => { setLoading(true); await refreshAllData(); setLoading(false); };
    init();
    const reloj = setInterval(() => setTiempoReal(new Date()), 1000);
    produccionIntervalRef.current = setInterval(() => { if (lotesDiseno.length > 0) calcularProduccionPorHora(lotesDiseno); }, 60000);
    
    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;
    ws.onopen = () => { setConectado(true); console.log('✅ Diseño WS'); };
    ws.onclose = () => setConectado(false);
    ws.onerror = () => setConectado(false);
    ws.onmessage = async (event) => {
      try {
        const data = JSON.parse(event.data);
        if (['LOTE_TOMADO', 'LOTE_FINALIZADO', 'LOTE_ASIGNADO_PRIVADO', 'NUEVO_LOTE', 'LOTE_ACTUALIZADO'].includes(data.type)) {
          await refreshAllData();
        }
      } catch (e) {}
    };
    
    return () => {
      clearInterval(reloj);
      if (produccionIntervalRef.current) clearInterval(produccionIntervalRef.current);
      if (ws) ws.close();
    };
  }, []);

  useEffect(() => {
    const handleScroll = () => { if (mainContentRef.current) setShowScrollTop(mainContentRef.current.scrollTop > 400); };
    const el = mainContentRef.current;
    if (el) el.addEventListener('scroll', handleScroll);
    return () => { if (el) el.removeEventListener('scroll', handleScroll); };
  }, []);

  useEffect(() => { if (modoEscaner && scannerInputRef.current) scannerInputRef.current.focus(); }, [modoEscaner]);

  if (loading) {
    return (
      <div className="diseno-loading">
        <div className="spinner"></div>
        <p>Cargando Diseño & Producción...</p>
      </div>
    );
  }

  return (
    <div className={`diseno-container ${modoOscuro ? 'dark-mode' : ''} ${vistaCompacta ? 'compact' : ''}`} ref={mainContentRef}>
      <div className="notificaciones-wrapper">
        {notificaciones.map(n => (
          <div key={n.id} className={`notificacion ${n.tipo} slide-in`}>
            <span>{n.tipo === 'exito' ? '✅' : n.tipo === 'error' ? '❌' : 'ℹ️'}</span>
            <span>{n.mensaje}</span>
          </div>
        ))}
      </div>

      <header className="diseno-header">
        <div className="header-top">
          <div className="header-left">
            <div className="logo-area">
              <span className="logo-icon">🎨</span>
              <div className="logo-text">
                <h1>Diseño & Producción</h1>
                <span>Gestión de Diseñadores PRO</span>
              </div>
            </div>
            <div className={`connection-badge ${conectado ? 'connected' : ''}`}>
              <span className="dot"></span>
              <span>{conectado ? 'EN VIVO' : 'OFFLINE'}</span>
            </div>
            <div className="header-date">
              <span>{tiempoReal.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
              <span className="time-full">{tiempoReal.toLocaleTimeString('es-ES', { hour12: false })}</span>
            </div>
          </div>
          <div className="header-right">
            <button className="theme-toggle" onClick={() => setModoOscuro(!modoOscuro)}>{modoOscuro ? '☀️' : '🌙'}</button>
            <button className="btn-icon" onClick={() => setVistaCompacta(!vistaCompacta)}>{vistaCompacta ? '🔍' : '🗂️'}</button>
            <button className="action-btn" onClick={() => setModoEscaner(!modoEscaner)}>{modoEscaner ? '🔴' : '📷'} Escáner</button>
            <button className="action-btn primary" onClick={() => setShowModalAsignar(true)}>📌 Asignar Privado</button>
            <button className="btn-icon refresh" onClick={refreshAllData}>🔄</button>
          </div>
        </div>

        {modoEscaner && (
          <div className="scanner-panel animate-slide-down">
            <div className="scanner-input-group">
              <span className="input-icon">🔍</span>
              <input ref={scannerInputRef} type="text" className={`scanner-input ${animacionActiva ? 'pulse' : ''}`}
                value={codigoEscaneado} onChange={(e) => setCodigoEscaneado(e.target.value.toUpperCase())}
                onKeyDown={(e) => e.key === 'Enter' && handleEscanearLote()}
                placeholder="ESCANEA CÓDIGO DE LOTE..." disabled={escaneando} autoFocus />
              {codigoEscaneado && <button className="clear-input" onClick={() => setCodigoEscaneado('')}>✕</button>}
            </div>
            <button className="scanner-btn" onClick={handleEscanearLote} disabled={!codigoEscaneado || escaneando}>
              {escaneando ? '⏳' : '⚡ PROCESAR'}
            </button>
            <div className={`scanner-message ${tipoMensaje}`}><span>{mensajeEscaner}</span></div>
          </div>
        )}
      </header>

      <div className="kpi-grid">
        <div className="kpi-card total"><span className="kpi-icon">📦</span><span className="kpi-value">{estadisticas.totalLotes}</span><span className="kpi-label">Total Lotes</span></div>
        <div className="kpi-card proceso"><span className="kpi-icon">⚡</span><span className="kpi-value">{estadisticas.enProceso}</span><span className="kpi-label">En Proceso</span></div>
        <div className="kpi-card completados"><span className="kpi-icon">✅</span><span className="kpi-value">{estadisticas.completados}</span><span className="kpi-label">Completados</span></div>
        <div className="kpi-card tiempo"><span className="kpi-icon">⏱️</span><span className="kpi-value">{formatTiempo(estadisticas.tiempoPromedio)}</span><span className="kpi-label">Tiempo Promedio</span></div>
        <div className="kpi-card eficiencia"><span className="kpi-icon">📊</span><span className="kpi-value">{estadisticas.eficiencia}%</span><span className="kpi-label">Eficiencia</span></div>
        <div className="kpi-card disenadores"><span className="kpi-icon">👥</span><span className="kpi-value">{disenadores.length}</span><span className="kpi-label">Diseñadores</span></div>
        <div className="kpi-card pico"><span className="kpi-icon">🔥</span><span className="kpi-value">{picoProduccion.hora}</span><span className="kpi-label">Pico: {picoProduccion.cantidad} lotes</span></div>
      </div>

      <div className="produccion-hora-section">
        <div className="section-header">
          <h2>📊 Producción por Hora (Últimas 24h)</h2>
          <span className="actualizacion">Actualizado: {tiempoReal.toLocaleTimeString()}</span>
        </div>
        <div className="produccion-hora-grid">
          {produccionPorHora.slice(-12).map((hora, idx) => (
            <div key={idx} className={`hora-card ${hora.total > 0 ? 'activa' : ''}`}
              onClick={() => hora.lotes?.length > 0 && abrirModalHora(hora)}
              style={{ cursor: hora.lotes?.length > 0 ? 'pointer' : 'default' }}>
              <div className="hora-header"><span className="hora-rango">{hora.rango}</span><span className="hora-total">{hora.total} lotes</span></div>
              <div className="hora-stats">
                <div className="hora-stat"><span>📥 Iniciados</span><strong>{hora.iniciados}</strong></div>
                <div className="hora-stat"><span>📤 Finalizados</span><strong>{hora.finalizados}</strong></div>
              </div>
              <div className="hora-barra"><div className="hora-barra-fill" style={{ width: `${Math.min(100, (hora.total / Math.max(...produccionPorHora.map(h => h.total), 1)) * 100)}%` }} /></div>
              <div className="hora-footer"><span>⏱️ {formatTiempo(hora.tiempoPromedio)}</span><span>⚡ {hora.eficiencia}%</span></div>
              {hora.lotes?.length > 0 && <div className="hora-hint"><span>🔍 {hora.lotes.length} lotes - Click</span></div>}
            </div>
          ))}
        </div>
      </div>

      <div className="turnos-section">
        <div className="section-header"><h2>🕒 Turnos</h2></div>
        <div className="turnos-grid">
          {turnos.map(turno => (
            <div key={turno.id} className={`turno-card ${turno.estado}`}>
              <div className="turno-header" style={{ borderLeftColor: turno.color }}>
                <span className="turno-nombre">{turno.nombre}</span>
                <span className={`turno-estado ${turno.estado}`}>{turno.estado === 'activo' ? '🟢 Activo' : '⚪ Inactivo'}</span>
              </div>
              <div className="turno-horario"><span>🕐 {turno.horario}</span></div>
              <div className="turno-stats">
                <div className="turno-stat"><span>Total</span><strong>{turno.total}</strong></div>
                <div className="turno-stat"><span>En proceso</span><strong>{turno.enProceso}</strong></div>
                <div className="turno-stat"><span>Completados</span><strong>{turno.completados}</strong></div>
                <div className="turno-stat"><span>Eficiencia</span><strong>{turno.eficiencia}%</strong></div>
              </div>
              <div className="turno-progreso"><div className="turno-progreso-barra" style={{ background: turno.color + '30' }}><div className="turno-progreso-fill" style={{ width: `${turno.eficiencia}%`, background: turno.color }} /></div></div>
            </div>
          ))}
        </div>
      </div>

      <div className="filtros-panel">
        <input type="text" placeholder="🔍 Buscar lote, producto, cliente..." value={busqueda} onChange={(e) => setBusqueda(e.target.value)} className="filtro-input" />
        <select value={turnoSeleccionado} onChange={(e) => setTurnoSeleccionado(e.target.value)} className="filtro-select">
          <option value="todos">Todos los turnos</option>
          <option value="mañana">🌅 Mañana</option>
          <option value="tarde">☀️ Tarde</option>
          <option value="noche">🌙 Noche</option>
        </select>
        <select value={disenadorSeleccionado} onChange={(e) => setDisenadorSeleccionado(e.target.value)} className="filtro-select">
          <option value="todos">Todos los diseñadores</option>
          {disenadores.map(d => <option key={d.id} value={d.id}>{d.nombre}</option>)}
        </select>
        <select value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)} className="filtro-select">
          <option value="todos">Todos los estados</option>
          <option value="en_proceso">⚡ En Proceso</option>
          <option value="completado">✅ Completado</option>
          <option value="pendiente">📋 Pendiente</option>
        </select>
        <button className="orden-btn" onClick={() => setOrdenDireccion(prev => prev === 'desc' ? 'asc' : 'desc')}>{ordenDireccion === 'desc' ? '↓' : '↑'}</button>
        <div className="vista-toggle">
          <button className={`vista-btn ${vistaDisenos === 'grid' ? 'active' : ''}`} onClick={() => setVistaDisenos('grid')}>📱</button>
          <button className={`vista-btn ${vistaDisenos === 'lista' ? 'active' : ''}`} onClick={() => setVistaDisenos('lista')}>📋</button>
        </div>
      </div>

      <div className="lotes-tabs">
        <button className={`tab ${vista === 'publicos' ? 'active' : ''}`} onClick={() => setVista('publicos')}>🌐 Lotes Públicos ({lotesPublicos.length})</button>
        <button className={`tab ${vista === 'privados' ? 'active' : ''}`} onClick={() => setVista('privados')}>🔒 Lotes Privados ({lotesPrivados.length})</button>
        <button className={`tab ${vista === 'tablero' ? 'active' : ''}`} onClick={() => setVista('tablero')}>📊 Todos ({lotesDiseno.length})</button>
      </div>

      <div className="lotes-container">
        {lotesFiltrados.length === 0 ? (
          <div className="empty-state"><span className="empty-icon">📭</span><h3>No hay lotes en diseño</h3><p>Activa el escáner para comenzar</p></div>
        ) : vistaDisenos === 'grid' ? (
          <div className="lotes-grid">
            {lotesFiltrados.map(lote => (
              <div key={lote.id} className={`lote-card ${lote.estado} ${lote.prioridad}`} onClick={() => { setDisenoSeleccionado(lote); setShowModalDetalle(true); }}>
                <div className="lote-header">
                  <span className="lote-codigo">{lote.codigo}</span>
                  <span className={`prioridad-badge ${lote.prioridad}`}>{lote.prioridad === 'alta' ? '🔴' : lote.prioridad === 'media' ? '🟡' : '🟢'}</span>
                </div>
                <div className="lote-body">
                  <h4>{lote.producto || 'Producto'}</h4>
                  <div className="lote-info">
                    <span>👤 {lote.cliente || 'Cliente'}</span>
                    <span>📦 {formatNumber(lote.cantidad)} uds</span>
                    <span>🎨 {lote.disenadorNombre || lote.disenador_nombre || 'No asignado'}</span>
                    <span className={`tipo-badge ${lote.tipoAsignacion || lote.tipo_asignacion || 'publica'}`}>{lote.tipoAsignacion === 'privada' ? '🔒 Privado' : '🌐 Público'}</span>
                  </div>
                  <div className="progreso-bar"><div className="progreso-fill" style={{ width: `${lote.progreso || 0}%` }} /></div>
                </div>
                <div className="lote-footer">
                  <span className="lote-estado">{lote.estado === 'en_proceso' ? '⚡ En proceso' : lote.estado === 'completado' ? '✅ Completado' : '📋 Pendiente'}</span>
                  {!(lote.disenadorAsignado || lote.disenador_asignado) && lote.estado === 'pendiente' && (
                    <button className="btn-asignar" onClick={(e) => { e.stopPropagation(); setLoteParaAsignar(lote); setShowModalAsignar(true); }}>📌 Asignar</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <table className="lotes-tabla">
            <thead><tr><th>Código</th><th>Producto</th><th>Cliente</th><th>Cant.</th><th>Diseñador</th><th>Tipo</th><th>Progreso</th><th>Estado</th><th>Acciones</th></tr></thead>
            <tbody>
              {lotesFiltrados.map(lote => (
                <tr key={lote.id} onClick={() => { setDisenoSeleccionado(lote); setShowModalDetalle(true); }}>
                  <td className="codigo">{lote.codigo}</td>
                  <td>{lote.producto || '-'}</td>
                  <td>{lote.cliente || '-'}</td>
                  <td>{formatNumber(lote.cantidad)}</td>
                  <td>{lote.disenadorNombre || lote.disenador_nombre || '-'}</td>
                  <td><span className={`tipo-badge ${lote.tipoAsignacion || lote.tipo_asignacion || 'publica'}`}>{lote.tipoAsignacion === 'privada' ? '🔒' : '🌐'}</span></td>
                  <td><div className="tabla-progreso"><div className="tabla-progreso-barra"><div className="tabla-progreso-fill" style={{ width: `${lote.progreso || 0}%` }} /></div><span>{lote.progreso || 0}%</span></div></td>
                  <td><span className={`estado-badge ${lote.estado}`}>{lote.estado === 'en_proceso' ? '⚡' : lote.estado === 'completado' ? '✅' : '📋'}</span></td>
                  <td>{!(lote.disenadorAsignado || lote.disenador_asignado) && lote.estado === 'pendiente' && <button className="accion-icon" onClick={(e) => { e.stopPropagation(); setLoteParaAsignar(lote); setShowModalAsignar(true); }}>📌</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="disenadores-container">
        <h2>👥 Diseñadores</h2>
        <div className="disenadores-grid">
          {disenadores.map(d => (
            <div key={d.id} className={`disenador-card ${d.estado || 'disponible'}`}>
              <div className="disenador-avatar" style={{ backgroundColor: d.color || '#8b5cf6' }}>{d.avatar || d.nombre?.charAt(0)}</div>
              <div className="disenador-info">
                <h3>{d.nombre}</h3>
                <span>{d.especialidad || 'Diseñador'}</span>
                <span className="disenador-estado">{d.estado === 'ocupado' ? '⏳ Ocupado' : '✅ Disponible'}</span>
              </div>
              <div className="disenador-stats"><span>📊 {d.experiencia || 0} años</span><span>⚡ {d.eficiencia || 0}%</span></div>
            </div>
          ))}
        </div>
      </div>

      {showModalAsignar && (
        <div className="modal-overlay" onClick={() => setShowModalAsignar(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowModalAsignar(false)}>✕</button>
            <h2>📌 Asignar Lote Privado</h2>
            {loteParaAsignar ? (
              <div className="lote-seleccionado"><span className="label">Lote:</span><span className="valor">{loteParaAsignar.codigo}</span><span className="producto">{loteParaAsignar.producto}</span></div>
            ) : (
              <div>
                <p className="modal-subtitle">Selecciona un diseñador</p>
                <div className="form-group">
                  <label>📦 Lote</label>
                  <select className="form-select" onChange={(e) => { const lote = lotesPublicos.find(l => l.id === parseInt(e.target.value)); setLoteParaAsignar(lote); }}>
                    <option value="">-- Selecciona --</option>
                    {lotesPublicos.filter(l => l.estado === 'pendiente').map(l => <option key={l.id} value={l.id}>{l.codigo} - {l.producto}</option>)}
                  </select>
                </div>
              </div>
            )}
            <div className="form-group"><label>👤 Diseñador</label><select value={disenadorDestino} onChange={(e) => setDisenadorDestino(e.target.value)} className="form-select"><option value="">-- Selecciona --</option>{disenadores.map(d => <option key={d.id} value={d.id}>{d.nombre} ({d.especialidad})</option>)}</select></div>
            <div className="form-group"><label>📝 Notas</label><textarea rows="3" value={notasAsignacion} onChange={(e) => setNotasAsignacion(e.target.value)} className="form-textarea" placeholder="Instrucciones..." /></div>
            <div className="modal-acciones">
              <button className="btn-cancelar" onClick={() => { setShowModalAsignar(false); setLoteParaAsignar(null); setDisenadorDestino(''); setNotasAsignacion(''); }}>Cancelar</button>
              <button className="btn-confirmar" onClick={asignarLotePrivado} disabled={!disenadorDestino || !loteParaAsignar}>✅ Asignar</button>
            </div>
            <div className="modal-info"><span>💡 Los lotes privados solo son visibles para el diseñador asignado</span></div>
          </div>
        </div>
      )}

      {showModalFinalizar && loteParaFinalizar && (
        <div className="modal-overlay" onClick={() => setShowModalFinalizar(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowModalFinalizar(false)}>✕</button>
            <h2>✅ Finalizar Lote</h2>
            <div className="lote-seleccionado"><span>Lote:</span><strong>{loteParaFinalizar.loteCodigo || loteParaFinalizar.codigo}</strong></div>
            <div className="modal-tiempo"><span>Tiempo:</span><strong>{formatTiempo(loteParaFinalizar.tiempoActual || Math.floor((Date.now() - new Date(loteParaFinalizar.fechaAsignacion || Date.now()).getTime()) / 60000))}</strong></div>
            <div className="modal-destino"><span>Destino:</span><strong>✅ Calidad</strong></div>
            <div className="modal-acciones">
              <button className="btn-cancelar" onClick={() => setShowModalFinalizar(false)}>Cancelar</button>
              <button className="btn-confirmar success" onClick={finalizarLote}>✅ Finalizar → Calidad</button>
            </div>
          </div>
        </div>
      )}

      {showModalDetalle && disenoSeleccionado && (
        <div className="modal-overlay" onClick={() => setShowModalDetalle(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowModalDetalle(false)}>✕</button>
            <h2>{disenoSeleccionado.codigo}</h2>
            <div className="detalle-grid">
              <div className="detalle-item"><label>Producto:</label><span>{disenoSeleccionado.producto || '-'}</span></div>
              <div className="detalle-item"><label>Cliente:</label><span>{disenoSeleccionado.cliente || '-'}</span></div>
              <div className="detalle-item"><label>Cantidad:</label><span>{formatNumber(disenoSeleccionado.cantidad)} uds</span></div>
              <div className="detalle-item"><label>Diseñador:</label><span>{disenoSeleccionado.disenadorNombre || disenoSeleccionado.disenador_nombre || 'No asignado'}</span></div>
              <div className="detalle-item"><label>Estado:</label><span>{disenoSeleccionado.estado}</span></div>
              <div className="detalle-item"><label>Inicio:</label><span>{formatFecha(disenoSeleccionado.fechaInicio || disenoSeleccionado.fecha_inicio)}</span></div>
              <div className="detalle-item"><label>Fin:</label><span>{formatFecha(disenoSeleccionado.fechaFin || disenoSeleccionado.fecha_fin)}</span></div>
              {disenoSeleccionado.tiempoReal > 0 && <div className="detalle-item"><label>Tiempo:</label><span>{formatTiempo(disenoSeleccionado.tiempoReal)}</span></div>}
            </div>
            <div className="modal-acciones">
              <button className="btn-cerrar" onClick={() => setShowModalDetalle(false)}>Cerrar</button>
              {!disenoSeleccionado.disenadorAsignado && <button className="btn-asignar-modal" onClick={() => { setShowModalDetalle(false); setLoteParaAsignar(disenoSeleccionado); setShowModalAsignar(true); }}>📌 Asignar</button>}
            </div>
          </div>
        </div>
      )}

      {showModalHoraDetalle && horaSeleccionada && (
        <div className="modal-overlay" onClick={() => setShowModalHoraDetalle(false)}>
          <div className="modal-content modal-lg" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowModalHoraDetalle(false)}>✕</button>
            <h2>📊 Lotes en {horaSeleccionada.rango}</h2>
            <div className="hora-resumen">
              <div className="resumen-item"><span>📥 Iniciados:</span><strong>{horaSeleccionada.iniciados}</strong></div>
              <div className="resumen-item"><span>📤 Finalizados:</span><strong>{horaSeleccionada.finalizados}</strong></div>
              <div className="resumen-item"><span>⏱️ Tiempo promedio:</span><strong>{formatTiempo(horaSeleccionada.tiempoPromedio)}</strong></div>
              <div className="resumen-item"><span>⚡ Eficiencia:</span><strong>{horaSeleccionada.eficiencia}%</strong></div>
            </div>
            {horaSeleccionada.lotes?.length > 0 ? (
              <div className="lotes-hora-list">
                <table className="lotes-hora-tabla">
                  <thead><tr><th>Código</th><th>Producto</th><th>Cliente</th><th>Diseñador</th><th>Estado</th><th>Inicio</th><th>Fin</th></tr></thead>
                  <tbody>
                    {horaSeleccionada.lotes.map(lote => (
                      <tr key={lote.id} onClick={() => { setShowModalHoraDetalle(false); setDisenoSeleccionado(lote); setTimeout(() => setShowModalDetalle(true), 100); }}>
                        <td className="codigo">{lote.codigo}</td><td>{lote.producto || '-'}</td><td>{lote.cliente || '-'}</td>
                        <td>{lote.disenadorNombre || lote.disenador_nombre || 'No asignado'}</td>
                        <td><span className={`estado-badge ${lote.estado}`}>{lote.estado === 'en_proceso' ? '⚡' : lote.estado === 'completado' ? '✅' : '📋'}</span></td>
                        <td>{formatFecha(lote.fechaInicio)}</td><td>{lote.fechaFin ? formatFecha(lote.fechaFin) : '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="no-lotes">No hay lotes registrados</p>}
            <div className="modal-acciones"><button className="btn-cerrar" onClick={() => setShowModalHoraDetalle(false)}>Cerrar</button></div>
          </div>
        </div>
      )}

      <button className={`scroll-to-top ${showScrollTop ? 'visible' : ''}`} onClick={scrollToTop}>↑</button>
    </div>
  );
};

export default DisenoProduccion;