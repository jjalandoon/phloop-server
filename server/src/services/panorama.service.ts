import { FastifyInstance } from 'fastify';

const CURRENT_PANO_KEY = 'panorama:current';

// TODO: Move default coordinates to database
const DEFAULT_COORDINATES = {
  lat: 18.6048306,
  lng: 120.8551126,
};

export interface PanoramaData {
  pano: string | null;
  heading?: string;
  coordinates?: {
    lat: number;
    lng: number;
  } | null;
}

export class PanoramaService {
  private fastify: FastifyInstance;

  constructor(fastify: FastifyInstance) {
    this.fastify = fastify;
  }

  async setCurrentPanorama(pano: string, heading: string = '0'): Promise<void> {
    try {
      const data = JSON.stringify({ pano, heading });
      await this.fastify.redis.set(CURRENT_PANO_KEY, data);
      this.fastify.log.info(
        { pano, heading },
        'Current panorama saved to Redis'
      );
    } catch (error) {
      this.fastify.log.error(
        { error, pano, heading },
        'Failed to save panorama to Redis'
      );
      throw new Error(
        `Failed to save panorama: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  async getCurrentPanorama(): Promise<string | null> {
    try {
      const data = await this.fastify.redis.get(CURRENT_PANO_KEY);
      if (!data) return null;

      // Try parsing as JSON (new format with heading)
      try {
        const parsed = JSON.parse(data);
        return parsed.pano;
      } catch {
        // Fallback for old format (plain pano string)
        return data;
      }
    } catch (error) {
      this.fastify.log.error(
        { error },
        'Failed to retrieve panorama from Redis'
      );
      throw new Error(
        `Failed to retrieve panorama: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  async hasCurrentPanorama(): Promise<boolean> {
    try {
      const exists = await this.fastify.redis.exists(CURRENT_PANO_KEY);
      return exists === 1;
    } catch (error) {
      this.fastify.log.error({ error }, 'Failed to check panorama existence');
      return false;
    }
  }

  async clearCurrentPanorama(): Promise<void> {
    try {
      await this.fastify.redis.del(CURRENT_PANO_KEY);
      this.fastify.log.info('Current panorama cleared from Redis');
    } catch (error) {
      this.fastify.log.error({ error }, 'Failed to clear panorama from Redis');
      throw new Error(
        `Failed to clear panorama: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  async getOrFetchCurrentPanorama(): Promise<string> {
    const storedPano = await this.getCurrentPanorama();

    if (storedPano) {
      this.fastify.log.info(
        { pano: storedPano },
        'Retrieved panorama from Redis'
      );
      return storedPano;
    }

    this.fastify.log.info('No panorama in Redis, loading default coordinates and fetching pano from Google Maps');
    const { pano, heading } =
      await this.fastify.googleMapService.getCurrentPanoWithHeading();
    await this.setCurrentPanorama(pano, heading);

    return pano;
  }

  async getPanoramaData(): Promise<PanoramaData> {
    try {
      const data = await this.fastify.redis.get(CURRENT_PANO_KEY);

      if (data) {
        // Try parsing as JSON (new format with heading)
        const parsed = JSON.parse(data);
        this.fastify.log.info(
          { pano: parsed.pano, heading: parsed.heading },
          'Retrieved panorama from Redis'
        );
        return {
          pano: parsed.pano,
          coordinates: null,
          heading: parsed.heading || '0',
        };
      }
    } catch (error) {
      this.fastify.log.error(
        { error },
        'Failed to retrieve panorama from Redis'
      );
    }

    // No panorama in cache, load default coordinates from Google Maps to get pano ID
    this.fastify.log.info(
      { coordinates: DEFAULT_COORDINATES },
      'No panorama in cache, loading default coordinates from Google Maps'
    );

    try {
      // Explicitly load default coordinates to ensure we're at the right location
      const { pano, heading } =
        await this.fastify.googleMapService.loadDefaultCoordinates();

      // Save the pano ID to cache for future use
      await this.setCurrentPanorama(pano, heading);

      this.fastify.log.info(
        { pano, heading, coordinates: DEFAULT_COORDINATES },
        'Loaded pano from default coordinates and saved to cache'
      );

      return {
        pano,
        coordinates: null,
        heading: heading || '0',
      };
    } catch (error) {
      this.fastify.log.error(
        { error },
        'Failed to load pano from Google Maps, returning default coordinates'
      );

      // Fallback to returning default coordinates without pano
      return {
        pano: null,
        coordinates: DEFAULT_COORDINATES,
        heading: '0',
      };
    }
  }
}

export const panoramaService = (fastify: FastifyInstance): PanoramaService => {
  return new PanoramaService(fastify);
};
