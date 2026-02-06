import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { VoteService } from '../vote.service.js'
import { createMockFastify, MockFastify } from '../../test/mocks.js'
import type { FastifyInstance } from 'fastify'

describe('VoteService', () => {
  let voteService: VoteService
  let mockFastify: MockFastify

  beforeEach(() => {
    vi.useFakeTimers()
    mockFastify = createMockFastify()
    voteService = new VoteService(mockFastify as unknown as FastifyInstance)
  })

  afterEach(() => {
    voteService.stopCycle()
    vi.useRealTimers()
  })

  describe('canVote', () => {
    it('should return true for a socket that has not voted', () => {
      expect(voteService.canVote('socket-123')).toBe(true)
    })

    it('should return false for a socket that has already voted', () => {
      mockFastify.votedClients.add('socket-123')
      expect(voteService.canVote('socket-123')).toBe(false)
    })

    it('should return true for different socket IDs', () => {
      mockFastify.votedClients.add('socket-123')
      expect(voteService.canVote('socket-456')).toBe(true)
    })
  })

  describe('resetVoteTracking', () => {
    it('should clear all voted clients', () => {
      mockFastify.votedClients.add('socket-1')
      mockFastify.votedClients.add('socket-2')
      mockFastify.votedClients.add('socket-3')

      voteService.resetVoteTracking()

      expect(mockFastify.votedClients.size).toBe(0)
    })

    it('should log that vote tracking was reset', () => {
      voteService.resetVoteTracking()
      expect(mockFastify.log.info).toHaveBeenCalledWith('Vote tracking reset for new cycle')
    })
  })

  describe('castVote', () => {
    const mockDirections = [
      { pano: 'pano-north', label: 'North', heading: 0 },
      { pano: 'pano-south', label: 'South', heading: 180 },
      { pano: 'pano-east', label: 'East', heading: 90 },
    ]

    beforeEach(() => {
      mockFastify.googleMapService.getDirections.mockResolvedValue(mockDirections)
    })

    it('should successfully cast a vote for a valid pano', async () => {
      const result = await voteService.castVote('socket-123', 'pano-north')

      expect(result.success).toBe(true)
      expect(result.message).toBe('Vote recorded successfully')
    })

    it('should increment vote count in Redis', async () => {
      await voteService.castVote('socket-123', 'pano-north')

      expect(mockFastify.redis.incrby).toHaveBeenCalledWith('pano:pano-north', 1)
    })

    it('should mark the client as having voted', async () => {
      await voteService.castVote('socket-123', 'pano-north')

      expect(mockFastify.votedClients.has('socket-123')).toBe(true)
    })

    it('should reject vote if client already voted this cycle', async () => {
      mockFastify.votedClients.add('socket-123')

      const result = await voteService.castVote('socket-123', 'pano-north')

      expect(result.success).toBe(false)
      expect(result.message).toBe('You have already voted this cycle')
    })

    it('should reject vote for invalid pano ID', async () => {
      const result = await voteService.castVote('socket-123', 'invalid-pano')

      expect(result.success).toBe(false)
      expect(result.message).toBe('Invalid pano ID')
    })

    it('should not increment Redis for invalid pano', async () => {
      await voteService.castVote('socket-123', 'invalid-pano')

      expect(mockFastify.redis.incrby).not.toHaveBeenCalled()
    })

    it('should not mark client as voted for invalid pano', async () => {
      await voteService.castVote('socket-123', 'invalid-pano')

      expect(mockFastify.votedClients.has('socket-123')).toBe(false)
    })

    it('should broadcast vote counts after successful vote', async () => {
      mockFastify.redis.mget.mockResolvedValue(['1', '0', '0'])

      await voteService.castVote('socket-123', 'pano-north')

      expect(mockFastify.io.emit).toHaveBeenCalledWith(
        'vote_counts',
        expect.objectContaining({
          counts: expect.any(Object),
          totalVotes: expect.any(Number),
          totalVoters: expect.any(Number),
          timestamp: expect.any(String),
        })
      )
    })

    it('should log the vote', async () => {
      await voteService.castVote('socket-123', 'pano-north')

      expect(mockFastify.log.info).toHaveBeenCalledWith(
        expect.stringContaining('Vote cast for pano: pano-north')
      )
    })
  })

  describe('getChoices', () => {
    it('should return directions from googleMapService', async () => {
      const mockDirections = [
        { pano: 'pano-1', label: 'North', heading: 0 },
        { pano: 'pano-2', label: 'South', heading: 180 },
      ]
      mockFastify.googleMapService.getDirections.mockResolvedValue(mockDirections)

      const choices = await voteService.getChoices()

      expect(choices).toEqual(mockDirections)
    })

    it('should return empty array when no directions available', async () => {
      mockFastify.googleMapService.getDirections.mockResolvedValue([])

      const choices = await voteService.getChoices()

      expect(choices).toEqual([])
    })
  })

  describe('getTimerInfo', () => {
    it('should return timer info with correct structure', () => {
      voteService.startCycle()
      const timerInfo = voteService.getTimerInfo()

      expect(timerInfo).toHaveProperty('startTime')
      expect(timerInfo).toHaveProperty('durationMs')
      expect(timerInfo).toHaveProperty('remainingMs')
      expect(timerInfo).toHaveProperty('elapsedMs')
    })

    it('should have durationMs of 7000', () => {
      voteService.startCycle()
      const timerInfo = voteService.getTimerInfo()

      expect(timerInfo.durationMs).toBe(7000)
    })

    it('should have 0 elapsed time at start', () => {
      voteService.startCycle()
      const timerInfo = voteService.getTimerInfo()

      expect(timerInfo.elapsedMs).toBe(0)
      expect(timerInfo.remainingMs).toBe(7000)
    })

    it('should track elapsed time correctly', () => {
      voteService.startCycle()

      vi.advanceTimersByTime(3000)
      const timerInfo = voteService.getTimerInfo()

      expect(timerInfo.elapsedMs).toBe(3000)
      expect(timerInfo.remainingMs).toBe(4000)
    })

    it('should clamp remaining time to 0 when cycle exceeds duration', () => {
      voteService.startCycle()

      vi.advanceTimersByTime(10000)
      const timerInfo = voteService.getTimerInfo()

      expect(timerInfo.remainingMs).toBe(0)
    })
  })

  describe('startCycle', () => {
    it('should log cycle start', () => {
      voteService.startCycle()

      expect(mockFastify.log.info).toHaveBeenCalledWith(
        expect.objectContaining({
          cycleDuration: 7000,
        }),
        'Starting NEW vote cycle'
      )
    })

    it('should clear existing timer when starting new cycle', () => {
      voteService.startCycle()
      const firstStartTime = voteService.getTimerInfo().startTime

      vi.advanceTimersByTime(1000)
      voteService.startCycle()
      const secondStartTime = voteService.getTimerInfo().startTime

      expect(secondStartTime).toBeGreaterThan(firstStartTime)
    })
  })

  describe('stopCycle', () => {
    it('should stop the cycle timer', () => {
      voteService.startCycle()
      voteService.stopCycle()

      expect(mockFastify.log.info).toHaveBeenCalledWith('Vote cycle stopped')
    })

    it('should not log if no cycle is running', () => {
      voteService.stopCycle()

      expect(mockFastify.log.info).not.toHaveBeenCalledWith('Vote cycle stopped')
    })
  })

  describe('broadcastVoteCounts', () => {
    const mockDirections = [
      { pano: 'pano-a', label: 'North', heading: 0 },
      { pano: 'pano-b', label: 'South', heading: 180 },
    ]

    beforeEach(() => {
      mockFastify.googleMapService.getDirections.mockResolvedValue(mockDirections)
    })

    it('should emit vote_counts event', async () => {
      mockFastify.redis.mget.mockResolvedValue(['5', '3'])

      await voteService.broadcastVoteCounts()

      expect(mockFastify.io.emit).toHaveBeenCalledWith(
        'vote_counts',
        expect.objectContaining({
          counts: { 'pano-a': 5, 'pano-b': 3 },
          totalVotes: 8,
          totalVoters: 0,
          timestamp: expect.any(String),
        })
      )
    })

    it('should handle null values from Redis as 0', async () => {
      mockFastify.redis.mget.mockResolvedValue([null, '2'])

      await voteService.broadcastVoteCounts()

      expect(mockFastify.io.emit).toHaveBeenCalledWith(
        'vote_counts',
        expect.objectContaining({
          counts: { 'pano-a': 0, 'pano-b': 2 },
          totalVotes: 2,
        })
      )
    })

    it('should include correct totalVoters count', async () => {
      mockFastify.votedClients.add('client-1')
      mockFastify.votedClients.add('client-2')
      mockFastify.redis.mget.mockResolvedValue(['1', '1'])

      await voteService.broadcastVoteCounts()

      expect(mockFastify.io.emit).toHaveBeenCalledWith(
        'vote_counts',
        expect.objectContaining({
          totalVoters: 2,
        })
      )
    })
  })

  describe('vote cycle workflow', () => {
    const mockDirections = [
      { pano: 'pano-winner', label: 'North', heading: 0 },
      { pano: 'pano-loser', label: 'South', heading: 180 },
    ]

    beforeEach(() => {
      mockFastify.googleMapService.getDirections.mockResolvedValue(mockDirections)
      mockFastify.redis.mget.mockResolvedValue(['3', '1'])
    })

    it('should determine winner after cycle duration', async () => {
      voteService.startCycle()

      await vi.advanceTimersByTimeAsync(7000)

      expect(mockFastify.googleMapService.moveDirection).toHaveBeenCalledWith('pano-winner')
    })

    it('should delete vote keys after determining winner', async () => {
      voteService.startCycle()

      await vi.advanceTimersByTimeAsync(7000)

      expect(mockFastify.redis.del).toHaveBeenCalledWith(['pano:pano-winner', 'pano:pano-loser'])
    })

    it('should broadcast panorama update after moving', async () => {
      mockFastify.googleMapService.moveDirection.mockResolvedValue({
        pano: 'new-location',
        heading: '45',
      })

      voteService.startCycle()
      await vi.advanceTimersByTimeAsync(7000)

      expect(mockFastify.io.emit).toHaveBeenCalledWith(
        'panorama_update',
        expect.objectContaining({
          pano: 'new-location',
          heading: '45',
          timestamp: expect.any(String),
        })
      )
    })

    it('should handle tie-breaking by random selection', async () => {
      mockFastify.redis.mget.mockResolvedValue(['5', '5']) // Tie

      // Mock Math.random to return a predictable value
      const randomSpy = vi.spyOn(Math, 'random').mockReturnValue(0.99)

      voteService.startCycle()
      await vi.advanceTimersByTimeAsync(7000)

      // With Math.random() = 0.99, floor(0.99 * 2) = 1, so index 1 (pano-loser) wins
      expect(mockFastify.googleMapService.moveDirection).toHaveBeenCalledWith('pano-loser')

      randomSpy.mockRestore()
    })

    it('should not move if no votes were cast', async () => {
      mockFastify.redis.mget.mockResolvedValue(['0', '0'])

      voteService.startCycle()
      await vi.advanceTimersByTimeAsync(7000)

      expect(mockFastify.googleMapService.moveDirection).not.toHaveBeenCalled()
    })

    it('should not move if no choices available', async () => {
      mockFastify.googleMapService.getDirections.mockResolvedValue([])

      voteService.startCycle()
      await vi.advanceTimersByTimeAsync(7000)

      expect(mockFastify.googleMapService.moveDirection).not.toHaveBeenCalled()
    })

    it('should reset vote tracking after determining winner', async () => {
      mockFastify.votedClients.add('client-1')
      mockFastify.votedClients.add('client-2')

      voteService.startCycle()
      await vi.advanceTimersByTimeAsync(7000)

      expect(mockFastify.votedClients.size).toBe(0)
    })

    it('should start next cycle after completing current one', async () => {
      voteService.startCycle()
      await vi.advanceTimersByTimeAsync(7000)

      // Should have started a new cycle
      expect(mockFastify.io.emit).toHaveBeenCalledWith(
        'vote_cycle',
        expect.objectContaining({
          directions: expect.any(Array),
          timestamp: expect.any(String),
          timer: expect.any(Object),
        })
      )
    })

    it('should log error if move fails', async () => {
      const error = new Error('Navigation failed')
      mockFastify.googleMapService.moveDirection.mockRejectedValue(error)

      voteService.startCycle()
      await vi.advanceTimersByTimeAsync(7000)

      expect(mockFastify.log.error).toHaveBeenCalledWith(
        { error },
        'Failed to move to winning direction'
      )
    })
  })

  describe('vote history recording', () => {
    const mockDirections = [
      { pano: 'pano-winner', label: 'North', heading: 0 },
    ]

    beforeEach(() => {
      mockFastify.googleMapService.getDirections.mockResolvedValue(mockDirections)
      mockFastify.redis.mget.mockResolvedValue(['1'])
      mockFastify.googleMapService.getCurrentPanoWithHeading.mockResolvedValue({
        pano: 'from-pano',
        heading: '0',
      })
      mockFastify.googleMapService.extractCurrentCoordinates
        .mockResolvedValueOnce({ lat: '10.0', lng: '20.0' })
        .mockResolvedValueOnce({ lat: '11.0', lng: '21.0' })
      mockFastify.googleMapService.moveDirection.mockResolvedValue({
        pano: 'to-pano',
        heading: '90',
      })
    })

    it('should record vote cycle to vote history service', async () => {
      voteService.startCycle()
      await vi.advanceTimersByTimeAsync(7000)

      expect(mockFastify.voteHistoryService.recordVoteCycle).toHaveBeenCalledWith(
        expect.objectContaining({
          cycleStartTime: expect.any(Date),
          cycleEndTime: expect.any(Date),
          fromLocation: expect.objectContaining({
            panoId: 'from-pano',
          }),
          toLocation: expect.objectContaining({
            panoId: 'to-pano',
          }),
          winningOption: expect.objectContaining({
            panoId: 'pano-winner',
            label: 'North',
          }),
        })
      )
    })

    it('should emit vote_history_update event', async () => {
      voteService.startCycle()
      await vi.advanceTimersByTimeAsync(7000)

      expect(mockFastify.io.emit).toHaveBeenCalledWith(
        'vote_history_update',
        expect.objectContaining({
          type: 'Feature',
          geometry: expect.objectContaining({
            type: 'LineString',
            coordinates: expect.any(Array),
          }),
          properties: expect.objectContaining({
            fromPanoId: 'from-pano',
            toPanoId: 'to-pano',
          }),
        })
      )
    })

    it('should emit current_position_update event', async () => {
      voteService.startCycle()
      await vi.advanceTimersByTimeAsync(7000)

      expect(mockFastify.io.emit).toHaveBeenCalledWith(
        'current_position_update',
        expect.objectContaining({
          panoId: 'to-pano',
          coordinates: [21.0, 11.0],
          heading: 90,
          timestamp: expect.any(String),
        })
      )
    })

    it('should handle voteHistoryService being undefined', async () => {
      mockFastify.voteHistoryService = undefined as unknown as typeof mockFastify.voteHistoryService

      voteService.startCycle()
      await vi.advanceTimersByTimeAsync(7000)

      // Should not throw
      expect(mockFastify.googleMapService.moveDirection).toHaveBeenCalled()
    })

    it('should log error if vote history recording fails', async () => {
      const error = new Error('Database error')
      mockFastify.voteHistoryService.recordVoteCycle.mockRejectedValue(error)

      voteService.startCycle()
      await vi.advanceTimersByTimeAsync(7000)

      expect(mockFastify.log.error).toHaveBeenCalledWith(
        { error },
        'Failed to save vote history to MongoDB'
      )
    })
  })

  describe('checkpoint proximity', () => {
    const mockDirections = [{ pano: 'pano-winner', label: 'North', heading: 0 }]

    beforeEach(() => {
      mockFastify.googleMapService.getDirections.mockResolvedValue(mockDirections)
      mockFastify.redis.mget.mockResolvedValue(['1'])
      mockFastify.googleMapService.extractCurrentCoordinates.mockResolvedValue({
        lat: '10.0',
        lng: '20.0',
      })
      mockFastify.googleMapService.moveDirection.mockResolvedValue({
        pano: 'new-pano',
        heading: '0',
      })
    })

    it('should check proximity to checkpoints after moving', async () => {
      voteService.startCycle()
      await vi.advanceTimersByTimeAsync(7000)

      expect(mockFastify.checkpointProximityService.checkProximityToCheckpoints).toHaveBeenCalled()
    })

    it('should emit checkpoint_reached for each reached checkpoint', async () => {
      mockFastify.checkpointProximityService.checkProximityToCheckpoints.mockResolvedValue([
        { checkpointId: 'cp-1', order: 1, name: 'First Checkpoint', distance: 50 },
        { checkpointId: 'cp-2', order: 2, name: 'Second Checkpoint', distance: 30 },
      ])

      voteService.startCycle()
      await vi.advanceTimersByTimeAsync(7000)

      expect(mockFastify.io.emit).toHaveBeenCalledWith(
        'checkpoint_reached',
        expect.objectContaining({
          checkpointId: 'cp-1',
          order: 1,
          name: 'First Checkpoint',
        })
      )
      expect(mockFastify.io.emit).toHaveBeenCalledWith(
        'checkpoint_reached',
        expect.objectContaining({
          checkpointId: 'cp-2',
          order: 2,
          name: 'Second Checkpoint',
        })
      )
    })

    it('should handle checkpoint proximity service being undefined', async () => {
      mockFastify.checkpointProximityService = undefined as unknown as typeof mockFastify.checkpointProximityService

      voteService.startCycle()
      await vi.advanceTimersByTimeAsync(7000)

      // Should not throw
      expect(mockFastify.googleMapService.moveDirection).toHaveBeenCalled()
    })

    it('should log error if proximity check fails', async () => {
      const error = new Error('Proximity check failed')
      mockFastify.checkpointProximityService.checkProximityToCheckpoints.mockRejectedValue(error)

      voteService.startCycle()
      await vi.advanceTimersByTimeAsync(7000)

      expect(mockFastify.log.error).toHaveBeenCalledWith(
        { err: error },
        'Failed to check checkpoint proximity'
      )
    })
  })
})
