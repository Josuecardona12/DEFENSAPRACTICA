import React, { useState, useEffect, useRef, useCallback } from "react";
import "./MaquinasTiempoReal.css";
import { useProduccion } from "../../context/ProduccionContext";

// ============================================
// CONFIGURACIÓN
// ============================================
const WS_URL = 'ws://localhost:5002';
const API_URL = 'http://localhost:5001/api';

const MaquinasTiempoReal = () => {
  const { lotes: lotesGlobal, ultimoMovimiento: ultimoMovimientoGlobal, conectado: wsConectado } = useProduccion();

  const [loteEscaneado, setLoteEscaneado] = useState("");
  const [loteActivo, setLoteActivo] = useState(null);
  const [lotesEnProduccion, setLotesEnProduccion] = useState([]);
  const [lotesFinalizados, setLotesFinalizados] = useState([]);
  const [historialCompleto, setHistorialCompleto] = useState([]);
  const [escaneando, setEscaneando] = useState(false);
  const [turnoActual, setTurnoActual] = useState("");
  const [notificaciones, setNotificaciones] = useState([]);
  const [modalCrearLote, setModalCrearLote] = useState(false);
  const [modoOscuro, setModoOscuro] = useState(false);
  const [vistaCompacta, setVistaCompacta] = useState(false);
  const [maquinaSeleccionada, setMaquinaSeleccionada] = useState(null);
  const [conectado, setConectado] = useState(false);
  const [ultimoMovimiento, setUltimoMovimiento] = useState(null);
  
  const wsRef = useRef(null);
  const inputRef = useRef(null);
  const intervalRef = useRef(null);

  const [nuevoLoteForm, setNuevoLoteForm] = useState({
    codigo: "", cliente: "", producto: "", cantidadTotal: 0, prioridad: "Media", area: "Sublimado"
  });

  const [estadisticas, setEstadisticas] = useState({
    lotesActivos: 0, lotesCompletados: 0, piezasProcesadas: 0, piezasTotales: 0,
    eficienciaGlobal: 0, piezasPorHora: 0, tiempoReal: new Date().toLocaleTimeString()
  });

  // Máquinas
  const [maquinas, setMaquinas] = useState([
    { id: "sub-001", nombre: "SUBLIMADORA 1", icono: "🎨", estado: "disponible", temperatura: 92, eficiencia: 88, color: "#f97316", velocidad: 2100, operador: "María G.", produccionHoy: 2341, historial: [] },
    { id: "sub-002", nombre: "SUBLIMADORA 2", icono: "🎨", estado: "disponible", temperatura: 85, eficiencia: 95, color: "#3b82f6", velocidad: 1500, operador: "Juan P.", produccionHoy: 876, historial: [] },
    { id: "sub-003", nombre: "SUBLIMADORA 3", icono: "🖨️", estado: "disponible", temperatura: 85, eficiencia: 92, color: "#10b981", velocidad: 1800, operador: "Carlos R.", produccionHoy: 1245, historial: [] }
  ]);

  const [lotesDB, setLotesDB] = useState([]);

  // Cargar lotes desde API
  const cargarLotesDesdeAPI = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/lotes`);
      if (response.ok) {
        const data = await response.json();
        const lotesConvertidos = data.map(l => ({
          id: l.id, codigo: l.codigo, cliente: l.cliente || 'Pendiente', producto: l.producto || 'Producto',
          cantidadTotal: l.cantidad || 0, cantidad: l.cantidad || 0, cantidadProcesada: 0,
          prioridad: l.prioridad || 'MEDIA', estado: l.estado || 'pendiente',
          area: l.areaActual || l.area_actual || 'Sublimado', operador: l.responsable || 'Pendiente',
          fechaCreacion: l.fechaInicio ? new Date(l.fechaInicio).toLocaleDateString() : new Date().toLocaleDateString(),
          horaCreacion: new Date().toLocaleTimeString()
        }));
        setLotesDB(lotesConvertidos);
      }
    } catch (error) { console.error('Error cargando lotes:', error); }
  }, []);

  // WebSocket
  useEffect(() => {
    try {
      const ws = new WebSocket(WS_URL);
      wsRef.current = ws;
      ws.onopen = () => { setConectado(true); agregarNotificacion('✅ Conectado al servidor', 'success'); };
      ws.onclose = () => setConectado(false);
      ws.onerror = () => setConectado(false);
      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (['MOVIMIENTO_LOTE', 'NUEVO_LOTE', 'LOTE_FINALIZADO'].includes(data.type)) {
            cargarLotesDesdeAPI();
          }
        } catch (e) {}
      };
      return () => ws.close();
    } catch (e) { console.log('WebSocket no disponible'); }
  }, [cargarLotesDesdeAPI]);

  // Inicializar
  useEffect(() => { cargarLotesDesdeAPI(); }, [cargarLotesDesdeAPI]);

  // Turno
  useEffect(() => {
    const hora = new Date().getHours();
    if (hora >= 6 && hora < 14) setTurnoActual("🌅 MATUTINO");
    else if (hora >= 14 && hora < 22) setTurnoActual("☀️ VESPERTINO");
    else setTurnoActual("🌙 NOCTURNO");
  }, []);

  // Timer producción
  useEffect(() => {
    intervalRef.current = setInterval(() => {
      setLotesEnProduccion(prev => prev.map(lote => {
        if (lote.estado !== "en_proceso" || !lote.maquinaId) return lote;
        const incremento = (lote.velocidadProduccion || 5) * (0.9 + Math.random() * 0.2);
        const nuevaCantidad = Math.min((lote.cantidadProcesada || 0) + incremento, lote.cantidad || 0);
        const progreso = lote.cantidad > 0 ? (nuevaCantidad / lote.cantidad) * 100 : 0;
        const tiempo = Math.floor((Date.now() - new Date(lote.horaInicio).getTime()) / 1000);
        const h = Math.floor(tiempo / 3600), m = Math.floor((tiempo % 3600) / 60), s = tiempo % 60;
        return { ...lote, cantidadProcesada: nuevaCantidad, progreso: progreso.toFixed(1), tiempoActual: `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}` };
      }));
      setEstadisticas(prev => ({ ...prev, tiempoReal: new Date().toLocaleTimeString() }));
    }, 100);
    return () => clearInterval(intervalRef.current);
  }, []);

  useEffect(() => { if (inputRef.current) inputRef.current.focus(); }, []);
  useEffect(() => { if (ultimoMovimientoGlobal) setUltimoMovimiento(ultimoMovimientoGlobal); }, [ultimoMovimientoGlobal]);
  useEffect(() => { if (wsConectado !== undefined) setConectado(wsConectado); }, [wsConectado]);

  const agregarNotificacion = (mensaje, tipo) => {
    const id = Date.now();
    setNotificaciones(prev => [...prev, { id, mensaje, tipo }]);
    setTimeout(() => setNotificaciones(prev => prev.filter(n => n.id !== id)), 3000);
  };

  const procesarEscaneo = (codigo) => {
    if (!codigo?.trim()) { agregarNotificacion("⚠️ Ingrese un código válido", "warning"); return; }
    const codigoLimpio = codigo.trim().toUpperCase();
    const enProd = lotesEnProduccion.find(l => l.codigo === codigoLimpio);
    if (enProd) { finalizarLote(enProd.idProduccion); setLoteEscaneado(""); return; }
    const pendiente = lotesDB.find(l => l.codigo === codigoLimpio && l.estado === "pendiente");
    if (pendiente) { iniciarNuevoLote(pendiente); setLoteEscaneado(""); return; }
    const finalizado = lotesFinalizados.find(l => l.codigo === codigoLimpio);
    if (finalizado) { setLoteActivo(finalizado); setEscaneando(true); setLoteEscaneado(""); return; }
    agregarNotificacion(`❌ Lote ${codigoLimpio} no encontrado`, "error");
    setLoteEscaneado("");
  };

  const iniciarNuevoLote = (lote) => {
    const nuevo = { ...lote, idProduccion: `PROD-${Date.now()}`, horaInicio: new Date(), turno: turnoActual, maquinaId: null, maquinaAsignada: null, tiempoActual: "00:00:00", progreso: "0.0", cantidadProcesada: 0, escaneos: 1, estado: "en_proceso", velocidadProduccion: 5, color: `hsl(${Math.random()*360},70%,60%)` };
    setLotesEnProduccion(prev => [...prev, nuevo]);
    setLoteActivo(nuevo);
    setEscaneando(true);
    setLotesDB(prev => prev.map(l => l.codigo === lote.codigo ? { ...l, estado: "en_proceso" } : l));
    agregarNotificacion(`🚀 Lote ${lote.codigo} iniciado`, "success");
  };

  const finalizarLote = (loteId) => {
    const lote = lotesEnProduccion.find(l => l.idProduccion === loteId);
    if (!lote) return;
    const cantidadFinal = Math.round(lote.cantidadProcesada || 0);
    const eficiencia = lote.cantidadTotal > 0 ? ((cantidadFinal / lote.cantidadTotal) * 100).toFixed(1) : 0;
    if (lote.maquinaId) {
      setMaquinas(prev => prev.map(m => m.id === lote.maquinaId ? { ...m, estado: "disponible", loteActual: null, produccionHoy: m.produccionHoy + cantidadFinal, historial: [...m.historial, { lote: lote.codigo, cliente: lote.cliente, cantidad: cantidadFinal, total: lote.cantidadTotal, eficiencia, tiempo: lote.tiempoActual, fecha: new Date().toLocaleString() }] } : m));
    }
    setLotesFinalizados(prev => [{ ...lote, cantidadProcesada: cantidadFinal, horaFin: new Date().toLocaleTimeString(), tiempoTotal: lote.tiempoActual, eficienciaFinal: eficiencia, estado: "finalizado" }, ...prev]);
    setLotesEnProduccion(prev => prev.filter(l => l.idProduccion !== loteId));
    setLoteActivo({ ...lote, cantidadProcesada: cantidadFinal, eficienciaFinal: eficiencia, estado: "finalizado" });
    setEscaneando(true);
    agregarNotificacion(`🎉 Lote ${lote.codigo} finalizado - ${eficiencia}%`, "success");
  };

  const asignarMaquina = (loteId, maquinaId, event) => {
    if (event) event.stopPropagation();
    const maquina = maquinas.find(m => m.id === maquinaId);
    if (!maquina || maquina.estado !== "disponible") { agregarNotificacion("❌ Máquina no disponible", "error"); return; }
    setLotesEnProduccion(prev => prev.map(l => l.idProduccion === loteId ? { ...l, maquinaId, maquinaAsignada: maquina.nombre, velocidadProduccion: maquina.velocidad / 360, color: maquina.color } : l));
    setMaquinas(prev => prev.map(m => m.id === maquinaId ? { ...m, estado: "ocupada", loteActual: loteId } : m));
    agregarNotificacion(`⚡ Máquina ${maquina.nombre} asignada`, "success");
  };

  const verHistorialMaquina = (maquina) => { setMaquinaSeleccionada(maquina); };

  const generarLoteAleatorio = () => {
    const clientes = ["NIKE", "ADIDAS", "PUMA", "UNDER ARMOUR"];
    const productos = ["CAMISETA", "PANTALÓN", "SHORT", "GORRA"];
    const codigo = `NK-${Math.floor(Math.random() * 9000 + 1000)}`;
    const nuevo = { id: `LOTE-${Date.now()}`, codigo, cliente: clientes[Math.floor(Math.random()*4)], producto: productos[Math.floor(Math.random()*4)], cantidadTotal: Math.floor(Math.random()*2000)+500, cantidad: Math.floor(Math.random()*2000)+500, cantidadProcesada: 0, prioridad: ["ALTA","MEDIA","BAJA"][Math.floor(Math.random()*3)], estado: "pendiente", area: "Sublimado", operador: "Pendiente", fechaCreacion: new Date().toLocaleDateString(), horaCreacion: new Date().toLocaleTimeString() };
    setLotesDB(prev => [nuevo, ...prev]);
    agregarNotificacion(`✨ Lote ${codigo} generado`, "success");
  };

  const crearLotePersonalizado = () => {
    if (!nuevoLoteForm.codigo || nuevoLoteForm.cantidadTotal <= 0) { agregarNotificacion("❌ Complete todos los campos", "error"); return; }
    const nuevo = { id: `LOTE-${Date.now()}`, ...nuevoLoteForm, codigo: nuevoLoteForm.codigo.toUpperCase(), cantidad: nuevoLoteForm.cantidadTotal, cantidadProcesada: 0, estado: "pendiente", operador: "Pendiente", fechaCreacion: new Date().toLocaleDateString(), horaCreacion: new Date().toLocaleTimeString() };
    setLotesDB(prev => [nuevo, ...prev]);
    setModalCrearLote(false);
    setNuevoLoteForm({ codigo: "", cliente: "", producto: "", cantidadTotal: 0, prioridad: "Media", area: "Sublimado" });
    agregarNotificacion(`✅ Lote ${nuevo.codigo} creado`, "success");
  };

  const cerrarDetalle = () => { setEscaneando(false); setLoteActivo(null); setMaquinaSeleccionada(null); setTimeout(() => inputRef.current?.focus(), 100); };

  const handleKeyPress = (e) => { if (e.key === 'Enter') procesarEscaneo(loteEscaneado.trim()); };

  return (
    <div className={`sistema-produccion-container ${modoOscuro ? 'dark-mode' : ''} ${vistaCompacta ? 'vista-compacta' : ''}`}>
      <div className={`connection-status ${conectado ? 'connected' : 'disconnected'}`}><span className="status-dot"></span><span>{conectado ? '🟢 Servidor Conectado' : '🟡 Modo Demo Local'}</span></div>
      {ultimoMovimiento && <div className="movimiento-notificacion">🔄 {ultimoMovimiento.lote} → {ultimoMovimiento.area}</div>}
      <div className="control-panel">
        <button className={`control-btn ${modoOscuro ? 'active' : ''}`} onClick={() => setModoOscuro(!modoOscuro)}>{modoOscuro ? '☀️' : '🌙'}</button>
        <button className={`control-btn ${vistaCompacta ? 'active' : ''}`} onClick={() => setVistaCompacta(!vistaCompacta)}>{vistaCompacta ? '🔍' : '👁️'}</button>
      </div>
      <div className="notificaciones-premium">{notificaciones.map(n => (<div key={n.id} className={`notificacion-premium ${n.tipo}`}><span>{n.tipo==='success'?'✅':n.tipo==='error'?'❌':n.tipo==='warning'?'⚠️':'ℹ️'}</span><span>{n.mensaje}</span></div>))}</div>

      {/* MODAL CREAR LOTE */}
      {modalCrearLote && (
        <div className="modal-premium" onClick={() => setModalCrearLote(false)}>
          <div className="modal-contenido-premium" onClick={e => e.stopPropagation()}>
            <h2>✨ CREAR NUEVO LOTE</h2>
            <input type="text" placeholder="Código" value={nuevoLoteForm.codigo} onChange={(e) => setNuevoLoteForm({...nuevoLoteForm, codigo: e.target.value.toUpperCase()})} />
            <input type="text" placeholder="Cliente" value={nuevoLoteForm.cliente} onChange={(e) => setNuevoLoteForm({...nuevoLoteForm, cliente: e.target.value})} />
            <input type="text" placeholder="Producto" value={nuevoLoteForm.producto} onChange={(e) => setNuevoLoteForm({...nuevoLoteForm, producto: e.target.value})} />
            <input type="number" placeholder="Cantidad" value={nuevoLoteForm.cantidadTotal} onChange={(e) => setNuevoLoteForm({...nuevoLoteForm, cantidadTotal: parseInt(e.target.value) || 0})} />
            <select value={nuevoLoteForm.prioridad} onChange={(e) => setNuevoLoteForm({...nuevoLoteForm, prioridad: e.target.value})}><option value="ALTA">🔴 ALTA</option><option value="MEDIA">🟡 MEDIA</option><option value="BAJA">🟢 BAJA</option></select>
            <div className="modal-buttons"><button onClick={() => setModalCrearLote(false)}>CANCELAR</button><button onClick={crearLotePersonalizado}>CREAR</button></div>
          </div>
        </div>
      )}

      <div className="header-premium"><h1>⚡ CONTROL DE PRODUCCIÓN - DOBLE ESCANEO</h1><div className="header-info"><span>{turnoActual}</span><span>{estadisticas.tiempoReal}</span></div></div>

      <div className="scanner-premium">
        <h2>📷 ESCANEAR CÓDIGO DE LOTE</h2>
        <div className="scanner-input-group">
          <input ref={inputRef} type="text" value={loteEscaneado} onChange={(e) => setLoteEscaneado(e.target.value.toUpperCase())} onKeyPress={handleKeyPress} placeholder="EJ: NK-137" />
          <button onClick={() => procesarEscaneo(loteEscaneado)}>PROCESAR</button>
        </div>
        <div className="scanner-badges"><span className="badge primero">🔵 1er ESCANEO = INICIAR</span><span className="badge segundo">🟢 2do ESCANEO = FINALIZAR</span></div>
        <div className="scanner-actions"><button onClick={generarLoteAleatorio}>🎲 GENERAR ALEATORIO</button><button onClick={() => setModalCrearLote(true)}>➕ CREAR PERSONALIZADO</button></div>
      </div>

      <div className="stats-rapidas">
        <div className="stat-card"><span className="stat-valor">{lotesDB.length}</span><span>LOTES TOTALES</span></div>
        <div className="stat-card"><span className="stat-valor">{lotesEnProduccion.length}</span><span>EN PRODUCCIÓN</span></div>
        <div className="stat-card"><span className="stat-valor">{lotesFinalizados.length}</span><span>FINALIZADOS</span></div>
      </div>

      <h3>⚡ PRODUCCIÓN EN TIEMPO REAL</h3>
      <div className="lotes-grid">
        {lotesEnProduccion.map(lote => (
          <div key={lote.idProduccion} className="lote-card">
            <div className="lote-header"><span className="lote-codigo">{lote.codigo}</span><span className={`lote-prioridad ${lote.prioridad?.toLowerCase()}`}>{lote.prioridad}</span></div>
            <div className="lote-cliente">{lote.cliente}</div>
            <div className="progreso"><div className="progreso-header"><span>PROGRESO</span><span>{lote.progreso}%</span></div><div className="progreso-barra"><div className="progreso-fill" style={{ width: `${lote.progreso}%` }}></div></div></div>
            <div className="lote-footer"><span>{Math.round(lote.cantidadProcesada)}/{lote.cantidad}</span><span>{lote.tiempoActual}</span></div>
            {!lote.maquinaId ? (
              <select className="maquina-selector" onChange={(e) => asignarMaquina(lote.idProduccion, e.target.value, e)} onClick={(e) => e.stopPropagation()} defaultValue=""><option value="" disabled>⚡ ASIGNAR MÁQUINA</option>{maquinas.filter(m => m.estado === "disponible").map(m => (<option key={m.id} value={m.id}>{m.icono} {m.nombre}</option>))}</select>
            ) : (<div className="maquina-asignada">⚙️ {lote.maquinaAsignada}</div>)}
          </div>
        ))}
      </div>

      <h3>🖨️ MÁQUINAS</h3>
      <div className="maquinas-grid">
        {maquinas.map(maquina => (
          <div key={maquina.id} className={`maquina-card ${maquina.estado}`} onClick={() => verHistorialMaquina(maquina)} style={{ cursor: 'pointer' }}>
            <div className="maquina-header"><span>{maquina.icono} {maquina.nombre}</span><span>{maquina.estado === 'disponible' ? '✅' : '⚡'}</span></div>
            <div className="maquina-stats"><span>🌡️ {maquina.temperatura}°C</span><span>⚡ {maquina.velocidad} pz/h</span></div>
            {maquina.historial.length > 0 && <div className="maquina-historial">📋 {maquina.historial.length} lotes procesados</div>}
          </div>
        ))}
      </div>

      {lotesFinalizados.length > 0 && (
        <>
          <h3>✅ ÚLTIMOS LOTES FINALIZADOS</h3>
          <div className="finalizados-grid">
            {lotesFinalizados.slice(0, 4).map(lote => (
              <div key={lote.idProduccion} className="finalizado-card" onClick={() => { setLoteActivo(lote); setEscaneando(true); }}>
                <div className="finalizado-header"><span>{lote.codigo}</span><span className={`eficiencia ${parseFloat(lote.eficienciaFinal) > 90 ? 'alta' : 'media'}`}>{lote.eficienciaFinal}%</span></div>
                <div className="finalizado-body"><span>{lote.cantidadProcesada}/{lote.cantidad}</span><span>⏱️ {lote.tiempoTotal}</span></div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* MODAL DETALLE */}
      {(escaneando && loteActivo) || maquinaSeleccionada ? (
        <div className="modal-detalle-premium" onClick={cerrarDetalle}>
          <div className="detalle-contenido-premium" onClick={e => e.stopPropagation()}>
            {loteActivo && (
              <>
                <div className="detalle-header"><h2>{loteActivo.estado === 'finalizado' ? '✅ LOTE FINALIZADO' : '⚡ LOTE EN PRODUCCIÓN'}</h2><button className="detalle-close" onClick={cerrarDetalle}>✕</button></div>
                <div className="detalle-codigo"><span className="codigo-label">CÓDIGO</span><span className="codigo-valor">{loteActivo.codigo}</span></div>
                <div className="detalle-grid">
                  <div className="detalle-info"><p><strong>Cliente:</strong> {loteActivo.cliente}</p><p><strong>Producto:</strong> {loteActivo.producto}</p><p><strong>Prioridad:</strong> {loteActivo.prioridad}</p>{loteActivo.maquinaAsignada && <p><strong>Máquina:</strong> {loteActivo.maquinaAsignada}</p>}</div>
                  <div className="detalle-progreso"><div className="progreso-circular"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="45" fill="none" stroke="#e0e0e0" strokeWidth="8"/><circle cx="50" cy="50" r="45" fill="none" stroke="#4361ee" strokeWidth="8" strokeDasharray={`${parseFloat(loteActivo.progreso || 0) * 2.83}, 283`} transform="rotate(-90 50 50)"/></svg><span className="progreso-porcentaje">{loteActivo.progreso || 0}%</span></div><p>{Math.round(loteActivo.cantidadProcesada)}/{loteActivo.cantidad} piezas</p></div>
                  <div className="detalle-metricas"><p><strong>Tiempo:</strong> {loteActivo.tiempoActual || '00:00:00'}</p><p><strong>Eficiencia:</strong> {loteActivo.eficienciaFinal || loteActivo.eficiencia || 0}%</p></div>
                </div>
              </>
            )}
            {maquinaSeleccionada && !loteActivo && (
              <>
                <div className="detalle-header"><h2>📋 HISTORIAL DE {maquinaSeleccionada.nombre}</h2><button className="detalle-close" onClick={cerrarDetalle}>✕</button></div>
                <div className="historial-lista">
                  {maquinaSeleccionada.historial.length > 0 ? maquinaSeleccionada.historial.map((item, index) => (
                    <div key={index} className="historial-item"><span className="historial-lote">{item.lote}</span><span>{item.cliente}</span><span>{item.cantidad}/{item.total} pz</span><span className={`eficiencia-badge ${parseFloat(item.eficiencia) > 90 ? 'alta' : parseFloat(item.eficiencia) > 70 ? 'media' : 'baja'}`}>{item.eficiencia}%</span><span className="historial-tiempo">⏱️ {item.tiempo}</span></div>
                  )) : <p className="sin-historial">Esta máquina no tiene historial aún</p>}
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default MaquinasTiempoReal;