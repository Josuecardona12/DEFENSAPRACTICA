import React from "react";
import { Link } from "react-router-dom";
import { useRole } from "../../Routes/RoleContext";
import "./Unauthorized.css";

const Unauthorized = () => {
  const { userRole, userPermissions } = useRole();

  // Datos demo por si el contexto falla o no tiene datos
  const demoRole = userRole || 'operador';
  
  const demoPermissions = userPermissions?.length > 0 
    ? userPermissions 
    : [
        'ver_dashboard',
        'ver_produccion',
        'crear_ordenes',
        'editar_estado',
        'ver_reportes_basicos',
        'ver_inventario',
        'crear_incidencias',
        'ver_calendario',
        'ver_notificaciones',
        'editar_perfil',
        'ver_tutoriales',
        'acceso_chat'
      ];

  return (
    <div className="unauthorized-container">
      <div className="unauthorized-card">
        <div className="unauthorized-icon">🚫</div>
        <h1 className="unauthorized-title">Acceso No Autorizado</h1>
        <p className="unauthorized-message">
          No tienes los permisos necesarios para acceder a esta página.
        </p>

        <div className="unauthorized-info">
          <div className="info-section">
            <span className="info-label">Tu rol actual:</span>
            <span className="info-value">{demoRole || 'Sin rol'}</span>
          </div>

          {demoPermissions && demoPermissions.length > 0 && (
            <div className="info-section">
              <span className="info-label">Tus permisos:</span>
              <div className="permissions-list">
                {demoPermissions.slice(0, 8).map(perm => (
                  <span key={perm} className="permission-badge">
                    {perm.replace(/_/g, ' ')}
                  </span>
                ))}
                {demoPermissions.length > 8 && (
                  <span className="permission-badge more">
                    +{demoPermissions.length - 8}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="unauthorized-actions">
          <Link to="/dashboard" className="btn-primary">
            Volver al Dashboard
          </Link>
          <Link to="/login" className="btn-secondary" onClick={() => {
            localStorage.removeItem('usuario');
            localStorage.removeItem('token');
          }}>
            Cerrar Sesión
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Unauthorized;