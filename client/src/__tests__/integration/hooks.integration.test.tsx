/**
 * Client Hook Integration Tests
 *
 * Tests multiple hooks working together, verifying coordinated state
 * updates and proper synchronization between related hooks.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { createMockSocket, type MockSocket } from '../../test/mocks'
import React from 'react'
import type { ReactNode } from 'react'

// Test fixtures
const testDirections = [
  { pano: 'pano-north', label: 'North', heading: 0 },
  { pano: 'pano-south', label: 'South', heading: 180 },
  { pano: 'pano-east', label: 'East', heading: 90 },
]

const testTimerInfo = {
  startTime: Date.now(),
  durationMs: 7000,
  remainingMs: 7000,
  elapsedMs: 0,
}

const testVoteHistoryFeature = {
  type: 'Feature' as const,
  geometry: {
    type: 'LineString' as const,
    coordinates: [
      [-122.4194, 37.7749],
      [-122.4184, 37.7759],
    ],
  },
  properties: {
    cycleStartTime: '2024-01-01T10:00:00Z',
    cycleEndTime: '2024-01-01T10:00:07Z',
    fromPanoId: 'from-pano',
    toPanoId: 'to-pano',
    winningLabel: 'North',
    winningHeading: 0,
    totalVotes: 5,
    totalVoters: 3,
  },
}

// Create mock socket and context state
let mockSocket: MockSocket

// Mock the SocketContext module - this is needed for all hooks
vi.mock('../../contexts/SocketContext', () => ({
  useSocketContext: () => ({
    socket: mockSocket,
    status: 'connected',
    reconnect: vi.fn(),
  }),
}))

// Import hooks after mocking
import { useVoting } from '../../hooks/useVoting'
import { useVoteResults } from '../../hooks/useVoteResults'
import { useVoteHistory } from '../../hooks/useVoteHistory'
import { useCurrentPosition } from '../../hooks/useCurrentPosition'

describe('Hook Integration Tests', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    mockSocket = createMockSocket()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.clearAllMocks()
  })

  describe('useVoting + useVoteResults coordination', () => {
    it('should reset vote counts when new vote cycle starts', () => {
      const { result: votingResult } = renderHook(() => useVoting())
      const { result: voteResultsResult } = renderHook(() => useVoteResults())

      // Simulate receiving vote counts
      act(() => {
        mockSocket.__emit('vote_counts', {
          counts: { 'pano-north': 3, 'pano-south': 2 },
          totalVotes: 5,
          totalVoters: 5,
          timestamp: '2024-01-01T10:00:05Z',
        })
      })

      expect(voteResultsResult.current.totalVotes).toBe(5)

      // Start new vote cycle
      act(() => {
        mockSocket.__emit('vote_cycle', {
          directions: testDirections,
          isDeadEnd: false,
          timestamp: '2024-01-01T10:00:07Z',
          timer: testTimerInfo,
        })
      })

      // Vote results should be reset
      expect(voteResultsResult.current.totalVotes).toBe(0)
      expect(voteResultsResult.current.results).toEqual({})

      // Voting should have new directions
      expect(votingResult.current.directions).toEqual(testDirections)
      expect(votingResult.current.canVote).toBe(true)
    })

    it('should update vote counts after casting a vote', async () => {
      const { result: votingResult } = renderHook(() => useVoting())
      const { result: voteResultsResult } = renderHook(() => useVoteResults())

      // Set up directions
      act(() => {
        mockSocket.__emit('vote_cycle', {
          directions: testDirections,
          isDeadEnd: false,
          timestamp: '2024-01-01T10:00:00Z',
          timer: testTimerInfo,
        })
      })

      // Cast vote
      act(() => {
        votingResult.current.vote('pano-north')
      })

      expect(votingResult.current.votedPano).toBe('pano-north')

      // Simulate server broadcasting updated counts
      act(() => {
        mockSocket.__emit('vote_counts', {
          counts: { 'pano-north': 1 },
          totalVotes: 1,
          totalVoters: 1,
          timestamp: '2024-01-01T10:00:01Z',
        })
      })

      expect(voteResultsResult.current.results['pano-north']).toBe(1)
      expect(voteResultsResult.current.totalVotes).toBe(1)
    })

    it('should track votes from multiple "clients" correctly', () => {
      const { result: voteResultsResult } = renderHook(() => useVoteResults())

      // Simulate multiple votes coming in
      act(() => {
        mockSocket.__emit('vote_counts', {
          counts: { 'pano-north': 1 },
          totalVotes: 1,
          totalVoters: 1,
          timestamp: '2024-01-01T10:00:01Z',
        })
      })

      act(() => {
        mockSocket.__emit('vote_counts', {
          counts: { 'pano-north': 2, 'pano-south': 1 },
          totalVotes: 3,
          totalVoters: 3,
          timestamp: '2024-01-01T10:00:02Z',
        })
      })

      act(() => {
        mockSocket.__emit('vote_counts', {
          counts: { 'pano-north': 3, 'pano-south': 2, 'pano-east': 1 },
          totalVotes: 6,
          totalVoters: 6,
          timestamp: '2024-01-01T10:00:03Z',
        })
      })

      expect(voteResultsResult.current.results).toEqual({
        'pano-north': 3,
        'pano-south': 2,
        'pano-east': 1,
      })
      expect(voteResultsResult.current.totalVotes).toBe(6)
      expect(voteResultsResult.current.totalVoters).toBe(6)
    })
  })

  describe('useVoteHistory + useCurrentPosition sync', () => {
    it('should update history and position together after vote cycle completes', () => {
      const { result: historyResult } = renderHook(() => useVoteHistory())
      const { result: positionResult } = renderHook(() => useCurrentPosition())

      // Simulate initial state
      expect(historyResult.current.history.features).toHaveLength(0)
      expect(positionResult.current.currentPosition).toBeNull()

      // Simulate receiving initial history
      act(() => {
        mockSocket.__emit('initial_history', {
          type: 'FeatureCollection',
          features: [testVoteHistoryFeature],
        })
      })

      expect(historyResult.current.history.features).toHaveLength(1)
      expect(historyResult.current.isLoading).toBe(false)

      // Simulate position update (happens when vote cycle completes)
      act(() => {
        mockSocket.__emit('current_position_update', {
          panoId: 'to-pano',
          coordinates: [-122.4184, 37.7759] as [number, number],
          heading: 45,
          timestamp: '2024-01-01T10:00:07Z',
        })
      })

      expect(positionResult.current.currentPosition).not.toBeNull()
      expect(positionResult.current.currentPosition?.panoId).toBe('to-pano')
      expect(positionResult.current.currentPosition?.coordinates).toEqual([-122.4184, 37.7759])
    })

    it('should add new history segment when vote_history_update received', () => {
      const { result: historyResult } = renderHook(() => useVoteHistory())

      // Set initial history
      act(() => {
        mockSocket.__emit('initial_history', {
          type: 'FeatureCollection',
          features: [testVoteHistoryFeature],
        })
      })

      expect(historyResult.current.history.features).toHaveLength(1)

      // Receive new history update
      const newFeature = {
        ...testVoteHistoryFeature,
        properties: {
          ...testVoteHistoryFeature.properties,
          cycleStartTime: '2024-01-01T10:00:07Z',
          cycleEndTime: '2024-01-01T10:00:14Z',
          fromPanoId: 'to-pano',
          toPanoId: 'next-pano',
        },
      }

      act(() => {
        mockSocket.__emit('vote_history_update', newFeature)
      })

      expect(historyResult.current.history.features).toHaveLength(2)
    })

    it('should track previous position for animation', async () => {
      const { result } = renderHook(() => useCurrentPosition())

      // First position update
      act(() => {
        mockSocket.__emit('current_position_update', {
          panoId: 'position-1',
          coordinates: [-122.4194, 37.7749] as [number, number],
          heading: 0,
          timestamp: '2024-01-01T10:00:00Z',
        })
      })

      expect(result.current.currentPosition?.panoId).toBe('position-1')
      expect(result.current.previousPosition).toBeNull()

      // Second position update
      act(() => {
        mockSocket.__emit('current_position_update', {
          panoId: 'position-2',
          coordinates: [-122.4184, 37.7759] as [number, number],
          heading: 45,
          timestamp: '2024-01-01T10:00:07Z',
        })
      })

      expect(result.current.currentPosition?.panoId).toBe('position-2')
      expect(result.current.previousPosition?.panoId).toBe('position-1')

      // Previous position should clear after animation timeout (1.5s)
      act(() => {
        vi.advanceTimersByTime(1500)
      })

      expect(result.current.previousPosition).toBeNull()
    })
  })

  describe('Full voting flow integration', () => {
    it('should handle complete vote cycle flow', () => {
      const { result: votingResult } = renderHook(() => useVoting())
      const { result: voteResultsResult } = renderHook(() => useVoteResults())
      const { result: historyResult } = renderHook(() => useVoteHistory())
      const { result: positionResult } = renderHook(() => useCurrentPosition())

      // 1. Receive initial history
      act(() => {
        mockSocket.__emit('initial_history', {
          type: 'FeatureCollection',
          features: [],
        })
      })

      // 2. Receive vote cycle with directions
      act(() => {
        mockSocket.__emit('vote_cycle', {
          directions: testDirections,
          isDeadEnd: false,
          timestamp: '2024-01-01T10:00:00Z',
          timer: testTimerInfo,
        })
      })

      expect(votingResult.current.directions).toHaveLength(3)
      expect(votingResult.current.canVote).toBe(true)

      // 3. Cast a vote
      act(() => {
        votingResult.current.vote('pano-north')
      })

      expect(votingResult.current.votedPano).toBe('pano-north')
      expect(votingResult.current.canVote).toBe(false)

      // 4. Receive vote counts update
      act(() => {
        mockSocket.__emit('vote_counts', {
          counts: { 'pano-north': 5, 'pano-south': 2, 'pano-east': 1 },
          totalVotes: 8,
          totalVoters: 8,
          timestamp: '2024-01-01T10:00:05Z',
        })
      })

      expect(voteResultsResult.current.results['pano-north']).toBe(5)

      // 5. Vote cycle completes, receive new position and history
      act(() => {
        mockSocket.__emit('current_position_update', {
          panoId: 'pano-north',
          coordinates: [-122.4184, 37.7759] as [number, number],
          heading: 0,
          timestamp: '2024-01-01T10:00:07Z',
        })
      })

      act(() => {
        mockSocket.__emit('vote_history_update', testVoteHistoryFeature)
      })

      expect(positionResult.current.currentPosition?.panoId).toBe('pano-north')
      expect(historyResult.current.history.features).toHaveLength(1)

      // 6. New vote cycle starts
      act(() => {
        mockSocket.__emit('vote_cycle', {
          directions: [
            { pano: 'pano-2-north', label: 'North', heading: 0 },
            { pano: 'pano-2-south', label: 'South', heading: 180 },
          ],
          isDeadEnd: false,
          timestamp: '2024-01-01T10:00:07Z',
          timer: { ...testTimerInfo, startTime: Date.now() + 7000 },
        })
      })

      // Voting should be reset
      expect(votingResult.current.votedPano).toBeNull()
      expect(votingResult.current.canVote).toBe(true)
      expect(votingResult.current.directions).toHaveLength(2)

      // Vote counts should be reset
      expect(voteResultsResult.current.totalVotes).toBe(0)
    })

    it('should handle dead end scenario', () => {
      const { result: votingResult } = renderHook(() => useVoting())

      // Receive vote cycle with dead end
      act(() => {
        mockSocket.__emit('vote_cycle', {
          directions: [],
          isDeadEnd: true,
          timestamp: '2024-01-01T10:00:00Z',
          timer: testTimerInfo,
        })
      })

      expect(votingResult.current.isDeadEnd).toBe(true)
      expect(votingResult.current.directions).toHaveLength(0)
    })

    it('should handle vote error and allow retry', () => {
      const { result: votingResult } = renderHook(() => useVoting())

      // Set up directions
      act(() => {
        mockSocket.__emit('vote_cycle', {
          directions: testDirections,
          isDeadEnd: false,
          timestamp: '2024-01-01T10:00:00Z',
          timer: testTimerInfo,
        })
      })

      // Cast vote
      act(() => {
        votingResult.current.vote('pano-north')
      })

      expect(votingResult.current.votedPano).toBe('pano-north')
      expect(votingResult.current.canVote).toBe(false)

      // Receive error
      act(() => {
        mockSocket.__emit('vote_error', {
          message: 'Invalid pano ID',
        })
      })

      // Should allow retry
      expect(votingResult.current.votedPano).toBeNull()
      expect(votingResult.current.canVote).toBe(true)
      expect(votingResult.current.feedback?.type).toBe('error')

      // Clear feedback after timeout
      act(() => {
        vi.advanceTimersByTime(3000)
      })

      expect(votingResult.current.feedback).toBeNull()
    })
  })

  describe('Loading states', () => {
    it('should show loading state until initial data received', () => {
      const { result: historyResult } = renderHook(() => useVoteHistory())
      const { result: positionResult } = renderHook(() => useCurrentPosition())

      // Initially loading
      expect(historyResult.current.isLoading).toBe(true)
      expect(positionResult.current.isLoading).toBe(true)

      // Receive data
      act(() => {
        mockSocket.__emit('initial_history', {
          type: 'FeatureCollection',
          features: [],
        })
      })

      act(() => {
        mockSocket.__emit('current_position_update', {
          panoId: 'test-pano',
          coordinates: [-122.4194, 37.7749] as [number, number],
          heading: 0,
          timestamp: '2024-01-01T10:00:00Z',
        })
      })

      // No longer loading
      expect(historyResult.current.isLoading).toBe(false)
      expect(positionResult.current.isLoading).toBe(false)
    })

    it('should stop loading after timeout even if no data received', () => {
      const { result: historyResult } = renderHook(() => useVoteHistory())

      expect(historyResult.current.isLoading).toBe(true)

      // Advance past the timeout (3 seconds)
      act(() => {
        vi.advanceTimersByTime(3000)
      })

      expect(historyResult.current.isLoading).toBe(false)
    })
  })
})
