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
  const [notificaciones, setNotificaciones] = useState([]);
  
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
            tipo: 'info',
            timestamp: ahora
          });
          
          // Recargar estadísticas
          cargarEstadisticas();
          
          // Si llegó a Diseño, recargar lotes de diseño
          if (lastMessage.data.hacia === 'Diseño') {
            cargarLotesPendientesDiseno();
            agregarNotificacion(`🎨 Nuevo lote ${lastMessage.data.lote} disponible en Diseño`, 'success');
          }
          
          // Si llegó a Calidad, recargar lotes de calidad
          if (lastMessage.data.hacia === 'Calidad') {
            cargarLotesPendientesCalidad();
            agregarNotificacion(`✅ Lote ${lastMessage.data.lote} listo para inspección en Calidad`, 'success');
          }
          
          // Si llegó a máquinas, recargar lotes de producción
          if (lastMessage.data.hacia === 'Sublimado' || lastMessage.data.hacia === 'Plotter') {
            cargarLotesPendientesMaquinas();
            agregarNotificacion(`🖨️ Lote ${lastMessage.data.lote} listo para producción en ${lastMessage.data.hacia}`, 'success');
          }
          break;
          
        case 'NUEVO_LOTE':
          // Recargar estadísticas
          cargarEstadisticas();
          
          // Agregar alerta
          agregarAlerta({
            id: Date.now(),
            mensaje: `🆕 Nuevo lote: ${lastMessage.data.lote.codigo} creado en ${lastMessage.data.lote.areaActual}`,
            tipo: 'success',
            timestamp: ahora
          });
          
          // Si el lote se creó en Diseño, agregar a pendientes
          if (lastMessage.data.lote.areaActual === 'Diseño') {
            setLotesPendientesDiseno(prev => [lastMessage.data.lote, ...prev]);
            agregarNotificacion(`🎨 Nuevo lote ${lastMessage.data.lote.codigo} disponible en Diseño`, 'success');
          }
          break;
          
        case 'NUEVO_LOTE_DISENO':
          setLotesPendientesDiseno(prev => [{
            ...lastMessage.data,
            id: Date.now(),
            fechaInicio: new Date().toISOString()
          }, ...prev]);
          
          agregarNotificacion(`🎨 Lote ${lastMessage.data.lote} llegó a Diseño - Listo para tomar`, 'success');
          break;
          
        case 'LOTE_EN_CALIDAD':
          cargarLotesPendientesCalidad();
          agregarNotificacion(`✅ Lote ${lastMessage.data.lote} en espera de inspección de calidad`, 'info');
          break;
          
        case 'LOTE_EN_PRODUCCION':
          cargarLotesPendientesMaquinas();
          agregarNotificacion(`⚙️ Lote ${lastMessage.data.lote} listo para producción en ${lastMessage.data.maquina}`, 'info');
          break;
          
        case 'LOTE_FINALIZADO':
          // Eliminar de pendientes cuando se finaliza
          setLotesPendientesDiseno(prev => prev.filter(l => l.codigo !== lastMessage.data.lote));
          setLotesPendientesCalidad(prev => [...prev, lastMessage.data]);
          
          agregarNotificacion(`🏆 Lote ${lastMessage.data.lote} finalizado con éxito`, 'success');
          cargarEstadisticas();
          break;
          
        case 'LOTE_ELIMINADO':
          // Eliminar de todas las listas
          setLotesPendientesDiseno(prev => prev.filter(l => l.codigo !== lastMessage.data.lote));
          setLotesPendientesCalidad(prev => prev.filter(l => l.codigo !== lastMessage.data.lote));
          setLotesPendientesMaquinas(prev => prev.filter(l => l.codigo !== lastMessage.data.lote));
          
          agregarNotificacion(`🗑️ Lote ${lastMessage.data.lote} eliminado`, 'warning');
          cargarEstadisticas();
          break;
          
        default:
          break;
      }
    }
  }, [lastMessage, cargarEstadisticas, cargarLotesPendientesDiseno, cargarLotesPendientesCalidad, cargarLotesPendientesMaquinas]);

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
  // FUNCIONES DE UTILIDAD
  // ============================================
  
  const agregarAlerta = useCallback((alerta) => {
    setAlertas(prev => [alerta, ...prev].slice(0, 50));
  }, []);

  const agregarNotificacion = useCallback((mensaje, tipo = 'info') => {
    const id = Date.now();
    setNotificaciones(prev => [{
      id,
      mensaje,
      tipo,
      timestamp: new Date()
    }, ...prev].slice(0, 20));
    
    setTimeout(() => {
      setNotificaciones(prev => prev.filter(n => n.id !== id));
    }, 5000);
  }, []);

  // Función para emitir eventos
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

  const limpiarNotificaciones = useCallback(() => {
    setNotificaciones([]);
  }, []);

  // Actualizar manualmente las estadísticas
  const actualizarEstadisticas = useCallback(() => {
    cargarEstadisticas();
  }, [cargarEstadisticas]);

  // Obtener notificaciones no leídas
  const notificacionesNoLeidas = useCallback(() => {
    return notificaciones.filter(n => !n.leida);
  }, [notificaciones]);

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
      
      // Estadísticas
      estadisticas,
      
      // Acciones
      emitirEvento,
      marcarLoteProcesadoDiseno,
      marcarLoteProcesadoCalidad,
      marcarLoteProcesadoMaquinas,
      agregarNotificacion,
      limpiarAlertas,
      limpiarNotificaciones,
      actualizarEstadisticas,
      notificacionesNoLeidas,
      
      // Funciones de carga (por si se necesitan manualmente)
      recargarLotesDiseno: cargarLotesPendientesDiseno,
      recargarLotesCalidad: cargarLotesPendientesCalidad,
      recargarLotesMaquinas: cargarLotesPendientesMaquinas,
      recargarEstadisticas: cargarEstadisticas
    }}>
      {children}
    </EventContext.Provider>
  );
};