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

  // NEW FIELDS
  type: 'landmark' | 'ferry'; // Checkpoint type

  // Ferry-specific (only when type === 'ferry')
  ferryDestination?: {
    nextCheckpointOrder: number; // Order of destination checkpoint
    destinationName: string; // e.g., "Calapan Port, Mindoro"
    journeyDescription: string; // e.g., "2-hour ferry across Verde Island Passage"
  };

  metadata?: {
    imageUrl?: string; // Optional image for the checkpoint
    difficulty?: 'easy' | 'medium' | 'hard';
    estimatedTime?: number; // Estimated time in minutes
    tags?: string[]; // Categories or tags

    // NEW: For pre-verification
    verifiedPanoId?: string; // Verified accessible panorama ID
    verificationDate?: Date; // When Street View coverage was verified
    verificationDistance?: number; // Distance in meters from requested to verified location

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

// Route progress document - tracks the actual path with waypoints
export interface RouteProgressDocument {
  _id?: ObjectId;
  sessionId: string;
  startTime: Date;
  lastUpdateTime: Date;
  route: GeoJSONLineString; // Actual path traveled as LineString
  waypoints: Array<{
    panoId: string;
    heading: number;
    timestamp: Date;
    coordinates: [number, number];
  }>;
  checkpointsReached: ObjectId[]; // Checkpoint IDs reached
  currentCheckpoint?: ObjectId;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// Loop progress document - tracks loop progress for Philippines loop
export interface LoopProgressDocument {
  _id?: ObjectId;
  sessionId: string; // "global-session" or per-user
  currentCheckpointOrder: number; // Which checkpoint they're heading to (1-35)
  checkpointsReached: number[]; // Array of reached checkpoint orders

  lastReachedAt?: Date; // When last checkpoint was reached
  loopStartTime: Date; // When the loop began
  loopCompletedAt?: Date; // When loop was completed (reached checkpoint 1 again)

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
