// context/ProduccionContext.jsx
import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { useWebSocket } from './WebSocketContext';
import { useEvent } from './EventContext';

const ProduccionContext = createContext();

export const useProduccion = () => {
  const context = useContext(ProduccionContext);
  if (!context) {
    throw new Error('useProduccion must be used within ProduccionProvider');
  }
  return context;
};

const API_URL = 'http://localhost:5001/api';

export const ProduccionProvider = ({ children }) => {
  // ================ CONTEXTOS (con valores por defecto) ================
  let wsContext = null;
  let eventContext = null;
  
  try {
    wsContext = useWebSocket();
  } catch (e) {
    console.warn('WebSocketContext no disponible en ProduccionProvider');
    wsContext = { connected: false, sendMessage: () => {} };
  }
  
  try {
    eventContext = useEvent();
  } catch (e) {
    console.warn('EventContext no disponible en ProduccionProvider');
    eventContext = { agregarNotificacion: () => {} };
  }
  
  const { connected: wsConnected, sendMessage } = wsContext;
  const { agregarNotificacion } = eventContext;

  // ================ ESTADOS GLOBALES ================
  const [lotes, setLotes] = useState([]);
  const [areas, setAreas] = useState([]);
  const [ultimoMovimiento, setUltimoMovimiento] = useState(null);
  const [eventos, setEventos] = useState([]);
  const [conectado, setConectado] = useState(false);
  const [colaEscaneo, setColaEscaneo] = useState({ area: null, lote: null });
  const [estadisticas, setEstadisticas] = useState({
    totalLotes: 0,
    enProceso: 0,
    completados: 0,
    enCalidad: 0,
    eficiencia: 0
  });

  // ================ ÁREAS EN ORDEN LINEAL ================
  const areasBase = useMemo(() => [
    { id: 1, nombre: 'Recepción', codigo: '9001', icono: '📦', color: '#3b82f6', orden: 1, siguiente: 2, anterior: null },
    { id: 2, nombre: 'Diseño', codigo: '9002', icono: '🎨', color: '#8b5cf6', orden: 2, siguiente: 3, anterior: 1 },
    { id: 3, nombre: 'Plotter', codigo: '9003', icono: '🖨️', color: '#ec4899', orden: 3, siguiente: 4, anterior: 2 },
    { id: 4, nombre: 'Corte', codigo: '9004', icono: '✂️', color: '#f59e0b', orden: 4, siguiente: 5, anterior: 3 },
    { id: 5, nombre: 'Sublimado', codigo: '9005', icono: '🔥', color: '#10b981', orden: 5, siguiente: 6, anterior: 4 },
    { id: 6, nombre: 'Colorimetría', codigo: '9006', icono: '🎯', color: '#6366f1', orden: 6, siguiente: 7, anterior: 5 },
    { id: 7, nombre: 'Preparacion', codigo: '9007', icono: '⚙️', color: '#14b8a6', orden: 7, siguiente: 8, anterior: 6 },
    { id: 8, nombre: 'Calidad', codigo: '9008', icono: '✅', color: '#a855f7', orden: 8, siguiente: 9, anterior: 7 },
    { id: 9, nombre: 'RH', codigo: '9009', icono: '👥', color: '#f43f5e', orden: 9, siguiente: 10, anterior: 8 },
    { id: 10, nombre: 'Logística', codigo: '9010', icono: '🚚', color: '#06b6d4', orden: 10, siguiente: 11, anterior: 9 },
    { id: 11, nombre: 'Almacén', codigo: '9011', icono: '🏢', color: '#d946ef', orden: 11, siguiente: null, anterior: 10 },
    { id: 12, nombre: 'Incompleto', codigo: '9012', icono: '⚠️', color: '#f97316', orden: 12, siguiente: null, anterior: null }
  ], []);

  // ================ FUNCIONES API ================
  const cargarLotes = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/lotes`);
      if (response.ok) {
        const data = await response.json();
        setLotes(data);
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
        setAreas(data);
        return data;
      }
      return [];
    } catch (error) {
      console.error('Error cargando áreas:', error);
      return [];
    }
  }, []);

  // ================ FUNCIONES AUXILIARES ================
  const getAreaById = useCallback((areaId) => {
    return areas.find(a => a.id === areaId) || areasBase.find(a => a.id === areaId);
  }, [areas, areasBase]);

  const getAreaByCodigo = useCallback((codigo) => {
    return areas.find(a => a.codigo === codigo) || areasBase.find(a => a.codigo === codigo);
  }, [areas, areasBase]);

  const getAreaSiguiente = useCallback((areaId) => {
    const area = getAreaById(areaId);
    if (!area || !area.siguiente) return null;
    return getAreaById(area.siguiente);
  }, [getAreaById]);

  const getLotesPorArea = useCallback((areaId) => {
    const areaNombre = getAreaById(areaId)?.nombre;
    return lotes.filter(l => l.areaActual === areaNombre);
  }, [lotes, getAreaById]);

  const getTiempoEnArea = useCallback((lote) => {
    if (!lote?.fechaInicio) return 0;
    const inicio = new Date(lote.fechaInicio);
    const ahora = new Date();
    return Math.floor((ahora - inicio) / 60000);
  }, []);

  // ================ AGREGAR EVENTO LOCAL ================
  const agregarEvento = useCallback((tipo, mensaje, loteId = null, areaId = null) => {
    const nuevoEvento = {
      id: Date.now(),
      tipo,
      mensaje,
      loteId,
      areaId,
      timestamp: new Date().toLocaleTimeString()
    };
    setEventos(prev => [nuevoEvento, ...prev.slice(0, 99)]);
  }, []);

  // ================ PROCESAR ESCANEO ================
  const procesarEscaneo = useCallback(async (codigo) => {
    const codigoLimpio = codigo.trim().toUpperCase();
    
    if (codigoLimpio.match(/^9\d{3}$/)) {
      const area = getAreaByCodigo(codigoLimpio);
      if (area) {
        agregarEvento('area', `📍 Área escaneada: ${area.nombre}`, null, area.id);
        setColaEscaneo(prev => ({ ...prev, area }));
        agregarNotificacion?.(`📍 Área ${area.nombre} seleccionada. Escanea un lote.`, 'info');
        return area;
      }
    } else {
      const loteExistente = lotes.find(l => l.codigo === codigoLimpio);
      
      if (loteExistente) {
        agregarEvento('lote', `📦 Lote escaneado: ${loteExistente.codigo}`, loteExistente.id);
        
        if (colaEscaneo.area) {
          const area = colaEscaneo.area;
          const response = await fetch(`${API_URL}/lotes/${loteExistente.id}/mover`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ areaId: area.id })
          });
          
          if (response.ok) {
            agregarNotificacion?.(`✅ Lote ${loteExistente.codigo} movido a ${area.nombre}`, 'success');
            await cargarLotes();
          }
          
          setColaEscaneo({ area: null, lote: null });
        } else {
          setColaEscaneo(prev => ({ ...prev, lote: loteExistente }));
          agregarNotificacion?.(`📦 Lote ${loteExistente.codigo} seleccionado. Escanea un área.`, 'info');
        }
        return loteExistente;
      } else {
        agregarNotificacion?.(`❌ Lote ${codigoLimpio} no encontrado. Crea el lote primero.`, 'error');
      }
    }
    return null;
  }, [lotes, colaEscaneo, getAreaByCodigo, agregarEvento, agregarNotificacion, cargarLotes]);

  // ================ CARGA INICIAL ================
  useEffect(() => {
    cargarAreas();
    cargarLotes();
    setConectado(true);
  }, [cargarAreas, cargarLotes]);

  // ================ ACTUALIZAR ESTADÍSTICAS ================
  useEffect(() => {
    const total = lotes.length;
    const enProceso = lotes.filter(l => l.estado !== 'completado').length;
    const completados = lotes.filter(l => l.estado === 'completado').length;
    const enCalidad = lotes.filter(l => l.areaActual === 'Calidad').length;
    const eficiencia = total > 0 ? Math.round((completados / total) * 100) : 0;
    
    setEstadisticas({ 
      totalLotes: total, 
      enProceso, 
      completados, 
      enCalidad, 
      eficiencia
    });
  }, [lotes]);

  // ================ VALOR DEL CONTEXTO ================
  const value = {
    lotes,
    areas,
    ultimoMovimiento,
    eventos,
    conectado: conectado && wsConnected,
    colaEscaneo,
    estadisticas,
    getAreaById,
    getAreaByCodigo,
    getAreaSiguiente,
    getLotesPorArea,
    getTiempoEnArea,
    procesarEscaneo,
    agregarEvento,
    cargarLotes,
    cargarAreas
  };

  return (
    <ProduccionContext.Provider value={value}>
      {children}
    </ProduccionContext.Provider>
  );
};