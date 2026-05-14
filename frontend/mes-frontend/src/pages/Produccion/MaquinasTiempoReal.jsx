import React, { useState, useEffect, useRef, useCallback } from "react";
import "./MaquinasTiempoReal.css";

// ============================================
// DATOS DEMO
// ============================================
const LOTES_DEMO_INICIALES = [
  { id: 'LOTE-001', codigo: 'NK-137', cliente: 'NIKE', producto: 'CAMISETA RUNNING', cantidadTotal: 1500, cantidad: 1500, cantidadProcesada: 0, prioridad: 'ALTA', estado: 'pendiente', area: 'Sublimado', operador: 'Pendiente', fechaCreacion: '2026-05-12', horaCreacion: '08:30:00' },
  { id: 'LOTE-002', codigo: 'NK-138', cliente: 'ADIDAS', producto: 'SHORT DEPORTIVO', cantidadTotal: 2000, cantidad: 2000, cantidadProcesada: 0, prioridad: 'MEDIA', estado: 'pendiente', area: 'Sublimado', operador: 'Pendiente', fechaCreacion: '2026-05-12', horaCreacion: '09:15:00' },
  { id: 'LOTE-003', codigo: 'NK-139', cliente: 'PUMA', producto: 'GORRA TRUCKER', cantidadTotal: 800, cantidad: 800, cantidadProcesada: 0, prioridad: 'ALTA', estado: 'pendiente', area: 'Sublimado', operador: 'Pendiente', fechaCreacion: '2026-05-12', horaCreacion: '10:00:00' },
  { id: 'LOTE-004', codigo: 'NK-140', cliente: 'UNDER ARMOUR', producto: 'PANTALÓN COMPRESIÓN', cantidadTotal: 1200, cantidad: 1200, cantidadProcesada: 0, prioridad: 'BAJA', estado: 'pendiente', area: 'Sublimado', operador: 'Pendiente', fechaCreacion: '2026-05-12', horaCreacion: '10:45:00' },
  { id: 'LOTE-005', codigo: 'NK-141', cliente: 'NIKE', producto: 'SUDADERA HOODIE', cantidadTotal: 600, cantidad: 600, cantidadProcesada: 0, prioridad: 'MEDIA', estado: 'pendiente', area: 'Sublimado', operador: 'Pendiente', fechaCreacion: '2026-05-12', horaCreacion: '11:30:00' },
  { id: 'LOTE-006', codigo: 'NK-142', cliente: 'ADIDAS', producto: 'CAMISETA COMPRESIÓN', cantidadTotal: 1800, cantidad: 1800, cantidadProcesada: 0, prioridad: 'ALTA', estado: 'pendiente', area: 'Sublimado', operador: 'Pendiente', fechaCreacion: '2026-05-12', horaCreacion: '12:00:00' },
];

const MAQUINAS_DEMO = [
  { id: "sub-001", nombre: "SUBLIMADORA 1", icono: "🎨", estado: "disponible", temperatura: 92, eficiencia: 88, color: "#f97316", velocidad: 2100, operador: "María G.", produccionHoy: 2341, historial: [] },
  { id: "sub-002", nombre: "SUBLIMADORA 2", icono: "🎨", estado: "disponible", temperatura: 85, eficiencia: 95, color: "#3b82f6", velocidad: 1500, operador: "Juan P.", produccionHoy: 876, historial: [] },
  { id: "sub-003", nombre: "SUBLIMADORA 3", icono: "🖨️", estado: "disponible", temperatura: 85, eficiencia: 92, color: "#10b981", velocidad: 1800, operador: "Carlos R.", produccionHoy: 1245, historial: [] },
  { id: "sub-004", nombre: "SUBLIMADORA 4", icono: "🔥", estado: "disponible", temperatura: 88, eficiencia: 90, color: "#8b5cf6", velocidad: 1950, operador: "Ana L.", produccionHoy: 1560, historial: [] },
  { id: "sub-005", nombre: "SUBLIMADORA 5", icono: "⚡", estado: "disponible", temperatura: 90, eficiencia: 87, color: "#ec4899", velocidad: 2200, operador: "Pedro S.", produccionHoy: 3100, historial: [] },
  { id: "sub-006", nombre: "SUBLIMADORA 6", icono: "🖨️", estado: "disponible", temperatura: 83, eficiencia: 93, color: "#06b6d4", velocidad: 1700, operador: "Luis M.", produccionHoy: 980, historial: [] },
];

const MaquinasTiempoReal = () => {
  // Estados
  const [loteEscaneado, setLoteEscaneado] = useState("");
  const [loteActivo, setLoteActivo] = useState(null);
  const [lotesEnProduccion, setLotesEnProduccion] = useState([]);
  const [lotesFinalizados, setLotesFinalizados] = useState([]);
  const [escaneando, setEscaneando] = useState(false);
  const [turnoActual, setTurnoActual] = useState("");
  const [notificaciones, setNotificaciones] = useState([]);
  const [modalCrearLote, setModalCrearLote] = useState(false);
  const [modoOscuro, setModoOscuro] = useState(false);
  const [vistaCompacta, setVistaCompacta] = useState(false);
  const [maquinaSeleccionada, setMaquinaSeleccionada] = useState(null);
  const [ultimoMovimiento, setUltimoMovimiento] = useState(null);
  const [lotesDB, setLotesDB] = useState(LOTES_DEMO_INICIALES);
  const [maquinas, setMaquinas] = useState(MAQUINAS_DEMO);
  const [tiempoReal, setTiempoReal] = useState(new Date());

  const [nuevoLoteForm, setNuevoLoteForm] = useState({
    codigo: "", cliente: "", producto: "", cantidadTotal: 0, prioridad: "MEDIA", area: "Sublimado"
  });

  const [estadisticas, setEstadisticas] = useState({
    lotesActivos: 0, lotesCompletados: 0, piezasProcesadas: 0,
    eficienciaGlobal: 0, tiempoReal: new Date().toLocaleTimeString()
  });

  const inputRef = useRef(null);
  const intervalRef = useRef(null);

  // ================ UTILITARIAS ================
  const agregarNotificacion = useCallback((mensaje, tipo = 'info') => {
    const id = Date.now();
    setNotificaciones(prev => [...prev.slice(-5), { id, mensaje, tipo }]);
    setTimeout(() => setNotificaciones(prev => prev.filter(n => n.id !== id)), 3500);
  }, []);

  // ================ TURNO ================
  useEffect(() => {
    const hora = new Date().getHours();
    if (hora >= 6 && hora < 14) setTurnoActual("🌅 MATUTINO");
    else if (hora >= 14 && hora < 22) setTurnoActual("☀️ VESPERTINO");
    else setTurnoActual("🌙 NOCTURNO");
  }, []);

  // ================ RELOJ ================
  useEffect(() => {
    const reloj = setInterval(() => {
      setTiempoReal(new Date());
      setEstadisticas(prev => ({ ...prev, tiempoReal: new Date().toLocaleTimeString() }));
    }, 1000);
    return () => clearInterval(reloj);
  }, []);

  // ================ CRONÓMETROS PRODUCCIÓN ================
  useEffect(() => {
    intervalRef.current = setInterval(() => {
      setLotesEnProduccion(prev => prev.map(lote => {
        if (lote.estado !== "en_proceso" || !lote.maquinaId) return lote;
        const incremento = (lote.velocidadProduccion || 5) * (0.9 + Math.random() * 0.2);
        const nuevaCantidad = Math.min((lote.cantidadProcesada || 0) + incremento, lote.cantidad || 0);
        const progreso = lote.cantidad > 0 ? (nuevaCantidad / lote.cantidad) * 100 : 0;
        const tiempo = Math.floor((Date.now() - new Date(lote.horaInicio).getTime()) / 1000);
        const h = Math.floor(tiempo / 3600), m = Math.floor((tiempo % 3600) / 60), s = tiempo % 60;
        return {
          ...lote,
          cantidadProcesada: nuevaCantidad,
          progreso: progreso.toFixed(1),
          tiempoActual: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
        };
      }));
    }, 100);
    return () => clearInterval(intervalRef.current);
  }, []);

  // ================ SIMULAR MOVIMIENTOS ================
  useEffect(() => {
    const intervalo = setInterval(() => {
      const areas = ['Sublimado', 'Calidad', 'Almacén'];
      const area = areas[Math.floor(Math.random() * areas.length)];
      const lote = lotesDB[Math.floor(Math.random() * lotesDB.length)];
      if (lote) {
        setUltimoMovimiento({ lote: lote.codigo, area });
        setTimeout(() => setUltimoMovimiento(null), 3000);
      }
    }, 15000);
    return () => clearInterval(intervalo);
  }, [lotesDB]);

  // ================ FOCUS ================
  useEffect(() => { setTimeout(() => inputRef.current?.focus(), 300); }, []);

  // ================ PROCESAR ESCANEO (DOBLE ESCANEO) ================
  const procesarEscaneo = useCallback((codigo) => {
    if (!codigo?.trim()) { agregarNotificacion("⚠️ Ingrese un código válido", "warning"); return; }
    const codigoLimpio = codigo.trim().toUpperCase();

    // 2do escaneo: ¿Está en producción? → Finalizar
    const enProd = lotesEnProduccion.find(l => l.codigo === codigoLimpio);
    if (enProd) {
      finalizarLote(enProd.idProduccion);
      setLoteEscaneado("");
      return;
    }

    // 1er escaneo: ¿Está pendiente? → Iniciar
    const pendiente = lotesDB.find(l => l.codigo === codigoLimpio && l.estado === "pendiente");
    if (pendiente) {
      iniciarNuevoLote(pendiente);
      setLoteEscaneado("");
      return;
    }

    // ¿Ya fue finalizado? → Mostrar detalle
    const finalizado = lotesFinalizados.find(l => l.codigo === codigoLimpio);
    if (finalizado) {
      setLoteActivo(finalizado);
      setEscaneando(true);
      setLoteEscaneado("");
      return;
    }

    agregarNotificacion(`❌ Lote ${codigoLimpio} no encontrado`, "error");
    setLoteEscaneado("");
  }, [lotesEnProduccion, lotesDB, lotesFinalizados, agregarNotificacion]);

  // ================ INICIAR LOTE ================
  const iniciarNuevoLote = useCallback((lote) => {
    const nuevo = {
      ...lote,
      idProduccion: `PROD-${Date.now()}`,
      horaInicio: new Date().toISOString(),
      turno: turnoActual,
      maquinaId: null,
      maquinaAsignada: null,
      tiempoActual: "00:00:00",
      progreso: "0.0",
      cantidadProcesada: 0,
      escaneos: 1,
      estado: "en_proceso",
      velocidadProduccion: 5,
      color: `hsl(${Math.random() * 360}, 70%, 60%)`
    };
    setLotesEnProduccion(prev => [...prev, nuevo]);
    setLoteActivo(nuevo);
    setEscaneando(true);
    setLotesDB(prev => prev.map(l => l.codigo === lote.codigo ? { ...l, estado: "en_proceso" } : l));
    agregarNotificacion(`🚀 Lote ${lote.codigo} iniciado - Asigne una máquina`, "success");
    setUltimoMovimiento({ lote: lote.codigo, area: 'Sublimado - Iniciado' });
    setTimeout(() => setUltimoMovimiento(null), 3000);
  }, [turnoActual, agregarNotificacion]);

  // ================ FINALIZAR LOTE ================
  const finalizarLote = useCallback((loteId) => {
    const lote = lotesEnProduccion.find(l => l.idProduccion === loteId);
    if (!lote) return;
    
    const cantidadFinal = Math.round(lote.cantidadProcesada || 0);
    const eficiencia = lote.cantidadTotal > 0 ? (cantidadFinal / lote.cantidadTotal * 100).toFixed(1) : 0;

    // Liberar máquina
    if (lote.maquinaId) {
      setMaquinas(prev => prev.map(m => m.id === lote.maquinaId ? {
        ...m,
        estado: "disponible",
        loteActual: null,
        produccionHoy: m.produccionHoy + cantidadFinal,
        historial: [...m.historial, {
          lote: lote.codigo, cliente: lote.cliente, cantidad: cantidadFinal,
          total: lote.cantidadTotal, eficiencia, tiempo: lote.tiempoActual,
          fecha: new Date().toLocaleString()
        }]
      } : m));
    }

    const loteFinalizado = {
      ...lote,
      cantidadProcesada: cantidadFinal,
      horaFin: new Date().toLocaleTimeString(),
      tiempoTotal: lote.tiempoActual,
      eficienciaFinal: eficiencia,
      estado: "finalizado"
    };

    setLotesFinalizados(prev => [loteFinalizado, ...prev]);
    setLotesEnProduccion(prev => prev.filter(l => l.idProduccion !== loteId));
    setLoteActivo(loteFinalizado);
    setEscaneando(true);
    
    agregarNotificacion(`🎉 Lote ${lote.codigo} finalizado - ${eficiencia}% - ${cantidadFinal.toLocaleString()} pz`, "success");
    setUltimoMovimiento({ lote: lote.codigo, area: 'Calidad (Finalizado)' });
    setTimeout(() => setUltimoMovimiento(null), 3000);
  }, [lotesEnProduccion, agregarNotificacion]);

  // ================ ASIGNAR MÁQUINA ================
  const asignarMaquina = useCallback((loteId, maquinaId, event) => {
    if (event) event.stopPropagation();
    const maquina = maquinas.find(m => m.id === maquinaId);
    if (!maquina || maquina.estado !== "disponible") {
      agregarNotificacion("❌ Máquina no disponible", "error");
      return;
    }

    setLotesEnProduccion(prev => prev.map(l => {
      if (l.idProduccion === loteId) {
        return {
          ...l,
          maquinaId,
          maquinaAsignada: maquina.nombre,
          velocidadProduccion: maquina.velocidad / 360,
          color: maquina.color
        };
      }
      return l;
    }));

    setMaquinas(prev => prev.map(m => m.id === maquinaId ? {
      ...m,
      estado: "ocupada",
      loteActual: loteId
    } : m));

    agregarNotificacion(`⚡ Máquina ${maquina.nombre} asignada`, "success");
  }, [maquinas, agregarNotificacion]);

  // ================ GENERAR LOTE ALEATORIO ================
  const generarLoteAleatorio = useCallback(() => {
    const clientes = ["NIKE", "ADIDAS", "PUMA", "UNDER ARMOUR", "REEBOK", "NEW BALANCE"];
    const productos = ["CAMISETA", "PANTALÓN", "SHORT", "GORRA", "SUDADERA", "CHAQUETA"];
    const codigo = `NK-${Math.floor(Math.random() * 9000 + 1000)}`;
    const nuevo = {
      id: `LOTE-${Date.now()}`,
      codigo,
      cliente: clientes[Math.floor(Math.random() * 6)],
      producto: productos[Math.floor(Math.random() * 6)],
      cantidadTotal: Math.floor(Math.random() * 2000) + 500,
      cantidad: Math.floor(Math.random() * 2000) + 500,
      cantidadProcesada: 0,
      prioridad: ["ALTA", "MEDIA", "BAJA"][Math.floor(Math.random() * 3)],
      estado: "pendiente",
      area: "Sublimado",
      operador: "Pendiente",
      fechaCreacion: new Date().toLocaleDateString(),
      horaCreacion: new Date().toLocaleTimeString()
    };
    setLotesDB(prev => [nuevo, ...prev]);
    agregarNotificacion(`✨ Lote ${codigo} generado`, "success");
  }, [agregarNotificacion]);

  // ================ CREAR LOTE PERSONALIZADO ================
  const crearLotePersonalizado = useCallback(() => {
    if (!nuevoLoteForm.codigo || nuevoLoteForm.cantidadTotal <= 0) {
      agregarNotificacion("❌ Complete código y cantidad", "error");
      return;
    }
    const nuevo = {
      id: `LOTE-${Date.now()}`,
      ...nuevoLoteForm,
      codigo: nuevoLoteForm.codigo.toUpperCase(),
      cantidad: nuevoLoteForm.cantidadTotal,
      cantidadProcesada: 0,
      estado: "pendiente",
      operador: "Pendiente",
      fechaCreacion: new Date().toLocaleDateString(),
      horaCreacion: new Date().toLocaleTimeString()
    };
    setLotesDB(prev => [nuevo, ...prev]);
    setModalCrearLote(false);
    setNuevoLoteForm({ codigo: "", cliente: "", producto: "", cantidadTotal: 0, prioridad: "MEDIA", area: "Sublimado" });
    agregarNotificacion(`✅ Lote ${nuevo.codigo} creado`, "success");
  }, [nuevoLoteForm, agregarNotificacion]);

  // ================ VER HISTORIAL MÁQUINA ================
  const verHistorialMaquina = useCallback((maquina) => {
    setMaquinaSeleccionada(maquina);
  }, []);

  // ================ CERRAR DETALLE ================
  const cerrarDetalle = useCallback(() => {
    setEscaneando(false);
    setLoteActivo(null);
    setMaquinaSeleccionada(null);
    setTimeout(() => inputRef.current?.focus(), 100);
  }, []);

  // ================ HANDLER TECLA ================
  const handleKeyPress = useCallback((e) => {
    if (e.key === 'Enter') {
      const codigo = loteEscaneado.trim();
      if (codigo) procesarEscaneo(codigo);
    }
  }, [loteEscaneado, procesarEscaneo]);

  // ================ RENDER ================
  return (
    <div style={{
      minHeight: '100vh',
      background: modoOscuro ? '#0f172a' : '#f8fafc',
      color: modoOscuro ? '#e2e8f0' : '#1e293b',
      fontFamily: "'Inter', system-ui, sans-serif",
      padding: '20px',
      transition: 'all 0.3s'
    }}>
      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }
        
        .banner-demo { background: linear-gradient(135deg, #667eea, #764ba2); color: white; padding: 10px 20px; border-radius: 12px; margin-bottom: 16px; text-align: center; font-weight: 600; font-size: 14px; }
        
        .header-bar { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; margin-bottom: 20px; background: ${modoOscuro ? '#1e293b' : 'white'}; border-radius: 16px; padding: 16px 20px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; }
        
        .scanner-section { background: ${modoOscuro ? '#1e293b' : 'white'}; border-radius: 16px; padding: 20px; margin-bottom: 20px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; }
        .scanner-input-group { display: flex; gap: 10px; margin: 12px 0; }
        .scanner-input { flex: 1; padding: 14px 20px; border-radius: 12px; border: 2px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; background: ${modoOscuro ? '#0f172a' : '#f8fafc'}; color: inherit; font-size: 16px; outline: none; }
        .scanner-input:focus { border-color: #3b82f6; box-shadow: 0 0 0 3px rgba(59,130,246,0.15); }
        .btn-primary { padding: 14px 28px; background: linear-gradient(135deg, #3b82f6, #8b5cf6); color: white; border: none; border-radius: 12px; cursor: pointer; font-weight: 700; font-size: 14px; transition: all 0.2s; }
        .btn-primary:hover { transform: translateY(-1px); box-shadow: 0 8px 25px rgba(59,130,246,0.3); }
        .btn-secondary { padding: 10px 18px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; border-radius: 10px; cursor: pointer; background: ${modoOscuro ? '#1e293b' : 'white'}; color: inherit; font-weight: 600; font-size: 13px; transition: all 0.2s; }
        .btn-secondary:hover { background: ${modoOscuro ? '#334155' : '#f1f5f9'}; }
        
        .scanner-badges { display: flex; gap: 12px; margin: 10px 0; flex-wrap: wrap; }
        .badge { padding: 8px 16px; border-radius: 20px; font-size: 12px; font-weight: 600; }
        .badge.primero { background: #dbeafe; color: #1e40af; }
        .badge.segundo { background: #d1fae5; color: #065f46; }
        
        .stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; margin: 16px 0; }
        .stat-card { background: ${modoOscuro ? '#1e293b' : 'white'}; border-radius: 12px; padding: 14px; text-align: center; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; }
        .stat-valor { font-size: 28px; font-weight: 800; display: block; }
        .stat-label { font-size: 11px; color: #94a3b8; }
        
        .section-title { font-size: 18px; font-weight: 700; margin: 20px 0 12px; display: flex; align-items: center; gap: 8px; }
        
        .lotes-grid, .maquinas-grid, .finalizados-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 14px; margin-bottom: 20px; }
        .lote-card, .maquina-card, .finalizado-card { background: ${modoOscuro ? '#1e293b' : 'white'}; border-radius: 14px; padding: 16px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; transition: all 0.3s; }
        .lote-card:hover, .maquina-card:hover { transform: translateY(-2px); box-shadow: 0 8px 30px rgba(0,0,0,0.1); }
        
        .lote-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; }
        .lote-codigo { font-weight: 800; font-size: 15px; }
        .prioridad-badge { padding: 3px 10px; border-radius: 10px; font-size: 10px; font-weight: 700; color: white; }
        .prioridad-badge.alta { background: #ef4444; }
        .prioridad-badge.media { background: #f59e0b; }
        .prioridad-badge.baja { background: #10b981; }
        
        .progreso { margin: 10px 0; }
        .progreso-header { display: flex; justify-content: space-between; font-size: 11px; color: #94a3b8; margin-bottom: 4px; }
        .progreso-barra { height: 6px; background: ${modoOscuro ? '#334155' : '#e2e8f0'}; border-radius: 6px; overflow: hidden; }
        .progreso-fill { height: 100%; background: linear-gradient(90deg, #3b82f6, #8b5cf6); border-radius: 6px; transition: width 0.5s; }
        
        .maquina-selector { width: 100%; padding: 8px 12px; border-radius: 8px; border: 1px solid ${modoOscuro ? '#334155' : '#e2e8f0'}; background: ${modoOscuro ? '#0f172a' : '#f8fafc'}; color: inherit; font-size: 12px; margin-top: 8px; cursor: pointer; font-weight: 600; }
        .maquina-asignada { text-align: center; padding: 8px; margin-top: 8px; background: #dbeafe; color: #1e40af; border-radius: 8px; font-weight: 600; font-size: 12px; }
        
        .maquina-card { cursor: pointer; text-align: center; }
        .maquina-card.disponible { border-left: 4px solid #10b981; }
        .maquina-card.ocupada { border-left: 4px solid #f59e0b; }
        .maquina-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; font-weight: 700; }
        .maquina-stats { display: flex; justify-content: center; gap: 16px; font-size: 13px; color: #64748b; }
        
        .notificaciones { position: fixed; top: 80px; right: 20px; z-index: 1500; display: flex; flex-direction: column; gap: 8px; }
        .notif { padding: 12px 20px; border-radius: 30px; font-weight: 600; font-size: 13px; box-shadow: 0 8px 30px rgba(0,0,0,0.15); animation: slideIn 0.3s ease; display: flex; align-items: center; gap: 8px; color: white; }
        .notif.success { background: #10b981; }
        .notif.error { background: #ef4444; }
        .notif.warning { background: #f59e0b; color: #1e293b; }
        .notif.info { background: #3b82f6; }
        @keyframes slideIn { from { transform: translateX(100px); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
        
        .movimiento-flotante { position: fixed; bottom: 20px; right: 20px; background: linear-gradient(135deg, #3b82f6, #8b5cf6); color: white; padding: 12px 20px; border-radius: 30px; z-index: 1000; animation: slideUp 0.3s ease; font-weight: 500; }
        @keyframes slideUp { from { transform: translateY(100px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
        
        .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 2000; backdrop-filter: blur(4px); }
        .modal-box { background: white; border-radius: 20px; padding: 28px; max-width: 600px; width: 90%; max-height: 80vh; overflow-y: auto; position: relative; }
        .modal-close-btn { position: absolute; top: 12px; right: 12px; width: 32px; height: 32px; border-radius: 50%; border: none; cursor: pointer; background: #e2e8f0; font-size: 16px; }
        .modal-box h2 { font-size: 20px; margin-bottom: 16px; }
        .modal-box input, .modal-box select { width: 100%; padding: 12px; border-radius: 10px; border: 1px solid #e2e8f0; margin-bottom: 10px; font-size: 14px; }
        .modal-actions { display: flex; gap: 10px; justify-content: flex-end; margin-top: 16px; }
        
        .detalle-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin: 12px 0; }
        .historial-lista { max-height: 300px; overflow-y: auto; }
        .historial-item { display: flex; justify-content: space-between; align-items: center; padding: 10px; border-bottom: 1px solid #f1f5f9; font-size: 13px; }
        .eficiencia-badge { padding: 3px 8px; border-radius: 8px; font-size: 11px; font-weight: 600; }
        .eficiencia-badge.alta { background: #d1fae5; color: #065f46; }
        .eficiencia-badge.media { background: #fef3c7; color: #92400e; }
        .eficiencia-badge.baja { background: #fee2e2; color: #991b1b; }
        
        @media (max-width: 768px) {
          .lotes-grid, .maquinas-grid, .finalizados-grid { grid-template-columns: 1fr; }
          .detalle-grid { grid-template-columns: 1fr; }
        }
      `}</style>

      {/* BANNER DEMO */}
      <div className="banner-demo">
        🎯 MODO DEMO · Doble Escaneo · {lotesDB.length} lotes · {maquinas.length} máquinas · {lotesEnProduccion.length} en producción
      </div>

      {/* NOTIFICACIONES */}
      <div className="notificaciones">
        {notificaciones.map(n => (
          <div key={n.id} className={`notif ${n.tipo}`}>
            <span>{n.tipo === 'success' ? '✅' : n.tipo === 'error' ? '❌' : n.tipo === 'warning' ? '⚠️' : 'ℹ️'}</span>
            <span>{n.mensaje}</span>
          </div>
        ))}
      </div>

      {/* MOVIMIENTO */}
      {ultimoMovimiento && (
        <div className="movimiento-flotante">🔄 {ultimoMovimiento.lote} → {ultimoMovimiento.area}</div>
      )}

      {/* HEADER */}
      <div className="header-bar">
        <div>
          <h1 style={{ fontSize: '22px', fontWeight: 800 }}>⚡ CONTROL DE PRODUCCIÓN</h1>
          <p style={{ fontSize: '13px', color: '#94a3b8' }}>Sistema de Doble Escaneo · {turnoActual}</p>
        </div>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <span style={{ fontSize: '18px', fontWeight: 700, fontFamily: 'monospace' }}>{tiempoReal.toLocaleTimeString()}</span>
          <button className="btn-secondary" onClick={() => setModoOscuro(!modoOscuro)}>{modoOscuro ? '☀️' : '🌙'}</button>
        </div>
      </div>

      {/* ESTADÍSTICAS */}
      <div className="stats-grid">
        {[
          { value: lotesDB.length, label: 'Lotes Totales', icon: '📦' },
          { value: lotesEnProduccion.length, label: 'En Producción', icon: '⚡' },
          { value: lotesFinalizados.length, label: 'Finalizados', icon: '✅' },
          { value: lotesDB.filter(l => l.estado === 'pendiente').length, label: 'Pendientes', icon: '📋' },
        ].map(s => (
          <div key={s.label} className="stat-card">
            <span style={{ fontSize: '22px' }}>{s.icon}</span>
            <span className="stat-valor">{s.value}</span>
            <span className="stat-label">{s.label}</span>
          </div>
        ))}
      </div>

      {/* ESCÁNER */}
      <div className="scanner-section">
        <h2 style={{ fontSize: '16px', marginBottom: '4px' }}>📷 ESCANEAR CÓDIGO DE LOTE</h2>
        <div className="scanner-input-group">
          <input
            ref={inputRef}
            type="text"
            className="scanner-input"
            value={loteEscaneado}
            onChange={(e) => setLoteEscaneado(e.target.value.toUpperCase())}
            onKeyDown={(e) => e.key === 'Enter' && procesarEscaneo(loteEscaneado.trim())}
            placeholder="EJ: NK-137 - ESCANEE AQUÍ"
            autoFocus
          />
          <button className="btn-primary" onClick={() => procesarEscaneo(loteEscaneado.trim())}>
            ⚡ PROCESAR
          </button>
        </div>
        <div className="scanner-badges">
          <span className="badge primero">🔵 1er ESCANEO = INICIAR LOTE</span>
          <span className="badge segundo">🟢 2do ESCANEO = FINALIZAR LOTE</span>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button className="btn-secondary" onClick={generarLoteAleatorio}>🎲 Generar Lote Aleatorio</button>
          <button className="btn-secondary" onClick={() => setModalCrearLote(true)}>➕ Crear Lote Personalizado</button>
        </div>
      </div>

      {/* PRODUCCIÓN EN TIEMPO REAL */}
      <div className="section-title">⚡ Producción en Tiempo Real ({lotesEnProduccion.length})</div>
      <div className="lotes-grid">
        {lotesEnProduccion.length === 0 ? (
          <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
            <span style={{ fontSize: '48px', display: 'block', marginBottom: '8px' }}>📭</span>
            <p>No hay lotes en producción</p>
          </div>
        ) : lotesEnProduccion.map(lote => (
          <div key={lote.idProduccion} className="lote-card" style={{ borderTop: `3px solid ${lote.color || '#3b82f6'}` }}>
            <div className="lote-header">
              <span className="lote-codigo">{lote.codigo}</span>
              <span className={`prioridad-badge ${lote.prioridad?.toLowerCase()}`}>{lote.prioridad}</span>
            </div>
            <div style={{ fontSize: '13px', color: '#64748b', marginBottom: '8px' }}>{lote.cliente} · {lote.producto}</div>
            <div className="progreso">
              <div className="progreso-header"><span>PROGRESO</span><span>{lote.progreso}%</span></div>
              <div className="progreso-barra"><div className="progreso-fill" style={{ width: `${lote.progreso}%`, background: `linear-gradient(90deg, ${lote.color || '#3b82f6'}, ${lote.color || '#8b5cf6'})` }}></div></div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginTop: '8px' }}>
              <span>📦 {Math.round(lote.cantidadProcesada).toLocaleString()} / {lote.cantidad.toLocaleString()} pz</span>
              <span>⏱️ {lote.tiempoActual}</span>
            </div>
            
            {!lote.maquinaId ? (
              <select
                className="maquina-selector"
                onChange={(e) => asignarMaquina(lote.idProduccion, e.target.value, e)}
                onClick={(e) => e.stopPropagation()}
                defaultValue=""
              >
                <option value="" disabled>⚡ ASIGNAR MÁQUINA</option>
                {maquinas.filter(m => m.estado === "disponible").map(m => (
                  <option key={m.id} value={m.id}>{m.icono} {m.nombre} ({m.velocidad} pz/h)</option>
                ))}
              </select>
            ) : (
              <div className="maquina-asignada" style={{ background: `${lote.color || '#3b82f6'}15`, color: lote.color || '#3b82f6' }}>
                ⚙️ {lote.maquinaAsignada}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* MÁQUINAS */}
      <div className="section-title">🖨️ Máquinas ({maquinas.length})</div>
      <div className="maquinas-grid">
        {maquinas.map(m => (
          <div key={m.id} className={`maquina-card ${m.estado}`} onClick={() => verHistorialMaquina(m)}>
            <div className="maquina-header">
              <span>{m.icono} {m.nombre}</span>
              <span style={{ color: m.estado === 'disponible' ? '#10b981' : '#f59e0b', fontWeight: 700 }}>
                {m.estado === 'disponible' ? '✅ Disponible' : '⚡ Ocupada'}
              </span>
            </div>
            <div className="maquina-stats">
              <span>🌡️ {m.temperatura}°C</span>
              <span>⚡ {m.velocidad.toLocaleString()} pz/h</span>
            </div>
            <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '6px' }}>
              📋 {m.historial.length} lotes · 📦 {m.produccionHoy.toLocaleString()} pz hoy
            </div>
          </div>
        ))}
      </div>

      {/* LOTES FINALIZADOS */}
      {lotesFinalizados.length > 0 && (
        <>
          <div className="section-title">✅ Últimos Lotes Finalizados ({lotesFinalizados.length})</div>
          <div className="finalizados-grid">
            {lotesFinalizados.slice(0, 6).map(lote => (
              <div key={lote.idProduccion} className="finalizado-card" onClick={() => { setLoteActivo(lote); setEscaneando(true); }} style={{ cursor: 'pointer' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <span style={{ fontWeight: 800 }}>{lote.codigo}</span>
                  <span className={`eficiencia-badge ${parseFloat(lote.eficienciaFinal) > 90 ? 'alta' : parseFloat(lote.eficienciaFinal) > 70 ? 'media' : 'baja'}`}>
                    {lote.eficienciaFinal}%
                  </span>
                </div>
                <div style={{ fontSize: '12px', color: '#64748b', display: 'flex', justifyContent: 'space-between' }}>
                  <span>{Math.round(lote.cantidadProcesada).toLocaleString()} / {lote.cantidad.toLocaleString()} pz</span>
                  <span>⏱️ {lote.tiempoTotal}</span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* MODAL CREAR LOTE */}
      {modalCrearLote && (
        <div className="modal-overlay" onClick={() => setModalCrearLote(false)}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <button className="modal-close-btn" onClick={() => setModalCrearLote(false)}>✕</button>
            <h2>✨ Crear Nuevo Lote</h2>
            <input type="text" placeholder="Código (ej: NK-200)" value={nuevoLoteForm.codigo}
              onChange={(e) => setNuevoLoteForm({...nuevoLoteForm, codigo: e.target.value.toUpperCase()})} />
            <input type="text" placeholder="Cliente" value={nuevoLoteForm.cliente}
              onChange={(e) => setNuevoLoteForm({...nuevoLoteForm, cliente: e.target.value})} />
            <input type="text" placeholder="Producto" value={nuevoLoteForm.producto}
              onChange={(e) => setNuevoLoteForm({...nuevoLoteForm, producto: e.target.value})} />
            <input type="number" placeholder="Cantidad" value={nuevoLoteForm.cantidadTotal || ''}
              onChange={(e) => setNuevoLoteForm({...nuevoLoteForm, cantidadTotal: parseInt(e.target.value) || 0})} />
            <select value={nuevoLoteForm.prioridad} onChange={(e) => setNuevoLoteForm({...nuevoLoteForm, prioridad: e.target.value})}>
              <option value="ALTA">🔴 ALTA</option>
              <option value="MEDIA">🟡 MEDIA</option>
              <option value="BAJA">🟢 BAJA</option>
            </select>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setModalCrearLote(false)}>Cancelar</button>
              <button className="btn-primary" onClick={crearLotePersonalizado}>✅ Crear Lote</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DETALLE / HISTORIAL */}
      {(escaneando && loteActivo) || maquinaSeleccionada ? (
        <div className="modal-overlay" onClick={cerrarDetalle}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <button className="modal-close-btn" onClick={cerrarDetalle}>✕</button>
            
            {loteActivo && (
              <>
                <h2>{loteActivo.estado === 'finalizado' ? '✅ LOTE FINALIZADO' : '⚡ LOTE EN PRODUCCIÓN'}</h2>
                <div style={{ background: '#f8fafc', borderRadius: '10px', padding: '12px', margin: '12px 0' }}>
                  <span style={{ fontSize: '24px', fontWeight: 800, display: 'block' }}>{loteActivo.codigo}</span>
                </div>
                <div className="detalle-grid">
                  <div>
                    <p><strong>Cliente:</strong> {loteActivo.cliente}</p>
                    <p><strong>Producto:</strong> {loteActivo.producto}</p>
                    <p><strong>Prioridad:</strong> {loteActivo.prioridad}</p>
                    {loteActivo.maquinaAsignada && <p><strong>Máquina:</strong> {loteActivo.maquinaAsignada}</p>}
                  </div>
                  <div>
                    <p><strong>Progreso:</strong> {loteActivo.progreso || 0}%</p>
                    <p><strong>Piezas:</strong> {Math.round(loteActivo.cantidadProcesada || 0).toLocaleString()} / {loteActivo.cantidad?.toLocaleString()}</p>
                    <p><strong>Tiempo:</strong> {loteActivo.tiempoActual || '00:00:00'}</p>
                    <p><strong>Eficiencia:</strong> {loteActivo.eficienciaFinal || 0}%</p>
                  </div>
                </div>
              </>
            )}

            {maquinaSeleccionada && !loteActivo && (
              <>
                <h2>📋 Historial de {maquinaSeleccionada.nombre}</h2>
                <p style={{ color: '#94a3b8', marginBottom: '12px' }}>{maquinaSeleccionada.icono} {maquinaSeleccionada.codigo || maquinaSeleccionada.id}</p>
                <div className="historial-lista">
                  {maquinaSeleccionada.historial.length > 0 ? (
                    maquinaSeleccionada.historial.map((item, idx) => (
                      <div key={idx} className="historial-item">
                        <span style={{ fontWeight: 700 }}>{item.lote}</span>
                        <span>{item.cliente}</span>
                        <span>{item.cantidad}/{item.total} pz</span>
                        <span className={`eficiencia-badge ${parseFloat(item.eficiencia) > 90 ? 'alta' : parseFloat(item.eficiencia) > 70 ? 'media' : 'baja'}`}>
                          {item.eficiencia}%
                        </span>
                        <span>⏱️ {item.tiempo}</span>
                      </div>
                    ))
                  ) : (
                    <p style={{ textAlign: 'center', color: '#94a3b8', padding: '30px' }}>Esta máquina no tiene historial aún</p>
                  )}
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