import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { io, Socket } from 'socket.io-client';
import type { VoteHistoryFeature, VoteHistoryFeatureCollection, GeoJSONFeatureCollection } from '../types/geojson';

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
    isDeadEnd: boolean;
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
  vote_history_update: (data: VoteHistoryFeature) => void;
  initial_history: (data: VoteHistoryFeatureCollection) => void;
  checkpoints_list: (data: {
    checkpoints: GeoJSONFeatureCollection<{
      name: string;
      description?: string;
      order: number;
      panoId?: string;
      region?: string;
      metadata?: Record<string, unknown>;
    }>;
    completedIds: number[];
    nextCheckpoint: {
      name: string;
      order: number;
      coordinates: [number, number];
    } | null;
  }) => void;
  current_position_update: (data: {
    panoId: string;
    coordinates: [number, number];
    heading: number;
    timestamp: string;
  }) => void;
  checkpoint_reached: (data: {
    checkpointId: string;
    order: number;
    name: string;
    timestamp: string;
    distance: number;
  }) => void;
  vote_counts: (data: {
    counts: Record<string, number>;
    totalVotes: number;
    totalVoters: number;
    timestamp: string;
  }) => void;
}

interface ClientToServerEvents {
  vote: (
    data: { pano: string },
    callback?: (response: { success: boolean; message: string }) => void
  ) => void;
}

type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

interface SocketContextType {
  socket: TypedSocket | null;
  status: ConnectionStatus;
  reconnect: () => void;
}

const SocketContext = createContext<SocketContextType | undefined>(undefined);

export function SocketProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const [socket, setSocket] = useState<TypedSocket | null>(null);
  const wsUrl = import.meta.env.VITE_WS_URL || 'ws://localhost:3000';

  useEffect(() => {
    console.log('🔌 Initializing Socket.IO connection to:', wsUrl);

    // Create Socket.IO connection
    const newSocket: TypedSocket = io(wsUrl, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 30000,
      timeout: 20000,
    });

    // Connection events
    newSocket.on('connect', () => {
      setStatus('connected');
      console.log('✅ Socket.IO connected, ID:', newSocket.id);
    });

    newSocket.on('disconnect', () => {
      setStatus('disconnected');
      console.log('❌ Socket.IO disconnected');
    });

    newSocket.on('connect_error', (error) => {
      setStatus('error');
      console.error('⚠️ Socket.IO connection error:', error);
    });

    newSocket.on('connected', (data) => {
      console.log('👋 Server acknowledged connection:', data.message);
    });

    // Debug: Log all events
    newSocket.onAny((eventName, ...args) => {
      console.log(`📨 Socket event: ${eventName}`, args);
    });

    // Set socket after all listeners are attached
    setSocket(newSocket);

    // Cleanup on unmount
    return () => {
      console.log('🔌 Closing Socket.IO connection');
      newSocket.close();
    };
  }, [wsUrl]);

  const reconnect = () => {
    console.log('🔄 Attempting to reconnect...');
    socket?.connect();
  };

  return (
    <SocketContext.Provider value={{ socket, status, reconnect }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocketContext() {
  const context = useContext(SocketContext);
  if (context === undefined) {
    throw new Error('useSocketContext must be used within a SocketProvider');
  }
  return context;
}
