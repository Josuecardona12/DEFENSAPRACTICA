import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import './Login.css';

const Login = () => {
  const navigate = useNavigate();
  const [codigo, setCodigo] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [modoOscuro, setModoOscuro] = useState(false);
  const [usuarioInfo, setUsuarioInfo] = useState(null);
  const inputRef = useRef(null);

  const API_URL = 'http://localhost:5001/api';

  useEffect(() => {
    if (inputRef.current) inputRef.current.focus();
  }, []);

  useEffect(() => {
    const handleKeyPress = (e) => {
      if (e.key === 'Enter' && codigo.trim()) handleLogin();
    };
    window.addEventListener('keypress', handleKeyPress);
    return () => window.removeEventListener('keypress', handleKeyPress);
  }, [codigo]);

  useEffect(() => {
    const modoGuardado = localStorage.getItem('modoOscuroLogin') === 'true';
    setModoOscuro(modoGuardado);
  }, []);

  useEffect(() => {
    localStorage.setItem('modoOscuroLogin', modoOscuro);
  }, [modoOscuro]);

  // Función para determinar el rol basado en tipo + area
  const determinarRol = (usuario) => {
    const { tipo, area } = usuario;
    
    // Admin por código especial
    if (usuario.codigo === 'ADMIN' || usuario.codigo === 'ADM001') {
      return 'admin';
    }
    
    // Diseñador
    if (area === 'diseno' && tipo === 'disenador') {
      return 'disenador';
    }
    
    // Calidad (inspector o supervisor)
    if (area === 'calidad') {
      return 'calidad';
    }
    
    // Operador de producción (sublimado o plotter)
    if ((area === 'sublimado' || area === 'plotter') && tipo === 'operador') {
      return 'operador';
    }
    
    // Supervisor de producción
    if ((area === 'sublimado' || area === 'plotter') && tipo === 'supervisor') {
      return 'supervisor';
    }
    
    // RH
    if (area === 'rh') {
      return 'rh';
    }
    
    // Default
    return 'dashboard';
  };

  const handleLogin = async () => {
    if (!codigo.trim()) {
      setError('❌ Escanea o ingresa tu código de carnet');
      return;
    }

    setIsLoading(true);
    setError('');
    setUsuarioInfo(null);

    try {
      // Verificar si es admin
      if (codigo.toUpperCase() === 'ADMIN' || codigo.toUpperCase() === 'ADM001') {
        // Intentar login admin con contraseña por defecto
        const adminResponse = await fetch(`${API_URL}/auth/admin/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password: 'TEGRA2026' })
        });
        
        const adminData = await adminResponse.json();
        
        if (adminData.success) {
          const adminUser = {
            id: 0,
            codigo: 'ADMIN',
            nombre: 'Administrador',
            tipo: 'admin',
            area: 'admin',
            rol: 'admin',
            avatar: '👑',
            color: '#ef4444'
          };
          
          setUsuarioInfo(adminUser);
          localStorage.setItem('token', adminData.token);
          localStorage.setItem('usuario', JSON.stringify(adminUser));
          
          setTimeout(() => navigate('/dashboard'), 1500);
          return;
        }
      }

      // Login normal por código
      const response = await fetch(`${API_URL}/auth/login-by-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo: codigo.toUpperCase() })
      });

      const data = await response.json();

      if (data.success) {
        const usuario = data.usuario;
        const rol = determinarRol(usuario);
        
        // Agregar rol al objeto usuario
        usuario.rol = rol;
        
        setUsuarioInfo(usuario);
        
        localStorage.setItem('token', data.token || '');
        localStorage.setItem('usuario', JSON.stringify(usuario));

        setTimeout(() => {
          switch (rol) {
            case 'admin':
              navigate('/dashboard');
              break;
            case 'disenador':
              navigate('/buzon-diseno');
              break;
            case 'calidad':
              navigate('/calidad');
              break;
            case 'operador':
              navigate('/produccion');
              break;
            case 'supervisor':
              navigate('/supervisor');
              break;
            case 'rh':
              navigate('/rh');
              break;
            default:
              navigate('/dashboard');
          }
        }, 1500);
      } else {
        setError(data.message || '❌ Código de carnet inválido');
        setCodigo('');
        if (inputRef.current) inputRef.current.focus();
      }
    } catch (error) {
      console.error('Error:', error);
      setError('❌ Error de conexión con el servidor');
    } finally {
      setIsLoading(false);
    }
  };

  const limpiar = () => {
    setCodigo('');
    setError('');
    setUsuarioInfo(null);
    if (inputRef.current) inputRef.current.focus();
  };

  const getRolColor = (rol) => {
    const colores = {
      admin: '#ef4444',
      disenador: '#3b82f6',
      calidad: '#10b981',
      operador: '#06b6d4',
      supervisor: '#8b5cf6',
      rh: '#f59e0b',
      dashboard: '#6366f1'
    };
    return colores[rol?.toLowerCase()] || '#6366f1';
  };

  const getRolIcono = (rol) => {
    const iconos = {
      admin: '👑',
      disenador: '🎨',
      calidad: '✅',
      operador: '🔧',
      supervisor: '👔',
      rh: '👥',
      dashboard: '👤'
    };
    return iconos[rol?.toLowerCase()] || '👤';
  };

  const getRolNombre = (rol) => {
    const nombres = {
      admin: 'ADMINISTRADOR',
      disenador: 'DISEÑADOR',
      calidad: 'CALIDAD',
      operador: 'OPERADOR',
      supervisor: 'SUPERVISOR',
      rh: 'RH',
      dashboard: 'USUARIO'
    };
    return nombres[rol?.toLowerCase()] || rol?.toUpperCase() || 'USUARIO';
  };

  return (
    <div className={`login-ultra ${modoOscuro ? 'dark-mode' : ''}`}>
      <div className="login-background">
        <div className="gradient-orb orbe-1"></div>
        <div className="gradient-orb orbe-2"></div>
        <div className="gradient-orb orbe-3"></div>
        <div className="grid-overlay"></div>
        <div className="particles">
          {[...Array(50)].map((_, i) => (
            <div key={i} className="particle" style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 8}s`,
              animationDuration: `${Math.random() * 6 + 3}s`
            }}></div>
          ))}
        </div>
      </div>

      <div className="login-container">
        <div className="login-card">
          <button className="theme-toggle-login" onClick={() => setModoOscuro(!modoOscuro)}>
            <span>{modoOscuro ? '☀️' : '🌙'}</span>
          </button>

          {(codigo) && (
            <button className="clear-button" onClick={limpiar}>
              <span>🗑️</span>
            </button>
          )}

          <div className="login-header">
            <div className="logo-3d">
              <span className="logo-icon">🏭</span>
              <div className="logo-pulse"></div>
            </div>
            <h1 className="login-title">
              TEGRA ERP
              <span className="title-badge">PRO</span>
            </h1>
            <p className="login-subtitle">Sistema de Gestión Empresarial</p>
          </div>

          {/* Scanner Section */}
          <div className="scanner-section">
            <div className="scanner-icon">
              <div className="scanner-pulse">
                <span>📷</span>
              </div>
            </div>
            <h2 className="scanner-title">Escanea tu carnet</h2>
            <p className="scanner-subtitle">Acerca el código de barras o QR de tu carnet</p>
          </div>

          {/* Input de código */}
          <div className="codigo-input-group">
            <label className="codigo-label">CÓDIGO DE CARNET</label>
            <div className={`codigo-wrapper ${error ? 'error' : ''}`}>
              <span className="codigo-icon">🆔</span>
              <input
                ref={inputRef}
                type="text"
                className="codigo-input"
                value={codigo}
                onChange={(e) => {
                  setCodigo(e.target.value.toUpperCase());
                  setError('');
                }}
                placeholder="Ej: ADM001, DIS001, CAL001"
                autoCapitalize="characters"
              />
              {codigo && (
                <button className="clear-codigo" onClick={limpiar}>✖️</button>
              )}
            </div>
            <div className="codigo-hint">
              <span>💡</span> También puedes escribir manualmente el código
            </div>
          </div>

          {/* Información del usuario */}
          {usuarioInfo && !error && (
            <div className="user-info-card">
              <div className="user-info-header">
                <div className="user-avatar" style={{ backgroundColor: getRolColor(usuarioInfo.rol) + '20' }}>
                  <span style={{ fontSize: '28px' }}>{getRolIcono(usuarioInfo.rol)}</span>
                </div>
                <div className="user-details">
                  <div className="user-name">{usuarioInfo.nombre}</div>
                  <div className="user-codigo">{usuarioInfo.codigo}</div>
                  <div className="user-area" style={{ fontSize: '11px', color: '#94a3b8' }}>
                    {usuarioInfo.area?.toUpperCase()} · {usuarioInfo.tipo?.toUpperCase()}
                  </div>
                </div>
              </div>
              <div className="user-role-badge" style={{ backgroundColor: getRolColor(usuarioInfo.rol) }}>
                {getRolIcono(usuarioInfo.rol)} {getRolNombre(usuarioInfo.rol)}
              </div>
              <div className="user-message">
                <span>✅</span> Autenticación exitosa. Redirigiendo...
              </div>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="message error">
              <span className="message-icon">⚠️</span>
              <span className="message-text">{error}</span>
            </div>
          )}

          {/* Botón */}
          <button
            className="login-button"
            onClick={handleLogin}
            disabled={isLoading || !codigo}
          >
            {isLoading ? (
              <>
                <span className="spinner"></span>
                <span>Verificando carnet...</span>
              </>
            ) : (
              <>
                <span className="btn-icon">🔓</span>
                <span>Validar Acceso</span>
              </>
            )}
          </button>

          <div className="login-footer">
            <div className="security-badge">
              <span>🔒</span>
              <span>SSL Secure</span>
            </div>
            <p className="version">TEGRA ERP v5.0</p>
            <p className="copyright">© 2026 TEGRA Global</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;