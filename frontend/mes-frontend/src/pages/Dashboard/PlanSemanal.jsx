import React, { useEffect, useState, useRef, useCallback, useMemo } from "react";
import * as XLSX from "xlsx";
import "./PlanSemanal.css";

// ============================================
// DATOS DEMO COMPLETOS
// ============================================
const DEMO_LOTES_PLAN = [
  { lote: 'NK-137', area: 'Sublimado', piezas: 1342, fecha: '2026-05-15', dias: 4, horas: 3, estado: 'Atraso Grave', prioridad: 'Alta', cliente: 'Nike Sportswear', progreso: 72, eficiencia: 92, backlog: 201, pull: 0 },
  { lote: 'NK-138', area: 'Sublimado', piezas: 2150, fecha: '2026-05-16', dias: 5, horas: 6, estado: 'Atraso Grave', prioridad: 'Alta', cliente: 'Nike Running', progreso: 45, eficiencia: 88, backlog: 323, pull: 0 },
  { lote: 'NK-139', area: 'Preparación', piezas: 890, fecha: '2026-05-14', dias: 3, horas: 2, estado: 'Medio', prioridad: 'Media', cliente: 'Nike Basketball', progreso: 85, eficiencia: 95, backlog: 134, pull: 0 },
  { lote: 'NK-140', area: 'Sublimado', piezas: 3200, fecha: '2026-05-18', dias: 7, horas: 5, estado: 'Atraso Grave', prioridad: 'Alta', cliente: 'Nike Football', progreso: 28, eficiencia: 82, backlog: 480, pull: 0 },
  { lote: 'NK-141', area: 'Logística', piezas: 560, fecha: '2026-05-13', dias: 2, horas: 1, estado: 'Bueno', prioridad: 'Baja', cliente: 'Nike Training', progreso: 95, eficiencia: 98, backlog: 84, pull: 0 },
  { lote: 'NK-142', area: 'Sublimado', piezas: 1780, fecha: '2026-05-17', dias: 6, horas: 4, estado: 'Medio', prioridad: 'Media', cliente: 'Nike Yoga', progreso: 60, eficiencia: 90, backlog: 267, pull: 0 },
  { lote: 'NK-143', area: 'Preparación', piezas: 450, fecha: '2026-05-12', dias: 1, horas: 0, estado: 'Bueno', prioridad: 'Baja', cliente: 'Nike Kids', progreso: 98, eficiencia: 97, backlog: 68, pull: 0 },
  { lote: 'NK-144', area: 'Sublimado', piezas: 4100, fecha: '2026-05-20', dias: 9, horas: 7, estado: 'Atraso Grave', prioridad: 'Alta', cliente: 'Nike Jordan', progreso: 15, eficiencia: 78, backlog: 615, pull: 0 },
  { lote: 'NK-145', area: 'Logística', piezas: 780, fecha: '2026-05-14', dias: 3, horas: 2, estado: 'Medio', prioridad: 'Media', cliente: 'Nike ACG', progreso: 70, eficiencia: 93, backlog: 117, pull: 0 },
  { lote: 'NK-146', area: 'Sublimado', piezas: 950, fecha: '2026-05-13', dias: 2, horas: 1, estado: 'Bueno', prioridad: 'Baja', cliente: 'Nike Golf', progreso: 88, eficiencia: 96, backlog: 143, pull: 0 },
  { lote: 'NK-147', area: 'Preparación', piezas: 1650, fecha: '2026-05-19', dias: 8, horas: 5, estado: 'Atraso Grave', prioridad: 'Alta', cliente: 'Nike Skateboarding', progreso: 35, eficiencia: 85, backlog: 248, pull: 0 },
  { lote: 'NK-148', area: 'Sublimado', piezas: 2800, fecha: '2026-05-21', dias: 10, horas: 8, estado: 'Atraso Grave', prioridad: 'Alta', cliente: 'Nike Tennis', progreso: 10, eficiencia: 75, backlog: 420, pull: 0 },
];

const PlanSemanal = () => {
  // ================ ESTADOS ================
  const [ultimoMovimiento, setUltimoMovimiento] = useState(null);
  const [cargandoExcel, setCargandoExcel] = useState(false);
  const [modoOscuro, setModoOscuro] = useState(false);
  const [vistaNike, setVistaNike] = useState("tabla");
  const [vistaProduccion, setVistaProduccion] = useState("tabla");
  const [ordenLotes, setOrdenLotes] = useState("desc");
  const [filtroArea, setFiltroArea] = useState("todas");
  const [busquedaLote, setBusquedaLote] = useState("");
  const [selectedLote, setSelectedLote] = useState(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [lotes, setLotes] = useState(DEMO_LOTES_PLAN);
  const [fechaActual] = useState(
    new Date().toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).replace(/^\w/, c => c.toUpperCase())
  );
  const [semana] = useState(`WK-${Math.ceil((new Date() - new Date(new Date().getFullYear(), 0, 1)) / 86400000 / 7)}`);

  // ================ KPIs CALCULADOS ================
  const totalPiezas = useMemo(() => DEMO_LOTES_PLAN.reduce((s, l) => s + l.piezas, 0), []);
  const backlog = useMemo(() => Math.floor(totalPiezas * 0.15), [totalPiezas]);
  const plan = totalPiezas;
  const pull = useMemo(() => Math.floor(totalPiezas * 0.05), [totalPiezas]);
  const total = backlog + plan + pull;

  // ================ DATOS DE PRODUCCIÓN ================
  const produccionData = useMemo(() => {
    const lotesData = lotes;
    const totalEntrada = lotesData.reduce((s, l) => s + l.piezas, 0);
    const totalSublimado = lotesData.filter(l => l.area === 'Sublimado').reduce((s, l) => s + l.piezas, 0);
    const totalSalida = lotesData.filter(l => l.progreso >= 90).reduce((s, l) => s + l.piezas, 0);
    const adherencia = totalEntrada > 0 ? (totalSalida / totalEntrada) * 100 : 72.5;
    return {
      make: totalEntrada, makeOnTime: Math.floor(totalEntrada * 0.75), makeBacklog: Math.floor(totalEntrada * 0.15),
      makePending: 25, makeCompleted: 75,
      in: totalEntrada, inOnTime: Math.floor(totalEntrada * 0.8), inBacklog: Math.floor(totalEntrada * 0.1),
      inPending: 20, inCompleted: 80,
      on: totalSublimado, onOnTime: Math.floor(totalSublimado * 0.7), onBacklog: Math.floor(totalSublimado * 0.2),
      onPending: 30, onCompleted: 70,
      schd: totalSublimado, schdOnTime: Math.floor(totalSublimado * 0.65), schdBacklog: Math.floor(totalSublimado * 0.25),
      schdPending: 35, schdCompleted: 65,
      out: totalSalida, outOnTime: Math.floor(totalSalida * 0.9), outBacklog: Math.floor(totalSalida * 0.05),
      outPending: 10, outCompleted: 90,
      total: totalEntrada + totalSublimado + totalSalida,
      totalSublimado, entregadas: totalSalida, adherencia,
      metaTotal: Math.floor(totalEntrada * 1.1),
      metaSublimado: Math.floor(totalSublimado * 1.15),
      metaEntregadas: Math.floor(totalEntrada * 0.9),
    };
  }, [lotes]);

  const dataProduccion = useMemo(() => {
    const lotesData = lotes;
    return [
      { area: "Entregas a Logística", total: lotesData.filter(l => l.area === 'Logística').reduce((s, l) => s + l.piezas, 0), meta: 2000, entregadas: 1140, cumplimiento: 85, color: "#10b981", backlog: 200, onTime: 1140, pending: 15, completed: 85 },
      { area: "Reformulación RH", total: Math.floor(totalPiezas * 0.1), meta: 1500, entregadas: 1200, cumplimiento: 80, color: "#3b82f6", backlog: 150, onTime: 1050, pending: 20, completed: 80 },
      { area: "En Preparación", total: lotesData.filter(l => l.area === 'Preparación').reduce((s, l) => s + l.piezas, 0), meta: 3000, entregadas: 2150, cumplimiento: 72, color: "#f59e0b", backlog: 450, onTime: 1860, pending: 28, completed: 72 },
      { area: "Plotter (Pendiente)", total: 0, meta: 500, entregadas: 0, cumplimiento: 0, color: "#6b7280", backlog: 0, onTime: 0, pending: 0, completed: 0 },
    ];
  }, [lotes, totalPiezas]);

  // ================ SIMULAR MOVIMIENTOS ================
  useEffect(() => {
    const interval = setInterval(() => {
      const lote = DEMO_LOTES_PLAN[Math.floor(Math.random() * DEMO_LOTES_PLAN.length)];
      const areas = ['Sublimado', 'Preparación', 'Logística'];
      setUltimoMovimiento({ loteId: lote.lote, area: areas[Math.floor(Math.random() * 3)] });
      setTimeout(() => setUltimoMovimiento(null), 3000);
    }, 15000);
    return () => clearInterval(interval);
  }, []);

  // ================ IMPORTAR EXCEL ================
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setCargandoExcel(true);
    const reader = new FileReader();
    reader.onload = (event) => {
      const data = new Uint8Array(event.target.result);
      const workbook = XLSX.read(data, { type: "array" });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(sheet, { header: 1 });
      const lotesGenerados = rows.slice(1).filter(r => r[0]).map((row, i) => ({
        lote: row[0]?.toString() || `IMP-${1000 + i}`,
        area: row[1] || 'Sublimado',
        piezas: Number(row[2]) || 0,
        fecha: row[3] || new Date().toLocaleString(),
        dias: Number(row[4]) || 0,
        horas: Number(row[5]) || 0,
        estado: row[6] || 'Medio',
        prioridad: row[7] || 'Media',
        cliente: row[8] || 'Nike',
        progreso: Number(row[9]) || 0,
        eficiencia: Number(row[10]) || 85,
        backlog: Math.floor((Number(row[2]) || 0) * 0.15),
        pull: 0
      }));
      if (lotesGenerados.length > 0) setLotes(lotesGenerados);
      setCargandoExcel(false);
      setShowImportModal(false);
    };
    reader.readAsArrayBuffer(file);
  };

  const downloadTemplate = () => {
    const template = [
      ['Lote', 'Área', 'Piezas', 'Fecha', 'Días', 'Horas', 'Estado', 'Prioridad', 'Cliente', 'Progreso', 'Eficiencia'],
      ['NK-137', 'Sublimado', '1342', '2026-05-15', '4', '3', 'Atraso Grave', 'Alta', 'Nike Sportswear', '72', '92'],
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(template), "Plantilla");
    XLSX.writeFile(wb, "plantilla_plan_semanal.xlsx");
  };

  // ================ FILTROS ================
  const lotesFiltrados = useMemo(() =>
    lotes
      .filter(l => filtroArea === "todas" || l.area === filtroArea)
      .filter(l => l.lote.toLowerCase().includes(busquedaLote.toLowerCase()))
      .sort((a, b) => {
        if (ordenLotes === "asc") return a.dias - b.dias;
        if (ordenLotes === "desc") return b.dias - a.dias;
        if (ordenLotes === "piezas") return b.piezas - a.piezas;
        return 0;
      }),
    [lotes, filtroArea, busquedaLote, ordenLotes]
  );

  // ================ RENDER ================
  return (
    <div className={`plan-container ${modoOscuro ? 'dark-mode' : 'light-mode'}`}>
      
      {/* TOGGLE MODO OSCURO */}
      <button className="theme-toggle" onClick={() => setModoOscuro(!modoOscuro)}>
        {modoOscuro ? '☀️' : '🌙'}
      </button>

      {/* BOTÓN DE IMPORTAR */}
      <button className="import-btn" onClick={() => setShowImportModal(true)}>
        📥 Importar Plan desde Excel
      </button>

      {/* INDICADOR DE CONEXIÓN */}
      <div className="connection-status">
        <span className="status-dot"></span>
        <span>🟢 MODO DEMO · Datos simulados · {lotes.length} lotes</span>
      </div>

      {/* NOTIFICACIÓN DE ÚLTIMO MOVIMIENTO */}
      {ultimoMovimiento && (
        <div className="movimiento-notificacion">
          🔄 {ultimoMovimiento.loteId} → {ultimoMovimiento.area}
        </div>
      )}

      {/* INDICADOR DE CARGA */}
      {cargandoExcel && (
        <div className="loading-indicator">
          <div className="spinner"></div>
          <span>Procesando Excel...</span>
        </div>
      )}

      {/* MODAL DE IMPORTACIÓN */}
      {showImportModal && (
        <div className="modal-overlay" onClick={() => setShowImportModal(false)}>
          <div className="modal-content import-modal" onClick={e => e.stopPropagation()}>
            <h3>📥 Importar Plan desde Excel</h3>
            <div className="import-actions">
              <button className="template-btn" onClick={downloadTemplate}>
                📄 Descargar Plantilla
              </button>
              <label className="upload-label">
                📁 Seleccionar Archivo Excel (.xlsx)
                <input type="file" accept=".xlsx, .xls, .csv" onChange={handleFileUpload} style={{ display: 'none' }} />
              </label>
            </div>
            <div className="modal-actions">
              <button className="cancel-btn" onClick={() => setShowImportModal(false)}>Cancelar</button>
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
          <div className="info-chip">
            <span className="chip-label">Process</span>
            <span className="chip-value">Sublimado</span>
          </div>
          <div className="info-chip">
            <span className="chip-label">Year</span>
            <span className="chip-value">2026</span>
          </div>
          <div className="info-chip">
            <span className="chip-label">Week</span>
            <span className="chip-value">{semana}</span>
          </div>
          <div className="status-chips">
            <span className="status-chip">DRAFT</span>
            <span className="status-chip active">LIVE</span>
            <span className="status-chip">SAVED</span>
          </div>
        </div>
      </div>

      {/* SECCIÓN PRODUCCIÓN */}
      <div className="produccion-section">
        <div className="section-header">
          <div>
            <h2>📊 DailyTracker - Plan Semanal</h2>
            <p className="subtitle">{fechaActual} | {semana}</p>
          </div>
          <div className="view-selector">
            <button
              className={`view-btn ${vistaProduccion === 'tabla' ? 'active' : ''}`}
              onClick={() => setVistaProduccion('tabla')}
            >
              📊 Tabla
            </button>
            <button
              className={`view-btn ${vistaProduccion === 'cards' ? 'active' : ''}`}
              onClick={() => setVistaProduccion('cards')}
            >
              📇 Cards
            </button>
          </div>
        </div>

        {/* FILTROS */}
        <div className="filters-premium">
          <div className="filters-group">
            <div className="filter-item">
              <label>Fecha Inicio</label>
              <input type="date" className="premium-input" />
            </div>
            <div className="filter-item">
              <label>Fecha Fin</label>
              <input type="date" className="premium-input" />
            </div>
            <button className="filter-btn">🔍 Filtrar</button>
          </div>
          <div className="filters-actions">
            <select className="premium-select">
              <option value="area">Ordenar por Área</option>
              <option value="total">Ordenar por Total</option>
            </select>
            <button className="export-btn">📥 Exportar</button>
          </div>
        </div>

        {/* CARDS DE PROCESOS */}
        <div className="process-cards-grid">
          {[
            { name: 'MAKE', data: produccionData.make, backlog: produccionData.makeBacklog, onTime: produccionData.makeOnTime, pending: produccionData.makePending, completed: produccionData.makeCompleted, cssClass: 'make-card' },
            { name: 'IN', data: produccionData.in, backlog: produccionData.inBacklog, onTime: produccionData.inOnTime, pending: produccionData.inPending, completed: produccionData.inCompleted, cssClass: 'in-card' },
            { name: 'ON', data: produccionData.on, backlog: produccionData.onBacklog, onTime: produccionData.onOnTime, pending: produccionData.onPending, completed: produccionData.onCompleted, cssClass: 'on-card' },
            { name: 'SCHD', data: produccionData.schd, backlog: produccionData.schdBacklog, onTime: produccionData.schdOnTime, pending: produccionData.schdPending, completed: produccionData.schdCompleted, cssClass: 'schd-card' },
            { name: 'OUT', data: produccionData.out, backlog: produccionData.outBacklog, onTime: produccionData.outOnTime, pending: produccionData.outPending, completed: produccionData.outCompleted, cssClass: 'out-card' },
          ].map(proc => (
            <div key={proc.name} className={`process-card ${proc.cssClass}`}>
              <div className="process-header">
                <span className="process-name">{proc.name}</span>
                <span className="process-value">{proc.data.toLocaleString()}</span>
              </div>
              <div className="process-details">
                <div className="detail-item">
                  <span>Backlog</span>
                  <strong>{proc.backlog.toLocaleString()}</strong>
                </div>
                <div className="detail-item">
                  <span>OnTime</span>
                  <strong>{proc.onTime.toLocaleString()}</strong>
                </div>
              </div>
              <div className="process-progress">
                <div className="progress-row">
                  <span>Pending</span>
                  <span>{proc.pending}%</span>
                </div>
                <div className="progress-row">
                  <span>Completed</span>
                  <span>{proc.completed}%</span>
                </div>
                <div className="progress-bar-container">
                  <div className="progress-bar-pending" style={{ width: `${proc.pending}%` }}></div>
                  <div className="progress-bar-completed" style={{ width: `${proc.completed}%` }}></div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* CARDS DE MÉTRICAS */}
        <div className="cards-grid meta-real-grid">
          <div className="card premium-card meta-real-card">
            <div className="card-header-meta">
              <span className="card-icon">📦</span>
              <span className="card-trend positive">Meta</span>
            </div>
            <div className="card-content-meta">
              <div className="meta-real-valor">
                <span className="valor-label">Total</span>
                <span className="valor-numero">{produccionData.total.toLocaleString()}</span>
              </div>
              <div className="meta-real-barra">
                <div className="barra-label">
                  <span>Meta: {produccionData.metaTotal.toLocaleString()}</span>
                  <span>{produccionData.metaTotal > 0 ? ((produccionData.total / produccionData.metaTotal) * 100).toFixed(1) : 0}%</span>
                </div>
                <div className="barra-contenedor">
                  <div className="barra-llenado" style={{ width: `${produccionData.metaTotal > 0 ? Math.min(100, (produccionData.total / produccionData.metaTotal) * 100) : 0}%` }}></div>
                </div>
              </div>
            </div>
          </div>

          <div className="card premium-card meta-real-card">
            <div className="card-header-meta">
              <span className="card-icon">🖨️</span>
              <span className="card-trend positive">Meta</span>
            </div>
            <div className="card-content-meta">
              <div className="meta-real-valor">
                <span className="valor-label">Total Sublimado</span>
                <span className="valor-numero">{produccionData.totalSublimado.toLocaleString()}</span>
              </div>
              <div className="meta-real-barra">
                <div className="barra-label">
                  <span>Meta: {produccionData.metaSublimado.toLocaleString()}</span>
                  <span>{produccionData.metaSublimado > 0 ? ((produccionData.totalSublimado / produccionData.metaSublimado) * 100).toFixed(1) : 0}%</span>
                </div>
                <div className="barra-contenedor">
                  <div className="barra-llenado" style={{ width: `${produccionData.metaSublimado > 0 ? Math.min(100, (produccionData.totalSublimado / produccionData.metaSublimado) * 100) : 0}%` }}></div>
                </div>
              </div>
            </div>
          </div>

          <div className="card premium-card meta-real-card">
            <div className="card-header-meta">
              <span className="card-icon">✅</span>
              <span className="card-trend positive">Meta</span>
            </div>
            <div className="card-content-meta">
              <div className="meta-real-valor">
                <span className="valor-label">Entregadas</span>
                <span className="valor-numero">{produccionData.entregadas.toLocaleString()} pz</span>
              </div>
              <div className="meta-real-barra">
                <div className="barra-label">
                  <span>Meta: {produccionData.metaEntregadas.toLocaleString()}</span>
                  <span>{produccionData.metaEntregadas > 0 ? ((produccionData.entregadas / produccionData.metaEntregadas) * 100).toFixed(1) : 0}%</span>
                </div>
                <div className="barra-contenedor">
                  <div className="barra-llenado" style={{ width: `${produccionData.metaEntregadas > 0 ? Math.min(100, (produccionData.entregadas / produccionData.metaEntregadas) * 100) : 0}%` }}></div>
                </div>
              </div>
            </div>
          </div>

          <div className="card premium-card meta-real-card">
            <div className="card-header-meta">
              <span className="card-icon">📊</span>
              <span className="card-trend positive">{produccionData.adherencia.toFixed(1)}%</span>
            </div>
            <div className="card-content-meta">
              <div className="meta-real-valor">
                <span className="valor-label">Adherencia Plan</span>
                <span className="valor-numero">{produccionData.adherencia.toFixed(1)}%</span>
              </div>
              <div className="meta-real-barra">
                <div className="barra-label">
                  <span>Meta: 100%</span>
                  <span>{produccionData.adherencia.toFixed(1)}%</span>
                </div>
                <div className="barra-contenedor">
                  <div className="barra-llenado" style={{ 
                    width: `${produccionData.adherencia}%`,
                    background: produccionData.adherencia >= 80 
                      ? 'linear-gradient(90deg, #10b981, #34d399)' 
                      : 'linear-gradient(90deg, #f59e0b, #fbbf24)'
                  }}></div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* TABLA DE ÁREAS */}
        {vistaProduccion === 'tabla' && (
          <div className="tabla-container">
            <table className="premium-table meta-real-table">
              <thead>
                <tr>
                  <th>Área Responsable</th>
                  <th>Meta</th>
                  <th>Real</th>
                  <th>Entregadas</th>
                  <th>Backlog</th>
                  <th>OnTime</th>
                  <th>Pending</th>
                  <th>Completed</th>
                  <th>Cumplimiento</th>
                </tr>
              </thead>
              <tbody>
                {dataProduccion.map((item, i) => (
                  <tr key={i} className="interactive-row">
                    <td><strong>{item.area}</strong></td>
                    <td className="meta-valor">{item.meta.toLocaleString()}</td>
                    <td className="real-valor"><strong>{item.total.toLocaleString()}</strong></td>
                    <td className="entregadas-valor">{item.entregadas.toLocaleString()} pz</td>
                    <td>{item.backlog}</td>
                    <td>{item.onTime.toLocaleString()}</td>
                    <td>{item.pending}%</td>
                    <td>{item.completed}%</td>
                    <td>
                      <div className="progress-bar-container">
                        <div className="progress-bar" style={{ width: `${item.cumplimiento}%`, backgroundColor: item.color }}></div>
                        <span>{item.cumplimiento}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
                <tr className="total-row">
                  <td><strong>Total / Promedio</strong></td>
                  <td><strong>{dataProduccion.reduce((s, i) => s + i.meta, 0).toLocaleString()}</strong></td>
                  <td><strong>{dataProduccion.reduce((s, i) => s + i.total, 0).toLocaleString()}</strong></td>
                  <td><strong>{dataProduccion.reduce((s, i) => s + i.entregadas, 0).toLocaleString()} pz</strong></td>
                  <td><strong>{dataProduccion.reduce((s, i) => s + i.backlog, 0)}</strong></td>
                  <td><strong>{dataProduccion.reduce((s, i) => s + i.onTime, 0).toLocaleString()}</strong></td>
                  <td><strong>{(dataProduccion.reduce((s, i) => s + i.pending, 0) / dataProduccion.length).toFixed(1)}%</strong></td>
                  <td><strong>{(dataProduccion.reduce((s, i) => s + i.completed, 0) / dataProduccion.length).toFixed(1)}%</strong></td>
                  <td><strong>{(dataProduccion.reduce((s, i) => s + i.cumplimiento, 0) / dataProduccion.length).toFixed(1)}%</strong></td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* SECCIÓN PLAN SEMANAL NIKE */}
      <div className="nike-section">
        <div className="plan-header">
          <div className="header-left">
            <h1>Plan Semanal - NIKE</h1>
            <div className="header-badges">
              <span className="badge-premium">⚡ Tiempo Real</span>
              <span className="badge-premium">🎯 {lotes.length} Lotes Activos</span>
              <span className="badge-premium">📊 12 Total</span>
            </div>
          </div>
          <div className="header-right">
            <div className="live-indicator">
              <div className="live-dot"></div>
              LIVE
            </div>
            <div className="view-selector">
              <button className={`view-btn ${vistaNike === 'tabla' ? 'active' : ''}`} onClick={() => setVistaNike('tabla')}>📋 Tabla</button>
              <button className={`view-btn ${vistaNike === 'cards' ? 'active' : ''}`} onClick={() => setVistaNike('cards')}>🃏 Cards</button>
              <button className={`view-btn ${vistaNike === 'grafico' ? 'active' : ''}`} onClick={() => setVistaNike('grafico')}>📊 Análisis</button>
            </div>
          </div>
        </div>

        {/* KPIs */}
        <div className="kpi-grid">
          <div className="kpi interactive-kpi">
            <div className="kpi-header">
              <h3>Backlog</h3>
              <span className="kpi-icon">📋</span>
            </div>
            <p>{backlog.toLocaleString()}</p>
            <div className="kpi-footer">
              <span className="trend">▼ 0%</span>
              <span className="period">Piezas pendientes</span>
            </div>
          </div>

          <div className="kpi interactive-kpi">
            <div className="kpi-header">
              <h3>Plan</h3>
              <span className="kpi-icon">📅</span>
            </div>
            <p>{plan.toLocaleString()}</p>
            <div className="kpi-footer">
              <span className="trend positive">▲ 0%</span>
              <span className="period">Total planificado</span>
            </div>
          </div>

          <div className="kpi interactive-kpi">
            <div className="kpi-header">
              <h3>Pull</h3>
              <span className="kpi-icon">⚡</span>
            </div>
            <p>{pull.toLocaleString()}</p>
            <div className="kpi-footer">
              <span className="trend positive">▲ 0%</span>
              <span className="period">En proceso</span>
            </div>
          </div>

          <div className="kpi interactive-kpi">
            <div className="kpi-header">
              <h3>Total</h3>
              <span className="kpi-icon">📊</span>
            </div>
            <p>{total.toLocaleString()}</p>
            <div className="kpi-footer">
              <span className="trend">▼ 0%</span>
              <span className="period">Backlog + Plan + Pull</span>
            </div>
          </div>
        </div>

        {/* FILTROS */}
        <div className="nike-filters">
          <div className="search-box">
            <input
              type="text"
              placeholder="🔍 Buscar lote..."
              value={busquedaLote}
              onChange={(e) => setBusquedaLote(e.target.value)}
              className="search-input"
            />
          </div>
          <div className="filter-options">
            <select className="filter-select" onChange={(e) => setFiltroArea(e.target.value)}>
              <option value="todas">Todas las áreas</option>
              <option value="Sublimado">🔥 Sublimado</option>
              <option value="Preparación">⚡ Preparación</option>
              <option value="Logística">🚚 Logística</option>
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
              <div className="empty-state">
                <div className="empty-icon">📭</div>
                <h3>No hay lotes</h3>
                <p>Importa un plan desde Excel</p>
              </div>
            ) : (
              <table className="lotes-table">
                <thead>
                  <tr>
                    <th>Lote</th>
                    <th>Área</th>
                    <th>Piezas</th>
                    <th>Fecha</th>
                    <th>Días</th>
                    <th>Backlog</th>
                    <th>Progreso</th>
                    <th>Eficiencia</th>
                    <th>Prioridad</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {lotesFiltrados.map((l, i) => (
                    <tr
                      key={i}
                      className={selectedLote === l.lote ? 'selected' : ''}
                      onClick={() => setSelectedLote(selectedLote === l.lote ? null : l.lote)}
                    >
                      <td><span className="lote-code">{l.lote}</span></td>
                      <td>{l.area}</td>
                      <td><strong>{l.piezas.toLocaleString()}</strong></td>
                      <td>{l.fecha}</td>
                      <td>
                        <div className="dias-container">
                          <span>{l.dias}d {l.horas}h</span>
                          <div className="severity-bar-container">
                            <div
                              className="severity-bar"
                              style={{ width: `${Math.min(100, (l.dias / 10) * 100)}%` }}
                            ></div>
                          </div>
                        </div>
                      </td>
                      <td>{l.backlog}</td>
                      <td>
                        <div className="progress-cell">
                          <div className="progress-bar-small">
                            <div
                              className="progress-fill-small"
                              style={{
                                width: `${l.progreso}%`,
                                background: l.progreso >= 80 ? '#10b981' : l.progreso >= 50 ? '#f59e0b' : '#ef4444'
                              }}
                            ></div>
                          </div>
                          <span>{l.progreso}%</span>
                        </div>
                      </td>
                      <td>
                        <span className={`eficiencia-badge ${l.eficiencia > 90 ? 'alta' : l.eficiencia > 80 ? 'media' : 'baja'}`}>
                          {l.eficiencia}%
                        </span>
                      </td>
                      <td>
                        <span className={`priority-${l.prioridad.toLowerCase()}`}>
                          {l.prioridad}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${l.estado.includes('Grave') ? 'grave' : l.estado.includes('Medio') ? 'medio' : ''}`}
                          style={l.estado === 'Bueno' ? { background: '#d1fae5', color: '#065f46' } : {}}>
                          {l.estado}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* BOTONES DE ACCIÓN */}
        <div className="action-buttons">
          <button className="action-button">
            <span className="action-icon">🔄</span>
            <span>Actualizar</span>
          </button>
          <button className="action-button">
            <span className="action-icon">📤</span>
            <span>Exportar</span>
          </button>
          <button className="action-button primary">
            <span className="action-icon">💾</span>
            <span>SAVE</span>
          </button>
        </div>
      </div>

      {/* MODAL DETALLE LOTE */}
      {selectedLote && (
        <div className="modal-overlay" onClick={() => setSelectedLote(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h3>📋 Detalles del Lote {selectedLote}</h3>
            <div className="modal-details">
              {(() => {
                const l = lotes.find(lote => lote.lote === selectedLote);
                if (!l) return <p>Lote no encontrado</p>;
                return (
                  <>
                    <p><strong>Cliente:</strong> {l.cliente}</p>
                    <p><strong>Área:</strong> {l.area}</p>
                    <p><strong>Piezas:</strong> {l.piezas.toLocaleString()}</p>
                    <p><strong>Progreso:</strong> {l.progreso}%</p>
                    <p><strong>Eficiencia:</strong> {l.eficiencia}%</p>
                    <p><strong>Prioridad:</strong> {l.prioridad}</p>
                    <p><strong>Estado:</strong> {l.estado}</p>
                    <p><strong>Backlog:</strong> {l.backlog}</p>
                  </>
                );
              })()}
            </div>
            <button className="modal-close" onClick={() => setSelectedLote(null)}>Cerrar</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default PlanSemanal;