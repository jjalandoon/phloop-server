import { FastifyInstance } from 'fastify';
import type { CheckpointDocument } from '../types/mongodb.js';
import type { GeoJSONFeatureCollection, GeoJSONPoint } from '../types/geojson.js';

export class CheckpointService {
  private fastify: FastifyInstance;

  constructor(fastify: FastifyInstance) {
    this.fastify = fastify;
  }

  /**
   * Create a new checkpoint
   */
  async createCheckpoint(data: Omit<CheckpointDocument, '_id' | 'createdAt' | 'updatedAt'>): Promise<CheckpointDocument> {
    const checkpoint: CheckpointDocument = {
      ...data,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await this.fastify.databaseService.checkpoints.insertOne(checkpoint);

    return {
      ...checkpoint,
      _id: result.insertedId,
    };
  }

  /**
   * Get all active checkpoints ordered by sequence
   */
  async getActiveCheckpoints(): Promise<CheckpointDocument[]> {
    return await this.fastify.databaseService.checkpoints
      .find({ isActive: true })
      .sort({ order: 1 })
      .toArray();
  }

  /**
   * Get checkpoints as GeoJSON FeatureCollection for MapLibre
   */
  async getCheckpointsGeoJSON(): Promise<GeoJSONFeatureCollection<{
    name: string;
    description?: string;
    order: number;
    panoId?: string;
    region?: string;
    type: 'landmark' | 'ferry';
    ferryDestination?: CheckpointDocument['ferryDestination'];
    metadata?: CheckpointDocument['metadata'];
  }>> {
    const checkpoints = await this.getActiveCheckpoints();

    return {
      type: 'FeatureCollection',
      features: checkpoints.map((checkpoint) => ({
        type: 'Feature',
        geometry: checkpoint.location,
        properties: {
          name: checkpoint.name,
          description: checkpoint.description,
          order: checkpoint.order,
          panoId: checkpoint.panoId,
          region: checkpoint.region,
          type: checkpoint.type,
          ...(checkpoint.type === 'ferry' && checkpoint.ferryDestination
            ? { ferryDestination: checkpoint.ferryDestination }
            : {}),
          metadata: checkpoint.metadata,
        },
      })),
    };
  }

  /**
   * Get checkpoint by order number
   */
  async getCheckpointByOrder(order: number): Promise<CheckpointDocument | null> {
    return await this.fastify.databaseService.checkpoints.findOne({ order });
  }

  /**
   * Find nearest checkpoint to given coordinates
   */
  async findNearestCheckpoint(
    longitude: number,
    latitude: number,
    maxDistanceMeters: number = 1000
  ): Promise<CheckpointDocument | null> {
    const result = await this.fastify.databaseService.checkpoints.findOne(
      {
        isActive: true,
        location: {
          $near: {
            $geometry: {
              type: 'Point',
              coordinates: [longitude, latitude],
            } as GeoJSONPoint,
            $maxDistance: maxDistanceMeters,
          },
        },
      }
    );

    return result;
  }

  /**
   * Update checkpoint
   */
  async updateCheckpoint(
    order: number,
    updates: Partial<Omit<CheckpointDocument, '_id' | 'createdAt'>>
  ): Promise<boolean> {
    const result = await this.fastify.databaseService.checkpoints.updateOne(
      { order },
      {
        $set: {
          ...updates,
          updatedAt: new Date(),
        },
      }
    );

    return result.modifiedCount > 0;
  }

  /**
   * Delete checkpoint
   */
  async deleteCheckpoint(order: number): Promise<boolean> {
    const result = await this.fastify.databaseService.checkpoints.deleteOne({ order });
    return result.deletedCount > 0;
  }
}

export const checkpointService = (fastify: FastifyInstance): CheckpointService => {
  return new CheckpointService(fastify);
};
