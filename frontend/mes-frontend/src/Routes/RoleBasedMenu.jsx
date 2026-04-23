import React, { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useRole } from "./RoleContext";

const RoleBasedMenu = () => {
  const { hasModule, userRole } = useRole();
  const location = useLocation();
  const [openSections, setOpenSections] = useState({
    general: true,
    operaciones: true,
    sistema: true,
    administracion: true,
    disenadores: true,
    calidad: true,
    recepcion: true
  });

  // Obtener el rol del usuario desde localStorage
  const usuario = JSON.parse(localStorage.getItem("usuario"));
  const rolUsuario = usuario?.rol?.toLowerCase();

  // Verificar roles
  const esAdmin = rolUsuario === 'admin' || rolUsuario === 'administrador';
  const esSupervisor = rolUsuario === 'supervisor';
  const esOperador = rolUsuario === 'operador';
  const esDisenador = rolUsuario === 'disenador' || rolUsuario === 'designer' || rolUsuario === 'diseñador';
  const esCalidad = rolUsuario === 'calidad' || rolUsuario === 'inspector_calidad';
  const esRecepcion = rolUsuario === 'recepcion' || rolUsuario === 'recepcionista';

  // Estructura del menú principal
  const menuSections = [
    {
      id: "general",
      title: "📌 GENERAL",
      icon: "📌",
      items: [
        { name: "Dashboard", path: "/dashboard", icon: "🏠", roles: ["admin", "supervisor", "operador", "calidad", "recepcion", "disenador"] },
        { name: "Atrasos", path: "/atrasos", icon: "⏱️", roles: ["admin", "supervisor", "operador"] },
        { name: "Recepción", path: "/recepcion", icon: "📦", roles: ["admin", "supervisor", "operador", "recepcion"] }
      ]
    },
    {
      id: "operaciones",
      title: "⚙️ OPERACIONES",
      icon: "⚙️",
      items: [
        { name: "Plan Semanal", path: "/plan-semanal", icon: "📅", roles: ["admin", "supervisor", "operador"] },
        { name: "Órdenes", path: "/ordenes", icon: "📋", roles: ["admin", "supervisor"] },
        { name: "Sublimado", path: "/sublimado", icon: "🖨️", roles: ["admin", "supervisor", "operador"] },
        { name: "Trazabilidad", path: "/trazabilidad", icon: "🔍", roles: ["admin", "supervisor"] },
        { name: "Reporte RH", path: "/reporte-rh", icon: "👥", roles: ["admin"] },
        { name: "Miceláneos", path: "/micelanios", icon: "🎯", roles: ["admin", "supervisor"] },
        { name: "FFTT Quality", path: "/fftt-quality", icon: "📈", roles: ["admin", "supervisor"] },
        { name: "Plotter 17", path: "/plotter", icon: "🖨️", roles: ["admin", "supervisor", "operador"] },
        { name: "Diseño", path: "/diseno", icon: "🎨", roles: ["admin", "supervisor", "disenador"] },
        { name: "Control Calidad", path: "/calidad", icon: "✅", roles: ["admin", "supervisor", "calidad"] }
      ]
    },
    {
      id: "administracion",
      title: "👑 ADMINISTRACIÓN",
      icon: "👑",
      items: [
        { name: "Panel Admin", path: "/admin", icon: "👑", roles: ["admin"] },
        { name: "Reportes", path: "/reportes", icon: "📑", roles: ["admin"] },
        { name: "Configuración", path: "/configuracion", icon: "⚙️", roles: ["admin"] }
      ]
    }
  ];

  // ===== SECCIÓN EXCLUSIVA PARA DISEÑADORES =====
  const disenadoresSection = {
    id: "disenadores",
    title: "🎨 MIS DISEÑOS",
    icon: "🎨",
    items: [
      { name: "Buzón de Diseño", path: "/buzon-diseno", icon: "📬", roles: ["disenador"] }
    ]
  };

  // ===== SECCIÓN EXCLUSIVA PARA CALIDAD - CORREGIDA (una sola ruta) =====
  const calidadSection = {
    id: "calidad",
    title: "🔍 CONTROL CALIDAD",
    icon: "🔍",
    items: [
      { name: "Dashboard Calidad", path: "/calidad", icon: "📊", roles: ["calidad"] }
    ]
  };

  // ===== SECCIÓN EXCLUSIVA PARA RECEPCIÓN =====
  const recepcionSection = {
    id: "recepcion",
    title: "📦 RECEPCIÓN",
    icon: "📦",
    items: [
      { name: "Recepción", path: "/recepcion", icon: "📝", roles: ["recepcion"] }
    ]
  };

  // Función para verificar si un ítem debe ser visible según el rol
  const esVisibleParaRol = (itemRoles) => {
    if (!itemRoles) return true;
    if (esAdmin) return true;
    if (esSupervisor) return itemRoles.includes("supervisor") || itemRoles.includes("admin");
    if (esOperador) return itemRoles.includes("operador");
    if (esDisenador) return itemRoles.includes("disenador");
    if (esCalidad) return itemRoles.includes("calidad");
    if (esRecepcion) return itemRoles.includes("recepcion");
    return false;
  };

  // Alternar sección
  const toggleSection = (sectionId) => {
    setOpenSections(prev => ({
      ...prev,
      [sectionId]: !prev[sectionId]
    }));
  };

  // Verificar permisos por módulo
  const hasAccess = (permission) => {
    if (!permission) return true;
    return hasModule && hasModule(permission);
  };

  // Determinar qué menú mostrar según el rol
  const renderMenu = () => {
    // ADMIN - Menú completo
    if (esAdmin) {
      return (
        <>
          {menuSections.map((section) => {
            const visibleItems = section.items.filter(item => {
              const tienePermiso = hasAccess(item.permission);
              const tieneRol = esVisibleParaRol(item.roles);
              return tienePermiso && tieneRol;
            });
            
            if (visibleItems.length === 0) return null;
            
            return (
              <div key={section.id} className="menu-section">
                <div 
                  className="section-header"
                  onClick={() => toggleSection(section.id)}
                >
                  <span className="section-icon">{section.icon}</span>
                  <span className="section-title">{section.title}</span>
                  <span className={`section-arrow ${openSections[section.id] ? "open" : ""}`}>
                    ▼
                  </span>
                </div>
                
                {openSections[section.id] && (
                  <div className="section-items">
                    {visibleItems.map((item) => (
                      <NavLink
                        key={item.path}
                        to={item.path}
                        className={({ isActive }) => 
                          `menu-item ${isActive ? "active" : ""}`
                        }
                      >
                        <span className="menu-icon">{item.icon}</span>
                        <span className="menu-name">{item.name}</span>
                        {location.pathname === item.path && <span className="active-dot"></span>}
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </>
      );
    }

    // SUPERVISOR - Menú sin administración
    if (esSupervisor) {
      const supervisorSections = menuSections.filter(s => s.id !== 'administracion');
      return (
        <>
          {supervisorSections.map((section) => {
            const visibleItems = section.items.filter(item => {
              const tieneRol = esVisibleParaRol(item.roles);
              return tieneRol;
            });
            
            if (visibleItems.length === 0) return null;
            
            return (
              <div key={section.id} className="menu-section">
                <div 
                  className="section-header"
                  onClick={() => toggleSection(section.id)}
                >
                  <span className="section-icon">{section.icon}</span>
                  <span className="section-title">{section.title}</span>
                  <span className={`section-arrow ${openSections[section.id] ? "open" : ""}`}>
                    ▼
                  </span>
                </div>
                
                {openSections[section.id] && (
                  <div className="section-items">
                    {visibleItems.map((item) => (
                      <NavLink
                        key={item.path}
                        to={item.path}
                        className={({ isActive }) => 
                          `menu-item ${isActive ? "active" : ""}`
                        }
                      >
                        <span className="menu-icon">{item.icon}</span>
                        <span className="menu-name">{item.name}</span>
                        {location.pathname === item.path && <span className="active-dot"></span>}
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </>
      );
    }

    // OPERADOR - Menú limitado
    if (esOperador) {
      const operadorSections = menuSections.filter(s => s.id === 'general' || s.id === 'operaciones');
      return (
        <>
          {operadorSections.map((section) => {
            const visibleItems = section.items.filter(item => {
              const tieneRol = esVisibleParaRol(item.roles);
              return tieneRol;
            });
            
            if (visibleItems.length === 0) return null;
            
            return (
              <div key={section.id} className="menu-section">
                <div 
                  className="section-header"
                  onClick={() => toggleSection(section.id)}
                >
                  <span className="section-icon">{section.icon}</span>
                  <span className="section-title">{section.title}</span>
                  <span className={`section-arrow ${openSections[section.id] ? "open" : ""}`}>
                    ▼
                  </span>
                </div>
                
                {openSections[section.id] && (
                  <div className="section-items">
                    {visibleItems.map((item) => (
                      <NavLink
                        key={item.path}
                        to={item.path}
                        className={({ isActive }) => 
                          `menu-item ${isActive ? "active" : ""}`
                        }
                      >
                        <span className="menu-icon">{item.icon}</span>
                        <span className="menu-name">{item.name}</span>
                        {location.pathname === item.path && <span className="active-dot"></span>}
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </>
      );
    }

    // DISEÑADOR - Solo su sección
    if (esDisenador) {
      return (
        <div className="menu-section">
          <div 
            className="section-header"
            onClick={() => toggleSection("disenadores")}
          >
            <span className="section-icon">{disenadoresSection.icon}</span>
            <span className="section-title">{disenadoresSection.title}</span>
            <span className={`section-arrow ${openSections.disenadores ? "open" : ""}`}>
              ▼
            </span>
          </div>
          
          {openSections.disenadores && (
            <div className="section-items">
              {disenadoresSection.items.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={({ isActive }) => 
                    `menu-item ${isActive ? "active" : ""}`
                  }
                >
                  <span className="menu-icon">{item.icon}</span>
                  <span className="menu-name">{item.name}</span>
                  {location.pathname === item.path && <span className="active-dot"></span>}
                </NavLink>
              ))}
            </div>
          )}
        </div>
      );
    }

    // CALIDAD - Solo su sección (con ruta /calidad)
    if (esCalidad) {
      return (
        <div className="menu-section">
          <div 
            className="section-header"
            onClick={() => toggleSection("calidad")}
          >
            <span className="section-icon">{calidadSection.icon}</span>
            <span className="section-title">{calidadSection.title}</span>
            <span className={`section-arrow ${openSections.calidad ? "open" : ""}`}>
              ▼
            </span>
          </div>
          
          {openSections.calidad && (
            <div className="section-items">
              {calidadSection.items.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={({ isActive }) => 
                    `menu-item ${isActive ? "active" : ""}`
                  }
                >
                  <span className="menu-icon">{item.icon}</span>
                  <span className="menu-name">{item.name}</span>
                  {location.pathname === item.path && <span className="active-dot"></span>}
                </NavLink>
              ))}
            </div>
          )}
        </div>
      );
    }

    // RECEPCIÓN - Solo su sección
    if (esRecepcion) {
      return (
        <div className="menu-section">
          <div 
            className="section-header"
            onClick={() => toggleSection("recepcion")}
          >
            <span className="section-icon">{recepcionSection.icon}</span>
            <span className="section-title">{recepcionSection.title}</span>
            <span className={`section-arrow ${openSections.recepcion ? "open" : ""}`}>
              ▼
            </span>
          </div>
          
          {openSections.recepcion && (
            <div className="section-items">
              {recepcionSection.items.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={({ isActive }) => 
                    `menu-item ${isActive ? "active" : ""}`
                  }
                >
                  <span className="menu-icon">{item.icon}</span>
                  <span className="menu-name">{item.name}</span>
                  {location.pathname === item.path && <span className="active-dot"></span>}
                </NavLink>
              ))}
            </div>
          )}
        </div>
      );
    }

    // Menú por defecto
    return (
      <div className="menu-section">
        <div className="section-header">
          <span className="section-icon">🏠</span>
          <span className="section-title">MENÚ</span>
        </div>
        <div className="section-items">
          <NavLink to="/dashboard" className="menu-item">
            <span className="menu-icon">🏠</span>
            <span className="menu-name">Dashboard</span>
          </NavLink>
        </div>
      </div>
    );
  };

  return (
    <div className="role-based-menu">
      {renderMenu()}
    </div>
  );
};

export default RoleBasedMenu;