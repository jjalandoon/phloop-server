import { FastifyInstance } from 'fastify';

export interface PanoramaData {
  pano: string;
  heading: string;
  coordinates: {
    lat: number;
    lng: number;
  };
}

export class PanoramaService {
  private fastify: FastifyInstance;

  constructor(fastify: FastifyInstance) {
    this.fastify = fastify;
  }

  async getPanoramaData(): Promise<PanoramaData> {
    try {
      const [{ pano, heading }, coordinates] = await Promise.all([
        this.fastify.googleMapService.getCurrentPanoWithHeading(),
        this.fastify.googleMapService.extractCurrentCoordinates()
      ]);

      return {
        pano,
        heading,
        coordinates: {
          lat: parseFloat(coordinates.lat),
          lng: parseFloat(coordinates.lng),
        },
      };
    } catch (error) {
      this.fastify.log.error({ error }, 'Failed to get panorama data from Google Maps');
      throw new Error(
        `Failed to get panorama data: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }
}

export const panoramaService = (fastify: FastifyInstance): PanoramaService => {
  return new PanoramaService(fastify);
};
