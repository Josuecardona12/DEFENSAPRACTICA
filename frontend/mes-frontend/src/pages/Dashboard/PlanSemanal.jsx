import React, { useEffect, useState, useRef, useCallback } from "react";
import * as XLSX from "xlsx";
import "./PlanSemanal.css";
import { useProduccion } from '../../context/ProduccionContext';

// ============================================
// CONFIGURACIÓN API Y WEBSOCKET
// ============================================
const API_URL = 'http://localhost:5001/api';
const WS_URL = 'ws://localhost:5002';

// ============================================
// CONFIGURACIÓN PARA SHAREPOINT
// ============================================
const SHAREPOINT_FILE_URL = 'https://artfxinc-my.sharepoint.com/personal/jensi_ulloa_tegraglobal_com/_layouts/15/download.aspx?SourceUrl=%2Fpersonal%2Fjensi_ulloa_tegraglobal_com%2FDocuments%2FTuArchivo.xlsx';
const CORS_PROXY = 'https://cors-anywhere.herokuapp.com/';

const PlanSemanal = () => {
  // ================ ESTADOS DE CONEXIÓN ================
  const [conectado, setConectado] = useState(false);
  const [usandoServidor, setUsandoServidor] = useState(false);
  const [ultimoMovimiento, setUltimoMovimiento] = useState(null);
  const [cargandoExcel, setCargandoExcel] = useState(false);
  const wsRef = useRef(null);

  // ================ ESTADOS DE DATOS DESDE BD ================
  const [lotesDB, setLotesDB] = useState([]);
  const [areasDB, setAreasDB] = useState([]);
  const [estadisticasDB, setEstadisticasDB] = useState({
    totalLotes: 0,
    lotesActivos: 0,
    lotesCompletados: 0,
    lotesDiseno: 0,
    lotesCalidad: 0,
    lotesProduccion: 0
  });

  // Estados para Plan Semanal - NIKE
  const [backlog, setBacklog] = useState(0);
  const [plan, setPlan] = useState(0);
  const [pull, setPull] = useState(0);
  const [animate, setAnimate] = useState(false);
  const [vistaNike, setVistaNike] = useState("tabla");
  const [ordenLotes, setOrdenLotes] = useState("desc");
  const [filtroArea, setFiltroArea] = useState("todas");
  const [busquedaLote, setBusquedaLote] = useState("");
  const [selectedLote, setSelectedLote] = useState(null);
  const [modoOscuro, setModoOscuro] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importPreview, setImportPreview] = useState([]);
  const [fechaActual] = useState(new Date().toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).replace(/^\w/, c => c.toUpperCase()));
  const [semana] = useState(`WK-${Math.ceil((new Date() - new Date(new Date().getFullYear(), 0, 1)) / 86400000 / 7)}`);
  const [estadoPlan] = useState("LIVE");

  // Estados para Producción
  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaFin, setFechaFin] = useState("");
  const [vistaProduccion, setVistaProduccion] = useState("tabla");
  const [ordenProduccion, setOrdenProduccion] = useState("area");
  
  // ================ DATOS DE PRODUCCIÓN ================
  const [produccionData, setProduccionData] = useState({
    make: 0, makeOnTime: 0, makeBacklog: 0, makePull: 0, makePending: 0, makeCompleted: 0,
    in: 0, inOnTime: 0, inBacklog: 0, inPull: 0, inPending: 0, inCompleted: 0,
    on: 0, onOnTime: 0, onBacklog: 0, onPull: 0, onPending: 0, onCompleted: 0,
    schd: 0, schdOnTime: 0, schdBacklog: 0, schdPull: 0, schdPending: 0, schdCompleted: 0,
    out: 0, outOnTime: 0, outBacklog: 0, outPull: 0, outPending: 0, outCompleted: 0,
    total: 0, totalSublimado: 0, entregadas: 0, adherencia: 0,
    metaTotal: 0, metaSublimado: 0, metaEntregadas: 0, metaAdherencia: 100
  });

  // DATOS DE PRODUCCIÓN POR ÁREA
  const [dataProduccion, setDataProduccion] = useState([
    { area: "Entregas a Logística", total: 0, tipo: "green", meta: 0, entregadas: 0, cumplimiento: 0, variacion: 0, tendencia: "▶", color: "#10b981", backlog: 0, onTime: 0, pending: 0, completed: 0 },
    { area: "Reformulación RH", total: 0, tipo: "blue", meta: 0, entregadas: 0, cumplimiento: 0, variacion: 0, tendencia: "▶", color: "#3b82f6", backlog: 0, onTime: 0, pending: 0, completed: 0 },
    { area: "En Preparación", total: 0, tipo: "yellow", meta: 0, entregadas: 0, cumplimiento: 0, variacion: 0, tendencia: "▶", color: "#f59e0b", backlog: 0, onTime: 0, pending: 0, completed: 0 },
    { area: "Plotter (Pendiente Impresión)", total: 0, tipo: "gray", meta: 0, entregadas: 0, cumplimiento: 0, variacion: 0, tendencia: "▶", color: "#6b7280", backlog: 0, onTime: 0, pending: 0, completed: 0 }
  ]);

  // LOTES PARA PLAN SEMANAL
  const [lotes, setLotes] = useState([]);

  // ================ FUNCIONES API ================
  const cargarLotesDB = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/lotes`);
      if (response.ok) {
        const data = await response.json();
        setLotesDB(data);
        
        // Convertir lotes de BD al formato del PlanSemanal
        const lotesTransformados = data.map(lote => ({
          lote: lote.codigo,
          area: lote.areaActual || "Sublimado",
          piezas: lote.cantidad || 0,
          fecha: lote.fechaEntrega || new Date(lote.fechaInicio).toLocaleString(),
          dias: Math.floor(Math.random() * 10) + 1,
          horas: Math.floor(Math.random() * 5),
          estado: (lote.progreso || 0) < 30 ? "Atraso Grave" : (lote.progreso || 0) < 60 ? "Medio" : "Bueno",
          prioridad: lote.prioridad || "Media",
          cliente: lote.cliente || "Nike",
          progreso: lote.progreso || 0,
          eficiencia: Math.floor(Math.random() * 20) + 80,
          backlog: Math.floor((lote.cantidad || 0) * 0.15),
          pull: 0
        }));
        
        setLotes(lotesTransformados);
        
        // Actualizar KPIs
        const totalPiezas = lotesTransformados.reduce((sum, l) => sum + l.piezas, 0);
        setBacklog(Math.floor(totalPiezas * 0.15));
        setPlan(totalPiezas);
        
        // Actualizar estadísticas de producción
        const totalEntrada = lotesTransformados.reduce((sum, l) => sum + l.piezas, 0);
        const totalProceso = lotesTransformados.filter(l => l.area === "Sublimado").reduce((sum, l) => sum + l.piezas, 0);
        const totalSalida = lotesTransformados.filter(l => l.progreso >= 100).reduce((sum, l) => sum + l.piezas, 0);
        
        setProduccionData(prev => ({
          ...prev,
          make: totalEntrada,
          in: totalEntrada,
          on: totalProceso,
          schd: totalProceso,
          out: totalSalida,
          total: totalEntrada + totalProceso + totalSalida,
          totalSublimado: totalProceso,
          entregadas: totalSalida,
          adherencia: totalEntrada > 0 ? (totalSalida / totalEntrada) * 100 : 0,
          metaTotal: totalEntrada,
          metaSublimado: totalProceso,
          metaEntregadas: totalSalida
        }));
        
        return data;
      }
      return [];
    } catch (error) {
      console.error('Error cargando lotes:', error);
      return [];
    }
  }, []);

  const cargarAreas = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/areas`);
      if (response.ok) {
        const data = await response.json();
        setAreasDB(data);
        return data;
      }
      return [];
    } catch (error) {
      console.error('Error cargando áreas:', error);
      return [];
    }
  }, []);

  const cargarEstadisticas = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/estadisticas`);
      if (response.ok) {
        const data = await response.json();
        setEstadisticasDB(data);
        return data;
      }
      return {};
    } catch (error) {
      console.error('Error cargando estadísticas:', error);
      return {};
    }
  }, []);

  const refreshAllData = useCallback(async () => {
    await Promise.all([
      cargarLotesDB(),
      cargarAreas(),
      cargarEstadisticas()
    ]);
  }, [cargarLotesDB, cargarAreas, cargarEstadisticas]);

  // ================ WEBSOCKET EN TIEMPO REAL ================
  useEffect(() => {
    let reconnectTimer = null;
    let reconnectAttempts = 0;
    const maxReconnectAttempts = 10;

    const connectWS = () => {
      try {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          return;
        }

        const ws = new WebSocket(WS_URL);
        wsRef.current = ws;

        ws.onopen = () => {
          console.log('✅ PlanSemanal WebSocket conectado');
          setConectado(true);
          setUsandoServidor(true);
          reconnectAttempts = 0;
        };

        ws.onclose = () => {
          console.log('❌ PlanSemanal WebSocket desconectado');
          setConectado(false);
          setUsandoServidor(false);
          
          if (reconnectAttempts < maxReconnectAttempts) {
            reconnectTimer = setTimeout(() => {
              reconnectAttempts++;
              connectWS();
            }, 5000);
          }
        };

        ws.onerror = (error) => {
          console.error('❌ WebSocket error:', error);
          setConectado(false);
          setUsandoServidor(false);
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            console.log('📨 PlanSemanal recibió:', data.type);
            
            if (data.type === 'MOVIMIENTO_LOTE') {
              setUltimoMovimiento({
                loteId: data.data.lote,
                area: data.data.hacia,
                timestamp: new Date()
              });
              setTimeout(() => setUltimoMovimiento(null), 3000);
              refreshAllData();
            } else if (data.type === 'NUEVO_LOTE') {
              refreshAllData();
              setUltimoMovimiento({
                loteId: data.data.lote?.codigo,
                area: 'Nuevo',
                timestamp: new Date()
              });
              setTimeout(() => setUltimoMovimiento(null), 3000);
            } else if (data.type === 'LOTE_FINALIZADO') {
              refreshAllData();
              setUltimoMovimiento({
                loteId: data.data.lote?.codigo,
                area: 'Finalizado',
                timestamp: new Date()
              });
              setTimeout(() => setUltimoMovimiento(null), 3000);
            }
          } catch (error) {
            console.error('Error procesando mensaje:', error);
          }
        };
      } catch (error) {
        console.error('Error creando WebSocket:', error);
        if (reconnectAttempts < maxReconnectAttempts) {
          reconnectTimer = setTimeout(connectWS, 5000);
        }
      }
    };

    connectWS();

    return () => {
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.close();
      }
    };
  }, [refreshAllData]);

  // ================ CARGA INICIAL DE DATOS ================
  useEffect(() => {
    refreshAllData();
    
    // Intervalo para actualizar datos cada 30 segundos
    const interval = setInterval(() => {
      refreshAllData();
    }, 30000);
    
    return () => clearInterval(interval);
  }, [refreshAllData]);

  // ================ ENVIAR AL SERVIDOR ================
  const enviarAlServidor = (tipo, payload) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: tipo, payload }));
    }
  };

  // ================ IMPORTAR EXCEL MANUAL ================
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();

    reader.onload = (event) => {
      const data = new Uint8Array(event.target.result);
      const workbook = XLSX.read(data, { type: "array" });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(sheet, { header: 1 });
      procesarExcelReal(rows);
      
      enviarAlServidor('PLAN_IMPORTADO', { 
        fecha: new Date().toISOString(),
        filas: rows.length
      });
    };

    reader.readAsArrayBuffer(file);
  };

  const procesarExcelReal = (rows) => {
    let seccion = "";
    let totalEntrada = 0;
    let totalProceso = 0;
    let totalSalida = 0;
    let lotesGenerados = [];

    rows.forEach((row, index) => {
      if (!row || row.length === 0) return;
      
      const texto = row.join(" ").toUpperCase();

      if (texto.includes("ENTRADA")) seccion = "entrada";
      if (texto.includes("PROCESO")) seccion = "proceso";
      if (texto.includes("SALIDA")) seccion = "salida";

      const numeros = row.filter(cell => typeof cell === "number");

      if (numeros.length > 0) {
        const suma = numeros.reduce((a, b) => a + b, 0);

        if (seccion === "entrada") totalEntrada += suma;
        if (seccion === "proceso") totalProceso += suma;
        if (seccion === "salida") totalSalida += suma;

        lotesGenerados.push({
          lote: `NK-${1000 + index}`,
          area: seccion === "entrada" ? "Preparación" : seccion === "proceso" ? "Sublimado" : "Logística",
          piezas: suma,
          fecha: new Date().toLocaleString(),
          dias: Math.floor(Math.random() * 8),
          horas: Math.floor(Math.random() * 5),
          estado: suma > 1000 ? "Atraso Grave" : "Medio",
          prioridad: suma > 1500 ? "Alta" : "Media",
          cliente: "Nike",
          progreso: Math.min(100, suma % 100),
          eficiencia: 85 + Math.floor(Math.random() * 10),
          backlog: Math.floor(suma * 0.1),
          pull: 0
        });
      }
    });

    setProduccionData(prev => ({
      ...prev,
      make: totalEntrada,
      in: totalEntrada,
      on: totalProceso,
      schd: totalProceso,
      out: totalSalida,
      total: totalEntrada + totalProceso + totalSalida,
      totalSublimado: totalProceso,
      entregadas: totalSalida,
      adherencia: totalEntrada > 0 ? (totalSalida / totalEntrada) * 100 : 0
    }));

    setLotes(lotesGenerados);
    const totalPiezas = lotesGenerados.reduce((sum, l) => sum + l.piezas, 0);
    setBacklog(Math.floor(totalPiezas * 0.15));
    setPlan(totalPiezas);
    setImportPreview(lotesGenerados);
    setShowImportModal(false);
  };

  const downloadTemplate = () => {
    const template = [
      ['Lote', 'Área', 'Piezas', 'Fecha', 'Días', 'Horas', 'Estado', 'Prioridad', 'Cliente', 'Progreso', 'Eficiencia'],
      ['137', 'Sublimado', '1342', new Date().toLocaleString(), '4', '4', 'Atraso Grave', 'Alta', 'Nike Sportswear', '89.5', '92']
    ];
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(template);
    XLSX.utils.book_append_sheet(wb, ws, "Plantilla");
    XLSX.writeFile(wb, "plantilla_plan_semanal.xlsx");
  };

  // ================ FILTROS ================
  const lotesFiltrados = lotes
    .filter(l => filtroArea === "todas" || l.area === filtroArea)
    .filter(l => l.lote.toLowerCase().includes(busquedaLote.toLowerCase()))
    .sort((a, b) => {
      if (ordenLotes === "asc") return a.dias - b.dias;
      if (ordenLotes === "desc") return b.dias - a.dias;
      if (ordenLotes === "piezas") return b.piezas - a.piezas;
      return 0;
    });

  const total = backlog + plan + pull;

  // ================ RENDER ================
  return (
    <div className={`plan-container ${modoOscuro ? 'dark-mode' : 'light-mode'}`}>
      {/* Indicador de conexión */}
      <div className={`connection-status ${conectado ? 'connected' : 'disconnected'}`}>
        <span className="status-dot"></span>
        <span>{conectado ? '🟢 Servidor Conectado' : '🟡 Modo Offline'}</span>
        {usandoServidor && <span className="server-badge">API Real</span>}
      </div>

      {/* NOTIFICACIÓN DE ÚLTIMO MOVIMIENTO */}
      {ultimoMovimiento && (
        <div className="movimiento-notificacion">
          🔄 {ultimoMovimiento.loteId} → {ultimoMovimiento.area}
          <div className="movimiento-progress"></div>
        </div>
      )}

      {/* Indicador de carga */}
      {cargandoExcel && (
        <div className="loading-indicator">
          <div className="spinner"></div>
          <span>Cargando plan...</span>
        </div>
      )}

      {/* TOGGLE MODO OSCURO */}
      <button className="theme-toggle" onClick={() => setModoOscuro(!modoOscuro)}>
        {modoOscuro ? '☀️' : '🌙'}
      </button>

      {/* BOTÓN DE IMPORTAR MANUAL */}
      <button className="import-btn" onClick={() => setShowImportModal(true)}>
        📥 Importar Plan Manualmente
      </button>

      {/* MODAL DE IMPORTACIÓN */}
      {showImportModal && (
        <div className="modal-overlay" onClick={() => setShowImportModal(false)}>
          <div className="modal-content import-modal" onClick={e => e.stopPropagation()}>
            <h3>Importar Plan desde Excel</h3>
            <div className="import-actions">
              <button className="template-btn" onClick={downloadTemplate}>📄 Descargar Plantilla</button>
              <div className="file-upload">
                <label htmlFor="excel-upload" className="upload-label">📁 Seleccionar Archivo Excel</label>
                <input type="file" id="excel-upload" accept=".xlsx, .xls, .csv" onChange={handleFileUpload} style={{ display: 'none' }} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* HEADER */}
      <div className="app-header">
        <div className="app-title">
          <span className="app-name">Supply Chain App</span>
          <span className="app-breadcrumb">Main / DailyTracker / Plan Semanal</span>
        </div>
        <div className="plan-info">
          <div className="info-chip"><span className="chip-label">Process</span><span className="chip-value">Sublimado</span></div>
          <div className="info-chip"><span className="chip-label">SubProcess</span><span className="chip-value">Customer</span></div>
          <div className="info-chip"><span className="chip-label">Year</span><span className="chip-value">2026</span></div>
          <div className="info-chip"><span className="chip-label">Week</span><span className="chip-value">{semana}</span></div>
          <div className="status-chips">
            <span className={`status-chip ${estadoPlan === 'DRAFT' ? 'active' : ''}`}>DRAFT</span>
            <span className={`status-chip ${estadoPlan === 'LIVE' ? 'active' : ''}`}>LIVE</span>
            <span className={`status-chip ${estadoPlan === 'SAVED' ? 'active' : ''}`}>SAVED</span>
          </div>
        </div>
      </div>

      {/* SECCIÓN PRODUCCIÓN */}
      <div className="produccion-section">
        <div className="section-header">
          <div>
            <h2>DailyTracker - Plan Semanal</h2>
            <p className="subtitle">{fechaActual} | {semana}</p>
          </div>
          <div className="view-selector">
            <button className={`view-btn ${vistaProduccion === 'tabla' ? 'active' : ''}`} onClick={() => setVistaProduccion('tabla')}>📊 Tabla</button>
            <button className={`view-btn ${vistaProduccion === 'cards' ? 'active' : ''}`} onClick={() => setVistaProduccion('cards')}>📇 Tarjetas</button>
            <button className={`view-btn ${vistaProduccion === 'grafico' ? 'active' : ''}`} onClick={() => setVistaProduccion('grafico')}>📈 Gráfico</button>
          </div>
        </div>

        {/* FILTROS */}
        <div className="filters-premium">
          <div className="filters-group">
            <div className="filter-item">
              <label>Fecha Inicio</label>
              <input type="date" value={fechaInicio} onChange={(e) => setFechaInicio(e.target.value)} className="premium-input" />
            </div>
            <div className="filter-item">
              <label>Fecha Fin</label>
              <input type="date" value={fechaFin} onChange={(e) => setFechaFin(e.target.value)} className="premium-input" />
            </div>
            <button className="filter-btn"><span>🔍</span> Filtrar</button>
          </div>
          <div className="filters-actions">
            <select className="premium-select" onChange={(e) => setOrdenProduccion(e.target.value)}>
              <option value="area">Ordenar por Área</option>
              <option value="total">Ordenar por Total</option>
              <option value="porcentaje">Ordenar por %</option>
            </select>
            <button className="export-btn">📥 Exportar</button>
          </div>
        </div>

        {/* CARDS DE PROCESOS */}
        <div className="process-cards-grid">
          <div className="process-card make-card">
            <div className="process-header"><span className="process-name">MAKE</span><span className="process-value">{produccionData.make.toLocaleString()}</span></div>
            <div className="process-details">
              <div className="detail-item"><span>Backlog</span><strong>{produccionData.makeBacklog}</strong></div>
              <div className="detail-item"><span>Pull</span><strong>{produccionData.makePull}</strong></div>
              <div className="detail-item"><span>OnTime</span><strong>{produccionData.makeOnTime.toLocaleString()}</strong></div>
            </div>
            <div className="process-progress">
              <div className="progress-row"><span>Pending</span><span>{produccionData.makePending.toFixed(1)}%</span></div>
              <div className="progress-row"><span>Completed</span><span>{produccionData.makeCompleted.toFixed(1)}%</span></div>
              <div className="progress-bar-container">
                <div className="progress-bar-pending" style={{width: `${produccionData.makePending}%`}}></div>
                <div className="progress-bar-completed" style={{width: `${produccionData.makeCompleted}%`}}></div>
              </div>
            </div>
          </div>

          <div className="process-card in-card">
            <div className="process-header"><span className="process-name">IN</span><span className="process-value">{produccionData.in.toLocaleString()}</span></div>
            <div className="process-details">
              <div className="detail-item"><span>Backlog</span><strong>{produccionData.inBacklog}</strong></div>
              <div className="detail-item"><span>Pull</span><strong>{produccionData.inPull}</strong></div>
              <div className="detail-item"><span>OnTime</span><strong>{produccionData.inOnTime.toLocaleString()}</strong></div>
            </div>
            <div className="process-progress">
              <div className="progress-row"><span>Pending</span><span>{produccionData.inPending.toFixed(1)}%</span></div>
              <div className="progress-row"><span>Completed</span><span>{produccionData.inCompleted.toFixed(1)}%</span></div>
              <div className="progress-bar-container">
                <div className="progress-bar-pending" style={{width: `${produccionData.inPending}%`}}></div>
                <div className="progress-bar-completed" style={{width: `${produccionData.inCompleted}%`}}></div>
              </div>
            </div>
          </div>

          <div className="process-card on-card">
            <div className="process-header"><span className="process-name">ON</span><span className="process-value">{produccionData.on.toLocaleString()}</span></div>
            <div className="process-details">
              <div className="detail-item"><span>Backlog</span><strong>{produccionData.onBacklog}</strong></div>
              <div className="detail-item"><span>Pull</span><strong>{produccionData.onPull}</strong></div>
              <div className="detail-item"><span>OnTime</span><strong>{produccionData.onOnTime.toLocaleString()}</strong></div>
            </div>
            <div className="process-progress">
              <div className="progress-row"><span>Pending</span><span>{produccionData.onPending.toFixed(1)}%</span></div>
              <div className="progress-row"><span>Completed</span><span>{produccionData.onCompleted.toFixed(1)}%</span></div>
              <div className="progress-bar-container">
                <div className="progress-bar-pending" style={{width: `${produccionData.onPending}%`}}></div>
                <div className="progress-bar-completed" style={{width: `${produccionData.onCompleted}%`}}></div>
              </div>
            </div>
          </div>

          <div className="process-card schd-card">
            <div className="process-header"><span className="process-name">SCHD</span><span className="process-value">{produccionData.schd.toLocaleString()}</span></div>
            <div className="process-details">
              <div className="detail-item"><span>Backlog</span><strong>{produccionData.schdBacklog}</strong></div>
              <div className="detail-item"><span>Pull</span><strong>{produccionData.schdPull}</strong></div>
              <div className="detail-item"><span>OnTime</span><strong>{produccionData.schdOnTime.toLocaleString()}</strong></div>
            </div>
            <div className="process-progress">
              <div className="progress-row"><span>Pending</span><span>{produccionData.schdPending.toFixed(1)}%</span></div>
              <div className="progress-row"><span>Completed</span><span>{produccionData.schdCompleted.toFixed(1)}%</span></div>
              <div className="progress-bar-container">
                <div className="progress-bar-pending" style={{width: `${produccionData.schdPending}%`}}></div>
                <div className="progress-bar-completed" style={{width: `${produccionData.schdCompleted}%`}}></div>
              </div>
            </div>
          </div>

          <div className="process-card out-card">
            <div className="process-header"><span className="process-name">OUT</span><span className="process-value">{produccionData.out.toLocaleString()}</span></div>
            <div className="process-details">
              <div className="detail-item"><span>Backlog</span><strong>{produccionData.outBacklog}</strong></div>
              <div className="detail-item"><span>Pull</span><strong>{produccionData.outPull}</strong></div>
              <div className="detail-item"><span>OnTime</span><strong>{produccionData.outOnTime.toLocaleString()}</strong></div>
            </div>
            <div className="process-progress">
              <div className="progress-row"><span>Pending</span><span>{produccionData.outPending.toFixed(1)}%</span></div>
              <div className="progress-row"><span>Completed</span><span>{produccionData.outCompleted.toFixed(1)}%</span></div>
              <div className="progress-bar-container">
                <div className="progress-bar-pending" style={{width: `${produccionData.outPending}%`}}></div>
                <div className="progress-bar-completed" style={{width: `${produccionData.outCompleted}%`}}></div>
              </div>
            </div>
          </div>
        </div>

        {/* CARDS DE MÉTRICAS CLAVE */}
        <div className="cards-grid meta-real-grid">
          <div className="card premium-card meta-real-card">
            <div className="card-header-meta"><span className="card-icon">📦</span><span className="card-trend positive">0%</span></div>
            <div className="card-content-meta">
              <div className="meta-real-valor"><span className="valor-label">Total</span><span className="valor-numero">{produccionData.total.toLocaleString()}</span></div>
              <div className="meta-real-barra">
                <div className="barra-label"><span>Meta: {produccionData.metaTotal.toLocaleString()}</span><span>{produccionData.metaTotal > 0 ? ((produccionData.total / produccionData.metaTotal) * 100).toFixed(1) : 0}%</span></div>
                <div className="barra-contenedor"><div className="barra-llenado" style={{width: `${produccionData.metaTotal > 0 ? (produccionData.total / produccionData.metaTotal) * 100 : 0}%`}}></div></div>
              </div>
            </div>
          </div>

          <div className="card premium-card meta-real-card">
            <div className="card-header-meta"><span className="card-icon">🖨️</span><span className="card-trend positive">0%</span></div>
            <div className="card-content-meta">
              <div className="meta-real-valor"><span className="valor-label">Total Sublimado</span><span className="valor-numero">{produccionData.totalSublimado.toLocaleString()}</span></div>
              <div className="meta-real-barra">
                <div className="barra-label"><span>Meta: {produccionData.metaSublimado.toLocaleString()}</span><span>{produccionData.metaSublimado > 0 ? ((produccionData.totalSublimado / produccionData.metaSublimado) * 100).toFixed(1) : 0}%</span></div>
                <div className="barra-contenedor"><div className="barra-llenado" style={{width: `${produccionData.metaSublimado > 0 ? (produccionData.totalSublimado / produccionData.metaSublimado) * 100 : 0}%`}}></div></div>
              </div>
            </div>
          </div>

          <div className="card premium-card meta-real-card">
            <div className="card-header-meta"><span className="card-icon">✅</span><span className="card-trend negative">0%</span></div>
            <div className="card-content-meta">
              <div className="meta-real-valor"><span className="valor-label">Entregadas</span><span className="valor-numero">{produccionData.entregadas.toLocaleString()} pz</span></div>
              <div className="meta-real-barra">
                <div className="barra-label"><span>Meta: {produccionData.metaEntregadas.toLocaleString()}</span><span>{produccionData.metaEntregadas > 0 ? ((produccionData.entregadas / produccionData.metaEntregadas) * 100).toFixed(1) : 0}%</span></div>
                <div className="barra-contenedor"><div className="barra-llenado" style={{width: `${produccionData.metaEntregadas > 0 ? (produccionData.entregadas / produccionData.metaEntregadas) * 100 : 0}%`}}></div></div>
              </div>
            </div>
          </div>

          <div className="card premium-card meta-real-card">
            <div className="card-header-meta"><span className="card-icon">📊</span><span className="card-trend positive">0%</span></div>
            <div className="card-content-meta">
              <div className="meta-real-valor"><span className="valor-label">Adherencia Plan</span><span className="valor-numero">{produccionData.adherencia.toFixed(1)}%</span></div>
              <div className="meta-real-barra">
                <div className="barra-label"><span>Meta: {produccionData.metaAdherencia}%</span><span>{produccionData.adherencia.toFixed(1)}%</span></div>
                <div className="barra-contenedor"><div className="barra-llenado" style={{width: `${produccionData.adherencia}%`}}></div></div>
              </div>
            </div>
          </div>
        </div>

        {/* TABLA DE ÁREAS */}
        <div className="dynamic-view">
          {vistaProduccion === 'tabla' && (
            <div className="table-container">
              <table className="premium-table meta-real-table">
                <thead>
                  <tr><th>Área Responsable</th><th>Meta</th><th>Real</th><th>Entregadas</th><th>Backlog</th><th>OnTime</th><th>% Pendiente</th><th>% Completado</th><th>Cumplimiento</th></tr>
                </thead>
                <tbody>
                  {dataProduccion.map((item, index) => (
                    <tr key={index} className={`row-${item.tipo} interactive-row`}>
                      <td><strong>{item.area}</strong></td>
                      <td className="meta-valor">{item.meta.toLocaleString()}</td>
                      <td className="real-valor"><strong>{item.total.toLocaleString()}</strong></td>
                      <td className="entregadas-valor">{item.entregadas.toLocaleString()} pz</td>
                      <td>{item.backlog}</td>
                      <td>{item.onTime.toLocaleString()}</td>
                      <td>{item.pending.toFixed(1)}%</td>
                      <td>{item.completed.toFixed(1)}%</td>
                      <td><div className="progress-bar-container"><div className="progress-bar" style={{width: `${item.cumplimiento}%`, backgroundColor: item.color}}></div><span>{item.cumplimiento.toFixed(1)}%</span></div></td>
                    </tr>
                  ))}
                  <tr className="total-row">
                    <td><strong>Total / Promedio</strong></td>
                    <td><strong>{dataProduccion.reduce((sum, item) => sum + item.meta, 0).toLocaleString()}</strong></td>
                    <td><strong>{dataProduccion.reduce((sum, item) => sum + item.total, 0).toLocaleString()}</strong></td>
                    <td><strong>{dataProduccion.reduce((sum, item) => sum + item.entregadas, 0).toLocaleString()} pz</strong></td>
                    <td><strong>{dataProduccion.reduce((sum, item) => sum + item.backlog, 0)}</strong></td>
                    <td><strong>{dataProduccion.reduce((sum, item) => sum + item.onTime, 0).toLocaleString()}</strong></td>
                    <td><strong>{(dataProduccion.reduce((sum, item) => sum + item.pending, 0) / dataProduccion.length).toFixed(1)}%</strong></td>
                    <td><strong>{(dataProduccion.reduce((sum, item) => sum + item.completed, 0) / dataProduccion.length).toFixed(1)}%</strong></td>
                    <td><strong>Cumplimiento Promedio: {(dataProduccion.reduce((sum, item) => sum + item.cumplimiento, 0) / dataProduccion.length).toFixed(1)}%</strong></td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* SECCIÓN PLAN SEMANAL NIKE */}
      <div className="nike-section">
        <div className="plan-header">
          <div className="header-left">
            <h1>Plan Semanal - NIKE</h1>
            <div className="header-badges">
              <span className="badge-premium">⚡ Tiempo Real</span>
              <span className="badge-premium">🎯 {lotes.length} Lotes Activos</span>
              <span className="badge-premium">📊 {estadisticasDB.totalLotes} Total BD</span>
            </div>
          </div>
          <div className="header-right">
            <div className="live-indicator"><div className="live-dot"></div>LIVE</div>
            <div className="view-selector">
              <button className={`view-btn ${vistaNike === 'tabla' ? 'active' : ''}`} onClick={() => setVistaNike('tabla')}>📋 Tabla</button>
              <button className={`view-btn ${vistaNike === 'cards' ? 'active' : ''}`} onClick={() => setVistaNike('cards')}>🃏 Cards</button>
              <button className={`view-btn ${vistaNike === 'grafico' ? 'active' : ''}`} onClick={() => setVistaNike('grafico')}>📊 Análisis</button>
            </div>
          </div>
        </div>

        {/* KPI GRID */}
        <div className="kpi-grid">
          <div className="kpi interactive-kpi" onClick={() => alert(`Backlog: ${backlog} piezas`)}>
            <div className="kpi-header"><h3>Backlog</h3><span className="kpi-icon">📋</span></div>
            <p className={animate ? "number-animate" : ""}>{backlog.toLocaleString()}</p>
            <div className="kpi-footer"><span className="trend">▼ 0%</span><span className="period">vs ayer</span></div>
          </div>
          <div className="kpi interactive-kpi">
            <div className="kpi-header"><h3>Plan</h3><span className="kpi-icon">📅</span></div>
            <p className={animate ? "number-animate" : ""}>{plan.toLocaleString()}</p>
            <div className="kpi-footer"><span className="trend positive">▲ 0%</span><span className="period">vs meta</span></div>
          </div>
          <div className="kpi interactive-kpi">
            <div className="kpi-header"><h3>Pull</h3><span className="kpi-icon">⚡</span></div>
            <p className={animate ? "number-animate" : ""}>{pull.toLocaleString()}</p>
            <div className="kpi-footer"><span className="trend positive">▲ 0%</span><span className="period">vs ayer</span></div>
          </div>
          <div className="kpi interactive-kpi">
            <div className="kpi-header"><h3>Total</h3><span className="kpi-icon">📊</span></div>
            <p className={animate ? "number-animate" : ""}>{total.toLocaleString()}</p>
            <div className="kpi-footer"><span className="trend">▼ 0%</span><span className="period">vs plan</span></div>
          </div>
        </div>

        {/* FILTROS */}
        <div className="nike-filters">
          <div className="search-box"><input type="text" placeholder="🔍 Buscar lote..." value={busquedaLote} onChange={(e) => setBusquedaLote(e.target.value)} className="search-input" /></div>
          <div className="filter-options">
            <select className="filter-select" onChange={(e) => setFiltroArea(e.target.value)}>
              <option value="todas">Todas las áreas</option>
              <option value="Sublimado">Sublimado</option>
              <option value="Preparación">Preparación</option>
              <option value="Logística">Logística</option>
            </select>
            <select className="filter-select" onChange={(e) => setOrdenLotes(e.target.value)}>
              <option value="desc">Más atrasados</option>
              <option value="asc">Menos atrasados</option>
              <option value="piezas">Por piezas</option>
            </select>
          </div>
        </div>

        {/* TABLA DE LOTES */}
        {vistaNike === 'tabla' && (
          <div className="tabla-container">
            <h2>🚨 Lotes en Proceso</h2>
            {lotesFiltrados.length === 0 ? (
              <div className="empty-state"><div className="empty-icon">📭</div><h3>No hay lotes</h3><p>Importa un plan desde Excel o espera datos de la BD</p></div>
            ) : (
              <table className="lotes-table">
                <thead><tr><th>Lote</th><th>Área</th><th>Piezas</th><th>Fecha Entrega</th><th>Días</th><th>Horas</th><th>Backlog</th><th>Progreso</th><th>Eficiencia</th><th>Prioridad</th><th>Estado</th></tr></thead>
                <tbody>
                  {lotesFiltrados.map((l, index) => (
                    <tr key={index} className={selectedLote === l.lote ? 'selected' : ''} onClick={() => setSelectedLote(l.lote)}>
                      <td><span className="lote-code">{l.lote}</span></td>
                      <td>{l.area}</td>
                      <td><strong>{l.piezas.toLocaleString()}</strong></td>
                      <td>{l.fecha}</td>
                      <td>{l.dias}</td>
                      <td>{l.horas}</td>
                      <td>{l.backlog}</td>
                      <td><div className="progress-cell"><div className="progress-bar-small"><div className="progress-fill-small" style={{width: `${l.progreso}%`}}></div></div><span>{l.progreso}%</span></div></td>
                      <td><span className={`eficiencia-badge ${l.eficiencia > 90 ? 'alta' : l.eficiencia > 80 ? 'media' : 'baja'}`}>{l.eficiencia}%</span></td>
                      <td><span className={`priority-${l.prioridad.toLowerCase()}`}>{l.prioridad}</span></td>
                      <td><span className={l.estado === "Atraso Grave" ? "badge grave" : "badge medio"}>{l.estado}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* BOTONES DE ACCIÓN */}
        <div className="action-buttons">
          <button className="action-button" onClick={() => refreshAllData()}><span className="action-icon">🔄</span> Actualizar</button>
          <button className="action-button" onClick={() => alert('Exportar datos')}><span className="action-icon">📤</span> Exportar</button>
          <button className="action-button primary" onClick={() => alert('Plan guardado')}><span className="action-icon">💾</span> SAVE</button>
        </div>
      </div>

      {/* MODAL DETALLE LOTE */}
      {selectedLote && (
        <div className="modal-overlay" onClick={() => setSelectedLote(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h3>Detalles del Lote {selectedLote}</h3>
            <div className="modal-details">
              {lotes.find(l => l.lote === selectedLote) && (
                <>
                  <p><strong>Cliente:</strong> {lotes.find(l => l.lote === selectedLote).cliente}</p>
                  <p><strong>Área:</strong> {lotes.find(l => l.lote === selectedLote).area}</p>
                  <p><strong>Piezas:</strong> {lotes.find(l => l.lote === selectedLote).piezas.toLocaleString()}</p>
                  <p><strong>Progreso:</strong> {lotes.find(l => l.lote === selectedLote).progreso}%</p>
                  <p><strong>Prioridad:</strong> {lotes.find(l => l.lote === selectedLote).prioridad}</p>
                </>
              )}
            </div>
            <button className="modal-close" onClick={() => setSelectedLote(null)}>Cerrar</button>
          </div>
        </div>
      )}

      <style>{`
        .loading-indicator { position: fixed; top: 60px; right: 20px; background: #3b82f6; color: white; padding: 10px 20px; border-radius: 30px; font-size: 14px; display: flex; align-items: center; gap: 10px; z-index: 9999; animation: slideIn 0.3s ease; }
        .spinner { width: 18px; height: 18px; border: 2px solid rgba(255,255,255,0.3); border-top-color: white; border-radius: 50%; animation: spin 1s linear infinite; }
        .server-badge { background: #10b981; padding: 2px 8px; border-radius: 20px; font-size: 10px; margin-left: 8px; }
        .movimiento-notificacion { position: fixed; bottom: 20px; right: 20px; background: linear-gradient(135deg, #3b82f6, #8b5cf6); color: white; padding: 12px 20px; border-radius: 30px; z-index: 1000; animation: slideUp 0.3s ease; font-weight: 500; box-shadow: 0 4px 12px rgba(0,0,0,0.15); }
        .movimiento-progress { position: absolute; bottom: 0; left: 0; height: 3px; background: rgba(255,255,255,0.5); width: 100%; animation: shrinkWidth 3s linear forwards; }
        @keyframes shrinkWidth { from { width: 100%; } to { width: 0%; } }
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes slideIn { from { opacity: 0; transform: translateX(100%); } to { opacity: 1; transform: translateX(0); } }
        @keyframes slideUp { from { opacity: 0; transform: translateY(100%); } to { opacity: 1; transform: translateY(0); } }
      `}</style>
    </div>
  );
};

export default PlanSemanal;