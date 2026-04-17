import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import "./PlotterLotes.css";

const API_URL = 'http://localhost:5001/api';
const WS_URL = 'ws://localhost:5002';

const MAQUINA_ESTADOS = {
  DISPONIBLE: 'disponible',
  OCUPADA: 'ocupada',
  MANTENIMIENTO: 'mantenimiento'
};

const COLORES_PRIORIDAD = {
  alta: '#ef4444',
  media: '#f59e0b',
  baja: '#10b981'
};

const PlotterLotes = () => {
  const [auth, setAuth] = useState(() => {
    const saved = localStorage.getItem('plotterAuth');
    return saved ? JSON.parse(saved) : { usuario: null, rol: null, modo: 'login' };
  });
  const [codigoEscaneado, setCodigoEscaneado] = useState('');
  const [loading, setLoading] = useState(false);
  const [mensajeError, setMensajeError] = useState('');

  const [maquinas, setMaquinas] = useState([]);
  const [lotesPendientes, setLotesPendientes] = useState([]);
  const [produccionActiva, setProduccionActiva] = useState([]);
  const [operadores, setOperadores] = useState([]);
  const [supervisores, setSupervisores] = useState([]);
  const [estadisticas, setEstadisticas] = useState({
    maquinasActivas: 0,
    maquinasDisponibles: 0,
    produccionHoy: 0,
    lotesEnProceso: 0,
    lotesCompletadosHoy: 0,
    eficienciaPromedio: 0,
    tintaPromedio: 0
  });

  const [conectado, setConectado] = useState(false);
  const [notificaciones, setNotificaciones] = useState([]);
  const [tiempoReal, setTiempoReal] = useState(new Date());
  const [modoOscuro, setModoOscuro] = useState(false);
  const [vistaCompacta, setVistaCompacta] = useState(false);
  const [filtroEstado, setFiltroEstado] = useState('todas');
  const [busquedaMaquina, setBusquedaMaquina] = useState('');
  const [ultimaActualizacion, setUltimaActualizacion] = useState(new Date());

  const [modalAsignar, setModalAsignar] = useState(false);
  const [loteEscaneadoObj, setLoteEscaneadoObj] = useState(null);
  const [maquinaSeleccionada, setMaquinaSeleccionada] = useState(null);
  const [operadorSeleccionado, setOperadorSeleccionado] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [modalDetalleLote, setModalDetalleLote] = useState(false);
  const [loteDetalle, setLoteDetalle] = useState(null);
  const [modalFinalizar, setModalFinalizar] = useState(false);
  const [loteFinalizar, setLoteFinalizar] = useState(null);
  const [modalHistorial, setModalHistorial] = useState(false);
  const [historialMaquina, setHistorialMaquina] = useState([]);
  const [maquinaHistorial, setMaquinaHistorial] = useState(null);
  const [modalValidarSupervisor, setModalValidarSupervisor] = useState(false);
  const [carnetSupervisor, setCarnetSupervisor] = useState('');
  const [accionValidacion, setAccionValidacion] = useState('');

  const scannerInputRef = useRef(null);
  const wsRef = useRef(null);
  const timerRef = useRef(null);
  const mainContentRef = useRef(null);
  const animationFrameRef = useRef(null);
  const lastTimestampRef = useRef({});

  const mostrarNotificacion = useCallback((mensaje, tipo = 'info') => {
    const id = Date.now();
    setNotificaciones(prev => [...prev, { id, mensaje, tipo }]);
    setTimeout(() => {
      setNotificaciones(prev => prev.filter(n => n.id !== id));
    }, 5000);
  }, []);

  const formatTiempo = useCallback((segundos) => {
    if (!segundos && segundos !== 0) return '00:00:00';
    const horas = Math.floor(segundos / 3600);
    const minutos = Math.floor((segundos % 3600) / 60);
    const segs = segundos % 60;
    return `${String(horas).padStart(2, '0')}:${String(minutos).padStart(2, '0')}:${String(segs).padStart(2, '0')}`;
  }, []);

  const formatFecha = useCallback((fecha) => {
    if (!fecha) return '-';
    return new Date(fecha).toLocaleString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  }, []);

  const fetchAPI = useCallback(async (url, options = {}) => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(url, { ...options, signal: controller.signal });
      clearTimeout(timeoutId);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (error) {
      clearTimeout(timeoutId);
      throw error;
    }
  }, []);

  const cargarMaquinas = useCallback(async () => {
    try {
      const data = await fetchAPI(`${API_URL}/plotter/maquinas`);
      if (data && data.length > 0) setMaquinas(data);
    } catch (error) {
      console.error('Error cargando máquinas:', error);
    }
  }, [fetchAPI]);

  const cargarLotes = useCallback(async () => {
    try {
      const data = await fetchAPI(`${API_URL}/plotter/lotes`);
      if (data && data.success) {
        setLotesPendientes(data.pendientes || []);
        const produccionFormateada = (data.enProduccion || []).map(prod => ({
          ...prod,
          tiempoTranscurrido: prod.tiempoTranscurrido || 0,
          progreso: prod.progreso || 0,
          tiempoFormateado: formatTiempo(prod.tiempoTranscurrido || 0),
          ultimaActualizacion: Date.now()
        }));
        setProduccionActiva(produccionFormateada);
        
        produccionFormateada.forEach(prod => {
          lastTimestampRef.current[prod.id] = Date.now();
        });
      }
    } catch (error) {
      console.error('Error cargando lotes:', error);
      setLotesPendientes([]);
      setProduccionActiva([]);
    }
  }, [fetchAPI, formatTiempo]);

  // ===== CARGAR OPERADORES DESDE LA BD (sin datos falsos) =====
  const cargarOperadores = useCallback(async () => {
    try {
      const data = await fetchAPI(`${API_URL}/plotter/operadores`);
      setOperadores(data || []);
    } catch (error) {
      console.error('Error cargando operadores:', error);
      setOperadores([]);
    }
  }, [fetchAPI]);

  // ===== CARGAR SUPERVISORES DESDE LA BD (sin datos falsos) =====
  const cargarSupervisores = useCallback(async () => {
    try {
      const data = await fetchAPI(`${API_URL}/plotter/supervisores`);
      setSupervisores(data || []);
    } catch (error) {
      console.error('Error cargando supervisores:', error);
      setSupervisores([]);
    }
  }, [fetchAPI]);

  const cargarEstadisticas = useCallback(async () => {
    try {
      const data = await fetchAPI(`${API_URL}/plotter/estadisticas`);
      setEstadisticas(data || {});
    } catch (error) {
      console.error('Error cargando estadísticas:', error);
    }
  }, [fetchAPI]);

  const cargarHistorialMaquina = useCallback(async (maquinaId) => {
    try {
      return await fetchAPI(`${API_URL}/plotter/produccion-maquina/${maquinaId}`);
    } catch (error) {
      console.error('Error cargando historial:', error);
      return [];
    }
  }, [fetchAPI]);

  // ===== VALIDAR CARNET DE SUPERVISOR DESDE LA BD =====
  const validarCarnetSupervisor = useCallback(async (carnet) => {
    try {
      const response = await fetch(`${API_URL}/plotter/supervisor/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo: carnet.toUpperCase() })
      });
      const data = await response.json();
      return data.success ? data.supervisor : null;
    } catch (error) {
      console.error('Error validando carnet:', error);
      return null;
    }
  }, []);

  const refreshAllData = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([
        cargarMaquinas(),
        cargarLotes(),
        cargarOperadores(),
        cargarSupervisores(),
        cargarEstadisticas()
      ]);
      setUltimaActualizacion(new Date());
    } catch (error) {
      console.error('Error refrescando datos:', error);
    } finally {
      setLoading(false);
    }
  }, [cargarMaquinas, cargarLotes, cargarOperadores, cargarSupervisores, cargarEstadisticas]);

  const updateTiempoReal = useCallback(() => {
    const ahora = Date.now();
    let hayCambios = false;
    
    setProduccionActiva(prev => prev.map(prod => {
      const inicio = new Date(prod.fechaInicio).getTime();
      const segundosTranscurridos = Math.max(0, Math.floor((ahora - inicio) / 1000));
      const maquina = maquinas.find(m => m.id === prod.maquinaId);
      const velocidad = maquina?.velocidad || 100;
      const horasTranscurridas = segundosTranscurridos / 3600;
      const cantidadProcesadaCalculada = Math.min(prod.cantidadTotal, Math.floor(horasTranscurridas * velocidad));
      const progresoCalculado = prod.cantidadTotal > 0 ? (cantidadProcesadaCalculada / prod.cantidadTotal) * 100 : 0;
      const nuevoProgreso = Math.min(100, Math.max(0, progresoCalculado));
      
      if (Math.abs(prod.progreso - nuevoProgreso) > 0.01 || prod.tiempoTranscurrido !== segundosTranscurridos) {
        hayCambios = true;
      }
      
      return {
        ...prod,
        cantidadProcesada: cantidadProcesadaCalculada,
        progreso: nuevoProgreso,
        tiempoTranscurrido: segundosTranscurridos,
        tiempoFormateado: formatTiempo(segundosTranscurridos),
        ultimaActualizacion: ahora
      };
    }));
    
    animationFrameRef.current = requestAnimationFrame(() => updateTiempoReal());
  }, [maquinas, formatTiempo]);

  useEffect(() => {
    if (produccionActiva.length > 0 && animationFrameRef.current === null) {
      animationFrameRef.current = requestAnimationFrame(() => updateTiempoReal());
    }
    
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
  }, [produccionActiva.length, updateTiempoReal]);

  useEffect(() => {
    if (auth.modo === 'login') return;

    let reconnectTimer = null;
    let reconnectAttempts = 0;

    const connectWS = () => {
      try {
        if (wsRef.current?.readyState === WebSocket.OPEN) return;
        const ws = new WebSocket(WS_URL);
        wsRef.current = ws;

        ws.onopen = () => { setConectado(true); reconnectAttempts = 0; };
        ws.onclose = () => {
          setConectado(false);
          if (reconnectAttempts < 10) {
            reconnectTimer = setTimeout(() => { reconnectAttempts++; connectWS(); }, 5000);
          }
        };
        ws.onerror = () => setConectado(false);
        ws.onmessage = async (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data.type === 'LOTE_ASIGNADO_PLOTTER' || 
                data.type === 'PRODUCCION_FINALIZADA_PLOTTER' ||
                data.type === 'NUEVO_LOTE_PLOTTER') {
              await refreshAllData();
              mostrarNotificacion(`🔄 ${data.type.replace(/_/g, ' ')}`, 'info');
            }
          } catch (error) { console.error('Error WebSocket:', error); }
        };
      } catch (error) { console.error('Error creando WebSocket:', error); }
    };

    connectWS();
    return () => {
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (wsRef.current?.readyState === WebSocket.OPEN) wsRef.current.close();
    };
  }, [auth.modo, refreshAllData, mostrarNotificacion]);

  useEffect(() => {
    if (auth.modo !== 'login') {
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = setInterval(() => {
        cargarLotes();
        cargarEstadisticas();
      }, 5000);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [auth.modo, cargarLotes, cargarEstadisticas]);

  useEffect(() => {
    const reloj = setInterval(() => setTiempoReal(new Date()), 1000);
    return () => clearInterval(reloj);
  }, []);

  // ===== LOGIN - VALIDA CONTRA LA BD =====
  const handleLogin = useCallback(async (tipo) => {
    if (!codigoEscaneado.trim()) {
      setMensajeError('Ingrese un código');
      return;
    }

    setLoading(true);
    setMensajeError('');

    try {
      const endpoint = tipo === 'supervisor' 
        ? `${API_URL}/plotter/supervisor/login`
        : `${API_URL}/plotter/operador/login`;

      let data;
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ codigo: codigoEscaneado.toUpperCase() })
        });
        data = await response.json();
      } catch (error) {
        mostrarNotificacion('Error de conexión con el servidor', 'error');
        setLoading(false);
        return;
      }

      if (data.success) {
        const authData = {
          usuario: data.supervisor || data.operador,
          rol: tipo,
          modo: tipo
        };
        setAuth(authData);
        localStorage.setItem('plotterAuth', JSON.stringify(authData));
        mostrarNotificacion(`✅ Bienvenido ${authData.usuario.nombre}`, 'success');
        await refreshAllData();
        setCodigoEscaneado('');
      } else {
        setMensajeError(data.message || 'Código inválido');
      }
    } catch (error) {
      console.error('Error en login:', error);
      setMensajeError('Error de conexión con el servidor');
    } finally {
      setLoading(false);
      setTimeout(() => scannerInputRef.current?.focus(), 100);
    }
  }, [codigoEscaneado, refreshAllData, mostrarNotificacion]);

  const escanearLote = useCallback(async (codigo) => {
    if (!codigo || loading) return;

    setLoading(true);
    try {
      const enProduccion = produccionActiva.find(p => p.loteCodigo === codigo);
      const pendiente = lotesPendientes.find(l => l.codigo === codigo);
      
      if (enProduccion) {
        setLoteDetalle(enProduccion);
        setAccionValidacion('finalizar');
        setModalValidarSupervisor(true);
        setCarnetSupervisor('');
        mostrarNotificacion(`🔐 Escanee su carnet de supervisor para FINALIZAR el lote ${codigo}`, 'info');
      } else if (pendiente) {
        setLoteEscaneadoObj(pendiente);
        setAccionValidacion('asignar');
        setModalValidarSupervisor(true);
        setCarnetSupervisor('');
        mostrarNotificacion(`🔐 Escanee su carnet de supervisor para ASIGNAR el lote ${codigo}`, 'info');
      } else {
        mostrarNotificacion(`❌ Lote ${codigo} no está pendiente ni en producción`, 'error');
      }
      setCodigoEscaneado('');
    } catch (error) {
      console.error('Error escaneando lote:', error);
      mostrarNotificacion(`❌ Error al procesar lote ${codigo}`, 'error');
    } finally {
      setLoading(false);
      setTimeout(() => scannerInputRef.current?.focus(), 100);
    }
  }, [loading, mostrarNotificacion, produccionActiva, lotesPendientes]);

  const validarSupervisorYContinuar = useCallback(async () => {
    if (!carnetSupervisor.trim()) {
      mostrarNotificacion('❌ Ingrese un código de supervisor', 'error');
      return;
    }

    setLoading(true);
    try {
      const supervisorValidado = await validarCarnetSupervisor(carnetSupervisor);
      if (!supervisorValidado) {
        mostrarNotificacion('❌ Código de supervisor inválido', 'error');
        setModalValidarSupervisor(false);
        setCarnetSupervisor('');
        return;
      }

      mostrarNotificacion(`✅ Supervisor ${supervisorValidado.nombre} validado`, 'success');

      if (accionValidacion === 'asignar' && loteEscaneadoObj) {
        setModalValidarSupervisor(false);
        setModalAsignar(true);
      } else if (accionValidacion === 'finalizar' && loteDetalle) {
        setModalValidarSupervisor(false);
        setLoteFinalizar(loteDetalle);
        setModalFinalizar(true);
      }
    } catch (error) {
      console.error('Error validando supervisor:', error);
      mostrarNotificacion('❌ Error al validar supervisor', 'error');
    } finally {
      setLoading(false);
      setCarnetSupervisor('');
    }
  }, [carnetSupervisor, accionValidacion, loteEscaneadoObj, loteDetalle, validarCarnetSupervisor, mostrarNotificacion]);

  const asignarLoteAMaquina = useCallback(async () => {
    if (!loteEscaneadoObj || !maquinaSeleccionada || !auth.usuario) {
      mostrarNotificacion('❌ Datos incompletos', 'error');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        loteId: loteEscaneadoObj.id,
        loteCodigo: loteEscaneadoObj.codigo,
        maquinaId: maquinaSeleccionada.id,
        maquinaNombre: maquinaSeleccionada.nombre,
        supervisorId: auth.usuario.id,
        supervisorNombre: auth.usuario.nombre,
        operadorId: operadorSeleccionado ? parseInt(operadorSeleccionado) : null,
        observaciones
      };

      const response = await fetch(`${API_URL}/plotter/asignar-lote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await response.json();

      if (data.success || response.ok) {
        mostrarNotificacion(`✅ Lote ${loteEscaneadoObj.codigo} asignado a ${maquinaSeleccionada.nombre}`, 'success');
        
        setMaquinas(prev => prev.map(m => 
          m.id === maquinaSeleccionada.id 
            ? { ...m, estado: 'ocupada', lote_actual: loteEscaneadoObj.codigo, operador_asignado: operadorSeleccionado ? parseInt(operadorSeleccionado) : null }
            : m
        ));
        
        setLotesPendientes(prev => prev.filter(l => l.id !== loteEscaneadoObj.id));
        
        const nuevaProduccion = {
          id: Date.now(),
          loteId: loteEscaneadoObj.id,
          loteCodigo: loteEscaneadoObj.codigo,
          maquinaId: maquinaSeleccionada.id,
          maquinaNombre: maquinaSeleccionada.nombre,
          cantidadTotal: loteEscaneadoObj.cantidad || 100,
          cantidadProcesada: 0,
          fechaInicio: new Date().toISOString(),
          estado: 'en_proceso',
          supervisorNombre: auth.usuario.nombre,
          operadorNombre: operadores.find(o => o.id === parseInt(operadorSeleccionado))?.nombre || null,
          tiempoTranscurrido: 0,
          progreso: 0
        };
        setProduccionActiva(prev => [...prev, nuevaProduccion]);
        
        setModalAsignar(false);
        setLoteEscaneadoObj(null);
        setMaquinaSeleccionada(null);
        setOperadorSeleccionado('');
        setObservaciones('');
        await refreshAllData();
      } else {
        mostrarNotificacion(`❌ ${data.error || 'Error al asignar lote'}`, 'error');
      }
    } catch (error) {
      console.error('Error asignando lote:', error);
      mostrarNotificacion('❌ Error de conexión', 'error');
    } finally {
      setLoading(false);
    }
  }, [loteEscaneadoObj, maquinaSeleccionada, auth.usuario, operadorSeleccionado, observaciones, mostrarNotificacion, refreshAllData, operadores]);

  const finalizarLote = useCallback(async () => {
    if (!loteFinalizar) return;

    setLoading(true);
    try {
      const cantidadProcesada = loteFinalizar.cantidadProcesada || 0;
      const cantidadTotal = loteFinalizar.cantidadTotal || 0;
      const eficienciaCalculada = cantidadTotal > 0 
        ? Math.min(100, Math.max(70, Math.floor((cantidadProcesada / cantidadTotal) * 100)))
        : 85;
      
      const tiempoTotal = loteFinalizar.tiempoTranscurrido || 
        Math.floor((Date.now() - new Date(loteFinalizar.fechaInicio).getTime()) / 1000);

      const response = await fetch(`${API_URL}/plotter/finalizar-produccion/${loteFinalizar.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cantidadFinal: cantidadProcesada,
          eficiencia: eficienciaCalculada,
          areaDestino: 'Calidad',
          tiempoTotal: tiempoTotal
        })
      });
      const data = await response.json();

      if (data.success || response.ok) {
        const tiempoFormateado = formatTiempo(tiempoTotal);
        mostrarNotificacion(`✅ Lote ${loteFinalizar.loteCodigo} FINALIZADO y enviado a CALIDAD`, 'success');
        mostrarNotificacion(`📊 Tiempo: ${tiempoFormateado} | Eficiencia: ${eficienciaCalculada}%`, 'info');
        
        setMaquinas(prev => prev.map(m => 
          m.id === loteFinalizar.maquinaId 
            ? { ...m, estado: 'disponible', lote_actual: null, operador_asignado: null }
            : m
        ));
        
        setProduccionActiva(prev => prev.filter(p => p.id !== loteFinalizar.id));
        setModalFinalizar(false);
        setLoteFinalizar(null);
        setModalDetalleLote(false);
        setLoteDetalle(null);
        await refreshAllData();
      } else {
        mostrarNotificacion(`❌ ${data.error || 'Error al finalizar lote'}`, 'error');
      }
    } catch (error) {
      console.error('Error finalizando producción:', error);
      mostrarNotificacion('❌ Error de conexión', 'error');
    } finally {
      setLoading(false);
    }
  }, [loteFinalizar, formatTiempo, mostrarNotificacion, refreshAllData]);

  const verHistorialMaquina = useCallback(async (maquina) => {
    setLoading(true);
    try {
      const historial = await cargarHistorialMaquina(maquina.id);
      setMaquinaHistorial(maquina);
      setHistorialMaquina(historial);
      setModalHistorial(true);
    } catch (error) {
      mostrarNotificacion('❌ Error al cargar historial', 'error');
    } finally {
      setLoading(false);
    }
  }, [cargarHistorialMaquina, mostrarNotificacion]);

  const handleLogout = useCallback(() => {
    localStorage.removeItem('plotterAuth');
    setAuth({ usuario: null, rol: null, modo: 'login' });
    mostrarNotificacion('👋 Sesión cerrada', 'info');
  }, [mostrarNotificacion]);

  useEffect(() => {
    const usuarioGuardado = localStorage.getItem('plotterAuth');
    if (usuarioGuardado) {
      const authData = JSON.parse(usuarioGuardado);
      setAuth(authData);
      refreshAllData();
    }
  }, [refreshAllData]);

  useEffect(() => {
    if (scannerInputRef.current && auth.modo === 'login') {
      scannerInputRef.current.focus();
    }
  }, [auth.modo]);

  const maquinasFiltradas = useMemo(() => {
    let filtradas = [...maquinas];
    if (filtroEstado !== 'todas') filtradas = filtradas.filter(m => m.estado === filtroEstado);
    if (busquedaMaquina) filtradas = filtradas.filter(m =>
      m.nombre?.toLowerCase().includes(busquedaMaquina.toLowerCase()) ||
      m.codigo?.toLowerCase().includes(busquedaMaquina.toLowerCase())
    );
    return filtradas;
  }, [maquinas, filtroEstado, busquedaMaquina]);

  const maquinasDisponibles = maquinas.filter(m => m.estado === MAQUINA_ESTADOS.DISPONIBLE);
  const maquinasOcupadas = maquinas.filter(m => m.estado === MAQUINA_ESTADOS.OCUPADA);

  if (auth.modo === 'login') {
    return (
      <div className={`plotter-login ${modoOscuro ? 'dark-mode' : ''}`}>
        <div className="login-container">
          <div className="login-header">
            <span className="login-icon">🖨️</span>
            <h1>Área de Plotter</h1>
            <p>Control de Producción en Tiempo Real</p>
          </div>

          <div className="login-scanner">
            <input
              ref={scannerInputRef}
              type="text"
              className="login-input"
              value={codigoEscaneado}
              onChange={(e) => setCodigoEscaneado(e.target.value.toUpperCase())}
              onKeyPress={(e) => e.key === 'Enter' && handleLogin('supervisor')}
              placeholder="🔍 Escanea tu código de carnet"
              autoFocus
              disabled={loading}
            />
            <div className="login-buttons">
              <button className="login-btn supervisor" onClick={() => handleLogin('supervisor')} disabled={loading}>
                {loading ? '⏳ Verificando...' : '👔 Supervisor'}
              </button>
              <button className="login-btn operador" onClick={() => handleLogin('operador')} disabled={loading}>
                {loading ? '⏳ Verificando...' : '🔧 Operador'}
              </button>
            </div>
          </div>

          {mensajeError && <div className="login-error">❌ {mensajeError}</div>}
        </div>
      </div>
    );
  }

  return (
    <div className={`plotter-container ${modoOscuro ? 'dark' : 'light'} ${vistaCompacta ? 'compact' : ''}`} ref={mainContentRef}>
      <header className="app-header">
        <div className="header-left">
          <div className="logo">
            <span className="logo-icon">🖨️</span>
            <div>
              <h1>Plotter</h1>
              <span className="subtitle">Control de Producción</span>
            </div>
          </div>
          <div className={`connection-badge ${conectado ? 'connected' : 'disconnected'}`}>
            <span className="dot"></span>
            <span>{conectado ? '🟢 TIEMPO REAL' : '🔴 OFFLINE'}</span>
          </div>
        </div>

        <div className="header-center">
          <div className="user-card">
            <div className="user-avatar" style={{ background: auth.usuario?.color || '#3b82f6' }}>
              {auth.usuario?.avatar || auth.usuario?.nombre?.charAt(0)}
            </div>
            <div>
              <div className="user-name">{auth.usuario?.nombre}</div>
              <div className="user-role">{auth.rol === 'supervisor' ? 'SUPERVISOR PLOTTER' : 'OPERADOR PLOTTER'}</div>
            </div>
          </div>
        </div>

        <div className="header-right">
          <div className="datetime">
            <div className="time">{tiempoReal.toLocaleTimeString()}</div>
            <div className="date">{tiempoReal.toLocaleDateString()}</div>
          </div>
          <div className="turno-badge">
            {new Date().getHours() >= 6 && new Date().getHours() < 14 ? '🌅 Matutino' :
             new Date().getHours() >= 14 && new Date().getHours() < 22 ? '☀️ Vespertino' : '🌙 Nocturno'}
          </div>
          <button className="btn-icon" onClick={() => setModoOscuro(!modoOscuro)}>
            {modoOscuro ? '☀️' : '🌙'}
          </button>
          <button className="btn-icon" onClick={() => setVistaCompacta(!vistaCompacta)}>
            {vistaCompacta ? '🔍' : '👁️'}
          </button>
          <button className="btn-icon" onClick={refreshAllData}>⟳</button>
          <button className="btn-icon logout" onClick={handleLogout}>🚪</button>
        </div>
      </header>

      <div className="scanner-panel">
        <div className="scanner-title">
          <span className="scanner-icon">📷</span>
          <h3>Escáner de Lotes</h3>
        </div>
        <div className="scanner-input-wrapper">
          <input
            ref={scannerInputRef}
            type="text"
            className="scanner-input"
            value={codigoEscaneado}
            onChange={(e) => setCodigoEscaneado(e.target.value.toUpperCase())}
            onKeyPress={(e) => e.key === 'Enter' && escanearLote(codigoEscaneado)}
            placeholder="🔍 Escanea el código del lote..."
            disabled={loading}
            autoFocus
          />
          <button className="scanner-btn" onClick={() => escanearLote(codigoEscaneado)} disabled={loading || !codigoEscaneado}>
            {loading ? 'Procesando...' : 'Procesar'}
          </button>
        </div>
        <div className="scanner-hints">
          <span className="hint primary">📦 1er escaneo = Validar supervisor y asignar máquina</span>
          <span className="hint success">✅ 2do escaneo = Validar supervisor y finalizar lote → CALIDAD</span>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-icon">🖨️</div>
          <div className="kpi-value">{maquinasOcupadas.length}</div>
          <div className="kpi-label">Máquinas Activas</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon">✅</div>
          <div className="kpi-value">{maquinasDisponibles.length}</div>
          <div className="kpi-label">Máquinas Disponibles</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon">📦</div>
          <div className="kpi-value">{estadisticas.produccionHoy?.toLocaleString() || 0}</div>
          <div className="kpi-label">Producción Hoy (pz)</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon">⚡</div>
          <div className="kpi-value">{estadisticas.eficienciaPromedio || 85}%</div>
          <div className="kpi-label">Eficiencia Promedio</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon">📋</div>
          <div className="kpi-value">{produccionActiva.length}</div>
          <div className="kpi-label">Lotes en Proceso</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon">✅</div>
          <div className="kpi-value">{estadisticas.lotesCompletadosHoy || 0}</div>
          <div className="kpi-label">Lotes Completados Hoy</div>
        </div>
      </div>

      <div className="filters-bar">
        <div className="filter-group">
          <span className="filter-label">Estado:</span>
          <div className="filter-buttons">
            <button className={`filter-btn ${filtroEstado === 'todas' ? 'active' : ''}`} onClick={() => setFiltroEstado('todas')}>
              Todas ({maquinas.length})
            </button>
            <button className={`filter-btn ${filtroEstado === 'disponible' ? 'active' : ''}`} onClick={() => setFiltroEstado('disponible')}>
              ✅ Disponibles ({maquinasDisponibles.length})
            </button>
            <button className={`filter-btn ${filtroEstado === 'ocupada' ? 'active' : ''}`} onClick={() => setFiltroEstado('ocupada')}>
              ⚡ Ocupadas ({maquinasOcupadas.length})
            </button>
          </div>
        </div>
        <div className="search-box">
          <input type="text" placeholder="🔍 Buscar máquina..." value={busquedaMaquina} onChange={(e) => setBusquedaMaquina(e.target.value)} />
        </div>
      </div>

      <div className="lotes-tabs">
        <button className="lotes-tab-btn active">📋 Buzón de Pendientes ({lotesPendientes.length})</button>
        <button className="lotes-tab-btn">⚙️ En Proceso ({produccionActiva.length})</button>
      </div>

      <div className="section-title">
        <h2>🖨️ Máquinas Plotter</h2>
        <span className="update-time">🔄 Última actualización: {ultimaActualizacion.toLocaleTimeString()}</span>
      </div>

      {loading && !maquinas.length ? (
        <div className="loading-grid">
          <div className="spinner"></div>
          <p>Cargando máquinas...</p>
        </div>
      ) : (
        <div className="maquinas-grid">
          {maquinasFiltradas.map(maquina => {
            const produccion = produccionActiva.find(p => p.maquinaId === maquina.id);
            const tiempoTranscurrido = produccion?.tiempoTranscurrido || 0;
            const progresoCalculado = produccion?.progreso || 0;
            
            return (
              <div key={maquina.id} className={`maquina-card ${maquina.estado}`} style={{ borderTopColor: maquina.color_hex || '#3b82f6' }}>
                <div className="card-header">
                  <div className="maquina-info">
                    <span className="maquina-icon">🖨️</span>
                    <span className="maquina-nombre">{maquina.nombre}</span>
                    <span className="maquina-codigo">{maquina.codigo}</span>
                  </div>
                  <div className={`maquina-status ${maquina.estado}`}>
                    {maquina.estado === MAQUINA_ESTADOS.DISPONIBLE ? '✅ Disponible' : '⚡ Ocupada'}
                  </div>
                </div>
                
                <div className="card-stats">
                  <div className="stat"><span>🌡️</span><span>{maquina.temperatura || 42}°C</span></div>
                  <div className="stat"><span>⚡</span><span>{maquina.velocidad} pz/h</span></div>
                  <div className="stat"><span>📊</span><span>{maquina.eficiencia || 92}%</span></div>
                  <div className="stat"><span>💧</span><span>{maquina.tinta || 85}%</span></div>
                </div>
                
                {produccion && (
                  <div className="produccion-info">
                    <div className="lote-codigo">📦 {produccion.loteCodigo}</div>
                    <div className="tiempo-real-display">
                      <span className="tiempo-icon">⏱️</span>
                      <span className="tiempo-valor-grande">{formatTiempo(tiempoTranscurrido)}</span>
                    </div>
                    <div className="progress-bar">
                      <div className="progress-fill" style={{ width: `${progresoCalculado}%`, background: maquina.color_hex || '#3b82f6' }} />
                    </div>
                    <div className="cantidad-info">
                      <span>{Math.round(produccion.cantidadProcesada || 0)}</span>
                      <span>/</span>
                      <span>{produccion.cantidadTotal} pz</span>
                      <span className="progreso-porcentaje">({Math.round(progresoCalculado)}%)</span>
                    </div>
                    {produccion.supervisorNombre && <div className="supervisor-info">👔 Supervisor: {produccion.supervisorNombre}</div>}
                    {produccion.operadorNombre && <div className="operador-info">👤 Operador: {produccion.operadorNombre}</div>}
                  </div>
                )}
                
                <div className="card-footer">
                  <button className="btn-historial" onClick={() => verHistorialMaquina(maquina)}>
                    📋 Ver Historial
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="section-title">
        <h2>📋 Buzón de Lotes Pendientes</h2>
        <span className="badge">{lotesPendientes.length} lotes</span>
      </div>
      
      {lotesPendientes.length === 0 ? (
        <div className="empty-state">
          <span>📭</span>
          <p>No hay lotes pendientes en el área de Plotter</p>
        </div>
      ) : (
        <div className="lotes-grid">
          {lotesPendientes.map(lote => (
            <div key={lote.id} className={`lote-card ${lote.prioridad || 'media'}`}>
              <div className="lote-header">
                <span className="lote-codigo">{lote.codigo}</span>
                <span className="prioridad-badge" style={{ background: COLORES_PRIORIDAD[lote.prioridad] || COLORES_PRIORIDAD.media }}>
                  {lote.prioridad === 'alta' ? '🔴 Alta' : lote.prioridad === 'media' ? '🟡 Media' : '🟢 Baja'}
                </span>
              </div>
              <div className="lote-body">
                <p><strong>Cliente:</strong> {lote.cliente || '-'}</p>
                <p><strong>Producto:</strong> {lote.producto || '-'}</p>
                <p><strong>Cantidad:</strong> {lote.cantidad} uds</p>
                <p><strong>Ingreso:</strong> {formatFecha(lote.fechaInicio)}</p>
              </div>
              <button className="btn-asignar" onClick={() => escanearLote(lote.codigo)}>
                🔍 Escanear para Asignar
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Modales... (se mantienen igual) */}
      {modalValidarSupervisor && (
        <div className="modal-overlay" onClick={() => setModalValidarSupervisor(false)}>
          <div className="modal-container" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setModalValidarSupervisor(false)}>✕</button>
            <h2>🔐 Validación de Supervisor</h2>
            <div className="modal-info">
              <div className="info-row">
                <span>📦 Lote:</span>
                <strong>{loteEscaneadoObj?.codigo || loteDetalle?.loteCodigo}</strong>
              </div>
              <div className="info-row">
                <span>🎯 Acción:</span>
                <strong>{accionValidacion === 'asignar' ? '📌 Asignar a máquina' : '✅ Finalizar lote → CALIDAD'}</strong>
              </div>
            </div>
            <div className="form-group">
              <label>🔑 Escanee su carnet de supervisor</label>
              <input
                type="text"
                className="form-input"
                value={carnetSupervisor}
                onChange={(e) => setCarnetSupervisor(e.target.value.toUpperCase())}
                onKeyPress={(e) => e.key === 'Enter' && validarSupervisorYContinuar()}
                placeholder="Ej: PLT001"
                autoFocus
              />
            </div>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setModalValidarSupervisor(false)}>Cancelar</button>
              <button className="btn-primary" onClick={validarSupervisorYContinuar}>✅ Validar y Continuar</button>
            </div>
          </div>
        </div>
      )}

      {modalAsignar && loteEscaneadoObj && (
        <div className="modal-overlay" onClick={() => setModalAsignar(false)}>
          <div className="modal-container" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setModalAsignar(false)}>✕</button>
            <h2>📌 Asignar Lote a Plotter</h2>
            <div className="modal-info">
              <div className="info-row"><span>📦 Lote:</span><strong>{loteEscaneadoObj.codigo}</strong></div>
              <div className="info-row"><span>🏢 Cliente:</span><span>{loteEscaneadoObj.cliente || '-'}</span></div>
              <div className="info-row"><span>📊 Cantidad:</span><span>{loteEscaneadoObj.cantidad} uds</span></div>
              <div className="info-row"><span>👔 Supervisor:</span><strong>{auth.usuario?.nombre}</strong></div>
            </div>
            <div className="form-group">
              <label>🖨️ Seleccionar Máquina</label>
              <select className="form-select" value={maquinaSeleccionada?.id || ""} onChange={(e) => {
                const maquina = maquinas.find(m => m.id === parseInt(e.target.value));
                setMaquinaSeleccionada(maquina);
              }}>
                <option value="">-- Seleccione una máquina --</option>
                {maquinasDisponibles.map(m => (
                  <option key={m.id} value={m.id}>
                    {m.nombre} ({m.codigo}) - {m.velocidad} pz/h
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>👤 Operador (opcional)</label>
              <select className="form-select" value={operadorSeleccionado} onChange={(e) => setOperadorSeleccionado(e.target.value)}>
                <option value="">-- Sin operador --</option>
                {operadores.map(o => <option key={o.id} value={o.id}>{o.nombre} ({o.codigo})</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>📝 Observaciones</label>
              <textarea className="form-textarea" rows="2" value={observaciones} onChange={(e) => setObservaciones(e.target.value)} placeholder="Instrucciones especiales..." />
            </div>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setModalAsignar(false)}>Cancelar</button>
              <button className="btn-primary" onClick={asignarLoteAMaquina} disabled={!maquinaSeleccionada}>
                ✅ Asignar Lote a Máquina
              </button>
            </div>
          </div>
        </div>
      )}

      {modalDetalleLote && loteDetalle && (
        <div className="modal-overlay" onClick={() => setModalDetalleLote(false)}>
          <div className="modal-container" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setModalDetalleLote(false)}>✕</button>
            <h2>📋 Detalle del Lote en Producción</h2>
            <div className="lote-info-modal">
              <p><strong>📦 Lote:</strong> {loteDetalle.loteCodigo}</p>
              <p><strong>🖨️ Máquina:</strong> {loteDetalle.maquinaNombre}</p>
              <p><strong>📊 Progreso:</strong> {Math.round(loteDetalle.progreso || 0)}%</p>
              <p><strong>⏱️ Tiempo:</strong> {formatTiempo(loteDetalle.tiempoTranscurrido || 0)}</p>
              <p><strong>📦 Cantidad:</strong> {Math.round(loteDetalle.cantidadProcesada || 0)} / {loteDetalle.cantidadTotal} pz</p>
            </div>
            <div className="progress-section">
              <div className="progress-label">
                <span>Progreso de producción</span>
                <span className="progress-percent">{Math.round(loteDetalle.progreso || 0)}%</span>
              </div>
              <div className="progress-bar">
                <div className="progress-fill" style={{ width: `${loteDetalle.progreso || 0}%`, background: '#3b82f6' }} />
              </div>
            </div>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setModalDetalleLote(false)}>Cerrar</button>
              <button className="btn-primary" onClick={() => {
                setLoteFinalizar(loteDetalle);
                setModalFinalizar(true);
                setModalDetalleLote(false);
              }}>
                ✅ Finalizar Lote y Enviar a Calidad
              </button>
            </div>
          </div>
        </div>
      )}

      {modalFinalizar && loteFinalizar && (
        <div className="modal-overlay" onClick={() => setModalFinalizar(false)}>
          <div className="modal-container" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setModalFinalizar(false)}>✕</button>
            <h2>✅ Finalizar Lote</h2>
            <div className="lote-info-modal">
              <p><strong>📦 Lote:</strong> {loteFinalizar.loteCodigo}</p>
              <p><strong>🖨️ Máquina:</strong> {loteFinalizar.maquinaNombre}</p>
              <p><strong>📊 Progreso:</strong> {Math.round(loteFinalizar.progreso)}%</p>
              <p><strong>⏱️ Tiempo total:</strong> {formatTiempo(loteFinalizar.tiempoTranscurrido || 0)}</p>
              <p><strong>🎯 Destino:</strong> CALIDAD</p>
            </div>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setModalFinalizar(false)}>Cancelar</button>
              <button className="btn-primary" onClick={finalizarLote}>✅ Confirmar Finalización → Calidad</button>
            </div>
          </div>
        </div>
      )}

      {modalHistorial && maquinaHistorial && (
        <div className="modal-overlay" onClick={() => setModalHistorial(false)}>
          <div className="modal-container modal-lg" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setModalHistorial(false)}>✕</button>
            <h2>📋 Historial de {maquinaHistorial.nombre}</h2>
            <div className="historial-resumen">
              <div className="resumen-item">
                <span>📦 Total producido:</span>
                <strong>{historialMaquina.reduce((acc, p) => acc + (p.cantidadProcesada || 0), 0).toLocaleString()} pz</strong>
              </div>
              <div className="resumen-item">
                <span>🔄 Lotes procesados:</span>
                <strong>{historialMaquina.length}</strong>
              </div>
              <div className="resumen-item">
                <span>⚡ Eficiencia promedio:</span>
                <strong>{Math.round(historialMaquina.reduce((acc, p) => acc + (p.eficiencia || 0), 0) / (historialMaquina.length || 1))}%</strong>
              </div>
            </div>
            {historialMaquina.length === 0 ? (
              <p className="no-data">No hay producción registrada en esta máquina</p>
            ) : (
              <div className="historial-tabla-wrapper">
                <table className="historial-tabla">
                  <thead>
                    <tr>
                      <th>📦 Lote</th>
                      <th>📊 Cantidad</th>
                      <th>📅 Inicio</th>
                      <th>📅 Fin</th>
                      <th>⏱️ Tiempo</th>
                      <th>⚡ Eficiencia</th>
                      <th>👔 Supervisor</th>
                      <th>👤 Operador</th>
                      <th>📍 Destino</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historialMaquina.map(prod => (
                      <tr key={prod.id}>
                        <td><strong>{prod.loteCodigo}</strong></td>
                        <td>{Math.round(prod.cantidadProcesada)}/{prod.cantidadTotal}</td>
                        <td>{formatFecha(prod.fechaInicio)}</td>
                        <td>{formatFecha(prod.fechaFin)}</td>
                        <td>{formatTiempo(prod.tiempoTotal)}</td>
                        <td className={prod.eficiencia > 90 ? 'alta' : prod.eficiencia > 70 ? 'media' : 'baja'}>
                          {prod.eficiencia || 0}%
                        </td>
                        <td>{prod.supervisorNombre || '-'}</td>
                        <td>{prod.operadorNombre || '-'}</td>
                        <td><span className="destino-badge">{prod.destino || 'Calidad'}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="notificaciones-wrapper">
        {notificaciones.map(n => (
          <div key={n.id} className={`notificacion ${n.tipo}`}>
            <span>{n.mensaje}</span>
          </div>
        ))}
      </div>

      <button className="scroll-top" onClick={() => mainContentRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}>
        ↑
      </button>
    </div>
  );
};

export default PlotterLotes;