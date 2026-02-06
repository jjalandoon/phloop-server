import { describe, it, expect, vi, beforeEach } from 'vitest'
import { CheckpointService } from '../checkpoint.service.js'
import { createMockFastify, MockFastify } from '../../test/mocks.js'
import type { FastifyInstance } from 'fastify'
import type { CheckpointDocument } from '../../types/mongodb.js'

describe('CheckpointService', () => {
  let checkpointService: CheckpointService
  let mockFastify: MockFastify

  beforeEach(() => {
    mockFastify = createMockFastify()
    checkpointService = new CheckpointService(mockFastify as unknown as FastifyInstance)
  })

  describe('createCheckpoint', () => {
    const checkpointData = {
      name: 'Test Checkpoint',
      description: 'A test checkpoint',
      order: 1,
      location: {
        type: 'Point' as const,
        coordinates: [120.5, 14.5] as [number, number],
      },
      isActive: true,
    }

    it('should create a checkpoint with provided data', async () => {
      mockFastify.databaseService.checkpoints.insertOne.mockResolvedValue({
        insertedId: 'new-checkpoint-id',
      })

      const result = await checkpointService.createCheckpoint(checkpointData)

      expect(mockFastify.databaseService.checkpoints.insertOne).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Test Checkpoint',
          description: 'A test checkpoint',
          order: 1,
          location: checkpointData.location,
          isActive: true,
          createdAt: expect.any(Date),
          updatedAt: expect.any(Date),
        })
      )
      expect(result._id).toBe('new-checkpoint-id')
    })

    it('should set createdAt and updatedAt dates', async () => {
      mockFastify.databaseService.checkpoints.insertOne.mockResolvedValue({
        insertedId: 'new-id',
      })

      const result = await checkpointService.createCheckpoint(checkpointData)

      expect(result.createdAt).toBeInstanceOf(Date)
      expect(result.updatedAt).toBeInstanceOf(Date)
    })

    it('should return the created checkpoint with _id', async () => {
      mockFastify.databaseService.checkpoints.insertOne.mockResolvedValue({
        insertedId: 'inserted-id-123',
      })

      const result = await checkpointService.createCheckpoint(checkpointData)

      expect(result).toEqual(
        expect.objectContaining({
          _id: 'inserted-id-123',
          name: 'Test Checkpoint',
          order: 1,
        })
      )
    })
  })

  describe('getActiveCheckpoints', () => {
    it('should query for active checkpoints only', async () => {
      const mockToArray = vi.fn().mockResolvedValue([])
      const mockSort = vi.fn().mockReturnValue({ toArray: mockToArray })
      const mockFind = vi.fn().mockReturnValue({ sort: mockSort })
      mockFastify.databaseService.checkpoints.find = mockFind

      await checkpointService.getActiveCheckpoints()

      expect(mockFind).toHaveBeenCalledWith({ isActive: true })
    })

    it('should sort checkpoints by order ascending', async () => {
      const mockToArray = vi.fn().mockResolvedValue([])
      const mockSort = vi.fn().mockReturnValue({ toArray: mockToArray })
      mockFastify.databaseService.checkpoints.find = vi.fn().mockReturnValue({ sort: mockSort })

      await checkpointService.getActiveCheckpoints()

      expect(mockSort).toHaveBeenCalledWith({ order: 1 })
    })

    it('should return array of checkpoints', async () => {
      const mockCheckpoints: Partial<CheckpointDocument>[] = [
        { _id: 'id-1', name: 'First', order: 1, isActive: true },
        { _id: 'id-2', name: 'Second', order: 2, isActive: true },
      ]
      const mockToArray = vi.fn().mockResolvedValue(mockCheckpoints)
      const mockSort = vi.fn().mockReturnValue({ toArray: mockToArray })
      mockFastify.databaseService.checkpoints.find = vi.fn().mockReturnValue({ sort: mockSort })

      const result = await checkpointService.getActiveCheckpoints()

      expect(result).toEqual(mockCheckpoints)
    })

    it('should return empty array when no active checkpoints', async () => {
      const mockToArray = vi.fn().mockResolvedValue([])
      const mockSort = vi.fn().mockReturnValue({ toArray: mockToArray })
      mockFastify.databaseService.checkpoints.find = vi.fn().mockReturnValue({ sort: mockSort })

      const result = await checkpointService.getActiveCheckpoints()

      expect(result).toEqual([])
    })
  })

  describe('getCheckpointsGeoJSON', () => {
    it('should return a valid GeoJSON FeatureCollection', async () => {
      const mockCheckpoints: Partial<CheckpointDocument>[] = [
        {
          _id: 'id-1',
          name: 'Checkpoint A',
          description: 'First checkpoint',
          order: 1,
          location: { type: 'Point', coordinates: [120.5, 14.5] },
          isActive: true,
          panoId: 'pano-123',
          region: 'Manila',
          metadata: { difficulty: 'easy' },
        },
      ]
      const mockToArray = vi.fn().mockResolvedValue(mockCheckpoints)
      const mockSort = vi.fn().mockReturnValue({ toArray: mockToArray })
      mockFastify.databaseService.checkpoints.find = vi.fn().mockReturnValue({ sort: mockSort })

      const result = await checkpointService.getCheckpointsGeoJSON()

      expect(result.type).toBe('FeatureCollection')
      expect(result.features).toHaveLength(1)
      expect(result.features[0]).toEqual({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [120.5, 14.5] },
        properties: {
          name: 'Checkpoint A',
          description: 'First checkpoint',
          order: 1,
          panoId: 'pano-123',
          region: 'Manila',
          metadata: { difficulty: 'easy' },
        },
      })
    })

    it('should handle multiple checkpoints', async () => {
      const mockCheckpoints: Partial<CheckpointDocument>[] = [
        {
          _id: 'id-1',
          name: 'First',
          order: 1,
          location: { type: 'Point', coordinates: [120.0, 14.0] },
          isActive: true,
        },
        {
          _id: 'id-2',
          name: 'Second',
          order: 2,
          location: { type: 'Point', coordinates: [121.0, 15.0] },
          isActive: true,
        },
      ]
      const mockToArray = vi.fn().mockResolvedValue(mockCheckpoints)
      const mockSort = vi.fn().mockReturnValue({ toArray: mockToArray })
      mockFastify.databaseService.checkpoints.find = vi.fn().mockReturnValue({ sort: mockSort })

      const result = await checkpointService.getCheckpointsGeoJSON()

      expect(result.features).toHaveLength(2)
      expect(result.features[0].properties.name).toBe('First')
      expect(result.features[1].properties.name).toBe('Second')
    })

    it('should return empty FeatureCollection when no checkpoints', async () => {
      const mockToArray = vi.fn().mockResolvedValue([])
      const mockSort = vi.fn().mockReturnValue({ toArray: mockToArray })
      mockFastify.databaseService.checkpoints.find = vi.fn().mockReturnValue({ sort: mockSort })

      const result = await checkpointService.getCheckpointsGeoJSON()

      expect(result).toEqual({
        type: 'FeatureCollection',
        features: [],
      })
    })

    it('should handle undefined optional properties', async () => {
      const mockCheckpoints: Partial<CheckpointDocument>[] = [
        {
          _id: 'id-1',
          name: 'Minimal',
          order: 1,
          location: { type: 'Point', coordinates: [120.0, 14.0] },
          isActive: true,
          // No description, panoId, region, or metadata
        },
      ]
      const mockToArray = vi.fn().mockResolvedValue(mockCheckpoints)
      const mockSort = vi.fn().mockReturnValue({ toArray: mockToArray })
      mockFastify.databaseService.checkpoints.find = vi.fn().mockReturnValue({ sort: mockSort })

      const result = await checkpointService.getCheckpointsGeoJSON()

      expect(result.features[0].properties).toEqual({
        name: 'Minimal',
        description: undefined,
        order: 1,
        panoId: undefined,
        region: undefined,
        metadata: undefined,
      })
    })
  })

  describe('getCheckpointByOrder', () => {
    it('should query by order number', async () => {
      mockFastify.databaseService.checkpoints.findOne.mockResolvedValue(null)

      await checkpointService.getCheckpointByOrder(5)

      expect(mockFastify.databaseService.checkpoints.findOne).toHaveBeenCalledWith({ order: 5 })
    })

    it('should return checkpoint when found', async () => {
      const mockCheckpoint: Partial<CheckpointDocument> = {
        _id: 'id-1',
        name: 'Target',
        order: 3,
        isActive: true,
      }
      mockFastify.databaseService.checkpoints.findOne.mockResolvedValue(mockCheckpoint)

      const result = await checkpointService.getCheckpointByOrder(3)

      expect(result).toEqual(mockCheckpoint)
    })

    it('should return null when not found', async () => {
      mockFastify.databaseService.checkpoints.findOne.mockResolvedValue(null)

      const result = await checkpointService.getCheckpointByOrder(999)

      expect(result).toBeNull()
    })
  })

  describe('findNearestCheckpoint', () => {
    it('should query with $near operator', async () => {
      mockFastify.databaseService.checkpoints.findOne.mockResolvedValue(null)

      await checkpointService.findNearestCheckpoint(120.5, 14.5)

      expect(mockFastify.databaseService.checkpoints.findOne).toHaveBeenCalledWith({
        isActive: true,
        location: {
          $near: {
            $geometry: {
              type: 'Point',
              coordinates: [120.5, 14.5],
            },
            $maxDistance: 1000,
          },
        },
      })
    })

    it('should use custom maxDistance when provided', async () => {
      mockFastify.databaseService.checkpoints.findOne.mockResolvedValue(null)

      await checkpointService.findNearestCheckpoint(120.5, 14.5, 5000)

      expect(mockFastify.databaseService.checkpoints.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          location: expect.objectContaining({
            $near: expect.objectContaining({
              $maxDistance: 5000,
            }),
          }),
        })
      )
    })

    it('should return nearest checkpoint when found', async () => {
      const nearestCheckpoint: Partial<CheckpointDocument> = {
        _id: 'nearest-id',
        name: 'Nearby Checkpoint',
        order: 2,
        location: { type: 'Point', coordinates: [120.51, 14.51] },
        isActive: true,
      }
      mockFastify.databaseService.checkpoints.findOne.mockResolvedValue(nearestCheckpoint)

      const result = await checkpointService.findNearestCheckpoint(120.5, 14.5)

      expect(result).toEqual(nearestCheckpoint)
    })

    it('should return null when no checkpoint within range', async () => {
      mockFastify.databaseService.checkpoints.findOne.mockResolvedValue(null)

      const result = await checkpointService.findNearestCheckpoint(120.5, 14.5)

      expect(result).toBeNull()
    })
  })

  describe('updateCheckpoint', () => {
    it('should update checkpoint with provided data', async () => {
      mockFastify.databaseService.checkpoints.updateOne.mockResolvedValue({ modifiedCount: 1 })

      await checkpointService.updateCheckpoint(1, { name: 'Updated Name' })

      expect(mockFastify.databaseService.checkpoints.updateOne).toHaveBeenCalledWith(
        { order: 1 },
        {
          $set: {
            name: 'Updated Name',
            updatedAt: expect.any(Date),
          },
        }
      )
    })

    it('should return true when update is successful', async () => {
      mockFastify.databaseService.checkpoints.updateOne.mockResolvedValue({ modifiedCount: 1 })

      const result = await checkpointService.updateCheckpoint(1, { name: 'New Name' })

      expect(result).toBe(true)
    })

    it('should return false when no document was modified', async () => {
      mockFastify.databaseService.checkpoints.updateOne.mockResolvedValue({ modifiedCount: 0 })

      const result = await checkpointService.updateCheckpoint(999, { name: 'New Name' })

      expect(result).toBe(false)
    })

    it('should always set updatedAt date', async () => {
      mockFastify.databaseService.checkpoints.updateOne.mockResolvedValue({ modifiedCount: 1 })

      await checkpointService.updateCheckpoint(1, { description: 'New description' })

      expect(mockFastify.databaseService.checkpoints.updateOne).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({
          $set: expect.objectContaining({
            updatedAt: expect.any(Date),
          }),
        })
      )
    })

    it('should handle multiple field updates', async () => {
      mockFastify.databaseService.checkpoints.updateOne.mockResolvedValue({ modifiedCount: 1 })

      await checkpointService.updateCheckpoint(1, {
        name: 'Updated',
        description: 'New desc',
        isActive: false,
      })

      expect(mockFastify.databaseService.checkpoints.updateOne).toHaveBeenCalledWith(
        { order: 1 },
        {
          $set: {
            name: 'Updated',
            description: 'New desc',
            isActive: false,
            updatedAt: expect.any(Date),
          },
        }
      )
    })
  })

  describe('deleteCheckpoint', () => {
    it('should delete checkpoint by order', async () => {
      mockFastify.databaseService.checkpoints.deleteOne.mockResolvedValue({ deletedCount: 1 })

      await checkpointService.deleteCheckpoint(3)

      expect(mockFastify.databaseService.checkpoints.deleteOne).toHaveBeenCalledWith({ order: 3 })
    })

    it('should return true when deletion is successful', async () => {
      mockFastify.databaseService.checkpoints.deleteOne.mockResolvedValue({ deletedCount: 1 })

      const result = await checkpointService.deleteCheckpoint(3)

      expect(result).toBe(true)
    })

    it('should return false when no document was deleted', async () => {
      mockFastify.databaseService.checkpoints.deleteOne.mockResolvedValue({ deletedCount: 0 })

      const result = await checkpointService.deleteCheckpoint(999)

      expect(result).toBe(false)
    })
  })
})
