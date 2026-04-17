import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';

const RoleContext = createContext();

export const useRole = () => {
  const context = useContext(RoleContext);
  if (!context) {
    throw new Error('useRole debe usarse dentro de RoleProvider');
  }
  return context;
};

// ============================================
// CONFIGURACIÓN DE ROLES Y PERMISOS
// ============================================
export const ROLES_CONFIG = {
  admin: {
    id: 'admin',
    nombre: 'Administrador',
    icono: '👑',
    color: '#8b5cf6',
    descripcion: 'Acceso total al sistema',
    modulos: ['todos'],
    permisos: ['*']
  },
  supervisor: {
    id: 'supervisor',
    nombre: 'Supervisor',
    icono: '👔',
    color: '#3b82f6',
    descripcion: 'Supervisión de producción y calidad',
    modulos: ['dashboard', 'atrasos', 'plan-semanal', 'maquinas', 'trazabilidad', 'reportes', 'calidad', 'fftt-quality', 'lotes', 'produccion', 'plotter', 'diseno', 'ordenes'],
    permisos: ['ver', 'editar', 'aprobar']
  },
  operador: {
    id: 'operador',
    nombre: 'Operador',
    icono: '🔧',
    color: '#10b981',
    descripcion: 'Operación de máquinas',
    modulos: ['dashboard', 'maquinas', 'trazabilidad', 'mi-produccion', 'lotes', 'plotter', 'sublimado'],
    permisos: ['ver', 'escanear', 'editar']
  },
  disenador: {
    id: 'disenador',
    nombre: 'Diseñador',
    icono: '🎨',
    color: '#f59e0b',
    descripcion: 'Gestión de lotes en diseño',
    modulos: ['dashboard', 'buzon-general', 'mis-lotes', 'buzon-diseno', 'diseno'],
    permisos: ['ver', 'tomar', 'finalizar', 'crear']
  },
  calidad: {
    id: 'calidad',
    nombre: 'Control Calidad',
    icono: '✅',
    color: '#ef4444',
    descripcion: 'Inspección de lotes',
    modulos: ['dashboard', 'calidad', 'reportes', 'inspecciones', 'lotes'],
    permisos: ['ver', 'inspeccionar', 'aprobar', 'rechazar']
  },
  rh: {
    id: 'rh',
    nombre: 'RH',
    icono: '👥',
    color: '#ec4899',
    descripcion: 'Gestión de personal',
    modulos: ['dashboard', 'rh', 'operadores', 'asistencias', 'reporte-rh'],
    permisos: ['ver', 'editar', 'crear', 'eliminar']
  }
};

// ============================================
// USUARIOS DEL SISTEMA
// ============================================
export const USUARIOS = [
  { 
    id: 1, 
    email: 'admin@tegra.com', 
    password: 'admin123', 
    nombre: 'Administrador', 
    rol: 'admin', 
    avatar: 'A', 
    color: '#8b5cf6', 
    telefono: '555-0001', 
    departamento: 'Administración' 
  },
  { 
    id: 2, 
    email: 'supervisor@tegra.com', 
    password: 'supervisor123', 
    nombre: 'Supervisor', 
    rol: 'supervisor', 
    avatar: 'S', 
    color: '#3b82f6', 
    telefono: '555-0002', 
    departamento: 'Producción' 
  },
  { 
    id: 3, 
    email: 'operador@tegra.com', 
    password: 'operador123', 
    nombre: 'Operador', 
    rol: 'operador', 
    avatar: 'O', 
    color: '#10b981', 
    telefono: '555-0003', 
    departamento: 'Producción' 
  },
  { 
    id: 4, 
    email: 'disenador@tegra.com', 
    password: 'disenador123', 
    nombre: 'Diseñador', 
    rol: 'disenador', 
    avatar: 'D', 
    color: '#f59e0b', 
    telefono: '555-0004', 
    departamento: 'Diseño' 
  },
  { 
    id: 5, 
    email: 'calidad@tegra.com', 
    password: 'calidad123', 
    nombre: 'Control Calidad', 
    rol: 'calidad', 
    avatar: 'C', 
    color: '#ef4444', 
    telefono: '555-0005', 
    departamento: 'Calidad' 
  },
  { 
    id: 6, 
    email: 'rh@tegra.com', 
    password: 'rh123', 
    nombre: 'Rh', 
    rol: 'rh', 
    avatar: 'R', 
    color: '#ec4899', 
    telefono: '555-0006', 
    departamento: 'RH' 
  }
];

// ============================================
// MENÚ ITEMS POR ROL
// ============================================
const MENU_ITEMS = {
  admin: [
    { name: 'Dashboard', path: '/dashboard', icon: '✨', permisos: ['ver'] },
    { name: 'Panel Administración', path: '/admin', icon: '👑', permisos: ['ver'] },
    { name: 'Trazabilidad', path: '/trazabilidad', icon: '🔍', permisos: ['ver'] },
    { name: 'Control de Atrasos', path: '/atrasos', icon: '⏱️', permisos: ['ver'] },
    { name: 'Plan Semanal', path: '/plan-semanal', icon: '📅', permisos: ['ver'] },
    { name: 'Sublimado', path: '/sublimado', icon: '🖨️', permisos: ['ver'] },
    { name: 'Buzón General', path: '/buzon-general', icon: '📋', permisos: ['ver'] },
    { name: 'Mis Lotes', path: '/mis-lotes', icon: '📦', permisos: ['ver'] },
    { name: 'Control Calidad', path: '/calidad', icon: '🔍', permisos: ['ver', 'inspeccionar'] },
    { name: 'FFTT Quality', path: '/fftt-quality', icon: '📊', permisos: ['ver'] },
    { name: 'Plotter', path: '/plotter', icon: '🖨️', permisos: ['ver'] },
    { name: 'Diseño & Prod', path: '/diseno', icon: '🎨', permisos: ['ver'] },
    { name: 'Órdenes', path: '/ordenes', icon: '📋', permisos: ['ver'] },
    { name: 'Reportes', path: '/reportes', icon: '📈', permisos: ['ver'] },
    { name: 'Reportes RH', path: '/reporte-rh', icon: '👥', permisos: ['ver'] },
    { name: 'Miceláneos', path: '/micelanios', icon: '🎯', permisos: ['ver'] },
    { name: 'Recepción', path: '/recepcion', icon: '📦', permisos: ['ver'] },
    { name: 'Configuración', path: '/configuracion', icon: '⚙️', permisos: ['ver'] }
  ],
  supervisor: [
    { name: 'Dashboard', path: '/dashboard', icon: '✨', permisos: ['ver'] },
    { name: 'Trazabilidad', path: '/trazabilidad', icon: '🔍', permisos: ['ver'] },
    { name: 'Control de Atrasos', path: '/atrasos', icon: '⏱️', permisos: ['ver'] },
    { name: 'Plan Semanal', path: '/plan-semanal', icon: '📅', permisos: ['ver'] },
    { name: 'Sublimado', path: '/sublimado', icon: '🖨️', permisos: ['ver'] },
    { name: 'Control Calidad', path: '/calidad', icon: '🔍', permisos: ['ver', 'inspeccionar'] },
    { name: 'FFTT Quality', path: '/fftt-quality', icon: '📊', permisos: ['ver'] },
    { name: 'Plotter', path: '/plotter', icon: '🖨️', permisos: ['ver'] },
    { name: 'Diseño & Prod', path: '/diseno', icon: '🎨', permisos: ['ver'] },
    { name: 'Órdenes', path: '/ordenes', icon: '📋', permisos: ['ver'] },
    { name: 'Reportes', path: '/reportes', icon: '📈', permisos: ['ver'] },
    { name: 'Miceláneos', path: '/micelanios', icon: '🎯', permisos: ['ver'] },
    { name: 'Recepción', path: '/recepcion', icon: '📦', permisos: ['ver'] }
  ],
  operador: [
    { name: 'Dashboard', path: '/dashboard', icon: '✨', permisos: ['ver'] },
    { name: 'Sublimado', path: '/sublimado', icon: '🖨️', permisos: ['ver', 'escanear'] },
    { name: 'Plotter', path: '/plotter', icon: '🖨️', permisos: ['ver', 'escanear'] },
    { name: 'Trazabilidad', path: '/trazabilidad', icon: '🔍', permisos: ['ver'] },
    { name: 'Recepción', path: '/recepcion', icon: '📦', permisos: ['ver'] }
  ],
  disenador: [
    { name: 'Dashboard', path: '/dashboard', icon: '✨', permisos: ['ver'] },
    { name: 'Buzón General', path: '/buzon-general', icon: '📋', permisos: ['ver', 'tomar'] },
    { name: 'Mis Lotes', path: '/mis-lotes', icon: '📦', permisos: ['ver', 'finalizar'] },
    { name: 'Buzón Diseño', path: '/buzon-diseno', icon: '🎨', permisos: ['ver', 'tomar', 'finalizar'] }
  ],
  calidad: [
    { name: 'Dashboard', path: '/dashboard', icon: '✨', permisos: ['ver'] },
    { name: 'Control Calidad', path: '/calidad', icon: '🔍', permisos: ['ver', 'inspeccionar'] },
    { name: 'Reportes', path: '/reportes', icon: '📈', permisos: ['ver'] }
  ],
  rh: [
    { name: 'Dashboard', path: '/dashboard', icon: '✨', permisos: ['ver'] },
    { name: 'RH', path: '/rh', icon: '👥', permisos: ['ver', 'editar', 'crear', 'eliminar'] },
    { name: 'Operadores', path: '/operadores', icon: '🔧', permisos: ['ver', 'editar'] },
    { name: 'Asistencias', path: '/asistencias', icon: '📅', permisos: ['ver', 'editar'] },
    { name: 'Reportes RH', path: '/reporte-rh', icon: '📊', permisos: ['ver'] }
  ]
};

// ============================================
// PROVIDER Y HOOKS
// ============================================
export const RoleProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const usuarioGuardado = localStorage.getItem('usuario');
    if (usuarioGuardado) {
      try {
        const parsedUser = JSON.parse(usuarioGuardado);
        setUser(parsedUser);
      } catch (e) {
        console.error('Error parsing user:', e);
        localStorage.removeItem('usuario');
      }
    }
    setLoading(false);
  }, []);

  const roleInfo = useMemo(() => {
    if (!user) return ROLES_CONFIG.admin;
    return ROLES_CONFIG[user.rol] || ROLES_CONFIG.admin;
  }, [user]);

  const hasModule = useCallback((moduleName) => {
    if (!user) return true;
    if (roleInfo.modulos.includes('todos')) return true;
    return roleInfo.modulos.includes(moduleName);
  }, [user, roleInfo]);

  const hasPermission = useCallback((permission) => {
    if (!user) return true;
    if (roleInfo.permisos.includes('*')) return true;
    return roleInfo.permisos.includes(permission);
  }, [user, roleInfo]);

  const getMenuItems = useCallback(() => {
    if (!user) return MENU_ITEMS.admin;
    return MENU_ITEMS[user.rol] || MENU_ITEMS.admin;
  }, [user]);

  const refreshUser = useCallback(() => {
    const usuarioGuardado = localStorage.getItem('usuario');
    if (usuarioGuardado) {
      try {
        const parsedUser = JSON.parse(usuarioGuardado);
        setUser(parsedUser);
      } catch (e) {
        console.error('Error refreshing user:', e);
      }
    } else {
      setUser(null);
    }
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('usuario');
    localStorage.removeItem('token');
    setUser(null);
  }, []);

  const value = {
    user,
    roleInfo,
    hasModule,
    hasPermission,
    getMenuItems,
    refreshUser,
    logout,
    loading
  };

  return (
    <RoleContext.Provider value={value}>
      {children}
    </RoleContext.Provider>
  );
};