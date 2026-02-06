import { FastifyInstance } from 'fastify';
import type { ObjectId } from 'mongodb';
import type { CheckpointDocument } from '../types/mongodb.js';

export interface ProximityResult {
  checkpointId: ObjectId;
  order: number;
  name: string;
  type: 'landmark' | 'ferry';
  distance: number;
}

export class CheckpointProximityService {
  private fastify: FastifyInstance;
  private readonly PROXIMITY_THRESHOLD_METERS = 50;

  constructor(fastify: FastifyInstance) {
    this.fastify = fastify;
  }

  /**
   * Check if current position is near the next checkpoint in sequence
   * @param coordinates [longitude, latitude]
   * @param sessionId Current session identifier
   * @returns Array with checkpoint if reached, empty array otherwise
   */
  async checkProximityToCheckpoints(
    coordinates: [number, number],
    sessionId: string
  ): Promise<ProximityResult[]> {
    try {
      // Get next checkpoint for this session
      const nextCheckpoint =
        await this.fastify.checkpointProgressService.getNextCheckpoint(sessionId);

      if (!nextCheckpoint) {
        return [];
      }

      // Calculate distance to next checkpoint
      const distance = this.calculateDistance(
        coordinates,
        nextCheckpoint.location.coordinates as [number, number]
      );

      // Check if within proximity threshold
      if (distance <= this.PROXIMITY_THRESHOLD_METERS) {
        // Check if this checkpoint was already reached
        const progress =
          await this.fastify.checkpointProgressService.getCurrentProgress(sessionId);
        const alreadyReached = progress.checkpointsReached.includes(nextCheckpoint.order);

        // Only return if not already reached
        if (!alreadyReached) {
          // Mark as reached
          await this.fastify.checkpointProgressService.markCheckpointReached(
            sessionId,
            nextCheckpoint.order
          );

          this.fastify.log.info(
            `📍 Checkpoint ${nextCheckpoint.order} "${nextCheckpoint.name}" reached! Distance: ${distance.toFixed(2)}m`
          );

          return [
            {
              checkpointId: nextCheckpoint._id!,
              order: nextCheckpoint.order,
              name: nextCheckpoint.name,
              type: nextCheckpoint.type,
              distance,
            },
          ];
        }
      }

      return [];
    } catch (error) {
      this.fastify.log.error({ err: error }, 'Error checking checkpoint proximity');
      return [];
    }
  }

  /**
   * Calculate Haversine distance between two coordinates
   * @param coords1 [longitude, latitude]
   * @param coords2 [longitude, latitude]
   * @returns Distance in meters
   */
  private calculateDistance(
    coords1: [number, number],
    coords2: [number, number]
  ): number {
    const [lon1, lat1] = coords1;
    const [lon2, lat2] = coords2;

    const R = 6371e3; // Earth's radius in meters
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;

    const a =
      Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  }

  /**
   * Check if near a ferry checkpoint
   * @param coordinates - Current coordinates [longitude, latitude]
   * @param proximityMeters - Proximity threshold in meters (default: 100m)
   * @returns Ferry checkpoint if within proximity, null otherwise
   */
  async isNearFerryCheckpoint(
    coordinates: [number, number],
    proximityMeters: number = 100
  ): Promise<CheckpointDocument | null> {
    const [longitude, latitude] = coordinates;

    const result = await this.fastify.databaseService.checkpoints.findOne({
      type: 'ferry',
      isActive: true,
      location: {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [longitude, latitude],
          },
          $maxDistance: proximityMeters,
        },
      },
    });

    return result;
  }

  /**
   * Get the next checkpoint for a session (delegates to CheckpointProgressService)
   * @param sessionId Current session identifier
   * @returns Next checkpoint or null if none
   */
  async getNextCheckpoint(sessionId: string): Promise<CheckpointDocument | null> {
    try {
      return await this.fastify.checkpointProgressService.getNextCheckpoint(sessionId);
    } catch (error) {
      this.fastify.log.error({ err: error }, 'Error getting next checkpoint');
      return null;
    }
  }

  /**
   * Get all completed checkpoint orders for a session
   * @param sessionId Current session identifier
   * @returns Array of checkpoint order numbers
   */
  async getCompletedCheckpointOrders(sessionId: string): Promise<number[]> {
    try {
      const progress =
        await this.fastify.checkpointProgressService.getCurrentProgress(sessionId);
      return progress.checkpointsReached.sort((a, b) => a - b);
    } catch (error) {
      this.fastify.log.error({ err: error }, 'Error getting completed checkpoint orders');
      return [];
    }
  }
}

export const checkpointProximityService = (fastify: FastifyInstance): CheckpointProximityService => {
  return new CheckpointProximityService(fastify);
};
