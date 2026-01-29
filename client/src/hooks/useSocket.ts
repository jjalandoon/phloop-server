import { useEffect, useState, useCallback, useRef } from 'react';
import { io, Socket } from 'socket.io-client';

type ConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'error';

interface ServerToClientEvents {
  connected: (data: { message: string }) => void;
  panorama_update: (data: { pano: string; heading: string; timestamp: string }) => void;
  panorama_coordinates: (data: {
    coordinates: { lat: number; lng: number };
    heading: string;
    timestamp: string;
  }) => void;
  vote_cycle: (data: {
    directions: { pano: string; label: string; heading: number | null }[];
    timestamp: string;
    timer: {
      startTime: number;
      durationMs: number;
      remainingMs: number;
      elapsedMs: number;
    };
  }) => void;
  vote_success: (data: { message: string; pano: string }) => void;
  vote_error: (data: { message: string; pano?: string }) => void;
}

interface ClientToServerEvents {
  vote: (
    data: { pano: string },
    callback?: (response: { success: boolean; message: string }) => void
  ) => void;
}

type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

interface UseSocketOptions {
  onConnected?: (data: { message: string }) => void;
  onPanoramaUpdate?: (data: { pano: string; heading: string; timestamp: string }) => void;
  onPanoramaCoordinates?: (data: {
    coordinates: { lat: number; lng: number };
    heading: string;
    timestamp: string;
  }) => void;
  onVoteCycle?: (data: {
    directions: { pano: string; label: string; heading: number | null }[];
    timestamp: string;
    timer: {
      startTime: number;
      durationMs: number;
      remainingMs: number;
      elapsedMs: number;
    };
  }) => void;
  onVoteSuccess?: (data: { message: string; pano: string }) => void;
  onVoteError?: (data: { message: string; pano?: string }) => void;
}

export function useSocket(url: string, options: UseSocketOptions = {}) {
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const socketRef = useRef<TypedSocket | null>(null);

  useEffect(() => {
    // Create Socket.IO connection
    const socket: TypedSocket = io(url, {
      transports: ['websocket', 'polling'], // Try WebSocket first, fallback to polling
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 30000,
      timeout: 20000,
    });

    socketRef.current = socket;

    // Connection events
    socket.on('connect', () => {
      setStatus('connected');
      console.log('Socket.IO connected');
    });

    socket.on('disconnect', () => {
      setStatus('disconnected');
      console.log('Socket.IO disconnected');
    });

    socket.on('connect_error', (error) => {
      setStatus('error');
      console.error('Socket.IO connection error:', error);
    });

    // Custom event listeners
    socket.on('connected', (data) => {
      options.onConnected?.(data);
    });

    socket.on('panorama_update', (data) => {
      options.onPanoramaUpdate?.(data);
    });

    socket.on('panorama_coordinates', (data) => {
      options.onPanoramaCoordinates?.(data);
    });

    socket.on('vote_cycle', (data) => {
      options.onVoteCycle?.(data);
    });

    socket.on('vote_success', (data) => {
      options.onVoteSuccess?.(data);
    });

    socket.on('vote_error', (data) => {
      options.onVoteError?.(data);
    });

    // Cleanup on unmount
    return () => {
      socket.close();
    };
  }, [url]); // Reconnect if URL changes

  const sendVote = useCallback((pano: string) => {
    socketRef.current?.emit('vote', { pano }, (response) => {
      console.log('Vote response:', response);
    });
  }, []);

  const reconnect = useCallback(() => {
    socketRef.current?.connect();
  }, []);

  return {
    status,
    sendVote,
    reconnect,
    socket: socketRef.current,
  };
}
