import { FastifyInstance } from 'fastify';
import fastifyMongodb from '@fastify/mongodb';
import { config } from '../config/index.js';

export async function registerMongoDB(app: FastifyInstance): Promise<void> {
  // Check if MongoDB is configured
  if (!config.mongodb?.uri) {
    app.log.warn('MongoDB URI not configured. Skipping MongoDB initialization.');
    return;
  }

  await app.register(fastifyMongodb, {
    forceClose: true,
    url: config.mongodb.uri,
    database: config.mongodb.database || 'phloop',
  });

  app.log.info({
    database: config.mongodb.database || 'phloop',
  }, 'MongoDB connected successfully');
}
