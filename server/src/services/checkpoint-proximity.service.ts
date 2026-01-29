import { FastifyInstance } from 'fastify';
import type { ObjectId } from 'mongodb';
import type { CheckpointDocument } from '../types/mongodb.js';

export interface ProximityResult {
  checkpointId: ObjectId;
  order: number;
  name: string;
  distance: number;
}

export class CheckpointProximityService {
  private fastify: FastifyInstance;
  private readonly PROXIMITY_THRESHOLD_METERS = 50;

  constructor(fastify: FastifyInstance) {
    this.fastify = fastify;
  }

  /**
   * Check if current position is near any uncompleted checkpoints
   * @param coordinates [longitude, latitude]
   * @param sessionId Current session identifier
   * @returns Array of checkpoints that were just reached
   */
  async checkProximityToCheckpoints(
    coordinates: [number, number],
    sessionId: string
  ): Promise<ProximityResult[]> {
    try {
      // Get current route progress to find completed checkpoints
      let routeProgress = await this.fastify.routeProgressService.getActiveRoute(sessionId);

      // Create route session if it doesn't exist
      if (!routeProgress) {
        this.fastify.log.info({ sessionId }, 'Creating new route session');
        routeProgress = await this.fastify.routeProgressService.createRouteSession(
          sessionId,
          'initial-pano', // This will be updated on first vote
          0,
          coordinates
        );
      } else {
        // Update route with new waypoint
        await this.fastify.routeProgressService.addWaypoint(
          sessionId,
          'current-pano', // This will be updated with actual pano ID
          0,
          coordinates
        );
      }

      // Get all active checkpoints
      const allCheckpoints = await this.fastify.checkpointService.getActiveCheckpoints();

      if (allCheckpoints.length === 0) {
        return [];
      }

      // Filter out already completed checkpoints
      const completedIds = new Set(
        routeProgress?.checkpointsReached?.map(id => id.toString()) || []
      );

      const uncompletedCheckpoints = allCheckpoints.filter(
        checkpoint => !completedIds.has(checkpoint._id?.toString() || '')
      );

      // Check distance to each uncompleted checkpoint
      const reachedCheckpoints: ProximityResult[] = [];

      for (const checkpoint of uncompletedCheckpoints) {
        const distance = this.calculateDistance(
          coordinates,
          checkpoint.location.coordinates as [number, number]
        );

        if (distance <= this.PROXIMITY_THRESHOLD_METERS) {
          reachedCheckpoints.push({
            checkpointId: checkpoint._id!,
            order: checkpoint.order,
            name: checkpoint.name,
            distance,
          });

          // Mark checkpoint as reached in route progress
          await this.fastify.routeProgressService.reachCheckpoint(
            sessionId,
            checkpoint._id!
          );

          this.fastify.log.info(
            `📍 Checkpoint ${checkpoint.order} "${checkpoint.name}" reached! Distance: ${distance.toFixed(2)}m`
          );
        }
      }

      return reachedCheckpoints;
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
   * Get the next uncompleted checkpoint for a session
   * @param sessionId Current session identifier
   * @returns Next checkpoint or null if all completed
   */
  async getNextCheckpoint(sessionId: string): Promise<CheckpointDocument | null> {
    try {
      const routeProgress = await this.fastify.routeProgressService.getActiveRoute(sessionId);
      const allCheckpoints = await this.fastify.checkpointService.getActiveCheckpoints();

      if (allCheckpoints.length === 0) {
        return null;
      }

      // Get completed checkpoint IDs
      const completedIds = new Set(
        routeProgress?.checkpointsReached?.map(id => id.toString()) || []
      );

      // Find first uncompleted checkpoint (by order)
      const nextCheckpoint = allCheckpoints.find(
        checkpoint => !completedIds.has(checkpoint._id?.toString() || '')
      );

      return nextCheckpoint || null;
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
      const routeProgress = await this.fastify.routeProgressService.getActiveRoute(sessionId);

      if (!routeProgress || routeProgress.checkpointsReached.length === 0) {
        return [];
      }

      // Fetch checkpoint documents to get order numbers
      const checkpoints = await this.fastify.databaseService.checkpoints
        .find({
          _id: { $in: routeProgress.checkpointsReached }
        })
        .toArray();

      return checkpoints.map(cp => cp.order).sort((a, b) => a - b);
    } catch (error) {
      this.fastify.log.error({ err: error }, 'Error getting completed checkpoint orders');
      return [];
    }
  }
}

export const checkpointProximityService = (fastify: FastifyInstance): CheckpointProximityService => {
  return new CheckpointProximityService(fastify);
};
