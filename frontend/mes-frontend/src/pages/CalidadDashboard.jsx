import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import './CalidadDashboard.css';
import { useProduccion } from '../context/ProduccionContext';
import { useEvent } from '../context/EventContext';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

// ============================================
// CONFIGURACIÓN API
// ============================================
const API_URL = 'http://localhost:5001/api';
const WS_URL = 'ws://localhost:5002';

const CalidadDashboard = () => {
  // ================ CONTEXTOS ================
  const { 
    lotes: lotesGlobal,
    conectado: wsConectado,
    agregarEvento: agregarEventoGlobal
  } = useProduccion();
  
  const { 
    ultimoMovimiento: eventoMovimiento,
    agregarNotificacion
  } = useEvent();

  // ================ ESTADOS PRINCIPALES ================
  const [inspectorActual, setInspectorActual] = useState(null);
  const [codigoInspector, setCodigoInspector] = useState('');
  const [codigoEscaneado, setCodigoEscaneado] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [tipoMensaje, setTipoMensaje] = useState('info');
  const [lotesPendientes, setLotesPendientes] = useState([]);
  const [lotesInspeccionados, setLotesInspeccionados] = useState([]);
  const [historial, setHistorial] = useState([]);
  const [filtro, setFiltro] = useState('pendientes');
  const [showModalInspeccionar, setShowModalInspeccionar] = useState(false);
  const [loteSeleccionado, setLoteSeleccionado] = useState(null);
  const [animacionActiva, setAnimacionActiva] = useState(false);
  const [mostrarEstadisticas, setMostrarEstadisticas] = useState(false);
  const [vista, setVista] = useState('grid');
  const [loading, setLoading] = useState(false);
  const [notificacionesLlegada, setNotificacionesLlegada] = useState([]);
  const [ultimoLlegado, setUltimoLlegado] = useState(null);
  const [mensajeEscaner, setMensajeEscaner] = useState('📡 Escanea un lote para inspeccionar');
  const [loteEnEspera, setLoteEnEspera] = useState(null);
  const [pasoEscaneo, setPasoEscaneo] = useState('lote');
  const [areasDestino, setAreasDestino] = useState([]);
  
  // ================ MÁQUINAS DE PLOTTER ================
  const [maquinasPlotter, setMaquinasPlotter] = useState([]);
  const [maquinaSeleccionada, setMaquinaSeleccionada] = useState(null);
  
  // ================ INSPECTORES CARGADOS DESDE LA BD ================
  const [inspectoresRegistrados, setInspectoresRegistrados] = useState([]);
  
  // ================ RESULTADO DE INSPECCIÓN ================
  const [resultadoInspeccion, setResultadoInspeccion] = useState({
    aprobado: true,
    observaciones: '',
    areaDestino: '',
    defectos: {
      tono: 0,
      textura: 0,
      color: 0,
      dimension: 0,
      acabado: 0
    }
  });

  // ================ REFS ================
  const inputRef = useRef(null);
  const mainContentRef = useRef(null);
  const scannerInputRef = useRef(null);
  const wsRef = useRef(null);

  // ================ CARGAR MÁQUINAS DE PLOTTER ================
  const cargarMaquinasPlotter = async () => {
    try {
      const response = await fetch(`${API_URL}/plotter/maquinas`);
      if (response.ok) {
        const data = await response.json();
        setMaquinasPlotter(data);
        console.log('✅ Máquinas Plotter cargadas:', data.length);
      }
    } catch (error) {
      console.error('Error cargando máquinas plotter:', error);
    }
  };

  // ================ CARGAR INSPECTORES DESDE LA BASE DE DATOS ================
  const cargarInspectores = async () => {
    try {
      const response = await fetch(`${API_URL}/calidad/inspectores`);
      if (response.ok) {
        const data = await response.json();
        const inspectores = data.map(ins => ({
          id: ins.id,
          codigo: ins.codigo,
          nombre: ins.nombre,
          avatar: ins.avatar || ins.nombre.substring(0, 2).toUpperCase(),
          color: ins.color || '#10b981',
          especialidad: ins.especialidad || 'Control Calidad',
          experiencia: ins.experiencia || 0,
          email: ins.email || ''
        }));
        setInspectoresRegistrados(inspectores);
        console.log('✅ Inspectores cargados:', inspectores.length);
      } else {
        console.error('Error cargando inspectores:', response.status);
        setInspectoresRegistrados([]);
      }
    } catch (error) {
      console.error('Error cargando inspectores:', error);
      setInspectoresRegistrados([]);
    }
  };

  // ================ LOGIN DE INSPECTOR ================
  const loginInspector = async (codigo) => {
    if (!codigo) {
      mostrarMensaje('❌ Ingrese un código de inspector', 'error');
      return;
    }
    
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/calidad/inspector/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo: codigo.toUpperCase() })
      });
      
      const data = await response.json();
      
      if (data.success) {
        setInspectorActual(data.inspector);
        localStorage.setItem('inspectorCalidad', JSON.stringify(data.inspector));
        await Promise.all([cargarLotes(), cargarMaquinasPlotter()]);
        mostrarMensaje(`✅ Bienvenido ${data.inspector.nombre}`, 'exito');
        agregarNotificacion(`🔍 ${data.inspector.nombre} ha iniciado sesión en Calidad`, 'success');
        iniciarWebSocket();
        
        if (loteEnEspera) {
          setLoteSeleccionado(loteEnEspera);
          setShowModalInspeccionar(true);
          setLoteEnEspera(null);
          setPasoEscaneo('lote');
        }
      } else {
        mostrarMensaje(data.message || '❌ Código de inspector no válido', 'error');
      }
    } catch (error) {
      console.error('Error en login:', error);
      mostrarMensaje('❌ Error de conexión con el servidor', 'error');
    } finally {
      setLoading(false);
    }
  };

  // ================ CARGAR ÁREAS ================
  const cargarAreas = async () => {
    try {
      const response = await fetch(`${API_URL}/areas`);
      if (response.ok) {
        const data = await response.json();
        
        const areasConIconos = data.map(area => {
          let icono = '📍';
          let descripcion = '';
          let color = '#3b82f6';
          
          switch(area.nombre) {
            case 'Recepción': icono = '📥'; descripcion = 'Devolver a recepción'; color = '#8b5cf6'; break;
            case 'Diseño': icono = '🎨'; descripcion = 'Requiere rediseño'; color = '#3b82f6'; break;
            case 'Plotter': icono = '🖨️'; descripcion = 'Enviar a Plotter'; color = '#f59e0b'; break;
            case 'Corte': icono = '✂️'; descripcion = 'Rehacer corte'; color = '#ec4899'; break;
            case 'Sublimado': icono = '🔥'; descripcion = 'Rehacer sublimación'; color = '#f59e0b'; break;
            case 'Colorimetría': icono = '🎨'; descripcion = 'Ajustar colores'; color = '#14b8a6'; break;
            case 'Preparacion': icono = '⚡'; descripcion = 'Requiere preparación'; color = '#f97316'; break;
            case 'Calidad': icono = '✅'; descripcion = 'Reinspección'; color = '#10b981'; break;
            case 'RH': icono = '👥'; descripcion = 'Recursos Humanos'; color = '#06b6d4'; break;
            case 'Logística': icono = '🚚'; descripcion = 'Enviar a logística'; color = '#6366f1'; break;
            case 'Almacén': icono = '🏢'; descripcion = 'Producto terminado'; color = '#10b981'; break;
            case 'Incompleto': icono = '⚠️'; descripcion = 'Lote rechazado'; color = '#ef4444'; break;
            default: icono = '📍'; descripcion = area.nombre; color = '#6b7280';
          }
          
          return {
            id: area.id,
            nombre: area.nombre,
            icono: icono,
            color: color,
            bgColor: `${color}15`,
            descripcion: descripcion,
            codigo: area.codigo
          };
        });
        
        setAreasDestino(areasConIconos);
        const almacen = areasConIconos.find(a => a.nombre === 'Almacén');
        if (almacen) {
          setResultadoInspeccion(prev => ({ ...prev, areaDestino: almacen.nombre }));
        }
      }
    } catch (error) {
      console.error('Error cargando áreas:', error);
    }
  };

  // ================ FUNCIONES ================
  const mostrarMensaje = useCallback((texto, tipo = 'info') => {
    setMensaje(texto);
    setTipoMensaje(tipo);
    setTimeout(() => setMensaje(''), 3000);
  }, []);

  const agregarNotificacionLlegada = (mensaje, tipo) => {
    const id = Date.now();
    setNotificacionesLlegada(prev => [...prev, { id, mensaje, tipo }]);
    setTimeout(() => setNotificacionesLlegada(prev => prev.filter(n => n.id !== id)), 5000);
  };

  const cerrarSesion = () => {
    setInspectorActual(null);
    setLotesPendientes([]);
    setLotesInspeccionados([]);
    setHistorial([]);
    setMaquinaSeleccionada(null);
    setFiltro('pendientes');
    localStorage.removeItem('inspectorCalidad');
    if (wsRef.current) wsRef.current.close();
    mostrarMensaje('👋 Sesión cerrada', 'info');
  };

  const cargarLotes = async () => {
    try {
      const response = await fetch(`${API_URL}/lotes`);
      if (response.ok) {
        const data = await response.json();
        const pendientes = data.filter(l => {
          const area = l.areaActual || l.area_actual;
          return area === 'Calidad' && l.estado !== 'completado' && l.estado !== 'inspeccionado';
        });
        const inspeccionados = data.filter(l => l.resultadoInspeccion);
        const historialData = data.filter(l => l.estado === 'completado');
        
        setLotesPendientes(pendientes);
        setLotesInspeccionados(inspeccionados);
        setHistorial(historialData);
      }
    } catch (error) {
      console.error('Error cargando lotes:', error);
    }
  };

  // ================ WEBSOCKET ================
  const iniciarWebSocket = () => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;
    
    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;
    
    ws.onopen = () => console.log('✅ WebSocket Calidad conectado');
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'MOVIMIENTO_LOTE') {
          cargarLotes();
          if (data.data.hacia === 'Calidad') {
            setUltimoLlegado({ lote: data.data.lote, timestamp: new Date() });
            agregarNotificacionLlegada(`📋 Lote ${data.data.lote} ha llegado a Calidad`, 'info');
            setTimeout(() => setUltimoLlegado(null), 5000);
          }
        }
      } catch (error) {
        console.error('Error:', error);
      }
    };
    ws.onclose = () => setTimeout(() => iniciarWebSocket(), 5000);
  };

  // ================ PROCESAR ESCANEO ================
  const procesarEscaneo = async () => {
    const codigo = codigoEscaneado.trim().toUpperCase();
    if (!codigo) return;

    setAnimacionActiva(true);
    setTimeout(() => setAnimacionActiva(false), 500);
    
    if (pasoEscaneo === 'lote') {
      const lotePendiente = lotesPendientes.find(l => l.codigo === codigo || l.id === codigo);
      
      if (lotePendiente) {
        setMensajeEscaner(`✅ Lote ${lotePendiente.codigo} encontrado. Ahora escanea tu carnet`);
        setLoteEnEspera(lotePendiente);
        setPasoEscaneo('carnet');
        setCodigoEscaneado('');
        setTimeout(() => scannerInputRef.current?.focus(), 100);
      } else {
        setMensajeEscaner(`❌ Lote ${codigo} no encontrado en calidad`);
        setCodigoEscaneado('');
        setTimeout(() => setMensajeEscaner('📡 Escanea un lote pendiente de inspección'), 2000);
      }
      return;
    }
    
    if (pasoEscaneo === 'carnet') {
      const inspector = inspectoresRegistrados.find(i => i.codigo === codigo);
      
      if (inspector && loteEnEspera) {
        setMensajeEscaner(`✅ Carnet válido. Abriendo inspección para ${loteEnEspera.codigo}`);
        setInspectorActual(inspector);
        localStorage.setItem('inspectorCalidad', JSON.stringify(inspector));
        setLoteSeleccionado(loteEnEspera);
        setShowModalInspeccionar(true);
        setLoteEnEspera(null);
        setPasoEscaneo('lote');
        setCodigoEscaneado('');
        setTimeout(() => setMensajeEscaner('📡 Escanea un lote para inspeccionar'), 2000);
      } else {
        setMensajeEscaner(`❌ Código de inspector inválido`);
        setCodigoEscaneado('');
        setTimeout(() => setMensajeEscaner('📡 Escanea tu carnet de inspector'), 2000);
      }
      return;
    }
  };

  // ================ INSPECCIONAR LOTE Y MOVER AL ÁREA SELECCIONADA ================
  const inspeccionarLote = async () => {
    if (!loteSeleccionado) return;
    
    const puntajeTotal = Math.round(
      (resultadoInspeccion.defectos.tono + 
       resultadoInspeccion.defectos.textura + 
       resultadoInspeccion.defectos.color + 
       resultadoInspeccion.defectos.dimension + 
       resultadoInspeccion.defectos.acabado) / 5
    );
    
    const calidadFinal = resultadoInspeccion.aprobado ? 'APROBADO' : 'RECHAZADO';
    const nivelCalidad = puntajeTotal < 20 ? 'Excelente' : puntajeTotal < 50 ? 'Bueno' : puntajeTotal < 80 ? 'Regular' : 'Deficiente';
    
    const areaSeleccionada = areasDestino.find(a => a.nombre === resultadoInspeccion.areaDestino);
    
    if (!areaSeleccionada) {
      mostrarMensaje('❌ Error: Área destino no válida', 'error');
      return;
    }
    
    // Si el área destino es PLOTTER, validar que se seleccionó una máquina
    if (areaSeleccionada.nombre === 'Plotter') {
      if (!maquinaSeleccionada) {
        mostrarMensaje('❌ Debes seleccionar una máquina Plotter específica para este lote', 'error');
        return;
      }
      
      mostrarMensaje(`📦 Asignando lote ${loteSeleccionado.codigo} a máquina ${maquinaSeleccionada.nombre} en Plotter...`, 'info');
    }
    
    try {
      setLoading(true);
      
      const response = await fetch(`${API_URL}/lotes/${loteSeleccionado.id}/mover`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          areaId: areaSeleccionada.id,
          desde: 'Calidad',
          inspector: inspectorActual.nombre,
          resultado: calidadFinal,
          puntaje: puntajeTotal,
          nivelCalidad: nivelCalidad,
          observaciones: resultadoInspeccion.observaciones,
          // Si es Plotter, enviamos la máquina específica
          maquinaId: areaSeleccionada.nombre === 'Plotter' ? maquinaSeleccionada?.id : null,
          maquinaNombre: areaSeleccionada.nombre === 'Plotter' ? maquinaSeleccionada?.nombre : null
        })
      });
      
      if (response.ok) {
        const loteActualizado = await response.json();
        
        // Si se asignó a una máquina de Plotter, mostrar mensaje especial
        if (areaSeleccionada.nombre === 'Plotter' && maquinaSeleccionada) {
          agregarNotificacion(`🖨️ Lote ${loteSeleccionado.codigo} asignado a ${maquinaSeleccionada.nombre} en Plotter`, 'success');
          mostrarMensaje(`✅ Lote ${loteSeleccionado.codigo} ${calidadFinal} → Asignado a ${maquinaSeleccionada.nombre} en ${areaSeleccionada.nombre}`, 'exito');
        } else {
          mostrarMensaje(`✅ Lote ${loteSeleccionado.codigo} ${calidadFinal} → Enviado a ${areaSeleccionada.nombre}`, 'exito');
        }
        
        setLotesPendientes(prev => prev.filter(l => l.id !== loteSeleccionado.id));
        setLotesInspeccionados(prev => [{
          ...loteSeleccionado,
          ...loteActualizado,
          inspectorNombre: inspectorActual.nombre,
          resultadoInspeccion: calidadFinal,
          nivelCalidad: nivelCalidad,
          puntajeCalidad: puntajeTotal,
          observaciones: resultadoInspeccion.observaciones,
          maquinaDestino: areaSeleccionada.nombre === 'Plotter' ? maquinaSeleccionada?.nombre : null,
          fechaInspeccion: new Date().toISOString()
        }, ...prev]);
        
        const almacen = areasDestino.find(a => a.nombre === 'Almacén');
        setResultadoInspeccion({
          aprobado: true,
          observaciones: '',
          areaDestino: almacen?.nombre || 'Almacén',
          defectos: { tono: 0, textura: 0, color: 0, dimension: 0, acabado: 0 }
        });
        setMaquinaSeleccionada(null);
      } else {
        const error = await response.json();
        mostrarMensaje(`❌ Error: ${error.error || 'No se pudo mover el lote'}`, 'error');
      }
    } catch (error) {
      console.error('Error al inspeccionar lote:', error);
      mostrarMensaje('❌ Error al inspeccionar lote', 'error');
    } finally {
      setLoading(false);
      setShowModalInspeccionar(false);
      setLoteSeleccionado(null);
    }
  };

  // ================ EXPORTAR ================
  const exportarAExcel = () => {
    const dataToExport = filtro === 'pendientes' ? lotesPendientes : 
                         filtro === 'inspeccionados' ? lotesInspeccionados : historial;
    
    const wsData = dataToExport.map(lote => ({
      'Código': lote.codigo,
      'Producto': lote.producto || '-',
      'Cliente': lote.cliente || '-',
      'Cantidad': lote.cantidad || 0,
      'Resultado': lote.resultadoInspeccion || 'Pendiente',
      'Nivel Calidad': lote.nivelCalidad || '-',
      'Puntaje': lote.puntajeCalidad || '-',
      'Área Destino': lote.areaActual || '-',
      'Máquina Plotter': lote.maquinaDestino || '-',
      'Inspector': lote.inspectorNombre || '-',
      'Observaciones': lote.observaciones || '-'
    }));
    
    const ws = XLSX.utils.json_to_sheet(wsData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Calidad');
    const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    saveAs(new Blob([excelBuffer]), `calidad_${new Date().toISOString().split('T')[0]}.xlsx`);
    mostrarMensaje('📥 Reporte exportado', 'exito');
  };

  // ================ ESTADÍSTICAS ================
  const estadisticas = useMemo(() => {
    if (!inspectorActual) return null;
    const aprobados = lotesInspeccionados.filter(l => l.resultadoInspeccion === 'APROBADO').length;
    return {
      pendientes: lotesPendientes.length,
      inspeccionados: lotesInspeccionados.length,
      completados: historial.length,
      aprobados: aprobados,
      rechazados: lotesInspeccionados.length - aprobados,
      tasaAprobacion: lotesInspeccionados.length > 0 ? Math.round((aprobados / lotesInspeccionados.length) * 100) : 0
    };
  }, [lotesPendientes, lotesInspeccionados, historial, inspectorActual]);

  // ================ FILTROS ================
  const lotesMostrados = useMemo(() => {
    if (filtro === 'pendientes') return lotesPendientes;
    if (filtro === 'inspeccionados') return lotesInspeccionados;
    return historial;
  }, [filtro, lotesPendientes, lotesInspeccionados, historial]);

  // ================ EFECTOS ================
  useEffect(() => {
    cargarAreas();
    cargarInspectores();
    cargarMaquinasPlotter();
    
    const inspectorGuardado = localStorage.getItem('inspectorCalidad');
    if (inspectorGuardado) {
      const inspector = JSON.parse(inspectorGuardado);
      setInspectorActual(inspector);
      cargarLotes();
      iniciarWebSocket();
    }
  }, []);

  // ================ RENDER ================
  return (
    <div className={`calidad-container ${inspectorActual ? 'logged-in' : ''}`} ref={mainContentRef}>
      
      {/* NOTIFICACIONES */}
      <div className="notificaciones-llegada">
        {notificacionesLlegada.map(notif => (
          <div key={notif.id} className={`notif-llegada ${notif.tipo}`}>
            <span className="notif-icon">🔍</span>
            <span>{notif.mensaje}</span>
            <div className="notif-progress"></div>
          </div>
        ))}
      </div>

      {ultimoLlegado && (
        <div className="ultimo-llegado">
          <span>📦</span>
          <span>Lote {ultimoLlegado.lote} ha llegado a Calidad</span>
        </div>
      )}

      {mensaje && (
        <div className={`floating-message ${tipoMensaje}`}>
          <span>{tipoMensaje === 'exito' ? '✅' : tipoMensaje === 'error' ? '❌' : 'ℹ️'}</span>
          <span>{mensaje}</span>
        </div>
      )}

      {/* HEADER */}
      <div className="calidad-header">
        <div className="header-glow"></div>
        <div className="header-content">
          <div className="logo-section">
            <div className="logo-3d">
              <span className="logo-icon">🔍</span>
              <span className="logo-text">Control de Calidad</span>
              <span className="logo-badge">PRO</span>
            </div>
            {inspectorActual && (
              <div className="connection-status live">
                <span className="pulse-dot"></span>
                <span>{wsConectado ? 'EN VIVO' : 'DEMO'}</span>
              </div>
            )}
          </div>
          <div className="time-section">
            <div className="time-digital">{new Date().toLocaleTimeString()}</div>
            <div className="date-info">
              {new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}
            </div>
          </div>
        </div>
      </div>

      {/* LOGIN */}
      {!inspectorActual ? (
        <div className="login-panel">
          <div className="login-card">
            <div className="login-icon">🔍</div>
            <h2>Control de Calidad</h2>
            <p>Ingresa tu código de inspector</p>
            <div className="input-group">
              <input
                ref={inputRef}
                type="text"
                className={`login-input ${animacionActiva ? 'shake' : ''}`}
                value={codigoInspector}
                onChange={(e) => setCodigoInspector(e.target.value.toUpperCase())}
                onKeyPress={(e) => e.key === 'Enter' && loginInspector(codigoInspector)}
                placeholder="Ej: QC001"
                disabled={loading}
              />
              <button className="login-btn" onClick={() => loginInspector(codigoInspector)} disabled={loading}>
                {loading ? <span className="spinner"></span> : 'Ingresar →'}
              </button>
            </div>
            <div className="codigos-ayuda">
              <span>CÓDIGOS DE INSPECTOR (creados en Admin Panel):</span>
              <div className="codigos-grid">
                {inspectoresRegistrados.length === 0 ? (
                  <div className="no-inspectores">
                    <p>⚠️ No hay inspectores registrados</p>
                    <small>Ve al Panel de Administración y crea inspectores en Calidad</small>
                  </div>
                ) : (
                  inspectoresRegistrados.map(i => (
                    <div key={i.id} className="codigo-card" onClick={() => setCodigoInspector(i.codigo)}>
                      <span className="avatar" style={{ background: i.color }}>{i.avatar}</span>
                      <div><strong>{i.nombre}</strong><span>{i.codigo}</span></div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* PERFIL INSPECTOR */}
          <div className="perfil-inspector">
            <div className="perfil-bg" style={{ background: inspectorActual.color + '20' }}></div>
            <div className="perfil-content">
              <div className="avatar" style={{ background: inspectorActual.color }}>
                {inspectorActual.avatar}
                <div className="avatar-ring"></div>
              </div>
              <div className="info">
                <h2>{inspectorActual.nombre}</h2>
                <div className="badges">
                  <span className="badge">🎯 {inspectorActual.especialidad}</span>
                  <span className="badge">⭐ {inspectorActual.experiencia} años</span>
                  <span className="badge">🔑 {inspectorActual.codigo}</span>
                </div>
              </div>
              <button className="logout-btn" onClick={cerrarSesion}>🚪 Cerrar Sesión</button>
            </div>

            {mostrarEstadisticas && estadisticas && (
              <div className="stats-panel">
                <div className="stat"><span className="value">{estadisticas.pendientes}</span><span>Pendientes</span></div>
                <div className="stat"><span className="value">{estadisticas.inspeccionados}</span><span>Inspeccionados</span></div>
                <div className="stat"><span className="value">{estadisticas.aprobados}</span><span>Aprobados</span></div>
                <div className="stat"><span className="value">{estadisticas.rechazados}</span><span>Rechazados</span></div>
                <div className="stat"><span className="value">{estadisticas.tasaAprobacion}%</span><span>Aprobación</span></div>
              </div>
            )}
          </div>

          {/* ESCÁNER */}
          <div className="scanner-panel">
            <div className="scanner-header">
              <h3>📷 Escáner de Inspección</h3>
              <div className="scanner-info">
                <span className={`info ${pasoEscaneo === 'lote' ? 'active' : ''}`}>1️⃣ ESCANEA LOTE</span>
                <span className="arrow">→</span>
                <span className={`info ${pasoEscaneo === 'carnet' ? 'active' : ''}`}>2️⃣ ESCANEA CARNET</span>
              </div>
            </div>
            <div className="scanner-input">
              <input
                ref={scannerInputRef}
                type="text"
                value={codigoEscaneado}
                onChange={(e) => setCodigoEscaneado(e.target.value.toUpperCase())}
                onKeyPress={(e) => e.key === 'Enter' && procesarEscaneo()}
                placeholder={pasoEscaneo === 'lote' ? "Escanea el código del lote" : "Escanea tu código de carnet"}
                autoComplete="off"
                autoFocus
              />
              <button onClick={procesarEscaneo} disabled={!codigoEscaneado}>Procesar</button>
            </div>
            <div className="scanner-message">{mensajeEscaner}</div>
            <div className="cola-estado">
              <div className={`step ${loteEnEspera ? 'active' : pasoEscaneo === 'lote' ? 'ready' : ''}`}>
                <span className="step-num">1</span>
                <span>Lote: {loteEnEspera ? loteEnEspera.codigo : 'Esperando...'}</span>
                {loteEnEspera && <span className="check">✓</span>}
              </div>
              <div className="step-arrow">→</div>
              <div className={`step ${pasoEscaneo === 'carnet' ? 'active' : loteEnEspera ? 'ready' : ''}`}>
                <span className="step-num">2</span>
                <span>{pasoEscaneo === 'carnet' ? 'Escanea carnet' : loteEnEspera ? 'Listo para carnet' : 'Esperando lote'}</span>
              </div>
            </div>
          </div>

          {/* TABS */}
          <div className="tabs">
            <button className={`tab ${filtro === 'pendientes' ? 'active' : ''}`} onClick={() => setFiltro('pendientes')}>
              📋 Pendientes {lotesPendientes.length > 0 && <span className="badge">{lotesPendientes.length}</span>}
            </button>
            <button className={`tab ${filtro === 'inspeccionados' ? 'active' : ''}`} onClick={() => setFiltro('inspeccionados')}>
              ✅ Inspeccionados {lotesInspeccionados.length > 0 && <span className="badge">{lotesInspeccionados.length}</span>}
            </button>
            <button className={`tab ${filtro === 'historial' ? 'active' : ''}`} onClick={() => setFiltro('historial')}>
              📜 Historial
            </button>
            <button className="export-btn" onClick={exportarAExcel}>📥 Exportar</button>
            <div className="view-toggle">
              <button className={`view-btn ${vista === 'grid' ? 'active' : ''}`} onClick={() => setVista('grid')}>📱</button>
              <button className={`view-btn ${vista === 'lista' ? 'active' : ''}`} onClick={() => setVista('lista')}>📋</button>
            </div>
            <button className="stats-btn" onClick={() => setMostrarEstadisticas(!mostrarEstadisticas)}>📊</button>
          </div>

          {/* LISTA DE LOTES */}
          <div className="lotes-container">
            {lotesMostrados.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">📭</div>
                <h3>No hay lotes</h3>
                <p>{filtro === 'pendientes' ? 'No hay lotes pendientes de inspección' : 
                   filtro === 'inspeccionados' ? 'No hay lotes inspeccionados' : 'No hay lotes en el historial'}</p>
              </div>
            ) : vista === 'grid' ? (
              <div className="lotes-grid">
                {lotesMostrados.map(lote => (
                  <div key={lote.id} className={`lote-card ${lote.resultadoInspeccion === 'APROBADO' ? 'aprobado' : lote.resultadoInspeccion === 'RECHAZADO' ? 'rechazado' : ''}`}>
                    <div className="card-header">
                      <span className="codigo">{lote.codigo}</span>
                      {lote.resultadoInspeccion === 'APROBADO' && <span className="badge-aprobado">✅ APROBADO</span>}
                      {lote.resultadoInspeccion === 'RECHAZADO' && <span className="badge-rechazado">❌ RECHAZADO</span>}
                      {lote.maquinaDestino && <span className="badge-maquina">🖨️ {lote.maquinaDestino}</span>}
                    </div>
                    <div className="card-body">
                      <h4>{lote.producto || 'Producto'}</h4>
                      <div className="detalles">
                        <div>👤 Cliente: {lote.cliente || '-'}</div>
                        <div>📦 Cantidad: {lote.cantidad || 0} uds</div>
                        {lote.nivelCalidad && <div>⭐ Calidad: {lote.nivelCalidad}</div>}
                        {lote.puntajeCalidad && <div>📊 Puntaje: {lote.puntajeCalidad}%</div>}
                        {lote.areaActual && lote.areaActual !== 'Calidad' && <div>📍 Destino: {lote.areaActual}</div>}
                      </div>
                      {lote.observaciones && <div className="observaciones-text">📝 {lote.observaciones}</div>}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <table className="lotes-tabla">
                <thead>
                  <tr>
                    <th>Código</th><th>Producto</th><th>Cliente</th><th>Cantidad</th><th>Resultado</th><th>Calidad</th><th>Destino</th><th>Máquina</th><th>Inspector</th>
                  </tr>
                </thead>
                <tbody>
                  {lotesMostrados.map(lote => (
                    <tr key={lote.id}>
                      <td className="codigo">{lote.codigo}</td>
                      <td>{lote.producto || '-'}</td>
                      <td>{lote.cliente || '-'}</td>
                      <td>{lote.cantidad || 0}</td>
                      <td>{lote.resultadoInspeccion === 'APROBADO' ? '✅ Aprobado' : lote.resultadoInspeccion === 'RECHAZADO' ? '❌ Rechazado' : '⏳ Pendiente'}</td>
                      <td>{lote.nivelCalidad || '-'}</td>
                      <td>{lote.areaActual !== 'Calidad' ? lote.areaActual : '-'}</td>
                      <td>{lote.maquinaDestino || '-'}</td>
                      <td>{lote.inspectorNombre || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {/* MODAL INSPECCIÓN - CON SELECCIÓN DE MÁQUINA PLOTTER */}
      {showModalInspeccionar && loteSeleccionado && inspectorActual && (
        <div className="modal-overlay" onClick={() => setShowModalInspeccionar(false)}>
          <div className="modal modal-large" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowModalInspeccionar(false)}>✕</button>
            <div className="modal-icon">🔍</div>
            <h2>Inspeccionar Lote</h2>
            <p className="modal-subtitle"><strong>{loteSeleccionado.codigo}</strong> - Inspector: {inspectorActual.nombre}</p>
            
            <div className="info-lote">
              <div><span>Producto:</span> {loteSeleccionado.producto || '-'}</div>
              <div><span>Cliente:</span> {loteSeleccionado.cliente || '-'}</div>
              <div><span>Cantidad:</span> {loteSeleccionado.cantidad || 0} uds</div>
              <div><span>Diseñador:</span> {loteSeleccionado.disenador_nombre || '-'}</div>
            </div>

            <div className="resultado-group">
              <label>📋 Resultado de Inspección:</label>
              <div className="resultado-buttons">
                <button className={resultadoInspeccion.aprobado ? 'active aprobar' : ''} onClick={() => setResultadoInspeccion({...resultadoInspeccion, aprobado: true})}>
                  ✅ APROBAR
                </button>
                <button className={!resultadoInspeccion.aprobado ? 'active rechazar' : ''} onClick={() => setResultadoInspeccion({...resultadoInspeccion, aprobado: false})}>
                  ❌ RECHAZAR
                </button>
              </div>
            </div>

            <div className="defectos-group">
              <label>🔬 Control de Defectos (%):</label>
              <div className="defectos-grid">
                <div className="defecto-item">
                  <span className="defecto-label">🎨 Tono</span>
                  <input type="range" min="0" max="100" value={resultadoInspeccion.defectos.tono}
                    onChange={(e) => setResultadoInspeccion({...resultadoInspeccion, defectos: {...resultadoInspeccion.defectos, tono: parseInt(e.target.value)}})} />
                  <span className="defecto-value">{resultadoInspeccion.defectos.tono}%</span>
                </div>
                <div className="defecto-item">
                  <span className="defecto-label">✨ Textura</span>
                  <input type="range" min="0" max="100" value={resultadoInspeccion.defectos.textura}
                    onChange={(e) => setResultadoInspeccion({...resultadoInspeccion, defectos: {...resultadoInspeccion.defectos, textura: parseInt(e.target.value)}})} />
                  <span className="defecto-value">{resultadoInspeccion.defectos.textura}%</span>
                </div>
                <div className="defecto-item">
                  <span className="defecto-label">🌈 Color</span>
                  <input type="range" min="0" max="100" value={resultadoInspeccion.defectos.color}
                    onChange={(e) => setResultadoInspeccion({...resultadoInspeccion, defectos: {...resultadoInspeccion.defectos, color: parseInt(e.target.value)}})} />
                  <span className="defecto-value">{resultadoInspeccion.defectos.color}%</span>
                </div>
                <div className="defecto-item">
                  <span className="defecto-label">📏 Dimensión</span>
                  <input type="range" min="0" max="100" value={resultadoInspeccion.defectos.dimension}
                    onChange={(e) => setResultadoInspeccion({...resultadoInspeccion, defectos: {...resultadoInspeccion.defectos, dimension: parseInt(e.target.value)}})} />
                  <span className="defecto-value">{resultadoInspeccion.defectos.dimension}%</span>
                </div>
                <div className="defecto-item">
                  <span className="defecto-label">✨ Acabado</span>
                  <input type="range" min="0" max="100" value={resultadoInspeccion.defectos.acabado}
                    onChange={(e) => setResultadoInspeccion({...resultadoInspeccion, defectos: {...resultadoInspeccion.defectos, acabado: parseInt(e.target.value)}})} />
                  <span className="defecto-value">{resultadoInspeccion.defectos.acabado}%</span>
                </div>
              </div>
              
              <div className="calidad-resumen">
                <div className="resumen-item">
                  <span>📊 Puntaje Total:</span>
                  <strong>{(resultadoInspeccion.defectos.tono + resultadoInspeccion.defectos.textura + resultadoInspeccion.defectos.color + resultadoInspeccion.defectos.dimension + resultadoInspeccion.defectos.acabado) / 5}%</strong>
                </div>
              </div>
            </div>

            {/* Área de Destino */}
            <div className="area-destino">
              <label>📍 Selecciona el Área de Destino:</label>
              <div className="areas-grid">
                {areasDestino.map(area => (
                  <button 
                    key={area.id} 
                    className={`area-btn ${resultadoInspeccion.areaDestino === area.nombre ? 'selected' : ''}`}
                    style={{ 
                      borderColor: resultadoInspeccion.areaDestino === area.nombre ? area.color : '#e2e8f0', 
                      background: resultadoInspeccion.areaDestino === area.nombre ? area.bgColor : 'transparent' 
                    }}
                    onClick={() => {
                      setResultadoInspeccion({...resultadoInspeccion, areaDestino: area.nombre});
                      setMaquinaSeleccionada(null); // Resetear máquina cuando cambia el área
                    }}>
                    <span className="area-icon">{area.icono}</span>
                    <div className="area-info">
                      <strong>{area.nombre}</strong>
                      <small>{area.descripcion}</small>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Selección de Máquina Plotter (solo si el área destino es Plotter) */}
            {resultadoInspeccion.areaDestino === 'Plotter' && (
              <div className="maquina-plotter-selection">
                <label>🖨️ Selecciona la Máquina Plotter Específica:</label>
                <div className="maquinas-grid-plotter">
                  {maquinasPlotter.length === 0 ? (
                    <div className="no-maquinas">Cargando máquinas...</div>
                  ) : (
                    maquinasPlotter.map(maquina => (
                      <button
                        key={maquina.id}
                        className={`maquina-plotter-btn ${maquinaSeleccionada?.id === maquina.id ? 'selected' : ''} ${maquina.estado === 'ocupada' ? 'ocupada' : 'disponible'}`}
                        onClick={() => setMaquinaSeleccionada(maquina)}
                        disabled={maquina.estado === 'ocupada'}
                        style={{
                          borderColor: maquinaSeleccionada?.id === maquina.id ? maquina.color_hex || '#f59e0b' : '#e2e8f0',
                          background: maquinaSeleccionada?.id === maquina.id ? `${maquina.color_hex || '#f59e0b'}15` : 'transparent'
                        }}
                      >
                        <span className="maquina-icon">🖨️</span>
                        <div className="maquina-info">
                          <strong>{maquina.nombre}</strong>
                          <small>{maquina.codigo}</small>
                          <span className={`maquina-status ${maquina.estado}`}>
                            {maquina.estado === 'disponible' ? '✅ Disponible' : '🔴 Ocupada'}
                          </span>
                        </div>
                        {maquina.estado === 'ocupada' && (
                          <div className="maquina-ocupada-badge">
                            <span>Lote: {maquina.lote_actual || 'N/A'}</span>
                          </div>
                        )}
                      </button>
                    ))
                  )}
                </div>
                {maquinaSeleccionada && (
                  <div className="maquina-seleccionada-info" style={{ background: `${maquinaSeleccionada.color_hex || '#f59e0b'}20`, borderColor: maquinaSeleccionada.color_hex || '#f59e0b' }}>
                    <span>✅ Máquina seleccionada: <strong>{maquinaSeleccionada.nombre}</strong></span>
                    <small>El lote será asignado directamente a esta máquina en Plotter</small>
                  </div>
                )}
                {!maquinaSeleccionada && (
                  <div className="maquina-requerida-warning">
                    <span>⚠️ Debes seleccionar una máquina Plotter específica para este lote</span>
                  </div>
                )}
              </div>
            )}

            {/* Observaciones */}
            <div className="observaciones">
              <label>📝 Observaciones:</label>
              <textarea 
                rows="3" 
                value={resultadoInspeccion.observaciones}
                onChange={(e) => setResultadoInspeccion({...resultadoInspeccion, observaciones: e.target.value})}
                placeholder="Detalles de la inspección, defectos encontrados, acciones a tomar..."
              />
            </div>

            {/* Acciones */}
            <div className="modal-actions">
              <button className="btn-cancel" onClick={() => setShowModalInspeccionar(false)}>Cancelar</button>
              <button 
                className="btn-confirm" 
                onClick={inspeccionarLote}
                disabled={resultadoInspeccion.areaDestino === 'Plotter' && !maquinaSeleccionada}
              >
                {resultadoInspeccion.aprobado ? '✅ Aprobar y Enviar' : '❌ Rechazar y Enviar'}
              </button>
            </div>
            {resultadoInspeccion.areaDestino === 'Plotter' && !maquinaSeleccionada && (
              <div className="modal-warning">
                <small>⚠️ Debes seleccionar una máquina Plotter para continuar</small>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default CalidadDashboard;