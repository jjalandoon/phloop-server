/**
 * MongoDB Integration Tests
 *
 * Tests database operations using mongodb-memory-server for
 * realistic MongoDB behavior without requiring an actual database server.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { MongoClient, Db, ObjectId } from 'mongodb'
import { testCheckpoints, testVoteHistory } from './helpers/fixtures.js'

describe('MongoDB Integration', () => {
  let mongoServer: MongoMemoryServer
  let mongoClient: MongoClient
  let db: Db

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create()
    const uri = mongoServer.getUri()
    mongoClient = await MongoClient.connect(uri)
    db = mongoClient.db('phloop-test')
  })

  afterAll(async () => {
    await mongoClient.close()
    await mongoServer.stop()
  })

  beforeEach(async () => {
    // Clear collections before each test
    const collections = await db.listCollections().toArray()
    for (const collection of collections) {
      await db.collection(collection.name).deleteMany({})
    }
  })

  describe('Checkpoint CRUD operations', () => {
    it('should create a checkpoint', async () => {
      const checkpointsCollection = db.collection('checkpoints')
      const checkpoint = testCheckpoints[0]

      const result = await checkpointsCollection.insertOne(checkpoint)

      expect(result.insertedId).toBeDefined()
      expect(result.acknowledged).toBe(true)
    })

    it('should read a checkpoint by order', async () => {
      const checkpointsCollection = db.collection('checkpoints')

      // Insert checkpoints
      await checkpointsCollection.insertMany(testCheckpoints)

      // Find by order
      const found = await checkpointsCollection.findOne({ order: 2 })

      expect(found).not.toBeNull()
      expect(found?.name).toBe('Midpoint')
      expect(found?.order).toBe(2)
    })

    it('should update a checkpoint', async () => {
      const checkpointsCollection = db.collection('checkpoints')

      // Insert a checkpoint
      const insertResult = await checkpointsCollection.insertOne(testCheckpoints[0])
      const checkpointId = insertResult.insertedId

      // Update the checkpoint
      const updateResult = await checkpointsCollection.updateOne(
        { _id: checkpointId },
        { $set: { name: 'Updated Checkpoint Name', heading: 90 } }
      )

      expect(updateResult.modifiedCount).toBe(1)

      // Verify update
      const updated = await checkpointsCollection.findOne({ _id: checkpointId })
      expect(updated?.name).toBe('Updated Checkpoint Name')
      expect(updated?.heading).toBe(90)
    })

    it('should delete a checkpoint', async () => {
      const checkpointsCollection = db.collection('checkpoints')

      // Insert a checkpoint
      const insertResult = await checkpointsCollection.insertOne(testCheckpoints[0])
      const checkpointId = insertResult.insertedId

      // Delete the checkpoint
      const deleteResult = await checkpointsCollection.deleteOne({ _id: checkpointId })

      expect(deleteResult.deletedCount).toBe(1)

      // Verify deletion
      const found = await checkpointsCollection.findOne({ _id: checkpointId })
      expect(found).toBeNull()
    })

    it('should retrieve checkpoints sorted by order', async () => {
      const checkpointsCollection = db.collection('checkpoints')

      // Insert checkpoints out of order
      await checkpointsCollection.insertMany([
        testCheckpoints[2], // order: 3
        testCheckpoints[0], // order: 1
        testCheckpoints[1], // order: 2
      ])

      // Retrieve sorted by order
      const checkpoints = await checkpointsCollection.find().sort({ order: 1 }).toArray()

      expect(checkpoints).toHaveLength(3)
      expect(checkpoints[0].order).toBe(1)
      expect(checkpoints[1].order).toBe(2)
      expect(checkpoints[2].order).toBe(3)
    })
  })

  describe('Vote history recording', () => {
    it('should record a vote cycle', async () => {
      const voteHistoryCollection = db.collection('voteHistory')

      const result = await voteHistoryCollection.insertOne(testVoteHistory)

      expect(result.insertedId).toBeDefined()
      expect(result.acknowledged).toBe(true)
    })

    it('should retrieve vote history with GeoJSON structure', async () => {
      const voteHistoryCollection = db.collection('voteHistory')

      await voteHistoryCollection.insertOne(testVoteHistory)

      const history = await voteHistoryCollection.findOne({})

      expect(history).not.toBeNull()
      expect(history?.fromLocation.coordinates.type).toBe('Point')
      expect(history?.toLocation.coordinates.type).toBe('Point')
      expect(history?.fromLocation.coordinates.coordinates).toHaveLength(2)
    })

    it('should query vote history by date range', async () => {
      const voteHistoryCollection = db.collection('voteHistory')

      // Omit any _id MongoDB may have mutated onto the shared fixture
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { _id: _a, ...baseHistory } = testVoteHistory as typeof testVoteHistory & { _id?: unknown }
      const histories = [
        { ...baseHistory, cycleStartTime: new Date('2024-01-01T10:00:00Z') },
        { ...baseHistory, cycleStartTime: new Date('2024-01-15T10:00:00Z') },
        { ...baseHistory, cycleStartTime: new Date('2024-02-01T10:00:00Z') },
      ]
      await voteHistoryCollection.insertMany(histories)

      // Query by date range
      const results = await voteHistoryCollection
        .find({
          cycleStartTime: {
            $gte: new Date('2024-01-01'),
            $lte: new Date('2024-01-31'),
          },
        })
        .toArray()

      expect(results).toHaveLength(2)
    })

    it('should retrieve recent vote history with limit', async () => {
      const voteHistoryCollection = db.collection('voteHistory')

      // Omit any _id MongoDB may have mutated onto the shared fixture
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { _id: _b, ...baseHistory } = testVoteHistory as typeof testVoteHistory & { _id?: unknown }
      const baseTime = new Date('2024-01-01T10:00:00Z').getTime()
      const histories = []
      for (let i = 0; i < 10; i++) {
        histories.push({
          ...baseHistory,
          cycleStartTime: new Date(baseTime + i * 7000),
        })
      }
      await voteHistoryCollection.insertMany(histories)

      // Get most recent 5
      const results = await voteHistoryCollection
        .find()
        .sort({ cycleStartTime: -1 })
        .limit(5)
        .toArray()

      expect(results).toHaveLength(5)
    })
  })

  describe('Index creation', () => {
    it('should create 2dsphere index on checkpoint locations', async () => {
      const checkpointsCollection = db.collection('checkpoints')

      // Create the geospatial index
      await checkpointsCollection.createIndex({ location: '2dsphere' })

      // Verify index exists
      const indexes = await checkpointsCollection.indexes()
      const geoIndex = indexes.find((idx) => idx.key?.location === '2dsphere')

      expect(geoIndex).toBeDefined()
    })

    it('should create index on checkpoint order', async () => {
      const checkpointsCollection = db.collection('checkpoints')

      await checkpointsCollection.createIndex({ order: 1 }, { unique: true })

      const indexes = await checkpointsCollection.indexes()
      const orderIndex = indexes.find((idx) => idx.key?.order === 1)

      expect(orderIndex).toBeDefined()
      expect(orderIndex?.unique).toBe(true)
    })

    it('should create index on vote history timestamps', async () => {
      const voteHistoryCollection = db.collection('voteHistory')

      await voteHistoryCollection.createIndex({ cycleStartTime: -1 })

      const indexes = await voteHistoryCollection.indexes()
      const timeIndex = indexes.find((idx) => idx.key?.cycleStartTime === -1)

      expect(timeIndex).toBeDefined()
    })
  })

  describe('Geospatial queries', () => {
    beforeEach(async () => {
      const checkpointsCollection = db.collection('checkpoints')
      await checkpointsCollection.createIndex({ location: '2dsphere' })
      await checkpointsCollection.insertMany(testCheckpoints)
    })

    it('should find nearest checkpoint using $near', async () => {
      const checkpointsCollection = db.collection('checkpoints')

      // Query near the first checkpoint's location
      const nearest = await checkpointsCollection.findOne({
        location: {
          $near: {
            $geometry: {
              type: 'Point',
              coordinates: [-122.4194, 37.7749], // Same as first checkpoint
            },
            $maxDistance: 1000, // 1km
          },
        },
      })

      expect(nearest).not.toBeNull()
      expect(nearest?.name).toBe('Start Point')
    })

    it('should find checkpoints within distance using $geoNear aggregation', async () => {
      const checkpointsCollection = db.collection('checkpoints')

      const results = await checkpointsCollection
        .aggregate([
          {
            $geoNear: {
              near: {
                type: 'Point',
                coordinates: [-122.4194, 37.7749],
              },
              distanceField: 'distance',
              maxDistance: 10000, // 10km
              spherical: true,
            },
          },
        ])
        .toArray()

      expect(results.length).toBeGreaterThan(0)
      expect(results[0]).toHaveProperty('distance')
      // Results should be sorted by distance
      for (let i = 1; i < results.length; i++) {
        expect(results[i].distance).toBeGreaterThanOrEqual(results[i - 1].distance)
      }
    })

    it('should return empty result when no checkpoint within range', async () => {
      const checkpointsCollection = db.collection('checkpoints')

      // Query very far from any checkpoint
      const nearest = await checkpointsCollection.findOne({
        location: {
          $near: {
            $geometry: {
              type: 'Point',
              coordinates: [0, 0], // Very far away
            },
            $maxDistance: 100, // Only 100 meters
          },
        },
      })

      expect(nearest).toBeNull()
    })
  })

  describe('Checkpoint completion tracking', () => {
    it('should track completed checkpoints per session', async () => {
      const completionsCollection = db.collection('checkpointCompletions')

      // Record a completion
      const completion = {
        sessionId: 'session-123',
        checkpointId: new ObjectId(),
        checkpointOrder: 1,
        completedAt: new Date(),
        distance: 45.5,
      }

      await completionsCollection.insertOne(completion)

      // Query completions for session
      const completions = await completionsCollection
        .find({ sessionId: 'session-123' })
        .sort({ checkpointOrder: 1 })
        .toArray()

      expect(completions).toHaveLength(1)
      expect(completions[0].checkpointOrder).toBe(1)
    })

    it('should prevent duplicate completions', async () => {
      const completionsCollection = db.collection('checkpointCompletions')

      // Create unique index
      await completionsCollection.createIndex(
        { sessionId: 1, checkpointOrder: 1 },
        { unique: true }
      )

      const checkpointId = new ObjectId()

      // First completion should succeed
      await completionsCollection.insertOne({
        sessionId: 'session-123',
        checkpointId,
        checkpointOrder: 1,
        completedAt: new Date(),
      })

      // Second completion with same session and order should fail
      await expect(
        completionsCollection.insertOne({
          sessionId: 'session-123',
          checkpointId,
          checkpointOrder: 1,
          completedAt: new Date(),
        })
      ).rejects.toThrow()
    })

    it('should find next uncompleted checkpoint', async () => {
      const checkpointsCollection = db.collection('checkpoints')
      const completionsCollection = db.collection('checkpointCompletions')

      // Insert checkpoints
      await checkpointsCollection.insertMany(testCheckpoints)

      // Mark first checkpoint as completed
      await completionsCollection.insertOne({
        sessionId: 'session-123',
        checkpointOrder: 1,
        completedAt: new Date(),
      })

      // Find completed orders
      const completedOrders = await completionsCollection
        .find({ sessionId: 'session-123' })
        .project({ checkpointOrder: 1 })
        .toArray()

      const completedOrderNumbers = completedOrders.map((c) => c.checkpointOrder)

      // Find next uncompleted checkpoint
      const nextCheckpoint = await checkpointsCollection.findOne({
        order: { $nin: completedOrderNumbers },
        isActive: true,
      }, { sort: { order: 1 } })

      expect(nextCheckpoint).not.toBeNull()
      expect(nextCheckpoint?.order).toBe(2) // Should be the second checkpoint
    })
  })
})
