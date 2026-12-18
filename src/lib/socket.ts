import { io, type Socket } from 'socket.io-client';
import { env } from './env';

/** Creates an authenticated Socket.IO client targeting the backend /ws namespace. */
export function createRealtimeSocket(token?: string): Socket {
  return io(env.VITE_WS_URL, {
    autoConnect: false,
    transports: ['websocket', 'polling'],
    auth: token ? { token } : undefined,
  });
}
