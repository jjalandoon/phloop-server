import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';

export default async function routeRoutes(app: FastifyInstance): Promise<void> {
  // Check if MongoDB is available
  const isMongoAvailable = () => {
    if (!app.databaseService?.isAvailable()) {
      throw app.httpErrors.serviceUnavailable('MongoDB is not configured');
    }
  };

  /**
   * GET /routes
   * Get all routes as GeoJSON FeatureCollection
   */
  app.route({
    method: 'GET',
    url: '/',
    handler: async (
      request: FastifyRequest<{
        Querystring: {
          activeOnly?: string;
        };
      }>,
      reply: FastifyReply
    ) => {
      isMongoAvailable();

      const activeOnly = request.query.activeOnly === 'true';

      const geojson = await app.routeProgressService.getAllRoutesGeoJSON(activeOnly);

      return reply.code(200).send(geojson);
    },
  });

  /**
   * GET /routes/:sessionId
   * Get a specific route by session ID as GeoJSON LineString
   */
  app.route({
    method: 'GET',
    url: '/:sessionId',
    handler: async (
      request: FastifyRequest<{ Params: { sessionId: string } }>,
      reply: FastifyReply
    ) => {
      isMongoAvailable();

      const route = await app.routeProgressService.getRouteGeoJSON(request.params.sessionId);

      if (!route) {
        return reply.code(404).send({ error: 'Route not found' });
      }

      return reply.code(200).send({
        type: 'Feature',
        geometry: route,
        properties: {
          sessionId: request.params.sessionId,
        },
      });
    },
  });

  /**
   * GET /routes/:sessionId/details
   * Get detailed route progress information
   */
  app.route({
    method: 'GET',
    url: '/:sessionId/details',
    handler: async (
      request: FastifyRequest<{ Params: { sessionId: string } }>,
      reply: FastifyReply
    ) => {
      isMongoAvailable();

      const route = await app.routeProgressService.getActiveRoute(request.params.sessionId);

      if (!route) {
        return reply.code(404).send({ error: 'Route not found' });
      }

      const distance = await app.routeProgressService.calculateDistance(request.params.sessionId);

      return reply.code(200).send({
        ...route,
        totalDistance: distance,
      });
    },
  });

  /**
   * POST /routes
   * Create a new route session
   */
  app.route({
    method: 'POST',
    url: '/',
    handler: async (
      request: FastifyRequest<{
        Body: {
          sessionId: string;
          panoId: string;
          heading: number;
          longitude: number;
          latitude: number;
        };
      }>,
      reply: FastifyReply
    ) => {
      isMongoAvailable();

      const { sessionId, panoId, heading, longitude, latitude } = request.body;

      if (!sessionId || !panoId || heading === undefined || longitude === undefined || latitude === undefined) {
        return reply.code(400).send({
          error: 'Missing required fields: sessionId, panoId, heading, longitude, latitude',
        });
      }

      const route = await app.routeProgressService.createRouteSession(
        sessionId,
        panoId,
        heading,
        [longitude, latitude]
      );

      return reply.code(201).send(route);
    },
  });

  /**
   * PUT /routes/:sessionId/waypoint
   * Add a waypoint to an active route
   */
  app.route({
    method: 'PUT',
    url: '/:sessionId/waypoint',
    handler: async (
      request: FastifyRequest<{
        Params: { sessionId: string };
        Body: {
          panoId: string;
          heading: number;
          longitude: number;
          latitude: number;
        };
      }>,
      reply: FastifyReply
    ) => {
      isMongoAvailable();

      const { sessionId } = request.params;
      const { panoId, heading, longitude, latitude } = request.body;

      if (!panoId || heading === undefined || longitude === undefined || latitude === undefined) {
        return reply.code(400).send({
          error: 'Missing required fields: panoId, heading, longitude, latitude',
        });
      }

      const success = await app.routeProgressService.addWaypoint(
        sessionId,
        panoId,
        heading,
        [longitude, latitude]
      );

      if (!success) {
        return reply.code(404).send({ error: 'Route not found or inactive' });
      }

      return reply.code(200).send({ message: 'Waypoint added successfully' });
    },
  });

  /**
   * PUT /routes/:sessionId/end
   * End a route session
   */
  app.route({
    method: 'PUT',
    url: '/:sessionId/end',
    handler: async (
      request: FastifyRequest<{ Params: { sessionId: string } }>,
      reply: FastifyReply
    ) => {
      isMongoAvailable();

      const success = await app.routeProgressService.endRouteSession(request.params.sessionId);

      if (!success) {
        return reply.code(404).send({ error: 'Route not found or already ended' });
      }

      return reply.code(200).send({ message: 'Route session ended successfully' });
    },
  });
}
