import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useWebSocket } from './WebSocketContext';

const EventContext = createContext(null);

export const useEvent = () => {
  const context = useContext(EventContext);
  if (!context) {
    throw new Error('useEvent debe usarse dentro de EventProvider');
  }
  return context;
};

export const EventProvider = ({ children }) => {
  const { connected: wsConnected, lastMessage, sendMessage } = useWebSocket();
  
  // Estados principales
  const [ultimoMovimiento, setUltimoMovimiento] = useState(null);
  const [movimientosRecientes, setMovimientosRecientes] = useState([]);
  const [lotesPendientesDiseno, setLotesPendientesDiseno] = useState([]);
  const [lotesPendientesCalidad, setLotesPendientesCalidad] = useState([]);
  const [lotesPendientesMaquinas, setLotesPendientesMaquinas] = useState([]);
  const [alertas, setAlertas] = useState([]);
  const [estadisticas, setEstadisticas] = useState({
    totalLotes: 0,
    lotesActivos: 0,
    lotesDiseno: 0,
    lotesCalidad: 0,
    lotesProduccion: 0
  });
  
  // NOTIFICACIONES (con soporte para leídas/no leídas)
  const [notificaciones, setNotificaciones] = useState([]);
  
  // TOASTS (notificaciones flotantes)
  const [toasts, setToasts] = useState([]);
  
  // Ref para evitar múltiples actualizaciones
  const isUpdatingRef = useRef(false);
  const lastUpdateRef = useRef(0);

  // ============================================
  // FUNCIONES DE CARGA DE DATOS
  // ============================================
  
  const cargarEstadisticas = useCallback(async () => {
    try {
      const response = await fetch('http://localhost:5001/api/estadisticas');
      if (response.ok) {
        const data = await response.json();
        setEstadisticas(data);
      }
    } catch (error) {
      console.error('Error cargando estadísticas:', error);
    }
  }, []);

  const cargarLotesPendientesDiseno = useCallback(async () => {
    try {
      const response = await fetch('http://localhost:5001/api/diseno/lotes-pendientes');
      if (response.ok) {
        const data = await response.json();
        setLotesPendientesDiseno(data);
        return data;
      }
      return [];
    } catch (error) {
      console.error('Error cargando lotes de diseño:', error);
      return [];
    }
  }, []);

  const cargarLotesPendientesCalidad = useCallback(async () => {
    try {
      const response = await fetch('http://localhost:5001/api/calidad/lotes-pendientes');
      if (response.ok) {
        const data = await response.json();
        setLotesPendientesCalidad(data);
        return data;
      }
      return [];
    } catch (error) {
      console.error('Error cargando lotes de calidad:', error);
      return [];
    }
  }, []);

  const cargarLotesPendientesMaquinas = useCallback(async () => {
    try {
      const response = await fetch('http://localhost:5001/api/maquinas/lotes-pendientes');
      if (response.ok) {
        const data = await response.json();
        setLotesPendientesMaquinas(data);
        return data;
      }
      return [];
    } catch (error) {
      console.error('Error cargando lotes de máquinas:', error);
      return [];
    }
  }, []);

  // ============================================
  // FUNCIONES PARA NOTIFICACIONES Y TOASTS
  // ============================================
  
  // Agregar una notificación (para el panel)
  const agregarNotificacion = useCallback((mensaje, tipo = 'info') => {
    const id = Date.now();
    setNotificaciones(prev => [{
      id,
      mensaje,
      tipo,
      leida: false,
      timestamp: new Date().toISOString()
    }, ...prev].slice(0, 50));
    
    return id;
  }, []);
  
  // Marcar una notificación como leída
  const marcarNotificacionComoLeida = useCallback((id) => {
    setNotificaciones(prev => prev.map(notif => 
      notif.id === id ? { ...notif, leida: true } : notif
    ));
  }, []);
  
  // Marcar todas como leídas
  const marcarTodasComoLeidas = useCallback(() => {
    setNotificaciones(prev => prev.map(notif => ({ ...notif, leida: true })));
  }, []);
  
  // Limpiar todas las notificaciones
  const limpiarNotificaciones = useCallback(() => {
    setNotificaciones([]);
  }, []);
  
  // Obtener notificaciones no leídas
  const notificacionesNoLeidas = useCallback(() => {
    return notificaciones.filter(n => !n.leida);
  }, [notificaciones]);
  
  // Agregar un toast (notificación flotante)
  const agregarToast = useCallback((mensaje, tipo = 'info', duracion = 5000) => {
    const id = Date.now();
    setToasts(prev => [{
      id,
      mensaje,
      tipo,
      timestamp: new Date().toISOString()
    }, ...prev].slice(0, 5));
    
    // Auto-remover después de la duración
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, duracion);
    
    return id;
  }, []);
  
  // Remover un toast manualmente
  const removeToast = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);
  
  // Agregar alerta (historial)
  const agregarAlerta = useCallback((alerta) => {
    setAlertas(prev => [alerta, ...prev].slice(0, 100));
  }, []);

  // ============================================
  // ESCUCHAR EVENTOS DE WEBSOCKET
  // ============================================
  useEffect(() => {
    if (lastMessage) {
      console.log('📨 EventContext recibió:', lastMessage.type, lastMessage.data);
      
      const ahora = new Date();
      
      switch (lastMessage.type) {
        case 'MOVIMIENTO_LOTE':
          // Actualizar último movimiento
          setUltimoMovimiento(lastMessage.data);
          
          // Agregar a movimientos recientes
          setMovimientosRecientes(prev => [{
            ...lastMessage.data,
            timestamp: ahora,
            id: Date.now()
          }, ...prev].slice(0, 20));
          
          // Agregar alerta
          agregarAlerta({
            id: Date.now(),
            mensaje: `📦 Lote ${lastMessage.data.lote} movido de ${lastMessage.data.desde} a ${lastMessage.data.hacia}`,
            tipo: 'movimiento',
            timestamp: ahora
          });
          
          // Agregar notificación
          agregarNotificacion(`📦 Lote ${lastMessage.data.lote} movido de ${lastMessage.data.desde} a ${lastMessage.data.hacia}`, 'movimiento');
          
          // Agregar toast flotante
          agregarToast(`Lote ${lastMessage.data.lote} movido a ${lastMessage.data.hacia}`, 'movimiento', 4000);
          
          // Recargar estadísticas
          cargarEstadisticas();
          
          // Si llegó a Diseño, recargar lotes de diseño
          if (lastMessage.data.hacia === 'Diseño') {
            cargarLotesPendientesDiseno();
          }
          
          // Si llegó a Calidad, recargar lotes de calidad
          if (lastMessage.data.hacia === 'Calidad') {
            cargarLotesPendientesCalidad();
          }
          
          // Si llegó a máquinas, recargar lotes de producción
          if (lastMessage.data.hacia === 'Sublimado' || lastMessage.data.hacia === 'Plotter') {
            cargarLotesPendientesMaquinas();
          }
          break;
          
        case 'NUEVO_LOTE':
          // Recargar estadísticas
          cargarEstadisticas();
          
          // Agregar alerta
          agregarAlerta({
            id: Date.now(),
            mensaje: `🆕 Nuevo lote: ${lastMessage.data.lote.codigo} creado en ${lastMessage.data.lote.areaActual}`,
            tipo: 'nuevo_lote',
            timestamp: ahora
          });
          
          // Agregar notificación
          agregarNotificacion(`🆕 Nuevo lote ${lastMessage.data.lote.codigo} creado`, 'nuevo_lote');
          
          // Agregar toast
          agregarToast(`Nuevo lote ${lastMessage.data.lote.codigo} disponible`, 'nuevo_lote', 5000);
          
          // Si el lote se creó en Diseño, agregar a pendientes
          if (lastMessage.data.lote.areaActual === 'Diseño') {
            setLotesPendientesDiseno(prev => [lastMessage.data.lote, ...prev]);
          }
          break;
          
        case 'NUEVO_LOTE_DISENO':
          setLotesPendientesDiseno(prev => [{
            ...lastMessage.data,
            id: Date.now(),
            fechaInicio: new Date().toISOString()
          }, ...prev]);
          
          agregarNotificacion(`🎨 Lote ${lastMessage.data.lote} llegó a Diseño`, 'success');
          agregarToast(`Lote ${lastMessage.data.lote} listo en Diseño`, 'success', 4000);
          break;
          
        case 'LOTE_EN_CALIDAD':
          cargarLotesPendientesCalidad();
          agregarNotificacion(`✅ Lote ${lastMessage.data.lote} en espera de inspección`, 'info');
          agregarToast(`Lote ${lastMessage.data.lote} requiere inspección`, 'warning', 5000);
          break;
          
        case 'LOTE_EN_PRODUCCION':
          cargarLotesPendientesMaquinas();
          agregarNotificacion(`⚙️ Lote ${lastMessage.data.lote} listo para producción en ${lastMessage.data.maquina}`, 'info');
          agregarToast(`Lote ${lastMessage.data.lote} en producción`, 'info', 4000);
          break;
          
        case 'LOTE_FINALIZADO':
          // Eliminar de pendientes cuando se finaliza
          setLotesPendientesDiseno(prev => prev.filter(l => l.codigo !== lastMessage.data.lote));
          setLotesPendientesCalidad(prev => prev.filter(l => l.codigo !== lastMessage.data.lote));
          setLotesPendientesMaquinas(prev => prev.filter(l => l.codigo !== lastMessage.data.lote));
          
          agregarNotificacion(`🏆 Lote ${lastMessage.data.lote} finalizado con éxito`, 'completado');
          agregarToast(`Lote ${lastMessage.data.lote} completado`, 'completado', 5000);
          cargarEstadisticas();
          break;
          
        case 'LOTE_ELIMINADO':
          // Eliminar de todas las listas
          setLotesPendientesDiseno(prev => prev.filter(l => l.codigo !== lastMessage.data.lote));
          setLotesPendientesCalidad(prev => prev.filter(l => l.codigo !== lastMessage.data.lote));
          setLotesPendientesMaquinas(prev => prev.filter(l => l.codigo !== lastMessage.data.lote));
          
          agregarNotificacion(`🗑️ Lote ${lastMessage.data.lote} eliminado`, 'warning');
          agregarToast(`Lote ${lastMessage.data.lote} eliminado`, 'warning', 4000);
          cargarEstadisticas();
          break;
          
        default:
          break;
      }
    }
  }, [lastMessage, cargarEstadisticas, cargarLotesPendientesDiseno, cargarLotesPendientesCalidad, cargarLotesPendientesMaquinas, agregarNotificacion, agregarToast, agregarAlerta]);

  // ============================================
  // CARGA INICIAL
  // ============================================
  useEffect(() => {
    const init = async () => {
      await cargarEstadisticas();
      await cargarLotesPendientesDiseno();
      await cargarLotesPendientesCalidad();
      await cargarLotesPendientesMaquinas();
    };
    init();
  }, [cargarEstadisticas, cargarLotesPendientesDiseno, cargarLotesPendientesCalidad, cargarLotesPendientesMaquinas]);

  // ============================================
  // FUNCIONES PARA EMITIR EVENTOS
  // ============================================
  
  const emitirEvento = useCallback((tipo, data) => {
    if (sendMessage) {
      sendMessage({ type: tipo, data, timestamp: new Date() });
    }
  }, [sendMessage]);

  // Funciones para marcar lotes como procesados
  const marcarLoteProcesadoDiseno = useCallback((loteId) => {
    setLotesPendientesDiseno(prev => prev.filter(l => l.id !== loteId));
  }, []);

  const marcarLoteProcesadoCalidad = useCallback((loteId) => {
    setLotesPendientesCalidad(prev => prev.filter(l => l.id !== loteId));
  }, []);

  const marcarLoteProcesadoMaquinas = useCallback((loteId) => {
    setLotesPendientesMaquinas(prev => prev.filter(l => l.id !== loteId));
  }, []);

  // Limpiar alertas
  const limpiarAlertas = useCallback(() => {
    setAlertas([]);
  }, []);

  // Actualizar manualmente las estadísticas
  const actualizarEstadisticas = useCallback(() => {
    cargarEstadisticas();
  }, [cargarEstadisticas]);

  // Recargar lotes manualmente
  const recargarLotesDiseno = useCallback(() => cargarLotesPendientesDiseno(), [cargarLotesPendientesDiseno]);
  const recargarLotesCalidad = useCallback(() => cargarLotesPendientesCalidad(), [cargarLotesPendientesCalidad]);
  const recargarLotesMaquinas = useCallback(() => cargarLotesPendientesMaquinas(), [cargarLotesPendientesMaquinas]);

  return (
    <EventContext.Provider value={{
      // Estado de conexión
      wsConnected,
      
      // Movimientos
      ultimoMovimiento,
      movimientosRecientes,
      
      // Lotes pendientes por módulo
      lotesPendientesDiseno,
      lotesPendientesCalidad,
      lotesPendientesMaquinas,
      
      // Alertas y notificaciones
      alertas,
      notificaciones,
      toasts,
      
      // Estadísticas
      estadisticas,
      
      // Funciones de notificaciones
      agregarNotificacion,
      marcarNotificacionComoLeida,
      marcarTodasComoLeidas,
      limpiarNotificaciones,
      notificacionesNoLeidas,
      
      // Funciones de toasts
      agregarToast,
      removeToast,
      
      // Acciones generales
      emitirEvento,
      marcarLoteProcesadoDiseno,
      marcarLoteProcesadoCalidad,
      marcarLoteProcesadoMaquinas,
      limpiarAlertas,
      actualizarEstadisticas,
      
      // Funciones de carga manual
      recargarLotesDiseno,
      recargarLotesCalidad,
      recargarLotesMaquinas,
      recargarEstadisticas: cargarEstadisticas
    }}>
      {children}
    </EventContext.Provider>
  );
};