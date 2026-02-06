import { Server as SocketIOServer, Socket } from 'socket.io';
import type { GeoJSONFeature, GeoJSONFeatureCollection } from './geojson.js';

// Events sent from server to client
export interface ServerToClientEvents {
  connected: (data: { message: string }) => void;
  panorama_update: (data: {
    pano: string;
    heading: string;
    timestamp: string;
  }) => void;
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
  vote_history_update: (data: GeoJSONFeature<{
    cycleStartTime: string;
    cycleEndTime: string;
    fromPanoId: string;
    toPanoId: string;
    winningLabel: string;
    winningHeading: number | null;
    totalVotes: number;
    totalVoters: number;
  }>) => void;
  initial_history: (data: GeoJSONFeatureCollection<{
    cycleStartTime: string;
    cycleEndTime: string;
    fromPanoId: string;
    toPanoId: string;
    winningLabel: string;
    winningHeading: number | null;
    totalVotes: number;
    totalVoters: number;
  }>) => void;
  checkpoints_list: (data: {
    checkpoints: GeoJSONFeatureCollection<{
      name: string;
      description?: string;
      order: number;
      panoId?: string;
      region?: string;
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

// Events sent from client to server
export interface ClientToServerEvents {
  vote: (
    data: { pano: string },
    callback?: (response: { success: boolean; message: string }) => void
  ) => void;
}

// Socket.IO types
export type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents>;
export type TypedServer = SocketIOServer<ClientToServerEvents, ServerToClientEvents>;
