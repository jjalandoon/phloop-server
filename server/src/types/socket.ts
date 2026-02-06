import { Server as SocketIOServer, Socket } from 'socket.io';
import type { GeoJSONFeature, GeoJSONFeatureCollection } from './geojson.js';

// Event type interfaces
export interface FerryTeleportEvent {
  from: {
    checkpointName: string;
    order: number;
    coordinates: [number, number];
  };
  to: {
    checkpointName: string;
    order: number;
    coordinates: [number, number];
    panoId: string;
    heading: number;
  };
  journeyDescription: string;
  timestamp: string;
}

export interface CheckpointProgressEvent {
  currentCheckpoint: number; // Order of next checkpoint (1-35)
  totalCheckpoints: number; // 35
  checkpointsReached: number[]; // Array of completed orders
  distanceToNext: number; // Meters to next checkpoint
  nextCheckpointName: string;
  nextCheckpointType: 'landmark' | 'ferry';
  loopProgress: number; // Percentage (0-100)
}

export interface CheckpointReachedEvent {
  checkpointId: string;
  order: number;
  name: string;
  type: 'landmark' | 'ferry'; // NEW
  timestamp: string;
  distance: number;

  // If ferry checkpoint
  ferryDestination?: {
    destinationName: string;
    nextCheckpointOrder: number;
  };
}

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
  checkpoint_reached: (data: CheckpointReachedEvent) => void;
  ferry_teleport: (data: FerryTeleportEvent) => void;
  checkpoint_progress: (data: CheckpointProgressEvent) => void;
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
