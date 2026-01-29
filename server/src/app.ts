import Fastify, { FastifyInstance } from 'fastify';
import { Server as SocketIOServer } from 'socket.io';
import { config } from './config/index.js';
import { registerPlugins } from './plugins/index.js';
import { registerRoutes } from './routes/index.js';
import { registerServices } from './services/index.js';
import type { ClientToServerEvents, ServerToClientEvents } from './types/socket.js';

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
    // Check if there's a cached panorama before initializing
    try {
      const hasStoredPano = await app.panoramaService.hasCurrentPanorama();

      if (hasStoredPano) {
        // Get cached pano data and use it to initialize Google Maps
        const cachedData = await app.redis.get('panorama:current');
        if (cachedData) {
          const parsed = JSON.parse(cachedData);
          app.log.info(
            { pano: parsed.pano, heading: parsed.heading },
            'Initializing Google Maps with cached panorama'
          );

          // Initialize with cached pano ID and heading
          await app.googleMapService.initialize({
            pano: parsed.pano,
            heading: parsed.heading || '45',
          });

          app.log.info({ pano: parsed.pano }, 'Google Maps initialized with cached panorama');
        }
      } else {
        // No cached pano, initialize with default coordinates
        app.log.info('No cached panorama found, initializing with default coordinates');
        await app.googleMapService.initialize();

        // Get and save the pano ID from default coordinates
        const { pano, heading } = await app.googleMapService.getCurrentPanoWithHeading();
        await app.panoramaService.setCurrentPanorama(pano, heading);
        app.log.info({ pano, heading }, 'Initialized Redis with panorama from default coordinates');
      }
    } catch (error) {
      app.log.error({ error }, 'Failed to initialize Google Maps with panorama');
      // Fallback: try initializing with defaults
      try {
        await app.googleMapService.initialize();
      } catch (fallbackError) {
        app.log.error({ error: fallbackError }, 'Failed to initialize Google Maps service');
        throw fallbackError;
      }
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
