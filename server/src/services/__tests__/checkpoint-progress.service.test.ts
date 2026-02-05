import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CheckpointProgressService } from '../checkpoint-progress.service.js';
import type { FastifyInstance } from 'fastify';

describe('CheckpointProgressService', () => {
  let service: CheckpointProgressService;
  let mockFastify: Partial<FastifyInstance>;
  let mockRouteProgressCollection: any;

  beforeEach(() => {
    mockRouteProgressCollection = {
      findOne: vi.fn(),
      updateOne: vi.fn(),
      insertOne: vi.fn(),
    };

    mockFastify = {
      databaseService: {
        routeProgress: mockRouteProgressCollection,
      } as any,
    };

    service = new CheckpointProgressService(mockFastify as FastifyInstance);
  });

  describe('getCurrentProgress', () => {
    it('should return existing progress for session', async () => {
      const mockProgress = {
        _id: 'mock-id',
        sessionId: 'global-session',
        currentCheckpointOrder: 5,
        checkpointsReached: [1, 2, 3, 4],
        loopStartTime: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockRouteProgressCollection.findOne.mockResolvedValue(mockProgress);

      const result = await service.getCurrentProgress('global-session');

      expect(result).toEqual(mockProgress);
      expect(mockRouteProgressCollection.findOne).toHaveBeenCalledWith({
        sessionId: 'global-session',
      });
    });

    it('should create new progress if none exists', async () => {
      mockRouteProgressCollection.findOne.mockResolvedValue(null);
      mockRouteProgressCollection.insertOne.mockResolvedValue({
        insertedId: 'new-id',
      });

      const result = await service.getCurrentProgress('global-session');

      expect(result.sessionId).toBe('global-session');
      expect(result.currentCheckpointOrder).toBe(1);
      expect(result.checkpointsReached).toEqual([]);
      expect(mockRouteProgressCollection.insertOne).toHaveBeenCalled();
    });
  });

  describe('markCheckpointReached', () => {
    it('should mark checkpoint as reached and advance to next', async () => {
      const mockProgress = {
        sessionId: 'global-session',
        currentCheckpointOrder: 3,
        checkpointsReached: [1, 2],
        loopStartTime: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockRouteProgressCollection.findOne.mockResolvedValue(mockProgress);
      mockRouteProgressCollection.updateOne.mockResolvedValue({
        modifiedCount: 1,
      });

      await service.markCheckpointReached('global-session', 3);

      expect(mockRouteProgressCollection.updateOne).toHaveBeenCalledWith(
        { sessionId: 'global-session' },
        expect.objectContaining({
          $set: expect.objectContaining({
            currentCheckpointOrder: 4,
            checkpointsReached: [1, 2, 3],
          }),
        })
      );
    });
  });

  describe('getDistanceToNextCheckpoint', () => {
    it('should calculate distance to next checkpoint', async () => {
      const mockCheckpoint = {
        order: 1,
        name: 'Test Checkpoint',
        type: 'landmark' as const,
        location: {
          type: 'Point' as const,
          coordinates: [121.0, 14.5], // [lng, lat]
        },
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockFastify.checkpointService = {
        getCheckpointByOrder: vi.fn().mockResolvedValue(mockCheckpoint),
      } as any;

      mockRouteProgressCollection.findOne.mockResolvedValue({
        sessionId: 'global-session',
        currentCheckpointOrder: 1,
        checkpointsReached: [],
        loopStartTime: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const distance = await service.getDistanceToNextCheckpoint([
        121.0, 14.5,
      ]);

      expect(distance).toBe(0); // Same location
    });
  });
});
