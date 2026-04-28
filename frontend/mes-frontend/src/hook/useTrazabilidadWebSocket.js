// src/hooks/useTrazabilidadWebSocket.js
import { useEffect, useRef, useState, useCallback } from 'react';

// ============================================
// ✅ CORREGIDO - Apuntando a tu servidor local
// ============================================
const WS_URL = 'ws://localhost:5002';  // 🔥 CAMBIADO a tu servidor local

// Eventos que tu servidor envía (basado en tu server.js)
export const EVENTOS = {
  CONNECTED: 'CONNECTED',
  MOVIMIENTO_LOTE: 'MOVIMIENTO_LOTE',      // Cuando se mueve un lote
  LOTE_ACTUALIZADO: 'LOTE_ACTUALIZADO',    // Cuando se actualiza un lote
  NUEVO_LOTE: 'NUEVO_LOTE',                // Cuando se crea un lote
  LOTE_TOMADO: 'LOTE_TOMADO',              // Cuando un diseñador toma un lote
  LOTE_FINALIZADO: 'LOTE_FINALIZADO',      // Cuando se finaliza un lote
  PRODUCCION_FINALIZADA: 'PRODUCCION_FINALIZADA',
  LOTE_ASIGNADO_PRIVADO: 'LOTE_ASIGNADO_PRIVADO',
  NUEVO_LOTE_CALIDAD: 'NUEVO_LOTE_CALIDAD'
};

export const useTrazabilidadWebSocket = (nombreInterfaz, onMessageCallback) => {
  const [conectado, setConectado] = useState(false);
  const [ultimoMovimiento, setUltimoMovimiento] = useState(null);
  const [lotesGlobales, setLotesGlobales] = useState([]);
  const wsRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);

  const conectar = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;
    
    console.log(`🔌 ${nombreInterfaz} conectando a ${WS_URL}...`);
    
    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;
    
    ws.onopen = () => {
      console.log(`✅ ${nombreInterfaz} conectado al servidor`);
      setConectado(true);
      // Enviar identificación de la interfaz
      ws.send(JSON.stringify({ type: 'IDENTIFICAR', interfaz: nombreInterfaz }));
    };
    
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        console.log(`📡 ${nombreInterfaz} recibió:`, data.type, data.data);
        
        // Manejar eventos específicos
        switch (data.type) {
          case 'MOVIMIENTO_LOTE':
            setUltimoMovimiento({
              lote: data.data.loteCodigo,
              desde: data.data.desde,
              hacia: data.data.hacia,
              operador: data.data.operador,
              timestamp: data.timestamp
            });
            break;
          case 'LOTE_ACTUALIZADO':
            // Actualizar lista global si es necesario
            if (data.data.lote) {
              setLotesGlobales(prev => {
                const exists = prev.find(l => l.id === data.data.lote.id);
                if (exists) {
                  return prev.map(l => l.id === data.data.lote.id ? data.data.lote : l);
                }
                return [data.data.lote, ...prev];
              });
            }
            break;
          case 'NUEVO_LOTE':
            if (data.data.lote) {
              setLotesGlobales(prev => [data.data, ...prev]);
            }
            break;
          default:
            break;
        }
        
        // Llamar al callback específico de cada interfaz
        if (onMessageCallback) {
          onMessageCallback(data);
        }
      } catch (error) {
        console.error('Error parsing message:', error);
      }
    };
    
    ws.onerror = (error) => {
      console.error(`❌ ${nombreInterfaz} error:`, error);
      setConectado(false);
    };
    
    ws.onclose = () => {
      console.log(`🔌 ${nombreInterfaz} desconectado, reconectando en 3s...`);
      setConectado(false);
      reconnectTimeoutRef.current = setTimeout(() => conectar(), 3000);
    };
  }, [nombreInterfaz, onMessageCallback]);

  useEffect(() => {
    conectar();
    return () => {
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, [conectar]);

  return {
    conectado,
    ultimoMovimiento,
    lotesGlobales,
    wsRef: wsRef.current
  };
};