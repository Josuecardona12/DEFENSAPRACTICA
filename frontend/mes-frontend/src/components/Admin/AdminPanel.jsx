import React, { useState, useEffect, useCallback } from 'react';
import './AdminPanel.css';

const API_URL = 'http://localhost:5001/api';

const AREAS = [
  { id: 'sublimado', nombre: 'Sublimado', icono: '🖨️', color: '#3b82f6' },
  { id: 'plotter', nombre: 'Plotter', icono: '🖨️', color: '#10b981' },
  { id: 'rh', nombre: 'RH', icono: '👥', color: '#ef4444' },
  { id: 'diseno', nombre: 'Diseño', icono: '🎨', color: '#8b5cf6' },
  { id: 'calidad', nombre: 'Calidad', icono: '✅', color: '#22c55e' }
];

const TIPOS_PERSONAL = [
  { id: 'operadores', nombre: 'Operadores', icono: '🔧' },
  { id: 'supervisores', nombre: 'Supervisores', icono: '👔' }
];

const AdminPanel = () => {
  const [auth, setAuth] = useState(() => {
    const saved = localStorage.getItem('adminAuth');
    return saved ? JSON.parse(saved) : { autenticado: false, token: null };
  });
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [areaSeleccionada, setAreaSeleccionada] = useState('sublimado');
  const [tipoSeleccionado, setTipoSeleccionado] = useState('operadores');
  const [personal, setPersonal] = useState([]);
  const [resumen, setResumen] = useState(null);
  const [modalAgregar, setModalAgregar] = useState(false);
  const [nuevoPersonal, setNuevoPersonal] = useState({
    codigo: '',
    nombre: '',
    email: '',
    turno: 'Matutino',
    especialidad: '',
    experiencia: 0,
    password: ''
  });
  const [mostrarResumen, setMostrarResumen] = useState(false);

  const fetchAPI = useCallback(async (url, options = {}) => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(url, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${auth.token}`,
          ...options.headers
        },
        signal: controller.signal
      });
      clearTimeout(timeoutId);
      
      if (response.status === 401) {
        localStorage.removeItem('adminAuth');
        setAuth({ autenticado: false, token: null });
        throw new Error('Sesión expirada');
      }
      
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (error) {
      clearTimeout(timeoutId);
      throw error;
    }
  }, [auth.token]);

  const cargarPersonal = useCallback(async () => {
    if (!auth.token) return;
    setLoading(true);
    try {
      const data = await fetchAPI(`${API_URL}/admin/${areaSeleccionada}/${tipoSeleccionado}`);
      setPersonal(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Error cargando personal:', error);
      setPersonal([]);
    } finally {
      setLoading(false);
    }
  }, [auth.token, areaSeleccionada, tipoSeleccionado, fetchAPI]);

  const cargarResumen = useCallback(async () => {
    if (!auth.token) return;
    try {
      const data = await fetchAPI(`${API_URL}/admin/personal/resumen`);
      if (data.success) setResumen(data.resumen);
    } catch (error) {
      console.error('Error cargando resumen:', error);
    }
  }, [auth.token, fetchAPI]);

  const handleLogin = async () => {
    if (!password.trim()) {
      setError('Ingrese la contraseña');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`${API_URL}/auth/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });
      const data = await response.json();
      
      if (data.success) {
        setAuth({ autenticado: true, token: data.token });
        localStorage.setItem('adminAuth', JSON.stringify({ autenticado: true, token: data.token }));
        await cargarResumen();
        setPassword('');
      } else {
        setError(data.message || 'Contraseña incorrecta');
      }
    } catch (error) {
      setError('Error de conexión con el servidor');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('adminAuth');
    setAuth({ autenticado: false, token: null });
    setPersonal([]);
    setResumen(null);
    setMostrarResumen(false);
  };

  const handleAgregar = async () => {
    if (!nuevoPersonal.codigo || !nuevoPersonal.nombre) {
      alert('❌ Código y nombre son requeridos');
      return;
    }
    
    setLoading(true);
    try {
      await fetchAPI(`${API_URL}/admin/${areaSeleccionada}/${tipoSeleccionado}`, {
        method: 'POST',
        body: JSON.stringify(nuevoPersonal)
      });
      
      await cargarPersonal();
      setModalAgregar(false);
      setNuevoPersonal({
        codigo: '',
        nombre: '',
        email: '',
        turno: 'Matutino',
        especialidad: '',
        experiencia: 0,
        password: ''
      });
      await cargarResumen();
      
    } catch (error) {
      alert('❌ Error al agregar: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleEliminar = async (id) => {
    if (!window.confirm('¿Eliminar este registro permanentemente?')) return;
    
    setLoading(true);
    try {
      await fetchAPI(`${API_URL}/admin/${areaSeleccionada}/${tipoSeleccionado}/${id}`, { 
        method: 'DELETE' 
      });
      await cargarPersonal();
      await cargarResumen();
    } catch (error) {
      alert('❌ Error al eliminar: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (auth.autenticado) {
      cargarPersonal();
    }
  }, [auth.autenticado, areaSeleccionada, tipoSeleccionado, cargarPersonal]);

  if (!auth.autenticado) {
    return (
      <div className="admin-login">
        <div className="admin-login-card">
          <div className="admin-login-icon">👑</div>
          <h1>Panel de Administración</h1>
          <p>Gestión de Personal - Todas las Áreas</p>
          <input
            type="password"
            className="admin-login-input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleLogin()}
            placeholder="Contraseña de administrador"
            autoFocus
          />
          {error && <div className="admin-login-error">{error}</div>}
          <button className="admin-login-btn" onClick={handleLogin} disabled={loading}>
            {loading ? '⏳ Verificando...' : '🔓 Acceder al Panel'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-panel">
      <header className="admin-header">
        <div className="admin-logo">
          <span className="admin-logo-icon">👑</span>
          <div>
            <h1>Panel de Administración</h1>
            <span className="admin-subtitle">Gestión de Personal - Todas las Áreas</span>
          </div>
        </div>
        <div className="admin-header-actions">
          <button 
            className="admin-btn-resumen" 
            onClick={() => { 
              setMostrarResumen(!mostrarResumen); 
              if (!mostrarResumen) cargarResumen(); 
            }}
          >
            📊 {mostrarResumen ? 'Ocultar Resumen' : 'Ver Resumen'}
          </button>
          <button className="admin-logout-btn" onClick={handleLogout}>
            🚪 Cerrar Sesión
          </button>
        </div>
      </header>

      {mostrarResumen && resumen && (
        <div className="admin-resumen">
          <h2>📊 Resumen de Personal por Área</h2>
          <div className="resumen-grid">
            {Object.entries(resumen).map(([area, datos]) => {
              const areaInfo = AREAS.find(a => a.id === area);
              return (
                <div key={area} className="resumen-card" style={{ borderTopColor: areaInfo?.color || '#6366f1' }}>
                  <div className="resumen-header">
                    <span className="resumen-icon">{areaInfo?.icono || '📌'}</span>
                    <span className="resumen-nombre">{areaInfo?.nombre || area}</span>
                  </div>
                  <div className="resumen-stats">
                    <div className="resumen-stat">
                      <span className="stat-value">{datos.operadores?.length || 0}</span>
                      <span className="stat-label">Operadores</span>
                    </div>
                    <div className="resumen-stat">
                      <span className="stat-value">{datos.supervisores?.length || 0}</span>
                      <span className="stat-label">Supervisores</span>
                    </div>
                    <div className="resumen-stat">
                      <span className="stat-value">{(datos.operadores?.length || 0) + (datos.supervisores?.length || 0)}</span>
                      <span className="stat-label">Total</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="admin-controls">
        <div className="admin-areas">
          {AREAS.map(area => (
            <button
              key={area.id}
              className={`admin-area-btn ${areaSeleccionada === area.id ? 'active' : ''}`}
              style={{ '--area-color': area.color }}
              onClick={() => setAreaSeleccionada(area.id)}
            >
              <span>{area.icono}</span>
              <span>{area.nombre}</span>
            </button>
          ))}
        </div>

        <div className="admin-tipos">
          {TIPOS_PERSONAL.map(tipo => (
            <button
              key={tipo.id}
              className={`admin-tipo-btn ${tipoSeleccionado === tipo.id ? 'active' : ''}`}
              onClick={() => setTipoSeleccionado(tipo.id)}
            >
              <span>{tipo.icono}</span>
              <span>{tipo.nombre}</span>
            </button>
          ))}
        </div>

        <button className="admin-add-btn" onClick={() => setModalAgregar(true)}>
          ➕ Agregar {tipoSeleccionado === 'operadores' ? 'Operador' : 'Supervisor'}
        </button>
      </div>

      <div className="admin-table-container">
        <table className="admin-table">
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
              <tr><td colSpan="9" className="admin-loading">⏳ Cargando personal...</td></tr>
            ) : personal.length === 0 ? (
              <tr><td colSpan="9" className="admin-empty">📭 No hay registros en esta categoría</td></tr>
            ) : (
              personal.map(item => (
                <tr key={item.id}>
                  <td>{item.id}</td>
                  <td><span className="admin-codigo">{item.codigo}</span></td>
                  <td>
                    <div className="admin-nombre">
                      <span className="admin-avatar" style={{ background: item.color || '#6366f1' }}>
                        {item.avatar || item.nombre?.charAt(0) || '?'}
                      </span>
                      {item.nombre}
                    </div>
                  </td>
                  <td>{item.email || '-'}</td>
                  <td><span className="admin-turno">{item.turno || 'Matutino'}</span></td>
                  <td>{item.especialidad || '-'}</td>
                  {tipoSeleccionado === 'operadores' && (
                    <td>{item.experiencia || 0} años</td>
                  )}
                  <td>{item.created_at ? new Date(item.created_at).toLocaleDateString() : '-'}</td>
                  <td>
                    <button className="admin-delete-btn" onClick={() => handleEliminar(item.id)} title="Eliminar">
                      🗑️
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {modalAgregar && (
        <div className="admin-modal-overlay" onClick={() => setModalAgregar(false)}>
          <div className="admin-modal" onClick={e => e.stopPropagation()}>
            <button className="admin-modal-close" onClick={() => setModalAgregar(false)}>✕</button>
            <h2>Agregar {tipoSeleccionado === 'operadores' ? 'Operador' : 'Supervisor'}</h2>
            
            <div className="admin-form">
              <div className="form-group">
                <label>Código *</label>
                <input 
                  type="text" 
                  placeholder="Ej: OPE001" 
                  value={nuevoPersonal.codigo} 
                  onChange={e => setNuevoPersonal({...nuevoPersonal, codigo: e.target.value.toUpperCase()})} 
                />
                <small>Este código será usado para el login por carnet</small>
              </div>
              
              <div className="form-group">
                <label>Nombre completo *</label>
                <input 
                  type="text" 
                  placeholder="Nombre completo" 
                  value={nuevoPersonal.nombre} 
                  onChange={e => setNuevoPersonal({...nuevoPersonal, nombre: e.target.value})} 
                />
              </div>
              
              <div className="form-group">
                <label>Email</label>
                <input 
                  type="email" 
                  placeholder="correo@empresa.com" 
                  value={nuevoPersonal.email} 
                  onChange={e => setNuevoPersonal({...nuevoPersonal, email: e.target.value})} 
                />
              </div>
              
              <div className="form-group">
                <label>Contraseña</label>
                <input 
                  type="password" 
                  placeholder="Contraseña para login" 
                  value={nuevoPersonal.password} 
                  onChange={e => setNuevoPersonal({...nuevoPersonal, password: e.target.value})} 
                />
                <small>Si se deja vacío, se usará el código como contraseña</small>
              </div>
              
              <div className="form-group">
                <label>Turno</label>
                <select 
                  value={nuevoPersonal.turno} 
                  onChange={e => setNuevoPersonal({...nuevoPersonal, turno: e.target.value})}
                >
                  <option value="Matutino">🌅 Matutino (06:00-14:00)</option>
                  <option value="Vespertino">☀️ Vespertino (14:00-22:00)</option>
                  <option value="Nocturno">🌙 Nocturno (22:00-06:00)</option>
                </select>
              </div>
              
              <div className="form-group">
                <label>Especialidad</label>
                <input 
                  type="text" 
                  placeholder="Ej: Sublimado, Plotter, Diseño Gráfico" 
                  value={nuevoPersonal.especialidad} 
                  onChange={e => setNuevoPersonal({...nuevoPersonal, especialidad: e.target.value})} 
                />
              </div>
              
              {tipoSeleccionado === 'operadores' && (
                <div className="form-group">
                  <label>Años de experiencia</label>
                  <input 
                    type="number" 
                    min="0" 
                    max="50" 
                    value={nuevoPersonal.experiencia} 
                    onChange={e => setNuevoPersonal({...nuevoPersonal, experiencia: parseInt(e.target.value) || 0})} 
                  />
                </div>
              )}
              
              <div className="admin-modal-actions">
                <button className="btn-cancelar" onClick={() => setModalAgregar(false)}>
                  Cancelar
                </button>
                <button className="btn-guardar" onClick={handleAgregar} disabled={loading}>
                  {loading ? 'Guardando...' : '✅ Guardar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPanel;