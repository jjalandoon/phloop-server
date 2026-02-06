import { FastifyInstance } from 'fastify';
import { googleMapService } from './google-map.service.js';
import { config } from '../config/index.js';
import { voteService } from './vote.service.js';
import { panoramaService } from './panorama.service.js';
import { databaseService } from './database.service.js';
import { checkpointService } from './checkpoint.service.js';
import { voteHistoryService } from './vote-history.service.js';
import { routeProgressService } from './route-progress.service.js';
import { checkpointProximityService } from './checkpoint-proximity.service.js';
import { checkpointProgressService } from './checkpoint-progress.service.js';

export async function registerServices(app: FastifyInstance): Promise<void> {
  app.decorate('googleMapService', googleMapService(config.googleMaps));
  app.decorate('panoramaService', panoramaService(app));
  app.decorate('voteService', voteService(app));

  // MongoDB services (only if MongoDB is configured)
  if (config.mongodb?.uri) {
    app.decorate('databaseService', databaseService(app));
    app.decorate('checkpointService', checkpointService(app));
    app.decorate('voteHistoryService', voteHistoryService(app));
    app.decorate('routeProgressService', routeProgressService(app));
    app.decorate('checkpointProgressService', checkpointProgressService(app));
    app.decorate('checkpointProximityService', checkpointProximityService(app));

    // Initialize database indexes after services are registered
    await app.databaseService.initializeIndexes();
  }

  app.log.info('Services registered successfully');
}
