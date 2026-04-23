import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import './MisLotesAsignados.css';
import { useProduccion } from '../../context/ProduccionContext';
import { useEvent } from '../../context/EventContext';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

// ============================================
// CONFIGURACIÓN API
// ============================================
const API_URL = 'http://localhost:5001/api';

const MisLotesAsignados = () => {
  // ================ CONTEXTOS ================
  const { 
    lotes: lotesGlobal,
    conectado: wsConectado,
    agregarEvento: agregarEventoGlobal
  } = useProduccion();
  
  const { agregarNotificacion } = useEvent();

  // ================ ESTADOS ================
  const [disenadorActual, setDisenadorActual] = useState(null);
  const [codigoDisenador, setCodigoDisenador] = useState('');
  const [codigoEscaneado, setCodigoEscaneado] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [tipoMensaje, setTipoMensaje] = useState('info');
  const [misLotes, setMisLotes] = useState([]);
  const [historial, setHistorial] = useState([]);
  const [showModalFinalizar, setShowModalFinalizar] = useState(false);
  const [loteSeleccionado, setLoteSeleccionado] = useState(null);
  const [animacionActiva, setAnimacionActiva] = useState(false);
  const [loading, setLoading] = useState(false);
  const [vista, setVista] = useState('grid');
  const [mostrarEstadisticas, setMostrarEstadisticas] = useState(false);
  const [modoOscuro, setModoOscuro] = useState(false);
  
  const [colaEscaneo, setColaEscaneo] = useState({ lote: null, paso: 1 });
  const [mensajeEscaner, setMensajeEscaner] = useState('📡 Escanea un lote para finalizar');
  const [tipoMensajeEscaner, setTipoMensajeEscaner] = useState('info');
  
  const inputRef = useRef(null);
  const mainContentRef = useRef(null);
  const scannerRef = useRef(null);

  const disenadoresRegistrados = useMemo(() => [
    { id: 1, codigo: 'FG001', nombre: 'Fernando Galeas', avatar: 'FG', color: '#3b82f6', especialidad: 'Vectorial', email: 'fernando.galeas@tegra.com' },
    { id: 2, codigo: 'MG002', nombre: 'María González', avatar: 'MG', color: '#8b5cf6', especialidad: 'Ilustración', email: 'maria.gonzalez@tegra.com' },
    { id: 3, codigo: 'JP003', nombre: 'Juan Pérez', avatar: 'JP', color: '#ec4899', especialidad: 'Tipografía', email: 'juan.perez@tegra.com' },
    { id: 4, codigo: 'AL004', nombre: 'Ana López', avatar: 'AL', color: '#10b981', especialidad: 'Fotocomposición', email: 'ana.lopez@tegra.com' },
    { id: 5, codigo: 'PS005', nombre: 'Pedro Sánchez', avatar: 'PS', color: '#f59e0b', especialidad: 'Vectorial', email: 'pedro.sanchez@tegra.com' },
    { id: 6, codigo: 'LM006', nombre: 'Laura Martínez', avatar: 'LM', color: '#6366f1', especialidad: 'Ilustración', email: 'laura.martinez@tegra.com' }
  ], []);

  const loginDisenador = async (codigo) => {
    try {
      setLoading(true);
      const disenador = disenadoresRegistrados.find(d => d.codigo === codigo);
      if (disenador) {
        setDisenadorActual(disenador);
        localStorage.setItem('disenador', JSON.stringify(disenador));
        await cargarMisLotes(disenador.id);
        await cargarHistorial(disenador.id);
        mostrarMensaje(`✅ Bienvenido ${disenador.nombre}`, 'exito');
        agregarNotificacion(`👨‍🎨 ${disenador.nombre} ha iniciado sesión`, 'success');
        return true;
      } else {
        mostrarMensaje('❌ Código de diseñador no válido', 'error');
        return false;
      }
    } catch (error) {
      mostrarMensaje('❌ Error de conexión', 'error');
      return false;
    } finally {
      setLoading(false);
    }
  };

  const cargarMisLotes = async (disenadorId) => {
    try {
      const response = await fetch(`${API_URL}/lotes`);
      if (response.ok) {
        const data = await response.json();
        const misLotesAsignados = data.filter(l => l.disenadorAsignado === disenadorId && l.estado === 'en_proceso' && l.areaActual === 'Diseño');
        setMisLotes(misLotesAsignados);
        return misLotesAsignados;
      }
      return [];
    } catch (error) {
      return [];
    }
  };

  const cargarHistorial = async (disenadorId) => {
    try {
      const response = await fetch(`${API_URL}/lotes`);
      if (response.ok) {
        const data = await response.json();
        const historialCompletados = data.filter(l => l.disenadorAsignado === disenadorId && l.estado === 'completado');
        setHistorial(historialCompletados);
        return historialCompletados;
      }
      return [];
    } catch (error) {
      return [];
    }
  };

  const finalizarLoteAPI = async (lote) => {
    try {
      const loteFinalizado = { ...lote, estado: 'completado', fechaFin: new Date().toISOString(), areaActual: 'Calidad', tiempoReal: Math.floor((new Date() - new Date(lote.fechaAsignacion)) / 60000) };
      setMisLotes(prev => prev.filter(l => l.id !== lote.id));
      setHistorial(prev => [loteFinalizado, ...prev]);
      mostrarMensaje(`🎉 Has completado el lote ${lote.codigo}`, 'exito');
      agregarNotificacion(`🏆 ${disenadorActual.nombre} completó el lote ${lote.codigo}`, 'success');
      if (agregarEventoGlobal) agregarEventoGlobal('movimiento', { lote: lote.codigo, desde: 'Diseño', hacia: 'Calidad' }, 'buzon');
      return true;
    } catch (error) {
      mostrarMensaje('❌ Error al finalizar el lote', 'error');
      return false;
    }
  };

  const mostrarMensaje = useCallback((texto, tipo = 'info') => {
    setMensaje(texto);
    setTipoMensaje(tipo);
    setTimeout(() => setMensaje(''), 3000);
  }, []);

  const iniciarSesion = () => {
    const codigo = codigoDisenador.trim().toUpperCase();
    if (!codigo) { mostrarMensaje('❌ Ingresa tu código de diseñador', 'error'); return; }
    loginDisenador(codigo);
  };

  const cerrarSesion = () => {
    setDisenadorActual(null);
    setMisLotes([]);
    setHistorial([]);
    localStorage.removeItem('disenador');
    mostrarMensaje('👋 Sesión cerrada correctamente', 'info');
  };

  const procesarEscaneo = async () => {
    const codigo = codigoEscaneado.trim().toUpperCase();
    if (!codigo) return;

    setAnimacionActiva(true);
    setTimeout(() => setAnimacionActiva(false), 500);
    setMensajeEscaner(`⏳ Procesando: ${codigo}...`);
    setTipoMensajeEscaner('info');

    if (colaEscaneo.paso === 1) {
      const loteEnProceso = misLotes.find(l => l.codigo === codigo || l.id === codigo);
      if (loteEnProceso) {
        setColaEscaneo({ lote: loteEnProceso, paso: 2 });
        setMensajeEscaner(`✅ Lote ${loteEnProceso.codigo} seleccionado. AHORA escanea tu CÓDIGO PERSONAL para finalizar`);
        setTipoMensajeEscaner('success');
        if (navigator.vibrate) navigator.vibrate(30);
        setCodigoEscaneado('');
      } else {
        setMensajeEscaner(`❌ Lote ${codigo} no encontrado en tus lotes asignados`);
        setTipoMensajeEscaner('error');
        setCodigoEscaneado('');
        setTimeout(() => setMensajeEscaner('📡 Escanea un lote de tus asignados'), 2000);
      }
      return;
    }
    
    if (colaEscaneo.paso === 2 && colaEscaneo.lote) {
      if (codigo === disenadorActual.codigo) {
        setMensajeEscaner(`🎉 Finalizando lote ${colaEscaneo.lote.codigo}...`);
        setTipoMensajeEscaner('success');
        const success = await finalizarLoteAPI(colaEscaneo.lote);
        if (success) {
          setColaEscaneo({ lote: null, paso: 1 });
          setMensajeEscaner(`✅ Lote ${colaEscaneo.lote.codigo} finalizado y enviado a Calidad`);
        } else {
          setMensajeEscaner(`❌ Error al finalizar lote ${colaEscaneo.lote.codigo}`);
          setTipoMensajeEscaner('error');
        }
        setCodigoEscaneado('');
        setTimeout(() => setMensajeEscaner('📡 Escanea un lote para finalizar'), 2000);
      } else {
        setMensajeEscaner(`❌ Código personal incorrecto. Debes escanear TU código: ${disenadorActual.codigo}`);
        setTipoMensajeEscaner('error');
        setCodigoEscaneado('');
      }
      return;
    }
  };

  const exportarAExcel = () => {
    const wsData = misLotes.map(lote => ({ 'Código': lote.codigo, 'Producto': lote.producto, 'Cliente': lote.cliente, 'Cantidad': lote.cantidad, 'Fecha Asignación': lote.fechaAsignacion?.split('T')[0] || '-' }));
    const ws = XLSX.utils.json_to_sheet(wsData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Mis_Lotes');
    const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    saveAs(new Blob([excelBuffer], { type: 'application/octet-stream' }), `mis_lotes_${disenadorActual?.codigo}_${new Date().toISOString().split('T')[0]}.xlsx`);
    mostrarMensaje('📥 Reporte exportado a Excel', 'exito');
  };

  const estadisticas = useMemo(() => {
    if (!disenadorActual) return null;
    return { completados: historial.length, enProceso: misLotes.length };
  }, [historial, misLotes, disenadorActual]);

  useEffect(() => {
    const modoGuardado = localStorage.getItem('modoOscuroMisLotes') === 'true';
    setModoOscuro(modoGuardado);
  }, []);

  useEffect(() => {
    localStorage.setItem('modoOscuroMisLotes', modoOscuro);
  }, [modoOscuro]);

  return (
    <div className={`mis-lotes-premium ${modoOscuro ? 'dark-mode' : ''} ${disenadorActual ? 'logged-in' : ''}`} ref={mainContentRef}>
      
      {mensaje && (<div className={`floating-message ${tipoMensaje} animate-slide-down`}><span className="message-icon">{tipoMensaje === 'exito' ? '✅' : tipoMensaje === 'error' ? '❌' : 'ℹ️'}</span><span className="message-text">{mensaje}</span><div className="message-progress"></div></div>)}

      <div className="mis-lotes-header">
        <div className="header-glow"></div>
        <div className="header-content">
          <div className="logo-section">
            <div className="logo-3d"><div className="logo-icon">📋</div><div className="logo-text"><span className="logo-title">MIS LOTES</span><span className="logo-subtitle">Asignados</span></div><div className="logo-badge">PRO</div></div>
            {disenadorActual && (<div className="connection-status live"><div className="pulse-dot"></div><span>{wsConectado ? 'EN VIVO' : 'DEMO'}</span></div>)}
          </div>
          <div className="header-actions"><button className="theme-toggle" onClick={() => setModoOscuro(!modoOscuro)}>{modoOscuro ? '☀️' : '🌙'}</button><div className="time-section"><div className="time-digital">{new Date().toLocaleTimeString()}</div><div className="date-info">{new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}</div></div></div>
        </div>
      </div>

      {!disenadorActual ? (
        <div className="login-panel-premium"><div className="login-card"><div className="card-glow"></div><div className="login-icon"><div className="icon-animated">🔑</div><div className="icon-ring"></div></div><h2 className="login-title">Acceso Diseñador</h2><p className="login-subtitle">Ingresa tu código personal</p>
          <div className="input-group-premium"><div className="input-wrapper"><span className="input-icon">🔑</span><input ref={inputRef} type="text" className={`login-input ${animacionActiva ? 'shake' : ''}`} value={codigoDisenador} onChange={(e) => setCodigoDisenador(e.target.value.toUpperCase())} onKeyPress={(e) => e.key === 'Enter' && iniciarSesion()} placeholder="Ej: FG001" disabled={loading} />{codigoDisenador && <button className="clear-input" onClick={() => setCodigoDisenador('')}>✕</button>}</div><button className="login-button" onClick={iniciarSesion} disabled={loading}>{loading ? <div className="spinner-small"></div> : <><span>Ingresar</span><span className="btn-arrow">→</span></>}</button></div>
          <div className="codigos-ayuda"><span className="help-title">📋 Códigos de prueba:</span><div className="codigos-grid">{disenadoresRegistrados.map(d => (<div key={d.id} className="codigo-chip" onClick={() => setCodigoDisenador(d.codigo)}><div className="chip-avatar" style={{ background: d.color }}>{d.avatar}</div><span className="chip-code">{d.codigo}</span></div>))}</div></div></div></div>
      ) : (
        <>
          <div className="perfil-disenador-premium">
            <div className="perfil-background" style={{ background: disenadorActual.color + '20' }}><div className="perfil-glow" style={{ background: disenadorActual.color }}></div></div>
            <div className="perfil-content"><div className="avatar-container"><div className="avatar-premium" style={{ background: disenadorActual.color }}>{disenadorActual.avatar}<div className="avatar-ring"></div></div><div className="status-badge online"><div className="status-dot"></div><span>{wsConectado ? 'Conectado' : 'Demo'}</span></div></div>
              <div className="info-container"><h2 className="disenador-nombre">{disenadorActual.nombre}</h2><div className="disenador-detalles"><span className="detalle"><span className="detalle-icon">🎯</span>{disenadorActual.especialidad}</span><span className="detalle"><span className="detalle-icon">⭐</span>{disenadorActual.experiencia} años exp.</span><span className="detalle"><span className="detalle-icon">📧</span>{disenadorActual.email}</span><span className="detalle"><span className="detalle-icon">🔑</span>Código: {disenadorActual.codigo}</span></div></div>
              <button className="logout-btn-premium" onClick={cerrarSesion}><span>🚪</span><span>Cerrar Sesión</span></button></div>
            {mostrarEstadisticas && estadisticas && (<div className="stats-flotantes animate-scale"><div className="stat-item"><div className="stat-value">{estadisticas.enProceso}</div><div className="stat-label">En Proceso</div></div><div className="stat-item"><div className="stat-value">{estadisticas.completados}</div><div className="stat-label">Completados</div></div></div>)}
          </div>

          <div className="scanner-panel-premium">
            <div className="scanner-header"><h3><span className="title-icon">📷</span>Escáner de Finalización</h3><div className="scanner-info"><span className="info-badge">🔵 1er ESCANEO = LOTE</span><span className="info-badge">🟢 2do ESCANEO = CÓDIGO PERSONAL</span></div></div>
            <div className="scanner-input-group"><div className="input-wrapper"><span className="input-icon">🔍</span><input ref={scannerRef} type="text" className={`scanner-input ${animacionActiva ? 'pulse' : ''}`} value={codigoEscaneado} onChange={(e) => setCodigoEscaneado(e.target.value.toUpperCase())} onKeyPress={(e) => e.key === 'Enter' && procesarEscaneo()} placeholder="1. ESCANEA LOTE → 2. ESCANEA TU CÓDIGO" autoComplete="off" />{codigoEscaneado && <button className="input-clear" onClick={() => setCodigoEscaneado('')}>✕</button>}</div><button className={`scanner-button ${animacionActiva ? 'pulse' : ''}`} onClick={procesarEscaneo} disabled={!codigoEscaneado}><span>Procesar</span><span className="btn-arrow">→</span></button></div>
            <div className={`scanner-message ${tipoMensajeEscaner}`}><span className="message-icon">{tipoMensajeEscaner === 'success' ? '✅' : tipoMensajeEscaner === 'error' ? '❌' : 'ℹ️'}</span><span className="message-text">{mensajeEscaner}</span></div>
            <div className="cola-indicator"><div className="cola-title">📋 Estado de finalización</div><div className="cola-step"><div className={`step ${colaEscaneo.paso === 1 && colaEscaneo.lote ? 'active' : colaEscaneo.lote ? 'completed' : 'pending'}`}><div className="step-number">1</div><div className="step-content"><strong>Lote seleccionado</strong><span>{colaEscaneo.lote ? colaEscaneo.lote.codigo : 'Esperando lote...'}</span></div>{colaEscaneo.lote && <div className="step-check">✓</div>}</div><div className="step-arrow">→</div><div className={`step ${colaEscaneo.paso === 2 ? 'active' : colaEscaneo.lote ? 'ready' : 'pending'}`}><div className="step-number">2</div><div className="step-content"><strong>Código personal</strong><span>{colaEscaneo.paso === 2 ? 'Escanea tu código' : colaEscaneo.lote ? 'Listo para confirmar' : 'Esperando lote'}</span></div>{colaEscaneo.paso === 2 && <div className="step-check">⏳</div>}</div></div></div>
            <div className="info-adicional"><div className="info-card"><span className="info-icon">💡</span><span>Para finalizar un lote, escanea el código del lote, luego escanea tu código personal: <strong>{disenadorActual.codigo}</strong></span></div></div>
          </div>

          <div className="lotes-header"><h3><span className="title-icon">⚡</span>Mis Lotes Asignados{disenadorActual && <span className="disenador-badge">{disenadorActual.nombre}</span>}</h3><div className="header-actions"><button className="export-btn" onClick={exportarAExcel}>📥 Exportar</button><div className="vista-toggle"><button className={`vista-btn ${vista === 'grid' ? 'active' : ''}`} onClick={() => setVista('grid')}>📱</button><button className={`vista-btn ${vista === 'lista' ? 'active' : ''}`} onClick={() => setVista('lista')}>📋</button></div></div></div>

          <div className="lotes-container">
            {misLotes.length === 0 ? (<div className="empty-state-premium"><div className="empty-animation"><span>📭</span><span>✨</span></div><h3>No tienes lotes asignados</h3><p>Toma lotes del buzón general para comenzar</p></div>) : vista === 'grid' ? (
              <div className="lotes-grid-premium">{misLotes.map((lote, index) => (<div key={lote.id} className={`lote-card-premium asignado ${lote.prioridad === 'alta' ? 'alta-prioridad' : ''}`} style={{ animationDelay: `${index * 0.05}s` }}><div className="card-glow-bg"></div><div className="card-header"><div className="lote-codigo">{lote.codigo}</div><div className="estado-badge en-proceso">⚡ En proceso</div></div><div className="card-body"><h4 className="lote-producto">{lote.producto || 'Producto'}</h4><div className="lote-detalles"><div className="detalle"><span className="detalle-icon">👤</span><span>Cliente: {lote.cliente || 'No especificado'}</span></div><div className="detalle"><span className="detalle-icon">📅</span><span>Asignado: {lote.fechaAsignacion?.split('T')[0] || new Date().toLocaleDateString()}</span></div><div className="detalle"><span className="detalle-icon">📦</span><span>Cantidad: {lote.cantidad || 0} uds</span></div></div></div><div className="card-footer"><div className="info-finalizar"><span className="info-icon">📷</span><span>Escanea el lote + tu código</span></div></div></div>))}</div>
            ) : (<div className="lotes-tabla-wrapper"><table className="lotes-tabla-premium"><thead><tr><th>Código</th><th>Producto</th><th>Cliente</th><th>Cantidad</th><th>Fecha Asignación</th><th>Estado</th></tr></thead><tbody>{misLotes.map(lote => (<tr key={lote.id}><td>{lote.codigo}</td><td>{lote.producto || 'Producto'}</td><td>{lote.cliente || 'No especificado'}</td><td>{lote.cantidad || 0} uds</td><td>{lote.fechaAsignacion?.split('T')[0] || '-'}</td><td><span className="estado-badge proceso">⚡ En proceso</span></td></tr>))}</tbody></table></div>)}
          </div>
        </>
      )}

      {showModalFinalizar && loteSeleccionado && (<div className="modal-premium-overlay" onClick={() => setShowModalFinalizar(false)}><div className="modal-premium-content modal-finalizar" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setShowModalFinalizar(false)}>✕</button><div className="modal-icon">✅</div><h2>Finalizar lote</h2><p>¿Has completado el diseño de este lote?</p><div className="modal-lote-info"><div className="info-row"><span>Código:</span><strong>{loteSeleccionado.codigo}</strong></div></div><div className="modal-actions"><button className="btn-cancelar" onClick={() => setShowModalFinalizar(false)}>Cancelar</button><button className="btn-confirmar" onClick={async () => { if (loteSeleccionado) { await finalizarLoteAPI(loteSeleccionado); setShowModalFinalizar(false); setLoteSeleccionado(null); } }}>Finalizar</button></div></div></div>)}
    </div>
  );
};

export default MisLotesAsignados;