import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';

const WebSocketContext = createContext(null);

export const useWebSocket = () => {
  const context = useContext(WebSocketContext);
  if (!context) {
    throw new Error('useWebSocket debe usarse dentro de WebSocketProvider');
  }
  return context;
};

export const WebSocketProvider = ({ children }) => {
  const [connected, setConnected] = useState(false);
  const [lastMessage, setLastMessage] = useState(null);
  const [movimientos, setMovimientos] = useState([]);
  const [nuevosLotes, setNuevosLotes] = useState([]);
  const wsRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);

  const WS_URL = 'ws://localhost:5002';

  const connect = useCallback(() => {
    try {
      if (wsRef.current?.readyState === WebSocket.OPEN) return;

      const ws = new WebSocket(WS_URL);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log('✅ WebSocket conectado a', WS_URL);
        setConnected(true);
        
        if (reconnectTimeoutRef.current) {
          clearTimeout(reconnectTimeoutRef.current);
          reconnectTimeoutRef.current = null;
        }
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          console.log('📨 Mensaje WebSocket:', data.type, data);
          setLastMessage(data);
          
          switch (data.type) {
            case 'MOVIMIENTO_LOTE':
              setMovimientos(prev => [data, ...prev.slice(0, 49)]);
              break;
            case 'NUEVO_LOTE':
              setNuevosLotes(prev => [data, ...prev.slice(0, 9)]);
              break;
            default:
              break;
          }
        } catch (error) {
          console.error('Error parsing WebSocket message:', error);
        }
      };

      ws.onerror = (error) => {
        console.error('❌ WebSocket error:', error);
        setConnected(false);
      };

      ws.onclose = () => {
        console.log('❌ WebSocket desconectado');
        setConnected(false);
        
        reconnectTimeoutRef.current = setTimeout(() => {
          console.log('🔄 Intentando reconectar WebSocket...');
          connect();
        }, 3000);
      };
    } catch (error) {
      console.error('Error creating WebSocket:', error);
      setTimeout(connect, 3000);
    }
  }, []);

  useEffect(() => {
    connect();
    
    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [connect]);

  const sendMessage = useCallback((message) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(message));
      return true;
    }
    return false;
  }, []);

  return (
    <WebSocketContext.Provider value={{
      connected,
      lastMessage,
      movimientos,
      nuevosLotes,
      sendMessage
    }}>
      {children}
    </WebSocketContext.Provider>
  );
};