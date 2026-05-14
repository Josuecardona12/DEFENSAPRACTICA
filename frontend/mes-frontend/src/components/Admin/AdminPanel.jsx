import React, { useState, useEffect, useCallback } from 'react';
import './AdminPanel.css';

// ============================================
// DATOS DEMO
// ============================================
const AREAS = [
  { id: 'sublimado', nombre: 'Sublimado', icono: '🖨️', color: '#3b82f6' },
  { id: 'plotter', nombre: 'Plotter', icono: '✂️', color: '#10b981' },
  { id: 'rh', nombre: 'RH', icono: '👥', color: '#ef4444' },
  { id: 'diseno', nombre: 'Diseño', icono: '🎨', color: '#8b5cf6' },
  { id: 'calidad', nombre: 'Calidad', icono: '✅', color: '#22c55e' }
];

const TIPOS_PERSONAL = [
  { id: 'operadores', nombre: 'Operadores', icono: '🔧' },
  { id: 'supervisores', nombre: 'Supervisores', icono: '👔' }
];

const DEMO_PERSONAL = {
  sublimado: {
    operadores: [
      { id: 1, codigo: 'OP-001', nombre: 'Carlos Mendoza', email: 'carlos@tegra.com', turno: 'Matutino', especialidad: 'Sublimación Textil', experiencia: 5, created_at: '2025-01-15', color: '#3b82f6', avatar: 'CM' },
      { id: 2, codigo: 'OP-002', nombre: 'Ana Rodríguez', email: 'ana@tegra.com', turno: 'Vespertino', especialidad: 'Control de Calidad', experiencia: 3, created_at: '2025-03-20', color: '#10b981', avatar: 'AR' },
      { id: 3, codigo: 'OP-003', nombre: 'Luis Fernández', email: 'luis@tegra.com', turno: 'Nocturno', especialidad: 'Mantenimiento', experiencia: 8, created_at: '2024-06-10', color: '#f59e0b', avatar: 'LF' },
    ],
    supervisores: [
      { id: 10, codigo: 'SUP-001', nombre: 'Roberto Díaz', email: 'roberto@tegra.com', turno: 'Matutino', especialidad: 'Supervisión Sublimado', created_at: '2024-11-01', color: '#8b5cf6', avatar: 'RD' },
      { id: 11, codigo: 'SUP-002', nombre: 'Patricia Gómez', email: 'patricia@tegra.com', turno: 'Vespertino', especialidad: 'Supervisión General', created_at: '2025-02-14', color: '#ec4899', avatar: 'PG' },
    ]
  },
  plotter: {
    operadores: [
      { id: 4, codigo: 'OP-004', nombre: 'María Torres', email: 'maria@tegra.com', turno: 'Matutino', especialidad: 'Corte Plotter', experiencia: 6, created_at: '2024-09-05', color: '#f97316', avatar: 'MT' },
      { id: 5, codigo: 'OP-005', nombre: 'Jorge Ramírez', email: 'jorge@tegra.com', turno: 'Vespertino', especialidad: 'Plotter Digital', experiencia: 4, created_at: '2025-04-18', color: '#14b8a6', avatar: 'JR' },
    ],
    supervisores: [
      { id: 12, codigo: 'SUP-003', nombre: 'Fernando López', email: 'fernando@tegra.com', turno: 'Matutino', especialidad: 'Supervisión Plotter', created_at: '2024-08-22', color: '#6366f1', avatar: 'FL' },
    ]
  },
  rh: {
    operadores: [
      { id: 6, codigo: 'OP-006', nombre: 'Sofía Herrera', email: 'sofia@tegra.com', turno: 'Matutino', especialidad: 'Administración RH', experiencia: 7, created_at: '2024-05-30', color: '#d946ef', avatar: 'SH' },
    ],
    supervisores: [
      { id: 13, codigo: 'SUP-004', nombre: 'Daniel Ruiz', email: 'daniel@tegra.com', turno: 'Matutino', especialidad: 'Jefe RH', created_at: '2024-04-15', color: '#0ea5e9', avatar: 'DR' },
    ]
  },
  diseno: {
    operadores: [
      { id: 7, codigo: 'OP-007', nombre: 'Valentina Mora', email: 'valentina@tegra.com', turno: 'Matutino', especialidad: 'Diseño Gráfico', experiencia: 4, created_at: '2025-01-28', color: '#f43f5e', avatar: 'VM' },
      { id: 8, codigo: 'OP-008', nombre: 'Andrés Navarro', email: 'andres@tegra.com', turno: 'Vespertino', especialidad: 'Ilustración Digital', experiencia: 2, created_at: '2025-05-10', color: '#8b5cf6', avatar: 'AN' },
    ],
    supervisores: [
      { id: 14, codigo: 'SUP-005', nombre: 'Laura Vargas', email: 'laura@tegra.com', turno: 'Matutino', especialidad: 'Dirección de Arte', created_at: '2024-10-08', color: '#a855f7', avatar: 'LV' },
    ]
  },
  calidad: {
    operadores: [
      { id: 9, codigo: 'OP-009', nombre: 'Ricardo Castro', email: 'ricardo@tegra.com', turno: 'Matutino', especialidad: 'Control de Calidad', experiencia: 5, created_at: '2024-07-12', color: '#06b6d4', avatar: 'RC' },
    ],
    supervisores: [
      { id: 15, codigo: 'SUP-006', nombre: 'Elena Sánchez', email: 'elena@tegra.com', turno: 'Vespertino', especialidad: 'Supervisión Calidad', created_at: '2024-12-01', color: '#10b981', avatar: 'ES' },
    ]
  }
};

const AdminPanel = () => {
  const [auth, setAuth] = useState(() => {
    const saved = localStorage.getItem('adminAuthDemo');
    return saved ? JSON.parse(saved) : { autenticado: false };
  });
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [areaSeleccionada, setAreaSeleccionada] = useState('sublimado');
  const [tipoSeleccionado, setTipoSeleccionado] = useState('operadores');
  const [personal, setPersonal] = useState([]);
  const [mostrarResumen, setMostrarResumen] = useState(false);
  const [modalAgregar, setModalAgregar] = useState(false);
  const [nuevoPersonal, setNuevoPersonal] = useState({
    codigo: '', nombre: '', email: '', turno: 'Matutino',
    especialidad: '', experiencia: 0, password: ''
  });
  const [notificacion, setNotificacion] = useState(null);

  // ================ CARGA DE DATOS ================
  const cargarPersonal = useCallback(() => {
    setLoading(true);
    setTimeout(() => {
      const datos = DEMO_PERSONAL[areaSeleccionada]?.[tipoSeleccionado] || [];
      setPersonal(datos);
      setLoading(false);
    }, 300);
  }, [areaSeleccionada, tipoSeleccionado]);

  const cargarResumen = useCallback(() => {
    const resumen = {};
    Object.entries(DEMO_PERSONAL).forEach(([area, datos]) => {
      resumen[area] = {
        operadores: datos.operadores || [],
        supervisores: datos.supervisores || []
      };
    });
    return resumen;
  }, []);

  // ================ LOGIN ================
  const handleLogin = () => {
    if (!password.trim()) { setError('Ingrese la contraseña'); return; }
    setLoading(true);
    setError('');
    
    setTimeout(() => {
      if (password === 'TEGRA2026' || password === 'admin' || password === 'demo') {
        const authData = { autenticado: true };
        setAuth(authData);
        localStorage.setItem('adminAuthDemo', JSON.stringify(authData));
        setPassword('');
        mostrarNotificacion('✅ Acceso concedido - MODO DEMO', 'success');
      } else {
        setError('❌ Contraseña incorrecta. Usa: TEGRA2026, admin o demo');
      }
      setLoading(false);
    }, 500);
  };

  const handleLogout = () => {
    localStorage.removeItem('adminAuthDemo');
    setAuth({ autenticado: false });
    setPersonal([]);
    setMostrarResumen(false);
  };

  // ================ AGREGAR ================
  const handleAgregar = () => {
    if (!nuevoPersonal.codigo || !nuevoPersonal.nombre) {
      mostrarNotificacion('❌ Código y nombre son requeridos', 'error');
      return;
    }
    
    setLoading(true);
    setTimeout(() => {
      const nuevo = {
        id: Date.now(),
        codigo: nuevoPersonal.codigo.toUpperCase(),
        nombre: nuevoPersonal.nombre,
        email: nuevoPersonal.email || '-',
        turno: nuevoPersonal.turno,
        especialidad: nuevoPersonal.especialidad || '-',
        experiencia: tipoSeleccionado === 'operadores' ? nuevoPersonal.experiencia : undefined,
        created_at: new Date().toISOString().split('T')[0],
        color: `#${Math.floor(Math.random()*16777215).toString(16)}`,
        avatar: nuevoPersonal.nombre.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()
      };
      
      if (!DEMO_PERSONAL[areaSeleccionada]) DEMO_PERSONAL[areaSeleccionada] = {};
      if (!DEMO_PERSONAL[areaSeleccionada][tipoSeleccionado]) DEMO_PERSONAL[areaSeleccionada][tipoSeleccionado] = [];
      DEMO_PERSONAL[areaSeleccionada][tipoSeleccionado].push(nuevo);
      
      cargarPersonal();
      setModalAgregar(false);
      setNuevoPersonal({
        codigo: '', nombre: '', email: '', turno: 'Matutino',
        especialidad: '', experiencia: 0, password: ''
      });
      mostrarNotificacion(`✅ ${nuevoPersonal.nombre} agregado exitosamente`, 'success');
      setLoading(false);
    }, 400);
  };

  // ================ ELIMINAR ================
  const handleEliminar = (id) => {
    if (!window.confirm('¿Eliminar este registro permanentemente?')) return;
    
    setLoading(true);
    setTimeout(() => {
      if (DEMO_PERSONAL[areaSeleccionada]?.[tipoSeleccionado]) {
        DEMO_PERSONAL[areaSeleccionada][tipoSeleccionado] = 
          DEMO_PERSONAL[areaSeleccionada][tipoSeleccionado].filter(p => p.id !== id);
      }
      cargarPersonal();
      mostrarNotificacion('🗑️ Registro eliminado', 'info');
      setLoading(false);
    }, 300);
  };

  // ================ UTILIDADES ================
  const mostrarNotificacion = (mensaje, tipo = 'info') => {
    setNotificacion({ mensaje, tipo });
    setTimeout(() => setNotificacion(null), 3000);
  };

  // ================ EFECTOS ================
  useEffect(() => {
    if (auth.autenticado) cargarPersonal();
  }, [auth.autenticado, areaSeleccionada, tipoSeleccionado, cargarPersonal]);

  // ================ LOGIN SCREEN ================
  if (!auth.autenticado) {
    return (
      <div style={{
        minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: '#f8fafc', fontFamily: "'Inter', system-ui, sans-serif", padding: '20px'
      }}>
        <div style={{
          background: 'white', borderRadius: '24px', padding: '40px', maxWidth: '440px',
          width: '100%', textAlign: 'center', boxShadow: '0 20px 60px rgba(0,0,0,0.1)'
        }}>
          <div style={{ fontSize: '56px', marginBottom: '16px' }}>👑</div>
          <h1 style={{ fontSize: '24px', fontWeight: 800, marginBottom: '8px' }}>Panel de Administración</h1>
          <p style={{ color: '#94a3b8', marginBottom: '24px', fontSize: '14px' }}>Gestión de Personal - Todas las Áreas</p>
          
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
            placeholder="Contraseña de administrador"
            autoFocus
            style={{
              width: '100%', padding: '14px 20px', borderRadius: '12px',
              border: '2px solid #e2e8f0', fontSize: '16px', textAlign: 'center',
              outline: 'none', marginBottom: '12px'
            }}
          />
          
          {error && (
            <div style={{ padding: '10px', borderRadius: '10px', background: '#fee2e2', color: '#991b1b', fontWeight: 600, fontSize: '13px', marginBottom: '12px' }}>
              {error}
            </div>
          )}
          
          <button
            onClick={handleLogin}
            disabled={loading}
            style={{
              width: '100%', padding: '14px', borderRadius: '12px',
              border: 'none', cursor: 'pointer', fontWeight: 700, fontSize: '16px',
              background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', color: 'white',
              transition: 'all 0.2s', marginBottom: '16px'
            }}
          >
            {loading ? '⏳ Verificando...' : '🔓 Acceder al Panel'}
          </button>
          
          <div style={{ background: '#f8fafc', borderRadius: '10px', padding: '12px', fontSize: '12px', color: '#64748b' }}>
            <strong>🎮 DEMO:</strong> Contraseñas: <code>TEGRA2026</code>, <code>admin</code>, <code>demo</code>
          </div>
        </div>
      </div>
    );
  }

  const resumen = cargarResumen();

  // ================ DASHBOARD ================
  return (
    <div style={{ fontFamily: "'Inter', system-ui, sans-serif", color: '#1e293b' }}>
      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }
        
        .header-row { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; margin-bottom: 20px; background: white; border-radius: 16px; padding: 16px 20px; border: 1px solid #e2e8f0; }
        .btn { padding: 10px 18px; border-radius: 10px; border: 1px solid #e2e8f0; cursor: pointer; font-weight: 600; font-size: 13px; transition: all 0.2s; background: white; display: flex; align-items: center; gap: 6px; }
        .btn:hover { background: #f1f5f9; }
        .btn-primary { background: linear-gradient(135deg, #6366f1, #8b5cf6); color: white; border: none; }
        .btn-danger { background: #fee2e2; color: #ef4444; border-color: #fecaca; }
        .btn-danger:hover { background: #fecaca; }
        .btn-delete { padding: 6px 10px; border: none; border-radius: 8px; cursor: pointer; background: #fee2e2; color: #ef4444; font-size: 15px; }
        .btn-delete:hover { background: #fecaca; }
        
        .controls-row { display: flex; gap: 10px; margin-bottom: 16px; flex-wrap: wrap; align-items: center; }
        .area-btn, .tipo-btn { padding: 10px 18px; border-radius: 10px; border: 2px solid #e2e8f0; cursor: pointer; font-weight: 600; font-size: 13px; background: white; transition: all 0.2s; display: flex; align-items: center; gap: 6px; }
        .area-btn.active { border-color: var(--area-color); background: color-mix(in srgb, var(--area-color) 10%, white); color: var(--area-color); }
        .tipo-btn.active { background: #6366f1; color: white; border-color: #6366f1; }
        
        .resumen-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; margin-bottom: 20px; }
        .resumen-card { background: white; border-radius: 12px; padding: 16px; border: 1px solid #e2e8f0; border-top: 3px solid #6366f1; }
        .resumen-header { display: flex; align-items: center; gap: 6px; font-weight: 700; margin-bottom: 8px; }
        .resumen-stats { display: flex; gap: 12px; font-size: 12px; }
        .resumen-stat { text-align: center; }
        .stat-val { font-size: 20px; font-weight: 800; display: block; }
        .stat-lbl { font-size: 10px; color: #94a3b8; }
        
        table { width: 100%; border-collapse: collapse; background: white; border-radius: 14px; overflow: hidden; border: 1px solid #e2e8f0; font-size: 13px; }
        th { text-align: left; padding: 14px 12px; background: #f8fafc; border-bottom: 2px solid #e2e8f0; color: #64748b; font-size: 11px; text-transform: uppercase; font-weight: 600; }
        td { padding: 12px; border-bottom: 1px solid #f1f5f9; }
        tr:hover td { background: #f8fafc; }
        .codigo-td { font-weight: 700; color: #6366f1; }
        .nombre-td { display: flex; align-items: center; gap: 8px; }
        .avatar-td { width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-weight: 700; font-size: 12px; flex-shrink: 0; }
        .turno-badge { padding: 3px 10px; border-radius: 10px; font-size: 11px; font-weight: 600; background: #f1f5f9; }
        
        .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 2000; backdrop-filter: blur(4px); }
        .modal-box { background: white; border-radius: 20px; padding: 28px; max-width: 480px; width: 90%; max-height: 80vh; overflow-y: auto; position: relative; }
        .modal-close-btn { position: absolute; top: 12px; right: 12px; width: 32px; height: 32px; border-radius: 50%; border: none; cursor: pointer; background: #e2e8f0; font-size: 16px; }
        .form-group { margin-bottom: 12px; }
        .form-group label { display: block; font-size: 11px; font-weight: 600; color: #64748b; margin-bottom: 4px; text-transform: uppercase; }
        .form-group input, .form-group select { width: 100%; padding: 10px 14px; border-radius: 8px; border: 1px solid #e2e8f0; font-size: 14px; outline: none; }
        .form-group input:focus, .form-group select:focus { border-color: #6366f1; }
        .form-group small { font-size: 10px; color: #94a3b8; display: block; margin-top: 3px; }
        .modal-actions { display: flex; gap: 10px; justify-content: flex-end; margin-top: 16px; }
        
        .toast { position: fixed; top: 80px; right: 20px; z-index: 2500; padding: 14px 24px; border-radius: 30px; font-weight: 600; font-size: 14px; box-shadow: 0 8px 30px rgba(0,0,0,0.15); animation: slideIn 0.3s ease; display: flex; align-items: center; gap: 8px; color: white; }
        .toast.success { background: #10b981; } .toast.error { background: #ef4444; } .toast.info { background: #6366f1; }
        @keyframes slideIn { from { transform: translateX(100px); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
        
        @media (max-width: 768px) { .controls-row { flex-direction: column; } }
      `}</style>

      {/* TOAST */}
      {notificacion && (
        <div className={`toast ${notificacion.tipo}`}>
          <span>{notificacion.tipo === 'success' ? '✅' : notificacion.tipo === 'error' ? '❌' : 'ℹ️'}</span>
          <span>{notificacion.mensaje}</span>
        </div>
      )}

      {/* HEADER */}
      <div className="header-row">
        <div>
          <h1 style={{ fontSize: '22px', fontWeight: 800 }}>👑 Panel de Administración</h1>
          <p style={{ fontSize: '12px', color: '#94a3b8' }}>Gestión de Personal · MODO DEMO</p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button className="btn" onClick={() => setMostrarResumen(!mostrarResumen)}>
            📊 {mostrarResumen ? 'Ocultar Resumen' : 'Ver Resumen'}
          </button>
          <button className="btn btn-danger" onClick={handleLogout}>🚪 Cerrar Sesión</button>
        </div>
      </div>

      {/* RESUMEN */}
      {mostrarResumen && (
        <div className="resumen-grid">
          {Object.entries(resumen).map(([area, datos]) => {
            const areaInfo = AREAS.find(a => a.id === area);
            return (
              <div key={area} className="resumen-card" style={{ borderTopColor: areaInfo?.color || '#6366f1' }}>
                <div className="resumen-header">
                  <span>{areaInfo?.icono || '📌'}</span>
                  <span>{areaInfo?.nombre || area}</span>
                </div>
                <div className="resumen-stats">
                  <div className="resumen-stat">
                    <span className="stat-val">{datos.operadores?.length || 0}</span>
                    <span className="stat-lbl">Operadores</span>
                  </div>
                  <div className="resumen-stat">
                    <span className="stat-val">{datos.supervisores?.length || 0}</span>
                    <span className="stat-lbl">Supervisores</span>
                  </div>
                  <div className="resumen-stat">
                    <span className="stat-val">{(datos.operadores?.length || 0) + (datos.supervisores?.length || 0)}</span>
                    <span className="stat-lbl">Total</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CONTROLES */}
      <div className="controls-row">
        {AREAS.map(area => (
          <button
            key={area.id}
            className={`area-btn ${areaSeleccionada === area.id ? 'active' : ''}`}
            style={{ '--area-color': area.color }}
            onClick={() => setAreaSeleccionada(area.id)}
          >
            <span>{area.icono}</span>
            <span>{area.nombre}</span>
          </button>
        ))}
        
        <div style={{ width: '1px', height: '30px', background: '#e2e8f0', margin: '0 8px' }} />
        
        {TIPOS_PERSONAL.map(tipo => (
          <button
            key={tipo.id}
            className={`tipo-btn ${tipoSeleccionado === tipo.id ? 'active' : ''}`}
            onClick={() => setTipoSeleccionado(tipo.id)}
          >
            <span>{tipo.icono}</span>
            <span>{tipo.nombre}</span>
          </button>
        ))}
        
        <button className="btn btn-primary" onClick={() => setModalAgregar(true)} style={{ marginLeft: 'auto' }}>
          ➕ Agregar {tipoSeleccionado === 'operadores' ? 'Operador' : 'Supervisor'}
        </button>
      </div>

      {/* TABLA */}
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Código</th>
            <th>Nombre</th>
            <th>Email</th>
            <th>Turno</th>
            <th>Especialidad</th>
            {tipoSeleccionado === 'operadores' && <th>Experiencia</th>}
            <th>Fecha Registro</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr><td colSpan="9" style={{ textAlign: 'center', padding: '30px', color: '#94a3b8' }}>⏳ Cargando personal...</td></tr>
          ) : personal.length === 0 ? (
            <tr><td colSpan="9" style={{ textAlign: 'center', padding: '30px', color: '#94a3b8' }}>📭 No hay registros en esta categoría</td></tr>
          ) : (
            personal.map(item => (
              <tr key={item.id}>
                <td>{item.id}</td>
                <td className="codigo-td">{item.codigo}</td>
                <td>
                  <div className="nombre-td">
                    <div className="avatar-td" style={{ background: item.color || '#6366f1' }}>{item.avatar}</div>
                    {item.nombre}
                  </div>
                </td>
                <td>{item.email || '-'}</td>
                <td><span className="turno-badge">{item.turno || 'Matutino'}</span></td>
                <td>{item.especialidad || '-'}</td>
                {tipoSeleccionado === 'operadores' && <td>{item.experiencia || 0} años</td>}
                <td>{item.created_at ? new Date(item.created_at).toLocaleDateString() : '-'}</td>
                <td>
                  <button className="btn-delete" onClick={() => handleEliminar(item.id)} title="Eliminar">🗑️</button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      {/* MODAL AGREGAR */}
      {modalAgregar && (
        <div className="modal-overlay" onClick={() => setModalAgregar(false)}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <button className="modal-close-btn" onClick={() => setModalAgregar(false)}>✕</button>
            <h2 style={{ fontSize: '18px', marginBottom: '16px' }}>
              ➕ Agregar {tipoSeleccionado === 'operadores' ? 'Operador' : 'Supervisor'} en {AREAS.find(a => a.id === areaSeleccionada)?.nombre}
            </h2>
            
            <div className="form-group">
              <label>Código *</label>
              <input type="text" placeholder="Ej: OPE001" value={nuevoPersonal.codigo}
                onChange={e => setNuevoPersonal({...nuevoPersonal, codigo: e.target.value.toUpperCase()})} />
              <small>Este código será usado para el login por carnet</small>
            </div>
            
            <div className="form-group">
              <label>Nombre completo *</label>
              <input type="text" placeholder="Nombre completo" value={nuevoPersonal.nombre}
                onChange={e => setNuevoPersonal({...nuevoPersonal, nombre: e.target.value})} />
            </div>
            
            <div className="form-group">
              <label>Email</label>
              <input type="email" placeholder="correo@empresa.com" value={nuevoPersonal.email}
                onChange={e => setNuevoPersonal({...nuevoPersonal, email: e.target.value})} />
            </div>
            
            <div className="form-group">
              <label>Turno</label>
              <select value={nuevoPersonal.turno} onChange={e => setNuevoPersonal({...nuevoPersonal, turno: e.target.value})}>
                <option value="Matutino">🌅 Matutino (06:00-14:00)</option>
                <option value="Vespertino">☀️ Vespertino (14:00-22:00)</option>
                <option value="Nocturno">🌙 Nocturno (22:00-06:00)</option>
              </select>
            </div>
            
            <div className="form-group">
              <label>Especialidad</label>
              <input type="text" placeholder="Ej: Sublimado, Plotter, Diseño" value={nuevoPersonal.especialidad}
                onChange={e => setNuevoPersonal({...nuevoPersonal, especialidad: e.target.value})} />
            </div>
            
            {tipoSeleccionado === 'operadores' && (
              <div className="form-group">
                <label>Años de experiencia</label>
                <input type="number" min="0" max="50" value={nuevoPersonal.experiencia}
                  onChange={e => setNuevoPersonal({...nuevoPersonal, experiencia: parseInt(e.target.value) || 0})} />
              </div>
            )}
            
            <div className="modal-actions">
              <button className="btn" onClick={() => setModalAgregar(false)}>Cancelar</button>
              <button className="btn btn-primary" onClick={handleAgregar} disabled={loading}>
                {loading ? 'Guardando...' : '✅ Guardar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPanel;