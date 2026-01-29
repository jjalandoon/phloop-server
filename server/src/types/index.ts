import 'fastify';
import { TypedServer } from './socket';
import { GoogleMapService } from '../services/google-map.service';
import { VoteService } from '../services/vote.service';
import { PanoramaService } from '../services/panorama.service';

declare module 'fastify' {
  interface FastifyInstance {
    // Add custom instance properties here
    googleMapService: GoogleMapService;
    voteService: VoteService;
    panoramaService: PanoramaService;
    io: TypedServer;
    votedClients: Set<string>; // Store socket IDs instead of WebSocket instances
  }

  interface FastifyRequest {
    // Add custom request properties here
  }
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginationParams {
  page: number;
  limit: number;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
