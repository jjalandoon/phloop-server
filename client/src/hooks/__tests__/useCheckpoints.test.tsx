import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useCheckpoints } from '../useCheckpoints'
import { createMockSocket } from '../../test/mocks'

// Create a fresh mock socket for each test
let mockSocket = createMockSocket()

vi.mock('../../contexts/SocketContext', () => ({
  useSocketContext: () => ({
    socket: mockSocket,
    status: 'connected',
    reconnect: vi.fn(),
  }),
}))

describe('useCheckpoints', () => {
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
      const { result } = renderHook(() => useCheckpoints())

      expect(result.current.checkpoints).toEqual({
        type: 'FeatureCollection',
        features: [],
      })
    })

    it('should have empty completedIds initially', () => {
      const { result } = renderHook(() => useCheckpoints())
      expect(result.current.completedIds.size).toBe(0)
    })

    it('should have null nextCheckpoint initially', () => {
      const { result } = renderHook(() => useCheckpoints())
      expect(result.current.nextCheckpoint).toBeNull()
    })

    it('should be loading initially', () => {
      const { result } = renderHook(() => useCheckpoints())
      expect(result.current.isLoading).toBe(true)
    })
  })

  describe('checkpoints_list event handling', () => {
    it('should update checkpoints when checkpoints_list event is received', () => {
      const { result } = renderHook(() => useCheckpoints())

      const mockCheckpointsData = {
        checkpoints: {
          type: 'FeatureCollection' as const,
          features: [
            {
              type: 'Feature' as const,
              geometry: { type: 'Point' as const, coordinates: [120.0, 14.0] as [number, number] },
              properties: { name: 'Start', order: 1 },
            },
            {
              type: 'Feature' as const,
              geometry: { type: 'Point' as const, coordinates: [120.1, 14.1] as [number, number] },
              properties: { name: 'Middle', order: 2 },
            },
          ],
        },
        completedIds: [],
        nextCheckpoint: { name: 'Start', order: 1, coordinates: [120.0, 14.0] as [number, number] },
      }

      act(() => {
        mockSocket.__emit('checkpoints_list', mockCheckpointsData)
      })

      expect(result.current.checkpoints.features).toHaveLength(2)
      expect(result.current.checkpoints.features[0].properties.name).toBe('Start')
    })

    it('should set isLoading to false after receiving checkpoints', () => {
      const { result } = renderHook(() => useCheckpoints())

      expect(result.current.isLoading).toBe(true)

      const mockCheckpointsData = {
        checkpoints: { type: 'FeatureCollection' as const, features: [] },
        completedIds: [],
        nextCheckpoint: null,
      }

      act(() => {
        mockSocket.__emit('checkpoints_list', mockCheckpointsData)
      })

      expect(result.current.isLoading).toBe(false)
    })

    it('should update completedIds from checkpoints_list', () => {
      const { result } = renderHook(() => useCheckpoints())

      const mockCheckpointsData = {
        checkpoints: {
          type: 'FeatureCollection' as const,
          features: [
            {
              type: 'Feature' as const,
              geometry: { type: 'Point' as const, coordinates: [120.0, 14.0] as [number, number] },
              properties: { name: 'Start', order: 1 },
            },
            {
              type: 'Feature' as const,
              geometry: { type: 'Point' as const, coordinates: [120.1, 14.1] as [number, number] },
              properties: { name: 'Middle', order: 2 },
            },
          ],
        },
        completedIds: [1],
        nextCheckpoint: { name: 'Middle', order: 2, coordinates: [120.1, 14.1] as [number, number] },
      }

      act(() => {
        mockSocket.__emit('checkpoints_list', mockCheckpointsData)
      })

      expect(result.current.completedIds.has(1)).toBe(true)
      expect(result.current.completedIds.has(2)).toBe(false)
    })

    it('should update nextCheckpoint from checkpoints_list', () => {
      const { result } = renderHook(() => useCheckpoints())

      const mockCheckpointsData = {
        checkpoints: {
          type: 'FeatureCollection' as const,
          features: [
            {
              type: 'Feature' as const,
              geometry: { type: 'Point' as const, coordinates: [120.0, 14.0] as [number, number] },
              properties: { name: 'Start', order: 1 },
            },
          ],
        },
        completedIds: [],
        nextCheckpoint: { name: 'Start', order: 1, coordinates: [120.0, 14.0] as [number, number] },
      }

      act(() => {
        mockSocket.__emit('checkpoints_list', mockCheckpointsData)
      })

      expect(result.current.nextCheckpoint).toEqual({
        name: 'Start',
        order: 1,
        coordinates: [120.0, 14.0],
      })
    })
  })

  describe('checkpoint_reached event handling', () => {
    it('should add completed checkpoint to completedIds', () => {
      const { result } = renderHook(() => useCheckpoints())

      // Setup initial checkpoints
      const mockCheckpointsData = {
        checkpoints: {
          type: 'FeatureCollection' as const,
          features: [
            {
              type: 'Feature' as const,
              geometry: { type: 'Point' as const, coordinates: [120.0, 14.0] as [number, number] },
              properties: { name: 'Start', order: 1 },
            },
            {
              type: 'Feature' as const,
              geometry: { type: 'Point' as const, coordinates: [120.1, 14.1] as [number, number] },
              properties: { name: 'Middle', order: 2 },
            },
          ],
        },
        completedIds: [],
        nextCheckpoint: { name: 'Start', order: 1, coordinates: [120.0, 14.0] as [number, number] },
      }

      act(() => {
        mockSocket.__emit('checkpoints_list', mockCheckpointsData)
      })

      expect(result.current.completedIds.has(1)).toBe(false)

      // Reach checkpoint 1
      act(() => {
        mockSocket.__emit('checkpoint_reached', {
          checkpointId: 'cp-1',
          order: 1,
          name: 'Start',
          timestamp: '2024-01-01T00:00:00Z',
          distance: 45.5,
        })
      })

      expect(result.current.completedIds.has(1)).toBe(true)
    })

    it('should update nextCheckpoint when checkpoint is reached', () => {
      const { result } = renderHook(() => useCheckpoints())

      // Setup initial checkpoints
      const mockCheckpointsData = {
        checkpoints: {
          type: 'FeatureCollection' as const,
          features: [
            {
              type: 'Feature' as const,
              geometry: { type: 'Point' as const, coordinates: [120.0, 14.0] as [number, number] },
              properties: { name: 'Start', order: 1 },
            },
            {
              type: 'Feature' as const,
              geometry: { type: 'Point' as const, coordinates: [120.1, 14.1] as [number, number] },
              properties: { name: 'Middle', order: 2 },
            },
            {
              type: 'Feature' as const,
              geometry: { type: 'Point' as const, coordinates: [120.2, 14.2] as [number, number] },
              properties: { name: 'End', order: 3 },
            },
          ],
        },
        completedIds: [],
        nextCheckpoint: { name: 'Start', order: 1, coordinates: [120.0, 14.0] as [number, number] },
      }

      act(() => {
        mockSocket.__emit('checkpoints_list', mockCheckpointsData)
      })

      expect(result.current.nextCheckpoint?.order).toBe(1)

      // Reach checkpoint 1
      act(() => {
        mockSocket.__emit('checkpoint_reached', {
          checkpointId: 'cp-1',
          order: 1,
          name: 'Start',
          timestamp: '2024-01-01T00:00:00Z',
          distance: 45.5,
        })
      })

      // Next checkpoint should be checkpoint 2
      expect(result.current.nextCheckpoint?.order).toBe(2)
      expect(result.current.nextCheckpoint?.name).toBe('Middle')
    })

    it('should set nextCheckpoint to null when all checkpoints are completed', () => {
      const { result } = renderHook(() => useCheckpoints())

      // Setup single checkpoint
      const mockCheckpointsData = {
        checkpoints: {
          type: 'FeatureCollection' as const,
          features: [
            {
              type: 'Feature' as const,
              geometry: { type: 'Point' as const, coordinates: [120.0, 14.0] as [number, number] },
              properties: { name: 'Only', order: 1 },
            },
          ],
        },
        completedIds: [],
        nextCheckpoint: { name: 'Only', order: 1, coordinates: [120.0, 14.0] as [number, number] },
      }

      act(() => {
        mockSocket.__emit('checkpoints_list', mockCheckpointsData)
      })

      // Complete the only checkpoint
      act(() => {
        mockSocket.__emit('checkpoint_reached', {
          checkpointId: 'cp-1',
          order: 1,
          name: 'Only',
          timestamp: '2024-01-01T00:00:00Z',
          distance: 30.0,
        })
      })

      expect(result.current.nextCheckpoint).toBeNull()
    })

    it('should handle reaching checkpoints out of order', () => {
      const { result } = renderHook(() => useCheckpoints())

      const mockCheckpointsData = {
        checkpoints: {
          type: 'FeatureCollection' as const,
          features: [
            {
              type: 'Feature' as const,
              geometry: { type: 'Point' as const, coordinates: [120.0, 14.0] as [number, number] },
              properties: { name: 'First', order: 1 },
            },
            {
              type: 'Feature' as const,
              geometry: { type: 'Point' as const, coordinates: [120.1, 14.1] as [number, number] },
              properties: { name: 'Second', order: 2 },
            },
            {
              type: 'Feature' as const,
              geometry: { type: 'Point' as const, coordinates: [120.2, 14.2] as [number, number] },
              properties: { name: 'Third', order: 3 },
            },
          ],
        },
        completedIds: [],
        nextCheckpoint: { name: 'First', order: 1, coordinates: [120.0, 14.0] as [number, number] },
      }

      act(() => {
        mockSocket.__emit('checkpoints_list', mockCheckpointsData)
      })

      // Skip checkpoint 1 and reach checkpoint 2 first
      act(() => {
        mockSocket.__emit('checkpoint_reached', {
          checkpointId: 'cp-2',
          order: 2,
          name: 'Second',
          timestamp: '2024-01-01T00:00:00Z',
          distance: 50.0,
        })
      })

      expect(result.current.completedIds.has(2)).toBe(true)
      expect(result.current.completedIds.has(1)).toBe(false)
    })
  })

  describe('loading timeout', () => {
    it('should set isLoading to false after 3 seconds if no checkpoints received', () => {
      const { result } = renderHook(() => useCheckpoints())

      expect(result.current.isLoading).toBe(true)

      act(() => {
        vi.advanceTimersByTime(3000)
      })

      expect(result.current.isLoading).toBe(false)
    })

    it('should not change isLoading if checkpoints were received before timeout', () => {
      const { result } = renderHook(() => useCheckpoints())

      const mockCheckpointsData = {
        checkpoints: { type: 'FeatureCollection' as const, features: [] },
        completedIds: [],
        nextCheckpoint: null,
      }

      // Receive checkpoints after 1 second
      act(() => {
        vi.advanceTimersByTime(1000)
      })

      act(() => {
        mockSocket.__emit('checkpoints_list', mockCheckpointsData)
      })

      expect(result.current.isLoading).toBe(false)

      // Advance past the timeout
      act(() => {
        vi.advanceTimersByTime(3000)
      })

      expect(result.current.isLoading).toBe(false)
    })
  })

  describe('event listener management', () => {
    it('should attach event listeners on mount', () => {
      renderHook(() => useCheckpoints())

      expect(mockSocket.on).toHaveBeenCalledWith('checkpoints_list', expect.any(Function))
      expect(mockSocket.on).toHaveBeenCalledWith('checkpoint_reached', expect.any(Function))
    })

    it('should remove event listeners on unmount', () => {
      const { unmount } = renderHook(() => useCheckpoints())

      unmount()

      expect(mockSocket.off).toHaveBeenCalledWith('checkpoints_list', expect.any(Function))
      expect(mockSocket.off).toHaveBeenCalledWith('checkpoint_reached', expect.any(Function))
    })

    it('should clear timeout on unmount', () => {
      const clearTimeoutSpy = vi.spyOn(globalThis, 'clearTimeout')

      const { unmount } = renderHook(() => useCheckpoints())

      unmount()

      expect(clearTimeoutSpy).toHaveBeenCalled()
      clearTimeoutSpy.mockRestore()
    })
  })

  describe('checkpoint properties', () => {
    it('should handle checkpoints with optional properties', () => {
      const { result } = renderHook(() => useCheckpoints())

      const mockCheckpointsData = {
        checkpoints: {
          type: 'FeatureCollection' as const,
          features: [
            {
              type: 'Feature' as const,
              geometry: { type: 'Point' as const, coordinates: [120.0, 14.0] as [number, number] },
              properties: {
                name: 'Full Checkpoint',
                order: 1,
                description: 'A checkpoint with all properties',
                panoId: 'pano-123',
                region: 'Manila',
                metadata: { difficulty: 'easy' },
              },
            },
          ],
        },
        completedIds: [],
        nextCheckpoint: { name: 'Full Checkpoint', order: 1, coordinates: [120.0, 14.0] as [number, number] },
      }

      act(() => {
        mockSocket.__emit('checkpoints_list', mockCheckpointsData)
      })

      const checkpoint = result.current.checkpoints.features[0]
      expect(checkpoint.properties.description).toBe('A checkpoint with all properties')
      expect(checkpoint.properties.panoId).toBe('pano-123')
      expect(checkpoint.properties.region).toBe('Manila')
      expect(checkpoint.properties.metadata).toEqual({ difficulty: 'easy' })
    })
  })

  describe('edge cases', () => {
    it('should handle empty checkpoints list', () => {
      const { result } = renderHook(() => useCheckpoints())

      const mockCheckpointsData = {
        checkpoints: { type: 'FeatureCollection' as const, features: [] },
        completedIds: [],
        nextCheckpoint: null,
      }

      act(() => {
        mockSocket.__emit('checkpoints_list', mockCheckpointsData)
      })

      expect(result.current.checkpoints.features).toHaveLength(0)
      expect(result.current.nextCheckpoint).toBeNull()
      expect(result.current.isLoading).toBe(false)
    })

    it('should handle reaching the same checkpoint multiple times', () => {
      const { result } = renderHook(() => useCheckpoints())

      const mockCheckpointsData = {
        checkpoints: {
          type: 'FeatureCollection' as const,
          features: [
            {
              type: 'Feature' as const,
              geometry: { type: 'Point' as const, coordinates: [120.0, 14.0] as [number, number] },
              properties: { name: 'Start', order: 1 },
            },
          ],
        },
        completedIds: [],
        nextCheckpoint: { name: 'Start', order: 1, coordinates: [120.0, 14.0] as [number, number] },
      }

      act(() => {
        mockSocket.__emit('checkpoints_list', mockCheckpointsData)
      })

      // Reach the same checkpoint twice
      act(() => {
        mockSocket.__emit('checkpoint_reached', {
          checkpointId: 'cp-1',
          order: 1,
          name: 'Start',
          timestamp: '2024-01-01T00:00:00Z',
          distance: 45.5,
        })
      })

      act(() => {
        mockSocket.__emit('checkpoint_reached', {
          checkpointId: 'cp-1',
          order: 1,
          name: 'Start',
          timestamp: '2024-01-01T00:00:05Z',
          distance: 40.0,
        })
      })

      // Should still only have one completed checkpoint
      expect(result.current.completedIds.size).toBe(1)
      expect(result.current.completedIds.has(1)).toBe(true)
    })
  })
})
