import { FastifyInstance, FastifyRequest } from 'fastify';
import healthRoutes from './health.js';
import voteRoutes from './vote.js';
import checkpointRoutes from './checkpoints.js';
import historyRoutes from './history.js';
import routeRoutes from './routes.js';
import { config } from '../config/index.js';

export async function registerRoutes(app: FastifyInstance): Promise<void> {
  app.route({
    method: 'GET',
    url: '/',
    handler: async (_request: FastifyRequest, reply) => {
      const endpoints: Record<string, string> = {
        health: '/health',
        votes: '/votes',
      };

      // Add MongoDB endpoints if available
      if (config.mongodb?.uri) {
        endpoints.checkpoints = '/checkpoints';
        endpoints.history = '/history';
        endpoints.routes = '/routes';
      }

      return reply.code(200).send({
        message: 'Welcome to Phloop Server',
        version: '1.0.0',
        endpoints,
      });
    },
  });

  await app.register(healthRoutes, { prefix: '/health' });
  await app.register(voteRoutes, { prefix: '/votes' });

  // Register MongoDB-dependent routes only if MongoDB is configured
  if (config.mongodb?.uri) {
    await app.register(checkpointRoutes, { prefix: '/checkpoints' });
    await app.register(historyRoutes, { prefix: '/history' });
    await app.register(routeRoutes, { prefix: '/routes' });
  }

  // Socket.IO connection handler (must be set up before app starts listening)
  app.addHook('onReady', async () => {
    app.io.on('connection', async (socket) => {
      app.log.info(
        `Socket.IO client connected: ${socket.id}. Total clients: ${app.io.sockets.sockets.size}`
      );

      // Send connection confirmation
      socket.emit('connected', {
        message: 'Connected to Phloop Server',
      });

      // Send current panorama state
      try {
        const panoramaData = await app.panoramaService.getPanoramaData();

        if (panoramaData.pano) {
          app.log.info(
            { pano: panoramaData.pano, heading: panoramaData.heading },
            'Sending current panorama to new client'
          );
          socket.emit('panorama_update', {
            pano: panoramaData.pano,
            heading: panoramaData.heading || '0',
            timestamp: new Date().toISOString(),
          });
        } else if (panoramaData.coordinates) {
          app.log.info(
            { coordinates: panoramaData.coordinates, heading: panoramaData.heading },
            'Sending current coordinates to new client'
          );
          socket.emit('panorama_coordinates', {
            coordinates: panoramaData.coordinates,
            heading: panoramaData.heading || '0',
            timestamp: new Date().toISOString(),
          });
        } else {
          app.log.warn('No panorama data available for new client');
        }
      } catch (error) {
        app.log.error({ error }, 'Failed to send panorama to new client');
      }

      // Send current vote choices
      try {
        const currentDirections = await app.voteService.getChoices();
        if (currentDirections && currentDirections.length > 0) {
          const timerInfo = app.voteService.getTimerInfo();
          const isDeadEnd = app.googleMapService.isDeadEnd();
          socket.emit('vote_cycle', {
            directions: currentDirections,
            isDeadEnd,
            timestamp: new Date().toISOString(),
            timer: timerInfo,
          });
        }
      } catch (error) {
        app.log.error({ error }, 'Failed to send vote choices to new client');
      }

      // Send initial vote history (if MongoDB is available)
      if (app.voteHistoryService) {
        try {
          const historyGeoJSON = await app.voteHistoryService.getVoteHistoryGeoJSON(100);
          socket.emit('initial_history', historyGeoJSON);
          app.log.info(
            { features: historyGeoJSON.features.length },
            'Sent initial vote history to new client'
          );
        } catch (error) {
          app.log.error({ error }, 'Failed to send initial vote history to new client');
        }
      }

      // Send checkpoints list (if checkpoint services are available)
      if (app.checkpointService && app.checkpointProximityService) {
        try {
          const sessionId = 'global-session'; // Default session ID
          const checkpointsGeoJSON = await app.checkpointService.getCheckpointsGeoJSON();
          const completedOrders = await app.checkpointProximityService.getCompletedCheckpointOrders(sessionId);
          const nextCheckpoint = await app.checkpointProximityService.getNextCheckpoint(sessionId);

          socket.emit('checkpoints_list', {
            checkpoints: checkpointsGeoJSON,
            completedIds: completedOrders,
            nextCheckpoint: nextCheckpoint ? {
              name: nextCheckpoint.name,
              order: nextCheckpoint.order,
              coordinates: nextCheckpoint.location.coordinates as [number, number],
            } : null,
          });

          app.log.info(
            { checkpoints: checkpointsGeoJSON.features.length, completed: completedOrders.length },
            'Sent checkpoints list to new client'
          );
        } catch (error) {
          app.log.error({ error }, 'Failed to send checkpoints list to new client');
        }
      }

      // Handle vote events
      socket.on('vote', async (data, callback) => {
        const { pano } = data;

        if (!pano) {
          const response = { success: false, message: 'Missing pano ID' };
          if (callback) callback(response);
          else socket.emit('vote_error', response);
          return;
        }

        const result = await app.voteService.castVote(socket.id, pano);

        // Send response via callback (if provided) or emit event
        if (callback) {
          callback(result);
        } else {
          socket.emit(result.success ? 'vote_success' : 'vote_error', {
            message: result.message,
            pano,
          });
        }
      });

      // Handle disconnection
      socket.on('disconnect', () => {
        app.votedClients.delete(socket.id);
        app.log.info(
          `Socket.IO client disconnected: ${socket.id}. Total clients: ${app.io.sockets.sockets.size}`
        );
      });
    });
  });

  app.log.info('Routes registered successfully');
}
