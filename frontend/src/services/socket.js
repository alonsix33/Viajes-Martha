import { io } from 'socket.io-client'

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3000'
let socket = null

/**
 * Una sola conexión para toda la app. Reintenta sin rendirse (antes se rendía a
 * los 5 intentos y Marta se quedaba con datos viejos tras dejar el teléfono).
 */
export const conectar = () => {
  if (!socket) socket = io(SOCKET_URL, { reconnection: true, reconnectionDelay: 1000, reconnectionDelayMax: 10000, transports: ['websocket', 'polling'] })
  return socket
}
export const desconectar = () => { if (socket) { socket.disconnect(); socket = null } }
