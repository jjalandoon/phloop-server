/**
 * REST API Route Integration Tests
 *
 * Tests HTTP endpoints using Fastify's inject() method for
 * efficient request/response testing without network overhead.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { createTestServer, TestServer } from './helpers/test-server.js'
import { testDirections, testCheckpoints, createTestVoteHistoryGeoJSON, createTestCheckpointsGeoJSON } from './helpers/fixtures.js'

// Import routes to register
import voteRoutes from '../../routes/vote.js'
import checkpointRoutes from '../../routes/checkpoints.js'
import historyRoutes from '../../routes/history.js'

describe('REST API Route Integration', () => {
  let testServer: TestServer

  beforeEach(async () => {
    testServer = await createTestServer({
      useRedisMock: false,
      useMongoMemoryServer: false,
      withSocketIO: false,
      logLevel: 'silent',
    })

    // Register routes
    await testServer.app.register(voteRoutes, { prefix: '/votes' })
    await testServer.app.register(checkpointRoutes, { prefix: '/checkpoints' })
    await testServer.app.register(historyRoutes, { prefix: '/history' })

    // Set up mock services
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const app = testServer.app as any
    app.googleMapService.getDirections.mockResolvedValue(testDirections)

    await testServer.app.ready()
  })

  afterEach(async () => {
    await testServer.cleanup()
  })

  describe('GET /votes/choices', () => {
    it('should return available voting choices', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any
      app.voteService.startCycle()

      const response = await testServer.app.inject({
        method: 'GET',
        url: '/votes/choices',
      })

      expect(response.statusCode).toBe(200)

      const body = response.json()
      expect(body.success).toBe(true)
      expect(body.data).toHaveProperty('choices')
      expect(body.data).toHaveProperty('timer')
      expect(body.data.choices).toEqual(testDirections)

      app.voteService.stopCycle()
    })

    it('should include timer information', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any
      app.voteService.startCycle()

      const response = await testServer.app.inject({
        method: 'GET',
        url: '/votes/choices',
      })

      const body = response.json()
      expect(body.data.timer).toHaveProperty('startTime')
      expect(body.data.timer).toHaveProperty('durationMs')
      expect(body.data.timer).toHaveProperty('remainingMs')
      expect(body.data.timer).toHaveProperty('elapsedMs')
      expect(body.data.timer.durationMs).toBe(7000)

      app.voteService.stopCycle()
    })
  })

  describe('GET /checkpoints', () => {
    it('should return checkpoints in GeoJSON format', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any
      const geoJSON = createTestCheckpointsGeoJSON()
      app.checkpointService.getCheckpointsGeoJSON.mockResolvedValue(geoJSON)

      const response = await testServer.app.inject({
        method: 'GET',
        url: '/checkpoints',
      })

      expect(response.statusCode).toBe(200)

      const body = response.json()
      expect(body.type).toBe('FeatureCollection')
      expect(body.features).toHaveLength(testCheckpoints.length)
    })

    it('should include completion status when sessionId provided', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any
      const geoJSON = createTestCheckpointsGeoJSON()
      app.checkpointService.getCheckpointsGeoJSON.mockResolvedValue(geoJSON)
      app.checkpointProximityService.getCompletedCheckpointOrders.mockResolvedValue([1])
      app.checkpointProximityService.getNextCheckpoint.mockResolvedValue(testCheckpoints[1])

      const response = await testServer.app.inject({
        method: 'GET',
        url: '/checkpoints?sessionId=test-session',
      })

      expect(response.statusCode).toBe(200)

      const body = response.json()
      expect(body).toHaveProperty('checkpoints')
      expect(body).toHaveProperty('completedIds')
      expect(body).toHaveProperty('nextCheckpoint')
      expect(body.completedIds).toContain(1)
    })
  })

  describe('GET /checkpoints/:order', () => {
    it('should return checkpoint by order number', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any
      app.checkpointService.getCheckpointByOrder.mockResolvedValue(testCheckpoints[0])

      const response = await testServer.app.inject({
        method: 'GET',
        url: '/checkpoints/1',
      })

      expect(response.statusCode).toBe(200)

      const body = response.json()
      expect(body.name).toBe(testCheckpoints[0].name)
      expect(body.order).toBe(1)
    })

    it('should return 404 for non-existent checkpoint', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any
      app.checkpointService.getCheckpointByOrder.mockResolvedValue(null)

      const response = await testServer.app.inject({
        method: 'GET',
        url: '/checkpoints/999',
      })

      expect(response.statusCode).toBe(404)
    })

    it('should return 400 for invalid order number', async () => {
      const response = await testServer.app.inject({
        method: 'GET',
        url: '/checkpoints/invalid',
      })

      expect(response.statusCode).toBe(400)
    })
  })

  describe('POST /checkpoints', () => {
    it('should create a new checkpoint', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any
      const newCheckpoint = {
        name: 'New Checkpoint',
        description: 'A new test checkpoint',
        order: 10,
        longitude: -122.5,
        latitude: 37.8,
        panoId: 'new-pano',
        heading: 180,
        region: 'Test Region',
        isActive: true,
      }

      app.checkpointService.createCheckpoint.mockResolvedValue({
        _id: 'new-id',
        ...newCheckpoint,
        location: {
          type: 'Point',
          coordinates: [newCheckpoint.longitude, newCheckpoint.latitude],
        },
      })

      const response = await testServer.app.inject({
        method: 'POST',
        url: '/checkpoints',
        payload: newCheckpoint,
      })

      expect(response.statusCode).toBe(201)

      const body = response.json()
      expect(body.name).toBe(newCheckpoint.name)
      expect(body._id).toBe('new-id')
    })

    it('should return 400 for missing required fields', async () => {
      const response = await testServer.app.inject({
        method: 'POST',
        url: '/checkpoints',
        payload: {
          name: 'Incomplete Checkpoint',
          // Missing order, longitude, latitude
        },
      })

      expect(response.statusCode).toBe(400)
    })
  })

  describe('GET /checkpoints/nearest/:lng/:lat', () => {
    it('should find nearest checkpoint', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any
      app.checkpointService.findNearestCheckpoint.mockResolvedValue({
        ...testCheckpoints[0],
        distance: 50,
      })

      const response = await testServer.app.inject({
        method: 'GET',
        url: '/checkpoints/nearest/-122.4194/37.7749',
      })

      expect(response.statusCode).toBe(200)

      const body = response.json()
      expect(body.name).toBe(testCheckpoints[0].name)
    })

    it('should return 404 when no checkpoint within range', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any
      app.checkpointService.findNearestCheckpoint.mockResolvedValue(null)

      const response = await testServer.app.inject({
        method: 'GET',
        url: '/checkpoints/nearest/-122.4194/37.7749',
      })

      expect(response.statusCode).toBe(404)
    })

    it('should accept maxDistance query parameter', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any
      app.checkpointService.findNearestCheckpoint.mockResolvedValue(testCheckpoints[0])

      const response = await testServer.app.inject({
        method: 'GET',
        url: '/checkpoints/nearest/-122.4194/37.7749?maxDistance=5000',
      })

      expect(response.statusCode).toBe(200)
      expect(app.checkpointService.findNearestCheckpoint).toHaveBeenCalledWith(
        -122.4194,
        37.7749,
        5000
      )
    })
  })

  describe('GET /history', () => {
    it('should return vote history as GeoJSON', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any
      const geoJSON = createTestVoteHistoryGeoJSON(5)
      app.voteHistoryService.getVoteHistoryGeoJSON.mockResolvedValue(geoJSON)

      const response = await testServer.app.inject({
        method: 'GET',
        url: '/history',
      })

      expect(response.statusCode).toBe(200)

      const body = response.json()
      expect(body.type).toBe('FeatureCollection')
      expect(body.features).toHaveLength(5)
    })

    it('should accept limit query parameter', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any
      const geoJSON = createTestVoteHistoryGeoJSON(10)
      app.voteHistoryService.getVoteHistoryGeoJSON.mockResolvedValue(geoJSON)

      await testServer.app.inject({
        method: 'GET',
        url: '/history?limit=10',
      })

      expect(app.voteHistoryService.getVoteHistoryGeoJSON).toHaveBeenCalledWith(
        10,
        undefined,
        undefined
      )
    })

    it('should accept date range parameters', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any
      app.voteHistoryService.getVoteHistoryGeoJSON.mockResolvedValue({
        type: 'FeatureCollection',
        features: [],
      })

      await testServer.app.inject({
        method: 'GET',
        url: '/history?startDate=2024-01-01&endDate=2024-01-31',
      })

      expect(app.voteHistoryService.getVoteHistoryGeoJSON).toHaveBeenCalledWith(
        100, // default limit
        expect.any(Date),
        expect.any(Date)
      )
    })
  })

  describe('GET /history/path', () => {
    it('should return complete path as GeoJSON LineString', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any
      app.voteHistoryService.getCompletePath.mockResolvedValue({
        type: 'LineString',
        coordinates: [
          [-122.4194, 37.7749],
          [-122.4184, 37.7759],
          [-122.4174, 37.7769],
        ],
      })

      const response = await testServer.app.inject({
        method: 'GET',
        url: '/history/path',
      })

      expect(response.statusCode).toBe(200)

      const body = response.json()
      expect(body.type).toBe('Feature')
      expect(body.geometry.type).toBe('LineString')
      expect(body.geometry.coordinates).toHaveLength(3)
    })
  })

  describe('GET /history/statistics', () => {
    it('should return vote statistics for date range', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any
      app.voteHistoryService.getVoteStatistics.mockResolvedValue({
        totalCycles: 100,
        totalVotes: 500,
        mostPopularDirection: 'North',
        averageVotesPerCycle: 5,
      })

      const response = await testServer.app.inject({
        method: 'GET',
        url: '/history/statistics?startDate=2024-01-01&endDate=2024-01-31',
      })

      expect(response.statusCode).toBe(200)

      const body = response.json()
      expect(body.totalCycles).toBe(100)
      expect(body.totalVotes).toBe(500)
      expect(body.mostPopularDirection).toBe('North')
    })

    it('should return 400 when date parameters are missing', async () => {
      const response = await testServer.app.inject({
        method: 'GET',
        url: '/history/statistics',
      })

      expect(response.statusCode).toBe(400)
    })

    it('should return 400 for invalid date format', async () => {
      const response = await testServer.app.inject({
        method: 'GET',
        url: '/history/statistics?startDate=invalid&endDate=also-invalid',
      })

      expect(response.statusCode).toBe(400)
    })
  })

  describe('GET /history/recent', () => {
    it('should return recent vote history (non-GeoJSON)', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any
      const recentHistory = [
        { id: '1', fromPanoId: 'pano-1', toPanoId: 'pano-2' },
        { id: '2', fromPanoId: 'pano-2', toPanoId: 'pano-3' },
      ]
      app.voteHistoryService.getRecentVoteHistory.mockResolvedValue(recentHistory)

      const response = await testServer.app.inject({
        method: 'GET',
        url: '/history/recent',
      })

      expect(response.statusCode).toBe(200)

      const body = response.json()
      expect(body).toHaveProperty('total')
      expect(body).toHaveProperty('data')
      expect(body.data).toHaveLength(2)
    })

    it('should accept limit and skip parameters', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any
      app.voteHistoryService.getRecentVoteHistory.mockResolvedValue([])

      await testServer.app.inject({
        method: 'GET',
        url: '/history/recent?limit=20&skip=10',
      })

      expect(app.voteHistoryService.getRecentVoteHistory).toHaveBeenCalledWith(20, 10)
    })
  })
})
