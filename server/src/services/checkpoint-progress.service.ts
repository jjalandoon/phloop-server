import { FastifyInstance } from 'fastify';
import type { RouteProgressDocument } from '../types/mongodb.js';

export class CheckpointProgressService {
  private fastify: FastifyInstance;

  constructor(fastify: FastifyInstance) {
    this.fastify = fastify;
  }

  /**
   * Get current progress for a session, create if doesn't exist
   */
  async getCurrentProgress(sessionId: string): Promise<RouteProgressDocument> {
    const existing = await this.fastify.databaseService.routeProgress.findOne({
      sessionId,
    });

    if (existing) {
      return existing;
    }

    // Create new progress document starting at checkpoint 1
    const newProgress: RouteProgressDocument = {
      sessionId,
      currentCheckpointOrder: 1,
      checkpointsReached: [],
      loopStartTime: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await this.fastify.databaseService.routeProgress.insertOne(
      newProgress
    );

    return {
      ...newProgress,
      _id: result.insertedId,
    };
  }

  /**
   * Get next checkpoint in sequence
   */
  async getNextCheckpoint(sessionId: string) {
    const progress = await this.getCurrentProgress(sessionId);
    return await this.fastify.checkpointService.getCheckpointByOrder(
      progress.currentCheckpointOrder
    );
  }

  /**
   * Mark checkpoint as reached and advance to next
   */
  async markCheckpointReached(
    sessionId: string,
    checkpointOrder: number
  ): Promise<void> {
    const progress = await this.getCurrentProgress(sessionId);

    // Add to reached list if not already there
    const checkpointsReached = progress.checkpointsReached.includes(
      checkpointOrder
    )
      ? progress.checkpointsReached
      : [...progress.checkpointsReached, checkpointOrder];

    // Calculate next checkpoint (wrap around if at end)
    const nextCheckpointOrder = checkpointOrder + 1;

    await this.fastify.databaseService.routeProgress.updateOne(
      { sessionId },
      {
        $set: {
          currentCheckpointOrder: nextCheckpointOrder,
          checkpointsReached,
          lastReachedAt: new Date(),
          updatedAt: new Date(),
          // Mark as completed if reached checkpoint 1 again with at least one other checkpoint
          ...(checkpointOrder === 1 && checkpointsReached.length > 1
            ? { loopCompletedAt: new Date() }
            : {}),
        },
      }
    );
  }

  /**
   * Calculate distance to next checkpoint
   */
  async getDistanceToNextCheckpoint(
    currentCoords: [number, number]
  ): Promise<number> {
    const sessionId = 'global-session';
    const nextCheckpoint = await this.getNextCheckpoint(sessionId);

    if (!nextCheckpoint) {
      return 0;
    }

    return this.calculateDistance(
      currentCoords,
      nextCheckpoint.location.coordinates as [number, number]
    );
  }

  /**
   * Check if loop is completed
   */
  async isLoopCompleted(sessionId: string): Promise<boolean> {
    const progress = await this.getCurrentProgress(sessionId);
    return !!progress.loopCompletedAt;
  }

  /**
   * Broadcast progress to all clients
   */
  async broadcastProgress(sessionId: string): Promise<void> {
    const progress = await this.getCurrentProgress(sessionId);
    const nextCheckpoint = await this.getNextCheckpoint(sessionId);
    const totalCheckpoints = await this.fastify.checkpointService
      .getActiveCheckpoints()
      .then((cps) => cps.length);

    if (!nextCheckpoint) {
      return;
    }

    const currentCoords =
      await this.fastify.googleMapService.extractCurrentCoordinates();
    const distanceToNext = await this.getDistanceToNextCheckpoint([
      parseFloat(currentCoords.lng),
      parseFloat(currentCoords.lat),
    ]);

    const loopProgress =
      (progress.checkpointsReached.length / totalCheckpoints) * 100;

    this.fastify.io.emit('checkpoint_progress', {
      currentCheckpoint: progress.currentCheckpointOrder,
      totalCheckpoints,
      checkpointsReached: progress.checkpointsReached,
      distanceToNext: Math.round(distanceToNext),
      nextCheckpointName: nextCheckpoint.name,
      nextCheckpointType: nextCheckpoint.type,
      loopProgress: Math.round(loopProgress),
    });

    this.fastify.log.info(
      {
        currentCheckpoint: progress.currentCheckpointOrder,
        checkpointsReached: progress.checkpointsReached.length,
        totalCheckpoints,
        nextCheckpoint: nextCheckpoint.name,
      },
      'Broadcast checkpoint progress to clients'
    );
  }

  /**
   * Calculate distance between two coordinates in meters
   * Using Haversine formula
   */
  private calculateDistance(
    coord1: [number, number],
    coord2: [number, number]
  ): number {
    const [lon1, lat1] = coord1;
    const [lon2, lat2] = coord2;

    const R = 6371e3; // Earth radius in meters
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
}

export const checkpointProgressService = (
  fastify: FastifyInstance
): CheckpointProgressService => {
  return new CheckpointProgressService(fastify);
};
