/**
 * Vote Cycle with Redis Integration Tests
 *
 * Tests vote aggregation and winner determination using ioredis-mock
 * for realistic Redis operations without requiring an actual Redis server.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { createTestServer, TestServer } from './helpers/test-server.js'
import { testDirections } from './helpers/fixtures.js'

describe('Vote Cycle with Redis Integration', () => {
  let testServer: TestServer

  beforeEach(async () => {
    vi.useFakeTimers()
    testServer = await createTestServer({
      useRedisMock: true,
      withSocketIO: false,
      logLevel: 'silent',
    })

    // Set up mock directions
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const app = testServer.app as any
    app.googleMapService.getDirections.mockResolvedValue(testDirections)
  })

  afterEach(async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const app = testServer.app as any
    if (app.voteService) {
      app.voteService.stopCycle()
    }
    vi.useRealTimers()
    await testServer.cleanup()
  })

  describe('Vote accumulation', () => {
    it('should accumulate votes in Redis using incrby', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any
      const redis = testServer.redis

      // Cast votes from different clients
      await app.voteService.castVote('client-1', testDirections[0].pano)
      await app.voteService.castVote('client-2', testDirections[0].pano)
      await app.voteService.castVote('client-3', testDirections[1].pano)

      // Verify Redis has the votes
      const northVotes = await redis.get(`pano:${testDirections[0].pano}`)
      const southVotes = await redis.get(`pano:${testDirections[1].pano}`)

      expect(parseInt(northVotes || '0', 10)).toBe(2)
      expect(parseInt(southVotes || '0', 10)).toBe(1)
    })

    it('should track voted clients to prevent duplicate votes', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any

      // First vote should succeed
      const result1 = await app.voteService.castVote('client-1', testDirections[0].pano)
      expect(result1.success).toBe(true)

      // Second vote from same client should fail
      const result2 = await app.voteService.castVote('client-1', testDirections[1].pano)
      expect(result2.success).toBe(false)
      expect(result2.message).toContain('already voted')
    })

    it('should allow different clients to vote', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any

      const results = await Promise.all([
        app.voteService.castVote('client-1', testDirections[0].pano),
        app.voteService.castVote('client-2', testDirections[0].pano),
        app.voteService.castVote('client-3', testDirections[0].pano),
      ])

      expect(results.every((r: { success: boolean }) => r.success)).toBe(true)
      expect(app.votedClients.size).toBe(3)
    })
  })

  describe('Winner determination', () => {
    it('should determine winner with highest votes', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any

      // Set up votes: North gets 3, South gets 1
      await app.voteService.castVote('client-1', testDirections[0].pano) // North
      await app.voteService.castVote('client-2', testDirections[0].pano) // North
      await app.voteService.castVote('client-3', testDirections[0].pano) // North
      await app.voteService.castVote('client-4', testDirections[1].pano) // South

      // Start cycle and advance to completion
      app.voteService.startCycle()
      await vi.advanceTimersByTimeAsync(7000)

      // Verify moveDirection was called with winning pano (North)
      expect(app.googleMapService.moveDirection).toHaveBeenCalledWith(testDirections[0].pano)
    })

    it('should handle tie-breaking with random selection', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any

      // Set up tied votes: North=2, South=2
      await app.voteService.castVote('client-1', testDirections[0].pano) // North
      await app.voteService.castVote('client-2', testDirections[0].pano) // North
      await app.voteService.castVote('client-3', testDirections[1].pano) // South
      await app.voteService.castVote('client-4', testDirections[1].pano) // South

      // Mock Math.random to return predictable value
      const randomSpy = vi.spyOn(Math, 'random').mockReturnValue(0.99)

      app.voteService.startCycle()
      await vi.advanceTimersByTimeAsync(7000)

      // With Math.random() = 0.99, floor(0.99 * 2) = 1, so second option (South) wins
      expect(app.googleMapService.moveDirection).toHaveBeenCalledWith(testDirections[1].pano)

      randomSpy.mockRestore()
    })

    it('should not move if no votes were cast', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any

      app.voteService.startCycle()
      await vi.advanceTimersByTimeAsync(7000)

      expect(app.googleMapService.moveDirection).not.toHaveBeenCalled()
    })
  })

  describe('Redis key cleanup', () => {
    it('should clean up vote keys after cycle completes', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any
      const redis = testServer.redis

      // Cast votes
      await app.voteService.castVote('client-1', testDirections[0].pano)
      await app.voteService.castVote('client-2', testDirections[1].pano)

      // Verify votes exist
      let northVotes = await redis.get(`pano:${testDirections[0].pano}`)
      expect(parseInt(northVotes || '0', 10)).toBe(1)

      // Complete cycle
      app.voteService.startCycle()
      await vi.advanceTimersByTimeAsync(7000)

      // Verify votes are cleaned up
      northVotes = await redis.get(`pano:${testDirections[0].pano}`)
      const southVotes = await redis.get(`pano:${testDirections[1].pano}`)

      // After cleanup, keys should be deleted (null) or 0
      expect(northVotes).toBeNull()
      expect(southVotes).toBeNull()
    })

    it('should reset votedClients set after cycle completes', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any

      // Cast votes
      await app.voteService.castVote('client-1', testDirections[0].pano)
      await app.voteService.castVote('client-2', testDirections[0].pano)

      expect(app.votedClients.size).toBe(2)

      // Complete cycle
      app.voteService.startCycle()
      await vi.advanceTimersByTimeAsync(7000)

      expect(app.votedClients.size).toBe(0)
    })
  })

  describe('No-votes scenario', () => {
    it('should handle cycle with no votes gracefully', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any

      app.voteService.startCycle()
      await vi.advanceTimersByTimeAsync(7000)

      // Should not throw and should not call moveDirection
      expect(app.googleMapService.moveDirection).not.toHaveBeenCalled()
    })

    it('should still clean up Redis keys even with no votes', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any
      const redis = testServer.redis

      // Manually set a stale key
      await redis.set(`pano:${testDirections[0].pano}`, '0')

      app.voteService.startCycle()
      await vi.advanceTimersByTimeAsync(7000)

      // Stale key should be cleaned up
      const value = await redis.get(`pano:${testDirections[0].pano}`)
      expect(value).toBeNull()
    })
  })

  describe('Vote cycle timer', () => {
    it('should have 7 second cycle duration', () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any
      app.voteService.startCycle()

      const timerInfo = app.voteService.getTimerInfo()
      expect(timerInfo.durationMs).toBe(7000)
    })

    it('should track remaining time correctly', () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any
      app.voteService.startCycle()

      vi.advanceTimersByTime(3000)

      const timerInfo = app.voteService.getTimerInfo()
      expect(timerInfo.elapsedMs).toBe(3000)
      expect(timerInfo.remainingMs).toBe(4000)
    })

    it('should clamp remaining time to 0 when expired', () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any
      app.voteService.startCycle()

      vi.advanceTimersByTime(10000)

      const timerInfo = app.voteService.getTimerInfo()
      expect(timerInfo.remainingMs).toBe(0)
    })
  })

  describe('Continuous cycles', () => {
    it('should automatically start next cycle after completing', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any

      // Cast a vote and start cycle
      await app.voteService.castVote('client-1', testDirections[0].pano)
      app.voteService.startCycle()

      // Complete first cycle
      await vi.advanceTimersByTimeAsync(7000)

      // Verify first cycle completed
      expect(app.googleMapService.moveDirection).toHaveBeenCalledTimes(1)

      // Cast vote for second cycle
      await app.voteService.castVote('client-2', testDirections[1].pano)

      // Complete second cycle
      await vi.advanceTimersByTimeAsync(7000)

      // Verify second cycle completed
      expect(app.googleMapService.moveDirection).toHaveBeenCalledTimes(2)
    })

    it('should allow new votes after cycle resets', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any

      // Vote in first cycle
      await app.voteService.castVote('client-1', testDirections[0].pano)
      expect(app.votedClients.has('client-1')).toBe(true)

      // Complete first cycle
      app.voteService.startCycle()
      await vi.advanceTimersByTimeAsync(7000)

      // Client should be able to vote again
      expect(app.votedClients.has('client-1')).toBe(false)
      const result = await app.voteService.castVote('client-1', testDirections[0].pano)
      expect(result.success).toBe(true)
    })
  })
})
