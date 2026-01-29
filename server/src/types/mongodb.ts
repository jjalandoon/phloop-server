import type { ObjectId } from 'mongodb';
import type { GeoJSONPoint, GeoJSONLineString } from './geojson.js';

// Checkpoint document - represents locations users need to visit in the PH Loop
export interface CheckpointDocument {
  _id?: ObjectId;
  name: string; // Display name for the checkpoint
  description?: string; // Optional description
  order: number; // Sequence order in the loop (1, 2, 3, ...)
  location: GeoJSONPoint; // GeoJSON Point for MapLibre
  panoId?: string; // Google Street View panorama ID (if available)
  heading?: number; // Default heading for the panorama
  region?: string; // Region/province in the Philippines
  isActive: boolean; // Whether this checkpoint is currently active
  metadata?: {
    imageUrl?: string; // Optional image for the checkpoint
    difficulty?: 'easy' | 'medium' | 'hard';
    estimatedTime?: number; // Estimated time in minutes
    tags?: string[]; // Categories or tags
    [key: string]: unknown;
  };
  createdAt: Date;
  updatedAt: Date;
}

// Vote history document - tracks all voting cycles and movements
export interface VoteHistoryDocument {
  _id?: ObjectId;
  cycleStartTime: Date; // When the vote cycle started
  cycleEndTime: Date; // When the vote cycle ended
  fromLocation: {
    panoId: string;
    heading: number;
    coordinates: GeoJSONPoint; // GeoJSON Point
  };
  toLocation: {
    panoId: string;
    heading: number;
    coordinates: GeoJSONPoint; // GeoJSON Point
  };
  votingOptions: Array<{
    panoId: string;
    label: string;
    heading: number | null;
    votes: number; // Number of votes received
  }>;
  winningOption: {
    panoId: string;
    label: string;
    heading: number | null;
    votes: number;
  };
  totalVoters: number; // Total number of unique voters
  metadata?: {
    weatherCondition?: string;
    timeOfDay?: 'morning' | 'afternoon' | 'evening' | 'night';
    [key: string]: unknown;
  };
  createdAt: Date;
}

// Route progress document - tracks the accumulated route as a GeoJSON LineString
export interface RouteProgressDocument {
  _id?: ObjectId;
  sessionId: string; // Unique session identifier
  startTime: Date; // When the route started
  lastUpdateTime: Date; // Last update timestamp
  route: GeoJSONLineString; // GeoJSON LineString for MapLibre (the path taken)
  waypoints: Array<{
    panoId: string;
    heading: number;
    timestamp: Date;
    coordinates: [number, number]; // [longitude, latitude]
  }>;
  currentCheckpoint?: ObjectId; // Reference to current checkpoint (if reached)
  checkpointsReached: ObjectId[]; // Array of reached checkpoint IDs
  totalDistance?: number; // Total distance traveled in meters
  isActive: boolean; // Whether this route is still active
  metadata?: {
    startLocation?: string;
    currentLocation?: string;
    [key: string]: unknown;
  };
  createdAt: Date;
  updatedAt: Date;
}

// Vote statistics document - aggregated stats for analytics
export interface VoteStatisticsDocument {
  _id?: ObjectId;
  period: 'hourly' | 'daily' | 'weekly' | 'monthly';
  periodStart: Date;
  periodEnd: Date;
  totalVotes: number;
  totalCycles: number;
  uniqueLocationsVisited: number;
  popularDirections: Array<{
    label: string;
    count: number;
  }>;
  averageVotersPerCycle: number;
  metadata?: {
    [key: string]: unknown;
  };
  createdAt: Date;
}
