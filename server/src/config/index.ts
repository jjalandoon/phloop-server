import { config as dotenvConfig } from 'dotenv';

dotenvConfig();

export const config = {
  server: {
    port: parseInt(process.env.PORT || '3000', 10),
    host: process.env.HOST || '0.0.0.0',
    env: process.env.NODE_ENV || 'development',
    pluginTimeout: parseInt(process.env.PLUGIN_TIMEOUT || '120000', 10),
  },
  redis: {
    host: process.env.REDIS_HOST || '127.0.0.1',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || 'password',
  },
  logger: {
    level: process.env.LOG_LEVEL || 'info',
    prettyPrint: process.env.NODE_ENV !== 'production',
  },
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  },
  rateLimit: {
    max: parseInt(process.env.RATE_LIMIT_MAX || '100', 10),
    timeWindow: parseInt(process.env.RATE_LIMIT_TIME_WINDOW || '60000', 10),
  },
  googleMaps: {
    apiKey: process.env.GOOGLE_MAPS_API_KEY || '',
    headless: process.env.GOOGLE_MAPS_HEADLESS !== 'false', // Default true in production
    frameRetryMax: parseInt(
      process.env.GOOGLE_MAPS_FRAME_RETRY_MAX || '100',
      10
    ),
    frameRetryDelay: parseInt(
      process.env.GOOGLE_MAPS_FRAME_RETRY_DELAY || '300',
      10
    ),
    selectorTimeout: parseInt(
      process.env.GOOGLE_MAPS_SELECTOR_TIMEOUT || '30000',
      10
    ),
    pageLoadTimeout: parseInt(
      process.env.GOOGLE_MAPS_PAGE_LOAD_TIMEOUT || '30000',
      10
    ),
  },
  mongodb: {
    uri: process.env.MONGODB_URI || '',
    database: process.env.MONGODB_DATABASE || 'phloop',
  },
} as const;
