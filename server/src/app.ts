import Fastify, { FastifyInstance } from 'fastify';
import { Server as SocketIOServer } from 'socket.io';
import { config } from './config/index.js';
import { registerPlugins } from './plugins/index.js';
import { registerRoutes } from './routes/index.js';
import { registerServices } from './services/index.js';
import type { ClientToServerEvents, ServerToClientEvents } from './types/socket.js';

interface LastKnownLocation {
  pano?: string;
  heading?: string;
  coordinates?: {
    lat: string;
    lng: string;
  };
}

export async function getLastKnownLocation(
  app: FastifyInstance
): Promise<LastKnownLocation> {
  // Try to get last location from vote history
  if (app.voteHistoryService) {
    try {
      const recentHistory = await app.voteHistoryService.getRecentVoteHistory(1, 0);

      if (recentHistory.length > 0) {
        const lastVote = recentHistory[0];
        const coords = lastVote.toLocation.coordinates.coordinates;
        if (!coords || coords.length !== 2) {
          app.log.warn({ coords }, 'Invalid coordinates in vote history');
          throw new Error('Invalid coordinate data in vote history');
        }
        const [lng, lat] = coords;

        app.log.info(
          {
            pano: lastVote.toLocation.panoId,
            heading: lastVote.toLocation.heading,
            coordinates: { lat, lng },
          },
          'Found last location from vote history'
        );

        return {
          pano: lastVote.toLocation.panoId,
          heading: lastVote.toLocation.heading.toString(),
          coordinates: {
            lat: lat.toString(),
            lng: lng.toString(),
          },
        };
      }

      app.log.info('No vote history found');
    } catch (error) {
      app.log.error({ error }, 'Failed to query vote history');
    }
  }

  // Fallback: get first checkpoint
  if (app.checkpointService) {
    try {
      const firstCheckpoint = await app.checkpointService.getCheckpointByOrder(1);

      if (firstCheckpoint) {
        const coords = firstCheckpoint.location.coordinates;
        if (!coords || coords.length !== 2) {
          app.log.warn({ coords }, 'Invalid coordinates in checkpoint');
          throw new Error('Invalid coordinate data in checkpoint');
        }
        const [lng, lat] = coords;

        app.log.info(
          {
            checkpoint: firstCheckpoint.name,
            coordinates: { lat, lng },
            panoId: firstCheckpoint.panoId,
          },
          'Using first checkpoint as starting location'
        );

        return {
          pano: firstCheckpoint.panoId,
          heading: firstCheckpoint.heading?.toString(),
          coordinates: {
            lat: lat.toString(),
            lng: lng.toString(),
          },
        };
      }

      app.log.warn('No checkpoints found in database');
    } catch (error) {
      app.log.error({ error }, 'Failed to query checkpoints');
    }
  }

  throw new Error(
    'Cannot determine starting location: no vote history and no checkpoints found'
  );
}

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: config.logger.level,
      transport:
        config.server.env === 'development'
          ? {
              target: 'pino-pretty',
              options: {
                translateTime: 'HH:MM:ss Z',
                ignore: 'pid,hostname',
              },
            }
          : undefined,
    },
    pluginTimeout: config.server.pluginTimeout,
  });

  await registerPlugins(app);

  // Create Socket.IO server instance
  const io = new SocketIOServer<ClientToServerEvents, ServerToClientEvents>(app.server, {
    cors: {
      origin: config.cors.origin,
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  // Decorate Fastify with Socket.IO instance
  app.decorate('io', io);

  // Initialize voted clients set (tracks votes per cycle using socket IDs)
  app.decorate('votedClients', new Set() as Set<string>);

  await registerRoutes(app);
  await registerServices(app);

  app.addHook('onReady', async () => {
    // Get last known location from database
    try {
      const lastLocation = await getLastKnownLocation(app);

      if (lastLocation.pano) {
        // Initialize with pano ID and heading
        app.log.info(
          { pano: lastLocation.pano, heading: lastLocation.heading },
          'Initializing Google Maps with pano from database'
        );

        await app.googleMapService.initialize({
          pano: lastLocation.pano,
          heading: lastLocation.heading || '45',
        });

        app.log.info(
          { pano: lastLocation.pano },
          'Google Maps initialized with pano from database'
        );
      } else if (lastLocation.coordinates) {
        // Initialize with coordinates
        app.log.info(
          { coordinates: lastLocation.coordinates },
          'Initializing Google Maps with coordinates from database'
        );

        await app.googleMapService.initialize({
          coordinates: lastLocation.coordinates,
        });

        app.log.info(
          { coordinates: lastLocation.coordinates },
          'Google Maps initialized with coordinates from database'
        );
      } else {
        throw new Error('Invalid location data: no pano or coordinates provided');
      }
    } catch (error) {
      app.log.error({ error }, 'Failed to initialize Google Maps from database');
      throw error;
    }
  });

  app.addHook('preClose', async () => {
    // Stop vote cycle
    app.voteService.stopCycle();

    // Close all Socket.IO connections gracefully
    app.io.disconnectSockets(true);
    app.votedClients.clear();
    app.log.info('Socket.IO cleanup completed');
  });

  app.addHook('onClose', async () => {
    await app.googleMapService.terminate();
  });

  return app;
}
