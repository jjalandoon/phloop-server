import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useVoteHistory } from '../useVoteHistory'
import { createMockSocket } from '../../test/mocks'
import type {
  VoteHistoryFeature,
  VoteHistoryFeatureCollection,
} from '../../types/geojson'

// Create a fresh mock socket for each test
let mockSocket = createMockSocket()

vi.mock('../../contexts/SocketContext', () => ({
  useSocketContext: () => ({
    socket: mockSocket,
    status: 'connected',
    reconnect: vi.fn(),
  }),
}))

describe('useVoteHistory', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    mockSocket = createMockSocket()
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('initial state', () => {
    it('should have empty features initially', () => {
      const { result } = renderHook(() => useVoteHistory())

      expect(result.current.history).toEqual({
        type: 'FeatureCollection',
        features: [],
      })
    })

    it('should be loading initially', () => {
      const { result } = renderHook(() => useVoteHistory())
      expect(result.current.isLoading).toBe(true)
    })
  })

  describe('initial_history event handling', () => {
    it('should update history when initial_history event is received', () => {
      const { result } = renderHook(() => useVoteHistory())

      const mockHistory: VoteHistoryFeatureCollection = {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            geometry: {
              type: 'LineString',
              coordinates: [
                [120.0, 14.0],
                [120.1, 14.1],
              ],
            },
            properties: {
              cycleStartTime: '2024-01-01T00:00:00Z',
              cycleEndTime: '2024-01-01T00:00:07Z',
              fromPanoId: 'pano-1',
              toPanoId: 'pano-2',
              winningLabel: 'North',
              winningHeading: 0,
              totalVotes: 5,
              totalVoters: 10,
            },
          },
        ],
      }

      act(() => {
        mockSocket.__emit('initial_history', mockHistory)
      })

      expect(result.current.history).toEqual(mockHistory)
    })

    it('should set isLoading to false after receiving initial history', () => {
      const { result } = renderHook(() => useVoteHistory())

      expect(result.current.isLoading).toBe(true)

      const mockHistory: VoteHistoryFeatureCollection = {
        type: 'FeatureCollection',
        features: [],
      }

      act(() => {
        mockSocket.__emit('initial_history', mockHistory)
      })

      expect(result.current.isLoading).toBe(false)
    })

    it('should handle history with multiple features', () => {
      const { result } = renderHook(() => useVoteHistory())

      const mockHistory: VoteHistoryFeatureCollection = {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            geometry: {
              type: 'LineString',
              coordinates: [
                [120.0, 14.0],
                [120.1, 14.1],
              ],
            },
            properties: {
              cycleStartTime: '2024-01-01T00:00:00Z',
              cycleEndTime: '2024-01-01T00:00:07Z',
              fromPanoId: 'pano-1',
              toPanoId: 'pano-2',
              winningLabel: 'North',
              winningHeading: 0,
              totalVotes: 5,
              totalVoters: 10,
            },
          },
          {
            type: 'Feature',
            geometry: {
              type: 'LineString',
              coordinates: [
                [120.1, 14.1],
                [120.2, 14.2],
              ],
            },
            properties: {
              cycleStartTime: '2024-01-01T00:00:07Z',
              cycleEndTime: '2024-01-01T00:00:14Z',
              fromPanoId: 'pano-2',
              toPanoId: 'pano-3',
              winningLabel: 'East',
              winningHeading: 90,
              totalVotes: 3,
              totalVoters: 8,
            },
          },
        ],
      }

      act(() => {
        mockSocket.__emit('initial_history', mockHistory)
      })

      expect(result.current.history.features).toHaveLength(2)
      expect(result.current.history.features[0].properties.winningLabel).toBe('North')
      expect(result.current.history.features[1].properties.winningLabel).toBe('East')
    })
  })

  describe('vote_history_update event handling', () => {
    it('should append new feature when vote_history_update event is received', () => {
      const { result } = renderHook(() => useVoteHistory())

      // Start with initial history
      const initialHistory: VoteHistoryFeatureCollection = {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            geometry: {
              type: 'LineString',
              coordinates: [
                [120.0, 14.0],
                [120.1, 14.1],
              ],
            },
            properties: {
              cycleStartTime: '2024-01-01T00:00:00Z',
              cycleEndTime: '2024-01-01T00:00:07Z',
              fromPanoId: 'pano-1',
              toPanoId: 'pano-2',
              winningLabel: 'North',
              winningHeading: 0,
              totalVotes: 5,
              totalVoters: 10,
            },
          },
        ],
      }

      act(() => {
        mockSocket.__emit('initial_history', initialHistory)
      })

      expect(result.current.history.features).toHaveLength(1)

      // Add new feature via update
      const newFeature: VoteHistoryFeature = {
        type: 'Feature',
        geometry: {
          type: 'LineString',
          coordinates: [
            [120.1, 14.1],
            [120.2, 14.2],
          ],
        },
        properties: {
          cycleStartTime: '2024-01-01T00:00:07Z',
          cycleEndTime: '2024-01-01T00:00:14Z',
          fromPanoId: 'pano-2',
          toPanoId: 'pano-3',
          winningLabel: 'East',
          winningHeading: 90,
          totalVotes: 3,
          totalVoters: 8,
        },
      }

      act(() => {
        mockSocket.__emit('vote_history_update', newFeature)
      })

      expect(result.current.history.features).toHaveLength(2)
      expect(result.current.history.features[1].properties.winningLabel).toBe('East')
    })

    it('should append to empty history', () => {
      const { result } = renderHook(() => useVoteHistory())

      const newFeature: VoteHistoryFeature = {
        type: 'Feature',
        geometry: {
          type: 'LineString',
          coordinates: [
            [120.0, 14.0],
            [120.1, 14.1],
          ],
        },
        properties: {
          cycleStartTime: '2024-01-01T00:00:00Z',
          cycleEndTime: '2024-01-01T00:00:07Z',
          fromPanoId: 'pano-1',
          toPanoId: 'pano-2',
          winningLabel: 'North',
          winningHeading: 0,
          totalVotes: 5,
          totalVoters: 10,
        },
      }

      act(() => {
        mockSocket.__emit('vote_history_update', newFeature)
      })

      expect(result.current.history.features).toHaveLength(1)
      expect(result.current.history.features[0]).toEqual(newFeature)
    })

    it('should handle multiple rapid updates', () => {
      const { result } = renderHook(() => useVoteHistory())

      const features: VoteHistoryFeature[] = [
        {
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: [[120.0, 14.0], [120.1, 14.1]] },
          properties: {
            cycleStartTime: '2024-01-01T00:00:00Z', cycleEndTime: '2024-01-01T00:00:07Z',
            fromPanoId: 'pano-1', toPanoId: 'pano-2',
            winningLabel: 'North', winningHeading: 0, totalVotes: 5, totalVoters: 10,
          },
        },
        {
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: [[120.1, 14.1], [120.2, 14.2]] },
          properties: {
            cycleStartTime: '2024-01-01T00:00:07Z', cycleEndTime: '2024-01-01T00:00:14Z',
            fromPanoId: 'pano-2', toPanoId: 'pano-3',
            winningLabel: 'East', winningHeading: 90, totalVotes: 3, totalVoters: 8,
          },
        },
        {
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: [[120.2, 14.2], [120.3, 14.3]] },
          properties: {
            cycleStartTime: '2024-01-01T00:00:14Z', cycleEndTime: '2024-01-01T00:00:21Z',
            fromPanoId: 'pano-3', toPanoId: 'pano-4',
            winningLabel: 'South', winningHeading: 180, totalVotes: 7, totalVoters: 12,
          },
        },
      ]

      features.forEach((feature) => {
        act(() => {
          mockSocket.__emit('vote_history_update', feature)
        })
      })

      expect(result.current.history.features).toHaveLength(3)
    })
  })

  describe('loading timeout', () => {
    it('should set isLoading to false after 3 seconds if no initial_history received', () => {
      const { result } = renderHook(() => useVoteHistory())

      expect(result.current.isLoading).toBe(true)

      act(() => {
        vi.advanceTimersByTime(3000)
      })

      expect(result.current.isLoading).toBe(false)
    })

    it('should not change isLoading if initial_history was received before timeout', () => {
      const { result } = renderHook(() => useVoteHistory())

      const mockHistory: VoteHistoryFeatureCollection = {
        type: 'FeatureCollection',
        features: [],
      }

      // Receive history after 1 second
      act(() => {
        vi.advanceTimersByTime(1000)
      })

      act(() => {
        mockSocket.__emit('initial_history', mockHistory)
      })

      expect(result.current.isLoading).toBe(false)

      // Advance past the timeout
      act(() => {
        vi.advanceTimersByTime(3000)
      })

      // Should still not be loading
      expect(result.current.isLoading).toBe(false)
    })
  })

  describe('event listener management', () => {
    it('should attach event listeners on mount', () => {
      renderHook(() => useVoteHistory())

      expect(mockSocket.on).toHaveBeenCalledWith('initial_history', expect.any(Function))
      expect(mockSocket.on).toHaveBeenCalledWith('vote_history_update', expect.any(Function))
    })

    it('should remove event listeners on unmount', () => {
      const { unmount } = renderHook(() => useVoteHistory())

      unmount()

      expect(mockSocket.off).toHaveBeenCalledWith('initial_history', expect.any(Function))
      expect(mockSocket.off).toHaveBeenCalledWith('vote_history_update', expect.any(Function))
    })

    it('should clear timeout on unmount', () => {
      const clearTimeoutSpy = vi.spyOn(globalThis, 'clearTimeout')

      const { unmount } = renderHook(() => useVoteHistory())

      unmount()

      expect(clearTimeoutSpy).toHaveBeenCalled()
      clearTimeoutSpy.mockRestore()
    })
  })

  describe('FeatureCollection structure', () => {
    it('should always maintain type as FeatureCollection', () => {
      const { result } = renderHook(() => useVoteHistory())

      expect(result.current.history.type).toBe('FeatureCollection')

      const newFeature: VoteHistoryFeature = {
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: [[120.0, 14.0], [120.1, 14.1]] },
        properties: {
          cycleStartTime: '2024-01-01T00:00:00Z', cycleEndTime: '2024-01-01T00:00:07Z',
          fromPanoId: 'pano-1', toPanoId: 'pano-2',
          winningLabel: 'North', winningHeading: 0, totalVotes: 5, totalVoters: 10,
        },
      }

      act(() => {
        mockSocket.__emit('vote_history_update', newFeature)
      })

      expect(result.current.history.type).toBe('FeatureCollection')
    })
  })

  describe('edge cases', () => {
    it('should handle empty initial history', () => {
      const { result } = renderHook(() => useVoteHistory())

      const emptyHistory: VoteHistoryFeatureCollection = {
        type: 'FeatureCollection',
        features: [],
      }

      act(() => {
        mockSocket.__emit('initial_history', emptyHistory)
      })

      expect(result.current.history.features).toHaveLength(0)
      expect(result.current.isLoading).toBe(false)
    })

    it('should preserve feature order', () => {
      const { result } = renderHook(() => useVoteHistory())

      const createFeature = (id: number): VoteHistoryFeature => ({
        type: 'Feature',
        geometry: {
          type: 'LineString',
          coordinates: [[120.0 + id * 0.1, 14.0], [120.1 + id * 0.1, 14.1]],
        },
        properties: {
          cycleStartTime: `2024-01-01T00:00:0${id - 1}Z`,
          cycleEndTime: `2024-01-01T00:00:0${id + 6}Z`,
          fromPanoId: `pano-${id}`,
          toPanoId: `pano-${id + 1}`,
          winningLabel: 'North',
          winningHeading: 0,
          totalVotes: id,
          totalVoters: 10,
        },
      })

      act(() => {
        mockSocket.__emit('vote_history_update', createFeature(1))
        mockSocket.__emit('vote_history_update', createFeature(2))
        mockSocket.__emit('vote_history_update', createFeature(3))
      })

      expect(result.current.history.features[0].properties.fromPanoId).toBe('pano-1')
      expect(result.current.history.features[1].properties.fromPanoId).toBe('pano-2')
      expect(result.current.history.features[2].properties.fromPanoId).toBe('pano-3')
    })
  })
})
