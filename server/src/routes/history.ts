import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';

export default async function historyRoutes(app: FastifyInstance): Promise<void> {
  // Check if MongoDB is available
  const isMongoAvailable = () => {
    if (!app.databaseService?.isAvailable()) {
      throw app.httpErrors.serviceUnavailable('MongoDB is not configured');
    }
  };

  /**
   * GET /history
   * Get recent vote history as GeoJSON for MapLibre
   */
  app.route({
    method: 'GET',
    url: '/',
    handler: async (
      request: FastifyRequest<{
        Querystring: {
          limit?: string;
          startDate?: string;
          endDate?: string;
        };
      }>,
      reply: FastifyReply
    ) => {
      isMongoAvailable();

      const limit = request.query.limit ? parseInt(request.query.limit, 10) : 100;
      const startDate = request.query.startDate ? new Date(request.query.startDate) : undefined;
      const endDate = request.query.endDate ? new Date(request.query.endDate) : undefined;

      const geojson = await app.voteHistoryService.getVoteHistoryGeoJSON(limit, startDate, endDate);

      return reply.code(200).send(geojson);
    },
  });

  /**
   * GET /history/path
   * Get the complete path taken as a GeoJSON LineString
   */
  app.route({
    method: 'GET',
    url: '/path',
    handler: async (
      request: FastifyRequest<{
        Querystring: {
          startDate?: string;
          endDate?: string;
        };
      }>,
      reply: FastifyReply
    ) => {
      isMongoAvailable();

      const startDate = request.query.startDate ? new Date(request.query.startDate) : undefined;
      const endDate = request.query.endDate ? new Date(request.query.endDate) : undefined;

      const path = await app.voteHistoryService.getCompletePath(startDate, endDate);

      return reply.code(200).send({
        type: 'Feature',
        geometry: path,
        properties: {
          startDate: startDate?.toISOString(),
          endDate: endDate?.toISOString(),
        },
      });
    },
  });

  /**
   * GET /history/statistics
   * Get vote statistics for a time period
   */
  app.route({
    method: 'GET',
    url: '/statistics',
    handler: async (
      request: FastifyRequest<{
        Querystring: {
          startDate: string;
          endDate: string;
        };
      }>,
      reply: FastifyReply
    ) => {
      isMongoAvailable();

      if (!request.query.startDate || !request.query.endDate) {
        return reply.code(400).send({
          error: 'Missing required query parameters: startDate, endDate',
        });
      }

      const startDate = new Date(request.query.startDate);
      const endDate = new Date(request.query.endDate);

      if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
        return reply.code(400).send({ error: 'Invalid date format' });
      }

      const statistics = await app.voteHistoryService.getVoteStatistics(startDate, endDate);

      return reply.code(200).send(statistics);
    },
  });

  /**
   * GET /history/recent
   * Get recent vote history (non-GeoJSON format)
   */
  app.route({
    method: 'GET',
    url: '/recent',
    handler: async (
      request: FastifyRequest<{
        Querystring: {
          limit?: string;
          skip?: string;
        };
      }>,
      reply: FastifyReply
    ) => {
      isMongoAvailable();

      const limit = request.query.limit ? parseInt(request.query.limit, 10) : 50;
      const skip = request.query.skip ? parseInt(request.query.skip, 10) : 0;

      const history = await app.voteHistoryService.getRecentVoteHistory(limit, skip);

      return reply.code(200).send({
        total: history.length,
        skip,
        limit,
        data: history,
      });
    },
  });
}
