import 'fastify';
import type { TypedServer } from './socket.js';
import type { GoogleMapService } from '../services/google-map.service.js';
import type { VoteService } from '../services/vote.service.js';
import type { PanoramaService } from '../services/panorama.service.js';
import type { DatabaseService } from '../services/database.service.js';
import type { CheckpointService } from '../services/checkpoint.service.js';
import type { VoteHistoryService } from '../services/vote-history.service.js';
import type { RouteProgressService } from '../services/route-progress.service.js';
import type { CheckpointProximityService } from '../services/checkpoint-proximity.service.js';
import type { CheckpointProgressService } from '../services/checkpoint-progress.service.js';

declare module 'fastify' {
  interface FastifyInstance {
    io: TypedServer;
    votedClients: Set<string>;
    googleMapService: GoogleMapService;
    voteService: VoteService;
    panoramaService: PanoramaService;
    databaseService: DatabaseService;
    checkpointService: CheckpointService;
    voteHistoryService: VoteHistoryService;
    routeProgressService: RouteProgressService;
    checkpointProgressService: CheckpointProgressService;
    checkpointProximityService: CheckpointProximityService;
  }
}
