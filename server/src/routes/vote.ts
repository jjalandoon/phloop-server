import { FastifyInstance } from 'fastify';

export default async function (fastify: FastifyInstance) {
  // Get available voting choices
  fastify.get('/choices', async (_request, reply) => {
    const choices = await fastify.voteService.getChoices();
    const timer = fastify.voteService.getTimerInfo();

    reply.send({
      success: true,
      data: {
        choices,
        timer,
      },
    });
  });

  // NOTE: Vote casting has been moved to WebSocket for real-time interaction
  // Clients should connect via WebSocket at ws://host:port/ and send:
  // {"type": "vote", "pano": "pano_id"}
}
