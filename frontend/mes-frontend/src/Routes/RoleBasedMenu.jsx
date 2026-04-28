import React, { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";

const RoleBasedMenu = () => {
  const location = useLocation();
  const [openSections, setOpenSections] = useState({
    general: true, operaciones: true, administracion: true,
    disenadores: true, calidad: true, rh: true, recepcion: true
  });

  const usuario = JSON.parse(localStorage.getItem("usuario")) || {};
  const tipo = usuario?.tipo?.toLowerCase();
  const area = usuario?.area?.toLowerCase();
  const codigo = usuario?.codigo;

  const esAdmin = codigo === 'ADMIN' || tipo === 'admin';
  const esDisenador = area === 'diseno' && tipo === 'disenador';
  const esSupervisorSub = area === 'sublimado' && tipo === 'supervisor';
  const esSupervisorPlt = area === 'plotter' && tipo === 'supervisor';
  const esSupervisor = esSupervisorSub || esSupervisorPlt;
  const esOperadorSub = area === 'sublimado' && tipo === 'operador';
  const esOperadorPlt = area === 'plotter' && tipo === 'operador';
  const esOperador = esOperadorSub || esOperadorPlt;
  const esCalidad = area === 'calidad';
  const esRH = area === 'rh';
  const esRecepcion = area === 'recepcion';

  const toggleSection = (id) => setOpenSections(prev => ({ ...prev, [id]: !prev[id] }));

  // ============================================
  // ADMIN
  // ============================================
  if (esAdmin) {
    return (
      <div className="role-based-menu">
        <div className="menu-section">
          <div className="section-header" onClick={() => toggleSection("general")}>
            <span className="section-title">📌 GENERAL</span>
            <span className={`section-arrow ${openSections.general ? "open" : ""}`}>▼</span>
          </div>
          {openSections.general && (
            <div className="section-items">
              <NavLink to="/dashboard" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">🏠</span><span className="menu-name">Dashboard</span></NavLink>
              <NavLink to="/recepcion" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">📦</span><span className="menu-name">Recepción</span></NavLink>
              <NavLink to="/atrasos" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">⏱️</span><span className="menu-name">Atrasos</span></NavLink>
            </div>
          )}
        </div>
        <div className="menu-section">
          <div className="section-header" onClick={() => toggleSection("operaciones")}>
            <span className="section-title">⚙️ OPERACIONES</span>
            <span className={`section-arrow ${openSections.operaciones ? "open" : ""}`}>▼</span>
          </div>
          {openSections.operaciones && (
            <div className="section-items">
              <NavLink to="/plan-semanal" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">📅</span><span className="menu-name">Plan Semanal</span></NavLink>
              <NavLink to="/ordenes" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">📋</span><span className="menu-name">Órdenes</span></NavLink>
              <NavLink to="/sublimado" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">🔥</span><span className="menu-name">Sublimado</span></NavLink>
              <NavLink to="/plotter" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">✂️</span><span className="menu-name">Plotter</span></NavLink>
              <NavLink to="/diseno" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">🎨</span><span className="menu-name">Diseño</span></NavLink>
              <NavLink to="/buzon-diseno" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">📬</span><span className="menu-name">Buzón Diseño</span></NavLink>
              <NavLink to="/calidad" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">✅</span><span className="menu-name">Calidad</span></NavLink>
              <NavLink to="/micelanios" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">📦</span><span className="menu-name">Miceláneos</span></NavLink>
              <NavLink to="/trazabilidad" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">🔍</span><span className="menu-name">Trazabilidad</span></NavLink>
            </div>
          )}
        </div>
        <div className="menu-section">
          <div className="section-header" onClick={() => toggleSection("administracion")}>
            <span className="section-title">👑 ADMINISTRACIÓN</span>
            <span className={`section-arrow ${openSections.administracion ? "open" : ""}`}>▼</span>
          </div>
          {openSections.administracion && (
            <div className="section-items">
              <NavLink to="/admin" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">👑</span><span className="menu-name">Panel Admin</span></NavLink>
              <NavLink to="/reportes" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">📈</span><span className="menu-name">Reportes</span></NavLink>
              <NavLink to="/reporte-rh" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">👥</span><span className="menu-name">Reporte RH</span></NavLink>
              <NavLink to="/configuracion" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">⚙️</span><span className="menu-name">Configuración</span></NavLink>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ============================================
  // SUPERVISOR
  // ============================================
  if (esSupervisor) {
    return (
      <div className="role-based-menu">
        <div className="menu-section">
          <div className="section-header" onClick={() => toggleSection("general")}>
            <span className="section-title">📌 GENERAL</span>
            <span className={`section-arrow ${openSections.general ? "open" : ""}`}>▼</span>
          </div>
          {openSections.general && (
            <div className="section-items">
              <NavLink to="/dashboard" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">🏠</span><span className="menu-name">Dashboard</span></NavLink>
              <NavLink to="/recepcion" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">📦</span><span className="menu-name">Recepción</span></NavLink>
            </div>
          )}
        </div>
        <div className="menu-section">
          <div className="section-header" onClick={() => toggleSection("operaciones")}>
            <span className="section-title">⚙️ OPERACIONES</span>
            <span className={`section-arrow ${openSections.operaciones ? "open" : ""}`}>▼</span>
          </div>
          {openSections.operaciones && (
            <div className="section-items">
              {esSupervisorSub && <NavLink to="/sublimado" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">🔥</span><span className="menu-name">Sublimado</span></NavLink>}
              {esSupervisorPlt && <NavLink to="/plotter" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">✂️</span><span className="menu-name">Plotter</span></NavLink>}
              <NavLink to="/ordenes" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">📋</span><span className="menu-name">Órdenes</span></NavLink>
              <NavLink to="/plan-semanal" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">📅</span><span className="menu-name">Plan Semanal</span></NavLink>
              <NavLink to="/calidad" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">✅</span><span className="menu-name">Calidad</span></NavLink>
              <NavLink to="/trazabilidad" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">🔍</span><span className="menu-name">Trazabilidad</span></NavLink>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ============================================
  // OPERADOR
  // ============================================
  if (esOperador) {
    return (
      <div className="role-based-menu">
        <div className="menu-section">
          <div className="section-header" onClick={() => toggleSection("general")}>
            <span className="section-title">📌 GENERAL</span>
            <span className={`section-arrow ${openSections.general ? "open" : ""}`}>▼</span>
          </div>
          {openSections.general && (
            <div className="section-items">
              <NavLink to="/dashboard" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">🏠</span><span className="menu-name">Dashboard</span></NavLink>
            </div>
          )}
        </div>
        <div className="menu-section">
          <div className="section-header" onClick={() => toggleSection("operaciones")}>
            <span className="section-title">⚙️ PRODUCCIÓN</span>
            <span className={`section-arrow ${openSections.operaciones ? "open" : ""}`}>▼</span>
          </div>
          {openSections.operaciones && (
            <div className="section-items">
              {esOperadorSub && <NavLink to="/sublimado" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">🔥</span><span className="menu-name">Sublimado</span></NavLink>}
              {esOperadorPlt && <NavLink to="/plotter" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">✂️</span><span className="menu-name">Plotter</span></NavLink>}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ============================================
  // DISEÑADOR
  // ============================================
  if (esDisenador) {
    return (
      <div className="role-based-menu">
        <div className="menu-section">
          <div className="section-header" onClick={() => toggleSection("disenadores")}>
            <span className="section-title">🎨 MIS DISEÑOS</span>
            <span className={`section-arrow ${openSections.disenadores ? "open" : ""}`}>▼</span>
          </div>
          {openSections.disenadores && (
            <div className="section-items">
              <NavLink to="/dashboard" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">🏠</span><span className="menu-name">Dashboard</span></NavLink>
              <NavLink to="/buzon-diseno" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">📬</span><span className="menu-name">Buzón de Diseño</span></NavLink>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ============================================
  // CALIDAD
  // ============================================
  if (esCalidad) {
    return (
      <div className="role-based-menu">
        <div className="menu-section">
          <div className="section-header" onClick={() => toggleSection("calidad")}>
            <span className="section-title">🔍 CONTROL CALIDAD</span>
            <span className={`section-arrow ${openSections.calidad ? "open" : ""}`}>▼</span>
          </div>
          {openSections.calidad && (
            <div className="section-items">
              <NavLink to="/dashboard" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">🏠</span><span className="menu-name">Dashboard</span></NavLink>
              <NavLink to="/calidad" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">✅</span><span className="menu-name">Inspección</span></NavLink>
              <NavLink to="/trazabilidad" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">🔍</span><span className="menu-name">Trazabilidad</span></NavLink>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ============================================
  // RH
  // ============================================
  if (esRH) {
    return (
      <div className="role-based-menu">
        <div className="menu-section">
          <div className="section-header" onClick={() => toggleSection("rh")}>
            <span className="section-title">🔧 RH Y REPOSICIONES</span>
            <span className={`section-arrow ${openSections.rh ? "open" : ""}`}>▼</span>
          </div>
          {openSections.rh && (
            <div className="section-items">
              <NavLink to="/dashboard" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}>
                <span className="menu-icon">🏠</span><span className="menu-name">Dashboard</span>
              </NavLink>
              <NavLink to="/trazabilidad" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}>
                <span className="menu-icon">🔍</span><span className="menu-name">Trazabilidad</span>
              </NavLink>
              <NavLink to="/reporte-rh" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}>
                <span className="menu-icon">📜</span><span className="menu-name">Reporte RH</span>
              </NavLink>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ============================================
  // RECEPCIÓN
  // ============================================
  if (esRecepcion) {
    return (
      <div className="role-based-menu">
        <div className="menu-section">
          <div className="section-header" onClick={() => toggleSection("recepcion")}>
            <span className="section-title">📦 RECEPCIÓN</span>
            <span className={`section-arrow ${openSections.recepcion ? "open" : ""}`}>▼</span>
          </div>
          {openSections.recepcion && (
            <div className="section-items">
              <NavLink to="/dashboard" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">🏠</span><span className="menu-name">Dashboard</span></NavLink>
              <NavLink to="/recepcion" className={({ isActive }) => `menu-item ${isActive ? "active" : ""}`}><span className="menu-icon">📝</span><span className="menu-name">Recepción</span></NavLink>
            </div>
          )}
        </div>
      </div>
    );
  }

  // DEFAULT
  return (
    <div className="role-based-menu">
      <div className="menu-section">
        <div className="section-items">
          <NavLink to="/dashboard" className="menu-item"><span className="menu-icon">🏠</span><span className="menu-name">Dashboard</span></NavLink>
        </div>
      </div>
    </div>
  );
};

export default RoleBasedMenu;