import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';

export default async function checkpointRoutes(app: FastifyInstance): Promise<void> {
  // Check if MongoDB is available
  const isMongoAvailable = () => {
    if (!app.databaseService?.isAvailable()) {
      throw app.httpErrors.serviceUnavailable('MongoDB is not configured');
    }
  };

  /**
   * GET /checkpoints
   * Get all active checkpoints in GeoJSON format for MapLibre
   * Query params:
   *   - sessionId: Include completion status for this session
   */
  app.route({
    method: 'GET',
    url: '/',
    handler: async (
      request: FastifyRequest<{ Querystring: { sessionId?: string } }>,
      reply: FastifyReply
    ) => {
      isMongoAvailable();

      const sessionId = request.query.sessionId;

      // Get basic checkpoint GeoJSON
      const geojson = await app.checkpointService.getCheckpointsGeoJSON();

      // If sessionId provided, include completion status
      if (sessionId) {
        const completedOrders = await app.checkpointProximityService.getCompletedCheckpointOrders(sessionId);
        const nextCheckpoint = await app.checkpointProximityService.getNextCheckpoint(sessionId);

        return reply.code(200).send({
          checkpoints: geojson,
          completedIds: completedOrders,
          nextCheckpoint,
        });
      }

      return reply.code(200).send(geojson);
    },
  });

  /**
   * GET /checkpoints/progress
   * Get current loop progress for global session
   */
  app.route({
    method: 'GET',
    url: '/progress',
    handler: async (_request: FastifyRequest, reply: FastifyReply) => {
      isMongoAvailable();

      const sessionId = 'global-session';

      const progress =
        await app.checkpointProgressService.getCurrentProgress(sessionId);
      const nextCheckpoint =
        await app.checkpointProgressService.getNextCheckpoint(sessionId);
      const allCheckpoints = await app.checkpointService.getActiveCheckpoints();

      if (!nextCheckpoint) {
        return reply.code(404).send({ error: 'No checkpoints found' });
      }

      const currentCoords =
        await app.googleMapService.extractCurrentCoordinates();
      const distanceToNext =
        await app.checkpointProgressService.getDistanceToNextCheckpoint([
          parseFloat(currentCoords.lng),
          parseFloat(currentCoords.lat),
        ]);

      const loopProgress =
        (progress.checkpointsReached.length / allCheckpoints.length) * 100;

      return {
        currentCheckpoint: progress.currentCheckpointOrder,
        totalCheckpoints: allCheckpoints.length,
        checkpointsReached: progress.checkpointsReached,
        distanceToNext: Math.round(distanceToNext),
        nextCheckpoint: {
          name: nextCheckpoint.name,
          type: nextCheckpoint.type,
          order: nextCheckpoint.order,
          description: nextCheckpoint.description,
          region: nextCheckpoint.region,
        },
        loopProgress: Math.round(loopProgress),
        loopStartTime: progress.loopStartTime.toISOString(),
        loopCompletedAt: progress.loopCompletedAt?.toISOString(),
      };
    },
  });

  /**
   * GET /checkpoints/:order
   * Get a specific checkpoint by order number
   */
  app.route({
    method: 'GET',
    url: '/:order',
    handler: async (
      request: FastifyRequest<{ Params: { order: string } }>,
      reply: FastifyReply
    ) => {
      isMongoAvailable();

      const order = parseInt(request.params.order, 10);
      if (isNaN(order)) {
        return reply.code(400).send({ error: 'Invalid order number' });
      }

      const checkpoint = await app.checkpointService.getCheckpointByOrder(order);

      if (!checkpoint) {
        return reply.code(404).send({ error: 'Checkpoint not found' });
      }

      return reply.code(200).send(checkpoint);
    },
  });

  /**
   * POST /checkpoints
   * Create a new checkpoint
   */
  app.route({
    method: 'POST',
    url: '/',
    handler: async (
      request: FastifyRequest<{
        Body: {
          name: string;
          description?: string;
          order: number;
          longitude: number;
          latitude: number;
          type?: 'landmark' | 'ferry';
          panoId?: string;
          heading?: number;
          region?: string;
          isActive?: boolean;
          metadata?: Record<string, unknown>;
        };
      }>,
      reply: FastifyReply
    ) => {
      isMongoAvailable();

      const { name, description, order, longitude, latitude, panoId, heading, region, isActive, metadata, type: checkpointType } = request.body;

      if (!name || order === undefined || longitude === undefined || latitude === undefined) {
        return reply.code(400).send({
          error: 'Missing required fields: name, order, longitude, latitude',
        });
      }

      const checkpoint = await app.checkpointService.createCheckpoint({
        name,
        description,
        order,
        location: {
          type: 'Point',
          coordinates: [longitude, latitude],
        },
        type: checkpointType || 'landmark',
        panoId,
        heading,
        region,
        isActive: isActive !== undefined ? isActive : true,
        metadata,
      });

      return reply.code(201).send(checkpoint);
    },
  });

  /**
   * GET /checkpoints/nearest/:lng/:lat
   * Find the nearest checkpoint to given coordinates
   */
  app.route({
    method: 'GET',
    url: '/nearest/:lng/:lat',
    handler: async (
      request: FastifyRequest<{ Params: { lng: string; lat: string }; Querystring: { maxDistance?: string } }>,
      reply: FastifyReply
    ) => {
      isMongoAvailable();

      const longitude = parseFloat(request.params.lng);
      const latitude = parseFloat(request.params.lat);
      const maxDistance = request.query.maxDistance
        ? parseInt(request.query.maxDistance, 10)
        : 1000;

      if (isNaN(longitude) || isNaN(latitude)) {
        return reply.code(400).send({ error: 'Invalid coordinates' });
      }

      const checkpoint = await app.checkpointService.findNearestCheckpoint(
        longitude,
        latitude,
        maxDistance
      );

      if (!checkpoint) {
        return reply.code(404).send({ error: 'No checkpoint found within range' });
      }

      return reply.code(200).send(checkpoint);
    },
  });
}
