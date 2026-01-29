import { FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import sensible from '@fastify/sensible';
import redis from '@fastify/redis';
import { config } from '../config/index.js';
import { registerMongoDB } from './mongodb.js';

export async function registerPlugins(app: FastifyInstance): Promise<void> {
  await app.register(sensible);

  await app.register(helmet, {
    contentSecurityPolicy: config.server.env === 'production',
  });

  await app.register(cors, {
    origin: config.cors.origin,
    credentials: true,
  });

  await app.register(rateLimit, {
    max: config.rateLimit.max,
    timeWindow: config.rateLimit.timeWindow,
  });

  await app.register(redis, {
    host: config.redis.host,
    password: config.redis.password,
    port: config.redis.port,
    family: 4, // 4 (IPv4) or 6 (IPv6)
  });

  // Add Redis error handler
  app.redis.on('error', (err) => {
    app.log.error({ err }, 'Redis connection error');
  });

  app.redis.on('connect', () => {
    app.log.info('Redis connected successfully');
  });

  // Register MongoDB
  await registerMongoDB(app);

  app.log.info('Plugins registered successfully');
}
